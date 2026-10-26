import {COLORS} from './engine.js';
import {createKartModel,kartPolygons} from './rallyKart.js';
import {projectPoint} from './rallyRenderer.js';
import {preparePartyUI} from './partyUI.js';
import {sprite} from './renderer.js';
preparePartyUI();
const canvas=document.getElementById('kart-view'),c=canvas.getContext('2d'),pose={x:0,y:0,angle:0};
let color=0,model=createKartModel(COLORS[0]),angle=2.35,eye=83,distance=195,pointer=null,lastX=0,dragged=false;
for(let i=0;i<COLORS.length;i++){
  const b=document.createElement('button');b.style.background=COLORS[i];b.setAttribute('aria-label','Preview color '+(i+1));b.setAttribute('aria-pressed',String(i===color));
  b.onclick=()=>{color=i;model=createKartModel(COLORS[i]);for(const [j,button] of [...document.querySelectorAll('#kart-colors button')].entries())button.setAttribute('aria-pressed',String(i===j));};
  document.getElementById('kart-colors').append(b);
}
const views={front:[Math.PI,83],side:[Math.PI/2,83],rear:[0,83],top:[.8,230]};
for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>{[angle,eye]=views[b.dataset.angle];};
canvas.addEventListener('pointerdown',e=>{pointer=e.pointerId;lastX=e.clientX;dragged=true;canvas.setPointerCapture(pointer);});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;angle-=(e.clientX-lastX)*.012;lastX=e.clientX;});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{pointer=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(150,Math.min(290,distance+e.deltaY*.12));},{passive:false});
canvas.addEventListener('keydown',e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();angle+=(e.code==='ArrowLeft'?-1:1)*.2;dragged=true;}});
function draw(now){
  const box=canvas.getBoundingClientRect(),w=1100,h=Math.max(340,Math.round(w*box.height/Math.max(1,box.width)));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}c.imageSmoothingEnabled=false;
  const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#edf4df');sky.addColorStop(1,'#c8debb');c.fillStyle=sky;c.fillRect(0,0,w,h);
  const a=angle+(!dragged?.025*Math.sin(now/1900):0),fx=Math.cos(a),fy=Math.sin(a),focal=Math.min(w*.63,h*1.05),horizon=h*.66-eye*focal/distance;
  const view={w,h,fx,fy,rx:-fy,ry:fx,x:-fx*distance,y:-fy*distance,height:eye,horizon,focal,near:18};
  const ring=Array.from({length:24},(_,i)=>{const a=i*Math.PI/12;return [Math.cos(a)*82,Math.sin(a)*82];});
  const polygon=(points,paint)=>{if(points.some(p=>!p))return;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle=paint;c.fill();};
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;polygon([projectPoint(view,...ring[i],-11),projectPoint(view,...ring[j],-11),projectPoint(view,...ring[j],-1),projectPoint(view,...ring[i],-1)],'#9d88ab');
  }
  polygon(ring.map(p=>projectPoint(view,...p,-1)),'#fffae8');
  c.strokeStyle='#d9d6bb';c.lineWidth=1;
  for(let i=-60;i<=60;i+=20)for(const axis of [0,1]){
    const a=projectPoint(view,axis?-65:i,axis?i:-65),b=projectPoint(view,axis?65:i,axis?i:65);
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
  const faces=kartPolygons(model,pose,view,{spin:now/220,steer:Math.sin(now/1300)*.25});
  const driver=projectPoint(view,model.driver[0]*model.scale,0,model.driver[2]*model.scale);faces.push({driver,depth:driver.depth});faces.sort((a,b)=>b.depth-a.depth);
  for(const face of faces){
    if(face.driver){c.save();c.translate(driver.x,driver.y);c.scale(driver.scale,driver.scale);sprite(c,0,0,COLORS[color],2.1,1,0);c.restore();}
    else{polygon(face.points,face.color);c.lineWidth=.7;c.strokeStyle=face.color;c.stroke();}
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
