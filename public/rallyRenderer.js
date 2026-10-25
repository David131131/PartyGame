import {TRACK,COLORS,standings,angleDelta} from './rally.js';
import {pointAt,nearestRoad,roadWidthAt,gridSlot} from './rallyTrack.js';
import {sprite,hatImage} from './renderer.js';
import {drawPartyPanel,partyFont} from './partyUI.js';
import {createKartModel,kartPolygons,kartVertex} from './rallyKart.js';
const kartModels=new Map();
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,t,x,y,size=16,color='#60406b',align='center')=>{c.font=partyFont(size,size>23);c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y);};
// Track the nose rather than the velocity: a sideways drift must not steer the
// camera away from the driver's view. Wrap angles along the shortest turn.
export function followCamera(previous,player,dt){
  if(!previous)return {x:player.x,y:player.y,angle:player.angle};
  const elapsed=Math.max(0,Math.min(.05,dt)),position=1-Math.exp(-14*elapsed),turn=1-Math.exp(-9*elapsed);
  return {x:previous.x+(player.x-previous.x)*position,y:previous.y+(player.y-previous.y)*position,
    angle:previous.angle+angleDelta(previous.angle,player.angle)*turn};
}
// A low, heading-following camera over the same flat 2D simulation. The road
// uses a small nearest-sampled scanline buffer; upright objects use this exact
// projection too, so apparent contact and world collision positions agree.
export function perspectiveView(camera,w,h){
  const fx=Math.cos(camera.angle),fy=Math.sin(camera.angle),behind=500;
  return {w,h,fx,fy,rx:-fy,ry:fx,x:camera.x-fx*behind,y:camera.y-fy*behind,
    horizon:h*.17,height:290,focal:h*.56*behind/290,near:120};
}
export function projectPoint(view,x,y,height=0){
  const dx=x-view.x,dy=y-view.y,depth=dx*view.fx+dy*view.fy;
  if(depth<=view.near)return null;
  const side=dx*view.rx+dy*view.ry,scale=view.focal/depth;
  return {x:view.w/2+side*scale,y:view.horizon+(view.height-height)*scale,scale,depth,side};
}
function path(c){c.beginPath();TRACK.samples.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();}
function ribbon(c,width,color,dash=[]){path(c);c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.setLineDash(dash);c.stroke();c.setLineDash([]);}
function roadShape(c,padding,color){
  c.beginPath();
  for(const [side,points] of [[1,TRACK.samples],[-1,[...TRACK.samples].reverse()]]){
    points.forEach((p,i)=>{const half=roadWidthAt(p.s)/2+padding,x=p.x-p.ty*half*side,y=p.y+p.tx*half*side;
      if(side===1&&i===0)c.moveTo(x,y);else c.lineTo(x,y);});
  }
  c.closePath();c.fillStyle=color;c.fill();
}
function tree(c,x,y,size=1,pink=false){
  // Layered pixel canopy: dark base clump, two lighter tiers, a warm highlight
  // patch and side clumps. Blossom trees get petals instead of leaf highlights.
  const dark=pink?'#a85f8c':'#4f8155',mid=pink?'#c47ba4':'#649a5f',light=pink?'#e3a6bd':'#8ab86e',hi=pink?'#f7d0d9':'#b6d992';
  c.save();c.translate(x,y);c.scale(size,size);
  rect(c,-40,14,80,18,'#3f633b33');
  rect(c,-16,24,12,8,'#7d5f4f');rect(c,4,24,12,8,'#7d5f4f');
  rect(c,-8,-6,16,42,'#8a6a58');rect(c,-3,-6,8,36,'#bb9a72');
  rect(c,-36,-46,72,52,dark);
  rect(c,-30,-58,60,66,mid);
  rect(c,-21,-66,42,66,light);
  rect(c,-31,-30,13,20,mid);rect(c,20,-32,15,22,mid);
  rect(c,-24,-52,17,16,hi);rect(c,-6,-63,20,10,hi);
  if(pink){
    for(let i=0;i<7;i++)rect(c,-30+(i*13)%58,-58+(i*17)%46,4,4,'#fbe4ea');
    rect(c,22,-24,10,6,'#e8b8c8');
  }else{
    rect(c,23,-22,11,7,'#79a565');
    for(let i=0;i<5;i++)rect(c,-28+(i*15)%56,-44+(i*13)%34,3,3,'#c6e2a0');
  }
  c.restore();
}
function buildScenery(){
  const canvas=document.createElement('canvas');canvas.width=TRACK.width/2;canvas.height=TRACK.height/2;
  const c=canvas.getContext('2d'),props=[];c.scale(.5,.5);c.imageSmoothingEnabled=false;
  rect(c,0,0,TRACK.width,TRACK.height,'#9fc781');
  let seed=7123;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<6500;i++){
    const x=random()*TRACK.width,y=random()*TRACK.height;
    rect(c,x,y,6+Math.floor(random()*8),3,['#abd18a','#92bc79','#b1d591','#a1c584'][i%4]);
  }
  // Flower beds, shrubs and stones scattered over the lawn. Painted into the
  // ground texture so they cost nothing per frame.
  for(let i=0;i<260;i++){
    const x=random()*TRACK.width,y=random()*TRACK.height,near=nearestRoad(x,y);
    if(near.distance<near.width/2+70)continue;
    const petals=['#f6b8c5','#f2d181','#d9b7ee','#c7e7a3','#f4a6a0'][i%5];
    for(let k=0;k<6;k++)rect(c,x+random()*30-15,y+random()*20-10,3,3,k%2?petals:'#fff7e2');
    rect(c,x-2,y+1,2,5,'#7aa363');
  }
  for(let i=0;i<150;i++){
    const x=random()*TRACK.width,y=random()*TRACK.height,near=nearestRoad(x,y);
    if(near.distance<near.width/2+95)continue;
    const tone=i%3==0?'#5f8f5b':i%3==1?'#6fa364':'#8bb96f',wide=18+Math.floor(random()*16);
    rect(c,x-wide/2,y,wide,wide*.55,tone);rect(c,x-wide/2+4,y-4,wide-8,8,tone);
    rect(c,x-wide/2+4,y+2,wide-8,3,'#a6cb80');
  }
  for(let i=0;i<110;i++){
    const x=random()*TRACK.width,y=random()*TRACK.height,near=nearestRoad(x,y);
    if(near.distance<near.width/2+80)continue;
    const wide=8+Math.floor(random()*12);
    rect(c,x-wide/2,y-wide*.35,wide,wide*.6,'#8e8f92');rect(c,x-wide/2+2,y-wide*.35-2,wide-4,4,'#b6b7b8');
  }
  // A shallow garden pool in the inner island, safely outside the race route.
  rect(c,1730,1050,340,230,'#7b9f70');rect(c,1742,1040,315,230,'#dce2b0');
  rect(c,1754,1051,290,205,'#83c5c5');rect(c,1772,1063,254,180,'#9bd9d0');
  for(let i=0;i<14;i++)rect(c,1778+(i*43)%225,1075+(i*29)%150,28,5,'#c0e8d6');
  for(let i=0;i<10;i++){
    const x=1786+(i*61)%250,y=1090+(i*47)%140,size=9+(i%3)*3;
    rect(c,x,y,size,size*.72,i%2?'#8fc77a':'#a3d489');
    rect(c,x+2,y+1,size*.32,size*.24,'#c6e6a2');
    if(i%3===0)rect(c,x+size*.55,y-size*.18,4,4,'#f6b8c5');
  }
  roadShape(c,89,'#6c965e');roadShape(c,81,'#d5dfad');roadShape(c,73,'#b4d48d');roadShape(c,13,'#fff4d1');
  for(let i=0;i<TRACK.samples.length;i++){
    const a=TRACK.samples[i],b=TRACK.samples[(i+1)%TRACK.samples.length];if(Math.floor(a.s/32)%2)continue;
    for(const side of [-1,1]){
      const points=[[a,3],[b,3],[b,12],[a,12]].map(([p,pad])=>{const half=roadWidthAt(p.s)/2+pad;return {x:p.x-p.ty*half*side,y:p.y+p.tx*half*side};});
      c.beginPath();points.forEach((p,j)=>j?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle='#d3899a';c.fill();
    }
  }
  roadShape(c,0,'#c6b8a3');roadShape(c,-5,'#d5c6ad');ribbon(c,3,'#f7e7bd',[26,48]);
  for(let i=0;i<1400;i++){
    const at=pointAt(random()*TRACK.length),side=(random()-.5)*(at.width-25);
    rect(c,at.x-at.ty*side,at.y+at.tx*side,3+random()*6,2,i%2?'#c2b39d':'#e0d1b9');
  }
  // Four starting lanes, two painted rows and a long clear launch straight.
  for(const lane of [-TRACK.gridSpacing,TRACK.gridSpacing]){
    c.beginPath();for(let s=-430;s<=680;s+=20){const p=pointAt(s),x=p.x-p.ty*lane,y=p.y+p.tx*lane;if(s===-430)c.moveTo(x,y);else c.lineTo(x,y);}
    c.strokeStyle='#f7e7bd';c.lineWidth=2;c.setLineDash([18,26]);c.stroke();c.setLineDash([]);
  }
  for(let i=0;i<8;i++){
    const slot=gridSlot(i,8);c.save();c.translate(slot.x,slot.y);c.rotate(slot.angle);
    c.strokeStyle='#fff2cc';c.lineWidth=3;c.strokeRect(-48,-34,96,68);c.restore();
  }
  // Route arrows face the actual race direction, including the S and hairpins.
  for(let s=330;s<TRACK.length;s+=480){
    const at=pointAt(s);c.save();c.translate(at.x,at.y);c.rotate(at.angle);
    for(const dx of [-14,12]){c.beginPath();c.moveTo(dx-10,-19);c.lineTo(dx+7,0);c.lineTo(dx-10,19);c.strokeStyle='#f9f0d8';c.lineWidth=7;c.stroke();}
    c.restore();
  }
  // The checkered start line runs across every driving lane.
  const start=pointAt(0);c.save();c.translate(start.x,start.y);c.rotate(start.angle);
  for(let col=0;col<3;col++)for(let row=0;row<TRACK.startWidth/16;row++)rect(c,col*16-24,row*16-TRACK.startWidth/2,16,16,(row+col)%2?'#6b4d70':'#fff9dc');
  c.restore();
  const clearOfRoad=(x,y,pad)=>nearestRoad(x,y).distance>nearestRoad(x,y).width/2+pad&&!(x>1700&&x<2110&&y>990&&y<1320);
  const addTree=(x,y,size,pink)=>{
    if(!clearOfRoad(x,y,120))return;
    props.push({kind:'tree',x,y,size,pink});
    for(let j=0;j<5;j++){rect(c,x-58+j*26,y+33,5,8,'#6a9a65');rect(c,x-60+j*26,y+27,11,7,j%2?'#f4d58d':'#eed0dc');}
    if(pink)rect(c,x-30,y+39,46,4,'#e9c7d6');
  };
  // Dense lawn trees plus little groves so the park reads as planted, not noise.
  for(let i=0;i<330;i++){
    const x=65+random()*(TRACK.width-130),y=90+random()*(TRACK.height-180);
    addTree(x,y,.6+random()*.55,i%5===0);
  }
  for(let i=0;i<16;i++){
    const gx=180+random()*(TRACK.width-360),gy=180+random()*(TRACK.height-360);
    if(!clearOfRoad(gx,gy,190))continue;
    const count=4+Math.floor(random()*4),pink=i%3===0;
    for(let j=0;j<count;j++){
      const a=random()*Math.PI*2,d=26+random()*72;
      addTree(gx+Math.cos(a)*d,gy+Math.sin(a)*d,.62+random()*.5,pink&&j%2===0);
    }
  }
  // Blossom avenue along the opening straight.
  for(let s=520;s<1500;s+=95){
    const at=pointAt(s);
    for(const side of [-1,1]){
      const off=TRACK.startWidth/2+70+((s-520)%190===0?18:0);
      addTree(at.x-at.ty*off*side,at.y+at.tx*off*side,.72+((s/95)%3)*.08,true);
    }
  }
  for(const b of TRACK.bumpers)props.push({kind:'tire',...b});
  const board=(x,y,label,sub)=>props.push({kind:'board',x,y,label,sub});
  board(2100,2810,'NITRO STRAIGHT','FOUR WIDE · OPEN IT UP');board(2930,1120,'JELLY HAIRPINS','BRAKE · DRIFT · RELEASE');
  board(1050,1060,'BLOSSOM S','LINK YOUR TURNS');
  // Grandstands, seats and crowd:
  // two big stands flanking the start straight, plus one small stand at the
  // hairpins and slimes leaning on the boards around the park.
  const standAt=(s,side,distance)=>{
    const at=pointAt(s),off=TRACK.startWidth/2+distance;
    const x=at.x-at.ty*off*side,y=at.y+at.tx*off*side;
    if(nearestRoad(x,y).distance<nearestRoad(x,y).width/2+60)return;
    props.push({kind:'stand',x,y,seed:props.length,small:false});
    return {x,y};
  };
  standAt(150,-1,170);standAt(150,1,170);standAt(620,1,150);
  props.push({kind:'stand',x:2310,y:1690,seed:97,small:true});
  for(const side of [-1,1]){
    const at=pointAt(90),off=TRACK.startWidth/2+46;
    props.push({kind:'flag',x:at.x-at.ty*off*side,y:at.y+at.tx*off*side});
  }
  // Lamps down the start straight and near the stands.
  for(let s=40;s<1200;s+=180){
    for(const side of [-1,1]){
      const at=pointAt(s),off=TRACK.startWidth/2+34;
      props.push({kind:'lamp',x:at.x-at.ty*off*side,y:at.y+at.tx*off*side});
    }
  }
  // Balloon bunches behind the stands.
  for(const [bx,by] of [[900,2760],[1180,2760],[2240,1660],[2460,1640]]){
    props.push({kind:'balloon',x:bx,y:by,seed:bx+by});
  }
  // Garden details: mushroom rings, park benches and flower pots.
  for(let i=0;i<34;i++){
    const x=80+random()*(TRACK.width-160),y=120+random()*(TRACK.height-240);
    if(nearestRoad(x,y).distance<nearestRoad(x,y).width/2+90)continue;
    props.push({kind:'shroom',x,y,size:.8+random()*.7});
  }
  for(const [bx,by] of [[1640,1230],[2250,1300],[880,2540],[1320,2600],[2520,1780],[1180,1520]]){
    props.push({kind:'bench',x:bx,y:by});
  }
  for(const [px,py] of [[980,2700],[1060,2700],[2260,1600],[2340,1600],[2440,1600]]){
    props.push({kind:'pot',x:px,y:py});
  }
  // Slime spectators near boards, the pool and the start line.
  const watchers=[[2100,2740,1],[2100,2690,4],[2930,1180,5],[2930,1080,2],[1050,1000,3],[1050,1110,6],[1690,1150,0],[2140,1210,7]];
  for(const [x,y,color] of watchers)props.push({kind:'spectator',x,y,color,seed:x+y});
  return {canvas,pixels:c.getImageData(0,0,canvas.width,canvas.height).data,props};
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.scenery=null;this.game=null;this.camera=null;this.marks=[];this.lastMark=0;this.lastClock=0;this.clock=0;this.groundCanvas=null;}
  backdrop(view){
    const c=this.c,{w,h,horizon}=view,sky=c.createLinearGradient(0,0,0,horizon+12);
    sky.addColorStop(0,'#83cce8');sky.addColorStop(1,'#e5f0d7');c.fillStyle=sky;c.fillRect(0,0,w,h);
    // Soft stepped hills give a stable horizon while the track turns below it.
    for(let layer=0;layer<2;layer++){
      const step=24,base=horizon-8+layer*9;
      for(let x=0;x<w;x+=step){
        const peak=8+Math.sin(x*.009+this.camera.angle*.6+layer)*12+Math.sin(x*.022+layer)*5;
        rect(c,x,base-peak,step,horizon-base+peak+12,layer?'#b5d2ad':'#c7dfc2');
      }
    }
    rect(c,0,horizon,w,h-horizon,'#b8d29c');
    rect(c,w*.56,18,38,24,'#fff2b8');rect(c,w*.56+7,12,24,36,'#fff2b8');
    for(const [x,y,size] of [[w*.3,25,1],[w*.73,35,.75]]){
      rect(c,x,y,105*size,15*size,'#f2fbef');rect(c,x+16*size,y-9*size,65*size,24*size,'#f2fbef');
    }
  }
  ground(view){
    const width=512,height=Math.ceil(view.h*width/view.w);
    if(!this.groundCanvas){this.groundCanvas=document.createElement('canvas');this.groundContext=this.groundCanvas.getContext('2d');}
    if(this.groundCanvas.width!==width||this.groundCanvas.height!==height){
      this.groundCanvas.width=width;this.groundCanvas.height=height;this.groundFrame=this.groundContext.createImageData(width,height);
    }
    const pixels=this.groundFrame.data,source=this.scenery.pixels,textureW=this.scenery.canvas.width,textureH=this.scenery.canvas.height;
    const start=Math.max(0,Math.floor(view.horizon*height/view.h-.5)+1);
    for(let row=start;row<height;row++){
      const screenY=(row+.5)*view.h/height,depth=view.focal*view.height/(screenY-view.horizon),scale=view.focal/depth;
      const across=view.w/width/scale,dx=view.rx*across,dy=view.ry*across;
      let x=view.x+view.fx*depth+view.rx*(-view.w/2+view.w/width*.5)/scale;
      let y=view.y+view.fy*depth+view.ry*(-view.w/2+view.w/width*.5)/scale;
      const fog=Math.max(0,Math.min(.85,(depth-1100)/3300)),clear=1-fog;
      for(let col=0,index=row*width*4;col<width;col++,index+=4,x+=dx,y+=dy){
        const tx=Math.floor(x*.5),ty=Math.floor(y*.5),inside=tx>=0&&ty>=0&&tx<textureW&&ty<textureH,at=(ty*textureW+tx)*4;
        pixels[index]=(inside?source[at]:159)*clear+220*fog;
        pixels[index+1]=(inside?source[at+1]:199)*clear+233*fog;
        pixels[index+2]=(inside?source[at+2]:129)*clear+199*fog;pixels[index+3]=255;
      }
    }
    this.groundContext.putImageData(this.groundFrame,0,0);this.c.drawImage(this.groundCanvas,0,0,view.w,view.h);
  }
  floorTransform(c,at,view,offset=0){
    c.transform(at.scale,0,at.side*at.scale/at.depth,view.height*at.scale/at.depth,at.x,at.y+offset*at.scale);
  }
  prop(c,prop,at){
    c.save();c.translate(at.x,at.y);c.scale(at.scale,at.scale);
    if(prop.kind==='tree')tree(c,0,-8,prop.size,prop.pink);
    if(prop.kind==='tire'){
      rect(c,-28,-8,56,12,'#506e5540');rect(c,-28,-45,56,45,'#604d65');rect(c,-23,-50,46,44,'#807587');
      rect(c,-19,-46,38,29,'#e6d9b9');rect(c,-10,-40,20,17,'#64556c');rect(c,-8,-37,16,9,'#9d92a0');
    }
    if(prop.kind==='board'){
      rect(c,-5,-90,10,90,'#896b68');drawPartyPanel(c,-100,-128,200,62,'panel',9);
      text(c,prop.label,0,-101,21);text(c,prop.sub,0,-80,12,'#977483');
    }
    if(prop.kind==='spectator'){
      const bob=Math.sin((this.clock||0)*3.2+(prop.seed||0))*.9;
      rect(c,-27,-38,54,38,'#876489');rect(c,-27,-44,54,11,'#bd9bc0');
      sprite(c,0,-45+bob,COLORS[prop.color],1.8,1,0);
      if((prop.seed||0)%3===0)sprite(c,0,-72+bob,COLORS[prop.color],1.5,1,0,false,hatImage(3));
    }
    if(prop.kind==='stand'){
      // Tiered bleacher: striped awning, back wall, planks with back rails and
      // rows of sitting slimes (some in hats) bobbing to the beat.
      const rows=prop.small?2:3,seats=prop.small?5:8,clock=this.clock||0,seatW=seats*30;
      rect(c,-seatW/2-14,-rows*20-30,seatW+28,rows*20+26,'#a88fb4');
      rect(c,-seatW/2-14,-rows*20-30,seatW+28,7,'#8e7699');
      for(let i=0;i<10;i++){
        const ax=-seatW/2-22+i*((seatW+44)/10);
        rect(c,ax,-rows*20-46,(seatW+44)/10,13,i%2?'#f0b6c6':'#fff4db');
      }
      rect(c,-seatW/2-24,-rows*20-54,seatW+48,8,'#7a6887');
      rect(c,-seatW/2-20,-rows*20-54,6,rows*20+50,'#7a6887');rect(c,seatW/2+14,-rows*20-54,6,rows*20+50,'#7a6887');
      for(let row=0;row<rows;row++){
        const lift=row*20+12,y=-lift;
        rect(c,-seatW/2-8,y-9,seatW+16,10,'#cbb9d4');
        rect(c,-seatW/2-8,y+1,seatW+16,4,'#8d7a9b');
        rect(c,-seatW/2-8,y-30,seatW+16,4,'#b09cbb');
        for(let seat=0;seat<seats;seat++){
          const sx=-seatW/2+15+seat*30,bob=Math.sin(clock*3.4+row*1.7+seat*.9)*.8;
          const color=COLORS[(row*3+seat)%8];
          sprite(c,sx,y-7+bob,color,1.3,1,0);
          if((row*2+seat)%3===0)sprite(c,sx,y-30+bob,color,1.05,1,0,false,hatImage([1,3,5,9,13][(row+seat)%5]));
        }
      }
    }
    if(prop.kind==='shroom'){
      const size=prop.size||1;
      rect(c,-6*size,-2,12*size,4,'#6f8a5f');
      rect(c,-5*size,-18*size,10*size,18*size,'#f2e6cf');
      rect(c,-16*size,-30*size,32*size,15*size,'#d46a76');
      rect(c,-12*size,-34*size,24*size,7*size,'#e07d88');
      rect(c,-9*size,-31*size,5*size,4*size,'#fff2e6');rect(c,3*size,-27*size,4*size,3*size,'#fff2e6');
    }
    if(prop.kind==='bench'){
      rect(c,-52,-4,104,6,'#6f8a5f');
      rect(c,-48,-14,96,8,'#b3805f');rect(c,-48,-24,96,8,'#c99472');rect(c,-48,-34,96,7,'#b3805f');
      rect(c,-44,-14,6,10,'#8a6a5b');rect(c,38,-14,6,10,'#8a6a5b');
      rect(c,-44,-26,6,14,'#8a6a5b');rect(c,38,-26,6,14,'#8a6a5b');
    }
    if(prop.kind==='pot'){
      rect(c,-12,-2,24,6,'#c07a5a');rect(c,-10,-14,20,13,'#d98e6b');
      rect(c,-9,-16,18,4,'#8a6a5b');
      rect(c,-8,-30,6,15,'#6fa364');rect(c,1,-26,6,12,'#7fb56f');
      rect(c,-11,-34,7,7,'#f6b8c5');rect(c,4,-30,6,6,'#f2d181');
    }
    if(prop.kind==='lamp'){
      rect(c,-3,-86,6,86,'#7d6b80');rect(c,-13,-100,26,14,'#f6e6a8');rect(c,-17,-104,34,6,'#8d7a9b');
      rect(c,-9,-96,18,8,'#fff3c9');
    }
    if(prop.kind==='balloon'){
      const palette=['#e89ab7','#f2ce81','#a4d77f','#a8cfd5','#c09bd1'],t=this.clock||0;
      rect(c,-40,-4,80,6,'#6f8a5f');
      for(let i=0;i<5;i++){
        const bx=-34+i*17+Math.sin(t*1.6+i)*2.4,by=-104-Math.sin(t*2.1+i*1.3)*5;
        rect(c,bx,-2,2,84,'#8a7a8e');
        rect(c,bx-11,by+4,23,20,palette[i%palette.length]);
        rect(c,bx-8,by,17,26,palette[i%palette.length]);
        rect(c,bx-5,by+3,7,8,'#ffffff6b');
        rect(c,bx-2,by+26,5,5,'#6d5f71');
      }
    }
    c.restore();
  }
  kart(c,p,clock,g,at,view){
    const color=COLORS[p.color??0],boost=p.boostLeft>0||p.miniBoost>0;
    const facing=p.angle-this.camera.angle-Math.PI/2;
    c.save();this.floorTransform(c,at,view,3);c.rotate(facing);rect(c,-36,-28,76,58,'#5b5b4938');c.restore();
    if(!kartModels.has(color))kartModels.set(color,createKartModel(color));
    const model=kartModels.get(color),options={boost,spin:(p.progress||0)/11,steer:Math.max(-.45,Math.min(.45,-p.slip*.85)),flameScale:1+Math.sin(clock*49)*.16};
    const driverWorld=kartVertex({position:model.driver},[0,0,0],p,{},model.scale);
    const driver=projectPoint(view,driverWorld.x,driverWorld.y,driverWorld.z);
    const polygons=kartPolygons(model,p,view,options);
    // Treat the existing slime as a billboard inside the actual 3D cockpit.
    // Nearer seat/wing faces cover it correctly, rather than pasting it on top.
    if(driver)polygons.push({driver,depth:driver.depth});
    polygons.sort((a,b)=>b.depth-a.depth);
    c.save();c.lineJoin='round';c.lineWidth=Math.max(.45,Math.min(1,at.scale*.65));
    for(const polygon of polygons){
      if(polygon.driver){
        c.save();c.translate(driver.x,driver.y);c.scale(driver.scale,driver.scale);c.rotate(Math.max(-.18,Math.min(.18,p.slip*.3)));
        sprite(c,0,0,color,2.1,Math.cos(facing)<-.2?-1:1,p.drifting?1:0,false,hatImage(p.hat),p.skin,clock);c.restore();
      }else{
        c.beginPath();polygon.points.forEach((point,i)=>i?c.lineTo(point.x,point.y):c.moveTo(point.x,point.y));c.closePath();
        c.fillStyle=polygon.color;c.fill();
        if(at.scale>.5){c.strokeStyle=polygon.color;c.stroke();}
      }
    }
    c.restore();
    if(p.drifting){
      const tone=p.driftCharge>1.25?'#c09bff':p.driftCharge>.4?'#ffce76':'#fff1be';
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const spark=kartVertex({position:[-25-i*9,side*29,3+i%2*4]},[0,0,0],p,{},model.scale);
        const point=projectPoint(view,spark.x,spark.y,spark.z);if(point)rect(c,point.x,point.y,4*point.scale,4*point.scale,tone);
      }
    }
    const hitAge=g.time-p.hitAt;
    if(hitAge>=0&&hitAge<.35)for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9,d=35+hitAge*130;
      rect(c,at.x+Math.cos(a)*d*at.scale,at.y-20*at.scale+Math.sin(a)*d*at.scale,6*at.scale,6*at.scale,i%2?'#fff5c4':'#f1b386');
    }
  }
  minimap(g,me,w,h){
    const c=this.c,small=h<470,mw=small?143:193,mh=small?108:147,x=w-mw-16,y=16;
    drawPartyPanel(c,x,y,mw,mh,'panel',12);
    const scale=Math.min((mw-22)/TRACK.width,(mh-22)/TRACK.height),ox=x+mw/2-TRACK.width*scale/2,oy=y+mh/2-TRACK.height*scale/2;
    c.save();c.translate(ox,oy);c.scale(scale,scale);roadShape(c,0,'#b4b78d');roadShape(c,-35,'#e5d9b4');
    const start=pointAt(0);c.save();c.translate(start.x,start.y);c.rotate(start.angle);rect(c,-22,-TRACK.startWidth/2,44,TRACK.startWidth,'#785189');c.restore();
    for(const p of [...g.players.filter(p=>p.id!==me),...g.players.filter(p=>p.id===me)]){
      if(p.id===me){
        c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.beginPath();c.moveTo(10/scale,0);c.lineTo(-7/scale,-6/scale);c.lineTo(-4/scale,0);c.lineTo(-7/scale,6/scale);c.closePath();
        c.fillStyle=COLORS[p.color??0];c.strokeStyle='#fffbed';c.lineWidth=2/scale;c.stroke();c.fill();c.restore();
      }else{
        const size=6/scale;rect(c,p.x-size/2-1/scale,p.y-size/2-1/scale,size+2/scale,size+2/scale,'#fffbed');rect(c,p.x-size/2,p.y-size/2,size,size,COLORS[p.color??0]);
      }
    }
    c.restore();
  }
  draw(g,me,clock,following=me){
    const c=this.c,box=this.canvas.getBoundingClientRect(),w=1280,h=Math.max(300,Math.round(w*box.height/Math.max(1,box.width)));
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    c.imageSmoothingEnabled=false;this.scenery??=buildScenery();
    if(this.game!==g){this.game=g;this.camera=null;this.following=null;this.marks=[];this.lastMark=0;}
    const self=g.players.find(p=>p.id===following)||g.players.find(p=>p.id===me)||g.players[0],dt=Math.min(.05,clock-this.lastClock);this.lastClock=clock;
    // Cut directly to a new driver; smoothing across the island would sweep
    // the camera through scenery. Normal chase smoothing resumes immediately.
    if(this.following!==self.id){this.following=self.id;this.camera=null;}
    this.camera=followCamera(this.camera,self,dt);this.clock=clock;
    const view=perspectiveView(this.camera,w,h),viewRotation=-this.camera.angle-Math.PI/2;
    this.backdrop(view);
    c.save();
    const age=g.time-self.hitAt,shake=age>=0&&age<.25?(1-age/.25)*6:0;
    c.translate(Math.sin(clock*89)*shake,Math.cos(clock*107)*shake);
    this.ground(view);
    if(g.phase==='playing'&&g.time-this.lastMark>.035){
      this.lastMark=g.time;
      for(const p of g.players)if(p.drifting||p.offroad&&p.speed>100){
        for(const side of [-1,1])this.marks.push({x:p.x-Math.cos(p.angle)*24-Math.sin(p.angle)*side*23,y:p.y-Math.sin(p.angle)*24+Math.cos(p.angle)*side*23,angle:p.angle,at:g.time,grass:p.offroad});
      }
    }
    this.marks=this.marks.filter(m=>g.time-m.at<7).slice(-1600);
    for(const m of this.marks){
      const at=projectPoint(view,m.x,m.y);if(!at||at.y>h+20||at.x<0||at.x>w)continue;
      c.save();c.globalAlpha=(1-(g.time-m.at)/7)*.3;this.floorTransform(c,at,view);c.rotate(m.angle+viewRotation);rect(c,-6,-3,14,6,m.grass?'#e8dbad':'#655d64');c.restore();
    }
    const selfAt=projectPoint(view,self.x,self.y);
    const objects=[...this.scenery.props.map(prop=>({prop})),...g.players.map(player=>({player}))]
      .map(object=>({...object,at:projectPoint(view,(object.prop||object.player).x,(object.prop||object.player).y)}))
      .filter(({at})=>at&&at.depth<6500&&at.scale<4&&at.x> -220*at.scale&&at.x<w+220*at.scale&&at.y<h+160*at.scale)
      .sort((a,b)=>b.at.depth-a.at.depth);
    for(const {prop,player:p,at} of objects){
      c.save();c.globalAlpha=1-Math.max(0,Math.min(.7,(at.depth-1500)/4500));
      if(prop){
        // Foreground foliage must not hide the local kart on a tight bend.
        if(prop.kind==='tree'&&selfAt&&at.depth<selfAt.depth&&Math.abs(at.x-selfAt.x)<85*at.scale)c.globalAlpha*=.35;
        this.prop(c,prop,at);
      }else{
        this.kart(c,p,clock,g,at,view);
        if(at.depth<1500){
          const label=p.id===me?'YOU':p.name.slice(0,10),size=Math.max(12,Math.min(17,15*at.scale)),width=size*6.4,y=at.y-90*at.scale;
          drawPartyPanel(c,at.x-width/2,y,width,size+10,'panel',6);text(c,label,at.x,y+size+2,size,p.id===self.id?'#536e38':'#785f84');
        }
      }
      c.restore();
    }
    c.restore();
    this.minimap(g,self.id,w,h);
    const list=standings(g),place=list.findIndex(p=>p.id===self.id)+1;
    drawPartyPanel(c,16,16,150,99,'panel',12);text(c,String(place).padStart(2,'0'),66,67,42,'#75438a');text(c,'/ '+g.players.length,121,66,21,'#9a849d');text(c,'LAP '+self.lap+' / '+g.laps,91,95,17);
    if(h>460){
      drawPartyPanel(c,16,128,150,128,'panel',11);
      list.forEach((p,i)=>{rect(c,29,146+i*27,8,8,COLORS[p.color??i]);text(c,(i+1)+'. '+(p.id===me?'YOU':p.name.slice(0,9)),46,155+i*27,15,p.id===self.id?'#536e38':'#8a718c','left');});
    }
    const near=nearestRoad(self.x,self.y),wrong=self.speed>100&&Math.abs(angleDelta(self.angle,Math.atan2(near.ty,near.tx)))>2.1;
    const notice=self.finishTime!==null?'ALL CARS FINISHED · RESULTS SOON':wrong?'WRONG WAY · TURN AROUND':self.offroad?'GRASS SLOWS YOU DOWN':self.boostLeft>0?'NITRO!':self.drifting?(self.driftCharge>=.4?'RELEASE SHIFT FOR MINI TURBO':'HOLD YOUR DRIFT'):g.time-self.driftAwardAt<1.2?'DRIFT BONUS +'+Math.round(self.driftAward)+' NITRO':null;
    if(notice&&g.phase==='playing'){
      const width=notice.length*9+35;drawPartyPanel(c,w/2-width/2,h-48,width,33,'panel',8);text(c,notice,w/2,h-26,16,self.boostLeft>0?'#6c60ad':'#805e83');
    }
    if(g.phase==='countdown'||g.phase==='playing'&&g.time<.7){
      const value=g.phase==='countdown'?String(Math.max(1,Math.ceil(-g.time))):'GO!';
      c.font=partyFont(110,true);c.textAlign='center';c.lineWidth=9;c.strokeStyle='#fff4d5';c.strokeText(value,w/2,h/2+32);c.fillStyle='#74478c';c.fillText(value,w/2,h/2+32);
    }
  }
}
