// Node 24 SDK. Explicit connection and independent checkpoint pin required.
// The UI remains untouched. No insecure HTTP other than the native IPv4 loopback.
import {verifyBundle} from '../server/core.mjs';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export class AgentNetworkClient {
 #base;#token;#tenant;#pin;#retained;
 constructor({origin,token,tenant,keyPin,retained}){
  const u=new URL(origin);
  if(u.origin!==origin||u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.hostname==='127.0.0.1')))throw Error('Exact HTTPS or native loopback origin required');
  if(!/^anl7s?_[A-Za-z0-9_-]{43}$/.test(token)||!/^([0-9a-f]{32})$/.test(tenant)||!hash(keyPin)||!Number.isSafeInteger(retained?.count)||retained.count<1||!hash(retained.head))throw Error('Explicit independent tenant/key/checkpoint pins required');
  this.#base=origin;this.#token=token;this.#tenant=tenant;this.#pin=keyPin;this.#retained={...retained};
 }
 async #req(path,{method='GET',body,id}={}){
  const headers={Authorization:'Bearer '+this.#token};
  if(body!==undefined){headers['Content-Type']='application/json';if(id)headers['Idempotency-Key']=id}
  const r=await fetch(this.#base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});
  const chunks=[];let n=0;for await(const b of r.body){n+=b.length;if(n>8*1024*1024)throw Error('Response budget exceeded');chunks.push(b)}
  const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!r.ok){const e=new Error(v.error||'AgentNetwork request refused');e.status=r.status;throw e}return v;
 }
 async status(){const s=await this.#req('/api/v1/status');if(s.tenant!==this.#tenant||s.keyPin!==this.#pin)throw Error('Authority identity mismatch');return s}
 async verifyAndAdvance(){
  const b=await this.#req('/api/v1/bundle');const c=b.checkpoint;
  if(c.count<this.#retained.count||b.ledger?.[this.#retained.count-1]?.hash!==this.#retained.head)throw Error('Checkpoint rollback or fork');
  const verdict=verifyBundle(b,this.#pin,this.#tenant,c.head);if(verdict.valid!==true)throw Error('Checkpoint verification failed');
  this.#retained={count:c.count,head:c.head};return {bundle:b,retained:{...this.#retained}};
 }
 async command(command,{expectedRevision,id}){
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!(/^[A-Za-z0-9_.:-]{1,120}$/.test(id)))throw Error('Explicit revision and idempotency key required');
  return this.#req('/api/v1/commands',{method:'POST',id,body:{expectedRevision,command}})
 }
 async pull(after){if(!Number.isSafeInteger(after)||after< -1||after>99999)throw Error('Invalid cursor');return this.#req('/api/v1/sync/pull?after='+after)}
 // R9: sync push — 1..20 items, each {id, expectedRevision, command}. The gateway is
 // not atomic across the batch: read `results[].ok` / `results[].status` per item.
 async push(items){
  if(!Array.isArray(items)||items.length<1||items.length>20)throw Error('Expected 1-20 commands');
  for(const it of items){if(!it||typeof it.id!=='string'||!/^[A-Za-z0-9_.:-]{1,120}$/.test(it.id)||!Number.isSafeInteger(it.expectedRevision)||it.expectedRevision<0||!it.command)throw Error('Invalid sync item')}
  return this.#req('/api/v1/sync/push',{method:'POST',body:items.map(i=>({id:i.id,expectedRevision:i.expectedRevision,command:i.command}))});
 }
 // R8: Bugython — authorize a hunt scope (admin) and run one hunt inside it.
 async huntAuthorize({digest,ttlMs,actor},{expectedRevision,id}){
  if(!hash(digest))throw Error('Exact content digest required');
  if(!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>3600000)throw Error('ttlMs must be 1000..3600000');
  if(typeof actor!=='string'||!/^[a-f0-9]{32}$/.test(actor))throw Error('Explicit actor required');
  return this.command({type:'hunt.authorize',digest,ttlMs,actor},{expectedRevision,id});
 }
 async huntRun(scope,{expectedRevision,id}){
  if(typeof scope!=='string'||!/^[a-f0-9]{32}$/.test(scope))throw Error('Explicit scope id required');
  return this.command({type:'hunt.run',scope},{expectedRevision,id});
 }

 // RC8: the nine-source stack — catalog, skill lookup, register/review/revoke,
 // evaluation, plan, route policy and the fenced local event queue.
 // Every method takes {expectedRevision, id} like command().
 async stackCatalog(opts){return this.command({type:'stack.catalog'},opts)}
 async stackSkillLookup(skillId,opts){
  if(typeof skillId!=='string'||!/^[A-Za-z0-9_.:-]{1,120}$/.test(skillId))throw Error('Explicit skill id required');
  return this.command({type:'stack.skill.lookup',id:skillId},opts);
 }
 async stackRegister({upstream,digest,skillId},opts){
  if(!hash(digest))throw Error('Exact content digest required');
  return this.command({type:'stack.register',upstream,digest,skillId},opts);
 }
 async stackReview({id,digest,approve},opts){return this.command({type:'stack.review',id,digest,approve:!!approve},opts)}
 async stackRevoke(id,opts){return this.command({type:'stack.revoke',id},opts)}
 async stackEvaluate({id,expectedDigest,forbiddenMarker},opts){return this.command({type:'stack.evaluate',id,expectedDigest,forbiddenMarker},opts)}
 async stackPlan(steps,opts){
  if(!Array.isArray(steps)||steps.length<1||steps.length>32)throw Error('Expected 1-32 plan steps');
  return this.command({type:'stack.plan',steps},opts);
 }
 async stackRouteSet(hosts,opts){return this.command({type:'stack.route.set',hosts},opts)}
 async stackRouteCheck({host,port},opts){
  if(typeof host!=='string'||!host)throw Error('Explicit host required');
  if(!Number.isSafeInteger(port)||port<1||port>65535)throw Error('Explicit port required');
  return this.command({type:'stack.route.check',host,port},opts);
 }
 async stackEventEnqueue({id,consumer},opts){return this.command({type:'stack.event.enqueue',id,consumer},opts)}
 async stackEventClaim({id,ttlMs},opts){return this.command({type:'stack.event.claim',id,ttlMs},opts)}
 async stackEventAck({id,epoch},opts){return this.command({type:'stack.event.ack',id,epoch},opts)}
}
