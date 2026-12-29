// Real Apache RocketMQ gRPC SDK bridge. No broker connection unless a live native lease
// and administrator-pinned endpoint/topic/client digest are present.
import {gateway,digest,assert,readTrust} from './client.mjs';
import {probeBrokerTls} from './rocketmq-trust.mjs';
import {readFile,stat,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function javaBridge({jar,endpoint,topic,eventId,payload,payloadDigest,mode='send',env=process.env}){
 assert(/^[a-zA-Z0-9.-]+:[0-9]{1,5}$/.test(endpoint)&&Number(endpoint.split(':').at(-1))>0&&Number(endpoint.split(':').at(-1))<=65535,'Explicit broker endpoint required');
 assert(/^[A-Za-z0-9_-]{1,64}$/.test(topic)&&/^[a-f0-9]{32}$/.test(eventId)&&digest(payload)===payloadDigest&&Buffer.byteLength(payload)<=1024,'Invalid message envelope');
 const local=env.ANL_MQ_LOCAL_PLAINTEXT==='yes';assert(!local||/^127\.0\.0\.1:\d+$/.test(endpoint),'Plaintext only on explicit loopback');
 const childEnv={};for(const k of ['PATH','HOME','USER','JAVA_HOME','SystemRoot','TMPDIR','TEMP','TMP','ANL_MQ_ACCESS_KEY','ANL_MQ_SECRET_KEY','ANL_MQ_VERIFY_GROUP'])if(env[k])childEnv[k]=env[k];
 Object.assign(childEnv,{ANL_MQ_ENDPOINT:endpoint,ANL_MQ_TOPIC:topic,...(local?{ANL_MQ_LOCAL_PLAINTEXT:'yes'}:{})});
 return new Promise((res,rej)=>{
  let output='',err='',finished=false;const child=spawn('java',['-jar',resolve(jar),mode,eventId,payloadDigest],{env:childEnv,stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true});
  const finish=(e,v)=>{if(finished)return;finished=true;clearTimeout(timer);e?rej(e):res(v)};
  const timer=setTimeout(()=>{child.kill('SIGKILL');finish(Error('RocketMQ SDK deadline'))},mode==='verify'?40000:25000);
  child.stdout.on('data',b=>{output+=b;if(output.length>65536){child.kill();finish(Error('SDK output budget'))}});
  child.stderr.on('data',b=>{err+=b;if(err.length>65536){child.kill();finish(Error('SDK log budget'))}});
  child.on('error',()=>finish(Error('Java SDK process unavailable')));
  child.stdin.on('error',()=>{});child.stdin.end(payload);
  child.on('close',code=>{
   if(code!==0){if(/(?:PERMISSION_DENIED|UNAUTHENTICATED|\bUnauthorizedException\b|\bForbiddenException\b)/.test(err+'\n'+output))return finish(Error('RocketMQ SDK authorization refused'));if(local&&env.ANL_MQ_CI_DIAGNOSTICS==='yes'&&!env.ANL_MQ_ACCESS_KEY&&!env.ANL_MQ_SECRET_KEY)console.error('Isolated broker SDK diagnostics: '+err.slice(-1800));const classes=[...new Set((err+'\n'+output).match(/\b[A-Za-z_$][A-Za-z0-9_$]{0,80}Exception\b/g)||[])].slice(0,12);return finish(Error('RocketMQ SDK refused; lease not acknowledged'+(classes.length?' ('+classes.join(', ')+')':'')))}
   const pattern=mode==='verify'?/^ANL_RECEIVED_SHA256=([0-9a-f]{64})$/m:/^ANL_MESSAGE_ID=([A-Za-z0-9_.:-]{1,128})$/m;
   const match=output.match(pattern);if(!match)return finish(Error('SDK success marker absent'));finish(null,match[1])
  });
 });
}
export async function publish({origin,token,jar,endpoint,topic,eventId,epoch,trust,env=process.env}){
 const st=await stat(jar);assert(st.isFile()&&st.size<=128*1024*1024,'Bounded SDK JAR required');
 const j=await readFile(jar),clientDigest=digest(j);assert(clientDigest===env.ANL_MQ_JAR_SHA256,'Explicit independently pinned SDK JAR digest required');
 const local=env.ANL_MQ_LOCAL_PLAINTEXT==='yes';let tlsPreflight=null;
 if(!local)assert(env.ANL_MQ_ACCESS_KEY&&env.ANL_MQ_SECRET_KEY,'Authenticated broker credentials required');
 const api=await gateway(origin,token,trust);
 const ex=await api.command({type:'stack.event.export',id:eventId,epoch,endpointDigest:digest(endpoint),topic,clientDigest});
 assert(ex.eventId===eventId&&ex.payloadDigest===digest(ex.payload)&&ex.leaseUntil-Date.now()>(local?27000:33000),'Insufficient live lease or invalid export');
 if(!local){tlsPreflight=await probeBrokerTls(endpoint,env);assert(ex.leaseUntil-Date.now()>27000,'Insufficient remaining lease after TLS preflight')}
 const dir=await mkdtemp(join(tmpdir(),'anl-broker-'));let messageId;try{const pinned=join(dir,'pinned.jar');await writeFile(pinned,j,{mode:0o600,flag:'wx'});messageId=await javaBridge({jar:pinned,endpoint,topic,eventId,payload:ex.payload,payloadDigest:ex.payloadDigest,env})}finally{await rm(dir,{recursive:true,force:true})}
 const recorded=await api.command({type:'stack.event.published',id:eventId,epoch,payloadDigest:ex.payloadDigest,messageId});
 return {eventId,messageId,payloadDigest:ex.payloadDigest,payload:ex.payload,head:recorded.head,trust:recorded.trust,...(tlsPreflight?{tlsPreflight}:{})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 (async()=>{const [origin,eventId,epoch,...rest]=process.argv.slice(2);assert(origin&&eventId&&epoch&&!rest.length,'Usage: node integrations/rocketmq-publish.mjs LOOPBACK_GATEWAY EVENT_ID EPOCH');
 const {ANL_MQ_JAR:jar,ANL_MQ_ENDPOINT:endpoint,ANL_MQ_TOPIC:topic,ANL_TOKEN:token}=process.env;assert(jar&&endpoint&&topic,'Explicit SDK JAR, endpoint and topic required');
 console.log(JSON.stringify(await publish({origin,token,jar,endpoint,topic,eventId,epoch:Number(epoch),trust:await readTrust(process.env.ANL_GATEWAY_TRUST_FILE)}),null,2))})().catch(e=>{console.error(e.message);process.exitCode=1});
}
