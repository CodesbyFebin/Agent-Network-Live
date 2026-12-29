// Real PostgreSQL primary + streaming standby, encrypted authoritative state
// and real HTTP gateway. No mock store, no replayed success.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {verifyBundle} from '../server/core.mjs';
import {request as httpRequest} from 'node:http';
const bin=resolve(process.env.ANL_RUST_BIN||'rust/target/release/anl-gateway');
const image='postgres:16',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const run=(file,args,env={},input)=>{const p=spawnSync(file,args,{env:{...process.env,...env},input,encoding:'utf8',timeout:60000,maxBuffer:20*1024*1024});assert.equal(p.status,0,(p.stderr||String(p.error)).slice(0,300));return p.stdout.trim()};
const docker=(...args)=>run('docker',args);
const wait=async(fn)=>{for(let i=0;i<75;i++){try{if(await fn())return}catch{}await sleep(400)}throw Error('PostgreSQL readiness deadline')};
test('PostgreSQL authoritative encrypted CAS, concurrent gateway fencing, synchronous standby promotion and recovery', {timeout:180000},async t=>{
 const net='anl-authority-'+randomBytes(4).toString('hex'),primary=net+'-p',standby=net+'-s',dir=mkdtempSync(join(tmpdir(),'anl-authority-'));
 const children=[];t.after(()=>{for(const p of children)p.kill();for(const n of [standby,primary])spawnSync('docker',['rm','-f',n],{stdio:'ignore',timeout:15000});spawnSync('docker',['network','rm',net],{stdio:'ignore',timeout:15000});rmSync(dir,{recursive:true,force:true})});
 const user='anl_ha',pass='ephemeral-'+randomBytes(16).toString('hex'),database='anl_ha';
 docker('network','create',net);
 docker('run','-d','--name',primary,'--network',net,'-p','127.0.0.1::5432','-e','POSTGRES_USER='+user,'-e','POSTGRES_PASSWORD='+pass,'-e','POSTGRES_DB='+database,image,'-c','wal_level=replica','-c','max_wal_senders=5');
 const env=id=>({PGHOST:'127.0.0.1',PGPORT:docker('port',id,'5432/tcp').split(':').at(-1),PGDATABASE:database,PGUSER:user,PGPASSWORD:pass,PGSSLMODE:'disable',ANL_PG_LOCAL_TEST:'yes'});
 const pg=(id,sql)=>run('psql',['-X','-At','-v','ON_ERROR_STOP=1','-c',sql],env(id));
 await wait(()=>pg(primary,'SELECT 1')==='1');
 docker('exec','-u','postgres',primary,'sh','-c','printf "\\nhost replication anl_ha all scram-sha-256\\n" >> "$PGDATA/pg_hba.conf"; pg_ctl reload -D "$PGDATA"');
 const db=join(dir,'legacy.sqlite'),key=db+'.ed25519.pem',init=JSON.parse(run(bin,['init',db]));
 const native=(args,host=primary)=>JSON.parse(run(bin,args,env(host)));
 native(['pg-authority','migrate']);
 assert.equal(native(['pg-authority','import','workspace',db,key,init.keyPin]).generation,1);
 // Original SQLite authority removed after import. Private signing key retained separately.
 for(const p of [db,db+'-wal',db+'-shm'])rmSync(p,{force:true});
 assert.equal(existsSync(db),false);
 const newsrv=async(host,min)=>{
  const child=spawn(bin,['serve-pg','workspace',key,init.keyPin,String(min),'0',resolve('standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html')],{env:{...process.env,...env(host)},stdio:['ignore','ignore','pipe']});children.push(child);
  const origin=await new Promise((res,rej)=>{let s='';const timer=setTimeout(()=>{child.kill();rej(Error('Native PG server timeout'))},45000);child.stderr.on('data',b=>{s+=b;const m=s.match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);res('http://127.0.0.1:'+m[1])}});child.once('exit',()=>{clearTimeout(timer);rej(Error('Native PG server exited'))})});
  const request=async(path,body,token=init.token,id='test')=>{const r=await fetch(origin+path,{signal:AbortSignal.timeout(40000),method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':id}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()}};
  return {child,origin,req:request,cmd:(rev,id,command,token)=>request('/api/v1/commands',{expectedRevision:rev,command},token,id)}
 };
 const a=await newsrv(primary,1),b=await newsrv(primary,1),ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body};
 assert.equal(ok(await a.req('/api/v1/features')).postgresAuthority,true);
 const secret='encrypted-recovery-'+randomBytes(24).toString('hex');
 const stored=ok(await a.cmd(0,'cas-put',{type:'source.put',content:secret}));
 assert.equal(stored.digest,createHash('sha256').update(secret).digest('hex'));
 assert.equal(ok(await b.req('/api/v1/source?digest='+stored.digest)).content,secret);
 let rs=await Promise.all([a.cmd(1,'race-a',{type:'tool.stage',tool:'sha256',version:2}),b.cmd(1,'race-b',{type:'tool.stage',tool:'sha256',version:3})]);
 assert.deepEqual(rs.map(x=>x.status).sort(),[200,409]);const winner=rs[0].status===200?0:1;
 const winnerRev=ok(await a.req('/api/v1/status')).revision;assert.equal(winnerRev,2);
 const replay=ok(await a.cmd(1,winner===0?'race-a':'race-b',{type:'tool.stage',tool:'sha256',version:winner===0?2:3}));assert.equal(replay.replayed,true);
 // Queue input, token lifecycle and source CAS all reside in the same authoritative encrypted image.
 const status=ok(await a.req('/api/v1/status'));const session=ok(await a.cmd(status.revision,'session',{type:'session.create',ttlMs:600000}));
 const s2=ok(await b.req('/api/v1/status'));const job=ok(await b.cmd(s2.revision,'queued',{type:'job.submit',tool:'arithmetic',pin:s2.tools.arithmetic.approved,input:'13*7'}));
 assert.equal(job.status,'queued');
 const before=ok(await a.req('/api/v1/bundle'));assert.equal(verifyBundle(before,init.keyPin,init.tenant,before.checkpoint.head).valid,true);
 // No plaintext source nor SQLite magic in the PostgreSQL encrypted bytea.
 assert.equal(pg(primary,"SELECT position(convert_to('SQLite format 3','UTF8') in envelope) FROM anl_authority.snapshots WHERE namespace='workspace'"),'0');
 assert.equal(pg(primary,"SELECT position(convert_to('"+secret+"','UTF8') in envelope) FROM anl_authority.snapshots WHERE namespace='workspace'"),'0');
 docker('run','-d','--name',standby,'--network',net,'-p','127.0.0.1::5432','-e','PGPASSWORD='+pass,image,'bash','-ceu','mkdir -p "$PGDATA"; chown postgres:postgres "$PGDATA"; chmod 700 "$PGDATA"; gosu postgres pg_basebackup -h "$1" -U anl_ha -D "$PGDATA" -Fp -Xs -R -P; exec gosu postgres postgres -D "$PGDATA" -c listen_addresses=\'*\'','standby',primary);
 await wait(()=>pg(standby,'SELECT pg_is_in_recovery()')==='t');
 pg(primary,"ALTER SYSTEM SET synchronous_standby_names='*'");pg(primary,'SELECT pg_reload_conf()');
 await wait(()=>pg(primary,"SELECT count(*) FROM pg_stat_replication WHERE sync_state='sync'")==='1');
 const newStatus=ok(await a.req('/api/v1/status'));const postSync=ok(await a.cmd(newStatus.revision,'sync-write',{type:'source.put',content:'Synchronous before failure'}));
 const floor=ok(await a.req('/health')).generation;
 assert.equal(pg(standby,"SELECT generation FROM anl_authority.snapshots WHERE namespace='workspace'"),String(floor));
 docker('stop',primary);assert.equal((await a.req('/health')).status,503);
 docker('exec','-u','postgres',standby,'pg_ctl','promote','-D','/var/lib/postgresql/data','-w');
 await wait(()=>pg(standby,'SELECT pg_is_in_recovery()')==='f');
 // Explicitly disable synchronous standby requirement until a replacement is commissioned.
 pg(standby,"ALTER SYSTEM RESET synchronous_standby_names");pg(standby,'SELECT pg_reload_conf()');
 const c=await newsrv(standby,floor);
 assert.equal(ok(await c.req('/api/v1/source?digest='+stored.digest)).content,secret);
 assert.equal(ok(await c.req('/api/v1/source?digest='+postSync.digest)).content,'Synchronous before failure');
 const res=ok(await c.req('/api/v1/status',null,session.token));assert.equal(res.tenant,init.tenant);
 const current=ok(await c.req('/api/v1/status'));const leased=ok(await c.cmd(current.revision,'claim',{type:'job.claim',id:job.id,ttl:60000}));
 const done=ok(await c.cmd(leased.revision,'run',{type:'job.run',id:job.id,epoch:leased.epoch}));assert.equal(done.output,'91');
 const final=ok(await c.req('/api/v1/bundle'));assert.equal(verifyBundle(final,init.keyPin,init.tenant,final.checkpoint.head).valid,true);
 assert.equal(final.ledger[before.checkpoint.count-1].hash,before.checkpoint.head);
 const g=ok(await c.req('/health')).generation;
 // Stage the real hosted ingress over the promoted PG authority, with a pinned
 // retained prefix from before failure. Test locally, not on Hostinger.
 const {startEdge}=await import('../edge/hosted.mjs');
 const anchorPath=join(dir,'retained.json'),tokenPath=join(dir,'verify-token');
 const anchor=JSON.stringify({tenant:init.tenant,keyPin:init.keyPin,count:before.checkpoint.count,head:before.checkpoint.head});
 writeFileSync(anchorPath,anchor,{mode:0o600});writeFileSync(tokenPath,init.token,{mode:0o600});
 const edge=await startEdge({binary:bin,binarySha:createHash('sha256').update(readFileSync(bin)).digest('hex'),dataDir:dir,
  trustPath:anchorPath,trustSha:createHash('sha256').update(anchor).digest('hex'),tokenPath,origin:'https://anl-staging.test',
  postgres:{namespace:'workspace',keyFile:key,keyPin:init.keyPin,minGeneration:g,env:env(standby)}});
 try{
  // Node fetch may override Host; use the actual HTTP transport with explicit canonical Host.
  const call=(path,token)=>new Promise((res,rej)=>{const q=httpRequest({host:'127.0.0.1',port:edge.port,path,headers:{Host:'anl-staging.test',...(token?{Authorization:'Bearer '+token}:{})}},r=>{const parts=[];r.on('data',b=>parts.push(b));r.on('error',rej);r.on('end',()=>{try{res({status:r.statusCode,body:JSON.parse(Buffer.concat(parts))})}catch(e){rej(e)}})});q.on('error',rej);q.setTimeout(20000,()=>q.destroy(Error('Hosted staging request deadline')));q.end()});
  const health=await call('/healthz');assert.equal(health.status,200);assert.equal(health.body.startupTrustVerified,true);
  const unauth=await call('/api/v1/status');assert.equal(unauth.status,401);
  const data=await call('/api/v1/source?digest='+stored.digest,init.token);assert.equal(data.status,200);assert.equal(data.body.content,secret);
 }finally{await edge.close()}
 assert.equal(ok(await c.req('/api/v1/source?digest='+stored.digest)).content,secret);
 console.log('Actual hosted edge launched from promoted PostgreSQL authority, verified retained ledger, authenticated CAS, and staged shutdown without state loss');

 // A separately retained generation floor and cryptographic envelope detect stale/mutated rows.
 const stale=spawnSync(bin,['pg-authority','inspect','workspace',key,init.keyPin,String(g+1)],{env:{...process.env,...env(standby)},encoding:'utf8'});assert.notEqual(stale.status,0);
 pg(standby,"UPDATE anl_authority.snapshots SET envelope=set_byte(envelope,25,get_byte(envelope,25)#1) WHERE namespace='workspace'");
 assert.equal((await c.req('/health')).status,503);
 console.log('Actual PostgreSQL authoritative state: cross-gateway CAS, synchronous replicated generation, fenced failover, CAS/session/queue/idempotency recovery and tamper refusal');
});
