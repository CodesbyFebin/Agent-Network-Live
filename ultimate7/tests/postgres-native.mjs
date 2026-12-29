// Real PostgreSQL service qualification only; no fake provider or substitute database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const bin=resolve(process.env.ANL_RUST_BIN||'rust/target/debug/anl-gateway');
function invoke(args,token,input,good=true){
 const p=spawnSync(bin,args,{encoding:'utf8',input,env:{...process.env,...(token?{ANL_TOKEN:token}:{})},timeout:35000,maxBuffer:10*1024*1024});
 if(!good){assert.notEqual(p.status,0,JSON.stringify(args));return}
 assert.equal(p.status,0,p.stderr||String(p.error));return JSON.parse(p.stdout);
}
test('PostgreSQL 16 actual signed checkpoint replication: idempotent, append, fork and stale refusal, immutable rows',t=>{
 assert.ok(process.env.PGHOST&&process.env.PGDATABASE&&process.env.PGUSER,'Real configured PostgreSQL required');
 const dir=mkdtempSync(join(tmpdir(),'anl-pg-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const db=join(dir,'db'),fork=join(dir,'fork'),file=join(dir,'bundle.json');
 const init=invoke(['init',db]);
 const original=invoke(['bundle',db],init.token);
 // A genuinely signed divergent history made from the checkpoint, after all CLI processes closed.
 copyFileSync(db,fork);copyFileSync(db+'.ed25519.pem',fork+'.ed25519.pem');
 const exportBundle=(b)=>{writeFileSync(file,JSON.stringify(b),{mode:0o600});return b.checkpoint.head};
 const push=(bundle,good=true)=>invoke(['pg-checkpoint','push',file,init.keyPin,init.tenant,exportBundle(bundle)],null,null,good);
 const pull=(head,good=true)=>invoke(['pg-checkpoint','pull',init.keyPin,init.tenant,head],null,null,good);
 invoke(['pg-checkpoint','migrate']);invoke(['pg-checkpoint','migrate']);
 assert.equal(push(original).status,'replicated');assert.equal(push(original).status,'replicated');
 assert.deepEqual(pull(original.checkpoint.head),original);
 const command=(path,version)=>invoke(['command',path],init.token,JSON.stringify({id:'stage-'+version,expectedRevision:0,command:{type:'tool.stage',tool:'sha256',version}}));
 command(db,2);command(fork,3);
 const next=invoke(['bundle',db],init.token),diverged=invoke(['bundle',fork],init.token);
 assert.notEqual(next.checkpoint.head,diverged.checkpoint.head);
 assert.equal(push(next).status,'replicated');assert.deepEqual(pull(next.checkpoint.head),next);
 push(original,false);push(diverged,false);pull(original.checkpoint.head,false);
 assert.deepEqual(pull(next.checkpoint.head),next);
 const sql=spawnSync('psql',['-X','--no-password','-v','ON_ERROR_STOP=1','-c','DELETE FROM anl_replica.checkpoints'],{encoding:'utf8',timeout:10000});
 assert.notEqual(sql.status,0);assert.match(sql.stderr,/immutable checkpoint/);
});
