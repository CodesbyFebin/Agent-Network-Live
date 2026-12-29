// Native build/identity smoke only; non-Linux worker execution remains fail closed.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const bin=resolve(process.argv[2]),dir=mkdtempSync(join(tmpdir(),'anl-platform-')),db=join(dir,'db');
const run=(args,token)=>{const p=spawnSync(bin,args,{encoding:'utf8',env:{...process.env,...(token?{ANL_TOKEN:token}:{})},timeout:15000});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)};
try{const i=run(['init',db]);const b=run(['bundle',db],i.token);const path=join(dir,'bundle.json');writeFileSync(path,JSON.stringify(b));assert.equal(run(['verify',path,i.keyPin,i.tenant,b.checkpoint.head]).valid,true);console.log('Native '+process.platform+' '+process.arch+' initialization, signed checkpoint and offline verification passed')}finally{rmSync(dir,{recursive:true,force:true})}
