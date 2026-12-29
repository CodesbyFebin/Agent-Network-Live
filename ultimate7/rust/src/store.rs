//! Native authority. The Node implementation is a compatibility oracle, never invoked here.
mod workflows;
use anl_policy_evidence::{canonical, digest as digest_json, evaluate, Facts, verify_ed25519};
use base64::{Engine as _,engine::general_purpose::{STANDARD,URL_SAFE_NO_PAD}};
use chacha20poly1305::{XChaCha20Poly1305,XNonce,KeyInit,aead::Aead};
use ed25519_dalek::{Signer,SigningKey,pkcs8::{DecodePrivateKey,EncodePrivateKey}};
use rand::{RngCore,rngs::OsRng};
use rusqlite::{Connection,OptionalExtension,params};
use serde_json::{Value as V,json};
use sha2::{Sha256,Digest};
use std::{collections::HashSet,fs,io::{Read,Write},path::Path,time::{SystemTime,UNIX_EPOCH,Duration}};
pub const VERSION:&str="anl-v7.1";
pub const MAX_BODY:usize=512*1024;
const ZERO:&str="0000000000000000000000000000000000000000000000000000000000000000";
#[derive(Debug,Clone)] pub struct Error(pub u16,pub String);
impl std::fmt::Display for Error {fn fmt(&self,f:&mut std::fmt::Formatter<'_>)->std::fmt::Result{write!(f,"{}",self.1)}}
impl std::error::Error for Error {}
pub type R<T>=Result<T,Error>;
pub fn bad<T>(status:u16,msg:impl Into<String>)->R<T>{Err(Error(status,msg.into()))}
fn internal(_:impl std::fmt::Display)->Error{Error(503,"Storage or cryptographic operation failed".into())}
impl From<rusqlite::Error> for Error {fn from(e:rusqlite::Error)->Self{internal(e)}}
impl From<std::io::Error> for Error {fn from(e:std::io::Error)->Self{internal(e)}}
pub fn now()->i64{SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as i64}
pub fn sha(b:impl AsRef<[u8]>)->String{hex::encode(Sha256::digest(b))}
pub fn dig(v:&V)->R<String>{digest_json(v).map_err(|e|Error(422,e))}
fn canon(v:&V)->R<String>{canonical(v).map_err(|e|Error(422,e))}
fn parse(s:&str)->R<V>{serde_json::from_str(s).map_err(|_|Error(503,"Stored JSON invalid".into()))}
fn rand_bytes<const N:usize>()->[u8;N]{let mut b=[0;N];OsRng.fill_bytes(&mut b);b}
fn id()->String{hex::encode(rand_bytes::<16>())}
fn token()->String{format!("anl7_{}",URL_SAFE_NO_PAD.encode(rand_bytes::<32>()))}
pub fn strv(v:&V)->R<&str>{v.as_str().ok_or_else(||Error(422,"Text required".into()))}
pub fn text(v:&V,min:usize,max:usize)->R<&str>{let s=strv(v)?;let l=s.encode_utf16().count();if l<min||l>max{return bad(422,"Invalid text length")}Ok(s)}
pub fn int(v:&V,min:i64,max:i64)->R<i64>{v.as_i64().filter(|x|*x>=min&&*x<=max).ok_or_else(||Error(422,"Invalid integer".into()))}
fn ishex(s:&str,n:usize)->bool{s.len()==n&&s.bytes().all(|x|x.is_ascii_digit()||(b'a'..=b'f').contains(&x))}
fn hash(v:&V)->R<&str>{let s=strv(v)?;if !ishex(s,64){return bad(422,"Invalid SHA-256")}Ok(s)}
fn identity(v:&V)->R<&str>{let s=strv(v)?;if !ishex(s,32){return bad(422,"Invalid identity")}Ok(s)}
pub fn shape(v:&V,keys:&[&str])->R<()>{let o=v.as_object().ok_or_else(||Error(422,"Invalid command shape".into()))?;if o.len()!=keys.len()||keys.iter().any(|k|!o.contains_key(*k)){return bad(422,"Invalid command shape")}Ok(())}
fn role(s:&str)->i32{match s{"reader"=>0,"operator"=>1,"admin"=>2,_=>-1}}
fn check_role(a:&Actor,r:&str)->R<()>{if role(&a.role)<role(r){return bad(403,"Role denied")}Ok(())}
fn tool(v:&V)->R<&str>{let s=strv(v)?;if s!="sha256"&&s!="arithmetic"{return bad(422,"Unsupported built-in tool")}Ok(s)}
fn map(v:&V)->R<&serde_json::Map<String,V>>{v.as_object().ok_or_else(||Error(503,"Invalid protected map".into()))}
fn entry<'a>(s:&'a V,key:&str,idv:&V)->R<&'a V>{let id=identity(idv)?;s[key].get(id).ok_or_else(||Error(404,"Record missing".into()))}
fn scope(a:&str,t:&str)->String{format!("{a}:{t}")}
fn manifest(t:&str,v:i64)->V{json!({"operation":t,"schema":{"input":"string","maxLength":if t=="sha256"{10000}else{512}},"version":v})}
fn builtin_tools()->R<V>{let mut t=json!({});for n in ["sha256","arithmetic"]{let m=manifest(n,1);t[n]=json!({"manifest":m,"approved":dig(&m)?,"enabled":true})}Ok(t)}
fn initial()->R<V>{Ok(json!({"version":VERSION,"tools":builtin_tools()?,"grants":{},"principals":{},"rules":[],"last":{},"jobs":{},"tasks":{},"releases":{},"deployments":{},"contexts":{}}))}
fn flag(v:&V)->bool{v.as_bool()==Some(true)}
#[derive(Clone,Debug)] pub struct Actor{pub tenant:String,pub id:String,pub role:String,pub token_digest:String,pub session:Option<String>}
pub struct Store{pub db:Connection,key:SigningKey,pub pin:String,jwk:V,queue_key:[u8;32]}
struct Row{revision:i64,state:V,head:String,ledger:Vec<V>}
fn key_jwk(key:&SigningKey)->V{json!({"crv":"Ed25519","x":URL_SAFE_NO_PAD.encode(key.verifying_key().as_bytes()),"kty":"OKP"})}
fn sig(key:&SigningKey,body:&V)->R<String>{Ok(hex::encode(key.sign(canon(body)?.as_bytes()).to_bytes()))}
fn verify_sig(key:&[u8;32],body:&V,s:&V)->R<()>{let st=strv(s)?;if !ishex(st,128){return bad(422,"Invalid signature")}let raw=hex::decode(st).map_err(internal)?;let fixed:[u8;64]=raw.try_into().map_err(|_|Error(422,"Invalid signature".into()))?;verify_ed25519(body,key,&fixed).map_err(|_|Error(422,"Invalid signature".into()))}
pub fn verify_bundle(bundle:&V,pin:&str,tenant:&str,expected:Option<&str>)->R<V>{
 shape(bundle,&["checkpoint","publicKey","signature","ledger","state"])?;
 if !ishex(pin,64)||!ishex(tenant,32){return bad(422,"Invalid independent pin or tenant")}
 let cp=&bundle["checkpoint"];shape(cp,&["domain","version","tenant","count","head","stateRoot","signer"])?;
 if cp["domain"]!="anl.checkpoint.v1"||cp["version"]!=VERSION||cp["tenant"]!=tenant||cp["signer"]!=pin||bundle["state"]["version"]!=VERSION{return bad(422,"Checkpoint identity or version invalid")}
 let head=hash(&cp["head"])?;hash(&cp["stateRoot"])?;if let Some(e)=expected{if e!=head{return bad(422,"Checkpoint head mismatch")}}
 let jwk=&bundle["publicKey"];shape(jwk,&["crv","x","kty"])?;
 if jwk["crv"]!="Ed25519"||jwk["kty"]!="OKP"||dig(jwk)?!=pin{return bad(422,"Untrusted signer")}
 let raw=URL_SAFE_NO_PAD.decode(strv(&jwk["x"])?).map_err(|_|Error(422,"Invalid JWK".into()))?;
 let pubkey:[u8;32]=raw.try_into().map_err(|_|Error(422,"Invalid JWK".into()))?;
 verify_sig(&pubkey,cp,&bundle["signature"])?;
 let count=int(&cp["count"],1,100000)?;let ledger=bundle["ledger"].as_array().ok_or_else(||Error(422,"Ledger required".into()))?;
 if ledger.len()!=count as usize{return bad(422,"Ledger length invalid")}
 let mut prev=ZERO.to_owned();
 for (i,r) in ledger.iter().enumerate(){shape(r,&["body","hash","signature"])?;let b=&r["body"];
 shape(b,&["domain","version","tenant","seq","prev","actor","operation","requestDigest","outcome","revision","stateRoot","at","signer"])?;
 identity(&b["actor"])?;hash(&b["stateRoot"])?;hash(&b["requestDigest"])?;int(&b["at"],0,9007199254740991)?;
 if b["domain"]!="anl.receipt.v1"||b["version"]!=VERSION||b["tenant"]!=tenant||b["signer"]!=pin||b["seq"]!=i as i64||b["revision"]!=i as i64||b["prev"]!=prev||dig(b)?!=hash(&r["hash"])?{return bad(422,format!("Invalid receipt {i}"))}
 verify_sig(&pubkey,b,&r["signature"])?;
 if let Some(e)=b["outcome"].get("evidence"){let f:Facts=serde_json::from_value(e["facts"].clone()).map_err(|_|Error(422,"Malformed historical facts".into()))?;let (allow,reason)=evaluate(&f);hash(&e["inputDigest"])?;if e["actor"]!=b["actor"]||e["at"]!=b["at"]||(!allow&&(e["decision"]!="DENY"||e["reason"]!=reason))||(allow&&e["decision"]=="ALLOW"&&(e["reason"]!=reason||hash(&e["outputDigest"]).is_err()))||(allow&&e["decision"]=="DENY"&&e["reason"]!="invalid bounded tool input")||!(e["decision"]=="ALLOW"||e["decision"]=="DENY"){return bad(422,"Historical decision invalid")}}
 prev=hash(&r["hash"])?.into();}
 if prev!=head||ledger.last().unwrap()["body"]["stateRoot"]!=cp["stateRoot"]||dig(&bundle["state"])?!=strv(&cp["stateRoot"])?{return bad(422,"State or head commitment mismatch")}
 Ok(json!({"valid":true,"tenant":tenant,"count":count,"head":head,"stateRoot":cp["stateRoot"],"trust":"signature matches supplied key pin; independent head required for rollback detection"}))
}
fn private_file(path:&Path,content:&[u8])->R<()>{let mut open=fs::OpenOptions::new();open.create_new(true).write(true);
 #[cfg(unix)] {use std::os::unix::fs::OpenOptionsExt;open.mode(0o600);}
 let mut f=open.open(path)?;f.write_all(content)?;f.sync_all()?;Ok(())}
fn refuse_symlink(path:&Path)->R<()>{match fs::symlink_metadata(path){Ok(m) if !m.is_file()||m.file_type().is_symlink()=>bad(503,"Regular file required"),Ok(_)=>Ok(()),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),Err(e)=>Err(e.into())}}
impl Store{
 pub fn open(path:&Path,create:bool)->R<Self>{
 let keypath=std::path::PathBuf::from(format!("{}.ed25519.pem",path.display()));if let Some(p)=path.parent(){if !p.as_os_str().is_empty(){fs::create_dir_all(p)?;}}
 refuse_symlink(path)?;refuse_symlink(&keypath)?;
 if !keypath.exists(){if !create||path.exists(){return bad(503,"Signing key missing")}let k=SigningKey::from_bytes(&rand_bytes::<32>());let der=k.to_pkcs8_der().map_err(internal)?;let pem=format!("-----BEGIN PRIVATE KEY-----\n{}\n-----END PRIVATE KEY-----\n",STANDARD.encode(der.as_bytes()));private_file(&keypath,pem.as_bytes())?;}
 Self::open_with_key(path,&keypath,create)
 }
 pub(crate) fn load_key(keypath:&Path)->R<SigningKey>{
 refuse_symlink(keypath)?;
 let pem=fs::read_to_string(keypath)?;if pem.len()>4096{return bad(503,"Signing key size invalid")}
 let b64=pem.lines().filter(|l|!l.starts_with("-----")).collect::<String>();let der=STANDARD.decode(b64).map_err(internal)?;
 SigningKey::from_pkcs8_der(&der).map_err(internal)
 }
 pub(crate) fn open_with_key(path:&Path,keypath:&Path,create:bool)->R<Self>{
 refuse_symlink(path)?;let key=Self::load_key(keypath)?;
 let jwk=key_jwk(&key);let pin=dig(&jwk)?;let mut h=Sha256::new();h.update(b"anl.queue.encryption.v1\0");h.update(key.to_bytes());let queue_key:[u8;32]=h.finalize().into();
 if !path.exists(){if !create{return bad(503,"Database missing")}private_file(path,b"")?;}
 #[cfg(unix)] {use std::os::unix::fs::PermissionsExt;for f in [path,keypath]{fs::set_permissions(f,fs::Permissions::from_mode(0o600))?;}}
 let db=Connection::open(path)?;db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,state TEXT NOT NULL,head TEXT NOT NULL); CREATE TABLE IF NOT EXISTS receipts(tenant TEXT NOT NULL,seq INTEGER NOT NULL,body TEXT NOT NULL,hash TEXT NOT NULL,signature TEXT NOT NULL,PRIMARY KEY(tenant,seq),FOREIGN KEY(tenant) REFERENCES tenants(id)); CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY,tenant TEXT NOT NULL,actor TEXT NOT NULL,FOREIGN KEY(tenant) REFERENCES tenants(id),UNIQUE(tenant,actor)); CREATE TABLE IF NOT EXISTS job_inputs(tenant TEXT NOT NULL,id TEXT NOT NULL,input TEXT NOT NULL,PRIMARY KEY(tenant,id),FOREIGN KEY(tenant) REFERENCES tenants(id)); CREATE TABLE IF NOT EXISTS idem(tenant TEXT NOT NULL,actor TEXT NOT NULL,op TEXT NOT NULL,request TEXT NOT NULL,response TEXT NOT NULL,PRIMARY KEY(tenant,actor,op),FOREIGN KEY(tenant) REFERENCES tenants(id)); CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,tenant TEXT NOT NULL,actor TEXT NOT NULL,id TEXT NOT NULL,UNIQUE(tenant,id),FOREIGN KEY(tenant) REFERENCES tenants(id)); CREATE TABLE IF NOT EXISTS source_cas(tenant TEXT NOT NULL,digest TEXT NOT NULL,cipher TEXT NOT NULL,PRIMARY KEY(tenant,digest),FOREIGN KEY(tenant) REFERENCES tenants(id));")?;
 Ok(Self{db,key,pin,jwk,queue_key})
 }
 // Called before import and after every authoritative snapshot restore. The
 // snapshot envelope also authenticates the entire database, including indexes.
 pub(crate) fn validate_recovery(&self)->R<usize>{
 let quick:String=self.db.query_row("PRAGMA quick_check",[],|r|r.get(0))?;
 if quick!="ok" {return bad(503,"SQLite snapshot integrity failure")}
 let fk:i64=self.db.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get(0))?;
 if fk!=0{return bad(503,"SQLite snapshot foreign-key failure")}
 let mut st=self.db.prepare("SELECT id FROM tenants ORDER BY id LIMIT 129")?;
 let tenants=st.query_map([],|r|r.get::<_,String>(0))?.collect::<Result<Vec<_>,_>>()?;
 if tenants.is_empty()||tenants.len()>128{return bad(503,"Snapshot tenant bound")}
 for tenant in &tenants{
 let r=self.row(tenant)?;
 let objects=r.state.get("sourceObjects").and_then(|v|v.as_object());
 let mut q=self.db.prepare("SELECT digest,cipher FROM source_cas WHERE tenant=?")?;
 let mut rows=q.query([tenant])?;let mut count=0usize;
 while let Some(row)=rows.next()?{let d:String=row.get(0)?;let c:String=row.get(1)?;let obj=objects.and_then(|v|v.get(&d)).ok_or_else(||Error(503,"Uncommitted source CAS row".into()))?;
 if !ishex(&d,64)||!c.starts_with("enc1:"){return bad(503,"Invalid encrypted CAS row")}
 let plain=self.decrypt(tenant,&d,&c)?;if sha(&plain)!=d||obj["bytes"]!=plain.len(){return bad(503,"Recovered source commitment mismatch")}count+=1;
 }
 if count!=objects.map_or(0,|m|m.len()){return bad(503,"Missing encrypted CAS row")}
 let mut q=self.db.prepare("SELECT id,input FROM job_inputs WHERE tenant=?")?;let mut rows=q.query([tenant])?;let mut count=0usize;
 while let Some(row)=rows.next()?{let id:String=row.get(0)?;let c:String=row.get(1)?;let j=&r.state["jobs"][&id];
 if !ishex(&id,32)||!c.starts_with("enc1:")||!matches!(j["status"].as_str(),Some("queued"|"leased"))||sha(self.decrypt(tenant,&id,&c)?)!=strv(&j["inputDigest"])?{return bad(503,"Recovered job input commitment mismatch")}count+=1;}
 if count!=r.state["jobs"].as_object().ok_or_else(||Error(503,"Invalid jobs".into()))?.values().filter(|j|matches!(j["status"].as_str(),Some("queued"|"leased"))).count(){return bad(503,"Missing encrypted queue input")}
 }
 Ok(tenants.len())
 }
 pub(crate) fn snapshot(&self,dest:&Path)->R<()>{let path=dest.to_str().ok_or_else(||Error(422,"Snapshot path encoding".into()))?;self.db.execute("VACUUM INTO ?",[path])?;Ok(())}
 fn atomic<T>(&self,f:impl FnOnce()->R<T>)->R<T>{ self.db.execute_batch("BEGIN IMMEDIATE")?;match f(){Ok(v)=>match self.db.execute_batch("COMMIT"){Ok(())=>Ok(v),Err(e)=>{let _=self.db.execute_batch("ROLLBACK");Err(e.into())}},Err(e)=>{let _=self.db.execute_batch("ROLLBACK");Err(e)}}}
 fn cp(&self,tenant:&str,r:&Row)->R<V>{let cp=json!({"domain":"anl.checkpoint.v1","version":VERSION,"tenant":tenant,"count":r.revision+1,"head":r.head,"stateRoot":dig(&r.state)?,"signer":self.pin});Ok(json!({"checkpoint":cp,"publicKey":self.jwk,"signature":sig(&self.key,&cp)?,"ledger":r.ledger,"state":r.state}))}
 fn row(&self,tenant:&str)->R<Row>{let (revision,state,head):(i64,String,String)=self.db.query_row("SELECT revision,state,head FROM tenants WHERE id=?",[tenant],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?.ok_or_else(||Error(404,"Unknown tenant".into()))?;
 if !(0..100000).contains(&revision){return bad(503,"Ledger limit exceeded")}
 let mut q=self.db.prepare("SELECT body,hash,signature FROM receipts WHERE tenant=? ORDER BY seq LIMIT 100001")?;
 let raw=q.query_map([tenant],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?)))?.collect::<Result<Vec<_>,_>>()?;
 let mut ledger=Vec::with_capacity(raw.len());for (b,h,s) in raw{ledger.push(json!({"body":parse(&b)?,"hash":h,"signature":s}));}
 let row=Row{revision,state:parse(&state)?,head,ledger};let bundle=self.cp(tenant,&row)?;verify_bundle(&bundle,&self.pin,tenant,Some(&row.head)).map_err(|_|Error(503,"Ledger or state verification failed".into()))?;Ok(row)}
 fn append(&self,tenant:&str,actor:&str,revision:i64,prev:&str,state:&V,operation:&str,request:&str,outcome:&V,at:i64)->R<V>{if revision>=100000{return bad(503,"Ledger limit exceeded")}let body=json!({"domain":"anl.receipt.v1","version":VERSION,"tenant":tenant,"seq":revision,"prev":prev,"actor":actor,"operation":operation,"requestDigest":request,"outcome":outcome,"revision":revision,"stateRoot":dig(state)?,"at":at,"signer":self.pin});let h=dig(&body)?;let signature=sig(&self.key,&body)?;self.db.execute("INSERT INTO receipts VALUES (?,?,?,?,?)",params![tenant,revision,canon(&body)?,h,signature])?;self.db.execute("UPDATE tenants SET revision=?,state=?,head=? WHERE id=?",params![revision,canon(state)?,h,tenant])?;Ok(json!({"body":body,"hash":h,"signature":signature}))}
 pub fn init(&self)->R<V>{self.atomic(||{let tenant=id();let actor=id();let token=token();let mut s=initial()?;let at=now();s["principals"][&actor]=json!({"role":"admin","enabled":true,"tokenDigest":sha(&token)});for n in ["sha256","arithmetic"]{s["grants"][scope(&actor,n)]=json!({"pin":s["tools"][n]["approved"],"remaining":1000,"expires":at+86400000,"enabled":true})}self.db.execute("INSERT INTO tenants VALUES (?,?,?,?)",params![tenant,0,canon(&s)?,ZERO])?;self.db.execute("INSERT INTO tokens VALUES (?,?,?)",params![sha(&token),tenant,actor])?;let r=self.append(&tenant,&actor,0,ZERO,&s,"tenant.init",&dig(&json!({"tenant":tenant,"actor":actor}))?,&json!({"status":"created"}),at)?;Ok(json!({"tenant":tenant,"actor":actor,"token":token,"keyPin":self.pin,"head":r["hash"],"revision":0}))})}
 pub fn auth(&self,t:&str)->R<Actor>{
 let denied=||Error(401,"Authentication required".into());
 let (session,tail)=if let Some(x)=t.strip_prefix("anl7s_"){(true,x)}else if let Some(x)=t.strip_prefix("anl7_"){(false,x)}else{return Err(denied())};
 if tail.len()!=43||!tail.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'||b==b'_'){return Err(denied())}
 let h=sha(t);let (tenant,id,sid):(String,String,Option<String>)=if session{
 self.db.query_row("SELECT tenant,actor,id FROM sessions WHERE hash=?",[&h],|r|Ok((r.get(0)?,r.get(1)?,Some(r.get(2)?)))).optional()?.ok_or_else(denied)?
 }else{self.db.query_row("SELECT tenant,actor FROM tokens WHERE hash=?",[&h],|r|Ok((r.get(0)?,r.get(1)?,None))).optional()?.ok_or_else(denied)?};
 let r=self.row(&tenant)?;let role_=r.state["principals"][&id]["role"].as_str().unwrap_or("").to_owned();
 let a=Actor{tenant,id,role:role_,token_digest:h,session:sid};self.check_auth(&a,&r.state)?;Ok(a)
 }
 fn check_auth(&self,a:&Actor,s:&V)->R<()>{
 let p=&s["principals"][&a.id];if !flag(&p["enabled"])||role(&a.role)<0||p["role"]!=a.role{return bad(401,"Authentication revoked")}
 if let Some(id)=&a.session{let v=&s["sessions"][id];if !flag(&v["enabled"])||v["actor"]!=a.id||v["digest"]!=a.token_digest||v["principalDigest"]!=p["tokenDigest"]||v["expires"].as_i64().unwrap_or(0)<=now(){return bad(401,"Session expired or revoked")}}
 else if p["tokenDigest"]!=a.token_digest{return bad(401,"Authentication revoked")}Ok(())
 }
 pub fn status(&self,a:&Actor)->R<V>{let r=self.row(&a.tenant)?;let s=&r.state;self.check_auth(a,s)?;let grants=map(&s["grants"])?.iter().filter(|(k,_)|k.starts_with(&format!("{}:",a.id))).map(|(k,v)|(k.clone(),v.clone())).collect::<serde_json::Map<_,_>>();let jobs=map(&s["jobs"])?.values().filter(|j|a.role=="admin"||j["owner"]==a.id).cloned().collect::<Vec<_>>();Ok(json!({"tenant":a.tenant,"actor":a.id,"role":a.role,"revision":r.revision,"head":r.head,"keyPin":self.pin,"tools":s["tools"],"grants":grants,"jobs":jobs,"tasks":s["tasks"],"releases":s["releases"],"deployments":s["deployments"],"mode":"Rust / SQLite; bounded native workers","authority":"rust"}))}
 pub fn bundle(&self,a:&Actor)->R<V>{self.atomic(||{let r=self.row(&a.tenant)?;self.check_auth(a,&r.state)?;check_role(a,"admin")?;self.cp(&a.tenant,&r)})}
 pub fn pull(&self,a:&Actor,after:i64)->R<V>{if after < -1{return bad(422,"Invalid cursor")}let r=self.row(&a.tenant)?;self.check_auth(a,&r.state)?;check_role(a,"admin")?;Ok(json!({"revision":r.revision,"head":r.head,"events":r.ledger.iter().filter(|v|v["body"]["seq"].as_i64().unwrap_or(-1)>after).take(100).collect::<Vec<_>>()}))}
 pub fn command(&self,a:&Actor,op:&str,rev:i64,c:&V)->R<V>{
 if op.is_empty()||op.len()>120||!op.bytes().all(|x|x.is_ascii_alphanumeric()||b"-_:.".contains(&x))||!(0..100000).contains(&rev){return bad(422,"Invalid command id or revision")}
 let typ=strv(&c["type"])?;let request=dig(&json!({"version":VERSION,"expectedRevision":rev,"command":c}))?;
 self.atomic(||{let mut r=self.row(&a.tenant)?;self.check_auth(a,&r.state)?;let old:Option<(String,String)>=self.db.query_row("SELECT request,response FROM idem WHERE tenant=? AND actor=? AND op=?",params![a.tenant,a.id,op],|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
 if let Some((h,v))=old{if h!=request{return bad(409,"Idempotency key conflict")}let mut v=parse(&v)?;if flag(&v["oneTimeToken"]){return bad(409,"One-time token already returned; request new token")}let seq=v["revision"].as_i64().ok_or_else(||Error(503,"Invalid cached receipt".into()))?;let ledger=r.ledger.get(seq as usize).ok_or_else(||Error(503,"Invalid cached receipt".into()))?;if v["receipt"]!=*ledger||v["head"]!=ledger["hash"]||ledger["body"]["requestDigest"]!=request{return bad(503,"Invalid cached response commitment")}let mut expected=ledger["body"]["outcome"].clone();expected["revision"]=json!(seq);expected["receipt"]=ledger.clone();expected["head"]=ledger["hash"].clone();if v!=expected{return bad(503,"Cached response modified")}v["replayed"]=json!(true);return Ok(v)}
 if r.revision!=rev{return bad(409,"Workspace revision conflict")}
 let at=now();let mut result=self.apply(&mut r.state,a,c,at,&r.ledger)?;let secret=result.as_object_mut().and_then(|o|o.remove("secret"));let receipt=self.append(&a.tenant,&a.id,rev+1,&r.head,&r.state,typ,&request,&result,at)?;result["revision"]=json!(rev+1);result["head"]=receipt["hash"].clone();result["receipt"]=receipt;let mut saved=result.clone();if secret.is_some(){saved["oneTimeToken"]=json!(true)}self.db.execute("INSERT INTO idem VALUES (?,?,?,?,?)",params![a.tenant,a.id,op,request,canon(&saved)?])?;if let Some(t)=secret{result["token"]=t}Ok(result)})
 }
 fn encrypt(&self,tenant:&str,id:&str,input:&str)->R<String>{let nonce=rand_bytes::<24>();let cipher=XChaCha20Poly1305::new((&self.queue_key).into());let plaintext=format!("{tenant}:{id}:{input}");let out=cipher.encrypt(XNonce::from_slice(&nonce),plaintext.as_bytes()).map_err(|_|Error(503,"Queue encryption failed".into()))?;Ok(format!("enc1:{}:{}",hex::encode(nonce),hex::encode(out)))}
 fn decrypt(&self,tenant:&str,id:&str,input:&str)->R<String>{if !input.starts_with("enc1:"){return Ok(input.into())}let parts=input.split(':').collect::<Vec<_>>();if parts.len()!=3||!ishex(parts[1],48){return bad(503,"Queue ciphertext invalid")}let nonce=hex::decode(parts[1]).map_err(internal)?;let raw=hex::decode(parts[2]).map_err(internal)?;let cipher=XChaCha20Poly1305::new((&self.queue_key).into());let plain=cipher.decrypt(XNonce::from_slice(&nonce),raw.as_ref()).map_err(|_|Error(503,"Queue authentication failed".into()))?;let p=String::from_utf8(plain).map_err(internal)?;p.strip_prefix(&format!("{tenant}:{id}:")).map(str::to_owned).ok_or_else(||Error(503,"Queue binding mismatch".into()))}
}
fn facts(s:&V,a:&Actor,t:&str,at:i64,pin:&str)->R<Facts>{
 let tool=&s["tools"][t];let grant=&s["grants"][scope(&a.id,t)];let p=&s["principals"][&a.id];
 let manifest_valid=flag(&tool["enabled"])&&dig(&tool["manifest"])?==strv(&tool["approved"])?&&tool["approved"]==pin&&tool["manifest"]["operation"]==t;
 let last=&s["last"][&a.id];let sequence_denied=s["rules"].as_array().ok_or_else(||Error(503,"Invalid rules".into()))?.iter().any(|r|flag(&r["enabled"])&&r["first"]==*last&&r["second"]==t);
 Ok(Facts{principal_active:flag(&p["enabled"]),operator:role(p["role"].as_str().unwrap_or(""))>=1,manifest_valid,grant_valid:flag(&grant["enabled"])&&grant["expires"].as_i64().unwrap_or(0)>at&&grant["remaining"].as_i64().unwrap_or(0)>=1&&grant["pin"]==pin,sequence_denied})
}
fn source(files:&V)->R<V>{let fs=files.as_array().ok_or_else(||Error(422,"Files array required".into()))?;if fs.is_empty()||fs.len()>200{return bad(422,"Invalid source files")}let mut seen=HashSet::new();let mut result=Vec::new();let mut total=0;for f in fs{shape(f,&["path","content"])?;let p=text(&f["path"],1,300)?;if p.contains('\\')||p.starts_with('/')||p.contains('\0')||p.split('/').any(|x|x.is_empty()||x=="."||x=="..")||seen.contains(p)||seen.iter().any(|x:&&str|x.starts_with(&format!("{p}/"))||p.starts_with(&format!("{x}/"))){return bad(422,"Invalid source path or collision")}seen.insert(p);let b=text(&f["content"],0,200000)?.as_bytes();total+=b.len();if total>MAX_BODY{return bad(422,"Source size limit")}result.push(json!({"path":p,"size":b.len(),"sha256":sha(b)}));}result.sort_by(|a,b|a["path"].as_str().unwrap().encode_utf16().cmp(b["path"].as_str().unwrap().encode_utf16()));Ok(json!({"digest":dig(&json!(result))?,"files":result}))}
fn policy_digest(s:&V)->R<String>{dig(&json!({"tools":s["tools"],"rules":s["rules"]}))}
fn task_seal(s:&V,t:&V)->R<String>{dig(&json!({"source":t["source"],"specDigest":t["specDigest"],"policy":policy_digest(s)?,"deps":t["deps"]}))}
fn current_task(s:&V,t:&V,seen:&mut HashSet<String>,depth:usize)->R<bool>{if depth>100||t["stage"]!="sealed"{return Ok(false)}let id=strv(&t["id"])?;if !seen.insert(id.into()){return Ok(false)}if t["seal"]!=task_seal(s,t)?{seen.remove(id);return Ok(false)}let mut ok=true;for d in t["deps"].as_array().ok_or_else(||Error(503,"Invalid dependencies".into()))?{let n=&s["tasks"][identity(&d["id"])?];if n["seal"]!=d["seal"]||!current_task(s,n,seen,depth+1)?{ok=false;break}}seen.remove(id);Ok(ok)}
fn deps_current(s:&V,t:&V)->R<bool>{for d in t["deps"].as_array().ok_or_else(||Error(503,"Invalid dependencies".into()))?{let n=&s["tasks"][identity(&d["id"])?];if n["seal"]!=d["seal"]||!current_task(s,n,&mut HashSet::new(),0)?{return Ok(false)}}Ok(true)}
fn current_release(s:&V,r:&V)->R<bool>{if r["status"]!="sealed"{return Ok(false)}let t=&s["tasks"][identity(&r["task"])?];Ok(current_task(s,t,&mut HashSet::new(),0)?&&t["seal"]==r["taskSeal"]&&r["seal"]==dig(&json!({"task":r["task"],"taskSeal":r["taskSeal"],"version":r["version"]}))?)}
fn own(a:&Actor,v:&V,admin:bool)->R<()>{if v["owner"]!=a.id&&!(admin&&a.role=="admin"){return bad(403,"Owner mismatch")}Ok(())}
// Arithmetic grammar is intentionally bounded and does not evaluate code.
struct Math<'a>{b:&'a [u8],i:usize,depth:usize}
impl Math<'_>{fn ws(&mut self){while self.b.get(self.i).is_some_and(|b|b.is_ascii_whitespace()){self.i+=1}}fn peek(&mut self)->Option<u8>{self.ws();self.b.get(self.i).copied()}fn finite(v:f64)->R<f64>{if !v.is_finite()||v.abs()>1e100{return bad(422,"Arithmetic overflow")}Ok(v)}
 fn atom(&mut self)->R<f64>{self.depth+=1;if self.depth>40{return bad(422,"Expression too deep")}let v=match self.peek(){Some(b'-')=>{self.i+=1;-self.atom()?},Some(b'(')=>{self.i+=1;let v=self.expr()?;if self.peek()!=Some(b')'){return bad(422,"Invalid parentheses")}self.i+=1;v},_=>{let start=self.i;while self.b.get(self.i).is_some_and(|b|b.is_ascii_digit()){self.i+=1}if start==self.i{return bad(422,"Expected number")}if self.b.get(self.i)==Some(&b'.'){self.i+=1;let d=self.i;while self.b.get(self.i).is_some_and(|b|b.is_ascii_digit()){self.i+=1}if d==self.i{return bad(422,"Expected fraction")}}std::str::from_utf8(&self.b[start..self.i]).map_err(internal)?.parse::<f64>().map_err(|_|Error(422,"Invalid number".into()))?}};self.depth-=1;Self::finite(v)}
 fn term(&mut self)->R<f64>{let mut v=self.atom()?;while let Some(op @ (b'*'|b'/'|b'%'))=self.peek(){self.i+=1;let n=self.atom()?;v=Self::finite(match op{b'*'=>v*n,b'/'=>v/n,_=>v%n})?}Ok(v)}
 fn expr(&mut self)->R<f64>{let mut v=self.term()?;while let Some(op @ (b'+'|b'-'))=self.peek(){self.i+=1;let n=self.term()?;v=Self::finite(if op==b'+'{v+n}else{v-n})?}Ok(v)}
}
pub fn builtin(t:&str,input:&str)->R<String>{match t{"sha256"=>{if input.encode_utf16().count()>10000{return bad(422,"Input exceeds limit")}Ok(sha(input))},"arithmetic"=>{if input.is_empty()||input.encode_utf16().count()>512{return bad(422,"Input exceeds limit")}let normalized=input.chars().map(|c|if c.is_whitespace()||c=='\u{feff}'{' '}else{c}).collect::<String>();let mut m=Math{b:normalized.as_bytes(),i:0,depth:0};let n=m.expr()?;if m.peek().is_some(){return bad(422,"Unexpected input")}Ok(if n==0.0{"0".into()}else{ryu_js::Buffer::new().format_finite(n).to_owned()})},_=>bad(422,"Unsupported tool")}}
pub fn worker(t:&str)->R<()>{crate::worker_guard::install()?;let mut input=String::new();std::io::stdin().take(40001).read_to_string(&mut input)?;if input.len()>40000{return bad(422,"Worker input limit")}let out=builtin(t,&input)?;print!("{out}");Ok(())}
fn execute_worker(t:&str,input:&str)->R<String>{use std::process::{Command,Stdio};use wait_timeout::ChildExt;let mut cmd=Command::new(std::env::current_exe()?);cmd.arg("__worker").arg(t).env_clear().stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
 #[cfg(unix)] {use std::os::unix::process::CommandExt;unsafe{cmd.pre_exec(||{let cpu=libc::rlimit{rlim_cur:2,rlim_max:2};let mem=libc::rlimit{rlim_cur:256*1024*1024,rlim_max:256*1024*1024};if libc::setrlimit(libc::RLIMIT_CPU,&cpu)!=0||libc::setrlimit(libc::RLIMIT_AS,&mem)!=0{return Err(std::io::Error::last_os_error())}#[cfg(target_os="linux")]{if libc::prctl(libc::PR_SET_NO_NEW_PRIVS,1,0,0,0)!=0{return Err(std::io::Error::last_os_error())}}Ok(())});}}
 let mut child=cmd.spawn()?;let write=child.stdin.take().ok_or_else(||Error(503,"Worker stdin missing".into()))?.write_all(input.as_bytes());if write.is_err(){let _=child.kill();let _=child.wait();return bad(503,"Worker input failed")}let status=child.wait_timeout(Duration::from_secs(3))?;match status{Some(s) if s.success()=>{let mut out=String::new();child.stdout.take().ok_or_else(||Error(503,"Worker stdout missing".into()))?.take(4097).read_to_string(&mut out)?;if out.len()>4096{return bad(503,"Worker output limit")}Ok(out)},Some(s) if s.code()==Some(2)=>bad(422,"Invalid bounded tool input"),Some(_)=>bad(503,"Worker failed"),None=>{let _=child.kill();let _=child.wait();bad(503,"Worker timeout")}}}
impl Store{
 fn call(&self,s:&mut V,a:&Actor,t:&str,input:&str,pin:&str,at:i64)->R<V>{let f=facts(s,a,t,at,pin)?;let (allow,reason)=evaluate(&f);let outcome=if allow{match execute_worker(t,input){Ok(o)=>Some(o),Err(e) if e.0==422=>None,Err(e)=>return Err(e)}}else{None};
 let reason=if allow&&outcome.is_none(){"invalid bounded tool input"}else{reason};let decision=if outcome.is_some(){"ALLOW"}else{"DENY"};
 let evidence=json!({"actor":a.id,"tool":t,"pin":pin,"at":at,"facts":f,"decision":decision,"reason":reason,"inputDigest":sha(input),"outputDigest":outcome.as_ref().map(sha)});
 if let Some(o)=outcome{let g=&mut s["grants"][scope(&a.id,t)];g["remaining"]=json!(g["remaining"].as_i64().ok_or_else(||Error(503,"Invalid quota".into()))?-1);s["last"][&a.id]=json!(t);Ok(json!({"status":"ALLOW","output":o,"evidence":evidence}))}else{Ok(json!({"status":"DENY","reason":reason,"evidence":evidence}))}}
 fn apply(&self,s:&mut V,a:&Actor,c:&V,at:i64,ledger:&[V])->R<V>{let typ=strv(&c["type"])?;match typ{
 "principal.create"=>{check_role(a,"admin")?;shape(c,&["type","role"])?;let r=strv(&c["role"])?;if r!="reader"&&r!="operator"{return bad(422,"Only reader/operator delegation")}let actor=id();let secret=token();s["principals"][&actor]=json!({"role":r,"enabled":true,"tokenDigest":sha(&secret)});self.db.execute("INSERT INTO tokens VALUES (?,?,?)",params![sha(&secret),a.tenant,actor])?;Ok(json!({"status":"created","actor":actor,"secret":secret}))},
 "principal.revoke"=>{check_role(a,"admin")?;shape(c,&["type","actor"])?;let p=entry(s,"principals",&c["actor"])?;let actor=identity(&c["actor"])?;if p["role"]=="admin"||actor==a.id{return bad(403,"Cannot revoke root principal")}s["principals"][actor]["enabled"]=json!(false);Ok(json!({"status":"revoked","actor":actor}))},
 "grant.set"=>{check_role(a,"admin")?;shape(c,&["type","actor","tool","pin","remaining","expires"])?;let p=entry(s,"principals",&c["actor"])?;if !flag(&p["enabled"])||p["role"]=="reader"{return bad(403,"Principal cannot operate")}let actor=identity(&c["actor"])?;let t=tool(&c["tool"])?;let pin=hash(&c["pin"])?;let tool=&s["tools"][t];if tool["approved"]!=pin||dig(&tool["manifest"])?!=pin{return bad(409,"Tool not approved")}let expires=int(&c["expires"],at+1,at+86400000*7)?;let remaining=int(&c["remaining"],1,100000)?;s["grants"][scope(actor,t)]=json!({"pin":pin,"remaining":remaining,"expires":expires,"enabled":true});Ok(json!({"status":"granted","actor":actor,"tool":t,"pin":pin}))},
 "grant.revoke"=>{check_role(a,"admin")?;shape(c,&["type","actor","tool"])?;entry(s,"principals",&c["actor"])?;let actor=identity(&c["actor"])?;let t=tool(&c["tool"])?;let k=scope(actor,t);if s["grants"].get(&k).is_none(){return bad(404,"Grant missing")}s["grants"][k]["enabled"]=json!(false);Ok(json!({"status":"revoked","actor":actor,"tool":t}))},
 "tool.stage"=>{check_role(a,"admin")?;shape(c,&["type","tool","version"])?;let t=tool(&c["tool"])?;let v=int(&c["version"],s["tools"][t]["manifest"]["version"].as_i64().unwrap_or(0)+1,1000000)?;s["tools"][t]["manifest"]=manifest(t,v);Ok(json!({"status":"pending approval","observed":dig(&s["tools"][t]["manifest"])?,"approved":s["tools"][t]["approved"]}))},
 "tool.approve"=>{check_role(a,"admin")?;shape(c,&["type","tool","pin"])?;let t=tool(&c["tool"])?;let pin=hash(&c["pin"])?;if pin!=dig(&s["tools"][t]["manifest"])?{return bad(409,"Observed manifest mismatch")}s["tools"][t]["approved"]=json!(pin);Ok(json!({"status":"approved","pin":pin,"regrantRequired":true}))},
 "rule.add"=>{check_role(a,"admin")?;shape(c,&["type","first","second"])?;let first=tool(&c["first"])?;let second=tool(&c["second"])?;let rule=json!({"id":id(),"first":first,"second":second,"enabled":true});s["rules"].as_array_mut().ok_or_else(||Error(503,"Invalid rules".into()))?.push(rule.clone());Ok(json!({"status":"enabled","rule":rule}))},
 "rule.disable"=>{check_role(a,"admin")?;shape(c,&["type","id"])?;let id=identity(&c["id"])?;let r=s["rules"].as_array_mut().ok_or_else(||Error(503,"Invalid rules".into()))?.iter_mut().find(|r|r["id"]==id).ok_or_else(||Error(404,"Rule missing".into()))?;r["enabled"]=json!(false);Ok(json!({"status":"disabled","id":id}))},
 "tool.call"=>{check_role(a,"operator")?;shape(c,&["type","tool","pin","input"])?;self.call(s,a,tool(&c["tool"])?,text(&c["input"],0,10000)?,hash(&c["pin"])?,at)},
 "job.submit"=>{check_role(a,"operator")?;shape(c,&["type","tool","pin","input"])?;let t=tool(&c["tool"])?;let pin=hash(&c["pin"])?;let input=text(&c["input"],0,10000)?;let (allow,reason)=evaluate(&facts(s,a,t,at,pin)?);if !allow{return Ok(json!({"status":"DENY","reason":reason}))}let id=id();s["jobs"][&id]=json!({"id":id,"owner":a.id,"tool":t,"pin":pin,"inputDigest":sha(input),"status":"queued","epoch":0,"expires":0});self.db.execute("INSERT INTO job_inputs VALUES (?,?,?)",params![a.tenant,id,self.encrypt(&a.tenant,&id,input)?])?;Ok(json!({"status":"queued","id":id}))},
 "job.claim"=>{check_role(a,"operator")?;shape(c,&["type","id","ttl"])?;let j=entry(s,"jobs",&c["id"])?;own(a,j,false)?;let id=identity(&c["id"])?;if j["status"]!="queued"&&!(j["status"]=="leased"&&j["expires"].as_i64().unwrap_or(i64::MAX)<=at){return bad(409,"Job unavailable")}let epoch=j["epoch"].as_i64().unwrap_or(0)+1;let expires=at+int(&c["ttl"],10,60000)?;let j=&mut s["jobs"][id];j["status"]=json!("leased");j["epoch"]=json!(epoch);j["expires"]=json!(expires);Ok(json!({"status":"leased","id":id,"epoch":epoch,"expires":expires}))},
 "job.run"=>{check_role(a,"operator")?;shape(c,&["type","id","epoch"])?;let j=entry(s,"jobs",&c["id"])?.clone();own(a,&j,false)?;let id=identity(&c["id"])?;let epoch=int(&c["epoch"],1,9007199254740991)?;if j["status"]!="leased"||j["epoch"]!=epoch||j["expires"].as_i64().unwrap_or(0)<=at{return bad(409,"Stale or expired lease")}let cipher:String=self.db.query_row("SELECT input FROM job_inputs WHERE tenant=? AND id=?",params![a.tenant,id],|r|r.get(0)).optional()?.ok_or_else(||Error(503,"Job input missing".into()))?;let input=self.decrypt(&a.tenant,id,&cipher)?;if sha(&input)!=strv(&j["inputDigest"])?{return bad(503,"Job input commitment mismatch")}let mut result=self.call(s,a,tool(&j["tool"])?,&input,hash(&j["pin"])?,at)?;self.db.execute("DELETE FROM job_inputs WHERE tenant=? AND id=?",params![a.tenant,id])?;s["jobs"][id]["status"]=json!(if result["status"]=="ALLOW"{"done"}else{"denied"});s["jobs"][id]["outputDigest"]=result["evidence"]["outputDigest"].clone();result["id"]=json!(id);result["epoch"]=json!(epoch);Ok(result)},
 "job.cancel"=>{check_role(a,"operator")?;shape(c,&["type","id"])?;let j=entry(s,"jobs",&c["id"])?;own(a,j,true)?;if j["status"]!="queued"&&j["status"]!="leased"{return bad(409,"Job terminal")}let id=identity(&c["id"])?;let epoch=j["epoch"].as_i64().unwrap_or(0)+1;s["jobs"][id]["epoch"]=json!(epoch);s["jobs"][id]["status"]=json!("cancelled");self.db.execute("DELETE FROM job_inputs WHERE tenant=? AND id=?",params![a.tenant,id])?;Ok(json!({"status":"cancelled","id":id}))},
 "task.create"=>{check_role(a,"operator")?;shape(c,&["type","spec","files","dependencies"])?;let spec=text(&c["spec"],20,10000)?;let dependencies=c["dependencies"].as_array().ok_or_else(||Error(422,"Dependencies array required".into()))?;if dependencies.len()>100{return bad(422,"Dependency limit")}let mut seen=HashSet::new();let mut deps=Vec::new();for d in dependencies{let id=identity(d)?;if !seen.insert(id){return bad(422,"Duplicate dependency")}let t=entry(s,"tasks",d)?;if !current_task(s,t,&mut HashSet::new(),0)?{return bad(409,"Dependency not currently sealed")}deps.push(json!({"id":id,"seal":t["seal"]}))}let id=id();let src=source(&c["files"])?;s["tasks"][&id]=json!({"id":id,"owner":a.id,"specDigest":sha(spec),"source":src,"deps":deps,"stage":"verified","checkedPolicy":policy_digest(s)?});Ok(json!({"status":"verified local manifest","id":id,"source":src}))},
 "task.update"=>{check_role(a,"operator")?;shape(c,&["type","id","files"])?;let t=entry(s,"tasks",&c["id"])?;own(a,t,true)?;let id=identity(&c["id"])?;let src=source(&c["files"])?;let pol=policy_digest(s)?;let t=&mut s["tasks"][id];t["source"]=src.clone();t["stage"]=json!("verified");t["checkedPolicy"]=json!(pol);t.as_object_mut().unwrap().remove("seal");Ok(json!({"status":"reverified local manifest","id":id,"source":src}))},
 "task.seal"=>{check_role(a,"operator")?;shape(c,&["type","id"])?;let t=entry(s,"tasks",&c["id"])?;own(a,t,true)?;let id=identity(&c["id"])?;if t["stage"]!="verified"||t["checkedPolicy"]!=policy_digest(s)?||!deps_current(s,t)?{return bad(409,"Stale task proof")}let seal=task_seal(s,t)?;s["tasks"][id]["seal"]=json!(seal);s["tasks"][id]["stage"]=json!("sealed");Ok(json!({"status":"sealed local manifest","id":id,"seal":seal}))},
 "release.seal"=>{check_role(a,"operator")?;shape(c,&["type","task","version"])?;let t=entry(s,"tasks",&c["task"])?;own(a,t,true)?;if !current_task(s,t,&mut HashSet::new(),0)?{return bad(409,"Stale task seal")}let version=text(&c["version"],1,80)?;let id=id();let mut r=json!({"task":c["task"],"taskSeal":t["seal"],"version":version});let seal=dig(&r)?;r["id"]=json!(id);r["seal"]=json!(seal);r["owner"]=json!(a.id);r["status"]=json!("sealed");s["releases"][&id]=r;Ok(json!({"status":"sealed","id":id,"seal":seal}))},
 "deployment.intent"=>{check_role(a,"admin")?;shape(c,&["type","release","seal","environment"])?;let r=entry(s,"releases",&c["release"])?;let seal=hash(&c["seal"])?;if !current_release(s,r)?||r["seal"]!=seal{return bad(409,"Stale release")}let env=strv(&c["environment"])?;if env!="staging"&&env!="production"{return bad(422,"Unknown environment")}if env=="production"&&!map(&s["deployments"])?.values().any(|x|x["release"]==r["id"]&&x["seal"]==seal&&x["environment"]=="staging"){return bad(409,"Matching staging intent required")}let rid=r["id"].clone();let id=id();s["deployments"][&id]=json!({"id":id,"release":rid,"seal":seal,"environment":env,"status":"intent only"});Ok(json!({"status":"intent only","id":id}))},
 _=>self.extended(s,a,c,at,ledger)}}
}
#[cfg(test)]
mod tests{use super::*;#[test]fn math(){assert_eq!(builtin("arithmetic","(2+3)*4").unwrap(),"20");assert_eq!(builtin("arithmetic","1/10000000").unwrap(),"1e-7");assert!(builtin("arithmetic","1/0").is_err());assert!(builtin("arithmetic","1+foo").is_err());assert!(builtin("arithmetic",&"(".repeat(100)).is_err());}#[test]fn manifest_paths(){assert!(source(&json!([{"path":"../a","content":"x"}])).is_err());assert!(source(&json!([{"path":"a","content":"x"},{"path":"a/b","content":"y"}])).is_err());assert_eq!(source(&json!([{"path":"a","content":"abc"}])).unwrap()["files"][0]["sha256"],sha("abc"));}}
