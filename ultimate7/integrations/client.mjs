// Explicit local authority only. No bearer is passed to external adapters.
import {randomUUID,createHash,createPublicKey,verify} from 'node:crypto';
import {readFile,lstat} from 'node:fs/promises';
import {canonical,VERSION} from '../server/core.mjs';
export const digest=x=>createHash('sha256').update(x).digest('hex');
export const assert=(v,m)=>{if(!v)throw Error(m)};
export async function readTrust(path){assert(path,'ANL_GATEWAY_TRUST_FILE required');const st=await lstat(path);assert(st.isFile()&&!st.isSymbolicLink()&&st.size<=4096,'Bounded public trust file required');return JSON.parse(await readFile(path,'utf8'))}
export async function gateway(origin,token,trust){
 assert(trust&&/^[a-f0-9]{32}$/.test(trust.tenant)&&/^[a-f0-9]{64}$/.test(trust.keyPin)&&trust.publicKey?.kty==='OKP'&&trust.publicKey?.crv==='Ed25519'&&digest(canonical(trust.publicKey))===trust.keyPin,'Explicit independent native tenant and signer JWK pins required');
 const key=createPublicKey({key:trust.publicKey,format:'jwk'});
 const u=new URL(origin);
 assert(u.origin===origin&&u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port,'Explicit native loopback URL required');
 assert(/^anl7s?_[A-Za-z0-9_-]{43}$/.test(token||''),'ANL_TOKEN required');
 const req=async(path,body)=>{
  const r=await fetch(origin+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':'integration-'+randomUUID()}: {})},...(body?{body:JSON.stringify(body)}:{})});
  let n=0,parts=[];for await(const part of r.body){n+=part.length;assert(n<=8*1024*1024,'Gateway response too large');parts.push(part)}
  const b=JSON.parse(Buffer.concat(parts));assert(r.ok,'Native request rejected: '+r.status);return b
 };
 const status=async()=>{const s=await req('/api/v1/status');assert(s.authority==='rust'&&['admin','operator'].includes(s.role)&&s.tenant===trust.tenant&&s.keyPin===trust.keyPin,'Pinned native operator required');return s};
 const initial=await status();
 return {actor:initial.actor,tenant:initial.tenant,command:async(command)=>{
  const s=await status();assert(s.tenant===initial.tenant&&s.keyPin===initial.keyPin&&s.actor===initial.actor,'Native identity changed');
  const r=await req('/api/v1/commands',{expectedRevision:s.revision,command});const {receipt,head,revision,...outcome}=r,b=receipt?.body;
  assert(b&&receipt.hash===head&&digest(canonical(b))===head&&/^[a-f0-9]{128}$/.test(receipt.signature)&&verify(null,Buffer.from(canonical(b)),key,Buffer.from(receipt.signature,'hex')),'Native receipt signature invalid');
  assert(b.domain==='anl.receipt.v1'&&b.version===VERSION&&b.tenant===trust.tenant&&b.signer===trust.keyPin&&b.actor===initial.actor&&b.operation===command.type&&b.prev===s.head&&revision===s.revision+1&&b.revision===revision&&b.seq===revision&&Math.abs(Date.now()-b.at)<=60000&&b.requestDigest===digest(canonical({version:VERSION,expectedRevision:s.revision,command}))&&canonical(b.outcome)===canonical(outcome),'Native receipt context or outcome mismatch');return r
 }};
}
