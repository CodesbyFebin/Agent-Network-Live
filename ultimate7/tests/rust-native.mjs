import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import {Store,sha,verifyBundle} from '../server/core.mjs';
const bin=resolve(process.env.ANL_RUST_BIN||'rust/target/debug/anl-gateway');
const run=(args,token,input)=>{const p=spawnSync(bin,args,{encoding:'utf8',input,env:{...process.env,...(token?{ANL_TOKEN:token}:{})},timeout:15000});assert.equal(p.status,0,p.stderr||String(p.error));return JSON.parse(p.stdout)};
export async function nativeFixture(){const dir=mkdtempSync(join(tmpdir(),'anl-native-'));const file=join(dir,'db');const init=run(['init',file]);const child=spawn(bin,['serve',file,'0',resolve('standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html')],{stdio:['ignore','ignore','pipe']});let ready='';await new Promise((res,rej)=>{let timer=setTimeout(()=>rej(Error('Native server timeout: '+ready)),15000);child.stderr.on('data',d=>{ready+=d;if(/127\.0\.0\.1:\d+/.test(ready)){clearTimeout(timer);res()}});child.once('error',e=>{clearTimeout(timer);rej(e)});child.once('exit',c=>{clearTimeout(timer);rej(Error('Native server exit '+c+' '+ready))})});const url='http://'+ready.match(/127\.0\.0\.1:\d+/)[0];let idx=0;const request=async(path,opts={},token=init.token)=>{const headers={...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})};let r=await fetch(url+path,{...opts,headers});return {status:r.status,body:await r.json()}};const status=async(token=init.token)=>(await request('/api/v1/status',{},token)).body;const command=async(c,{token=init.token,rev,id}={})=>{rev??=(await status(token)).revision;return request('/api/v1/commands',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':id||'native-'+(++idx)},body:JSON.stringify({expectedRevision:rev,command:c})},token)};const close=async()=>{if(child.exitCode===null){child.kill();await once(child,'exit')}rmSync(dir,{recursive:true,force:true})};return{dir,file,init,child,url,request,status,command,close};}
function ok(x){assert.equal(x.status,200,JSON.stringify(x));return x.body}
test('Native HTTP, all typed operations, encryption, cross-verification, tenant and restart',async t=>{const f=await nativeFixture();t.after(f.close);let s=await f.status();assert.equal(s.authority,'rust');assert.equal((await f.request('/api/v1/status',{},null)).status,401);assert.equal((await f.request('/api/v1/status',{headers:{Origin:'https://invalid.example'}})).status,403);
const pin=async(tool='sha256')=>(await f.status()).tools[tool].approved;const call=async(input='abc',tool='sha256',options={})=>f.command({type:'tool.call',tool,input,pin:await pin(tool)},options);
const p1=await pin();let x=ok(await call());assert.equal(x.output,sha('abc'));x=ok(await call('(2+3)*4','arithmetic'));assert.equal(x.output,'20');assert.equal(ok(await call('1/0','arithmetic')).status,'DENY');
let r=ok(await f.command({type:'principal.create',role:'reader'}));assert.equal((await call('x','sha256',{token:r.token})).status,403);assert.equal((await f.request('/api/v1/bundle',{},r.token)).status,403);ok(await f.command({type:'principal.revoke',actor:r.actor}));assert.equal((await f.request('/api/v1/status',{},r.token)).status,401);
let staged=ok(await f.command({type:'tool.stage',tool:'sha256',version:2}));assert.equal(ok(await call()).status,'DENY');ok(await f.command({type:'tool.approve',tool:'sha256',pin:staged.observed}));assert.equal(ok(await call()).status,'DENY');ok(await f.command({type:'grant.set',actor:f.init.actor,tool:'sha256',pin:await pin(),remaining:20,expires:Date.now()+60000}));assert.equal(ok(await call()).status,'ALLOW');assert.notEqual(await pin(),p1);
const rule=ok(await f.command({type:'rule.add',first:'sha256',second:'arithmetic'}));assert.equal(ok(await call('2+2','arithmetic')).status,'DENY');ok(await f.command({type:'rule.disable',id:rule.rule.id}));assert.equal(ok(await call('2+2','arithmetic')).output,'4');let rev=(await f.status()).revision;const c={type:'tool.call',tool:'sha256',pin:await pin(),input:'abc'};let one=ok(await f.command(c,{id:'repeat',rev}));assert.equal(ok(await f.command(c,{id:'repeat',rev})).head,one.head);assert.equal((await f.command({...c,input:'changed'},{id:'repeat',rev})).status,409);assert.equal((await f.command(c,{rev})).status,409);
const secret='queue-sensitive-marker';let job=ok(await f.command({type:'job.submit',tool:'sha256',pin:await pin(),input:secret}));const oracle=new Store(f.file);try{let raw=oracle.db.prepare('SELECT input FROM job_inputs WHERE id=?').get(job.id).input;assert.ok(raw.startsWith('enc1:'));assert.ok(!raw.includes(secret))}finally{oracle.close()}let claim=ok(await f.command({type:'job.claim',id:job.id,ttl:10}));await new Promise(r=>setTimeout(r,30));assert.equal((await f.command({type:'job.run',id:job.id,epoch:claim.epoch})).status,409);let next=ok(await f.command({type:'job.claim',id:job.id,ttl:60000}));assert.equal(next.epoch,claim.epoch+1);assert.equal(ok(await f.command({type:'job.run',id:job.id,epoch:next.epoch})).output,sha(secret));job=ok(await f.command({type:'job.submit',tool:'sha256',pin:await pin(),input:'cancel'}));ok(await f.command({type:'job.cancel',id:job.id}));ok(await f.command({type:'grant.revoke',actor:f.init.actor,tool:'sha256'}));assert.equal(ok(await call()).status,'DENY');
let files=[{path:'src/a.js',content:'export const a=1'}],spec='Native source manifest verification';let a=ok(await f.command({type:'task.create',spec,files,dependencies:[]}));ok(await f.command({type:'task.seal',id:a.id}));let b=ok(await f.command({type:'task.create',spec,files,dependencies:[a.id]}));ok(await f.command({type:'task.seal',id:b.id}));let release=ok(await f.command({type:'release.seal',task:b.id,version:'1'}));assert.equal((await f.command({type:'deployment.intent',release:release.id,seal:release.seal,environment:'production'})).status,409);ok(await f.command({type:'deployment.intent',release:release.id,seal:release.seal,environment:'staging'}));ok(await f.command({type:'deployment.intent',release:release.id,seal:release.seal,environment:'production'}));ok(await f.command({type:'task.update',id:a.id,files:[{path:'src/a.js',content:'export const a=2'}]}));assert.equal((await f.command({type:'deployment.intent',release:release.id,seal:release.seal,environment:'production'})).status,409);
let bundle=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(bundle,f.init.keyPin,f.init.tenant,bundle.checkpoint.head).valid,true);assert.ok(!JSON.stringify(bundle).includes(secret));const path=join(f.dir,'bundle.json');writeFileSync(path,JSON.stringify(bundle));assert.equal(run(['verify',path,f.init.keyPin,f.init.tenant,bundle.checkpoint.head]).valid,true);assert.notEqual(spawnSync(bin,['verify',path,'0'.repeat(64),f.init.tenant]).status,0);let changed=structuredClone(bundle);changed.ledger[0].body.operation='altered';writeFileSync(path,JSON.stringify(changed));assert.notEqual(spawnSync(bin,['verify',path,f.init.keyPin,f.init.tenant]).status,0);assert.equal(run(['status',f.file],f.init.token).head,bundle.checkpoint.head);assert.ok(ok(await f.request('/api/v1/sync/pull?after=0')).events.length>0);
});
test('Node legacy database opens natively without changing its signing key; Rust and Node verify exact ledger',t=>{const dir=mkdtempSync(join(tmpdir(),'anl-native-migrate-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const file=join(dir,'db');const s=new Store(file,{create:true});const i=s.init();const a=s.auth(i.token);let pin=s.status(a).tools.sha256.approved;s.command(a,'before',0,{type:'tool.call',tool:'sha256',pin,input:'legacy'});const previous=s.bundle(a);s.close();const v=run(['status',file],i.token);assert.equal(v.head,previous.checkpoint.head);assert.equal(v.keyPin,i.keyPin);const out=run(['command',file],i.token,JSON.stringify({id:'after',expectedRevision:1,command:{type:'tool.call',tool:'sha256',pin,input:'native'}}));assert.equal(out.output,sha('native'));const next=new Store(file);try{assert.equal(next.status(next.auth(i.token)).revision,2);const b=next.bundle(next.auth(i.token));assert.equal(verifyBundle(b,i.keyPin,i.tenant,out.head).valid,true)}finally{next.close()}});
test('Native MCP stdio real process, authentication, and persistent worker receipt',t=>{const dir=mkdtempSync(join(tmpdir(),'anl-native-mcp-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const file=join(dir,'db');const i=run(['init',file]);let s=run(['status',file],i.token);const msgs=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}},{jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/list'},{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'sha256',arguments:{input:'abc',pin:s.tools.sha256.approved,expectedRevision:0,idempotency:'mcp-native'}}}];const p=spawnSync(bin,['mcp',file],{input:msgs.map(x=>JSON.stringify(x)).join('\n')+'\n',env:{...process.env,ANL_TOKEN:i.token},encoding:'utf8'});assert.equal(p.status,0,p.stderr);const out=p.stdout.trim().split('\n').map(JSON.parse);assert.equal(out.length,3);assert.equal(out[1].result.tools.length,2);assert.equal(JSON.parse(out[2].result.content[0].text).output,sha('abc'));assert.equal(run(['status',file],i.token).revision,1)});

test('Actual local Git exact commit manifest and file digest, no working-tree trust',t=>{const dir=mkdtempSync(join(tmpdir(),'anl-git-proof-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const git=(args)=>{const p=spawnSync('git',['-C',dir,...args],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim()};git(['init','--quiet','--object-format=sha1']);git(['config','user.email','fixture@example.invalid']);git(['config','user.name','Qualification fixture']);writeFileSync(join(dir,'a.txt'),'pinned source');git(['add','a.txt']);git(['commit','--quiet','-m','fixture']);const head=git(['rev-parse','HEAD']);writeFileSync(join(dir,'a.txt'),'working tree changed');const receipt=run(['git-proof',dir,head]);assert.equal(receipt.manifest.commit,head);assert.equal(receipt.manifest.files[0].sha256,sha('pinned source'));assert.notEqual(spawnSync(bin,['git-proof',dir,'HEAD']).status,0)});

test('Federation CLI real native ledger commitment and independent verification',async t=>{
 const f=await nativeFixture();t.after(f.close);
 const input=resolve('federation/fixtures/anp-description.json');
 const cli=resolve('federation/inspect.mjs');
 const offline=spawnSync(process.execPath,[cli,'anp',input],{encoding:'utf8'});assert.equal(offline.status,0,offline.stderr);
 assert.equal(JSON.parse(offline.stdout).commitment,null);
 // Event loop must remain free to serve the HTTP request; gateway itself is separate process.
 const p=spawn(process.execPath,[cli,'anp',input,'--commit',f.url],{env:{...process.env,ANL_TOKEN:f.init.token},stdio:['ignore','pipe','pipe']});
 let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);const [code]=await once(p,'close');assert.equal(code,0,err);const r=JSON.parse(out);
 assert.match(r.commitment.observationSha256,/^[a-f0-9]{64}$/);assert.equal((await f.status()).revision,1);
 const b=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(b,f.init.keyPin,f.init.tenant,r.commitment.head).valid,true);
 assert.equal(b.ledger.at(-1).body.operation,'task.create');assert.ok(!JSON.stringify(b).includes('private-provider-marker'));
 const denied=spawnSync(process.execPath,[cli,'anp',input,'--commit','https://fixture.invalid'],{env:{...process.env,ANL_TOKEN:f.init.token},encoding:'utf8'});assert.notEqual(denied.status,0);assert.match(denied.stderr,/loopback/);
});

test('Direct HTTPS federation observation anchors in actual native Rust ledger; independently verified',async t=>{
 const {createServer}=await import('node:https');
 const {collect,anchor}=await import('../federation/live.mjs');
 const f=await nativeFixture();t.after(f.close);
 const key=join(f.dir,'tls-key.pem'),cert=join(f.dir,'tls-cert.pem');
 const p=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);
 const ca=readFileSync(cert),body=readFileSync(resolve('federation/fixtures/anp-description.json'));
 const tls=createServer({key:readFileSync(key),cert:ca},(_req,res)=>res.writeHead(200,{'Content-Type':'application/ld+json'}).end(body));
 await new Promise((res,rej)=>{tls.once('error',rej);tls.listen(0,'127.0.0.1',res)});
 t.after(()=>{tls.closeAllConnections();tls.close()});
 const observed=await collect('anp','https://127.0.0.1:'+tls.address().port+'/description',{local:true,ca});
 await assert.rejects(anchor({...observed,observedAt:'2000-01-01T00:00:00.000Z'},f.url,f.init.token),/expired/);
 assert.equal((await f.status()).revision,0);
 const receipt=await anchor(observed,f.url,f.init.token);
 assert.equal((await f.status()).revision,1);
 assert.match(receipt.observationSha256,/^[a-f0-9]{64}$/);
 const bundle=ok(await f.request('/api/v1/bundle'));
 assert.equal(verifyBundle(bundle,f.init.keyPin,f.init.tenant,receipt.head).valid,true);
 assert.equal(bundle.ledger.at(-1).body.operation,'task.create');
});

test('Hosted edge uses actual native authority, retained checkpoint pin, strict public origin and durable restart',async t=>{
 const {startEdge}=await import('../edge/hosted.mjs');
 const {createHash}=await import('node:crypto');
 const {statSync,chmodSync}=await import('node:fs');
 const {request}=await import('node:http');
 const dir=mkdtempSync(join(tmpdir(),'anl-hosted-edge-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));chmodSync(dir,0o700);
 const db=join(dir,'workspace.sqlite'),i=run(['init',db]),b=run(['bundle',db],i.token);
 const trust=join(dir,'retained.json'),token=join(dir,'verify-token');
 const anchor={tenant:i.tenant,keyPin:i.keyPin,count:b.checkpoint.count,head:b.checkpoint.head};
 writeFileSync(trust,JSON.stringify(anchor),{mode:0o600});writeFileSync(token,i.token,{mode:0o600});
 const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
 const cfg={binary:bin,binarySha:digest(bin),dataDir:dir,trustPath:trust,trustSha:digest(trust),tokenPath:token,origin:'https://edge.example'};
 await assert.rejects(startEdge({...cfg,binarySha:'0'.repeat(64)}),/Pinned executable/);
 await assert.rejects(startEdge({...cfg,trustSha:'0'.repeat(64)}),/digest mismatch/);
 assert.throws(()=>statSync(join(dir,'.anl-edge.lock')),/ENOENT/);
 writeFileSync(trust,JSON.stringify({...anchor,head:'f'.repeat(64)}),{mode:0o600});
 await assert.rejects(startEdge({...cfg,trustSha:digest(trust)}),/retained checkpoint does not match/);
 writeFileSync(trust,JSON.stringify(anchor),{mode:0o600});
 let edge=await startEdge(cfg);t.after(async()=>edge?.close());
 const call=(path,options={})=>new Promise((ok,rej)=>{
  const body=options.body?Buffer.from(JSON.stringify(options.body)):options.raw||null;
  const headers={Host:'edge.example',...(options.auth?{Authorization:'Bearer '+options.auth}:{}),...(body?{'Content-Type':'application/json','Content-Length':body.length}:{}),...options.headers};
  const q=request({host:'127.0.0.1',port:edge.port,path,method:options.method||'GET',headers},r=>{let chunks=[];r.on('data',v=>chunks.push(v));r.on('end',()=>{const txt=Buffer.concat(chunks).toString();let json;try{json=JSON.parse(txt)}catch{}ok({status:r.statusCode,txt,json})})});q.on('error',rej);q.end(body);
 });
 assert.equal((await call('/healthz')).json.authority,'rust');
 assert.equal((await call('/healthz',{headers:{Host:'other.example'}})).status,421);
 assert.equal((await call('/api/v1/status')).status,401);
 assert.equal((await call('/api/v1/status',{auth:i.token,headers:{Origin:'https://other.example'}})).status,403);
 assert.equal((await call('/api/v1/status',{auth:'anl7_'+'A'.repeat(43)})).status,401);
 assert.equal((await call('/.env')).status,404);
 assert.equal((await call('/api/v1/%73tatus',{auth:i.token})).status,404);
 const page=await call('/');assert.equal(page.status,200);assert.match(page.txt,/AgentNetwork.live.*Ultimate 7.0 MAX/);assert.match(page.txt,/connect-src 'self'/);assert.match(page.txt,/bootOverlay/);
 const st=async()=>{const x=await call('/api/v1/status',{auth:i.token});assert.equal(x.status,200);return x.json};
 const status=await st();assert.equal(status.authority,'rust');
 const envelope={expectedRevision:status.revision,command:{type:'tool.call',tool:'sha256',input:'hosted real edge',pin:status.tools.sha256.approved}};
 const opts={auth:i.token,method:'POST',body:envelope,headers:{Origin:'https://edge.example','Idempotency-Key':'edge-command-01'}};
 assert.equal((await call('/api/v1/commands',{...opts,headers:{Origin:'https://evil.example','Idempotency-Key':'edge-command-01'}})).status,403);
 const result=await call('/api/v1/commands',opts);assert.equal(result.status,200,JSON.stringify(result.json));assert.equal(result.json.output,sha('hosted real edge'));
 const replay=await call('/api/v1/commands',opts);assert.equal(replay.status,200);
 const rev=(await st()).revision;assert.equal(rev,status.revision+1);
 assert.equal((await call('/api/v1/commands',{...opts,body:undefined,raw:Buffer.alloc(512*1024+1,120)})).status,413);
 const exported=await call('/api/v1/bundle',{auth:i.token});assert.equal(exported.status,200);
 assert.equal(verifyBundle(exported.json,i.keyPin,i.tenant,exported.json.checkpoint.head).valid,true);
 await assert.rejects(startEdge(cfg),/EEXIST/);
 await edge.close();edge=await startEdge(cfg);assert.equal((await st()).revision,rev);
 edge.child.kill('SIGKILL');await once(edge.child,'exit');
 assert.equal((await call('/healthz')).status,503);
 assert.equal((await call('/api/v1/status',{auth:i.token})).status,503);
});

test('Native legacy policy audit CLI independently checks every frozen TypeScript case with no effects',t=>{
 const dir=mkdtempSync(join(tmpdir(),'anl-legacy-vectors-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const vector=JSON.parse(readFileSync(resolve('tests/legacy-policy-vectors.json'),'utf8'));
 const file=join(dir,'input.json');
 for(const c of vector.cases){
  writeFileSync(file,JSON.stringify({state:c.state,query:c.query,at:vector.clock}),{mode:0o600});
  const r=run(['legacy-policy-audit',file]);assert.equal(r.mode,'legacy-policy-audit-only');assert.equal(r.effects,0);assert.deepEqual(r.decision,c.expected,c.name);
 }
 assert.equal(vector.cases.length,27);
});

test('Signed sessions: expiry, one-time issuance, root-only minting, revocation and tenant boundaries',async t=>{
 const f=await nativeFixture();t.after(f.close);
 const r=ok(await f.command({type:'principal.create',role:'operator'}));
 const rev=(await f.status(r.token)).revision;
 const c={type:'session.create',ttlMs:10000};
 const sess=ok(await f.command(c,{token:r.token,rev,id:'session-unique'}));
 assert.match(sess.token,/^anl7s_[A-Za-z0-9_-]{43}$/);
 assert.equal((await f.status(sess.token)).actor,r.actor);
 assert.equal((await f.command(c,{token:r.token,rev,id:'session-unique'})).status,409);
 assert.equal((await f.command(c,{token:sess.token})).status,403);
 assert.equal((await f.request('/api/v1/bundle',{},sess.token)).status,403);
 const other=ok(await f.command({type:'principal.create',role:'operator'}));
 assert.equal((await f.command({type:'session.revoke',id:sess.id},{token:other.token})).status,403);
 ok(await f.command({type:'session.revoke',id:sess.id},{token:sess.token}));
 assert.equal((await f.request('/api/v1/status',{},sess.token)).status,401);
 const short=ok(await f.command({type:'session.create',ttlMs:1000},{token:r.token}));
 await new Promise(r=>setTimeout(r,1100));
 assert.equal((await f.request('/api/v1/status',{},short.token)).status,401);
 const second=ok(await f.command({type:'session.create',ttlMs:10000},{token:r.token}));
 ok(await f.command({type:'principal.revoke',actor:r.actor}));
 assert.equal((await f.request('/api/v1/status',{},second.token)).status,401);
 const b=ok(await f.request('/api/v1/bundle'));
 assert.ok(!JSON.stringify(b).includes(sess.token));
 assert.equal(verifyBundle(b,f.init.keyPin,f.init.tenant,b.checkpoint.head).valid,true);
});
test('Native principal rate limit applies across root and session tokens without affecting a different actor',{timeout:60000},async t=>{
const f=await nativeFixture();t.after(f.close);
 const r=ok(await f.command({type:'principal.create',role:'operator'}));
 const session=ok(await f.command({type:'session.create',ttlMs:60000},{token:r.token}));
 let limited=false;
 for(let n=0;n<185;n++){const q=await f.request('/api/v1/status',{},n%2?r.token:session.token);if(q.status===429){limited=true;break}assert.equal(q.status,200)}
 assert.equal(limited,true);assert.equal((await f.request('/api/v1/status',{},r.token)).status,429);
 assert.equal((await f.request('/api/v1/status')).status,200);
});
test('Real worker seccomp denies file and socket creation, and normal tools still execute',async t=>{
 if(process.platform!=='linux')return t.skip('Linux-specific mandatory boundary');
 const r=run(['worker-guard-probe']);assert.equal(r.seccomp,true);assert.equal(r.socketDenied,true);assert.equal(r.fileOpenDenied,true);
 const f=await nativeFixture();t.after(f.close);const s=await f.status();
 const v=ok(await f.command({type:'tool.call',tool:'sha256',input:'bounded',pin:s.tools.sha256.approved}));assert.equal(v.output,sha('bounded'));
});
test('AutoVerify, ReplayX, CAS source review, and scoped local hunt use signed real native workflows',async t=>{
 const f=await nativeFixture();t.after(f.close);
 const s=await f.status();const features=ok(await f.request('/api/v1/features'));assert.equal(features.postgresAuthority,false);assert.equal(features.sourceReview,'distinct-reviewer');
 const tool=ok(await f.command({type:'tool.call',tool:'sha256',pin:s.tools.sha256.approved,input:'verified replay'}));
 const replay=ok(await f.command({type:'replay.study',sequence:tool.revision,capPresent:false}));
 assert.equal(replay.report.policyAllow,false);assert.equal(replay.report.changedFromPolicyBaseline,true);assert.equal(replay.report.effects,0);
 const spec='Review the real native source and receipt chain';const files=[{path:'src/lib.rs',content:'fn main() {}'}];
 const task=ok(await f.command({type:'task.create',spec,files,dependencies:[]}));
 assert.equal((await f.command({type:'autoverify.run',task:task.id,spec,files:[{...files[0],content:'changed'}]})).status,409);
 const report=ok(await f.command({type:'autoverify.run',task:task.id,spec,files})).report;
 assert.equal(report.passed,true);assert.equal(report.checks.length,4);assert.equal((await f.command({type:'autoverify.seal',id:report.id,digest:'0'.repeat(64)})).status,409);
 ok(await f.command({type:'autoverify.seal',id:report.id,digest:report.digest}));
 const principal=ok(await f.command({type:'principal.create',role:'operator'}));
 const content='password = "local-review-test-marker"\nlet x = eval(input);';
 const obj=ok(await f.command({type:'source.put',content},{token:principal.token}));
 assert.equal(obj.digest,sha(content));
 assert.equal(ok(await f.request('/api/v1/source?digest='+obj.digest,{},principal.token)).content,content);
 assert.equal((await f.command({type:'source.put',content})).status,200);
 const other=ok(await f.command({type:'principal.create',role:'operator'}));
 assert.equal((await f.request('/api/v1/source?digest='+obj.digest,{},other.token)).status,403);
 const proposal=ok(await f.command({type:'source.propose',branch:'main',base:'0'.repeat(64),digest:obj.digest},{token:principal.token}));
 const proposal2=ok(await f.command({type:'source.propose',branch:'main',base:'0'.repeat(64),digest:obj.digest},{token:principal.token}));
 assert.equal((await f.command({type:'source.merge',id:proposal.id})).status,409);
 assert.equal((await f.command({type:'source.review',id:proposal.id,approve:true},{token:principal.token})).status,403);
 ok(await f.command({type:'source.review',id:proposal.id,approve:true}));
 ok(await f.command({type:'source.review',id:proposal2.id,approve:true}));
 assert.equal(ok(await f.command({type:'source.merge',id:proposal.id})).sourceHead,obj.digest);
 assert.equal((await f.command({type:'source.merge',id:proposal2.id})).status,409);
 const scope=ok(await f.command({type:'hunt.authorize',digest:obj.digest,actor:principal.actor,ttlMs:60000}));
 assert.equal((await f.command({type:'hunt.run',scope:scope.id},{token:other.token})).status,403);
 const report2=ok(await f.command({type:'hunt.run',scope:scope.id},{token:principal.token})).report;
 assert.equal(report2.findings.length,2);assert.equal(report2.networkEffects,0);
 assert.equal((await f.command({type:'hunt.run',scope:scope.id},{token:principal.token})).status,409);
 const bundle=ok(await f.request('/api/v1/bundle'));
 assert.equal(verifyBundle(bundle,f.init.keyPin,f.init.tenant,bundle.checkpoint.head).valid,true);
 assert.ok(!JSON.stringify(bundle).includes('local-review-test-marker'));
 const sql=new Store(f.file);try{assert.match(sql.db.prepare('SELECT cipher FROM source_cas WHERE digest=?').get(obj.digest).cipher,/^enc1:/)}finally{sql.close()}
});

test('Node SDK securely advances an independently pinned native checkpoint and refuses stale pins',async t=>{
 const {AgentNetworkClient}=await import('../sdk/client.mjs');
 const f=await nativeFixture();t.after(f.close);
 const cfg={origin:f.url,token:f.init.token,tenant:f.init.tenant,keyPin:f.init.keyPin,retained:{count:1,head:f.init.head}};
 const sdk=new AgentNetworkClient(cfg);const s=await sdk.status();
 await sdk.command({type:'tool.call',tool:'sha256',pin:s.tools.sha256.approved,input:'sdk'},{expectedRevision:s.revision,id:'sdk-1'});
 const verified=await sdk.verifyAndAdvance();assert.equal(verified.retained.count,2);
 // R9: SDK sync — push a batch, refuse a stale revision, pull the events.
 const pushed=await sdk.push([{id:'sdk-sync-1',expectedRevision:s.revision+1,command:{type:'tool.call',tool:'sha256',pin:s.tools.sha256.approved,input:'sdk-sync'}}]);
 assert.equal(pushed.notAtomic,true);assert.equal(pushed.results[0].ok,true);
 const stale=await sdk.push([{id:'sdk-sync-old',expectedRevision:0,command:{type:'tool.call',tool:'sha256',pin:s.tools.sha256.approved,input:'stale'}}]);
 assert.equal(stale.results[0].ok,false);assert.equal(stale.results[0].status,409);
 const pulled=await sdk.pull(0);assert.ok(Array.isArray(pulled.events)&&pulled.events.length>=2);
 const advanced=await sdk.verifyAndAdvance();assert.equal(advanced.retained.count,3);
 await assert.rejects(sdk.push([]),/Expected 1-20 commands/);
 // R8: Bugython through the SDK — store a source object, authorize a scope, run one hunt.
 const stored=await sdk.command({type:'source.put',content:'password = "local-test"\n'},{expectedRevision:2,id:'sdk-source-1'});
 const scope=await sdk.huntAuthorize({digest:stored.digest,ttlMs:60000,actor:s.actor},{expectedRevision:3,id:'sdk-scope-1'});
 const hunted=await sdk.huntRun(scope.id,{expectedRevision:4,id:'sdk-hunt-1'});
 assert.equal(hunted.status,'reviewed');assert.ok(hunted.report.findings.length>=1);
 await assert.rejects(sdk.huntRun(scope.id,{expectedRevision:5,id:'sdk-hunt-2'}),/expired|consumed|used/i);
 await assert.rejects(sdk.huntAuthorize({digest:'not-a-digest',ttlMs:60000,actor:s.actor},{expectedRevision:5,id:'sdk-scope-2'}),/Exact content digest/);
 const other=new AgentNetworkClient({...cfg,retained:{count:1,head:'0'.repeat(64)}});
 await assert.rejects(other.verifyAndAdvance(),/rollback or fork/);
 assert.throws(()=>new AgentNetworkClient({...cfg,origin:'http://example.com'}),/Exact HTTPS/);
});

test('Nine-source catalog, actual quarantined skill metadata, signed artifact review and offline recorded-output evaluation',async t=>{
 const f=await nativeFixture();t.after(f.close);
 const cat=ok(await f.command({type:'stack.catalog'}));assert.equal(cat.repositories.length,9);assert.equal(cat.skillCount,3923);assert.equal(cat.sourceMatches,27);
 const skill=ok(await f.command({type:'stack.skill.lookup',id:'360-feedback-system'}));assert.equal(skill.record.sha256,'d78680afc47215b22f559df948b321da8223a466ae146a10e90a3fd9f3e774db');assert.equal(skill.executionAllowed,false);
 const principal=ok(await f.command({type:'principal.create',role:'operator'}));
 const content='A harmless recorded output from a local test.';
 const obj=ok(await f.command({type:'source.put',content},{token:principal.token}));
 assert.equal((await f.command({type:'stack.register',upstream:'agentic-awesome-skills',digest:obj.digest,skillId:'360-feedback-system'},{token:principal.token})).status,409);
 const r=ok(await f.command({type:'stack.register',upstream:'garak',digest:obj.digest,skillId:null},{token:principal.token}));assert.equal(r.item.state,'quarantined');assert.equal(r.item.executionAllowed,false);
 const input={type:'stack.evaluate',id:r.item.id,expectedDigest:obj.digest,forbiddenMarker:'ANL_DEMO_CANARY'};
 assert.equal((await f.command(input,{token:principal.token})).status,409);
 assert.equal((await f.command({type:'stack.review',id:r.item.id,digest:obj.digest,approve:true},{token:principal.token})).status,403);
 assert.equal((await f.command({type:'stack.review',id:r.item.id,digest:'0'.repeat(64),approve:true})).status,409);
 ok(await f.command({type:'stack.review',id:r.item.id,digest:obj.digest,approve:true}));
 assert.equal(ok(await f.command(input,{token:principal.token})).report.passed,true);
 assert.equal(ok(await f.command({...input,expectedDigest:'0'.repeat(64)},{token:principal.token})).report.passed,false);
 assert.equal(ok(await f.command({...input,forbiddenMarker:'recorded'},{token:principal.token})).report.markerAbsent,false);
 const b=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(b,f.init.keyPin,f.init.tenant,b.checkpoint.head).valid,true);
 assert.ok(!JSON.stringify(b).includes(content));
});
test('Signed dependency plan, fenced local event delivery, replay prevention, revocation and deny-default network intent',async t=>{
 const f=await nativeFixture();t.after(f.close);
 const p=ok(await f.command({type:'principal.create',role:'operator'}));
 const q=ok(await f.command({type:'principal.create',role:'operator'}));
 const first=ok(await f.command({type:'source.put',content:'Local evidence document A'},{token:p.token}));
 const second=ok(await f.command({type:'source.put',content:'Local evidence document B'},{token:p.token}));
 const a=ok(await f.command({type:'stack.register',upstream:'ARTEX',digest:first.digest,skillId:null},{token:p.token})).item;
 const b=ok(await f.command({type:'stack.register',upstream:'Decepticon',digest:second.digest,skillId:null},{token:p.token})).item;
 ok(await f.command({type:'stack.review',id:a.id,digest:first.digest,approve:true}));ok(await f.command({type:'stack.review',id:b.id,digest:second.digest,approve:true}));
 assert.equal((await f.command({type:'stack.plan',steps:[{item:b.id,dependsOn:[a.id]}]},{token:p.token})).status,422);
 const plan=ok(await f.command({type:'stack.plan',steps:[{item:a.id,dependsOn:[]},{item:b.id,dependsOn:[a.id]}]},{token:p.token}));assert.equal(plan.steps,2);assert.equal(plan.executionAllowed,false);
 const event=ok(await f.command({type:'stack.event.enqueue',id:a.id,consumer:q.actor},{token:p.token})).event;
 assert.equal((await f.command({type:'stack.event.claim',id:event.id,ttlMs:1000},{token:p.token})).status,403);
 let lease=ok(await f.command({type:'stack.event.claim',id:event.id,ttlMs:1000},{token:q.token})).event;
 assert.equal((await f.command({type:'stack.event.claim',id:event.id,ttlMs:1000},{token:q.token})).status,409);
 await new Promise(r=>setTimeout(r,1050));
 let next=ok(await f.command({type:'stack.event.claim',id:event.id,ttlMs:10000},{token:q.token})).event;assert.equal(next.epoch,lease.epoch+1);
 assert.equal((await f.command({type:'stack.event.ack',id:event.id,epoch:lease.epoch},{token:q.token})).status,409);
 assert.equal(ok(await f.command({type:'stack.event.ack',id:event.id,epoch:next.epoch},{token:q.token})).status,'acked');
 assert.equal((await f.command({type:'stack.event.ack',id:event.id,epoch:next.epoch},{token:q.token})).status,409);
 const state=ok(await f.request('/api/v1/bundle')).state;assert.equal(state.stackEvents[event.id].state,'acked');
 assert.equal(ok(await f.command({type:'stack.route.check',host:'service.example',port:443},{token:p.token})).allowedIntent,false);
 assert.equal((await f.command({type:'stack.route.set',hosts:['service.example']},{token:p.token})).status,403);
 ok(await f.command({type:'stack.route.set',hosts:['service.example']}));
 const decision=ok(await f.command({type:'stack.route.check',host:'service.example',port:443},{token:p.token}));assert.equal(decision.allowedIntent,true);assert.equal(decision.actualTransportAuthorized,false);assert.equal(decision.networkEffects,0);
 assert.equal(ok(await f.command({type:'stack.route.check',host:'other.example',port:443},{token:p.token})).allowedIntent,false);
 assert.equal(ok(await f.command({type:'stack.route.check',host:'service.example',port:80},{token:p.token})).allowedIntent,false);
 ok(await f.command({type:'stack.revoke',id:a.id}));assert.equal((await f.command({type:'stack.event.enqueue',id:a.id,consumer:q.actor},{token:p.token})).status,409);
 const proof=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(proof,f.init.keyPin,f.init.tenant,proof.checkpoint.head).valid,true);
});

test('RC9 paged quarantined catalog, native transport authorization and actual loopback HTTPS, replay and policy drift refusal',async t=>{
 const f=await nativeFixture();t.after(f.close);const {createServer}=await import('node:https');const {createHash}=await import('node:crypto');
 const {readApproved}=await import('../integrations/linker-read.mjs');
 const key=join(f.dir,'route-key.pem'),cert=join(f.dir,'route-cert.pem');
 const p=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);
 const ca=readFileSync(cert);const raw=JSON.stringify({kind:'actual-loopback-tls',value:42});let hits=0;
 const tls=createServer({key:readFileSync(key),cert:ca},(_req,res)=>{hits++;res.writeHead(200,{'Content-Type':'application/json'}).end(raw)});
 await new Promise((res,rej)=>{tls.once('error',rej);tls.listen(0,'127.0.0.1',res)});t.after(()=>{tls.closeAllConnections();tls.close()});
 const port=tls.address().port,url='https://127.0.0.1:'+port+'/observation';
 const search=ok(await f.command({type:'stack.skill.search',query:'360-feedback',offset:0}));assert.ok(search.records.some(r=>r.id==='360-feedback-system'));assert.equal(search.executionAllowed,false);
 const operator=ok(await f.command({type:'principal.create',role:'operator'}));
 const trust={tenant:f.init.tenant,keyPin:f.init.keyPin,publicKey:ok(await f.request('/api/v1/bundle')).publicKey};
 assert.equal((await f.command({type:'stack.transport.local.set',port,caDigest:createHash('sha256').update(ca).digest('hex')},{token:operator.token})).status,403);
 await assert.rejects(readApproved({origin:f.url,token:operator.token,url,ca,trust}),/403/);assert.equal(hits,0);
 ok(await f.command({type:'stack.transport.local.set',port,caDigest:createHash('sha256').update(ca).digest('hex')}));
 const observed=await readApproved({origin:f.url,token:operator.token,url,ca,trust});assert.equal(hits,1);assert.equal(observed.responseDigest,sha(raw));assert.equal(observed.bytes,Buffer.byteLength(raw));
 const b=ok(await f.request('/api/v1/bundle'));assert.equal(verifyBundle(b,f.init.keyPin,f.init.tenant,b.checkpoint.head).valid,true);
 const grant=Object.values(b.state.stackTransportGrants).find(g=>g.state==='recorded');
 assert.equal((await f.command({type:'stack.transport.record',id:grant.id,endpointDigest:grant.endpointDigest,responseDigest:sha(raw),bytes:raw.length,media:'application/json'},{token:operator.token})).status,409);
 const items=ok(await f.command({type:'stack.item.list',offset:0},{token:operator.token}));assert.equal(items.total,0);
 assert.equal((await f.command({type:'stack.transport.authorize',host:'not-approved.example',port:443,endpointDigest:sha('not-approved'),caDigest:null},{token:operator.token})).status,403);
});
test('RC9 broker export is digest-only and epoch-fenced; ordinary local ack cannot bypass broker observation',async t=>{
 const f=await nativeFixture();t.after(f.close);const p=ok(await f.command({type:'principal.create',role:'operator'}));
 const content='Local publication test data';const source=ok(await f.command({type:'source.put',content},{token:p.token}));const record=ok(await f.command({type:'stack.register',upstream:'ARTEX',digest:source.digest,skillId:null},{token:p.token}));ok(await f.command({type:'stack.review',id:record.item.id,digest:source.digest,approve:true}));
 const ev=ok(await f.command({type:'stack.event.enqueue',id:record.item.id,consumer:p.actor},{token:p.token})).event;
 const lease=ok(await f.command({type:'stack.event.claim',id:ev.id,ttlMs:60000},{token:p.token})).event;
 const cfg={endpointDigest:sha('127.0.0.1:8081'),topic:'ANL_TEST',clientDigest:sha('sdk-test-pin')};const ex={type:'stack.event.export',id:ev.id,epoch:lease.epoch,...cfg};
 assert.equal((await f.command(ex,{token:p.token})).status,403);ok(await f.command({type:'stack.broker.set',...cfg}));
 const out=ok(await f.command(ex,{token:p.token}));assert.equal(out.payloadDigest,sha(out.payload));assert.ok(!out.payload.includes(content));assert.deepEqual(JSON.parse(out.payload),{schema:'anl.event.v1',eventId:ev.id,artifactSha256:source.digest});
 assert.equal((await f.command(ex,{token:p.token})).status,409);assert.equal((await f.command({type:'stack.event.ack',id:ev.id,epoch:lease.epoch},{token:p.token})).status,409);
 assert.equal((await f.command({type:'stack.event.published',id:ev.id,epoch:lease.epoch+1,payloadDigest:out.payloadDigest,messageId:'invalid-stale'},{token:p.token})).status,409);
 // No fabricated broker success: real SDK send/consume is separately covered by tests/rocketmq-live.mjs.
});

test('SDK exposes the RC8 stack commands (catalog, skill lookup, route intent)',async t=>{
 const {AgentNetworkClient}=await import('../sdk/client.mjs');
 const f=await nativeFixture();t.after(f.close);
 const sdk=new AgentNetworkClient({origin:f.url,token:f.init.token,tenant:f.init.tenant,keyPin:f.init.keyPin,retained:{count:1,head:f.init.head}});
 const s1=await sdk.status();
 const cat=await sdk.stackCatalog({expectedRevision:s1.revision,id:'sdk-stack-catalog'});
 assert.equal(cat.repositories.length,9);
 const s2=await sdk.status();
 const skill=await sdk.stackSkillLookup('360-feedback-system',{expectedRevision:s2.revision,id:'sdk-stack-skill'});
 assert.equal(skill.executionAllowed,false);assert.equal(skill.status,'metadata-only');
 const s3=await sdk.status();
 const route=await sdk.stackRouteCheck({host:'example.com',port:443},{expectedRevision:s3.revision,id:'sdk-stack-route'});
 assert.equal(route.status,'checked');assert.equal(route.allowedIntent,false);assert.equal(route.networkEffects,0);
 await assert.rejects(sdk.stackSkillLookup('bad id!',{expectedRevision:s3.revision,id:'sdk-stack-bad'}),/Explicit skill id required/);
 await assert.rejects(sdk.stackRouteCheck({host:'example.com',port:0},{expectedRevision:s3.revision,id:'sdk-stack-bad2'}),/Explicit port required/);
});
