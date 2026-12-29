// Fixed-destination, one-session, bounded mutually authenticated TLS tunnel.
// No SOCKS, arbitrary destination, route injection, bearer forwarding, or shell.
import tls from 'node:tls';
import net from 'node:net';
import {createHash,X509Certificate} from 'node:crypto';
import {readFile,lstat} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {gateway,digest,assert,readTrust} from './client.mjs';
import {canonical} from '../server/core.mjs';
const MAX=1048576,TTL=30000;
const pin=cert=>digest(new X509Certificate(cert).raw);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const port=x=>Number.isInteger(x)&&x>=1024&&x<=65535;
function descriptor(c){
 assert(net.isIP(c.host)===4&&port(c.port)&&typeof c.serverName==='string'&&/^[a-zA-Z0-9.-]{1,253}$/.test(c.serverName)&&hex(c.serverPin)&&hex(c.clientPin)&&hex(c.caDigest),'Explicit fixed endpoint and TLS pins required');
 return {schema:'anl.tunnel.v1',host:c.host,port:c.port,serverName:c.serverName,serverPin:c.serverPin,clientPin:c.clientPin,caDigest:c.caDigest};
}
export const endpointDigest=c=>digest(canonical(descriptor(c)));
function materials(c,side){
 assert(Buffer.isBuffer(c.ca)&&Buffer.isBuffer(c.cert)&&Buffer.isBuffer(c.key)&&[c.ca,c.cert,c.key].every(b=>b.length>0&&b.length<=65536)&&digest(c.ca)===c.caDigest&&pin(c.cert)===c[side+'Pin'],'TLS material pin mismatch');
 return {ca:c.ca,cert:c.cert,key:c.key,minVersion:'TLSv1.3',maxVersion:'TLSv1.3',rejectUnauthorized:true};
}
function peer(socket,expected){return socket.authorized&&socket.getPeerCertificate()?.raw&&digest(socket.getPeerCertificate().raw)===expected}
async function listen(server,host,p){server.listen(p,host);await once(server,'listening');return server}
function flow(left,right,max,ms){
 // Bidirectional forwarding bounded by independent byte quotas and time.
 let sent=0,received=0,finished=false;const h1=createHash('sha256'),h2=createHash('sha256');
 let resolve,reject;const done=new Promise((res,rej)=>{resolve=res;reject=rej});
 const stop=err=>{if(finished)return;finished=true;clearTimeout(timer);left.destroy();right.destroy();if(err)reject(err);else resolve({sentBytes:sent,receivedBytes:received,sentDigest:h1.digest('hex'),receivedDigest:h2.digest('hex')})};
 const timer=setTimeout(()=>stop(Error('Tunnel deadline')),ms);
 function attach(src,dst,out){src.on('data',b=>{if(finished)return;const n=(out?sent:received)+b.length;if(n>max)return stop(Error('Tunnel byte quota'));if(out){sent=n;h1.update(b)}else{received=n;h2.update(b)}if(!dst.write(b))src.pause()});dst.on('drain',()=>src.resume());src.on('end',()=>dst.end());src.on('error',stop);}
 attach(left,right,true);attach(right,left,false);
 let ended=0,finishedWriters=0;const complete=()=>{if(ended===2&&finishedWriters===2)stop()};for(const socket of [left,right]){socket.on('end',()=>{ended++;complete()});socket.on('finish',()=>{finishedWriters++;complete()})}
 left.on('close',had=>{if(had||ended<2)stop(Error('Tunnel closed before both EOFs'))});right.on('close',had=>{if(had||ended<2)stop(Error('Tunnel closed before both EOFs'))});
 return done;
}
export async function serveFixed(c){
 descriptor(c);const options=materials(c,'server');assert(c.destinationHost==='127.0.0.1'&&port(c.destinationPort)&&net.isIP(c.bindHost)===4,'Fixed loopback destination and explicit bind address required');
 let active=0;const server=tls.createServer({...options,requestCert:true,handshakeTimeout:5000,allowHalfOpen:true},socket=>{
  if(!peer(socket,c.clientPin)||active>=8){socket.destroy();return}
  active++;const target=net.connect({host:c.destinationHost,port:c.destinationPort,allowHalfOpen:true});target.setTimeout(5000,()=>target.destroy(Error('Destination timeout')));
  let failed=false;const died=()=>{if(failed)return;failed=true;socket.destroy();target.destroy();active--};target.once('error',died);socket.once('error',died);
  target.once('connect',()=>{target.removeListener('error',died);socket.removeListener('error',died);target.setTimeout(0);flow(socket,target,MAX,TTL).catch(()=>{}).finally(()=>active--)});
 });server.on('tlsClientError',()=>{});
 return listen(server,c.bindHost,c.port);
}
export async function clientTunnel({origin,token,trust,config}){
 const c=config,endpoint=endpointDigest(c),options=materials(c,'client');const api=await gateway(origin,token,trust);
 const grant=await api.command({type:'stack.tunnel.open',endpointDigest:endpoint});assert(grant.grant.endpointDigest===endpoint&&grant.grant.maxBytesPerDirection===MAX,'Invalid native tunnel grant');
 const remaining=()=>grant.grant.expires-Date.now();
 assert(remaining()>2000,'Tunnel lease expired');
 // One local TCP connection, never a wildcard listener.
 let accepted=false;let resolve,reject;const result=new Promise((res,rej)=>{resolve=res;reject=rej});
 let timer;
 const server=net.createServer({allowHalfOpen:true},async local=>{
  if(accepted){local.destroy();return}accepted=true;server.close();clearTimeout(timer);local.pause();
  const remote=tls.connect({...options,host:c.host,port:c.port,servername:c.serverName,allowHalfOpen:true,
   checkServerIdentity:(host,cert)=>tls.checkServerIdentity(c.serverName,cert)||(!cert.raw||digest(cert.raw)!==c.serverPin?Error('Server pin mismatch'):undefined)});
  const hand=setTimeout(()=>remote.destroy(Error('Handshake deadline')),Math.min(5000,remaining()));
  const localEarly=()=>remote.destroy(Error('Local connection closed'));local.once('close',localEarly);local.on('error',()=>remote.destroy());
  try{await once(remote,'secureConnect');clearTimeout(hand);assert(peer(remote,c.serverPin)&&remaining()>1000,'Untrusted peer or expired grant');local.removeListener('close',localEarly);const flowing=flow(local,remote,MAX,Math.max(1,remaining()-750));local.resume();const o=await flowing;
    const record=await api.command({type:'stack.tunnel.close',id:grant.grant.id,endpointDigest:endpoint,...o});
    resolve({...o,authorizationHead:grant.head,receiptHead:record.head,trust:record.observation.trust});
  }catch(e){clearTimeout(hand);local.destroy();remote.destroy();reject(e)}
 });
 await listen(server,'127.0.0.1',0);
 timer=setTimeout(()=>{server.close();reject(Error('Unused tunnel authorization expired'))},Math.max(1,remaining()-1000));
 return {port:server.address().port,result,close:()=>{clearTimeout(timer);server.close();reject(Error('Tunnel cancelled'))}};
}
async function boundedFile(path){const st=await lstat(path);assert(st.isFile()&&!st.isSymbolicLink()&&st.size<=65536,'Bounded regular file required');return readFile(path)}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 (async()=>{const [mode,file,origin]=process.argv.slice(2);assert(['serve','connect'].includes(mode)&&file,'Usage: node integrations/linker-tunnel.mjs serve CONFIG | connect CONFIG GATEWAY');
 const c=JSON.parse(await boundedFile(file));for(const k of ['ca','cert','key'])c[k]=await boundedFile(c[k]);
 if(mode==='serve'){const s=await serveFixed(c);console.log(JSON.stringify({listening:s.address(),endpointDigest:endpointDigest(c)}))}
 else{const t=await clientTunnel({origin,token:process.env.ANL_TOKEN,trust:await readTrust(process.env.ANL_GATEWAY_TRUST_FILE),config:c});console.log(JSON.stringify({localPort:t.port,endpointDigest:endpointDigest(c)}));console.log(JSON.stringify(await t.result))}
 })().catch(e=>{console.error(e.message);process.exitCode=1});
}
