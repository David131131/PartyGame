import {COLORS} from './engine.js';
const CAM_ZOOM=2;
function clamp(v,a,b){return v<a?a:v>b?b:v;}
/* Camera target in map pixels: follows the local player while alive, then the
   first survivor, then the map center. Clamped to map bounds plus a sky margin
   so the view never hugs the island edge; centers when the map fits inside. */
export function cameraFor(g,me,size,vw=960,vh=640,margin=64,followId=null){
  const cols=g.cols*size,rows=g.rows*size;
  const want=followId?g.players.find(p=>p.id===followId&&p.alive):null;
  const tgt=want||g.players.find(p=>p.id===me&&p.alive)||g.players.find(p=>p.alive)||{x:g.cols/2,y:g.rows/2};
  let tx=(tgt.x+.5)*size-vw/2,ty=(tgt.y+.5)*size-vh/2;
  tx=clamp(tx,-margin,cols-vw+margin);ty=clamp(ty,-margin,rows-vh+margin);
  if(cols<=vw)tx=(cols-vw)/2;
  if(rows<=vh)ty=(rows-vh)/2;
  return {x:tx,y:ty};
}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function cloud(c,x,y,s,alpha){
  c.save();c.globalAlpha*=alpha;
  // Stepped, overlapping lobes, with a cool underside and white sunlit crown.
  const block=(a,b,w,h,color)=>rect(c,x+a*s,y+b*s,w*s,h*s,color);
  block(0,6,88,12,'#bbdeed');block(7,18,73,5,'#c9e8f2');
  block(-6,0,98,12,'#eaf8fb');block(0,-7,88,14,'#f7fdff');
  block(12,-16,25,18,'#f7fdff');block(17,-21,15,6,'#f7fdff');
  block(34,-25,31,25,'#ffffff');block(41,-30,16,6,'#ffffff');
  block(62,-13,19,14,'#f7fdff');block(8,7,71,5,'#ffffff');
  c.restore();
}
export function sky(c,clock,par=0){
  const bg=c.createLinearGradient(0,0,0,640);
  bg.addColorStop(0,'#78c6ed');bg.addColorStop(.55,'#b3e1f4');bg.addColorStop(1,'#e2f4f4');
  c.fillStyle=bg;c.fillRect(0,0,960,640);
  // Warm pixel sun, kept outside the playable island.
  rect(c,53,42,64,48,'#fff3bb33');rect(c,61,34,48,64,'#fff3bb33');
  rect(c,67,43,36,44,'#ffe6a0');rect(c,62,49,46,32,'#ffe6a0');
  rect(c,70,47,27,31,'#fff1bb');rect(c,67,52,35,19,'#fff1bb');
  rect(c,82,21,4,10,'#fff7d5');rect(c,82,101,4,10,'#fff7d5');
  rect(c,37,64,10,4,'#fff7d5');rect(c,123,64,10,4,'#fff7d5');
  // Clouds drift with the clock and parallax against the moving camera.
  cloud(c,25+Math.sin(clock*.08)*19-par,220,1,.75);
  cloud(c,794+Math.sin(clock*.06+1)*23-par,147,1.4,.86);
  cloud(c,11+Math.sin(clock*.05+2)*24-par,514,1.8,.8);
  cloud(c,779+Math.sin(clock*.07+3)*22-par,447,1.7,.74);
  cloud(c,359+Math.sin(clock*.04)*30-par,616,1.4,.65);
}
export function fallTrail(c,x,base,age,color,zoom=1){
  // Particle positions are derived from elimination time, not frame rate or state mutation.
  if(age<0||age>.85)return;
  c.save();
  for(let i=0;i<7;i++){
    const elapsed=age-i*.035;
    if(elapsed<0)continue;
    c.globalAlpha=Math.max(0,(1-age/.85)*(1-i/10))*.65;
    const drift=((i*7)%11-5)*(2+age*5)*zoom;
    const y=base-13*zoom+Math.max(0,elapsed)*Math.max(0,elapsed)*150*zoom;
    const size=(i%3===0?4:2)*zoom;
    rect(c,x+drift,y,size,size+(i%2)*3*zoom,i%2?'#ffffff':color);
  }
  c.restore();
}
/* Lazy-loaded accessory images (hat01..hat17), shared by preview and game.
   HAT_DY fine-tunes a hat's vertical seat (positive = lower onto the head);
   HAT_FLIP mirrors a hat horizontally. */
const HAT_DY={17:4};
const HAT_FLIP=new Set([17]);
const hatImages=new Map();
export function hatImage(id){if(!id)return null;if(!hatImages.has(id)){const img=new Image();img.src='/accessories/hat'+String(id).padStart(2,'0')+'.webp';img.dy=HAT_DY[id]||0;img.flip=HAT_FLIP.has(id);hatImages.set(id,img);}return hatImages.get(id);}
export function sprite(c,x,y,color,scale=3,face=1,walk=0,ghost=false,hat=null){
  c.save();
  c.translate(Math.round(x),Math.round(y));
  c.scale(scale,scale);
  // Preserve the caller's fall fade; ghost opacity composes with it.
  c.globalAlpha*=ghost?.3:1;
  // Integer-pixel poses: 0 = resting/bounce, 1 = squashed, -1 = airborne.
  // Deform the drawn geometry rather than scaling fractional pixels.
  const air=walk<0,squash=walk>0;
  const half=air?8:squash?10:9,height=air?21:squash?15:18;
  const bottom=4,top=bottom-height,outline='#243a40';
  rect(c,-half+3,top,half*2-6,height,outline);
  rect(c,-half+1,top+1,half*2-2,height-2,outline);
  rect(c,-half,top+3,half*2,height-6,outline);
  rect(c,-half+3,top+1,half*2-6,height-2,color);
  rect(c,-half+2,top+2,half*2-4,height-4,color);
  rect(c,-half+1,top+4,half*2-2,height-8,color);
  // Translucent jelly: deep side, soft belly, curved glossy cap.
  rect(c,-half+2,top+5,3,height-10,'#203c382e');
  rect(c,-half+3,bottom-4,half*2-6,2,'#203c382e');
  rect(c,half-4,top+6,2,height-11,'#ffffff24');
  rect(c,-half+4,top+2,half*2-9,2,'#ffffff64');
  rect(c,-half+2,top+4,3,2,'#ffffff70');
  rect(c,-half+3,top+6,1,3,'#ffffff60');
  rect(c,half-6,top+3,3,1,'#fffff3');
  rect(c,half-4,top+4,2,2,'#fffff3');
  rect(c,-half+5,top+6,half*2-9,1,'#ffffff72');
  // Big outlined eyes, with pupils tracking the horizontal facing direction.
  const eyeY=top+(air?10:squash?6:8),shift=face<0?-1:1;
  for(const eyeX of [-5,2]){
    rect(c,eyeX+shift,eyeY,3,6,'#182c32');
    rect(c,eyeX-1+shift,eyeY+2,5,3,'#182c32');
    rect(c,eyeX+shift,eyeY+1,2,2,'#ffffff');
    rect(c,eyeX+2+shift,eyeY+4,1,1,'#bce9d0');
  }
  rect(c,-2+shift,eyeY+6,1,2,outline);
  rect(c,2+shift,eyeY+6,1,2,outline);
  rect(c,-1+shift,eyeY+8,3,1,outline);
  // Hat goes on TOP of the body so it reads as worn in front of the slime.
  if(hat&&hat.complete&&hat.naturalWidth){
    const hw=22,hhy=20,hatY=top-hhy+4+(hat.dy||0);
    if(hat.flip){
      c.save();c.translate(0,hatY+hhy/2);c.scale(-1,1);
      c.drawImage(hat,-hw/2,-hhy/2,hw,hhy);
      c.restore();
    }else c.drawImage(hat,-hw/2,hatY,hw,hhy);
  }
  c.restore();
}
/* One island tile: green → yellow (warning) → red (final second) → falls away. */
export function drawTile(c,px,py,size,left,clock,checker,seed){
  const falling=left<=0,drop=falling?left*left*210:0;const ty=py+drop;
  c.globalAlpha=falling?Math.max(0,1+left/.45):1;
  let color,light,inside,border;
  if(falling||left<=0.5){color='#dd3b2c';light='#ff9d8a';inside='#c22e20';border='#7c2018';}
  else if(left<=3){color='#f4d13c';light='#ffed9e';inside='#e2bb2c';border='#8a7420';}
  else{color=checker?'#93bc68':'#82ac60';light=checker?'#c0df8b':'#b2d682';inside=checker?'#a0c776':'#90ba6d';border='#4e754f';}
  if(left>0&&left<.32){const flash=Math.floor(clock*12)%2===0;color=flash?'#ff4a33':'#dd3b2c';light='#ffc4b0';}
  rect(c,px,ty,size-1,size-1,border);
  rect(c,px+1,ty+1,size-3,size-4,color);rect(c,px+2,ty+1,size-5,2,light);rect(c,px+2,ty+3,2,size-8,light);rect(c,px+6,ty+7,size-13,size-16,inside);rect(c,px+6,ty+size-5,size-9,2,'#00000017');
  if(left>3&&seed<3){rect(c,px+11,ty+14,2,5,'#638e4d');rect(c,px+14,ty+11,2,8,'#638e4d');rect(c,px+25,ty+25,3,2,'#d0e4a0');}
  c.globalAlpha=1;
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.previousPhase='';this.endedClock=0;this.lastClock=0;this.camX=null;this.camY=null;}
  draw(g,me,clock,preview=false,online=false,followId=null){
    const c=this.c;c.clearRect(0,0,960,640);
    const dt=Math.min(.1,Math.max(0,clock-(this.lastClock||clock)));this.lastClock=clock;
    const zoom=preview?1:CAM_ZOOM;
    sky(c,clock,this.camX===null?0:this.camX*.12);
    if(g.phase!==this.previousPhase){
      if(g.phase==='countdown'){this.positions.clear();this.camX=this.camY=null;}
      if(g.phase==='ended')this.endedClock=clock;
      this.previousPhase=g.phase;
    }
    // Finish visual falls after the authoritative game clock stops at round end.
    const effectTime=g.time+(g.phase==='ended'?Math.min(.9,Math.max(0,clock-this.endedClock)):0);
    const size=38*zoom;
    // Camera: full-map view in the lobby/preview; follow the local player (or an
    // explicit spectate target) at CAM_ZOOM magnification during play.
    let ox,oy;
    if(preview){ox=(960-g.cols*size)/2;oy=(640-g.rows*size)/2-3;this.camX=this.camY=null;}
    else{
      const t=cameraFor(g,me,size,960,640,64,followId);
      if(this.camX===null){this.camX=t.x;this.camY=t.y;}
      const k=Math.min(1,dt*6);
      this.camX+=(t.x-this.camX)*k;this.camY+=(t.y-this.camY)*k;
      ox=-this.camX;oy=-this.camY;
    }
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const i=y*g.cols+x,expiry=g.tiles[i],left=expiry===null?Infinity:expiry-effectTime;
      if(left<=-.45)continue;
      drawTile(c,ox+x*size,oy+y*size,size,left,clock,(x+y)%2===0,(x*31+y*47)%11);
    }
    [...g.players].sort((a,b)=>a.y-b.y).forEach(p=>{
      const idx=g.players.findIndex(q=>q.id===p.id),color=COLORS[p.color!=null?p.color:idx%8];
      let pos=this.positions.get(p.id)||{x:p.x,y:p.y};
      const blend=online?.4:1;
      pos={x:pos.x+(p.x-pos.x)*blend,y:pos.y+(p.y-pos.y)*blend};
      this.positions.set(p.id,pos);
      const px=ox+pos.x*size,base=oy+pos.y*size;let py=base;
      // Falling (either mid-fall or already eliminated) shares the same drop animation.
      const fallStart=p.fallAt||(p.eliminatedAt??g.time);
      if(!p.alive||p.fallAt){
        const age=effectTime-fallStart;
        fallTrail(c,px,base,age,color,zoom);
        if(age>.6)return;
        py+=age*age*240*zoom;c.globalAlpha=Math.max(0,1-age/.6);
      }
      const jumpHeight=p.jump>0&&!p.fallAt?Math.sin(p.jump/g.jumpDuration*Math.PI)*32*zoom:0;
      if(p.alive&&!p.fallAt){c.fillStyle='#18283e66';c.fillRect(Math.round(px-14*zoom),Math.round(base+5*zoom),28*zoom,7*zoom);}
      py-=jumpHeight;
      const walk=p.jump>0||p.fallAt?-1:preview?0:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,px,py,p.alive&&!p.fallAt?color:'#9aa3ad',2*zoom, p.face,walk,false,p.hat?hatImage(p.hat):null);
      c.globalAlpha=p.alive?1:c.globalAlpha;c.font=`bold ${10*zoom}px monospace`;c.textAlign='center';
      const text=p.id===me?'YOU':p.bot?p.name:p.name.slice(0,12);const width=c.measureText(text).width+12*zoom;
      c.fillStyle=p.id===me?'#efffdfee':'#ffffffee';c.fillRect(Math.round(px-width/2),Math.round(py-48*zoom),width,15*zoom);c.fillStyle=p.id===me?'#315d28':'#304f60';c.fillText(text,Math.round(px),Math.round(py-37*zoom));
      if(p.id===me){rect(c,px-3*zoom,py-28*zoom,6*zoom,3*zoom,'#d0ff95');rect(c,px-1*zoom,py-25*zoom,2*zoom,2*zoom,'#d0ff95');}c.globalAlpha=1;
    });
    if(preview){c.textAlign='center';c.fillStyle='#ffffffeb';c.fillRect(330,578,300,28);c.fillStyle='#365d70';c.font='10px monospace';c.fillText('READY WHEN YOU ARE.  MAKE YOUR MOVE.',480,596);}
    if(g.time>=45&&g.phase==='playing'){
      rect(c,350,15,260,27,'#734936');rect(c,352,17,256,23,'#fff0bc');
      c.fillStyle='#713e28';c.font='bold 11px monospace';c.textAlign='center';c.fillText('⚠ OUTER TILES ARE COLLAPSING',480,32);
    }
  }
}
