import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path=new URL('../qualification/upstream/',import.meta.url);
const read=name=>readFileSync(new URL(name,path));
const hash=b=>createHash('sha256').update(b).digest('hex');
test('Nine uploaded source pins, 27 reviewed files and all quarantined skill shards are consistent',()=>{
 const cat=JSON.parse(read('catalog.json'));const config=JSON.parse(read('source-pins.json'));
 assert.equal(cat.totalArchives,9);assert.equal(cat.totalFiles,66983);assert.equal(cat.selectedSourceMatches,27);
 assert.equal(config.length,9);
 for(const c of config){const r=cat.repositories.find(x=>x.id===c.id);assert.equal(r.commit,c.commit);assert.equal(r.resolved,true);for(const p of c.selected){assert.equal(r.selected.find(x=>x.path===p.path).sha256,p.sha256);assert.equal(p.remoteTextMatch,true)}}
 const all=[];for(const sh of cat.skillIndex.shards){const raw=read(sh.file);assert.equal(hash(raw),sh.sha256);const entries=JSON.parse(raw);assert.equal(entries.length,sh.count);all.push(...entries)}
 assert.equal(all.length,3923);assert.equal(new Set(all.map(s=>s.id)).size,3923);
 for(const x of all){assert.equal(x.status,'quarantined');assert.ok(x.sha256===null||/^[a-f0-9]{64}$/.test(x.sha256));assert.ok(!Object.hasOwn(x,'content'))}
});
