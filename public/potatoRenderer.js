// Hot Potato renderer — a warm sunset arena with a raised plateau, crates and
// a rocky rim. Reuses the shared slime sprite, hats and follow camera.
import {COLORS} from './potato.js';
import {cameraFor,fallTrail,sprite,hatImage} from './renderer.js';
const CAM_ZOOM=2;
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
/* Sunset sky: warm gradient, low sun, a few soft clouds. */
function sunsetSky(c,clock,par=0){
  const skyGrad=c.createLinearGradient(0,0,0,640);
  skyGrad.addColorStop(0,'#ff9d4f');skyGrad.addColorStop(.45,'#ffc882');skyGrad.addColorStop(1,'#ffe6b8');
  c.fillStyle=skyGrad;c.fillRect(0,0,960,640);
  c.fillStyle='#fff3d6';c.beginPath();c.arc(780+par,112,58,0,Math.PI*2);c.fill();
  c.globalAlpha=.5;
  const drift=(clock*4+par)%1200;
  for(let i=0;i<4;i++){
    const cx=((i*310+drift)%1200)-140,cy=58+i*38;
    rect(c,cx,cy,92,14,'#ffe9c4');rect(c,cx+16,cy-9,58,10,'#ffe9c4');
  }
  c.globalAlpha=1;
}
/* One floor tile of the lower level: warm sand checker. */
function sandTile(c,px,py,size,checker,seed){
  rect(c,px,py,size-1,size-1,'#a8834f');
  rect(c,px+1,py+1,size-3,size-4,checker?'#e0bd7e':'#d8b372');
  rect(c,px+2,py+1,size-5,2,checker?'#f0d69c':'#ead092');
  rect(c,px+6,py+7,size-13,size-16,checker?'#e6ca94':'#dfc28a');
  if(seed<3){rect(c,px+11,py+14,2,5,'#b8925c');rect(c,px+14,py+11,2,8,'#b8925c');rect(c,px+25,py+25,3,2,'#f2dcab');}
}
/* A raised plateau tile: lighter top slab with a clearly darker cliff side. */
function plateauTile(c,px,py,size,stair){
  const side=Math.max(9,Math.round(size*.24));
  rect(c,px,py+size-side,size-1,side,'#6f5330');                  // south cliff face
  rect(c,px+size-side,py,side,size-1,'#6f5330');                  // east cliff face
  rect(c,px+1,py+size-side,size-3,1,'#8a6a3c');                   // face top light
  rect(c,px+size-side,py+1,1,size-3,'#8a6a3c');
  rect(c,px,py,size-side+1,size-side+1,'#7c5c33');                // slab border
  rect(c,px+1,py+1,size-side-1,size-side-1,stair?'#d4b283':'#f3e3bd');
  rect(c,px+2,py+1,size-side-3,2,'#fff1d0');
  if(stair){rect(c,px+4,py+size-side,size-9,5,'#dfbe8b');rect(c,px+4,py+size-side+1,size-9,2,'#c7a26a');rect(c,px+5,py+size-side+3,size-11,1,'#b8925c');}
  else{rect(c,px+5,py+6,size-side-9,size-side-15,'#ead7ab');}
}
/* A wooden crate obstacle: dark outline, plank lines and a cross brace. */
function crate(c,px,py,size){
  rect(c,px+2,py+3,size-4,size-4,'#43290f');
  rect(c,px,py,size-2,size-2,'#7c4f28');
  rect(c,px+1,py+1,size-4,size-5,'#b57a40');
  rect(c,px+2,py+1,size-6,2,'#e2a35e');
  rect(c,px+2,py+size-4,size-6,2,'#5e3a1a');
  rect(c,px+3,py+5,size-8,2,'#5e3a1a');rect(c,px+3,py+9,size-8,2,'#5e3a1a');
  rect(c,px+5,py+3,2,size-9,'#5e3a1a');rect(c,px+9,py+3,2,size-9,'#5e3a1a');
  for(let i=0;i<3;i++){rect(c,px+4+i*3,py+7+i*2,2,2,'#6b3f1d');rect(c,px+11-i*3,py+7+i*2,2,2,'#6b3f1d');}
}
/* The rocky rim around the arena. */
function rock(c,px,py,size){
  rect(c,px,py,size-1,size-1,'#4f4133');
  rect(c,px+1,py+1,size-3,size-4,'#8d7a60');
  rect(c,px+2,py+1,size-5,2,'#b7a27e');
  rect(c,px+4,py+6,size-9,size-10,'#6f5f4a');
  rect(c,px+7,py+4,3,2,'#5a4c3c');rect(c,px+13,py+12,3,2,'#5a4c3c');
}
function bombIcon(c,x,y,s,flash){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(s,s);
  rect(c,-5,-2,10,9,'#20242e');
  rect(c,-3,-4,6,4,'#20242e');
  rect(c,-2,2,4,2,'#3c4250');
  rect(c,-1,-1,2,2,'#596070');
  rect(c,1,-10,2,6,'#6d4a2f');
  rect(c,0,-13,4,3,flash?'#ffd54a':'#ff8f3c');
  c.restore();
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.previousPhase='';this.endedClock=0;this.lastClock=0;this.camX=null;this.camY=null;}
  draw(g,me,clock,preview=false,online=false,followId=null){
    const c=this.c;c.clearRect(0,0,960,640);
    const dt=Math.min(.1,Math.max(0,clock-(this.lastClock||clock)));this.lastClock=clock;
    const zoom=preview?1:CAM_ZOOM;
    sunsetSky(c,clock,this.camX===null?0:this.camX*.08);
    if(g.phase!==this.previousPhase){
      if(g.phase==='countdown'){this.positions.clear();this.camX=this.camY=null;}
      if(g.phase==='ended')this.endedClock=clock;
      this.previousPhase=g.phase;
    }
    const effectTime=g.time+(g.phase==='ended'?Math.min(.9,Math.max(0,clock-this.endedClock)):0);
    const size=38*zoom;
    let ox,oy;
    if(preview){ox=(960-g.cols*size)/2;oy=(640-g.rows*size)/2-3;this.camX=this.camY=null;}
    else{
      const t=cameraFor(g,me,size,960,640,64,followId);
      if(this.camX===null){this.camX=t.x;this.camY=t.y;}
      const k=Math.min(1,dt*6);
      this.camX+=(t.x-this.camX)*k;this.camY+=(t.y-this.camY)*k;
      ox=-this.camX;oy=-this.camY;
    }
    const pl=g.plateau||{x0:6,y0:4,x1:10,y1:8};
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const px=ox+x*size,py=oy+y*size;
      if(g.walls[y][x]){
        const onPlateauEdge=x>=pl.x0&&x<=pl.x1&&y>=pl.y0&&y<=pl.y1;
        if(onPlateauEdge)plateauTile(c,px,py,size,false);
        else if(x===0||y===0||x===g.cols-1||y===g.rows-1)rock(c,px,py,size);
        else crate(c,px,py,size);
      }else if(x>=pl.x0&&x<=pl.x1&&y>=pl.y0&&y<=pl.y1){
        const stair=(x===8&&y===4)||(x===8&&y===8)||(x===6&&y===6)||(x===10&&y===6);
        plateauTile(c,px,py,size,stair);
      }else sandTile(c,px,py,size,(x+y)%2===0,(x*31+y*47)%11);
    }
    // Cast shadows from the raised plateau onto the sand below it so the
    // height difference reads clearly.
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const px=ox+x*size,py=oy+y*size;
      const underSouth=x>=pl.x0&&x<=pl.x1&&y-1>=pl.y0&&y-1<=pl.y1;
      const underEast=y>=pl.y0&&y<=pl.y1&&x-1>=pl.x0&&x-1<=pl.x1;
      if(!g.walls[y][x]&&underSouth&&!(x>=pl.x0&&x<=pl.x1&&y>=pl.y0&&y<=pl.y1)){c.globalAlpha=.28;rect(c,px,py,size-1,5,'#5a3a1e');c.globalAlpha=1;}
      if(!g.walls[y][x]&&underEast&&!(x>=pl.x0&&x<=pl.x1&&y>=pl.y0&&y<=pl.y1)){c.globalAlpha=.2;rect(c,px,py,5,size-1,'#5a3a1e');c.globalAlpha=1;}
    }
    const holder=g.players.find(p=>p.id===g.holder);
    const bombLeft=holder?(g.bombAt-g.time):null;
    [...g.players].sort((a,b)=>a.y-b.y).forEach(p=>{
      const idx=g.players.findIndex(q=>q.id===p.id),color=COLORS[p.color!=null?p.color:idx%8];
      let pos=this.positions.get(p.id)||{x:p.x,y:p.y};
      const blend=online?.4:1;
      pos={x:pos.x+(p.x-pos.x)*blend,y:pos.y+(p.y-pos.y)*blend};
      this.positions.set(p.id,pos);
      const px=ox+pos.x*size,base=oy+pos.y*size;let py=base;
      if(!p.alive){
        const age=effectTime-(p.eliminatedAt??g.time);
        fallTrail(c,px,base,age,color,zoom);
        if(age>.6)return;
        py+=age*age*240*zoom;c.globalAlpha=Math.max(0,1-age/.6);
      }
      if(p.alive){c.fillStyle='#5a341266';c.fillRect(Math.round(px-14*zoom),Math.round(base+5*zoom),28*zoom,7*zoom);}
      if(p.jump>0)py-=Math.sin(p.jump/g.jumpDuration*Math.PI)*32*zoom;
      const walk=p.jump>0?-1:preview?0:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,px,py,p.alive?color:'#9aa3ad',2*zoom, p.face,walk,false,p.hat?hatImage(p.hat):null);
      c.globalAlpha=p.alive?1:c.globalAlpha;c.font=`bold ${10*zoom}px monospace`;c.textAlign='center';
      const text=p.id===me?'YOU':p.bot?p.name:p.name.slice(0,12);const width=c.measureText(text).width+12*zoom;
      c.fillStyle=p.id===me?'#efffdfee':'#ffffffee';c.fillRect(Math.round(px-width/2),Math.round(py-48*zoom),width,15*zoom);c.fillStyle=p.id===me?'#315d28':'#304f60';c.fillText(text,Math.round(px),Math.round(py-37*zoom));
      if(p.id===me){rect(c,px-3*zoom,py-28*zoom,6*zoom,3*zoom,'#d0ff95');rect(c,px-1*zoom,py-25*zoom,2*zoom,2*zoom,'#d0ff95');}
      if(p.alive&&p.id===g.holder&&g.phase==='playing'){
        const flash=bombLeft<=3&&Math.floor(clock*10)%2===0;
        bombIcon(c,px,py-46*zoom,zoom,flash);
      }
      c.globalAlpha=1;
    });
    if(preview){c.textAlign='center';c.fillStyle='#fffffff0';c.fillRect(330,578,300,28);c.fillStyle='#8a5a30';c.font='10px monospace';c.fillText('HOT POTATO · DON\'T BE HOLDING THE BOMB',480,596);}
    if(g.phase==='playing'&&holder&&holder.alive){
      rect(c,330,15,300,27,'#734936');rect(c,332,17,296,23,'#fff0bc');
      c.fillStyle='#713e28';c.font='bold 11px monospace';c.textAlign='center';
      c.fillText(`BOMB · ${holder.name.slice(0,12)} · ${Math.max(0,Math.ceil(bombLeft))}s`,480,32);
    }
    if(g.phase==='playing'){
      rect(c,310,601,340,23,'#5a3412');rect(c,312,603,336,19,'#ffe9c4');
      c.fillStyle='#5a3412';c.font='bold 10px monospace';c.textAlign='center';
      c.fillText('SPACE = JUMP OVER THINGS · E = PASS',480,617);
    }
  }
}
