//! Pure read-only audit of the original 5.4 unified policy against frozen TS vectors.
//! Never used by the native v7 admission path, never executes an operation or authenticates a bearer.
use serde_json::{Value as V,json};
use sha2::{Digest,Sha256};
use crate::digest;
fn txt(v:&V)->Option<&str>{v.as_str()}
fn eq(a:&V,b:&V)->bool{matches!((txt(a),txt(b)),(Some(x),Some(y)) if x==y)}
fn active(v:&V)->bool{v["status"]=="active"}
fn arr(v:&V)->&[V]{v.as_array().map(Vec::as_slice).unwrap_or(&[])}
fn record<'a>(s:&'a V,c:&str,id:&V)->&'a V{
 let Some(id)=id.as_str() else{return &V::Null};
 arr(&s[c]).iter().find(|r|r["id"]==id).unwrap_or(&V::Null)
}
fn flag(v:&V)->bool{v.as_bool()==Some(true)}
fn present(v:&V)->bool{v.as_str().is_some_and(|x|!x.is_empty())}
fn same_digest(v:&V,expected:&V)->bool{expected.as_str().is_some_and(|x|valid_hex(x)&&digest(v).is_ok_and(|d|d==x))}
fn valid_hex(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn containing(a:&V,b:&V)->bool{arr(a).iter().any(|x|eq(x,b))}
fn int(v:&V)->Option<i64>{v.as_i64().filter(|n|(-9007199254740991..=9007199254740991).contains(n))}
fn time_key(s:&str)->Option<[u32;7]>{
 if !s.is_ascii()||!(s.len()==20||s.len()==24)||&s[4..5]!="-"||&s[7..8]!="-"||&s[10..11]!="T"||&s[13..14]!=":"||&s[16..17]!=":"||!s.ends_with('Z')||(s.len()==24&&&s[19..20]!="."){return None}
 let n=|a:usize,b:usize|{let x=&s[a..b];if !x.bytes().all(|c|c.is_ascii_digit()){return None}x.parse::<u32>().ok()};
 let y=n(0,4)?;let m=n(5,7)?;let d=n(8,10)?;let h=n(11,13)?;let i=n(14,16)?;let sec=n(17,19)?;let ms=if s.len()==24{n(20,23)?}else{0};
 let leap=y%4==0&&(y%100!=0||y%400==0);
 let max=match m{1|3|5|7|8|10|12=>31,4|6|9|11=>30,2=>if leap{29}else{28},_=>return None};
 if d==0||d>max||h>23||i>59||sec>59{return None}Some([y,m,d,h,i,sec,ms])
}
fn future(v:&V,at:&[u32;7])->bool{v.as_str().and_then(time_key).is_some_and(|e|e>*at)}
fn text_or_empty(v:&V)->&str{v.as_str().unwrap_or("")}
/// Strict well-formed JSON compatibility subset. Unknown/malformed records fail closed.
pub fn audit(s:&V,q:&V,at:&str)->Result<V,String>{
 let at=time_key(at).ok_or("Expected explicit UTC ISO timestamp")?;
 if !s.is_object()||!q.is_object(){return Err("Expected state and query objects".into())}
 for name in ["agents","tools","caps","contracts","contexts","skills","revocations","approvals","keys"]{
  let a=s[name].as_array().ok_or("Missing source collection")?;
  if a.len()>5000||a.iter().any(|v|!v.is_object()){return Err("Invalid source collection".into())}
 }
 let a=record(s,"agents",&q["agent"]);let t=record(s,"tools",&q["tool"]);let c=record(s,"caps",&q["cap"]);let contract=record(s,"contracts",&c["contract"]);let op=&t["operation"];
 let mut checks=Vec::new();let mut check=|yes:bool,msg:&str|{if !yes{checks.push(msg.to_owned())}};
 check(active(a),"Unknown or inactive agent");
 check(active(t),"Unknown or inactive tool");
 check(active(c),"Missing or revoked capability");
 check(active(contract)&&eq(&contract["agent"],&a["id"])&&eq(&contract["tool"],&t["id"])&&eq(&contract["scope"],op),"Contract binding mismatch");
 check(!a.is_null()&&!t.is_null()&&!c.is_null()&&eq(&c["agent"],&a["id"])&&eq(&c["tool"],&t["id"])&&eq(&c["scope"],op)&&containing(&a["caps"],op),"Capability binding or scope mismatch");
 check(future(&c["expiry"],&at)&&int(&c["remaining"]).is_some_and(|n|n>0),"Expired capability or exhausted quota");
 check(!t.is_null()&&!c.is_null()&&same_digest(&t["artifact"],&t["approved"])&&eq(&c["fingerprint"],&t["approved"]),"Observed tool artifact drift");
 check(a["trust"].as_f64().zip(s["settings"]["trust"].as_f64()).is_some_and(|(x,y)|x.is_finite()&&y.is_finite()&&x>=y),"Trust below policy");
 check(!arr(&s["revocations"]).iter().any(|r|flag(&r["active"])&&[&q["agent"],&q["tool"],&q["cap"]].iter().any(|target|eq(&r["target"],target))),"Revocation active");
 if present(&q["context"])||op=="read"{let x=record(s,"contexts",&q["context"]);check(active(x)&&flag(&x["valid"]),"Unknown, invalid or quarantined context")}
 if present(&q["skill"]){let x=record(s,"skills",&q["skill"]);check(flag(&x["locked"])&&flag(&x["validated"])&&same_digest(&x["manifest"],&x["digest"]),"Skill not valid and locked")}
 check(q["input"].as_str().is_some_and(|x|x.encode_utf16().count()<=10000),"Input too large or malformed");
 if flag(&q["requireKey"])||present(&q["bearer"]){
  let h=hex::encode(Sha256::digest(text_or_empty(&q["bearer"]).as_bytes()));let k=arr(&s["keys"]).iter().find(|x|x["hash"]==h).unwrap_or(&V::Null);
  check(active(k)&&future(&k["expiry"],&at)&&containing(&k["scopes"],op)&&int(&k["usage"]).zip(int(&k["limit"])).is_some_and(|(u,l)|u<l),"Key missing, expired, wrong scope or quota exhausted");
 }
 if op=="note"{
  let ap=record(s,"approvals",&q["approval"]);
  let binding=json!({"agent":q["agent"],"tool":q["tool"],"cap":q["cap"],"input":q["input"],"context":text_or_empty(&q["context"]),"skill":text_or_empty(&q["skill"])});
  check(ap["status"]=="approved"&&same_digest(&binding,&ap["binding"])&&future(&ap["expiry"],&at),"Exact, unused approval required");
 }
 let ok=checks.is_empty();if ok{checks.push("All local policy checks passed".into())}
 Ok(json!({"ok":ok,"checks":checks,"operation":op}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test] fn frozen_full_state_ts_oracle(){
  let v:V=serde_json::from_str(include_str!("../../tests/legacy-policy-vectors.json")).unwrap();let at=v["clock"].as_str().unwrap();let cases=v["cases"].as_array().unwrap();assert_eq!(cases.len(),27);
  for c in cases{assert_eq!(audit(&c["state"],&c["query"],at).unwrap(),c["expected"],"{}",c["name"]);}
  for p in v["primitives"].as_array().unwrap(){assert_eq!(crate::canonical(&p["value"]).unwrap(),p["canonical"].as_str().unwrap());assert_eq!(digest(&p["value"]).unwrap(),p["digest"].as_str().unwrap());}
  assert!(crate::canonical(&json!(1.5)).is_err());
  assert!(audit(&json!({}),&json!({}),at).is_err());
 }
}
