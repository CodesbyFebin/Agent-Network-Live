// Explicit bounded HTTPS GET. Operator observation, not a generic proxy or remote execution.
import {checkedURL,httpsRead} from '../federation/live.mjs';
import {gateway,digest,assert,readTrust} from './client.mjs';
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export async function readApproved({origin,token,url,ca,trust}){
 const local=!!ca,u=checkedURL(url,{local});const endpointDigest=digest(u.href),caDigest=local?digest(ca):null;
 const api=await gateway(origin,token,trust);
 const auth=await api.command({type:'stack.transport.authorize',host:u.hostname,port:Number(u.port||443),endpointDigest,caDigest});
 assert(auth.grant?.endpointDigest===endpointDigest&&auth.grant.expires>Date.now(),'Invalid or expired grant');
 const result=await httpsRead(u.href,{local,ca});const b=result.rawBytes;
 const receipt=await api.command({type:'stack.transport.record',id:auth.grant.id,endpointDigest,responseDigest:digest(b),bytes:b.length,media:result.media});
 return {endpointDigest,responseDigest:digest(b),bytes:b.length,media:result.media,authorizationHead:auth.head,receiptHead:receipt.head,trust:receipt.observation.trust};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 (async()=>{const [origin,url,flag,path,...rest]=process.argv.slice(2);assert(origin&&url&&!rest.length&&(!flag||(flag==='--local-ca'&&path)),'Usage: node integrations/linker-read.mjs LOOPBACK_GATEWAY HTTPS_URL [--local-ca PEM]');
 let ca;if(path){const st=await stat(path);assert(st.isFile()&&st.size<=65536,'Invalid CA file');ca=await readFile(path)}
 console.log(JSON.stringify(await readApproved({origin,url,token:process.env.ANL_TOKEN,ca,trust:await readTrust(process.env.ANL_GATEWAY_TRUST_FILE)}),null,2))})().catch(e=>{console.error(e.message);process.exitCode=1});
}
