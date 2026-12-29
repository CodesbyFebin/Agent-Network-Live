//! New signed workflows. All writes run inside Store::command's single CAS transaction.
use super::*;
mod stack;
fn extend<'a>(s:&'a mut V,key:&str)->R<&'a mut serde_json::Map<String,V>>{
 if s.get(key).is_none(){s[key]=json!({});}
 s[key].as_object_mut().ok_or_else(||Error(503,"Invalid extension map".into()))
}
fn limit(s:&V,key:&str,n:usize)->R<()>{if s[key].as_object().map_or(0,|m|m.len())>=n{return bad(409,"Record limit reached")}Ok(())}
fn read_ext<'a>(s:&'a V,k:&str,id:&V)->R<&'a V>{let id=identity(id)?;s[k].get(id).ok_or_else(||Error(404,"Record missing".into()))}
fn branch(v:&V)->R<&str>{let b=text(v,1,64)?;if !b.bytes().all(|x|x.is_ascii_alphanumeric()||b"-_.".contains(&x))||b=="."||b==".."{return bad(422,"Invalid branch")}Ok(b)}
impl Store {
 pub fn features(&self,a:&Actor)->R<V>{let r=self.row(&a.tenant)?;self.check_auth(a,&r.state)?;Ok(json!({"schema":"anl.features.v1","authority":"rust","ui":"pinned","sessionLifecycle":true,"postgresAuthority":false,"checkpointReplication":"operator-cli","autoVerify":"signed-task-review","replayX":"signed-policy-counterfactual","sourceCas":"tenant-encrypted","sourceReview":"distinct-reviewer","hunt":"local-cas-only","arbitraryExecution":false,"remoteProviders":"not-configured","stackCatalog":"nine-pinned-upstreams","stackReview":"signed-quarantine","stackEvents":"local-fenced-with-pinned-broker-export","stackTransport":"operator-read-only-https-and-fixed-mtls-tunnel","stackEvaluation":"offline-only"}))}
 fn read_cas(&self,s:&V,a:&Actor,d:&str)->R<String>{
 let obj=s["sourceObjects"].get(d).ok_or_else(||Error(404,"Source object missing".into()))?;
 if a.role!="admin"&&obj["owner"]!=a.id{return bad(403,"Source owner mismatch")}
 let cipher:String=self.db.query_row("SELECT cipher FROM source_cas WHERE tenant=? AND digest=?",params![a.tenant,d],|r|r.get(0)).optional()?.ok_or_else(||Error(503,"Source ciphertext missing".into()))?;
 if !cipher.starts_with("enc1:"){return bad(503,"Unencrypted source object")}
 let value=self.decrypt(&a.tenant,d,&cipher)?;if sha(&value)!=d||obj["bytes"]!=value.len(){return bad(503,"Source commitment mismatch")}Ok(value)
 }
 pub fn source_read(&self,a:&Actor,d:&str)->R<V>{
 if !ishex(d,64){return bad(422,"Invalid source digest")}let r=self.row(&a.tenant)?;self.check_auth(a,&r.state)?;check_role(a,"operator")?;let content=self.read_cas(&r.state,a,d)?;Ok(json!({"digest":d,"content":content}))
 }
 pub(super) fn extended(&self,s:&mut V,a:&Actor,c:&V,at:i64,ledger:&[V])->R<V>{
 match strv(&c["type"])?{
 "session.create"=>{
 shape(c,&["type","ttlMs"])?;if a.session.is_some(){return bad(403,"Root bearer required")};limit(s,"sessions",2000)?;
 let expires=at+int(&c["ttlMs"],1000,86400000)?;let sid=id();let secret=format!("anl7s_{}",URL_SAFE_NO_PAD.encode(rand_bytes::<32>()));let h=sha(&secret);
 let principal_digest=s["principals"][&a.id]["tokenDigest"].clone();
 self.db.execute("INSERT INTO sessions VALUES (?,?,?,?)",params![h,a.tenant,a.id,sid])?;
 extend(s,"sessions")?.insert(sid.clone(),json!({"actor":a.id,"digest":h,"principalDigest":principal_digest,"expires":expires,"enabled":true}));
 Ok(json!({"status":"created","id":sid,"expires":expires,"secret":secret}))
 },
 "session.revoke"=>{
 shape(c,&["type","id"])?;let sid=identity(&c["id"])?;let v=read_ext(s,"sessions",&c["id"])?;
 if v["actor"]!=a.id&&a.role!="admin"{return bad(403,"Session owner mismatch")}if !flag(&v["enabled"]){return bad(409,"Session already revoked")}
 extend(s,"sessions")?.get_mut(sid).unwrap()["enabled"]=json!(false);
 self.db.execute("DELETE FROM sessions WHERE tenant=? AND id=?",params![a.tenant,sid])?;
 Ok(json!({"status":"revoked","id":sid}))
 },
 "autoverify.run"=>{
 check_role(a,"operator")?;shape(c,&["type","task","spec","files"])?;limit(s,"verifications",2000)?;
 let task=entry(s,"tasks",&c["task"])?;own(a,task,true)?;let spec=text(&c["spec"],20,10000)?;
 if sha(spec)!=strv(&task["specDigest"])?||source(&c["files"])?!=task["source"]{return bad(409,"Task source or specification drift")}
 let policy=policy_digest(s)?;if !deps_current(s,task)?||task["checkedPolicy"]!=policy{return bad(409,"Stale task policy or dependency")}
 // The transaction has already verified every historical receipt. A real
 // native worker computes the pinned vector; no caller claims are accepted.
 let vector=execute_worker("sha256","abc")?;let result=anl_policy_evidence::autoverify::verify(spec,Some(&task["source"]),Some(&vector),true,20);
 let checks=result.checks.iter().map(|x|json!({"name":x.name,"pass":x.pass,"detail":x.detail})).collect::<Vec<_>>();
 let id=id();let report=json!({"id":id,"owner":a.id,"task":c["task"],"source":task["source"]["digest"],"specDigest":task["specDigest"],"policy":policy,"deps":task["deps"],"checks":checks,"passed":result.passed,"digest":result.digest,"sealed":false});
 extend(s,"verifications")?.insert(id.clone(),report.clone());Ok(json!({"status":"verified","report":report}))
 },
 "autoverify.seal"=>{
 check_role(a,"operator")?;shape(c,&["type","id","digest"])?;let id=identity(&c["id"])?;let v=read_ext(s,"verifications",&c["id"])?;own(a,v,true)?;
 let t=entry(s,"tasks",&v["task"])?;if !flag(&v["passed"])||flag(&v["sealed"])||v["digest"]!=hash(&c["digest"])?||v["source"]!=t["source"]["digest"]||v["specDigest"]!=t["specDigest"]||v["deps"]!=t["deps"]||v["policy"]!=policy_digest(s)?||!deps_current(s,t)?{return bad(409,"Stale or failed verification")}
 let seal=dig(&json!({"domain":"anl.autoverify.seal.v1","report":v}))?;
 let v=extend(s,"verifications")?.get_mut(id).unwrap();v["sealed"]=json!(true);v["seal"]=json!(seal);Ok(json!({"status":"sealed","id":id,"seal":seal}))
 },
 "replay.study"=>{
 check_role(a,"operator")?;shape(c,&["type","sequence","capPresent"])?;limit(s,"replayStudies",2000)?;
 let seq=int(&c["sequence"],0,99999)?;let cap=c["capPresent"].as_bool().ok_or_else(||Error(422,"Boolean capability required".into()))?;
 let r=ledger.get(seq as usize).ok_or_else(||Error(404,"Receipt missing".into()))?;let b=&r["body"];if b["actor"]!=a.id&&a.role!="admin"{return bad(403,"Receipt owner mismatch")}
 let e=b["outcome"].get("evidence").ok_or_else(||Error(422,"Receipt has no policy capture".into()))?;
 let replay=anl_policy_evidence::replayx::replay(e,None,Some(cap)).map_err(|e|Error(422,e))?;
 let capture=json!({"receipt":r["hash"],"facts":e["facts"]});let study=anl_policy_evidence::replayx::branch_key(&capture,0,0,cap);
 let report=json!({"id":study,"owner":a.id,"receipt":r["hash"],"sequence":seq,"recordedExecution":e["decision"],"capPresent":cap,"policyAllow":replay.allow,"reason":replay.reason,"changedFromPolicyBaseline":replay.changed,"effects":0});
 // Key includes actor to prevent another actor overwriting the study.
 let key=dig(&json!({"actor":a.id,"study":study}))?;extend(s,"replayStudies")?.entry(key).or_insert(report.clone());Ok(json!({"status":"studied","report":report}))
 },
 "source.put"=>{
 check_role(a,"operator")?;shape(c,&["type","content"])?;let content=text(&c["content"],0,200000)?;let digest=sha(content);
 if let Some(obj)=s["sourceObjects"].get(&digest){if obj["owner"]!=a.id&&a.role!="admin"{return bad(403,"Source owner mismatch")}self.read_cas(s,a,&digest)?;return Ok(json!({"status":"exists","digest":digest}))}
 limit(s,"sourceObjects",2000)?;let cipher=self.encrypt(&a.tenant,&digest,content)?;
 self.db.execute("INSERT INTO source_cas VALUES (?,?,?)",params![a.tenant,digest,cipher])?;
 extend(s,"sourceObjects")?.insert(digest.clone(),json!({"owner":a.id,"bytes":content.len()}));Ok(json!({"status":"stored","digest":digest,"bytes":content.len()}))
 },
 "source.propose"=>{
 check_role(a,"operator")?;shape(c,&["type","branch","base","digest"])?;limit(s,"sourceReviews",2000)?;let branch=branch(&c["branch"])?;let d=hash(&c["digest"])?;self.read_cas(s,a,d)?;
 let base=c["base"].as_str().ok_or_else(||Error(422,"Base digest required".into()))?;let current=s["sourceBranches"][branch].as_str().unwrap_or(ZERO);if base!=current{return bad(409,"Branch head changed")}
 let id=id();extend(s,"sourceReviews")?.insert(id.clone(),json!({"owner":a.id,"branch":branch,"base":base,"digest":d,"state":"open"}));Ok(json!({"status":"open","id":id}))
 },
 "source.review"=>{
 check_role(a,"admin")?;shape(c,&["type","id","approve"])?;let id=identity(&c["id"])?;let p=read_ext(s,"sourceReviews",&c["id"])?;
 if p["state"]!="open"||p["owner"]==a.id{return bad(403,"Distinct reviewer required")}self.read_cas(s,a,hash(&p["digest"])?)?;
 let approve=c["approve"].as_bool().ok_or_else(||Error(422,"Boolean approval required".into()))?;
 let p=extend(s,"sourceReviews")?.get_mut(id).unwrap();p["reviewer"]=json!(a.id);p["state"]=json!(if approve{"approved"}else{"rejected"});Ok(json!({"status":p["state"],"id":id}))
 },
 "source.merge"=>{
 check_role(a,"admin")?;shape(c,&["type","id"])?;let id=identity(&c["id"])?;let p=read_ext(s,"sourceReviews",&c["id"])?.clone();
 if p["state"]!="approved"||p["owner"]==p["reviewer"]||!flag(&s["principals"][strv(&p["reviewer"])?]["enabled"]){return bad(409,"Current independent approval required")}
 let b=branch(&p["branch"])?;if s["sourceBranches"][b].as_str().unwrap_or(ZERO)!=strv(&p["base"])?{return bad(409,"Branch head changed")}self.read_cas(s,a,hash(&p["digest"])?)?;
 extend(s,"sourceBranches")?.insert(b.into(),p["digest"].clone());extend(s,"sourceReviews")?.get_mut(id).unwrap()["state"]=json!("merged");Ok(json!({"status":"merged","id":id,"sourceHead":p["digest"]}))
 },
 "hunt.authorize"=>{
 check_role(a,"admin")?;shape(c,&["type","digest","ttlMs","actor"])?;limit(s,"huntScopes",2000)?;
 let d=hash(&c["digest"])?;self.read_cas(s,a,d)?;let target=identity(&c["actor"])?;let p=entry(s,"principals",&c["actor"])?;if !flag(&p["enabled"])||role(strv(&p["role"])?)<1{return bad(403,"Target cannot operate")}
 let id=id();let expires=at+int(&c["ttlMs"],1000,3600000)?;extend(s,"huntScopes")?.insert(id.clone(),json!({"owner":target,"digest":d,"expires":expires,"used":false}));Ok(json!({"status":"authorized local source only","id":id,"expires":expires}))
 },
 "hunt.run"=>{
 check_role(a,"operator")?;shape(c,&["type","scope"])?;let id=identity(&c["scope"])?;let h=read_ext(s,"huntScopes",&c["scope"])?.clone();own(a,&h,false)?;
 let d=hash(&h["digest"])?.to_string();
 // R8: the scope lock (anl_policy_evidence::bugython) decides — one use, time-bound, target-bound.
 let sc=anl_policy_evidence::bugython::Scope{id:id.to_string(),program:"bugython".into(),kind:"local-artifact".into(),target:d.clone(),expires_at:h["expires"].as_i64().unwrap_or(0),used:flag(&h["used"])};
 let dec=anl_policy_evidence::bugython::check_scope(Some(&sc),"bugython",&d,at);
 if !dec.allow{return bad(409,dec.reason)}
 let content=self.read_cas(s,a,&d)?;
 // Deliberately limited static triage, not a claim of exploitability.
 let findings=content.lines().enumerate().filter_map(|(i,l)|{
 let x=l.to_ascii_lowercase();let rule=if x.contains("password")&&(x.contains('=')||x.contains(':')){"credential-assignment-review"}else if x.contains("eval("){"dynamic-evaluation-review"}else if x.contains("http://"){"cleartext-url-review"}else{return None};Some(json!({"line":i+1,"rule":rule,"lineDigest":sha(l)}))
 }).take(100).collect::<Vec<_>>();
 let report=json!({"source":d,"findings":findings,"scope":id,"networkEffects":0,"kind":"static-review-heuristics"});let h=extend(s,"huntScopes")?.get_mut(id).unwrap();h["used"]=json!(true);h["report"]=report.clone();Ok(json!({"status":"reviewed","report":report}))
 },
 _=>self.stack_command(s,a,c,at)
 }
 }
}
