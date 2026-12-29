#!/usr/bin/env node
// Operator-only, read-only federation intake; no installation, discovery fan-out or provisioning.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';
import {readFile,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import './core.js';
const F=globalThis.ANL_FEDERATION;
const MAX=180000, DEADLINE=10000;
const runFile=promisify(execFile);
const text=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const assert=(b,m)=>{if(!b)throw Error(m)};

export function publicIPv4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||
 (a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===88||b===52||b===175))||
 (a===198&&(b===18||b===19||b===51&&c===100))||(a===203&&b===0&&c===113));
}
export function checkedURL(input,{local=false}={}){
 let u;try{u=new URL(input)}catch{throw Error('Invalid explicit HTTPS URL')}
 assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search,'HTTPS URL without credentials, query or fragment required');
 assert(!u.hostname.endsWith('.')&&u.pathname.length<=2048,'Invalid endpoint');
 if(local)assert(u.hostname==='127.0.0.1','Local HTTPS mode only permits 127.0.0.1');
 else assert(u.port===''&&!isIP(u.hostname)&&u.hostname.includes('.')&&/^[a-z0-9.-]+$/.test(u.hostname)&&!u.hostname.endsWith('.local')&&!u.hostname.endsWith('.localhost'),'Public HTTPS DNS hostname on port 443 required');
 return u;
}
export async function httpsRead(input,{local=false,ca,deadline=DEADLINE,maxBytes=MAX}={}){
 const u=checkedURL(input,{local});
 assert(!ca||local,'Custom CA permitted only for explicit loopback TLS');
 assert(Number.isInteger(maxBytes)&&maxBytes>0&&maxBytes<=MAX,'Invalid body budget');
 assert(Number.isInteger(deadline)&&deadline>0&&deadline<=DEADLINE,'Invalid deadline');
 const started=Date.now();
 let records;
 if(local)records=[{address:'127.0.0.1',family:4}];
 else {
  let timer;
  try{records=await Promise.race([lookup(u.hostname,{all:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DNS deadline exceeded')),deadline)})])}
  finally{clearTimeout(timer)}
  // An IPv6-only provider is deliberately unsupported; reject mixed private A answers.
  const a=records.filter(r=>r.family===4);
  assert(a.length>0&&a.every(r=>publicIPv4(r.address)),'No approved public IPv4 destination');
  records=a;
 }
 const ip=records[0].address;
 return new Promise((resolve,reject)=>{
  let timer,settled=false;
  const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value)};
  const remaining=deadline-(Date.now()-started);if(remaining<=0)return finish(Error('HTTPS deadline exceeded'));
  const req=request(u,{method:'GET',agent:false,family:4,autoSelectFamily:false,lookup:(_h,o,cb)=>o?.all?cb(null,[{address:ip,family:4}]):cb(null,ip,4),
    rejectUnauthorized:true,...(ca?{ca}:{}),headers:{Accept:'application/json, application/jose, application/jwt','Accept-Encoding':'identity','User-Agent':'AgentNetwork-Federation/7'}},res=>{
   const fail=m=>{finish(Error(m));res.destroy();req.destroy()};
   if(res.statusCode!==200)return fail('Provider HTTP '+res.statusCode+'; redirects not followed');
   if(res.headers['content-encoding']&&res.headers['content-encoding']!=='identity')return fail('Encoded response rejected');
   const length=res.headers['content-length'];if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>maxBytes))return fail('Response size limit');
   const media=String(res.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   if(!['application/json','application/ld+json','application/jose','application/jwt'].includes(media))return fail('Provider media type rejected');
   let n=0,chunks=[];
   res.on('data',b=>{n+=b.length;if(n>maxBytes)return fail('Response size limit');chunks.push(b)});
   res.on('aborted',()=>finish(Error('Incomplete HTTPS response')));
   res.on('error',()=>finish(Error('HTTPS response failed')));
   res.on('end',()=>{try{assert(res.complete,'Incomplete HTTPS response');const body=Buffer.concat(chunks);finish(null,{raw:text(body),media,rawBytes:body})}catch(e){finish(e)}});
  });
  timer=setTimeout(()=>{finish(Error('HTTPS deadline exceeded'));req.destroy()},remaining);
  req.on('error',()=>finish(Error('HTTPS connection or TLS validation failed')));
  req.end();
 });
}
export async function executeReadOnly(kind,target,{deadline=DEADLINE}={}){
 let program,args;
 if(kind==='arcbox'){
  assert(typeof target==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(target),'Explicit existing sandbox ID required');
  program='abctl';args=['sandbox','inspect',target];
 }else if(kind==='netbird'){
  assert(!target,'NetBird accepts no target or command arguments');
  program='netbird';args=['status','--output','json'];
 }else throw Error('Unsupported local provider');
 assert(Number.isInteger(deadline)&&deadline>0&&deadline<=DEADLINE,'Invalid deadline');
 // No shell, no arbitrary executable names, and no inherited API secrets.
 const env={};for(const k of ['PATH','HOME','USER','LOGNAME','TMPDIR','TMP','TEMP','SystemRoot','LOCALAPPDATA','APPDATA','XDG_RUNTIME_DIR','XDG_CONFIG_HOME'])if(process.env[k])env[k]=process.env[k];
 try{
  const {stdout}=await runFile(program,args,{encoding:'buffer',shell:false,timeout:deadline,killSignal:'SIGKILL',maxBuffer:MAX,env,windowsHide:true});
  assert(stdout.length<=MAX,'Provider output size limit');return text(stdout);
 }catch(e){throw Error(e.code==='ENOENT'?program+' is not installed on this authorized edge host':program+' failed, timed out, or exceeded output budget; no observation recorded')}
}
async function file(path,limit){
 const s=await stat(path);assert(s.isFile()&&s.size<=limit,'Expected regular bounded file');
 const b=await readFile(path);assert(b.length<=limit,'File size limit');return b;
}
const schemas=async()=>Object.fromEntries(await Promise.all(Object.entries({
 lad:'lad/spec/schemas/discovery-response.json',agentizable:'agentizable/schemas/discovery-manifest.v2.json'
}).map(async ([k,p])=>[k,JSON.parse(await readFile(new URL('vendor/'+p,import.meta.url),'utf8'))])));
export async function collect(kind,target,opts={}){
 assert(['arcbox','netbird','anp','lad','lad-card'].includes(kind),'Unsupported provider');
 const cli=kind==='arcbox'||kind==='netbird';
 let raw,source;
 if(cli){assert(!opts.local&&!opts.ca&&!opts.pem&&!opts.pin,'TLS and signing options apply only to remote providers');raw=await executeReadOnly(kind,target);source={transport:'authorized-edge-command',command:kind==='arcbox'?'abctl sandbox inspect':'netbird status --output json'}}
 else{
  const u=checkedURL(target,{local:opts.local});
  if(kind==='lad')assert(u.pathname==='/.well-known/lad/agents','LAD discovery well-known path required');
  if(kind==='lad-card')assert(opts.pem&&opts.pin,'Independent public key and pin required for signed LAD cards');
  else assert(!opts.pem&&!opts.pin,'Signing options apply only to LAD cards');
  const got=await httpsRead(u.href,{local:opts.local,ca:opts.ca});
  assert(kind==='lad-card'?['application/jose','application/jwt'].includes(got.media):['application/json','application/ld+json'].includes(got.media),'Unexpected provider media type');
  raw=got.raw;source={transport:opts.local?'operator-local-https':'webpki-https-public-ipv4',endpointSha256:await F.hash(u.href),redirectsFollowed:0};
 }
 const report=await F.inspect(kind,raw,await schemas(),{pem:opts.pem||'',pin:opts.pin||''});
 return {...report,source,authority:'Direct read-only observation; not proof of isolation, VPN ownership, DID organization or authorization to invoke agents. No provider mutation performed.'};
}
async function gatewayRequest(origin,path,token,body){
 const r=await fetch(origin+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(DEADLINE),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':'fed-live-'+randomUUID()}: {})},...(body?{body:JSON.stringify(body)}:{})});
 assert(r.ok,'Native gateway returned HTTP '+r.status);
 // Native authority is local but bound its response too.
 const reader=r.body.getReader();let n=0,parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;assert(n<=MAX,'Native response limit');parts.push(value)}}
 finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(text(Buffer.concat(parts)));
}
export async function anchor(report,origin,token){
 assert(/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)&&Number(origin.split(':').at(-1))<=65535,'Explicit loopback native gateway required');
 assert(/^anl7_[A-Za-z0-9_-]{43}$/.test(token||''),'ANL_TOKEN required');
 const status=await gatewayRequest(origin,'/api/v1/status',token);
 assert(status.authority==='rust'&&['operator','admin'].includes(status.role),'Native Rust operator/admin required');
 assert(Date.now()-Date.parse(report.observedAt)>=0&&Date.now()-Date.parse(report.observedAt)<=60000,'Observation expired or invalid');
 const command=F.command(report),hash=await F.hash(command.files[0].content);
 const r=await gatewayRequest(origin,'/api/v1/commands',token,{expectedRevision:status.revision,command});
 assert(r.receipt&&r.source?.files?.[0]?.sha256===hash,'Native receipt commitment mismatch');
 return {observationSha256:hash,task:r.id,revision:r.revision,head:r.head,receipt:r.receipt};
}
const HELP='Usage: node federation/live.mjs arcbox SANDBOX_ID | netbird | anp HTTPS_URL | lad HTTPS_URL | lad-card HTTPS_URL [--pem FILE --pin SHA256] [--commit http://127.0.0.1:PORT]\nFor authorized loopback TLS only: --local-https yes --ca PEM_FILE. No provisioning or automated agent invocation.';
async function main(){
 const [kind,...rest]=process.argv.slice(2);if(!kind||kind==='--help'){console.log(HELP);return}
 const target=kind==='netbird'?'':rest.shift();const args={};
 for(let i=0;i<rest.length;i+=2){const key=rest[i];assert(['--pem','--pin','--commit','--local-https','--ca'].includes(key)&&!Object.hasOwn(args,key)&&rest[i+1],'Invalid options');args[key]=rest[i+1]}
 assert(!args['--local-https']||args['--local-https']==='yes','Explicit local TLS acknowledgement required');
 const local=args['--local-https']==='yes';
 assert(!args['--ca']||local,'Custom CA requires local TLS mode');
 const report=await collect(kind,target,{local,ca:args['--ca']?await file(args['--ca'],65536):undefined,pem:args['--pem']?text(await file(args['--pem'],1024)):'',pin:args['--pin']||''});
 const commitment=args['--commit']?await anchor(report,args['--commit'],process.env.ANL_TOKEN):null;
 console.log(JSON.stringify({observation:report,commitment},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
