import {INTRO_GAMES,CLIP_SECONDS,createIntroScene} from './introScenes.js';
import {Renderer as Sky} from '../public/renderer.js';
import {Renderer as Potato} from '../public/potatoRenderer.js';
import {Renderer as Color} from '../public/colorRushRenderer.js';
import {Renderer as Coin} from '../public/coinRenderer.js';
import {Renderer as Laser} from '../public/laserRenderer.js';
import {Renderer as Rally} from '../public/rallyRenderer.js';
import {Renderer as Sumo} from '../public/sumoRenderer.js';
import {Renderer as Scramble} from '../public/scrambleRenderer.js';
import {preparePartyUI,partyFont} from '../public/partyUI.js';
const renderers={skywalker:Sky,potato:Potato,colorrush:Color,coin:Coin,laser:Laser,rally:Rally,sumo:Sumo,scramble:Scramble};
const output=document.getElementById('capture'),ctx=output.getContext('2d');output.width=720;output.height=480;
const source=document.createElement('canvas');source.width=960;source.height=640;source.style.cssText='position:fixed;left:-20000px;top:0;width:960px;height:640px';document.body.append(source);
const status=document.getElementById('status'),button=document.getElementById('record');
const mime=['video/mp4;codecs=avc1.42001E','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
const frame=()=>new Promise(requestAnimationFrame);
async function save(id,ext,body){const r=await fetch('/capture/'+id+'-v1.'+ext,{method:'POST',headers:{'x-party-intro-capture':'1'},body});if(!r.ok)throw Error('Save failed: '+r.status);return r.json();}
function draw(scene,renderer){
 renderer.draw(scene.game,'me',scene.elapsed+1);
 ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,720,480);ctx.drawImage(source,0,0,source.width,source.height,0,0,720,480);
 const label=scene.caption();ctx.font=partyFont(25,true);const w=Math.min(674,ctx.measureText(label).width+42),x=(720-w)/2,y=424;
 ctx.fillStyle='#55345f';ctx.fillRect(x,y,w,42);ctx.fillStyle='#fff4d9';ctx.fillRect(x+3,y+3,w-6,34);ctx.fillStyle='#e8c480';ctx.fillRect(x+8,y+34,w-16,3);
 ctx.textAlign='center';ctx.fillStyle='#5b3c68';ctx.fillText(label,360,y+28);
}
async function probe(blob){
 const video=document.createElement('video'),url=URL.createObjectURL(blob);video.muted=true;video.src=url;
 try{await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('Recorded MP4 cannot decode'));});return {duration:video.duration,width:video.videoWidth,height:video.videoHeight};}
 finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
async function record(id){
 const scene=createIntroScene(id),renderer=new renderers[id](source);draw(scene,renderer);await frame();await frame();
 const stream=output.captureStream(30),chunks=[],recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1400000});
 const stopped=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=resolve;recorder.onerror=e=>reject(e.error);});
 let renders=0;recorder.start(500);const start=performance.now();
 await new Promise(resolve=>{function tick(now){const target=Math.min(CLIP_SECONDS,(now-start)/1000);while(scene.elapsed+1/120<target)scene.step(1/60);draw(scene,renderer);renders++;status.textContent='Recording '+id+' · '+target.toFixed(1)+' / 5.0s';if(target>=CLIP_SECONDS){resolve();return;}requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop());
 const blob=new Blob(chunks,{type:'video/mp4'}),info=await probe(blob),metrics=scene.verify();
 if(info.duration<4.8||info.duration>5.5||renders<100)throw Error(id+' recording timing is outside the 5-second target: '+JSON.stringify({...info,renders}));
 await save(id,'mp4',blob);
 const still=createIntroScene(id),at=id==='colorrush'?3.2:id==='sumo'?1.55:1.5;for(let t=0;t<at;t+=1/60)still.step(1/60);draw(still,new renderers[id](source));
 const poster=await new Promise(resolve=>output.toBlob(resolve,'image/webp',.86));await save(id,'webp',poster);
 await save(id,'json',new Blob([JSON.stringify({...info,mime,bytes:blob.size,renders,metrics},null,2)],{type:'application/json'}));
 const cell=document.createElement('div');cell.className='cell';const title=document.createElement('strong');title.textContent=id+' · '+info.duration.toFixed(2)+'s';
 const video=document.createElement('video');video.controls=true;video.muted=true;video.loop=true;video.playsInline=true;video.src='/intro/'+id+'-v1.mp4';video.poster='/intro/'+id+'-v1.webp';
 cell.append(title,video);document.getElementById('results').append(cell);return {id,...info,bytes:blob.size,metrics};
}
async function prepare(){
 if(!mime)throw Error('This recorder requires MP4/H.264 support');
 for(const [name,file,weight]of[['PartyDisplay','LilitaOne-Regular.ttf','400'],['PartyBody','Nunito-Variable.ttf','100 900']]){const font=new FontFace(name,'url(/fonts/'+file+')',{weight});await font.load();document.fonts.add(font);}
 await Promise.all(['/coin-spin.png','/ui/party-panel.png','/ui/party-button.png'].map(src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=reject;image.src=src;})));
 preparePartyUI();button.disabled=false;status.textContent='8 real game engines ready · 5s each · 720 × 480 H.264 MP4 · silent';
}
button.onclick=async()=>{button.disabled=true;document.getElementById('results').replaceChildren();const results=[];try{for(const id of INTRO_GAMES)results.push(await record(id));status.textContent='COMPLETE · 8 / 8 gameplay clips saved\n'+results.map(r=>r.id+' · '+r.duration.toFixed(2)+'s · '+Math.round(r.bytes/1024)+' KB · '+JSON.stringify(r.metrics)).join('\n');}catch(e){status.textContent='RECORDING FAILED · '+e.message;console.error(e);}finally{button.disabled=false;}};
prepare().catch(e=>{status.textContent='PREPARATION FAILED · '+e.message;console.error(e);});
