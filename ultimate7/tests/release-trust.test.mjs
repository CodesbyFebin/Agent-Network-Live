// Uses real Ed25519 and an ephemeral OpenSSL RFC 3161 timestamp authority.
// A test CA is not independent production custody.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {verifyRelease} from '../tools/verify-release-trust.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('Offline exact-head distribution verification checks an actual Ed25519 signature and RFC3161 timestamp; rejects tamper and wrong pins',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'anl-release-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=x=>join(dir,x),ossl=args=>{const p=spawnSync('openssl',args,{cwd:dir,encoding:'utf8',timeout:15000});assert.equal(p.status,0,p.stderr)};
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');writeFileSync(path('pub.pem'),publicKey.export({format:'pem',type:'spki'}));
 const body=Buffer.from('exact qualification executable bytes');writeFileSync(path('artifact'),body);const head='a'.repeat(64);
 const manifest=Buffer.from(JSON.stringify({schema:'anl.release.v1',head,files:[{path:'artifact',bytes:body.length,sha256:sha(body)}]}));writeFileSync(path('manifest.json'),manifest);writeFileSync(path('sig'),sign(null,manifest,privateKey));
 ossl(['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.pem','-days','2','-subj','/CN=ANL qualification CA','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign']);
 ossl(['req','-new','-newkey','rsa:2048','-nodes','-keyout','tsa.key','-out','tsa.csr','-subj','/CN=ANL qualification TSA']);
 writeFileSync(path('tsa.ext'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=critical,timeStamping\n');
 ossl(['x509','-req','-in','tsa.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-out','tsa.pem','-days','2','-extfile','tsa.ext']);
 writeFileSync(path('serial'),'01\n');writeFileSync(path('tsa.cnf'),'[tsa]\ndefault_tsa=service\n[service]\nserial=serial\ncrypto_device=builtin\nsigner_cert=tsa.pem\ncerts=ca.pem\nsigner_key=tsa.key\nsigner_digest=sha256\ndefault_policy=1.3.6.1.4.1.55555.1\ndigests=sha256\naccuracy=secs:1\nordering=yes\ntsa_name=yes\ness_cert_id_chain=no\n');
 ossl(['ts','-query','-data','manifest.json','-sha256','-cert','-out','req.tsq']);ossl(['ts','-reply','-config','tsa.cnf','-queryfile','req.tsq','-out','reply.tsr']);
 const opts={root:dir,manifest:path('manifest.json'),signature:path('sig'),publicKey:path('pub.pem'),tsaReply:path('reply.tsr'),tsaCA:path('ca.pem'),keyPin:sha(publicKey.export({format:'der',type:'spki'})),caPin:sha(readFileSync(path('ca.pem'))),head};
 assert.equal((await verifyRelease(opts)).valid,true);
 await assert.rejects(verifyRelease({...opts,keyPin:'0'.repeat(64)}),/pin mismatch/);
 await assert.rejects(verifyRelease({...opts,now:Date.now()+90000000,maxAgeSeconds:10}),/stale/);
 writeFileSync(path('artifact'),'tampered bytes');await assert.rejects(verifyRelease(opts),/digest mismatch/);
});
