#!/usr/bin/env node
// Explicit local JSON/JWS reader and optional native ledger commitment. No provider traffic.
import {readFile,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import './core.js';
const F=globalThis.ANL_FEDERATION;
const usage='node federation/inspect.mjs FORMAT FILE [--pem PUBLIC.pem --pin SHA256] [--commit http://127.0.0.1:8787]\nFormats: lad, lad-card, anp, arcbox, netbird, agentizable';
async function bounded(path,limit){const s=await stat(path);if(!s.isFile()||s.size>limit)throw Error('Expected regular bounded input file');const raw=await readFile(path);if(raw.length>limit)throw Error('Input too large');return new TextDecoder('utf-8',{fatal:true}).decode(raw)}
async function req(origin,path,token,body){let r=await fetch(origin+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':'fed-'+randomUUID()}: {})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Native gateway returned HTTP '+r.status);return r.json()}
async function run(){
 const [kind,file,...rest]=process.argv.slice(2);
 if(!kind||kind==='--help'){console.log(usage);return}
 if(!file||!['lad','lad-card','anp','arcbox','netbird','agentizable'].includes(kind))throw Error(usage);
 const args={};for(let i=0;i<rest.length;i+=2){const k=rest[i];if(!['--pem','--pin','--commit'].includes(k)||args[k]||!rest[i+1])throw Error('Invalid options');args[k]=rest[i+1]}
 const [lad,agentizable]=await Promise.all(['lad/spec/schemas/discovery-response.json','agentizable/schemas/discovery-manifest.v2.json'].map(p=>readFile(new URL('vendor/'+p,import.meta.url),'utf8').then(JSON.parse)));
 const opts={pem:args['--pem']?await bounded(args['--pem'],1024):'',pin:args['--pin']||''};
 const observation=await F.inspect(kind,await bounded(file,180000),{lad,agentizable},opts);let commitment=null;
 if(args['--commit']){
  const origin=args['--commit'];if(!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)||Number(origin.split(':').at(-1))>65535)throw Error('Only explicit IPv4 loopback native gateway origin allowed');
  const token=process.env.ANL_TOKEN||'';if(!/^anl7_[A-Za-z0-9_-]{43}$/.test(token))throw Error('ANL_TOKEN required');
  const s=await req(origin,'/api/v1/status',token);if(s.authority!=='rust'||!['operator','admin'].includes(s.role))throw Error('Native Rust operator/admin authority required');
  const command=F.command(observation);const hash=await F.hash(command.files[0].content);
  const r=await req(origin,'/api/v1/commands',token,{expectedRevision:s.revision,command});
  if(!r.receipt||r.source?.files?.[0]?.sha256!==hash)throw Error('Native receipt commitment mismatch');
  commitment={observationSha256:hash,task:r.id,revision:r.revision,head:r.head,receipt:r.receipt};
 }
 console.log(JSON.stringify({observation,commitment},null,2))
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
