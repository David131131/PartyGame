// Hot Potato renderer — reuses the SkyWalker sky, tiles, slime and camera.
import {COLORS} from './potato.js';
import {cameraFor,sky,fallTrail,drawTile,sprite,hatImage} from './renderer.js';
const CAM_ZOOM=2;
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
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
    sky(c,clock,this.camX===null?0:this.camX*.12);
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
    // Solid arena floor (no decay here).
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      drawTile(c,ox+x*size,oy+y*size,size,Infinity,clock,(x+y)%2===0,(x*31+y*47)%11);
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
      if(p.alive){c.fillStyle='#18283e66';c.fillRect(Math.round(px-14*zoom),Math.round(base+5*zoom),28*zoom,7*zoom);}
      const walk=preview?0:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,px,py,p.alive?color:'#9aa3ad',2*zoom, p.face,walk,false,p.hat?hatImage(p.hat):null);
      c.globalAlpha=p.alive?1:c.globalAlpha;c.font=`bold ${10*zoom}px monospace`;c.textAlign='center';
      const text=p.id===me?'YOU':p.bot?p.name:p.name.slice(0,12);const width=c.measureText(text).width+12*zoom;
      c.fillStyle=p.id===me?'#efffdfee':'#ffffffee';c.fillRect(Math.round(px-width/2),Math.round(py-48*zoom),width,15*zoom);c.fillStyle=p.id===me?'#315d28':'#304f60';c.fillText(text,Math.round(px),Math.round(py-37*zoom));
      if(p.id===me){rect(c,px-3*zoom,py-28*zoom,6*zoom,3*zoom,'#d0ff95');rect(c,px-1*zoom,py-25*zoom,2*zoom,2*zoom,'#d0ff95');}
      // Bomb rides above the holder, flashing as the fuse burns.
      if(p.alive&&p.id===g.holder&&g.phase==='playing'){
        const flash=bombLeft<=3&&Math.floor(clock*10)%2===0;
        bombIcon(c,px,py-46*zoom,zoom,flash);
      }
      c.globalAlpha=1;
    });
    if(preview){c.textAlign='center';c.fillStyle='#ffffffeb';c.fillRect(330,578,300,28);c.fillStyle='#365d70';c.font='10px monospace';c.fillText('HOT POTATO · DON\'T BE HOLDING THE BOMB',480,596);}
    if(g.phase==='playing'&&holder&&holder.alive){
      rect(c,330,15,300,27,'#734936');rect(c,332,17,296,23,'#fff0bc');
      c.fillStyle='#713e28';c.font='bold 11px monospace';c.textAlign='center';
      c.fillText(`BOMB · ${holder.name.slice(0,12)} · ${Math.max(0,Math.ceil(bombLeft))}s`,480,32);
    }
  }
}
