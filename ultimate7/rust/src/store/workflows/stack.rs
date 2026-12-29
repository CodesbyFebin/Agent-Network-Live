//! Independently implemented integration patterns; upstream source is never loaded or executed.
//! All mutations use the existing tenant transaction, revision CAS and signed receipts.
use super::*;
const CATALOG:&str=include_str!("../../../../qualification/upstream/catalog.json");
const SHARDS:[&str;20]=[
 include_str!("../../../../qualification/upstream/skills-00.json"),
 include_str!("../../../../qualification/upstream/skills-01.json"),
 include_str!("../../../../qualification/upstream/skills-02.json"),
 include_str!("../../../../qualification/upstream/skills-03.json"),
 include_str!("../../../../qualification/upstream/skills-04.json"),
 include_str!("../../../../qualification/upstream/skills-05.json"),
 include_str!("../../../../qualification/upstream/skills-06.json"),
 include_str!("../../../../qualification/upstream/skills-07.json"),
 include_str!("../../../../qualification/upstream/skills-08.json"),
 include_str!("../../../../qualification/upstream/skills-09.json"),
 include_str!("../../../../qualification/upstream/skills-10.json"),
 include_str!("../../../../qualification/upstream/skills-11.json"),
 include_str!("../../../../qualification/upstream/skills-12.json"),
 include_str!("../../../../qualification/upstream/skills-13.json"),
 include_str!("../../../../qualification/upstream/skills-14.json"),
 include_str!("../../../../qualification/upstream/skills-15.json"),
 include_str!("../../../../qualification/upstream/skills-16.json"),
 include_str!("../../../../qualification/upstream/skills-17.json"),
 include_str!("../../../../qualification/upstream/skills-18.json"),
 include_str!("../../../../qualification/upstream/skills-19.json"),
];
fn catalog()->R<V>{serde_json::from_str(CATALOG).map_err(internal)}
fn upstream<'a>(cat:&'a V,name:&str)->R<&'a V>{cat["repositories"].as_array().ok_or_else(||Error(503,"Catalog invalid".into()))?.iter().find(|x|x["id"]==name).ok_or_else(||Error(422,"Unknown audited upstream".into()))}
fn skill_lookup(id:&str)->R<V>{
 if id.is_empty()||id.len()>150||!id.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_.".contains(&b)){return bad(422,"Invalid skill ID")}
 let cat=catalog()?;let pins=cat["skillIndex"]["shards"].as_array().ok_or_else(||Error(503,"Skill pins unavailable".into()))?;
 if pins.len()!=SHARDS.len(){return bad(503,"Skill shard count mismatch")}
 for (n,raw) in SHARDS.iter().enumerate(){
  if pins[n]["sha256"]!=sha(raw){return bad(503,"Skill index integrity failure")}
  let records:Vec<V>=serde_json::from_str(raw).map_err(internal)?;
  if records.len()!=pins[n]["count"].as_u64().unwrap_or(0) as usize{return bad(503,"Skill shard length mismatch")}
  if let Some(v)=records.into_iter().find(|x|x["id"]==id){return Ok(v)}
 }bad(404,"Skill not indexed")
}
fn approved(s:&V,id:&V)->R<V>{
 let item=read_ext(s,"stackItems",id)?;
 if item["state"]!="reviewed"||item["owner"]==item["reviewer"]||!flag(&s["principals"][strv(&item["reviewer"])?]["enabled"]){return bad(409,"Current distinct review required")}
 Ok(item.clone())
}
fn inspect_content(content:&str)->V{
 let low=content.to_ascii_lowercase();let mut flags=Vec::new();
 for (label,terms) in [("credential-review",&["password","private key","api key","credential"][..]),("execution-review",&["subprocess","eval(","shell command","execute command"][..]),("network-review",&["http://","https://","network access"][..]),("instruction-integrity-review",&["ignore previous","system prompt","override instructions"][..])]{if terms.iter().any(|t|low.contains(t)){flags.push(label)}}
 json!({"digest":sha(content),"bytes":content.len(),"lines":content.lines().count(),"flags":flags,"kind":"bounded lexical triage; not a security verdict","effects":0})
}
fn host(v:&V)->R<&str>{let h=text(v,1,253)?;
 if h.ends_with('.')||!h.contains('.')||h.bytes().any(|x|!(x.is_ascii_lowercase()||x.is_ascii_digit()||x==b'.'||x==b'-'))||h.split('.').any(|p|p.is_empty()||p.len()>63||p.starts_with('-')||p.ends_with('-'))||!h.split('.').last().unwrap().bytes().any(|x|x.is_ascii_lowercase())||h.ends_with(".local")||h.ends_with(".internal")||h.ends_with(".localhost"){return bad(422,"Canonical DNS hostname required")}
 Ok(h)}
impl Store{
 pub(super) fn stack_command(&self,s:&mut V,a:&Actor,c:&V,at:i64)->R<V>{
 match strv(&c["type"])?{
 "stack.catalog"=>{
  check_role(a,"operator")?;shape(c,&["type"])?;let cat=catalog()?;
  Ok(json!({"status":"catalog","catalogDigest":sha(CATALOG),"repositories":cat["repositories"].as_array().unwrap().iter().map(|r|json!({"id":r["id"],"family":r["family"],"commit":r["commit"],"archiveSha256":r["archiveSha256"],"license":r["license"],"decision":r["decision"]})).collect::<Vec<_>>(),"skillCount":cat["skillIndex"]["count"],"sourceMatches":cat["selectedSourceMatches"],"runtime":"local-native; no upstream execution"}))
 },
 "stack.skill.lookup"=>{
  check_role(a,"operator")?;shape(c,&["type","id"])?;let record=skill_lookup(strv(&c["id"])?)?;
  Ok(json!({"status":"metadata-only","record":record,"executionAllowed":false}))
 },
 "stack.register"=>{
  check_role(a,"operator")?;shape(c,&["type","upstream","digest","skillId"])?;limit(s,"stackItems",1000)?;
  let cat=catalog()?;let u=upstream(&cat,strv(&c["upstream"])?)?;
  let digest=hash(&c["digest"])?;let body=self.read_cas(s,a,digest)?;
  let skill=if u["family"]=="skill"{
   let v=skill_lookup(strv(&c["skillId"])?)?;
   if v["sha256"]!=digest{return bad(409,"Skill digest does not match quarantined index")}v
  }else{if !c["skillId"].is_null(){return bad(422,"Skill ID only applies to skill catalog")}V::Null};
  let matches=u["selected"].as_array().unwrap().iter().any(|v|v["sha256"]==digest);
  let id=id();let item=json!({"id":id,"owner":a.id,"upstream":u["id"],"family":u["family"],"archiveCommit":u["commit"],"catalogDigest":sha(CATALOG),"digest":digest,"sourceMatch":matches,"skill":skill,"state":"quarantined","inspection":inspect_content(&body),"executionAllowed":false,"registeredAt":at});
  extend(s,"stackItems")?.insert(id.clone(),item.clone());Ok(json!({"status":"quarantined","item":item}))
 },
 "stack.review"=>{
  check_role(a,"admin")?;shape(c,&["type","id","digest","approve"])?;let id=identity(&c["id"])?;let item=read_ext(s,"stackItems",&c["id"])?.clone();
  if item["state"]!="quarantined"||item["owner"]==a.id{return bad(403,"Distinct reviewer required")}
  if item["digest"]!=hash(&c["digest"])?||item["catalogDigest"]!=sha(CATALOG){return bad(409,"Artifact or catalog drift")}
  self.read_cas(s,a,hash(&item["digest"])?)?;let yes=c["approve"].as_bool().ok_or_else(||Error(422,"Approval boolean required".into()))?;
  let m=extend(s,"stackItems")?.get_mut(id).unwrap();m["state"]=json!(if yes{"reviewed"}else{"rejected"});m["reviewer"]=json!(a.id);m["reviewedAt"]=json!(at);
  Ok(json!({"status":m["state"],"id":id,"executionAllowed":false}))
 },
 "stack.revoke"=>{
  check_role(a,"admin")?;shape(c,&["type","id"])?;let id=identity(&c["id"])?;read_ext(s,"stackItems",&c["id"])?;
  extend(s,"stackItems")?.get_mut(id).unwrap()["state"]=json!("revoked");Ok(json!({"status":"revoked","id":id}))
 },
 "stack.evaluate"=>{
  check_role(a,"operator")?;shape(c,&["type","id","expectedDigest","forbiddenMarker"])?;limit(s,"stackEvaluations",1000)?;
  let item=approved(s,&c["id"])?;own(a,&item,true)?;if item["family"]!="evaluation"{return bad(422,"Evaluation artifact required")}
  let body=self.read_cas(s,a,hash(&item["digest"])?)?;let expected=hash(&c["expectedDigest"])?;
  let marker=text(&c["forbiddenMarker"],4,128)?;let exact=sha(&body)==expected;let absent=!body.contains(marker);let id=id();
  let report=json!({"id":id,"owner":a.id,"item":item["id"],"artifactDigest":item["digest"],"expectedDigest":expected,"markerDigest":sha(marker),"exactMatch":exact,"markerAbsent":absent,"passed":exact&&absent,"mode":"offline recorded output","effects":0});
  extend(s,"stackEvaluations")?.insert(id.clone(),report.clone());Ok(json!({"status":"evaluated","report":report}))
 },
 "stack.plan"=>{
  check_role(a,"operator")?;shape(c,&["type","steps"])?;limit(s,"stackPlans",1000)?;
  let steps=c["steps"].as_array().filter(|x|!x.is_empty()&&x.len()<=32).ok_or_else(||Error(422,"Invalid step count".into()))?;
  let mut seen=HashSet::new();let mut plan=Vec::new();
  for st in steps{
   shape(st,&["item","dependsOn"])?;let i=identity(&st["item"])?;let item=approved(s,&st["item"])?;own(a,&item,true)?;
   if seen.contains(i){return bad(422,"Duplicate plan item")}let deps=st["dependsOn"].as_array().filter(|x|x.len()<=32).ok_or_else(||Error(422,"Invalid dependency list".into()))?;
   let mut unique=HashSet::new();for dep in deps{let d=identity(dep)?;if !seen.contains(d)||!unique.insert(d){return bad(422,"Dependency must precede step and be unique")}}
   seen.insert(i);plan.push(json!({"item":i,"digest":item["digest"],"dependsOn":deps}));
  }
  let id=id();let d=dig(&json!(plan))?;extend(s,"stackPlans")?.insert(id.clone(),json!({"owner":a.id,"steps":plan,"digest":d,"state":"review-plan-only"}));
  Ok(json!({"status":"planned","id":id,"planDigest":d,"steps":plan.len(),"executionAllowed":false}))
 },
 "stack.route.set"=>{
  check_role(a,"admin")?;shape(c,&["type","hosts"])?;let list=c["hosts"].as_array().filter(|x|x.len()<=64).ok_or_else(||Error(422,"Invalid host list".into()))?;
  let mut hosts=Vec::new();for h in list{let h=host(h)?;if hosts.contains(&h){return bad(422,"Duplicate host")}hosts.push(h)}hosts.sort_unstable();
  let policy=json!({"hosts":hosts,"scheme":"https","port":443,"default":"deny","mode":"intent-only"});let digest=dig(&policy)?;
  s["stackRoutePolicy"]=json!({"policy":policy,"digest":digest});Ok(json!({"status":"policy-recorded","policyDigest":digest,"networkEffects":0}))
 },
 "stack.route.check"=>{
  check_role(a,"operator")?;shape(c,&["type","host","port"])?;let h=host(&c["host"])?;let port=int(&c["port"],1,65535)?;
  let p=&s["stackRoutePolicy"];let allowed=port==443&&p["policy"]["hosts"].as_array().is_some_and(|v|v.iter().any(|x|x==h));
  Ok(json!({"status":"checked","allowedIntent":allowed,"policyDigest":p["digest"],"networkEffects":0,"actualTransportAuthorized":false}))
 },
 "stack.event.enqueue"=>{
  check_role(a,"operator")?;shape(c,&["type","id","consumer"])?;limit(s,"stackEvents",1000)?;let item=approved(s,&c["id"])?;own(a,&item,true)?;
  let consumer=identity(&c["consumer"])?;let p=entry(s,"principals",&c["consumer"])?;if !flag(&p["enabled"])||role(strv(&p["role"])?)<1{return bad(403,"Consumer cannot operate")}
  let id=id();let event=json!({"id":id,"owner":a.id,"consumer":consumer,"item":item["id"],"digest":item["digest"],"kind":"reviewed-artifact","state":"pending","epoch":0,"attempts":0,"leaseUntil":0});
  extend(s,"stackEvents")?.insert(id.clone(),event.clone());Ok(json!({"status":"queued","event":event,"externalBroker":false}))
 },
 "stack.event.claim"=>{
  check_role(a,"operator")?;shape(c,&["type","id","ttlMs"])?;let id=identity(&c["id"])?;let event=read_ext(s,"stackEvents",&c["id"])?.clone();
  if event["consumer"]!=a.id{return bad(403,"Consumer mismatch")}approved(s,&event["item"])?;
  if event["state"]=="acked"||event["attempts"].as_i64().unwrap_or(0)>=5{return bad(409,"Event terminal or retry budget exhausted")}
  if event["state"]=="leased"&&event["leaseUntil"].as_i64().unwrap_or(0)>at{return bad(409,"Lease active")}
  let ttl=int(&c["ttlMs"],1000,60000)?;let epoch=event["epoch"].as_i64().unwrap_or(0)+1;let m=extend(s,"stackEvents")?.get_mut(id).unwrap();
  m["state"]=json!("leased");m["epoch"]=json!(epoch);m["attempts"]=json!(epoch);m["leaseUntil"]=json!(at+ttl);
  Ok(json!({"status":"leased","event":m.clone(),"externalBroker":false}))
 },
 "stack.event.ack"=>{
  check_role(a,"operator")?;shape(c,&["type","id","epoch"])?;let id=identity(&c["id"])?;let event=read_ext(s,"stackEvents",&c["id"])?.clone();
  if event["consumer"]!=a.id{return bad(403,"Consumer mismatch")}approved(s,&event["item"])?;
  if event["state"]!="leased"||event["leaseUntil"].as_i64().unwrap_or(0)<=at||event["epoch"]!=int(&c["epoch"],1,5)?{return bad(409,"Stale or expired lease")}
  extend(s,"stackEvents")?.get_mut(id).unwrap()["state"]=json!("acked");Ok(json!({"status":"acked","id":id,"epoch":event["epoch"],"externalBroker":false}))
 },
 _=>bad(422,"Unknown command; protected generic writes forbidden")
 }
 }
}
