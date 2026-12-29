// Actual isolated Docker PostgreSQL 16 physical streaming standby, fence/promote,
// and native signed-checkpoint restart. This qualifies the evidence replica, NOT primary app HA.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
const bin=resolve(process.env.ANL_RUST_BIN||'rust/target/release/anl-gateway');
const img='postgres:16';
const run=(file,args,env={},input)=>{const p=spawnSync(file,args,{env:{...process.env,...env},input,encoding:'utf8',timeout:60000,maxBuffer:12*1024*1024});assert.equal(p.status,0,(p.stderr||String(p.error)).slice(0,1500));return p.stdout.trim()};
const docker=(...args)=>run('docker',args);
const wait=async(fn)=>{for(let i=0;i<50;i++){try{if(await fn())return}catch{}await new Promise(r=>setTimeout(r,500))}throw Error('PostgreSQL readiness/replication deadline')};
test('Actual PostgreSQL 16 streaming checkpoint standby survives fenced primary failure and promotion',async t=>{
 const suffix=randomBytes(4).toString('hex'),net='anl-ha-'+suffix,primary=net+'-p',standby=net+'-s',dir=mkdtempSync(join(tmpdir(),'anl-ha-'));
 t.after(()=>{for(const id of [standby,primary])spawnSync('docker',['rm','-f',id],{stdio:'ignore',timeout:15000});spawnSync('docker',['network','rm',net],{stdio:'ignore',timeout:15000});rmSync(dir,{recursive:true,force:true})});
 const user='anl_ha',pass='ephemeral-'+randomBytes(16).toString('hex'),database='anl_ha';
 docker('network','create',net);
 docker('run','-d','--name',primary,'--network',net,'-p','127.0.0.1::5432','-e','POSTGRES_USER='+user,'-e','POSTGRES_PASSWORD='+pass,'-e','POSTGRES_DB='+database,img,'-c','wal_level=replica','-c','max_wal_senders=5');
 const port=id=>Number(docker('port',id,'5432/tcp').split(':').at(-1));
 const pgEnv=id=>({PGHOST:'127.0.0.1',PGPORT:String(port(id)),PGDATABASE:database,PGUSER:user,PGPASSWORD:pass,PGCONNECT_TIMEOUT:'2'});
 const pg=(id,sql)=>run('psql',['-X','-At','-v','ON_ERROR_STOP=1','-c',sql],pgEnv(id));
 await wait(()=>pg(primary,'SELECT 1')==='1');
 docker('exec','-u','postgres',primary,'sh','-c','printf "\\nhost replication anl_ha all scram-sha-256\\n" >> "$PGDATA/pg_hba.conf"; pg_ctl reload -D "$PGDATA"');
 const db=join(dir,'db'),file=join(dir,'bundle.json');
 const native=(args,env={},input)=>JSON.parse(run(bin,args,env,input));
 const init=native(['init',db]),token={ANL_TOKEN:init.token};
 const checkpoint=()=>native(['bundle',db],token);
 const push=(id,b)=>{writeFileSync(file,JSON.stringify(b),{mode:0o600});return native(['pg-checkpoint','push',file,init.keyPin,init.tenant,b.checkpoint.head],pgEnv(id))};
 const pull=(id,b)=>native(['pg-checkpoint','pull',init.keyPin,init.tenant,b.checkpoint.head],pgEnv(id));
 native(['pg-checkpoint','migrate'],pgEnv(primary));const first=checkpoint();push(primary,first);
 // A distinct server and physical streaming replica. No production data or network is used.
 docker('run','-d','--name',standby,'--network',net,'-p','127.0.0.1::5432','-e','PGPASSWORD='+pass,img,'bash','-ceu',
 'mkdir -p "$PGDATA"; chown postgres:postgres "$PGDATA"; chmod 700 "$PGDATA"; gosu postgres pg_basebackup -h "$1" -U anl_ha -D "$PGDATA" -Fp -Xs -R -P; exec gosu postgres postgres -D "$PGDATA" -c listen_addresses=\'*\'','standby',primary);
 await wait(()=>pg(standby,'SELECT pg_is_in_recovery()')==='t');assert.deepEqual(pull(standby,first),first);
 native(['command',db],token,JSON.stringify({id:'before-failover',expectedRevision:0,command:{type:'tool.stage',tool:'sha256',version:2}}));
 const second=checkpoint();push(primary,second);await wait(()=>pull(standby,second).checkpoint.head===second.checkpoint.head);
 // Fence the old primary BEFORE promotion, avoiding split brain.
 docker('stop',primary);docker('exec','-u','postgres',standby,'pg_ctl','promote','-D','/var/lib/postgresql/data','-w');
 await wait(()=>pg(standby,'SELECT pg_is_in_recovery()')==='f');assert.deepEqual(pull(standby,second),second);
 native(['command',db],token,JSON.stringify({id:'after-failover',expectedRevision:1,command:{type:'tool.stage',tool:'sha256',version:3}}));
 const third=checkpoint();push(standby,third);assert.deepEqual(pull(standby,third),third);
 console.log('Actual PostgreSQL standby replicated signed checkpoint, fenced primary, promoted, and appended new signed checkpoint');
});
