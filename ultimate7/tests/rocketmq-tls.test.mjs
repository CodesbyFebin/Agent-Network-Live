// Actual TLS protocol preflight only; NOT a simulated RocketMQ broker.
import {test} from 'node:test';import assert from 'node:assert/strict';
import tls from 'node:tls';import {once} from 'node:events';import {spawnSync} from 'node:child_process';import {mkdtempSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {X509Certificate} from 'node:crypto';
import {probeBrokerTls} from '../integrations/rocketmq-trust.mjs';import {digest} from '../integrations/client.mjs';
test('Actual TLS/h2 peer preflight checks CA bytes, certified name and exact peer DER pin',async t=>{
 const d=mkdtempSync(join(tmpdir(),'anl-tls-probe-'));t.after(()=>rmSync(d,{recursive:true,force:true}));
 const r=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=broker.test','-addext','subjectAltName=DNS:broker.test','-keyout','key.pem','-out','cert.pem'],{cwd:d,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 const ca=readFileSync(join(d,'cert.pem')),key=readFileSync(join(d,'key.pem'));const s=tls.createServer({cert:ca,key,ALPNProtocols:['h2'],minVersion:'TLSv1.2'},socket=>socket.on('error',()=>{}));
 s.on('tlsClientError',()=>{});s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(res=>s.close(res)));
 const endpoint='127.0.0.1:'+s.address().port;const env={ANL_MQ_TLS_CA:join(d,'cert.pem'),ANL_MQ_TLS_CA_SHA256:digest(ca),ANL_MQ_TLS_PEER_PIN:digest(new X509Certificate(ca).raw),ANL_MQ_TLS_SERVER_NAME:'broker.test'};
 const p=await probeBrokerTls(endpoint,env);assert.equal(p.alpn,'h2');assert.equal(p.peerSha256,env.ANL_MQ_TLS_PEER_PIN);
 await assert.rejects(probeBrokerTls(endpoint,{...env,ANL_MQ_TLS_CA_SHA256:'0'.repeat(64)}),/CA pin mismatch/);
 await assert.rejects(probeBrokerTls(endpoint,{...env,ANL_MQ_TLS_PEER_PIN:'0'.repeat(64)}),/peer pin mismatch/i);
 await assert.rejects(probeBrokerTls(endpoint,{...env,ANL_MQ_TLS_SERVER_NAME:'wrong.test'}));
});
