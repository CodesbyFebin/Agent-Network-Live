import {chromium,firefox,webkit} from 'playwright';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {Store} from '../server/core.mjs';
import {makeServer} from '../server/http.mjs';
const dir=mkdtempSync(join(tmpdir(),'anl-browser-'));const store=new Store(join(dir,'db'),{create:true});const init=store.init();const server=makeServer(store);
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of Object.entries({chromium,firefox,webkit})){const browser=await engine.launch({headless:true});try{const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>document.getElementById('main').innerHTML.includes('The live network for autonomous agents.'));const routes=await page.evaluate(()=>Object.keys(titles));assert.equal(routes.length,65);for(const route of routes){await page.evaluate(r=>navigate(r),route);assert.ok(await page.locator('#main h1').count(),route)}await page.evaluate(()=>navigate('rust'));assert.match(await page.locator('#main').innerText(),/Ultimate 7 local control plane/);const result=await page.evaluate(async token=>{const res=await fetch('/api/v1/status',{headers:{Authorization:'Bearer '+token}});return [res.status,(await res.json()).revision]},init.token);assert.equal(result[0],200);assert.equal(result[1],0);assert.deepEqual(errors,[]);console.log(name+' 65 route checks and authenticated same-origin HTTP passed')}finally{await browser.close()}}}finally{await new Promise(r=>server.close(r));store.close();rmSync(dir,{recursive:true,force:true})}
