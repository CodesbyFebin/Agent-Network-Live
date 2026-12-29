// Explicit local authority only. No bearer is passed to external adapters.
import {randomUUID,createHash} from 'node:crypto';
export const digest=x=>createHash('sha256').update(x).digest('hex');
export const assert=(v,m)=>{if(!v)throw Error(m)};
export async function gateway(origin,token){
 const u=new URL(origin);
 assert(u.origin===origin&&u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port,'Explicit native loopback URL required');
 assert(/^anl7s?_[A-Za-z0-9_-]{43}$/.test(token||''),'ANL_TOKEN required');
 const req=async(path,body)=>{
  const r=await fetch(origin+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':'integration-'+randomUUID()}: {})},...(body?{body:JSON.stringify(body)}:{})});
  let n=0,parts=[];for await(const part of r.body){n+=part.length;assert(n<=8*1024*1024,'Gateway response too large');parts.push(part)}
  const b=JSON.parse(Buffer.concat(parts));assert(r.ok,'Native request rejected: '+r.status);return b
 };
 const status=async()=>{const s=await req('/api/v1/status');assert(s.authority==='rust'&&['admin','operator'].includes(s.role),'Native operator required');return s};
 const initial=await status();
 return {actor:initial.actor,tenant:initial.tenant,command:async(command)=>{
  const s=await status();assert(s.tenant===initial.tenant&&s.keyPin===initial.keyPin&&s.actor===initial.actor,'Native identity changed');
  const r=await req('/api/v1/commands',{expectedRevision:s.revision,command});assert(r.receipt?.hash===r.head&&r.receipt?.body?.operation===command.type,'Missing command receipt');return r
 }};
}
