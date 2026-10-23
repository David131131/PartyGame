// Sunset Bazaar — a pixel-built sandstone courtyard and a continuous raised
// turquoise terrace. World XY stays top-down; elevation only offsets drawing.
import {COLORS,elevationAt,tunnelCooldown} from './potato.js';
import {cameraFor,fallTrail,sprite,hatImage} from './renderer.js';
const CAM_ZOOM=2,RISE=.58;
const P={ink:'#553e4d',sand:'#d9a67e',gold:'#edbc78',stone:'#b97760',shade:'#855563',teal:'#398c91',darkTeal:'#2c6778'};
function rect(c,x,y,w,h,color){if(w<=0||h<=0)return;c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function poly(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.closePath();c.fill();}
function background(c,clock,par){
  const sky=c.createLinearGradient(0,0,0,640);sky.addColorStop(0,'#aa7790');sky.addColorStop(.58,'#edaf92');sky.addColorStop(1,'#f6d5ac');c.fillStyle=sky;c.fillRect(0,0,960,640);
  // Stepped sun and distant mesas, rather than a smooth 3D sky.
  rect(c,764,60,74,58,'#ffdca3');rect(c,773,51,56,76,'#ffdca3');rect(c,782,61,38,50,'#ffe8b8');
  for(let i=0;i<5;i++){const x=((i*257+clock*2-par*.07)%1300)-170;rect(c,x,45+i*24,103,5,'#f8c9b4');rect(c,x+25,39+i*24,58,7,'#f8c9b4');}
  for(let i=0;i<10;i++){
    const x=i*142-95-par*.035,h=46+(i*31)%87;
    poly(c,[[x,363],[x+18,363-h],[x+77,363-h],[x+99,363-h/2],[x+143,363]],'#b07c89');
    rect(c,x+23,363-h+5,49,7,'#cd9392');
  }
  poly(c,[[0,430],[158,361],[326,413],[485,363],[702,427],[874,363],[960,401],[960,640],[0,640]],'#c38b8c');
  poly(c,[[0,536],[234,457],[437,515],[649,450],[960,519],[960,640],[0,640]],'#dba593');
  for(let i=0;i<30;i++){const x=(i*107+39)%960,y=485+(i*37)%153;rect(c,x,y,12+(i%4)*6,2,'#efc4a3');}
}
function floorTile(c,x,y,s,kind,tx,ty){
  const even=(tx+ty)%2===0,seed=(tx*19+ty*31)%17;
  rect(c,x,y,s,s,kind==='paving'?'#c69575':'#cb9876');
  rect(c,x+1,y+1,s-2,s-2,kind==='paving'?(even?'#eed0a5':'#e6c197'):(even?'#deb18a':'#d9a77e'));
  if(kind==='paving'){
    rect(c,x+3,y+3,s-6,2,'#f9dfb4');rect(c,x+4,y+s-4,s-8,1,'#bd896c');
    if(tx===8&&ty===6)rect(c,x+s*.36,y+s*.36,s*.28,s*.28,'#c28671');
  }else{
    if(seed<6){rect(c,x+s*.21,y+s*.63,4,2,'#b98269');rect(c,x+s*.25,y+s*.59,2,2,'#f1cca1');}
    if(seed>11)rect(c,x+s*.65,y+s*.3,3,2,'#efc49a');
  }
}
function masonry(c,x,y,w,h,s){
  rect(c,x,y,w,h,P.shade);
  const row=Math.max(5,s*.18);
  for(let j=0;j<Math.ceil(h/row);j++){
    for(let i=-1;i<Math.ceil(w/(s*.62))+1;i++){
      const bx=x+i*s*.62+(j%2)*s*.31,by=y+j*row;
      const left=Math.max(x,bx+1),right=Math.min(x+w,bx+s*.62-1);
      rect(c,left,by+1,right-left,Math.min(row-2,y+h-by-1),j%2?'#ad705f':'#bd8069');
      rect(c,left,by+1,right-left,1,'#d59b79');
    }
  }
}
function terrace(c,g,ox,oy,s){
  const p=g.plateau,x=ox+p.x0*s,y=oy+p.y0*s,w=(p.x1-p.x0+1)*s,h=(p.y1-p.y0+1)*s,z=s*RISE;
  // A single cast shadow and cliff. Stair opening is left clear in the south face.
  rect(c,x+8,y+h-4,w+10,z*.37,'#754f5944');rect(c,x+w,y-z+12,11,h+z-9,'#754f5933');
  masonry(c,x,y+h-z,w,z,s);
  rect(c,x+w-5,y-z,5,h+z,'#754f5a');
  for(let ty=p.y0;ty<=p.y1;ty++)for(let tx=p.x0;tx<=p.x1;tx++){
    const px=ox+tx*s,py=oy+ty*s-z;
    rect(c,px,py,s,s,P.darkTeal);rect(c,px+1,py+1,s-2,s-2,(tx+ty)%2?'#4a9b9a':'#54a9a3');
    rect(c,px+3,py+2,s-6,2,'#83c8b4');rect(c,px+3,py+s-4,s-6,2,'#367c85');
    if(tx===(p.x0+p.x1)/2||ty===(p.y0+p.y1)/2){
      const m=s*.22;poly(c,[[px+s/2,py+m],[px+s-m,py+s/2],[px+s/2,py+s-m],[px+m,py+s/2]],'#cae1bc');
      poly(c,[[px+s/2,py+m+5],[px+s-m-5,py+s/2],[px+s/2,py+s-m-5],[px+m+5,py+s/2]],'#549b99');
    }
  }
  rect(c,x,y-z,w,3,'#f4ce90');rect(c,x,y+h-z-4,w,4,'#f4ce90');rect(c,x,y-z,3,h,'#f4ce90');rect(c,x+w-4,y-z,4,h,'#e5ad77');
  // Stair treads change altitude in the same direction as elevationAt().
  for(const stair of g.map?.stairs||[]){
    const px=ox+stair.x*s,py=oy+stair.y*s;
    // Erase the south cliff only inside this physical stair footprint.
    if(stair.dir==='south')rect(c,px,py+s-z,s,z,'#d8a67e');
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8,reverse=stair.dir==='south'||stair.dir==='east';
      const level=reverse?1-(a+b)/2:(a+b)/2,up=level*z;
      if(stair.dir==='north'||stair.dir==='south'){
        rect(c,px+2,py+a*s-up,s-4,s/8+z/8+1,'#a67561');
        rect(c,px+2,py+a*s-up,s-4,Math.max(2,s/8-1),i%2?'#ecd0a0':'#f5ddb1');
        rect(c,px+3,py+a*s-up,s-6,2,'#fff0c7');
      }else{
        rect(c,px+a*s,py-up,s/8+1,s,'#9d7769');
        rect(c,px+a*s,py-up,s/8-1,s-3,i%2?'#ecd0a0':'#f5ddb1');
        rect(c,px+a*s,py-up,2,s-4,'#fff0c7');
      }
    }
  }
}
function effectPad(c,x,y,s,clock){
  const inset=s*.08,px=x+inset,py=y+inset,w=s-inset*2;
  rect(c,px,py,w,w,'#b8863a');rect(c,px+2,py+2,w-4,w-4,'#f6d975');
  rect(c,px+4,py+3,w-8,3,'#fff5c5');rect(c,px+3,py+w-5,w-6,3,'#d9ac4d');
  const cx=x+s/2,cy=y+s/2,u=Math.max(1,s/19);
  for(const offset of [-5,1])for(let i=0;i<5;i++){
    rect(c,cx+(offset+i)*u,cy+(i-4)*u,2*u,2*u,'#8f6035');
    rect(c,cx+(offset+i)*u,cy+(4-i)*u,2*u,2*u,'#8f6035');
  }
  if(Math.floor(clock*3)%2===0){rect(c,px+4,py+w-10,3,3,'#fff9dc');rect(c,px+w-8,py+6,2,2,'#fff9dc');}
}
function tunnel(c,t,x,y,s,clock,cooldown=0){
  const color=cooldown>0?'#b7a8ae':t.pair==='A'?'#b9a1e7':'#e5a1b7',dark=cooldown>0?'#796874':t.pair==='A'?'#715c99':'#9e607b';
  const u=s/20;
  rect(c,x+3*u,y+16*u,16*u,3*u,'#62485844');
  rect(c,x+u,y+3*u,18*u,15*u,'#644954');rect(c,x+2*u,y+2*u,16*u,15*u,'#ebcfa5');
  rect(c,x+3*u,y+4*u,14*u,12*u,dark);rect(c,x+4*u,y+5*u,12*u,10*u,'#302a43');
  rect(c,x+4*u,y+5*u,12*u,2*u,'#181d2b');
  // Ladder descends into the dark hatch. The matching route is printed above it.
  for(const dx of [7,12])rect(c,x+dx*u,y+7*u,u,8*u,'#a88b83');
  for(let i=0;i<3;i++)rect(c,x+7*u,y+(8+i*2)*u,6*u,u,'#d2af94');
  rect(c,x+u,y+3*u,2*u,13*u,color);rect(c,x+17*u,y+3*u,2*u,13*u,color);
  rect(c,x+5*u,y-2*u,10*u,6*u,dark);rect(c,x+5*u+1,y-2*u+1,10*u-2,6*u-2,color);
  c.fillStyle='#342a45';c.font=`bold ${Math.max(9,s*.22)}px monospace`;c.textAlign='center';c.fillText(t.id,Math.round(x+s/2),Math.round(y+2.7*u));
  if(cooldown>0){
    rect(c,x+4*u,y+8*u,12*u,3*u,'#b78e72');rect(c,x+4*u,y+12*u,12*u,2*u,'#a27b6a');
    rect(c,x+4*u,y+17*u,12*u,5*u,'#4d3b4f');c.fillStyle='#fff0cf';c.font=`bold ${Math.max(9,s*.19)}px monospace`;c.fillText(cooldown.toFixed(1)+'s',Math.round(x+s/2),Math.round(y+20.7*u));
  }else if(Math.floor(clock*3)%2===0){rect(c,x+2*u,y+3*u,2*u,2*u,'#fff2de');rect(c,x+16*u,y+14*u,2*u,2*u,'#fff2de');}
}
function tunnelFlash(c,x,y,s,age){
  if(age<0||age>.4)return;
  c.save();c.globalAlpha=(1-age/.4)*.8;
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4,r=s*(.17+age*.6);
    rect(c,x+Math.cos(angle)*r,y+Math.sin(angle)*r-6,s*.06,s*.06,i%2?'#fff0c8':'#bc9ee8');
  }
  c.restore();
}
function obstacle(c,x,y,s,kind,clock,seed){
  const rim=kind==='rampart',parapet=kind==='parapet';
  const h=s*(rim?.6:parapet?.32:.48),pad=parapet?2:4;
  const bx=x+pad,by=y+s*.18,bw=s-pad*2,bh=s*.73;
  rect(c,bx+7,by+bh-1,bw+5,9,'#62435544');
  if(kind==='crate'){
    // Tall front, narrow right face, and a recessed lid with chunky braces.
    rect(c,bx,by-h,bw,bh+h,'#654348');rect(c,bx+2,by-h+2,bw-4,bh-3,'#e1a977');
    rect(c,bx+2,by+bh-h,bw-4,h-2,'#b97755');
    rect(c,bx+bw-8,by-h+2,7,bh+h-4,'#8f5648');
    for(let j=1;j<4;j++)rect(c,bx+4,by-h+j*bh/4,bw-12,2,'#ba7d58');
    rect(c,bx+4,by-h+4,bw-12,4,'#f8d09a');
    rect(c,bx+4,by+bh-h+3,4,h-7,'#e6b383');rect(c,bx+bw-15,by+bh-h+3,4,h-7,'#e6b383');
    for(let i=0;i<6;i++){const d=i/6;rect(c,bx+9+d*(bw-26),by+bh-h+5+d*(h-16),Math.max(3,s*.07),3,'#f2c48f');}
    for(const dx of [7,bw-19])rect(c,bx+dx,by+bh-7,3,3,'#66434a');
    if(seed%3===0){rect(c,bx+9,by-h+10,bw-24,9,'#508e98');rect(c,bx+12,by-h+10,bw-30,2,'#8ec9b8');}
  }else{
    masonry(c,bx,by+bh-h,bw,h,s);rect(c,bx+bw-6,by-h,6,bh+h,'#845666');
    rect(c,bx,by-h,bw,bh,parapet?'#e8bc87':'#dda37e');rect(c,bx+2,by-h+2,bw-9,bh-6,parapet?'#f8dfab':'#efd0a1');
    rect(c,bx+2,by-h+2,bw-9,3,'#fff0c6');rect(c,bx,by+bh-h-3,bw,4,'#bd8466');
    if(rim){
      for(const dx of [2,bw*.67]){rect(c,bx+dx,by-h-6,bw*.27,10,'#b77d69');rect(c,bx+dx+1,by-h-7,bw*.27-2,3,'#f6d7a4');}
      if(seed%5===0){
        const fx=bx+bw*.5,fy=by-h-10;
        rect(c,fx,fy-29,3,33,'#684858');
        const sway=Math.floor(Math.sin(clock*2+seed)*2);
        poly(c,[[fx+3,fy-27],[fx+25,fy-24+sway],[fx+25,fy-7+sway],[fx+3,fy-10]],seed%2?'#4b8f99':'#b7576d');rect(c,fx+4,fy-25,3,16,'#f0c58e');
      }
    }else{
      rect(c,bx+4,by-h+4,6,bh-9,'#f7d69d');rect(c,bx+bw-12,by-h+4,5,bh-9,'#b98067');
    }
  }
}
function bombIcon(c,x,y,z,flash){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(z,z);
  rect(c,-7,-4,14,11,flash?'#fc765b':'#3a3349');rect(c,-5,-6,10,15,flash?'#fc765b':'#3a3349');
  rect(c,-5,-3,3,3,'#9498ae');rect(c,2,3,3,3,'#221f34');rect(c,-2,-9,5,4,'#a88970');
  rect(c,0,-14,2,5,'#785446');rect(c,1,-17,3,4,flash?'#fff2bd':'#ffc35e');rect(c,5,-17,3,2,'#ffe5a3');c.restore();
}
function drawPlayer(c,g,p,me,pos,ox,oy,s,zoom,clock,effectTime,preview){
  const idx=g.players.findIndex(q=>q.id===p.id),color=COLORS[p.color??idx%8];
  const px=ox+pos.x*s,base=oy+pos.y*s-elevationAt(g,pos.x,pos.y)*s*RISE;
  let py=base;
  c.save();
  if(!p.alive){
    const age=effectTime-(p.eliminatedAt??g.time);fallTrail(c,px,base,age,color,zoom);
    if(age>.6){c.restore();return;}py+=age*age*240*zoom;c.globalAlpha=Math.max(0,1-age/.6);
  }else{
    rect(c,px-13*zoom,base+5*zoom,26*zoom,5*zoom,'#47394a44');rect(c,px-9*zoom,base+3*zoom,18*zoom,8*zoom,'#47394a33');
    if(p.id===g.holder&&g.phase==='playing'){
      const pulse=Math.floor(clock*5)%2;rect(c,px-19*zoom,base+8*zoom,38*zoom,2*zoom,pulse?'#fff0bd':'#ff976d');
    }
  }
  if(p.alive&&p.dashLeft>0){
    for(let i=3;i>=1;i--){c.save();c.globalAlpha=.12+(3-i)*.06;const distance=i*12*zoom;sprite(c,px-p.dashX*distance,py-p.dashY*distance,color,2*zoom,p.face,0,true,null,p.skin,clock);c.restore();}
    rect(c,px-p.dashX*26*zoom-2*zoom,base-p.dashY*26*zoom,5*zoom,2*zoom,'#fff6bd');
  }
  if(p.jump>0)py-=Math.sin(p.jump/g.jumpDuration*Math.PI)*32*zoom;
  const walk=p.jump>0?-1:preview?0:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
  sprite(c,px,py,p.alive?color:'#9aa3ad',2*zoom,p.face,walk,false,hatImage(p.hat),p.skin,clock);
  c.font=`bold ${10*zoom}px monospace`;c.textAlign='center';
  const text=p.id===me?'YOU':p.name.slice(0,12),width=c.measureText(text).width+12*zoom;
  rect(c,px-width/2,py-48*zoom,width,15*zoom,p.id===me?'#efffdfee':'#fff5e6ee');
  c.fillStyle=p.id===me?'#315d28':'#553e4d';c.fillText(text,Math.round(px),Math.round(py-37*zoom));
  if(p.id===me&&p.alive&&p.boostUntil>g.time){
    const label='BOOST '+Math.max(0,p.boostUntil-g.time).toFixed(1)+'s';c.font=`bold ${8*zoom}px monospace`;
    const tw=c.measureText(label).width+8*zoom;rect(c,px-tw/2,base+16*zoom,tw,12*zoom,'#fff0a9');c.fillStyle=P.ink;c.fillText(label,px,base+25*zoom);
  }
  if(p.id===me){rect(c,px-3*zoom,py-28*zoom,6*zoom,3*zoom,'#d0ff95');rect(c,px-zoom,py-25*zoom,2*zoom,2*zoom,'#d0ff95');}
  if(p.alive&&p.id===g.holder&&g.phase==='playing')bombIcon(c,px+24*zoom,py-27*zoom,zoom,g.bombAt-g.time<=3&&Math.floor(clock*10)%2===0);
  c.restore();
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.previousPhase='';this.endedClock=0;this.lastClock=0;this.camX=null;this.camY=null;this.followKey=null;}
  draw(g,me,clock,preview=false,online=false,followId=null){
    const c=this.c,dt=Math.min(.1,Math.max(0,clock-(this.lastClock||clock)));this.lastClock=clock;
    if(g.phase!==this.previousPhase){if(g.phase==='countdown'){this.positions.clear();this.camX=this.camY=null;this.followKey=null;}if(g.phase==='ended')this.endedClock=clock;this.previousPhase=g.phase;}
    const effectTime=g.time+(g.phase==='ended'?Math.min(.9,Math.max(0,clock-this.endedClock)):0),zoom=preview?Math.min(1,500/(g.rows*38),790/(g.cols*38)):CAM_ZOOM,s=38*zoom;
    const focus=g.players.find(p=>p.id===(followId||me)&&p.alive)||g.players.find(p=>p.alive);
    const followKey=focus?focus.id+':'+focus.teleportedAt:null;
    if(this.followKey!==null&&this.followKey!==followKey)this.camX=this.camY=null;
    this.followKey=followKey;
    background(c,clock,this.camX||0);
    let ox,oy;
    if(preview){ox=(960-g.cols*s)/2;oy=(640-g.rows*s)/2+4;this.camX=this.camY=null;}
    else{
      const target=cameraFor(g,me,s,960,640,64,followId);
      if(this.camX===null){this.camX=target.x;this.camY=target.y;}
      const k=Math.min(1,dt*6);this.camX+=(target.x-this.camX)*k;this.camY+=(target.y-this.camY)*k;ox=-this.camX;oy=-this.camY;
    }
    // The entire courtyard sits on a thick foundation above the desert.
    const w=g.cols*s,h=g.rows*s;
    rect(c,ox+16,oy+h+10,w+5,s*.33,'#62485833');masonry(c,ox,oy+h,w,s*.32,s);rect(c,ox,oy+h-3,w,4,'#f6c792');
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const px=ox+x*s,py=oy+y*s;if(px+s<0||py+s<0||px>960||py>640)continue;
      floorTile(c,px,py,s,g.map?.surfaces[y][x]||'sandstone',x,y);
    }
    terrace(c,g,ox,oy,s);
    for(const pad of g.map?.pads||[])effectPad(c,ox+pad.x*s,oy+pad.y*s-elevationAt(g,pad.x+.5,pad.y+.5)*s*RISE,s,clock);
    for(const t of g.map?.tunnels||[])tunnel(c,t,ox+t.x*s,oy+t.y*s,s,clock,tunnelCooldown(g,t));
    for(const p of g.players){
      if(p.teleportedAt===null||!p.alive)continue;
      const age=g.time-p.teleportedAt;
      if(p.tunnelFrom)tunnelFlash(c,ox+p.tunnelFrom.x*s,oy+p.tunnelFrom.y*s,s,age);
      tunnelFlash(c,ox+p.x*s,oy+p.y*s,s,age);
    }
    const queue=[];
    const obstacles=g.map?.obstacles||[];
    for(const o of obstacles){
      const px=ox+o.x*s,py=oy+o.y*s-(g.map?.heights[o.y][o.x]||0)*s*RISE;
      if(px+s<0||py+s*2<0||px>960||py-s>640)continue;
      // Keep the followed slime readable when it passes behind a tall wall.
      const occludes=focus&&focus.x>o.x-.1&&focus.x<o.x+1.1&&focus.y<o.y+.94&&focus.y>o.y-.85;
      queue.push({depth:o.y+.94,draw:()=>{c.save();if(occludes)c.globalAlpha=.5;obstacle(c,px,py,s,o.kind,clock,o.x*7+o.y*11);c.restore();}});
    }
    for(const p of g.players){
      let pos=this.positions.get(p.id)||{x:p.x,y:p.y,teleportedAt:p.teleportedAt};const blend=online?.4:1;
      if(pos.teleportedAt!==p.teleportedAt)pos={x:p.x,y:p.y,teleportedAt:p.teleportedAt};
      pos={x:pos.x+(p.x-pos.x)*blend,y:pos.y+(p.y-pos.y)*blend,teleportedAt:p.teleportedAt};this.positions.set(p.id,pos);
      queue.push({depth:pos.y+(p.jump>0?.95:0),draw:()=>drawPlayer(c,g,p,me,pos,ox,oy,s,zoom,clock,effectTime,preview)});
    }
    queue.sort((a,b)=>a.depth-b.depth);for(const job of queue)job.draw();
    const holder=g.players.find(p=>p.id===g.holder&&p.alive);
    if(preview){
      rect(c,281,16,398,42,'#553e4d');rect(c,284,19,392,36,'#fff0cf');c.textAlign='center';c.fillStyle=P.ink;c.font='bold 15px monospace';c.fillText('SUNSET BAZAAR',480,42);
      rect(c,222,594,516,28,'#553e4d');rect(c,225,597,510,22,'#fff0cf');c.fillStyle=P.ink;c.font='bold 10px monospace';c.fillText('GOLD = BOOST +2s · A1 ↔ A2 · B1 ↔ B2 · TUNNEL: BOMB ONLY',480,612);
    }
    if(g.phase==='playing'&&holder){
      const left=Math.max(0,g.bombAt-g.time),urgent=left<=3;
      rect(c,300,12,360,47,P.ink);rect(c,303,15,354,36,urgent?'#ffdbb6':'#fff0cf');
      bombIcon(c,322,34,1,urgent&&Math.floor(clock*10)%2===0);c.fillStyle=P.ink;c.font='bold 13px monospace';c.textAlign='center';
      c.fillText(`BOMB · ${holder.name.slice(0,12)} · ${Math.ceil(left)}s · 1.2x`,488,38);
      rect(c,303,52,354,4,'#916270');rect(c,303,52,354*Math.min(1,left/g.bombTime),4,urgent?'#ff785e':'#e5b86e');
    }
    if(g.phase==='playing'){
      rect(c,202,601,556,25,P.ink);rect(c,205,604,550,19,'#fff0cf');c.fillStyle=P.ink;c.font='bold 10px monospace';c.textAlign='center';c.fillText('SPACE JUMP · E PASS · SHIFT DASH ×2 · F TUNNEL (BOMB ONLY)',480,617);
    }
  }
}
