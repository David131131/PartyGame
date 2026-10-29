import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serveIntroMedia} from '../introMediaServer.js';
const root=path.resolve('public'),scripts=path.resolve('scripts'),ids=['skywalker','potato','colorrush','coin','laser','rally','sumo','scramble'];
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.mp4':'video/mp4','.webm':'video/webm','.json':'application/json'};
await mkdir(path.join(root,'intro'),{recursive:true});
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost:4175');
  if(req.method!=='POST'&&await serveIntroMedia(req,res,url.pathname))return;
  if(req.method==='POST'){
   const match=/^\/capture\/([a-z]+)-v1\.(mp4|webm|webp|json)$/.exec(url.pathname);
   if(!match||!ids.includes(match[1])||req.headers['x-party-intro-capture']!=='1'||req.headers.origin!==`http://${req.headers.host}`){res.writeHead(403).end();return;}
   let length=0;const chunks=[];for await(const chunk of req){length+=chunk.length;if(length>8*1024*1024){res.writeHead(413).end();return;}chunks.push(chunk);}
   await writeFile(path.join(root,'intro',match[1]+'-v1.'+match[2]),Buffer.concat(chunks));res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({saved:match[1],bytes:length}));return;
  }
  const pathname=decodeURIComponent(url.pathname);let file;
  if(pathname==='/')file=path.join(scripts,'record-intros.html');
  else if(pathname==='/preview')file=path.join(scripts,'preview-intros.html');
  else if(['/scripts/introScenes.js','/scripts/introCapture.js'].includes(pathname))file=path.join(scripts,path.basename(pathname));
  else {file=path.resolve(root,'.'+pathname.replace(/^\/public(?=\/)/,''));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}}
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
 }catch(e){res.writeHead(404).end(e.code==='ENOENT'?'Not found':String(e.message));}
}).listen(4175,'127.0.0.1',()=>console.log('Intro footage studio http://localhost:4175/'));
