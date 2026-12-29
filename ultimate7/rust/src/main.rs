//! Native loopback service, CLI, independent proof verifier and MCP stdio. No Node runtime.
mod store;
mod git_proof;
mod worker_guard;
mod pg_checkpoint;
mod pg_authority;
use axum::{Router,extract::{State,Request},body::to_bytes,http::{StatusCode,HeaderMap,HeaderValue,header},response::{Response,IntoResponse},Json};
use serde_json::{Value as V,json};
use std::{sync::{Arc,Mutex},path::Path,io::{self,BufRead,Read,Write},time::{Duration,Instant},collections::HashMap};
use store::{Store,Error,R,bad,shape,strv,int,verify_bundle,now,MAX_BODY};
struct Rate { start:Instant, total:u32, actors:HashMap<(String,String),u32> }
impl Rate{
 fn new()->Self{Self{start:Instant::now(),total:0,actors:HashMap::new()}}
 fn roll(&mut self){if self.start.elapsed()>=Duration::from_secs(60){*self=Self::new()}}
 fn admission(&mut self)->R<()>{self.roll();if self.total>=600{return bad(429,"Gateway rate limit")}self.total+=1;Ok(())}
 fn actor(&mut self,tenant:&str,id:&str)->R<()>{self.roll();let count=self.actors.entry((tenant.into(),id.into())).or_insert(0);if *count>=180{return bad(429,"Principal rate limit")}*count+=1;Ok(())}
}
enum Authority{Local(Store),Pg(pg_authority::PgAuthority)}
impl Authority{
 fn with<T>(&mut self,write:bool,f:impl FnOnce(&Store)->R<T>)->R<T>{match self{Self::Local(s)=>f(s),Self::Pg(p)=>p.with(write,f)}}
 fn ready(&mut self)->R<Option<i64>>{match self{Self::Local(_)=>Ok(None),Self::Pg(p)=>p.ready().map(Some)}}
 fn postgres(&self)->bool{matches!(self,Self::Pg(_))}
}
struct App{store:Mutex<Authority>,html:String,sw:String,port:u16,rate:Mutex<Rate>,inflight:tokio::sync::Semaphore}
fn response(status:u16,v:V)->Response{(StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR),Json(v)).into_response()}
fn err(e:Error)->Response{response(e.0,json!({"error":e.1}))}
fn headers(mut r:Response,cache:&str)->Response{let h=r.headers_mut();for (k,v) in [("cache-control",cache),("x-content-type-options","nosniff"),("referrer-policy","no-referrer"),("x-frame-options","DENY"),("permissions-policy","camera=(), microphone=(), geolocation=()")]{h.insert(axum::http::HeaderName::from_static(k),HeaderValue::from_str(v).unwrap());}r}
fn html_resp(s:&str,typ:&'static str)->Response{(StatusCode::OK,[(header::CONTENT_TYPE,typ)],s.to_owned()).into_response()}
fn header_text<'a>(h:&'a HeaderMap,k:&str)->Option<&'a str>{h.get(k).and_then(|v|v.to_str().ok())}
fn validate_host(h:&HeaderMap,port:u16)->R<()>{let host=header_text(h,"host").unwrap_or("");if host!=format!("127.0.0.1:{port}")&&host!=format!("localhost:{port}"){return bad(421,"Invalid Host")}if h.contains_key("origin")&&header_text(h,"origin")!=Some(format!("http://{host}").as_str()){return bad(403,"Origin denied")}Ok(())}
fn api(app:&App,method:&str,path:&str,query:Option<&str>,h:&HeaderMap,body:Option<V>)->R<Response>{
 if method=="GET"&&path=="/health"{let mut a=app.store.lock().map_err(|_|Error(503,"Authority unavailable".into()))?;let g=a.ready()?;let mut v=json!({"status":"ready","mode":"loopback-only","authority":"rust"});if let Some(g)=g{v["storage"]=json!("postgres-encrypted-snapshot");v["generation"]=json!(g)}return Ok(response(200,v))}
 if method=="GET"&&path=="/"{return Ok(headers(html_resp(&app.html,"text/html; charset=utf-8"),"no-cache"))}
 if method=="GET"&&path=="/sw.js"{return Ok(headers(html_resp(&app.sw,"application/javascript"),"no-cache"))}
 if method=="GET"&&path=="/manifest.webmanifest"{return Ok(response(200,json!({"name":"AgentNetwork Live Ultimate 7","short_name":"AgentNetwork","start_url":"/","display":"standalone","background_color":"#090f11","theme_color":"#090f11"})))}
 if !path.starts_with("/api/v1/"){return bad(404,"Not found")}
 {let mut rate=app.rate.lock().map_err(|_|Error(503,"Rate limiter unavailable".into()))?;rate.admission()?;}
 let token=header_text(h,"authorization").and_then(|v|v.strip_prefix("Bearer ")).ok_or_else(||Error(401,"Authentication required".into()))?;
 let mut authority=app.store.lock().map_err(|_|Error(503,"Authority unavailable".into()))?;let postgres=authority.postgres();authority.with(method=="POST",|s|{let a=s.auth(token)?;app.rate.lock().map_err(|_|Error(503,"Rate limiter unavailable".into()))?.actor(&a.tenant,&a.id)?;
 let v=match (method,path){
 ("GET","/api/v1/status")=>{let mut v=s.status(&a)?;if postgres{v["mode"]=json!("Rust / PostgreSQL encrypted snapshot authority; bounded native workers")}v},
 ("GET","/api/v1/features")=>{let mut v=s.features(&a)?;if postgres{v["postgresAuthority"]=json!(true);v["postgresMode"]=json!("encrypted-snapshot-CAS")}v},
 ("GET","/api/v1/source")=>s.source_read(&a,query.and_then(|x|x.strip_prefix("digest=")).ok_or_else(||Error(422,"Source digest required".into()))?)?,
 ("GET","/api/v1/bundle")=>s.bundle(&a)?,
 ("GET","/api/v1/sync/pull")=>{let raw=query.unwrap_or("after=-1");let cursor=raw.strip_prefix("after=").ok_or_else(||Error(422,"Invalid cursor".into()))?.parse::<i64>().map_err(|_|Error(422,"Invalid cursor".into()))?;s.pull(&a,cursor)?},
 ("POST","/api/v1/commands")=>{let x=body.ok_or_else(||Error(422,"Command envelope required".into()))?;shape(&x,&["expectedRevision","command"])?;let op=header_text(h,"idempotency-key").ok_or_else(||Error(422,"Idempotency key required".into()))?;s.command(&a,op,int(&x["expectedRevision"],0,99999)?,&x["command"])?},
 ("POST","/api/v1/sync/push")=>{let x=body.ok_or_else(||Error(422,"Array required".into()))?;let items=x.as_array().filter(|a|!a.is_empty()&&a.len()<=20).ok_or_else(||Error(422,"Expected 1–20 commands".into()))?;let mut results=Vec::new();for i in items{let result=(||{shape(i,&["id","expectedRevision","command"])?;s.command(&a,strv(&i["id"])?,int(&i["expectedRevision"],0,99999)?,&i["command"])})();results.push(match result{Ok(v)=>json!({"id":i["id"],"ok":true,"result":v}),Err(e)=>json!({"id":i["id"],"ok":false,"status":e.0,"error":e.1})})}json!({"results":results,"notAtomic":true})},
 _=>return bad(404,"Not found")};Ok(response(200,v))})
}
async fn handler(State(app):State<Arc<App>>,req:Request)->Response{
 let _permit=match app.inflight.try_acquire(){Ok(p)=>p,Err(_)=>return headers(err(Error(503,"Gateway concurrency limit".into())),"no-store")};
 let (parts,body)=req.into_parts();if let Err(e)=validate_host(&parts.headers,app.port){return headers(err(e),"no-store")}if parts.uri.scheme().is_some(){return headers(err(Error(400,"Invalid target".into())),"no-store")}
 let json_body=if parts.method==axum::http::Method::POST{
 if !header_text(&parts.headers,"content-type").is_some_and(|s|s.split(';').next().unwrap_or("").trim().eq_ignore_ascii_case("application/json")){return headers(err(Error(415,"JSON required".into())),"no-store")}
 let bytes=match tokio::time::timeout(Duration::from_secs(5),to_bytes(body,MAX_BODY)).await{Ok(Ok(b))=>b,Ok(Err(_))=>return headers(err(Error(413,"Body too large".into())),"no-store"),Err(_)=>return headers(err(Error(408,"Request timeout".into())),"no-store")};
 match serde_json::from_slice::<V>(&bytes){Ok(v)=>Some(v),Err(_)=>return headers(err(Error(400,"Malformed JSON".into())),"no-store")}}else{None};
 let target=app.clone();let result=tokio::task::spawn_blocking(move||api(&target,parts.method.as_str(),parts.uri.path(),parts.uri.query(),&parts.headers,json_body)).await;
 match result{Ok(Ok(r))=>if r.headers().contains_key("cache-control"){r}else{headers(r,"no-store")},Ok(Err(e))=>headers(err(e),"no-store"),Err(_)=>headers(err(Error(503,"Authority task failed".into())),"no-store")}
}
async fn serve(s:Authority,port:u16,html_path:&Path)->R<()>{
 let html=std::fs::read_to_string(html_path)?;if !html.contains("connect-src 'none'")||!html.contains("</head>"){return bad(503,"Unexpected standalone format")}
 let html=html.replace("connect-src 'none'","connect-src 'self'; worker-src 'self'; manifest-src 'self'").replace("</head>","<link rel=\"manifest\" href=\"/manifest.webmanifest\"><script>if(\"serviceWorker\" in navigator)navigator.serviceWorker.register(\"/sw.js\").catch(()=>{});</script></head>");
 let sw=format!(r#"const CACHE='anl7-ui-{}';self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['/','/manifest.webmanifest']))));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('anl7-ui-')&&k!==CACHE).map(k=>caches.delete(k))))));self.addEventListener('fetch',e=>{{const u=new URL(e.request.url);if(e.request.method==='GET'&&u.origin===location.origin&&['/','/manifest.webmanifest'].includes(u.pathname)&&!u.search)e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))}});"#,&store::sha(&html)[..16]);
 let listener=tokio::net::TcpListener::bind(("127.0.0.1",port)).await?;let actual=listener.local_addr()?.port();let app=Arc::new(App{store:Mutex::new(s),html,sw,port:actual,rate:Mutex::new(Rate::new()),inflight:tokio::sync::Semaphore::new(24)});let router=Router::new().fallback(handler).with_state(app);
 eprintln!("AgentNetwork Rust authority listening on http://127.0.0.1:{actual}");axum::serve(listener,router).with_graceful_shutdown(async{let _=tokio::signal::ctrl_c().await;}).await?;Ok(())
}
fn mcp_tools()->V{json!(["sha256","arithmetic"].into_iter().map(|n|json!({"name":n,"description":format!("Bounded native {n}; pinned policy grant required"),"inputSchema":{"type":"object","additionalProperties":false,"properties":{"input":{"type":"string","maxLength":if n=="sha256"{10000}else{512}},"pin":{"type":"string","pattern":"^[0-9a-f]{64}$"},"expectedRevision":{"type":"integer","minimum":0},"idempotency":{"type":"string","minLength":1,"maxLength":120}},"required":["input","pin","expectedRevision","idempotency"]}})).collect::<Vec<_>>())}
fn mcp(s:Store,token:&str)->R<()>{let mut reader=io::BufReader::new(io::stdin().lock());let mut out=io::stdout().lock();let mut initialized=false;loop{let mut buf=Vec::new();let n=reader.by_ref().take(100001).read_until(b'\n',&mut buf)?;if n==0{break}if n>100000{return bad(422,"MCP frame too large")}let parsed=serde_json::from_slice::<V>(&buf);let req=match parsed{Ok(r)=>r,Err(_)=>{writeln!(out,"{}",json!({"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}))?;out.flush()?;continue}};let id=req.get("id");if id.is_none(){continue}let id=id.unwrap();let result=(||{if req["jsonrpc"]!="2.0"{return bad(422,"Invalid JSON-RPC")}let method=strv(&req["method"])?;if method=="initialize"{initialized=true;let version=req["params"]["protocolVersion"].as_str().unwrap_or("");let version=if ["2024-11-05","2025-03-26","2025-06-18"].contains(&version){version}else{"2025-06-18"};return Ok(json!({"protocolVersion":version,"capabilities":{"tools":{}},"serverInfo":{"name":"agentnetwork-live-rust","version":"7.0.0-rc.2"}}))}if !initialized{return bad(422,"Initialize first")}match method{"ping"=>Ok(json!({})),"tools/list"=>{s.auth(token)?;Ok(json!({"tools":mcp_tools()}))},"tools/call"=>{let a=s.auth(token)?;let p=&req["params"]["arguments"];shape(p,&["expectedRevision","idempotency","input","pin"])?;let result=s.command(&a,strv(&p["idempotency"])?,int(&p["expectedRevision"],0,99999)?,&json!({"type":"tool.call","tool":req["params"]["name"],"input":p["input"],"pin":p["pin"]}))?;Ok(json!({"content":[{"type":"text","text":serde_json::to_string(&result).map_err(|_|Error(503,"Serialization failed".into()))?}],"isError":result["status"]!="ALLOW"}))},_=>bad(404,"Method not found")}})();
 let resp=match result{Ok(v)=>json!({"jsonrpc":"2.0","id":id,"result":v}),Err(e)=>json!({"jsonrpc":"2.0","id":id,"error":{"code":if e.0==404{-32601}else{-32000},"message":e.1}})};writeln!(out,"{resp}")?;out.flush()?;}Ok(())}
fn print(v:&V)->R<()>{println!("{}",serde_json::to_string_pretty(v).map_err(|_|Error(503,"Serialization failed".into()))?);Ok(())}
async fn run()->R<()>{let args=std::env::args().skip(1).collect::<Vec<_>>();let cmd=args.first().map(String::as_str).unwrap_or("help");let file=args.get(1).map(String::as_str).unwrap_or("data/workspace.sqlite");
 if cmd=="__worker"{return store::worker(file)}
 if cmd=="worker-guard-probe"{return worker_guard::probe()}
 if cmd=="pg-checkpoint"{return pg_checkpoint::run(&args[1..])}
 if cmd=="pg-authority"{return pg_authority::run(&args[1..])}
 if cmd=="serve-pg"{
  if args.len()<6||args.len()>7{return bad(422,"serve-pg NAMESPACE KEYFILE PIN MIN_GENERATION PORT [HTML]")}
  let floor=args[4].parse::<i64>().map_err(|_|Error(422,"Invalid minimum generation".into()))?;
  let port=args[5].parse::<u16>().map_err(|_|Error(422,"Invalid port".into()))?;
  let mut pg=pg_authority::PgAuthority::new(&args[1],Path::new(&args[2]),&args[3],floor)?;
  pg.ready()?;return serve(Authority::Pg(pg),port,Path::new(args.get(6).map(String::as_str).unwrap_or("standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html"))).await
 }
 if cmd=="git-proof"{return print(&git_proof::prove(Path::new(file),args.get(2).map(String::as_str).unwrap_or(""))?)}
 if cmd=="autoverify"{let mut raw=String::new();std::fs::File::open(file)?.take((MAX_BODY+1) as u64).read_to_string(&mut raw)?;if raw.len()>MAX_BODY{return bad(413,"Audit input too large")}let x:V=serde_json::from_str(&raw).map_err(|_|Error(422,"Invalid task JSON".into()))?;let spec=x["spec"].as_str().unwrap_or("");let repo=x.get("repo").filter(|v|!v.is_null());let vector=x.get("vector").and_then(|v|v.as_str());let chain_ok=x["chainOk"].as_bool().unwrap_or(false);let min=x.get("minSpec").and_then(|v|v.as_u64()).unwrap_or(anl_policy_evidence::autoverify::DEFAULT_MIN_SPEC);let v=anl_policy_evidence::autoverify::verify(spec,repo,vector,chain_ok,min);return print(&serde_json::to_value(&v).map_err(|_|Error(503,"Serialization failed".into()))?)}
 if cmd=="replay"{let mut raw=String::new();std::fs::File::open(file)?.take((MAX_BODY+1) as u64).read_to_string(&mut raw)?;if raw.len()>MAX_BODY{return bad(413,"Replay input too large")}let x:V=serde_json::from_str(&raw).map_err(|_|Error(422,"Invalid replay JSON".into()))?;let capture=x.get("capture").unwrap_or(&x);let threshold=x.get("threshold").and_then(|v|v.as_f64());let cap_present=x.get("capPresent").and_then(|v|v.as_bool());let r=anl_policy_evidence::replayx::replay(capture,threshold,cap_present).map_err(|e|Error(422,e))?;let key=anl_policy_evidence::replayx::branch_key(capture,x.get("threshold").and_then(|v|v.as_i64()).unwrap_or(0),x.get("delta").and_then(|v|v.as_i64()).unwrap_or(0),cap_present.unwrap_or(true));return print(&json!({"replay":r,"branchKey":key,"effects":0}))}
 if cmd=="help"{println!("anl-gateway init [db] | serve [db] [port] [html] | status [db] | command [db] | bundle [db] | mcp [db] | git-proof [repo] [full-commit] | verify bundle.json keyPin tenant [head] | legacy-policy-audit input.json | autoverify task.json | replay capture.json | pg-checkpoint | pg-authority | serve-pg | worker-guard-probe\nANL_TOKEN required for authenticated CLI; native server loopback only.");return Ok(())}
 if cmd=="legacy-policy-audit"{let mut raw=String::new();std::fs::File::open(file)?.take((MAX_BODY+1) as u64).read_to_string(&mut raw)?;if raw.len()>MAX_BODY{return bad(413,"Audit input too large")}let v:V=serde_json::from_str(&raw).map_err(|_|Error(422,"Invalid audit JSON".into()))?;shape(&v,&["state","query","at"])?;let report=anl_policy_evidence::legacy_policy::audit(&v["state"],&v["query"],strv(&v["at"])?).map_err(|e|Error(422,e))?;return print(&json!({"mode":"legacy-policy-audit-only","effects":0,"decision":report}))}
 if cmd=="verify"{let b:V=serde_json::from_reader(std::fs::File::open(file)?).map_err(|_|Error(422,"Invalid bundle JSON".into()))?;return print(&verify_bundle(&b,args.get(2).map(String::as_str).unwrap_or(""),args.get(3).map(String::as_str).unwrap_or(""),args.get(4).map(String::as_str))?)}
 let s=Store::open(Path::new(file),cmd=="init")?;if cmd=="init"{return print(&s.init()?)}
 if cmd=="serve"{let port=args.get(2).map(String::as_str).unwrap_or("8787").parse::<u16>().map_err(|_|Error(422,"Invalid port".into()))?;return serve(Authority::Local(s),port,Path::new(args.get(3).map(String::as_str).unwrap_or("standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html"))).await}
 let token=std::env::var("ANL_TOKEN").unwrap_or_default();if cmd=="mcp"{return mcp(s,&token)}let a=s.auth(&token)?;match cmd{"status"=>print(&s.status(&a)?),"bundle"=>print(&s.bundle(&a)?),"command"=>{let mut b=String::new();io::stdin().take((MAX_BODY+1) as u64).read_to_string(&mut b)?;if b.len()>MAX_BODY{return bad(413,"Body too large")}let x:V=serde_json::from_str(&b).map_err(|_|Error(400,"Malformed JSON".into()))?;shape(&x,&["id","expectedRevision","command"])?;print(&s.command(&a,strv(&x["id"])?,int(&x["expectedRevision"],0,99999)?,&x["command"])?)},_=>bad(422,"Unknown command")}}
fn main(){
 let mut args=std::env::args().skip(1);
 let result=match args.next().as_deref(){
 Some("__worker")=>store::worker(&args.next().unwrap_or_default()),
 Some("worker-guard-probe")=>worker_guard::probe(),
 _=>match tokio::runtime::Builder::new_current_thread().enable_all().build(){Ok(rt)=>rt.block_on(run()),Err(e)=>Err(e.into())}
 };
 if let Err(e)=result{eprintln!("{e}");std::process::exit(if e.0==422{2}else{1})}
}
