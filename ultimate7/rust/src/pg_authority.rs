//! Bounded encrypted full-state PostgreSQL authority. SQLite is a private
//! per-request policy evaluation engine, never an authoritative local replica.
use crate::store::{bad,Error,R,Store,sha,dig};
use chacha20poly1305::{XChaCha20Poly1305,XNonce,KeyInit,aead::{Aead,Payload}};
use base64::{Engine as _,engine::general_purpose::URL_SAFE_NO_PAD};
use rand::{rngs::OsRng,RngCore};
use sha2::{Digest,Sha256};
use serde_json::json;
use std::{fs,io::{Read,Write},path::{Path,PathBuf},process::{Command,Stdio},time::Duration};
use wait_timeout::ChildExt;
const MAX:usize=8*1024*1024;
const MAX_OUTPUT:usize=2*(MAX+40)+1024;
const GENERATION_MAX:i64=9007199254740991;
fn fail()->Error{Error(503,"PostgreSQL authoritative state unavailable or invalid".into())}
fn hex64(x:&str)->bool{x.len()==64&&x.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn namespace(x:&str)->bool{(1..=48).contains(&x.len())&&x.bytes().all(|c|c.is_ascii_lowercase()||c.is_ascii_digit()||c==b'_'||c==b'-')}
fn configuration()->R<()>{
 let host=std::env::var("PGHOST").unwrap_or_default();let mode=std::env::var("PGSSLMODE").unwrap_or_default();
 if host.is_empty()||host.len()>253||!host.bytes().all(|b|b.is_ascii_alphanumeric()||b"._-".contains(&b))||["PGDATABASE","PGUSER"].iter().any(|k|std::env::var(k).map_or(true,|v|v.is_empty()||v.len()>63||!v.bytes().all(|b|b.is_ascii_alphanumeric()||b"_-".contains(&b)))){return bad(422,"Explicit single PGHOST, PGDATABASE and PGUSER required")}
 let test=std::env::var("ANL_PG_LOCAL_TEST").as_deref()==Ok("yes");
 if test {if host!="127.0.0.1"||mode!="disable"{return bad(422,"Local test requires loopback and PGSSLMODE=disable")}}
 else if mode!="verify-full"||std::env::var("PGSSLROOTCERT").map_or(true,|v|v.is_empty()){return bad(422,"PGSSLMODE=verify-full and explicit PGSSLROOTCERT required")}
 // Disallow configuration aliases that can replace the exact selected host/database.
 for k in ["PGSERVICE","PGSERVICEFILE","PGHOSTADDR"]{if std::env::var_os(k).is_some(){return bad(422,"PostgreSQL service/host address overrides forbidden")}}
 Ok(())
}
fn pg(sql:String)->R<String>{
 configuration()?;
 let mut cmd=Command::new("psql");cmd.args(["-X","-w","-q","-t","-A","-v","ON_ERROR_STOP=1","-f","-"])
 .env("PGCONNECT_TIMEOUT","5").env("PGTARGETSESSIONATTRS","read-write").env("PGGSSENCMODE","disable")
 .env("PGOPTIONS","-c statement_timeout=20000 -c lock_timeout=5000 -c synchronous_commit=remote_apply")
 .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
 let mut child=cmd.spawn().map_err(|_|fail())?;
 let mut stdin=child.stdin.take().ok_or_else(fail)?;let mut stdout=child.stdout.take().ok_or_else(fail)?;
 let writer=std::thread::spawn(move||stdin.write_all(sql.as_bytes()));
 let reader=std::thread::spawn(move||{let mut b=Vec::new();let r=stdout.by_ref().take((MAX_OUTPUT+1) as u64).read_to_end(&mut b);(r,b)});
 let status=child.wait_timeout(Duration::from_secs(30))?;if status.is_none(){let _=child.kill();let _=child.wait();let _=writer.join();let _=reader.join();return Err(fail())}
 let w=writer.join().map_err(|_|fail())?;let (r,b)=reader.join().map_err(|_|fail())?;
 if !status.unwrap().success()||w.is_err()||r.is_err()||b.len()>MAX_OUTPUT{return Err(fail())}
 String::from_utf8(b).map(|s|s.trim().into()).map_err(|_|fail())
}
struct Scratch(PathBuf);
impl Scratch{
 fn new()->R<Self>{let mut b=[0u8;16];OsRng.fill_bytes(&mut b);let p=std::env::temp_dir().join(format!("anl-pg-{}",hex::encode(b)));let mut d=fs::DirBuilder::new();
 #[cfg(unix)] {use std::os::unix::fs::DirBuilderExt;d.mode(0o700);}
 d.create(&p)?;Ok(Self(p))}
 fn path(&self,name:&str)->PathBuf{self.0.join(name)}
 fn put(&self,name:&str,bytes:&[u8])->R<PathBuf>{let p=self.path(name);let mut o=fs::OpenOptions::new();o.write(true).create_new(true);
 #[cfg(unix)]{use std::os::unix::fs::OpenOptionsExt;o.mode(0o600);}
 let mut f=o.open(&p)?;f.write_all(bytes)?;f.sync_all()?;Ok(p)}
}
impl Drop for Scratch{fn drop(&mut self){let _=fs::remove_dir_all(&self.0);}}
fn bounded(path:&Path)->R<Vec<u8>>{let mut b=Vec::new();fs::File::open(path)?.take((MAX+1) as u64).read_to_end(&mut b)?;if b.len()>MAX||b.len()<100||!b.starts_with(b"SQLite format 3\0"){return bad(413,"SQLite snapshot size or header invalid")}Ok(b)}
pub struct PgAuthority{namespace:String,keyfile:PathBuf,pin:String,key:[u8;32],floor:i64}
impl PgAuthority{
 pub fn new(ns:&str,keyfile:&Path,pin:&str,floor:i64)->R<Self>{
 configuration()?;if !namespace(ns)||!hex64(pin)||!(1..=GENERATION_MAX).contains(&floor){return bad(422,"Namespace, independent signing pin and minimum generation required")}
 let signer=Store::load_key(keyfile)?;let jwk=json!({"crv":"Ed25519","x":URL_SAFE_NO_PAD.encode(signer.verifying_key().as_bytes()),"kty":"OKP"});
 if dig(&jwk)?!=pin{return bad(422,"Signing key pin mismatch")}
 let mut h=Sha256::new();h.update(b"anl.pg.authority.envelope.v1\0");h.update(signer.to_bytes());let key=h.finalize().into();
 Ok(Self{namespace:ns.into(),keyfile:keyfile.into(),pin:pin.into(),key,floor})
 }
 fn aad(&self,gen:i64)->String{format!("anl.pg.authority.v1:{}:{}:{}",self.namespace,self.pin,gen)}
 fn encrypt(&self,generation:i64,data:&[u8])->R<Vec<u8>>{let mut nonce=[0u8;24];OsRng.fill_bytes(&mut nonce);let cipher=XChaCha20Poly1305::new((&self.key).into());let aad=self.aad(generation);
 let ciphertext=cipher.encrypt(XNonce::from_slice(&nonce),Payload{msg:data,aad:aad.as_bytes()}).map_err(|_|fail())?;let mut envelope=nonce.to_vec();envelope.extend(ciphertext);Ok(envelope)}
 fn decrypt(&self,generation:i64,data:&[u8])->R<Vec<u8>>{if !(40..=MAX+40).contains(&data.len()){return Err(fail())}let cipher=XChaCha20Poly1305::new((&self.key).into());let aad=self.aad(generation);
 cipher.decrypt(XNonce::from_slice(&data[..24]),Payload{msg:&data[24..],aad:aad.as_bytes()}).map_err(|_|fail())}
 fn load(&mut self)->R<(i64,String,Vec<u8>)>{
 let out=pg(format!("SELECT generation||'|'||key_pin||'|'||digest||'|'||encode(envelope,'hex') FROM anl_authority.snapshots WHERE namespace='{}' AND NOT pg_is_in_recovery();",self.namespace))?;
 let fields=out.split('|').collect::<Vec<_>>();if fields.len()!=4{return Err(fail())}
 let g=fields[0].parse::<i64>().map_err(|_|fail())?;if g<self.floor||g>GENERATION_MAX||fields[1]!=self.pin||!hex64(fields[2]){return bad(503,"PostgreSQL authority rollback or identity mismatch")}
 let ciphertext=hex::decode(fields[3]).map_err(|_|fail())?;if sha(&ciphertext)!=fields[2]{return Err(fail())}
 let data=self.decrypt(g,&ciphertext)?;if data.len()>MAX||!data.starts_with(b"SQLite format 3\0"){return Err(fail())}
 self.floor=g;Ok((g,fields[2].into(),data))
 }
 fn open_image(&self,dir:&Scratch,data:&[u8])->R<Store>{let file=dir.put("policy.sqlite",data)?;let s=Store::open_with_key(&file,&self.keyfile,false)?;
 if s.pin!=self.pin{return Err(fail())}s.validate_recovery()?;Ok(s)}
 pub fn ready(&mut self)->R<i64>{let(g,_,data)=self.load()?;let d=Scratch::new()?;self.open_image(&d,&data)?;Ok(g)}
 pub fn with<T>(&mut self,write:bool,f:impl FnOnce(&Store)->R<T>)->R<T>{
 let (g,digest,data)=self.load()?;let dir=Scratch::new()?;let store=self.open_image(&dir,&data)?;
 let value=f(&store)?;
 if write{
 if g==GENERATION_MAX{return bad(503,"Authority generation exhausted")}
 store.validate_recovery()?;let snapshot=dir.path("next.sqlite");store.snapshot(&snapshot)?;let bytes=bounded(&snapshot)?;let envelope=self.encrypt(g+1,&bytes)?;let next_digest=sha(&envelope);
 // The response (including any one-time credential) is returned ONLY after
 // PostgreSQL acknowledges the generation CAS. Concurrent losers have no effect.
 let result=pg(format!("UPDATE anl_authority.snapshots SET generation={},digest='{}',envelope=decode('{}','hex'),updated_at=clock_timestamp() WHERE namespace='{}' AND generation={} AND digest='{}' AND key_pin='{}' AND NOT pg_is_in_recovery() RETURNING generation;",g+1,next_digest,hex::encode(envelope),self.namespace,g,digest,self.pin))?;
 if result!=format!("{}",g+1){return bad(409,"Authoritative generation conflict; retry from fresh state")}
 self.floor=g+1;
 }
 Ok(value)
 }
 fn import(&mut self,db:&Path)->R<()>{
 let source=Store::open_with_key(db,&self.keyfile,false)?;if source.pin!=self.pin{return Err(fail())}let dir=Scratch::new()?;let snapshot=dir.path("import.sqlite");source.validate_recovery()?;source.snapshot(&snapshot)?;let bytes=bounded(&snapshot)?;
 self.open_image(&dir,&bytes)?;
 let envelope=self.encrypt(1,&bytes)?;let result=pg(format!("INSERT INTO anl_authority.snapshots(namespace,generation,key_pin,digest,envelope) VALUES ('{}',1,'{}','{}',decode('{}','hex')) ON CONFLICT DO NOTHING RETURNING generation;",self.namespace,self.pin,sha(&envelope),hex::encode(envelope)))?;
 if result!="1"{return bad(409,"Namespace already initialized; no overwrite")}
 println!("{}",json!({"status":"imported","authority":"postgres-encrypted-snapshot","generation":1,"namespace":self.namespace,"keyPin":self.pin}));Ok(())
 }
}
pub fn run(args:&[String])->R<()>{
 match args.first().map(String::as_str){
 Some("migrate") if args.len()==1=>{pg(include_str!("../../sql/postgres/0003_authority.sql").into())?;println!("{}",json!({"status":"migrated","schema":3}));Ok(())},
 Some("import") if args.len()==5=>{let mut a=PgAuthority::new(&args[1],Path::new(&args[3]),&args[4],1)?;a.import(Path::new(&args[2]))},
 Some("inspect") if args.len()==5=>{let min=args[4].parse::<i64>().map_err(|_|fail())?;let mut a=PgAuthority::new(&args[1],Path::new(&args[2]),&args[3],min)?;let g=a.ready()?;println!("{}",json!({"status":"ready","generation":g,"authority":"postgres-encrypted-snapshot","keyPin":a.pin}));Ok(())},
 _=>bad(422,"pg-authority migrate | import NAMESPACE SQLITE KEYFILE PIN | inspect NAMESPACE KEYFILE PIN MIN_GENERATION")
 }
}
