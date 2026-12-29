import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {randomBytes} from 'node:crypto';
import {javaBridge} from '../integrations/rocketmq-publish.mjs';import {probeBrokerTls} from '../integrations/rocketmq-trust.mjs';import {digest} from '../integrations/client.mjs';
// These are real sends, only to the explicitly authorized dedicated qualification topic.
// The default CI's unauthenticated ephemeral broker does NOT run this suite.
test('Actual authorized RocketMQ TLS and credential positive/negative qualification', {timeout:140000},async()=>{
 const env={...process.env},endpoint=env.ANL_MQ_ENDPOINT,topic=env.ANL_MQ_TOPIC,jar=resolve(env.ANL_MQ_JAR||'integrations/rocketmq/target/anl-rocketmq-1.0.0.jar');
 assert.equal(env.ANL_MQ_AUTHORIZED_TEST,'yes','Explicit authorized dedicated broker test required');
 assert.ok(endpoint&&topic&&env.ANL_MQ_VERIFY_GROUP&&env.ANL_MQ_ACCESS_KEY&&env.ANL_MQ_SECRET_KEY&&!env.ANL_MQ_LOCAL_PLAINTEXT);
 assert.equal(digest(readFileSync(jar)),env.ANL_MQ_JAR_SHA256);
 const trust=await probeBrokerTls(endpoint,env);assert.equal(trust.alpn,'h2');
 const artifactSha256=digest('ANL authorized ephemeral TLS qualification'), make=()=>{const eventId=randomBytes(16).toString('hex');const payload=JSON.stringify({artifactSha256,eventId,schema:'anl.event.v1'});return {jar,endpoint,topic,eventId,payload,payloadDigest:digest(payload)}};
 // Positive first: prove connectivity and authorization before attributing negative results.
 const msg=make(),receiving=javaBridge({...msg,mode:'verify',env});receiving.catch(()=>{});await new Promise(r=>setTimeout(r,2500));
 const id=await javaBridge({...msg,mode:'send',env});assert.ok(id);assert.equal(await receiving,msg.payloadDigest);
 console.log('Real authenticated TLS SDK send and exact independent consume passed; payload SHA-256 '+msg.payloadDigest);
 // The negative sends must have a specific SDK auth error, not a timeout or generic failure.
 const missing={...env};delete missing.ANL_MQ_ACCESS_KEY;delete missing.ANL_MQ_SECRET_KEY;
 await assert.rejects(javaBridge({...make(),env:missing}),/RocketMQ SDK authorization refused/);
 await assert.rejects(javaBridge({...make(),env:{...env,ANL_MQ_SECRET_KEY:randomBytes(24).toString('hex')}}),/RocketMQ SDK authorization refused/);
 console.log('Actual broker TLS preflight, dedicated authenticated send and exact separate receive passed; unauthenticated and invalid credentials refused. SDK peer-channel enforcement requires separate evidence.');
});
