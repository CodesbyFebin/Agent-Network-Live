#!/usr/bin/env node
// Private native authority behind a single explicit HTTPS origin. Never initializes a workspace.
import {createServer,request} from 'node:http';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,stat,lstat,realpath,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolve,isAbsolute,relative,join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {once} from 'node:events';
const exec=promisify(execFile),MAX_REQ=512*1024,MAX_RES=8*1024*1024;
const EXPECTED_UI='89862be0b844db70dd1de98a3e66d7c0e1f61d5282952759d5e01728c2a61759';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const MAX_NATIVE=128*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex'),isHash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const requireTrue=(b,m)=>{if(!b)throw Error(m)};
const bearer=/^anl7_[A-Za-z0-9_-]{43}$/;
function below(a,b){const r=relative(a,b);return r===''||(!r.startsWith('..')&&!isAbsolute(r))}
async function checked(path,{privateFile=false,dir=false,max=MAX_RES}={}){
 requireTrue(typeof path==='string'&&isAbsolute(path)&&resolve(path)===path,'Absolute normalized path required');
 const st=await lstat(path);requireTrue(!st.isSymbolicLink()&&(dir?st.isDirectory():st.isFile()),'Expected regular file or directory');
 requireTrue(await realpath(path)===path,'Symlinked paths prohibited');
 if(privateFile)requireTrue((st.mode&0o077)===0,'Private path must prohibit group/world access');
 if(!dir)requireTrue(st.size<=max,'File size budget exceeded');
 return st;
}
async function fileDigest(path,max){const h=createHash('sha256');let n=0;for await(const b of createReadStream(path)){n+=b.length;requireTrue(n<=max,'Executable size budget exceeded');h.update(b)}return h.digest('hex')}
async function privateRead(path,max){await checked(path,{privateFile:true,max});const b=await readFile(path);requireTrue(b.length<=max,'File size budget exceeded');return b}
function parsedOrigin(s){
 let u;try{u=new URL(s)}catch{throw Error('Explicit HTTPS origin required')}
 requireTrue(u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&!u.search&&!u.hash,'Exact HTTPS origin required');
 return u;
}
const upstream=(port,path,{method='GET',headers={},body=null,limit=MAX_RES}={})=>new Promise((ok,fail)=>{
 let done=false,timer;const finish=(err,v)=>{if(done)return;done=true;clearTimeout(timer);err?fail(err):ok(v)};
 const req=request({host:'127.0.0.1',port,path,method,agent:false,headers:{...headers,Host:'127.0.0.1:'+port}},res=>{
  const chunks=[];let n=0;res.on('data',c=>{n+=c.length;if(n>limit){finish(Error('Native response budget exceeded'));res.destroy();req.destroy()}else chunks.push(c)});
  res.on('aborted',()=>finish(Error('Native response interrupted')));res.on('error',()=>finish(Error('Native response failed')));
  res.on('end',()=>{if(!res.complete)return finish(Error('Incomplete native response'));finish(null,{status:res.statusCode,type:res.headers['content-type'],body:Buffer.concat(chunks)})});
 });
 timer=setTimeout(()=>{finish(Error('Native deadline exceeded'));req.destroy()},10000);
 req.on('error',()=>finish(Error('Native authority unavailable')));req.end(body);
});
async function trustGate({binary,port,dataDir,trustPath,trustSha,tokenPath}){
 const raw=await privateRead(trustPath,4096);
 requireTrue(isHash(trustSha)&&sha(raw)===trustSha,'Independent trust anchor file digest mismatch');
 const a=JSON.parse(raw);
 requireTrue(Object.keys(a).sort().join(',')==='count,head,keyPin,tenant'&&isHash(a.keyPin)&&isHash(a.head)&&typeof a.tenant==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(a.tenant)&&Number.isSafeInteger(a.count)&&a.count>=1,'Invalid retained checkpoint anchor');
 const token=(await privateRead(tokenPath,128)).toString('utf8').trim();
 requireTrue(bearer.test(token),'Invalid verification bearer in private file');
 const b=await upstream(port,'/api/v1/bundle',{headers:{Authorization:'Bearer '+token}});
 requireTrue(b.status===200,'Native checkpoint export refused');
 const bundle=JSON.parse(b.body);
 requireTrue(bundle.checkpoint?.tenant===a.tenant&&bundle.checkpoint?.signer===a.keyPin&&bundle.checkpoint.count>=a.count&&bundle.ledger?.[a.count-1]?.hash===a.head,'Independent retained checkpoint does not match ledger prefix');
 const current=bundle.checkpoint.head;requireTrue(isHash(current),'Invalid native head');
 const tmp=await mkdtemp(join(dataDir,'.verify-'));
 try{
  const file=join(tmp,'bundle.json');await writeFile(file,b.body,{mode:0o600,flag:'wx'});
  const r=await exec(binary,['verify',file,a.keyPin,a.tenant,current],{timeout:15000,maxBuffer:65536,env:{PATH:process.env.PATH||'/usr/bin:/bin'}});
  const v=JSON.parse(r.stdout);requireTrue(v.valid===true&&v.head===current&&v.count===bundle.checkpoint.count,'Independent native checkpoint verification failed');
  return {count:v.count,head:v.head};
 }finally{await rm(tmp,{recursive:true,force:true})}
}
function readBody(req){
 return new Promise((ok,fail)=>{
  const len=req.headers['content-length'];if(len!==undefined&&(!/^\d+$/.test(len)||Number(len)>MAX_REQ)){req.resume();return fail(413)}
  let n=0,parts=[],finished=false;
  const reject=code=>{if(finished)return;finished=true;clearTimeout(t);fail(code)};
  const t=setTimeout(()=>{reject(408);req.resume()},5000);
  req.on('data',c=>{if(finished)return;n+=c.length;if(n>MAX_REQ){parts=[];reject(413);req.resume()}else parts.push(c)});
  req.on('end',()=>{if(!finished){finished=true;clearTimeout(t);ok(Buffer.concat(parts))}});
  req.on('aborted',()=>reject(400));req.on('error',()=>reject(400));
 });
}
function route(raw,method){
 if(typeof raw!=='string'||!raw.startsWith('/')||raw.startsWith('//')||raw.includes('%')||raw.includes('\\')||raw.includes('#'))return null;
 if((method==='GET'||method==='HEAD')&&['/','/index.html','/sw.js','/manifest.webmanifest'].includes(raw))return {path:raw==='/index.html'?'/':raw,kind:'ui'};
 if((method==='GET'||method==='HEAD')&&raw==='/healthz')return {path:'/health',kind:'health'};
 if(method==='GET'&&['/api/v1/status','/api/v1/bundle','/api/v1/features'].includes(raw))return {path:raw,kind:'api'};
 if(method==='GET'&&/^\/api\/v1\/source\?digest=[0-9a-f]{64}$/.test(raw))return {path:raw,kind:'api'};
 if(method==='GET'&&/^\/api\/v1\/sync\/pull(?:\?after=-?\d{1,6})?$/.test(raw))return {path:raw,kind:'api'};
 if(method==='POST'&&['/api/v1/commands','/api/v1/sync/push'].includes(raw))return {path:raw,kind:'api'};
 return null;
}
const safety={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function reply(req,res,status,body,type='application/json; charset=utf-8'){
 if(res.destroyed||res.writableEnded)return;
 const b=Buffer.isBuffer(body)?body:Buffer.from(JSON.stringify(body));
 res.writeHead(status,{...safety,...([408,413].includes(status)?{Connection:'close'}:{}),'Content-Type':type,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b);
}
export async function startEdge({binary,binarySha,dataDir,trustPath,trustSha,tokenPath,origin,listenHost='127.0.0.1',listenPort=0,postgres=null,htmlPath=join(ROOT,'standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html')}){
 const publicOrigin=parsedOrigin(origin);
 requireTrue(listenHost==='127.0.0.1'||listenHost==='0.0.0.0','Invalid listen host');
 requireTrue(Number.isInteger(listenPort)&&listenPort>=0&&listenPort<=65535,'Invalid HTTP port');
 const bs=await checked(binary,{max:MAX_NATIVE});requireTrue((bs.mode&0o022)===0&&(bs.mode&0o111)!==0&&isHash(binarySha)&&await fileDigest(binary,MAX_NATIVE)===binarySha,'Pinned executable validation failed');
 await checked(dataDir,{privateFile:true,dir:true});requireTrue(!below(ROOT,dataDir)&&!below(dataDir,ROOT),'Data directory must be separate from application files');
 requireTrue(below(dataDir,trustPath)&&below(dataDir,tokenPath)&&trustPath!==tokenPath,'Trust and token files must be inside private data directory');
 const db=join(dataDir,'workspace.sqlite');
 let childArgs=['serve',db,'0',htmlPath],childEnv={PATH:process.env.PATH||'/usr/bin:/bin',HOME:dataDir,TMPDIR:dataDir};
 if(postgres){
  const {namespace,keyFile,keyPin,minGeneration,env}=postgres;
  requireTrue(/^[a-z0-9_-]{1,48}$/.test(namespace)&&isHash(keyPin)&&Number.isSafeInteger(minGeneration)&&minGeneration>=1&&below(dataDir,keyFile),'Pinned PG namespace/key/generation required');
  await checked(keyFile,{privateFile:true,max:8192});
  requireTrue(env&&typeof env.PGHOST==='string'&&typeof env.PGDATABASE==='string'&&typeof env.PGUSER==='string','Explicit PostgreSQL connection required');
  // Do not accept shell or libpq overrides; production requires verify-full.
  const test=env.ANL_PG_LOCAL_TEST==='yes'&&env.PGHOST==='127.0.0.1';
  requireTrue(test?env.PGSSLMODE==='disable':env.PGSSLMODE==='verify-full','PostgreSQL TLS required');
  if(!test){requireTrue(below(dataDir,env.PGSSLROOTCERT)&&below(dataDir,env.PGPASSFILE),'Private pinned PG CA and passfile paths required');await checked(env.PGSSLROOTCERT,{max:65536});await checked(env.PGPASSFILE,{privateFile:true,max:65536})}
  for(const k of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGSSLROOTCERT','PGSSLMODE','PGPASSFILE','ANL_PG_LOCAL_TEST'])if(env[k])childEnv[k]=String(env[k]);
  if(test&&env.PGPASSWORD)childEnv.PGPASSWORD=env.PGPASSWORD;
  childArgs=['serve-pg',namespace,keyFile,keyPin,String(minGeneration),'0',htmlPath];
 }else{
  await checked(db,{privateFile:true,max:2*1024*1024*1024});await checked(db+'.ed25519.pem',{privateFile:true,max:8192});
  for(const suffix of ['-wal','-shm']){try{await checked(db+suffix,{privateFile:true,max:2*1024*1024*1024})}catch(e){if(e.code!=='ENOENT')throw e}}
 }
 await checked(htmlPath,{max:4*1024*1024});requireTrue(sha(await readFile(htmlPath))===EXPECTED_UI,'Original standalone HTML digest mismatch');
 // One supervisor per workspace; no automatic stale lock removal (operator must inspect).
 const lock=join(dataDir,'.anl-edge.lock');await writeFile(lock,String(process.pid),{mode:0o600,flag:'wx'});
 let child,server,nativePort,closed=false,alive=false,closing;
 const cleanup=async()=>{
  if(closing)return closing;
  closing=(async()=>{
   closed=true;alive=false;if(server){server.closeAllConnections();await new Promise(r=>server.close(()=>r()))}
   if(child?.pid&&child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),2000);await once(child,'exit').catch(()=>{});clearTimeout(timer)}
   await rm(lock,{force:true});
  })();return closing;
 };
 try{
  child=spawn(binary,childArgs,{stdio:['ignore','ignore','pipe'],env:childEnv});
  child.once('exit',()=>{alive=false});child.on('error',()=>{alive=false});
  nativePort=await new Promise((ok,fail)=>{
   let buf='';const t=setTimeout(()=>fail(Error('Native startup deadline exceeded')),postgres?45000:10000);
   const finish=(err,v)=>{clearTimeout(t);err?fail(err):ok(v)};
   child.once('error',()=>finish(Error('Native process spawn failed')));
   child.once('exit',()=>finish(Error('Native process exited before readiness')));
   child.stderr.on('data',b=>{if(nativePort)return;buf+=b.toString();if(buf.length>4096)return finish(Error('Native startup output exceeded'));const m=buf.match(/listening on http:\/\/127\.0\.0\.1:(\d+)/);if(m)finish(null,Number(m[1]))});
  });
  const health=await upstream(nativePort,'/health');requireTrue(health.status===200&&JSON.parse(health.body).authority==='rust','Native Rust readiness failed');
  const trust=await trustGate({binary,port:nativePort,dataDir,trustPath,trustSha,tokenPath});
  requireTrue(child.exitCode===null&&child.signalCode===null,'Native process stopped during trust check');alive=true;
  let active=0;
  server=createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:16384},async(req,res)=>{
   if(req.headers.host!==publicOrigin.host)return reply(req,res,421,{error:'Invalid host'});
   if(req.headers.origin&&req.headers.origin!==publicOrigin.origin||req.headers['sec-fetch-site']==='cross-site'&&req.method==='POST')return reply(req,res,403,{error:'Origin denied'});
   const target=route(req.url,req.method);if(!target)return reply(req,res,404,{error:'Not found'});
   if(req.method!=='POST'&&(req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0)){req.resume();return reply(req,res,400,{error:'Unexpected body'})}
   if(!alive||closed)return reply(req,res,503,{error:'Native authority unavailable'});
   if(active>=24)return reply(req,res,429,{error:'Edge concurrency limit'});
   if(target.kind==='api'&&!/^Bearer anl7s?_[A-Za-z0-9_-]{43}$/.test(req.headers.authorization||''))return reply(req,res,401,{error:'Authentication required'});
   active++;
   try{
    const headers={};
    if(target.kind==='api')headers.Authorization=req.headers.authorization;
    if(req.headers.origin)headers.Origin='http://127.0.0.1:'+nativePort;
    let body=null;
    if(req.method==='POST'){
     if(String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json')return reply(req,res,415,{error:'JSON required'});
     if(req.headers['content-encoding'])return reply(req,res,415,{error:'Content encoding denied'});
     if(target.path==='/api/v1/commands'){
      const id=req.headers['idempotency-key'];if(typeof id!=='string'||!/^[-A-Za-z0-9_.:]{1,120}$/.test(id))return reply(req,res,422,{error:'Valid idempotency key required'});headers['Idempotency-Key']=id;
     }
     try{body=await readBody(req)}catch(code){return reply(req,res,typeof code==='number'?code:400,{error:'Request body rejected'})}
     headers['Content-Type']='application/json';headers['Content-Length']=body.length;
    }
    const r=await upstream(nativePort,target.path,{method:req.method==='HEAD'?'GET':req.method,body,headers});
    if(target.kind==='health'){
     if(r.status!==200||JSON.parse(r.body).authority!=='rust')return reply(req,res,503,{status:'unavailable'});
     return reply(req,res,200,{status:'ready',authority:'rust',startupTrustVerified:true,scope:'authenticated-native-edge',standaloneSha256:EXPECTED_UI});
    }
    if(target.kind==='api'&&!String(r.type).startsWith('application/json'))return reply(req,res,502,{error:'Invalid native response'});
    return reply(req,res,r.status,r.body,r.type||'application/octet-stream');
   }catch{return reply(req,res,503,{error:'Native authority unavailable'})}finally{active--}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(listenPort,listenHost,ok)});
  return {server,port:server.address().port,trust,close:cleanup,child};
 }catch(e){await cleanup();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const env=process.env;
 startEdge({binary:env.ANL_RUST_BIN,binarySha:env.ANL_RUST_SHA256,dataDir:env.ANL_DATA_DIR,trustPath:env.ANL_TRUST_FILE,trustSha:env.ANL_TRUST_SHA256,tokenPath:env.ANL_VERIFY_TOKEN_FILE,origin:env.ANL_PUBLIC_ORIGIN,listenHost:env.ANL_EDGE_BIND||'127.0.0.1',listenPort:Number(env.PORT||3000),postgres:env.ANL_PG_NAMESPACE?{namespace:env.ANL_PG_NAMESPACE,keyFile:env.ANL_PG_KEY_FILE,keyPin:env.ANL_PG_KEY_PIN,minGeneration:Number(env.ANL_PG_MIN_GENERATION),env}:null}).then(edge=>{
  console.log('Authenticated native edge readiness verified.');
  for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>edge.close().then(()=>process.exit(0)));
 }).catch(e=>{console.error('Edge startup refused: '+e.message);process.exitCode=1});
}
