import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {publicIPv4,checkedURL,httpsRead,collect,executeReadOnly,anchor} from '../federation/live.mjs';
const fixture=readFileSync(new URL('../federation/fixtures/anp-description.json',import.meta.url),'utf8');
const lad=JSON.stringify({version:'0.2',agents:[{id:'did:web:fixture.example',name:'Test service',agent_card_url:'https://fixture.example/card'}]});
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const pem=publicKey.export({type:'spki',format:'pem'});
const pin=createHash('sha256').update(publicKey.export({type:'spki',format:'der'})).digest('hex');
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const now=Math.floor(Date.now()/1000);
const signed=b64({alg:'ES256'})+'.'+b64({agent_card:{name:'Test service',url:'https://fixture.example/card'},iat:now,exp:now+300});
const card=signed+'.'+sign('sha256',Buffer.from(signed),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
let hits=0;
async function tlsFixture(t){
 const dir=mkdtempSync(join(tmpdir(),'anl-https-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const key=join(dir,'key.pem'),cert=join(dir,'cert.pem');
 const p=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);
 const ca=readFileSync(cert);
 // Real TLS socket and cryptographic signature; conformance data only, not an external provider.
 const server=createServer({key:readFileSync(key),cert:ca},(req,res)=>{
  hits++;
  if(req.url==='/redirect'){res.writeHead(302,{Location:'/anp'}).end();return}
  if(req.url==='/large'){res.writeHead(200,{'Content-Type':'application/json'});res.write('x'.repeat(100));res.end('y'.repeat(100));return}
  if(req.url==='/encoding'){res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip'}).end('x');return}
  if(req.url==='/slow'){return}
  if(req.url==='/bad-media'){res.writeHead(200,{'Content-Type':'text/html'}).end('<html>');return}
  if(req.url==='/bad-json'){res.writeHead(200,{'Content-Type':'application/json'}).end('{"x":1,"x":2}');return}
  const [media,body]=req.url==='/.well-known/lad/agents'?['application/json',lad]:req.url==='/card'?['application/jose',card]:['application/ld+json',fixture];
  res.writeHead(200,{'Content-Type':media}).end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 t.after(()=>{server.closeAllConnections();server.close()});
 return {origin:'https://127.0.0.1:'+server.address().port,opts:{local:true,ca}};
}
test('public address policy excludes private and special-purpose IPv4, IPv6, mapped and malformed addresses',()=>{
 for(const ip of ['127.0.0.1','10.3.0.2','100.64.1.2','169.254.169.254','172.16.1.1','192.168.1.1','192.0.2.1','198.51.100.1','203.0.113.1','198.18.0.1','224.0.0.1','255.255.255.255','::1','::ffff:8.8.8.8','not-an-ip'])assert.equal(publicIPv4(ip),false,ip);
 assert.equal(publicIPv4('8.8.8.8'),true);
 for(const url of ['http://example.com','https://127.0.0.1','https://user:pass@example.com','https://example.com:444','https://example.com/?token=x','https://example.com/#frag','https://service.local','https://localhost'])assert.throws(()=>checkedURL(url));
 assert.throws(()=>checkedURL('https://example.com',{local:true}));
});
test('real TLS endpoint returns validated ANP discovery and LAD discovery and signed LAD card',async t=>{
 const {origin,opts}=await tlsFixture(t);
 const anp=await collect('anp',origin+'/anp',opts);assert.equal(anp.summary.interfaces,3);assert.equal(anp.source.transport,'operator-local-https');assert.equal(anp.actionsExecuted,0);
 const l=await collect('lad',origin+'/.well-known/lad/agents',opts);assert.equal(l.summary.agents,1);
 const c=await collect('lad-card',origin+'/card',{...opts,pem,pin});assert.equal(c.summary.publicKeyPin,pin);assert.match(c.summary.signature,/valid/);
 await assert.rejects(collect('lad-card',origin+'/card',{...opts,pem,pin:'0'.repeat(64)}),/pin mismatch/);
 await assert.rejects(collect('lad',origin+'/wrong',opts),/well-known/);
 assert.ok(!JSON.stringify(anp).includes(origin));
});
test('real TLS connection fails closed on bad trust, redirects, timeout, oversize, compression, invalid media and invalid JSON',async t=>{
 const {origin,opts}=await tlsFixture(t);
 await assert.rejects(httpsRead(origin+'/anp',{local:true}),/TLS validation failed/);
 const before=hits;await assert.rejects(httpsRead(origin+'/redirect',opts),/redirects not followed/);assert.equal(hits,before+1);
 await assert.rejects(httpsRead(origin+'/large',{...opts,maxBytes:128}),/size limit/);
 await assert.rejects(httpsRead(origin+'/encoding',opts),/Encoded/);
 await assert.rejects(httpsRead(origin+'/slow',{...opts,deadline:150}),/deadline/);
 await assert.rejects(httpsRead(origin+'/bad-media',opts),/media type/);
 await assert.rejects(collect('anp',origin+'/bad-json',opts));
});
test('local commands only accept safe fixed read-only arguments; remote ledger cannot be targeted',async()=>{
 await assert.rejects(executeReadOnly('arcbox','--help'),/sandbox ID/);
 await assert.rejects(executeReadOnly('arcbox','a;echo bad'),/sandbox ID/);
 await assert.rejects(executeReadOnly('netbird','--setup-key'),/no target/);
 await assert.rejects(executeReadOnly('shell','anything'),/Unsupported/);
 await assert.rejects(anchor({},'https://example.com','secret'),/loopback/);
 await assert.rejects(anchor({},'http://127.0.0.1:8787','secret'),/ANL_TOKEN/);
});
