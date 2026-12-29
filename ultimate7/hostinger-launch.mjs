import {createServer} from 'node:http';
import {bundle,EXPECTED} from './hostinger-build.mjs';
const html=bundle();
const port=Number(process.env.PORT||3000);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid configured PORT');
const base={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':'no-store'};
const health=Buffer.from(JSON.stringify({status:'ok',product:'AgentNetwork.live',release:'7.0.0-rc.4',scope:'standalone-frontend',sha256:EXPECTED,remoteGateway:false}));
const send=(req,res,status,type,body,extra={})=>{
 res.writeHead(status,{...base,...extra,'Content-Type':type,'Content-Length':body.length});
 res.end(req.method==='HEAD'?undefined:body);
};
const server=createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:16384},(req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD')return send(req,res,405,'text/plain; charset=utf-8',Buffer.from('Method Not Allowed'),{Allow:'GET, HEAD'});
 let path;
 try{path=new URL(req.url,'http://localhost').pathname}catch{return send(req,res,400,'text/plain; charset=utf-8',Buffer.from('Bad Request'))}
 if(path==='/'||path==='/index.html')return send(req,res,200,'text/html; charset=utf-8',html);
 if(path==='/healthz')return send(req,res,200,'application/json; charset=utf-8',health);
 return send(req,res,404,'text/plain; charset=utf-8',Buffer.from('Not Found'));
});
server.listen(port,'0.0.0.0',()=>console.log('AgentNetwork RC4 standalone listening on port '+port+'; UI SHA-256 '+EXPECTED));
server.on('error',e=>{console.error('HTTP server failed:',e.code||e.message);process.exitCode=1});
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),5000).unref()});
