// Execute the supplied original TypeScript policy after import-extension-only adaptation.
// Fixture clock is frozen for reproducible historical compatibility, not used in production.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const ROOT=new URL('./legacy-ts/',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function generate(){
 const pins=JSON.parse(await readFile(new URL('source-pins.json',ROOT),'utf8'));
 const dir=await mkdtemp(join(tmpdir(),'anl-ts-oracle-'));
 const clock=Date.now,at='2026-12-29T00:00:00Z';Date.now=()=>Date.parse(at);
 try{
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  for(const [name,expected] of Object.entries(pins.files)){
   const raw=await readFile(new URL(name,ROOT));if(hash(raw)!==expected)throw Error('Original TS source pin mismatch: '+name);
   await writeFile(join(dir,name),raw.toString('utf8').replaceAll(/(from\s+['"]\.\/[^'"]+)\.js(['"])/g,'$1.ts$2'));
  }
  const {policy}=await import(pathToFileURL(join(dir,'policy.ts')).href);
  const {canonical}=await import(pathToFileURL(join(dir,'canonical.ts')).href);
  const {digest,hash:legacyHash}=await import(pathToFileURL(join(dir,'util.ts')).href);
  const atFuture='2099-01-01T00:00:00Z';
  function base(op='hash'){
   const artifact={name:'reference.'+op,version:'1.0.0',operation:op,schema:{input:'string',maxLength:10000}};
   const t={id:'t',status:'active',operation:op,artifact,approved:digest(artifact)};
   const s={settings:{trust:70},agents:[{id:'a',status:'active',trust:90,caps:[op]}],tools:[t],contracts:[{id:'k',agent:'a',tool:'t',scope:op,status:'active'}],caps:[{id:'c',agent:'a',tool:'t',contract:'k',scope:op,status:'active',expiry:atFuture,remaining:2,fingerprint:t.approved}],contexts:[{id:'x',status:'active',valid:true}],skills:[{id:'s',locked:true,validated:true,manifest:{name:'test'},digest:digest({name:'test'})}],revocations:[],approvals:[],keys:[{hash:legacyHash('fixture-only-key'),status:'active',expiry:atFuture,scopes:[op],usage:0,limit:2}]};
   const q={agent:'a',tool:'t',cap:'c',input:'abc',context:op==='read'?'x':'',skill:'',approval:'',requireKey:false,bearer:''};
   if(op==='note'){q.approval='ap';s.approvals.push({id:'ap',status:'approved',expiry:atFuture,binding:digest({agent:q.agent,tool:q.tool,cap:q.cap,input:q.input,context:q.context,skill:q.skill})})}
   return {s,q};
  }
  const cases=[];
  const add=(name,change=()=>{},op='hash')=>{const {s,q}=base(op);change(s,q);const p=policy(s,q);cases.push({name,state:s,query:q,expected:{ok:p.ok,checks:p.checks,operation:p.operation??null}})};
  add('allow hash');add('inactive agent',s=>s.agents[0].status='inactive');add('inactive tool',s=>s.tools[0].status='inactive');add('revoked cap',s=>s.caps[0].status='revoked');add('wrong contract binding',s=>s.contracts[0].agent='other');add('wrong scope',s=>s.agents[0].caps=[]);add('expired capability',s=>s.caps[0].expiry=at);add('exhausted quota',s=>s.caps[0].remaining=0);add('artifact drift',s=>s.tools[0].artifact.version='2');add('trust below threshold',s=>s.agents[0].trust=69);add('active revocation',s=>s.revocations.push({active:true,target:'c'}));add('read context allowed',()=>{},'read');add('read context missing',(_s,q)=>q.context='','read');add('invalid context',s=>s.contexts[0].valid=false,'read');add('locked skill allowed',(_s,q)=>q.skill='s');add('skill drift',(s,q)=>{q.skill='s';s.skills[0].manifest.name='drift'});add('input malformed',(_s,q)=>q.input=7);add('input over limit',(_s,q)=>q.input='x'.repeat(10001));add('valid scoped key',(_s,q)=>{q.requireKey=true;q.bearer='fixture-only-key'});add('key missing',(_s,q)=>q.requireKey=true);add('key quota',(s,q)=>{q.bearer='fixture-only-key';s.keys[0].usage=2});add('key wrong scope',(s,q)=>{q.bearer='fixture-only-key';s.keys[0].scopes=[]});add('note exact approval allowed',()=>{},'note');add('note changed input',(_s,q)=>q.input='changed','note');add('note consumed',s=>s.approvals[0].status='consumed','note');add('multiple denials',(s,q)=>{s.agents[0].status='inactive';s.agents[0].trust=0;s.caps[0].remaining=0;q.requireKey=true});add('missing records',(s,q)=>{q.agent='unknown';q.tool='unknown';q.cap='unknown'});
  const primitives=[null,true,false,'abc','é😀\n',0,1,-1,9007199254740991,{b:1,a:[true,null,'x']},{'😀':1,'\uE000':2,'a':3},{nested:{z:-4,a:[{b:2,a:1}]}}].map(value=>({value,canonical:canonical(value),digest:digest(value)}));
  return {schema:'anl-legacy-ts-oracle/v1',sourceArchiveSha256:pins.archiveSha256,clock:at,primitives,cases,knownDivergences:[{value:1.5,legacyCanonical:canonical(1.5),nativeV7:'rejected intentionally: non-safe integer'}]};
 }finally{Date.now=clock;await rm(dir,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const v=await generate();await writeFile(new URL('../tests/legacy-policy-vectors.json',import.meta.url),JSON.stringify(v));console.log(v.cases.length+' full-state policy cases, '+v.primitives.length+' canonical vectors');
}
