import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const dir=new URL('./standalone/',import.meta.url);
const read=(p)=>readFileSync(new URL(p,dir),'utf8');
const base64=(p)=>readFileSync(new URL(p,dir)).toString('base64');
export const EXPECTED='acec8ff42feb94e5e1e46d8b8944e6c08deb59e8a8992246172072c493282faf';
export function bundle(){
 const css=read('style.css').replaceAll('/*HERO*/',()=> 'data:image/webp;base64,'+base64('hero.webp')).replaceAll('/*BOOT_HERO*/',()=> 'data:image/webp;base64,'+base64('boot-hero.webp'));
 const reference=read('reference.json');JSON.parse(reference);
 const scripts=['sha.js','core.js','ui.js','aev.js','g6.js','g7.js','g8.js','boot.js','g9.js','g10.js','../federation/core.js','g11.js'].map(read).join('\n').replaceAll('</script','<\\/script');
 const html=Buffer.from(read('shell.html').replaceAll('/*STYLE*/',()=>css).replaceAll('/*REFERENCE*/',()=>reference.replaceAll('<','\\u003c')).replaceAll('/*SCRIPT*/',()=>scripts));
 const sha=createHash('sha256').update(html).digest('hex');
 if(sha!==EXPECTED)throw Error('Standalone artifact digest mismatch; refusing to serve unqualified build: '+sha);
 return html;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const html=bundle();writeFileSync(fileURLToPath(new URL('./standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html',import.meta.url)),html);
 console.log('Verified standalone SHA-256 '+EXPECTED+' ('+html.length+' bytes)');
}
