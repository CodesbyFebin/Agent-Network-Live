//! Operator-only signed checkpoint replication with a real PostgreSQL server via psql.
//! The gateway remains SQLite authoritative; no credentials or SQL are exposed over HTTP.
use crate::store::{bad,Error,R,verify_bundle};
use serde_json::{Value,json};
use std::{io::{Read,Write},process::{Command,Stdio},time::Duration};
use wait_timeout::ChildExt;
const MAX:usize=8*1024*1024;
fn hex_text(s:&str,n:usize)->bool{s.len()==n&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn pg(input:String)->R<String>{
 // Explicit operator-configured PG environment; never infer a default database.
 if ["PGHOST","PGDATABASE","PGUSER"].iter().any(|x|std::env::var(x).map_or(true,|s|s.is_empty())){return bad(422,"Explicit PGHOST, PGDATABASE and PGUSER required")}
 let mut cmd=Command::new("psql");
 cmd.args(["-X","--no-password","--quiet","--tuples-only","--no-align","-v","ON_ERROR_STOP=1","-f","-"]).env("PGCONNECT_TIMEOUT","5").env("PGOPTIONS","-c statement_timeout=15000 -c lock_timeout=5000").stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
 let mut child=cmd.spawn().map_err(|_|Error(503,"PostgreSQL client unavailable".into()))?;
 let mut stdin=child.stdin.take().unwrap();let mut stdout=child.stdout.take().unwrap();
 let writer=std::thread::spawn(move||stdin.write_all(input.as_bytes()));
 let reader=std::thread::spawn(move||{let mut b=Vec::new();let n=stdout.by_ref().take((MAX+1024) as u64).read_to_end(&mut b);(n,b)});
 let status=child.wait_timeout(Duration::from_secs(25))?;if status.is_none(){let _=child.kill();let _=child.wait();let _=writer.join();let _=reader.join();return bad(503,"PostgreSQL deadline exceeded")}
 let w=writer.join().map_err(|_|Error(503,"PostgreSQL input thread".into()))?;
 let (n,b)=reader.join().map_err(|_|Error(503,"PostgreSQL output thread".into()))?;
 if !status.unwrap().success()||w.is_err()||n.is_err()||b.len()>MAX{return bad(409,"PostgreSQL transaction refused or unavailable")}
 String::from_utf8(b).map(|x|x.trim().to_owned()).map_err(|_|Error(503,"Invalid PostgreSQL text".into()))
}
fn ids(pin:&str,tenant:&str,head:&str)->R<()>{if !hex_text(pin,64)||!hex_text(tenant,32)||!hex_text(head,64){return bad(422,"Independent key, tenant and head pins required")}Ok(())}
fn load(file:&str)->R<Value>{let mut b=Vec::new();std::fs::File::open(file)?.take((MAX+1) as u64).read_to_end(&mut b)?;if b.len()>MAX{return bad(413,"Bundle size limit")}serde_json::from_slice(&b).map_err(|_|Error(422,"Invalid bundle".into()))}
pub fn run(args:&[String])->R<()>{
 match args.first().map(String::as_str){
 Some("migrate") if args.len()==1=>{pg(include_str!("../../sql/postgres/0002_checkpoint_replication.sql").into())?;println!("{}",json!({"status":"migrated","version":2,"authority":"replica-only"}));Ok(())},
 Some("push") if args.len()==5=>{
 let (file,pin,tenant,head)=(&args[1],&args[2],&args[3],&args[4]);ids(pin,tenant,head)?;
 let bundle=load(file)?;verify_bundle(&bundle,pin,tenant,Some(head))?;
 let rev=bundle["checkpoint"]["count"].as_i64().ok_or_else(||Error(422,"Count required".into()))?-1;
 let body=anl_policy_evidence::canonical(&bundle).map_err(|e|Error(422,e))?;
 // Every interpolated value is either an exact validated hex string,
 // an integer, or hex-encoded canonical JSON. No SQL supplied by callers.
 let encoded=hex::encode(body.as_bytes());
 let query=format!(r#"
 BEGIN;
 SELECT pg_advisory_xact_lock(hashtextextended('{tenant}',0));
 DO $anl$
 DECLARE prior record; incoming jsonb := convert_from(decode('{encoded}','hex'),'UTF8')::jsonb;
 BEGIN
 SELECT revision,head,key_pin INTO prior FROM anl_replica.checkpoints WHERE tenant='{tenant}' ORDER BY revision DESC LIMIT 1;
 IF FOUND THEN
   IF prior.key_pin <> '{pin}' OR prior.revision > {rev} OR incoming->'ledger'->(prior.revision::integer)->>'hash' IS DISTINCT FROM prior.head THEN
     RAISE EXCEPTION 'checkpoint fork, stale head or signing key change';
   END IF;
 END IF;
 INSERT INTO anl_replica.checkpoints(tenant,revision,head,key_pin,bundle_text)
 VALUES ('{tenant}',{rev},'{head}','{pin}',convert_from(decode('{encoded}','hex'),'UTF8'))
 ON CONFLICT (tenant,revision) DO NOTHING;
 END $anl$;
 COMMIT;
 "#);
 pg(query)?;println!("{}",json!({"status":"replicated","tenant":tenant,"revision":rev,"head":head,"authority":"replica-only"}));Ok(())
 },
 Some("pull") if args.len()==4=>{
 let(pin,tenant,head)=(&args[1],&args[2],&args[3]);ids(pin,tenant,head)?;
 let raw=pg(format!("SELECT bundle_text FROM anl_replica.checkpoints WHERE tenant='{tenant}' ORDER BY revision DESC LIMIT 1;"))?;
 let bundle:Value=serde_json::from_str(&raw).map_err(|_|Error(404,"Checkpoint missing".into()))?;
 verify_bundle(&bundle,pin,tenant,Some(head))?;println!("{}",bundle);Ok(())
 },
 _=>bad(422,"pg-checkpoint migrate | push BUNDLE PIN TENANT HEAD | pull PIN TENANT HEAD")
 }
}
