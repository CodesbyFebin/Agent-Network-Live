#!/usr/bin/env node
import {Store,verifyBundle} from './core.mjs';
import {makeServer} from './http.mjs';
import {runMcp} from './mcp.mjs';
import {readFileSync} from 'node:fs';
const [cmd='help',file='data/workspace.sqlite',...args]=process.argv.slice(2);let s;
const print=x=>console.log(JSON.stringify(x,null,2));
try{if(cmd==='verify'){print(verifyBundle(JSON.parse(readFileSync(file,'utf8')),args[0],args[1],args[2]||null))}else if(cmd==='help'){console.log('anl init [db] | serve [db] [port] | status [db] | command [db] (JSON stdin) | bundle [db] | mcp [db] | verify bundle.json keyPin tenant [head]\nSet ANL_TOKEN for authenticated commands. Bind loopback only.')}else{ s=new Store(file,{create:cmd==='init'});if(cmd==='init')print(s.init());else if(cmd==='serve'){const active=s,server=makeServer(active);const port=Number(args[0]||8787);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');server.listen(port,'127.0.0.1',()=>console.error('AgentNetwork listening on http://127.0.0.1:'+port));for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(()=>{active.close();process.exit(0)}));s=null}else if(cmd==='mcp')await runMcp(s,process.env.ANL_TOKEN);else{const a=s.auth(process.env.ANL_TOKEN);if(cmd==='status')print(s.status(a));else if(cmd==='bundle')print(s.bundle(a));else if(cmd==='command'){const x=JSON.parse(readFileSync(0,'utf8'));print(s.command(a,x.id,x.expectedRevision,x.command))}else throw Error('Unknown command')}}}catch(e){console.error(e.status?e.message:'Error: '+e.message);process.exitCode=1}finally{if(s)s.close()}
