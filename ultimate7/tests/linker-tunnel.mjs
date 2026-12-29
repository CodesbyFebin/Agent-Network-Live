// Real TLS 1.3 handshake, authorized fixed destination and bidirectional TCP.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';
import {join} from 'node:path';import net from 'node:net';import tls from 'node:tls';import {once} from 'node:events';import {X509Certificate} from 'node:crypto';
import {nativeFixture} from './rust-native.mjs';import {serveFixed,clientTunnel,endpointDigest} from '../integrations/linker-tunnel.mjs';import {digest} from '../integrations/client.mjs';import {verifyBundle} from '../server/core.mjs';
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r));return r.body};
const free=async()=>{const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const n=s.address().port;await new Promise(r=>s.close(r));return n};
test('Actual fixed mTLS tunnel transfers bidirectional bytes, refuses untrusted client and policy change', {timeout:60000}, async t=>{
 const d=mkdtempSync(join(tmpdir(),'anl-mtls-'));const f=await nativeFixture();t.after(f.close);t.after(()=>rmSync(d,{recursive:true,force:true}));
 const ssl=(...args)=>{const p=spawnSync('openssl',args,{cwd:d,encoding:'utf8'});assert.equal(p.status,0,p.stderr)};
 ssl('req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=ANL ephemeral test CA','-keyout','ca.key','-out','ca.pem','-addext','basicConstraints=critical,CA:TRUE');
 for(const [id,ext] of [['server','subjectAltName=DNS:anl.test\nextendedKeyUsage=serverAuth'],['client','extendedKeyUsage=clientAuth'],['other','extendedKeyUsage=clientAuth']]){
  ssl('req','-newkey','rsa:2048','-nodes','-subj','/CN='+id,'-keyout',id+'.key','-out',id+'.csr');
  writeFileSync(join(d,id+'.ext'),ext+'\n');ssl('x509','-req','-in',id+'.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-days','1','-extfile',id+'.ext','-out',id+'.pem');
 }
 const file=n=>readFileSync(join(d,n)),certPin=n=>digest(new X509Certificate(file(n+'.pem')).raw);
 const target=net.createServer({allowHalfOpen:true},s=>{s.on('data',b=>s.write(Buffer.concat([Buffer.from('echo:'),b])));s.on('end',()=>s.end())});
 target.listen(0,'127.0.0.1');await once(target,'listening');t.after(()=>target.close());
 const config={host:'127.0.0.1',port:await free(),serverName:'anl.test',serverPin:certPin('server'),clientPin:certPin('client'),caDigest:digest(file('ca.pem')),ca:file('ca.pem')};
 const server=await serveFixed({...config,bindHost:'127.0.0.1',destinationHost:'127.0.0.1',destinationPort:target.address().port,cert:file('server.pem'),key:file('server.key')});t.after(()=>server.close());
 const trust={tenant:f.init.tenant,keyPin:f.init.keyPin,publicKey:ok(await f.request('/api/v1/bundle')).publicKey};
 const client={...config,cert:file('client.pem'),key:file('client.key')},end=endpointDigest(config);
 await assert.rejects(clientTunnel({origin:f.url,token:f.init.token,trust,config:client}),/Native request rejected: 403/);
 ok(await f.command({type:'stack.tunnel.set',endpointDigest:end,enabled:true}));
 await assert.rejects(clientTunnel({origin:f.url,token:f.init.token,trust,config:{...client,clientPin:certPin('other'),cert:file('other.pem'),key:file('other.key')}}),/Native request rejected: 403/);
 // Same CA, wrong independently pinned client: actual server must not forward.
 const wrong=tls.connect({host:config.host,port:config.port,servername:config.serverName,ca:file('ca.pem'),cert:file('other.pem'),key:file('other.key'),minVersion:'TLSv1.3',rejectUnauthorized:true});
 wrong.on('error',()=>{});await new Promise(r=>wrong.once('close',r));
 const tunnel=await clientTunnel({origin:f.url,token:f.init.token,trust,config:client});const observation=tunnel.result;observation.catch(()=>{});
 const sock=net.connect({host:'127.0.0.1',port:tunnel.port,allowHalfOpen:true});const parts=[];sock.on('data',b=>parts.push(b));await once(sock,'connect');const payload=Buffer.from('real-tunnel-message');sock.end(payload);await once(sock,'end');const data=Buffer.concat(parts);
 assert.equal(data.toString(),'echo:real-tunnel-message');
 const out=await observation;assert.equal(out.sentDigest,digest(payload));assert.equal(out.receivedDigest,digest(data));assert.equal(out.sentBytes,payload.length);assert.equal(out.receivedBytes,data.length);
 const bundle=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(bundle,f.init.keyPin,f.init.tenant,bundle.checkpoint.head).valid,true);
 const g=Object.values(bundle.state.stackTunnelGrants).find(x=>x.state==='recorded');assert.ok(g);assert.equal(g.observation.sentDigest,digest(payload));
 ok(await f.command({type:'stack.tunnel.set',endpointDigest:end,enabled:false}));
 await assert.rejects(clientTunnel({origin:f.url,token:f.init.token,trust,config:client}),/Native request rejected: 403/);
 console.log('Actual fixed mTLS tunnel TLS1.3: bidirectional bytes, exact peer pins, policy denial and signed byte commitments');
});
