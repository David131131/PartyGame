import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {GAME_INTROS} from './public/gameIntro.js';
/* A bounded, explicit media route. MP4 byte ranges are needed by mobile Safari. */
export function mediaRange(header,size){
  if(!header)return {start:0,end:size-1,partial:false};
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match||(!match[1]&&!match[2]))return null;
  let start,end;
  if(!match[1]){const tail=Number(match[2]);if(!Number.isSafeInteger(tail)||tail<=0)return null;start=Math.max(0,size-tail);end=size-1;}
  else{start=Number(match[1]);end=match[2]?Number(match[2]):size-1;}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return null;
  return {start,end:Math.min(end,size-1),partial:true};
}
export async function serveIntroMedia(req,res,pathname){
  if(!pathname.startsWith('/intro/'))return false;
  const match=/^\/intro\/([a-z]+)-v1\.(mp4|webp)$/.exec(pathname);
  if(!match||!GAME_INTROS[match[1]]||!['GET','HEAD'].includes(req.method)){res.writeHead(404).end('Not found');return true;}
  const file=new URL('./public'+pathname,import.meta.url);let size;
  try{({size}=await stat(file));}catch{res.writeHead(404).end('Not found');return true;}
  const range=mediaRange(req.headers.range,size),headers={'Content-Type':match[2]==='mp4'?'video/mp4':'image/webp','Accept-Ranges':'bytes','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'};
  if(!range){res.writeHead(416,{...headers,'Content-Range':`bytes */${size}`,'Content-Length':0}).end();return true;}
  headers['Content-Length']=range.end-range.start+1;if(range.partial)headers['Content-Range']=`bytes ${range.start}-${range.end}/${size}`;
  res.writeHead(range.partial?206:200,headers);if(req.method==='HEAD'){res.end();return true;}
  const stream=createReadStream(file,{start:range.start,end:range.end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);return true;
}
