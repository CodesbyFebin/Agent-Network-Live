// AgentNetwork federation evidence ingress. No network, provider side effects or credential handling.
globalThis.ANL_FEDERATION=(()=>{
 'use strict';
 const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
 const MAX=180000;
 const own=(o,k)=>Object.hasOwn(o,k);
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const str=(x,n=1024)=>typeof x==='string'&&x.length>0&&x.length<=n;
 const nat=x=>Number.isSafeInteger(x)&&x>=0;
 const must=(x,m)=>{if(!x)throw Error(m)};
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 async function hash(text){return hex(await crypto.subtle.digest('SHA-256',typeof text==='string'?encoder.encode(text):text))}
 function parse(text){
  must(typeof text==='string'&&encoder.encode(text).length<=MAX,'Evidence exceeds 180 KB');
  let i=0,nodes=0;const ws=()=>{while(/[\x20\t\r\n]/.test(text[i]||'\0'))i++};
  const token=()=>{must(text[i]==='"','Expected JSON string');const start=i++;while(i<text.length){const c=text[i++];if(c==='\\'){i++;continue}if(c==='"')return JSON.parse(text.slice(start,i))}throw Error('Unterminated JSON string')};
  function val(depth){must(depth<=40&&++nodes<=20000,'JSON complexity limit');ws();let c=text[i];if(c==='"')return token();
   if(c==='{'||c==='['){const isObj=c==='{',end=isObj?'}':']',r=isObj?Object.create(null):[];i++;ws();if(text[i]===end){i++;return r}
    while(true){ws();if(isObj){const k=token();must(!own(r,k),'Duplicate JSON key');must(!['__proto__','constructor','prototype'].includes(k),'Forbidden JSON key');ws();must(text[i++]===':','Expected colon');r[k]=val(depth+1)}else r.push(val(depth+1));ws();if(text[i]===end){i++;return r}must(text[i++]===',','Expected comma')}}
   const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i));must(m,'Invalid JSON value');i+=m[0].length;let v=JSON.parse(m[0]);must(typeof v!=='number'||Number.isFinite(v),'Non-finite number');return v}
  const result=val(0);ws();must(i===text.length,'Trailing JSON data');return result
 }
 function stable(x){if(Array.isArray(x))return '['+x.map(stable).join(',')+']';if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';return JSON.stringify(x)}
 const uri=v=>{try{new URL(v);return typeof v==='string'&&!/\s/.test(v)}catch{return false}};
 const https=v=>{try{const u=new URL(v);return str(v,2048)&&u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname}catch{return false}};
 function schemaCheck(value,schema){
  const root=schema;let budget=60000;
  function visit(x,s,path,depth){
   must(--budget>0&&depth<60,'Schema complexity limit');
   if(s===true)return;if(s===false)throw Error(path+': forbidden value');
   if(s.$ref){must(/^#\/\$defs\/[A-Za-z0-9_-]+$/.test(s.$ref),'Unsupported schema reference');const r=root.$defs?.[s.$ref.split('/').at(-1)];must(r,'Unresolved schema reference');return visit(x,r,path,depth+1)}
   if(s.anyOf){let ok=false;for(const sub of s.anyOf){try{visit(x,sub,path,depth+1);ok=true;break}catch(e){if(budget<=0)throw e}}must(ok,path+': no schema alternative matches')}
   if(own(s,'const'))must(stable(x)===stable(s.const),path+': wrong constant');
   if(s.enum)must(s.enum.some(v=>stable(v)===stable(x)),path+': unsupported value');
   if(s.type){const type=x===null?'null':Array.isArray(x)?'array':typeof x;must(type===s.type||(s.type==='integer'&&Number.isSafeInteger(x)),path+': wrong type')}
   if(typeof x==='string'){if(s.minLength!==undefined)must([...x].length>=s.minLength,path+': too short');if(s.maxLength!==undefined)must([...x].length<=s.maxLength,path+': too long');if(s.pattern)must(new RegExp(s.pattern).test(x),path+': invalid pattern');if(s.format==='uri')must(uri(x),path+': invalid URI')}
   if(Array.isArray(x)){if(s.minItems!==undefined)must(x.length>=s.minItems,path+': too few items');if(s.maxItems!==undefined)must(x.length<=s.maxItems,path+': too many items');if(s.uniqueItems)must(new Set(x.map(stable)).size===x.length,path+': duplicate item');if(s.items)x.forEach((v,i)=>visit(v,s.items,path+'['+i+']',depth+1))}
   if(obj(x)){for(const k of s.required||[])must(own(x,k),path+': required '+k);for(const k of Object.keys(x)){if(s.properties&&own(s.properties,k))visit(x[k],s.properties[k],path+'.'+k,depth+1);else if(s.additionalProperties===false)throw Error(path+': unexpected property');else if(obj(s.additionalProperties))visit(x[k],s.additionalProperties,path+'.'+k,depth+1)}}
  }
  visit(value,schema,'$',0);return true
 }
 function b64(s){must(typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s)&&s.length%4!==1,'Invalid base64url');let b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));must(btoa(String.fromCharCode(...b)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_')===s,'Noncanonical base64url');return b}
 async function card(raw,pem,pin){
  must(typeof raw==='string'&&raw.length<=48000,'JWS size limit');
  must(/^[0-9a-f]{64}$/.test(pin),'Independent SHA-256 SPKI pin required');
  must(typeof pem==='string'&&pem.length<=1024&&/^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----\s*$/.test(pem),'SPKI public PEM required');
  let body=pem.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,'');
  must(/^[A-Za-z0-9+/]+={0,2}$/.test(body),'Invalid PEM');const key=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
  must(await hash(key)===pin,'Independent key pin mismatch');
  const parts=raw.split('.');must(parts.length===3,'Compact JWS required');
  let h=parse(decoder.decode(b64(parts[0]))),p=parse(decoder.decode(b64(parts[1])));
  must(obj(h)&&h.alg==='ES256'&&Object.keys(h).every(k=>['alg','typ','kid'].includes(k)),'Only ES256 with local pinned key supported');
  must(obj(p)&&obj(p.agent_card)&&nat(p.iat)&&nat(p.exp),'Signed card claims required');
  const now=Math.floor(Date.now()/1000);must(p.iat<=now+30&&p.exp>now&&p.exp>p.iat&&p.exp-p.iat<=86400,'Expired or invalid card lifetime');
  const signature=b64(parts[2]);must(signature.length===64,'Invalid ES256 signature');
  const pub=await crypto.subtle.importKey('spki',key,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  must(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,signature,encoder.encode(parts[0]+'.'+parts[1])),'Signature verification failed');
  must(str(p.agent_card.name,256)&&https(p.agent_card.url),'Card name and HTTPS service URL required');
  return {name:p.agent_card.name,publicKeyPin:pin,issuedAt:p.iat,expiresAt:p.exp,signature:'valid against supplied independent pin',identity:'not resolved; no consent or connection granted'}
 }
 async function inspect(kind,raw,schemas,opts={}){
  must(typeof raw==='string'&&encoder.encode(raw).length<=MAX,'Evidence size limit');let data,summary,validation='structural subset';
  if(kind==='lad-card'){summary=await card(raw.trim(),opts.pem||'',opts.pin||'');validation='cryptographic ES256 verification'}
  else{data=parse(raw);must(obj(data),'JSON object required');
   if(kind==='lad'){schemaCheck(data,schemas.lad);must(data.agents.every(a=>https(a.agent_card_url)),'Unsafe card URL');let ids=data.agents.map(a=>a.id).filter(Boolean);must(new Set(ids).size===ids.length,'Duplicate discovery identity');summary={version:data.version,agents:data.agents.length,uniqueDids:ids.filter(x=>x.startsWith('did:')).length,names:data.agents.map(a=>a.name)};validation='vendored schema + local URL and duplicate checks'}
   else if(kind==='anp'){if(data['@type']==='CollectionPage'){must(https(data.url)&&Array.isArray(data.items)&&data.items.length<=100,'Invalid ANP collection');must(data.items.every(x=>obj(x)&&x['@type']==='ad:AgentDescription'&&str(x.name,256)&&https(x['@id'])),'Invalid ANP collection item');must(new Set(data.items.map(x=>x['@id'])).size===data.items.length,'Duplicate description URL');if(own(data,'next'))must(https(data.next),'Invalid next cursor');summary={kind:'collection',agents:data.items.length,names:data.items.map(x=>x.name),hasNext:!!data.next}}
    else{must(data.protocolType==='ANP'&&data.type==='AgentDescription'&&str(data.protocolVersion,32)&&str(data.name,256)&&https(data.url)&&str(data.did,512)&&/^did:[a-z0-9]+:.+/.test(data.did),'Invalid ANP description');must(Array.isArray(data.interfaces)&&data.interfaces.length<=100&&data.interfaces.every(x=>obj(x)&&str(x.type,128)&&https(x.url)),'Invalid ANP interfaces');summary={kind:'description',name:data.name,protocolVersion:data.protocolVersion,interfaces:data.interfaces.length}}}
   else if(kind==='arcbox'){must(str(data.id,256)&&['unknown','starting','ready','running','stopping','stopped','failed','pausing','paused'].includes(data.state)&&own(data,'limits')&&own(data,'network')&&own(data,'labels')&&obj(data.labels),'Invalid ArcBox inspect output');let limits=data.limits;must(limits===null||(obj(limits)&&nat(limits.vcpus)&&nat(limits.memory_mib)),'Invalid runtime limits');summary={sandboxIdHash:await hash(data.id),reportedState:data.state,limits:limits?{vcpus:limits.vcpus,memoryMiB:limits.memory_mib}:null,configuredNetwork:obj(data.network),hasReportedError:!!data.error}}
   else if(kind==='netbird'){const p=data.peers;must(obj(p)&&nat(p.total)&&nat(p.connected)&&p.connected<=p.total&&(p.details===null&&p.total===0||Array.isArray(p.details)&&p.details.length<=5000&&p.details.length<=p.total)&&str(data.cliVersion,80)&&str(data.daemonStatus,100),'Invalid NetBird status snapshot');must(obj(data.management)&&typeof data.management.connected==='boolean'&&obj(data.signal)&&typeof data.signal.connected==='boolean','Invalid control-plane status');summary={reportedDaemonStatus:data.daemonStatus,reportedCliVersion:data.cliVersion,totalPeers:p.total,connectedPeers:p.connected,detailRows:p.details?.length||0,managementConnected:data.management.connected,signalConnected:data.signal.connected}}
   else if(kind==='agentizable'){try{schemaCheck(data,schemas.agentizable)}catch(e){summary={schemaError:String(e.message).slice(0,400),paymentStatus:'not verified; source schema rejected'};validation='schema rejected';return {schema:'anl-federation-evidence/v1',kind,validation,inputSha256:await hash(raw),inputBytes:encoder.encode(raw).length,observedAt:new Date().toISOString(),summary,authority:'schema rejection observation only; no provider attestation',actionsExecuted:0}}summary={name:data.name,version:data.version,reportedProtocol:data.protocol.version,status:data.protocol.status||'unspecified',newBountiesProtocol:data.protocol.new_bounties_protocol||'unspecified',tools:data.agent_tools.length,verificationModes:data.verification_modes.length,paymentStatus:'unverified; a manifest is not settlement evidence'};validation='vendored discovery manifest schema'}
   else throw Error('Unknown evidence format')
  }
  return {schema:'anl-federation-evidence/v1',kind,validation,inputSha256:await hash(raw),inputBytes:encoder.encode(raw).length,observedAt:new Date().toISOString(),summary,authority:'operator-supplied evidence; no live reachability, permission, sandbox isolation or payment attestation',actionsExecuted:0}
 }
 function command(report){must(obj(report)&&report.schema==='anl-federation-evidence/v1'&&/^[a-f0-9]{64}$/.test(report.inputSha256),'Invalid inspected evidence');const content=stable(report);must(encoder.encode(content).length<=60000,'Report too large');return {type:'task.create',spec:'Federation evidence observation; local manifest commitment only, not provider verification.',files:[{path:'federation-evidence.json',content}],dependencies:[]}}
 return Object.freeze({parse,stable,schemaCheck,inspect,command,hash})
})();
