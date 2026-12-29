// This test requires a real running Apache RocketMQ 5.x proxy + pre-created topic and group.
// It imports the actual native fixture; use --test-name-pattern='Actual RocketMQ' to isolate.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {nativeFixture} from './rust-native.mjs';
import {publish,javaBridge} from '../integrations/rocketmq-publish.mjs';
import {digest} from '../integrations/client.mjs';
import {verifyBundle} from '../server/core.mjs';
const ok=x=>{assert.equal(x.status,200,JSON.stringify(x));return x.body};
test('Actual RocketMQ SDK sends a native pinned reviewed artifact event, receives identical bytes, and acknowledges',async t=>{
 const jar=resolve(process.env.ANL_MQ_JAR||'integrations/rocketmq/target/anl-rocketmq-1.0.0.jar'),endpoint=process.env.ANL_MQ_ENDPOINT,topic=process.env.ANL_MQ_TOPIC;
 assert.ok(endpoint&&topic&&process.env.ANL_MQ_VERIFY_GROUP,'Actual dedicated local broker required');
 const clientDigest=digest(readFileSync(jar)),env={...process.env,ANL_MQ_JAR_SHA256:clientDigest};
 const f=await nativeFixture();t.after(f.close);
 const p=ok(await f.command({type:'principal.create',role:'operator'}));const trust={tenant:f.init.tenant,keyPin:f.init.keyPin,publicKey:ok(await f.request('/api/v1/bundle')).publicKey};
 const source=ok(await f.command({type:'source.put',content:'Reviewed local integration artifact'},{token:p.token}));
 const r=ok(await f.command({type:'stack.register',upstream:'ARTEX',digest:source.digest,skillId:null},{token:p.token}));
 ok(await f.command({type:'stack.review',id:r.item.id,digest:source.digest,approve:true}));
 ok(await f.command({type:'stack.broker.set',endpointDigest:digest(endpoint),topic,clientDigest}));
 const event=ok(await f.command({type:'stack.event.enqueue',id:r.item.id,consumer:p.actor},{token:p.token})).event;
 const payload=JSON.stringify({artifactSha256:source.digest,eventId:event.id,schema:'anl.event.v1'}),payloadDigest=digest(payload);
 // Start the real consumer before publication so a fresh consumer group observes the event.
 const receiving=javaBridge({jar,endpoint,topic,eventId:event.id,payload,payloadDigest,mode:'verify',env});
 receiving.catch(()=>{});await new Promise(r=>setTimeout(r,3000));
 const lease=ok(await f.command({type:'stack.event.claim',id:event.id,ttlMs:60000},{token:p.token})).event;
 const sent=await publish({origin:f.url,token:p.token,jar,endpoint,topic,eventId:event.id,epoch:lease.epoch,trust,env});
 assert.equal(sent.payload,payload);assert.equal(sent.payloadDigest,payloadDigest);assert.match(sent.messageId,/^[A-Za-z0-9_.:-]+$/);
 assert.equal(await receiving,payloadDigest);
 const b=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(b,f.init.keyPin,f.init.tenant,b.checkpoint.head).valid,true);
 assert.equal(b.state.stackEvents[event.id].state,'acked');assert.equal(b.state.stackEvents[event.id].brokerObservation.messageId,sent.messageId);
 console.log('Actual RocketMQ producer acknowledged and separate consumer verified identical digest-only payload '+payloadDigest);
});
