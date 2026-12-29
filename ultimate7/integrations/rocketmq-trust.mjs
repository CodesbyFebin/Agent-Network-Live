// Verify the independently pinned actual gRPC TLS peer before any broker credentials
// leave the operator host. This is a separate connection, not proof of SDK channel trust.
import tls from 'node:tls';
import {lstat,readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {isIP} from 'node:net';
import {digest,assert} from './client.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function probeBrokerTls(endpoint,env=process.env){
 const [host,port,...rest]=endpoint.split(':');assert(!rest.length&&/^[A-Za-z0-9.-]{1,253}$/.test(host)&&Number(port)>0&&Number(port)<=65535,'Explicit broker endpoint required');
 const path=env.ANL_MQ_TLS_CA,caPin=env.ANL_MQ_TLS_CA_SHA256,peerPin=env.ANL_MQ_TLS_PEER_PIN;
 assert(path&&sha(caPin)&&sha(peerPin),'Independent broker CA and peer certificate SHA-256 pins required');
 const st=await lstat(path);assert(st.isFile()&&!st.isSymbolicLink()&&st.size>0&&st.size<=65536,'Bounded broker CA required');
 const ca=await readFile(path);assert(digest(ca)===caPin,'Broker CA pin mismatch');
 const name=env.ANL_MQ_TLS_SERVER_NAME||host;assert(/^[A-Za-z0-9.-]{1,253}$/.test(name),'Explicit TLS name required');
 const sock=tls.connect({host,port:Number(port),...(isIP(name)?{}:{servername:name}),ca,rejectUnauthorized:true,minVersion:'TLSv1.2',ALPNProtocols:['h2'],checkServerIdentity:(_,cert)=>tls.checkServerIdentity(name,cert)||(!cert.raw||digest(cert.raw)!==peerPin?Error('Broker peer pin mismatch'):undefined)});
 const timer=setTimeout(()=>sock.destroy(Error('Broker TLS preflight deadline')),5000);
 try{await once(sock,'secureConnect');assert(sock.authorized&&sock.alpnProtocol==='h2'&&digest(sock.getPeerCertificate().raw)===peerPin,'Broker verified TLS/h2 required');return {protocol:sock.getProtocol(),peerSha256:peerPin,caSha256:caPin,alpn:sock.alpnProtocol,trust:'separate TLS preflight; SDK channel must be independently qualified'}}
 finally{clearTimeout(timer);sock.destroy()}
}
