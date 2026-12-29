// Offline release gate. A signature proves possession of a key, not independent custody.
// Public key/CA pins and commit are supplied out of band; no network or private keys.
import {readFile,stat,realpath,lstat,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolve,relative,isAbsolute,dirname,join} from 'node:path';
import {createHash,createPublicKey,verify} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
const exec=promisify(execFile),sha=x=>createHash('sha256').update(x).digest('hex');
const assert=(ok,m)=>{if(!ok)throw Error(m)},hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
async function bounded(path,max){const s=await lstat(path);assert(s.isFile()&&!s.isSymbolicLink()&&s.size<=max,'Expected bounded regular file');return readFile(path)}
export async function verifyRelease({root,manifest,signature,publicKey,tsaReply,tsaCA,keyPin,caPin,head,maxAgeSeconds=86400,now=Date.now()}){
 assert(hex(keyPin)&&hex(caPin)&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(head)&&Number.isSafeInteger(maxAgeSeconds)&&maxAgeSeconds>=1&&maxAgeSeconds<=2592000,'Independent release pins and timestamp age required');
 const raw=await bounded(manifest,1024*1024),sig=await bounded(signature,64),pub=await bounded(publicKey,65536),ca=await bounded(tsaCA,1024*1024);const reply=await bounded(tsaReply,1024*1024);
 const key=createPublicKey(pub);assert(key.asymmetricKeyType==='ed25519'&&sha(key.export({type:'spki',format:'der'}))===keyPin&&sha(ca)===caPin,'Independent key or TSA CA pin mismatch');
 assert(sig.length===64&&verify(null,raw,key,sig),'Detached release signature invalid');
 const m=JSON.parse(raw);assert(m.schema==='anl.release.v1'&&m.head===head&&Array.isArray(m.files)&&m.files.length>0&&m.files.length<=64,'Manifest schema or source head mismatch');
 const base=await realpath(root),seen=new Set();
 for(const f of m.files){assert(typeof f.path==='string'&&/^[A-Za-z0-9_.\/-]{1,200}$/.test(f.path)&&!f.path.startsWith('/')&&!f.path.split('/').some(p=>!p||p==='.'||p==='..')&&!seen.has(f.path)&&hex(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=128*1024*1024,'Invalid manifest entry');
  seen.add(f.path);const p=resolve(base,f.path),actual=await realpath(p);assert(p===actual&&!isAbsolute(relative(base,actual))&&!relative(base,actual).startsWith('..'),'Release member escapes root');const b=await bounded(p,128*1024*1024);assert(b.length===f.bytes&&sha(b)===f.sha256,'Release member digest mismatch: '+f.path)}
 // RFC3161 verification covers the exact detached manifest bytes, using explicitly pinned public CA.
 const temp=await mkdtemp(join(tmpdir(),'anl-ts-verify-'));let stdout;
 try{const a=join(temp,'manifest'),b=join(temp,'reply'),c=join(temp,'ca');
  await Promise.all([[a,raw],[b,reply],[c,ca]].map(([p,bytes])=>writeFile(p,bytes,{mode:0o600,flag:'wx'})));
  await exec('openssl',['ts','-verify','-data',a,'-in',b,'-CAfile',c],{timeout:10000,maxBuffer:1024*1024});
  ({stdout}=await exec('openssl',['ts','-reply','-in',b,'-text'],{timeout:10000,maxBuffer:1024*1024}));
 }finally{await rm(temp,{recursive:true,force:true})}
 const stamp=stdout.match(/^Time stamp:\s*(.+)$/m)?.[1],ms=Date.parse(stamp||'');
 assert(Number.isFinite(ms)&&Number.isFinite(now)&&ms<=now+60000&&now-ms<=maxAgeSeconds*1000,'Trusted timestamp missing, stale or future');
 return {valid:true,head,keyPin,caPin,manifestSha256:sha(raw),files:seen.size,timestamp:new Date(ms).toISOString(),trust:'Cryptographically verified against supplied pins; independent custody must be established separately'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 (async()=>{const [root,manifest,signature,publicKey,tsaReply,tsaCA,keyPin,caPin,head,age,...rest]=process.argv.slice(2);assert(root&&manifest&&signature&&publicKey&&tsaReply&&tsaCA&&keyPin&&caPin&&head&&age&&!rest.length,'Usage: node tools/verify-release-trust.mjs ROOT MANIFEST SIG PUBLIC_KEY TSA_REPLY TSA_CA KEY_PIN CA_PIN HEAD MAX_AGE_SECONDS');
 console.log(JSON.stringify(await verifyRelease({root,manifest,signature,publicKey,tsaReply,tsaCA,keyPin,caPin,head,maxAgeSeconds:Number(age)}),null,2))})().catch(e=>{console.error(e.message);process.exitCode=1});
}
