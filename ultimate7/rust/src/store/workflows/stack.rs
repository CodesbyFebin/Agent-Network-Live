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
fn skill_search(query:&str,offset:usize)->R<V>{
 let cat=catalog()?;let pins=cat["skillIndex"]["shards"].as_array().ok_or_else(||Error(503,"Skill pins unavailable".into()))?;
 if pins.len()!=SHARDS.len(){return bad(503,"Skill shard count mismatch")}
 let q=query.to_ascii_lowercase();let mut total=0usize;let mut records=Vec::new();
 for (n,raw) in SHARDS.iter().enumerate(){
  if pins[n]["sha256"]!=sha(raw){return bad(503,"Skill index integrity failure")}
  let batch:Vec<V>=serde_json::from_str(raw).map_err(internal)?;
  if pins[n]["count"]!=batch.len(){return bad(503,"Skill shard length mismatch")}
  for rec in batch{if strv(&rec["id"])?.to_ascii_lowercase().contains(&q){if total>=offset&&records.len()<25{records.push(rec)}total+=1}}
 }
 Ok(json!({"records":records,"total":total,"offset":offset,"pageSize":25,"executionAllowed":false,"status":"quarantined-metadata"}))
}
fn active_event(s:&V,a:&Actor,id:&V,epoch:&V,at:i64)->R<V>{
 let event=read_ext(s,"stackEvents",id)?.clone();if event["consumer"]!=a.id{return bad(403,"Consumer mismatch")}
 approved(s,&event["item"])?;
 if event["state"]!="leased"||event["leaseUntil"].as_i64().unwrap_or(0)<=at||event["epoch"]!=int(epoch,1,5)?{return bad(409,"Stale or expired lease")}
 Ok(event)
}
fn broker_payload(event:&V)->R<String>{canon(&json!({"schema":"anl.event.v1","eventId":event["id"],"artifactSha256":event["digest"]}))}
fn transport_policy(s:&V,h:&str,port:i64,ca:&V)->R<V>{
 if h=="127.0.0.1"{
  let rule=&s["stackLocalTransport"];
  if rule["port"]!=port||rule["caDigest"]!=hash(ca)?{return bad(403,"Explicit local TLS policy required")}
  return Ok(rule["digest"].clone())
 }
 host(&json!(h))?;if !ca.is_null(){return bad(422,"Custom CA restricted to explicit loopback")}
 let p=&s["stackRoutePolicy"];
 if port!=443||!p["policy"]["hosts"].as_array().is_some_and(|v|v.iter().any(|x|x==h)){return bad(403,"Destination not approved")}
 Ok(p["digest"].clone())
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
 "stack.skill.search"=>{
  check_role(a,"operator")?;shape(c,&["type","query","offset"])?;let q=text(&c["query"],0,100)?;let offset=int(&c["offset"],0,3923)? as usize;
  skill_search(q,offset)
 },
 "stack.item.list"=>{
  check_role(a,"operator")?;shape(c,&["type","offset"])?;let offset=int(&c["offset"],0,1000)? as usize;
  let items=s["stackItems"].as_object().map(|m|m.values().filter(|v|a.role=="admin"||v["owner"]==a.id).cloned().collect::<Vec<_>>()).unwrap_or_default();
  let total=items.len();Ok(json!({"items":items.into_iter().skip(offset).take(25).collect::<Vec<_>>(),"total":total,"offset":offset,"pageSize":25,"executionAllowed":false}))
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
 "stack.transport.local.set"=>{
  check_role(a,"admin")?;shape(c,&["type","port","caDigest"])?;
  let port=int(&c["port"],1024,65535)?;let ca=hash(&c["caDigest"])?;let mut rule=json!({"port":port,"caDigest":ca,"host":"127.0.0.1"});let digest=dig(&rule)?;rule["digest"]=json!(digest);s["stackLocalTransport"]=rule.clone();Ok(json!({"status":"local-tls-policy","policyDigest":rule["digest"],"networkEffects":0}))
 },
 "stack.transport.authorize"=>{
  check_role(a,"operator")?;shape(c,&["type","host","port","endpointDigest","caDigest"])?;limit(s,"stackTransportGrants",1000)?;
  let h=text(&c["host"],1,253)?;let port=int(&c["port"],1,65535)?;let endpoint=hash(&c["endpointDigest"])?;let policy=transport_policy(s,h,port,&c["caDigest"])?;
  let id=id();let item=json!({"id":id,"owner":a.id,"host":h,"port":port,"caDigest":c["caDigest"],"endpointDigest":endpoint,"policyDigest":policy,"state":"authorized","expires":at+30000});
  extend(s,"stackTransportGrants")?.insert(id.clone(),item.clone());Ok(json!({"status":"authorized-read-only","grant":item,"networkEffects":0}))
 },
 "stack.transport.record"=>{
  check_role(a,"operator")?;shape(c,&["type","id","endpointDigest","responseDigest","bytes","media"])?;
  let id=identity(&c["id"])?;let grant=read_ext(s,"stackTransportGrants",&c["id"])?.clone();own(a,&grant,false)?;
  if grant["state"]!="authorized"||grant["expires"].as_i64().unwrap_or(0)<=at||grant["endpointDigest"]!=hash(&c["endpointDigest"])?||grant["policyDigest"]!=transport_policy(s,strv(&grant["host"])?,int(&grant["port"],1,65535)?,&grant["caDigest"])?{return bad(409,"Transport grant expired, consumed or changed")}
  let media=strv(&c["media"])?;if !["application/json","application/ld+json","application/jose","application/jwt"].contains(&media){return bad(422,"Unsupported media")}
  let observation=json!({"responseDigest":hash(&c["responseDigest"])?,"bytes":int(&c["bytes"],1,180000)?,"media":media,"receivedAt":at,"trust":"operator-observed; gateway did not independently connect"});
  let g=extend(s,"stackTransportGrants")?.get_mut(id).unwrap();g["state"]=json!("recorded");g["observation"]=observation.clone();Ok(json!({"status":"observation-recorded","id":id,"observation":observation}))
 },
 "stack.tunnel.set"=>{
  check_role(a,"admin")?;shape(c,&["type","endpointDigest","enabled"])?;
  let enabled=c["enabled"].as_bool().ok_or_else(||Error(422,"Boolean required".into()))?;
  let mut p=json!({"endpointDigest":hash(&c["endpointDigest"])?,"enabled":enabled,"epoch":s["stackTunnelPolicy"]["epoch"].as_i64().unwrap_or(0)+1});p["digest"]=json!(dig(&p)?);s["stackTunnelPolicy"]=p.clone();Ok(json!({"status":"tunnel-policy","policyDigest":p["digest"]}))
 },
 "stack.tunnel.open"=>{
  check_role(a,"operator")?;shape(c,&["type","endpointDigest"])?;limit(s,"stackTunnelGrants",500)?;
  let p=&s["stackTunnelPolicy"];if p["enabled"]!=true||p["endpointDigest"]!=hash(&c["endpointDigest"])?{return bad(403,"Fixed tunnel endpoint denied")}
  let id=id();let g=json!({"id":id,"owner":a.id,"endpointDigest":p["endpointDigest"],"policyDigest":p["digest"],"expires":at+30000,"state":"authorized","maxBytesPerDirection":1048576});
  extend(s,"stackTunnelGrants")?.insert(id.clone(),g.clone());Ok(json!({"status":"authorized-fixed-tunnel","grant":g,"networkEffects":0}))
 },
 "stack.tunnel.close"=>{
  check_role(a,"operator")?;shape(c,&["type","id","endpointDigest","sentBytes","receivedBytes","sentDigest","receivedDigest"])?;
  let id=identity(&c["id"])?;let g=read_ext(s,"stackTunnelGrants",&c["id"])?.clone();own(a,&g,false)?;
  if g["state"]!="authorized"||g["expires"].as_i64().unwrap_or(0)<=at||g["endpointDigest"]!=hash(&c["endpointDigest"])?||s["stackTunnelPolicy"]["enabled"]!=true||g["policyDigest"]!=s["stackTunnelPolicy"]["digest"]{return bad(409,"Tunnel grant stale, expired, consumed or revoked")}
  let o=json!({"sentBytes":int(&c["sentBytes"],0,1048576)?,"receivedBytes":int(&c["receivedBytes"],0,1048576)?,"sentDigest":hash(&c["sentDigest"])?,"receivedDigest":hash(&c["receivedDigest"])?,"trust":"operator-observed mutually authenticated fixed TCP tunnel"});
  let x=extend(s,"stackTunnelGrants")?.get_mut(id).unwrap();x["state"]=json!("recorded");x["observation"]=o.clone();Ok(json!({"status":"tunnel-observation-recorded","id":id,"observation":o}))
 },
 "stack.broker.set"=>{
  check_role(a,"admin")?;shape(c,&["type","endpointDigest","topic","clientDigest"])?;
  let topic=text(&c["topic"],1,64)?;if !topic.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-'){return bad(422,"Invalid dedicated topic")}
  let mut p=json!({"endpointDigest":hash(&c["endpointDigest"])?,"topic":topic,"clientDigest":hash(&c["clientDigest"])?});let digest=dig(&p)?;p["digest"]=json!(digest);s["stackBrokerPolicy"]=p.clone();Ok(json!({"status":"broker-policy","policyDigest":p["digest"]}))
 },
 "stack.event.export"=>{
  check_role(a,"operator")?;shape(c,&["type","id","epoch","endpointDigest","topic","clientDigest"])?;
  let event=active_event(s,a,&c["id"],&c["epoch"],at)?;let p=s["stackBrokerPolicy"].clone();
  if p["endpointDigest"]!=hash(&c["endpointDigest"])?||p["topic"]!=strv(&c["topic"])?||p["clientDigest"]!=hash(&c["clientDigest"])?{return bad(403,"Dedicated broker policy mismatch")}
  if event["brokerExport"]["epoch"]==event["epoch"]{return bad(409,"Broker export already issued for this lease")}
  let payload=broker_payload(&event)?;let m=extend(s,"stackEvents")?.get_mut(identity(&c["id"])?).unwrap();m["brokerExport"]=json!({"epoch":event["epoch"],"policyDigest":p["digest"],"payloadDigest":sha(&payload)});
  Ok(json!({"status":"broker-export","eventId":event["id"],"payload":payload,"payloadDigest":sha(&payload),"policyDigest":p["digest"],"leaseUntil":event["leaseUntil"],"externalBroker":false}))
 },
 "stack.event.published"=>{
  check_role(a,"operator")?;shape(c,&["type","id","epoch","payloadDigest","messageId"])?;
  let event=active_event(s,a,&c["id"],&c["epoch"],at)?;let x=&event["brokerExport"];
  if x["epoch"]!=event["epoch"]||x["policyDigest"]!=s["stackBrokerPolicy"]["digest"]||x["payloadDigest"]!=hash(&c["payloadDigest"])?||sha(broker_payload(&event)?)!=strv(&c["payloadDigest"])?{return bad(409,"No current pinned broker export")}
  let msg=text(&c["messageId"],1,128)?;if !msg.bytes().all(|b|b.is_ascii_alphanumeric()||b"_-.:".contains(&b)){return bad(422,"Invalid broker message ID")}
  let m=extend(s,"stackEvents")?.get_mut(identity(&c["id"])?).unwrap();m["state"]=json!("acked");m["brokerObservation"]=json!({"messageId":msg,"payloadDigest":c["payloadDigest"],"at":at,"trust":"operator-reported SDK acknowledgement"});
  Ok(json!({"status":"broker-ack-recorded","id":c["id"],"messageId":msg,"payloadDigest":c["payloadDigest"],"trust":"operator-reported SDK acknowledgement"}))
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
  if event["brokerExport"]["epoch"]==event["epoch"]{return bad(409,"Broker export requires recorded SDK acknowledgement")}
  extend(s,"stackEvents")?.get_mut(id).unwrap()["state"]=json!("acked");Ok(json!({"status":"acked","id":id,"epoch":event["epoch"],"externalBroker":false}))
 },
 _=>bad(422,"Unknown command; protected generic writes forbidden")
 }
 }
}
