import {placeLabel} from './scoring.js';
import {COLORS,CHECKPOINTS,standings,assistInteraction} from './scramble.js';
import {DECKS,HAZARDS,ASSIST_SWITCHES,STAGES,deckAt,floorAt} from './scrambleCourse.js';
import {sprite,hatImage} from './renderer.js';
import {drawPartyPanel,partyFont} from './partyUI.js';
import {drawMechanism,drawConveyor} from './scrambleMechanisms.js';
const INK='#634272',PALETTES=[['#c5dda0','#f4f0ce','#8daf82'],['#ceb9e0','#efe1ef','#977bb2'],['#a6d4d9','#def0e8','#719eae'],['#edcca2','#fff0cf','#b99985']];
const STONE=[
  ['#b8c0ca','#dfe4e8','#929eac','#758190'],
  ['#bcbac8','#e3e0e8','#9c98ac','#7e788e'],
  ['#afbfc9','#dbe4e8','#8e9fac','#6f8190'],
  ['#c4bfb9','#e8e3db','#a49b94','#867e79']
];
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,s,x,y,size=16,color=INK,align='center')=>{c.font=partyFont(size,size>=20);c.textAlign=align;c.fillStyle=color;c.fillText(s,Math.round(x),Math.round(y));};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function mix(a,b,k){if(!/^#[\da-f]{6}$/i.test(a))return a;return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');}
function shade(color,k){return mix(color,k<1?'#263144':'#fff9df',k<1?1-k:Math.min(.5,k-1));}
const V=(x,y,z)=>({x,y,z});
export function cameraFor(g,me,w,h,followId=null,previous=null,dt=0){
  const p=g.players.find(p=>p.id===followId)||g.players.find(p=>p.id===me)||g.players[0];
  const round=g.networkRoundKey??g,reset=!previous||previous.round!==round||previous.id!==p.id||previous.respawn!==p.respawnSerial||previous.w!==w||previous.h!==h;
  const elapsed=Number.isFinite(dt)?clamp(dt,0,.1):0,k=reset?1:1-Math.exp(-12*elapsed);
  return {x:reset?p.x:previous.x+(p.x-previous.x)*k,y:reset?p.y:previous.y+(p.y-previous.y)*k,
    id:p.id,respawn:p.respawnSerial,round,w,h};
}
// Raise the chase eye and lower the horizon together: more of each landing is
// visible, while the slime keeps its close, lower-screen framing and scale.
export function perspectiveView(camera,w,h){return {x:camera.x-6.8,y:camera.y,height:4.8,w,h,focal:h*.98,horizon:h*.07,near:.45,far:64};}
export function projectPoint(view,x,y,z=0){
  const depth=x-view.x;if(depth<view.near-1e-7||depth>view.far+1e-7)return null;const scale=view.focal/Math.max(view.near,depth);
  return {x:view.w/2+(y-view.y)*scale,y:view.horizon+(view.height-z)*scale,scale,depth};
}
export function clipFace(points,view){
  let out=points;
  for(const [plane,sign] of [[view.x+view.near,1],[view.x+view.far,-1]]){
    const result=[];
    for(let i=0;i<out.length;i++){
      const a=out[i],b=out[(i+1)%out.length],ai=(a.x-plane)*sign>=0,bi=(b.x-plane)*sign>=0;
      if(ai)result.push(a);if(ai!==bi){const t=(plane-a.x)/(b.x-a.x);result.push(V(plane,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t));}
    }
    out=result;if(out.length<3)return [];
  }
  return out;
}
function normal(points){const [a,b,c]=points,u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[c.x-a.x,c.y-a.y,c.z-a.z];return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];}
const fogColors=new Map();
function fogColor(color,amount){
  const bucket=Math.round(amount*32),key=color+':'+bucket;
  if(!fogColors.has(key)){if(fogColors.size>8192)fogColors.clear();fogColors.set(key,mix(color,'#c7e3ec',bucket/32));}
  return fogColors.get(key);
}
function geometryFace(points,color,{lit=false,stroke=false,double=false,bias=0}={}){
  const center=points.reduce((a,p)=>V(a.x+p.x/points.length,a.y+p.y/points.length,a.z+p.z/points.length),V(0,0,0)),n=normal(points);
  if(lit){const length=Math.hypot(...n)||1;color=shade(color,.68+.3*Math.max(0,(-n[0]*.5-n[1]*.35+n[2]*.8)/length));}
  return {points,color,stroke,double,bias,center,n,minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x))};
}
class Scene{
  constructor(view,meshCache=null){this.view=view;this.faces=[];this.alpha=1;this.meshCache=meshCache;}
  face(points,color,options={}){this.submit(geometryFace(points,color,options));}
  submit(f,x=0,y=0,z=0){
    const {n,center}=f,v=this.view,cx=center.x+x,cy=center.y+y,near=v.x+v.near,far=v.x+v.far;
    if(f.maxX+x<near||f.minX+x>far||!f.double&&n[0]*(v.x-cx)+n[1]*(v.y-cy)+n[2]*(v.height-center.z-z)<0)return;
    let points=f.points,projected,depth=cx-v.x;
    if(f.minX+x>=near&&f.maxX+x<=far)projected=points.map(p=>projectPoint(v,p.x+x,p.y+y,p.z+z));
    else{
      points=clipFace(points.map(p=>V(p.x+x,p.y+y,p.z+z)),v);if(points.length<3)return;
      projected=points.map(p=>projectPoint(v,p.x,p.y,p.z));depth=points.reduce((s,p)=>s+(p.x-v.x)/points.length,0);
    }
    if(projected.every(p=>p.x< -60)||projected.every(p=>p.x>v.w+60)||projected.every(p=>p.y< -80)||projected.every(p=>p.y>v.h+120))return;
    const color=fogColor(f.color,clamp((cx-v.x-22)/65,0,.52));
    this.faces.push({points:projected,color,stroke:f.stroke,alpha:this.alpha,depth:depth+f.bias});
  }
  cached(key,build,x=0,y=0,z=0){
    let geometry=this.meshCache?.get(key);
    if(!geometry){const mesh=new Geometry();build(mesh);geometry=mesh.geometry;this.meshCache?.set(key,geometry);}
    for(const f of geometry)this.submit(f,x,y,z);
  }
  box(x,y,z,w,d,h,color,{top=true,stroke=false,transform=null}={}){
    const p=(a,b,c)=>transform?transform(V(a,b,c)):V(a,b,c),o={lit:true,stroke};
    this.face([p(x,y,z),p(x,y,z+h),p(x,y+d,z+h),p(x,y+d,z)],color,o);
    this.face([p(x+w,y,z),p(x+w,y+d,z),p(x+w,y+d,z+h),p(x+w,y,z+h)],color,o);
    this.face([p(x,y,z),p(x+w,y,z),p(x+w,y,z+h),p(x,y,z+h)],color,o);
    this.face([p(x,y+d,z),p(x,y+d,z+h),p(x+w,y+d,z+h),p(x+w,y+d,z)],color,o);
    if(top)this.face([p(x,y,z+h),p(x+w,y,z+h),p(x+w,y+d,z+h),p(x,y+d,z+h)],color,o);
  }
  ground(x,y,w,h,color,z=.015){this.face([V(x,y,z),V(x+w,y,z),V(x+w,y+h,z),V(x,y+h,z)],color);}
  beam(a,b,width,color){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.hypot(dx,dy,dz)||1;
    const side=Math.hypot(dx,dy)>.01?[-dy/Math.hypot(dx,dy),dx/Math.hypot(dx,dy),0]:[1,0,0];
    const up=[(dy*side[2]-dz*side[1])/length,(dz*side[0]-dx*side[2])/length,(dx*side[1]-dy*side[0])/length];
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>V(p.x+(side[0]*s+up[0]*t)*width/2,p.y+(side[1]*s+up[1]*t)*width/2,p.z+(side[2]*s+up[2]*t)*width/2));
    const r=ring(a),q=ring(b);this.face([...r].reverse(),color,{lit:true});this.face(q,color,{lit:true});
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([r[i],r[j],q[j],q[i]],color,{lit:true,double:true});}
  }
  label(x,y,z,label,color=INK,size=12){const p=projectPoint(this.view,x,y,z);if(p&&p.x>0&&p.x<this.view.w&&p.y>0&&p.y<this.view.h)this.faces.push({depth:p.depth-.05,label,color,size,p,alpha:this.alpha});}
  draw(c){
    this.faces.sort((a,b)=>b.depth-a.depth);
    for(const f of this.faces){
      c.globalAlpha=f.alpha??1;
      if(f.label){const size=clamp(f.p.scale*.22,8,f.size),w=f.label.length*size*.57+14;drawPartyPanel(c,f.p.x-w/2,f.p.y-15,w,23,'panel',6);text(c,f.label,f.p.x,f.p.y+1,size,f.color);continue;}
      if(f.slime){
        const {pose,player,clock}=f;
        sprite(c,pose.x,pose.y,pose.color,pose.scale,pose.face,pose.walk,false,hatImage(player.hat),player.skin,clock);
        continue;
      }
      c.beginPath();f.points.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.closePath();c.fillStyle=f.color;c.fill();
      if(f.stroke){c.strokeStyle='#594567';c.lineWidth=.9;c.stroke();}
    }
    c.globalAlpha=1;
  }
}
class Geometry extends Scene{
  constructor(){super(null);this.geometry=[];}
  face(points,color,options={}){this.geometry.push(geometryFace(points,color,options));}
  submit(f,x=0,y=0,z=0){this.geometry.push(x||y||z?{...f,points:f.points.map(p=>V(p.x+x,p.y+y,p.z+z)),center:V(f.center.x+x,f.center.y+y,f.center.z+z),minX:f.minX+x,maxX:f.maxX+x}:f);}
}
function stoneSides(scene,d,p,seed){
  // Staggered masonry is built in local coordinates so moving islands carry
  // their stonework, with no texture flicker and no changes to walkable bounds.
  const walls=[[d.x,d.y,d.x,d.y+d.h],[d.x,d.y+d.h,d.x+d.w,d.y+d.h],
    [d.x+d.w,d.y+d.h,d.x+d.w,d.y],[d.x+d.w,d.y,d.x,d.y]];
  for(const [wall,[ax,ay,bx,by]] of walls.entries()){
    const length=Math.hypot(bx-ax,by-ay),dx=(bx-ax)/length,dy=(by-ay)/length;
    const panel=(a,b,z0,z1,color,bias=0)=>scene.face([
      V(ax+dx*a,ay+dy*a,z0),V(ax+dx*a,ay+dy*a,z1),
      V(ax+dx*b,ay+dy*b,z1),V(ax+dx*b,ay+dy*b,z0)
    ],color,{lit:true,bias});
    for(let row=0;row<2;row++)for(let n=0;n<Math.ceil(length/1.2)+1;n++){
      const a=Math.max(0,n*1.2-(row?.6:0)),b=Math.min(length,(n+1)*1.2-(row?.6:0));if(b-a<.02)continue;
      const z0=-.55+row*.225,z1=z0+.225;
      panel(a,b,z0,z1,p[3]);
      const inset=Math.min(.025,(b-a)/5),color=(n+row+wall+seed)%3===0?p[2]:shade(p[2],1.08);
      panel(a+inset,b-inset,z0+.018,z1-.018,color,-.002);
    }
  }
  scene.box(d.x,d.y,-.1,d.w,d.h,.1,p[2],{top:false});
}
function platformSurface(scene,d,time,detail){
  const p=STONE[d.stage],seed=[...d.id].reduce((n,c)=>n+c.charCodeAt(0),0);
  if(d.kind==='flip'){
    // Hinges and the empty metal rim remain below foot level when the stone
    // halves fold away. Nothing across the open center suggests solid ground.
    for(const y of [d.y-.08,d.y+d.h-.06]){
      scene.box(d.x,y,-.21,d.w,.14,.15,'#80798f');
      for(const x of [d.x+.22,d.x+d.w-.44])scene.box(x,y-.025,-.15,.22,.19,.18,'#ebc58b');
      if(d.mode==='open')scene.box(d.x+.08,y,-1.34,d.w-.16,.13,1.08,p[2]);
    }
  }
  if(d.mode==='open'){
    for(const y of [d.y,d.y+d.h-.08])scene.ground(d.x,y,d.w,.08,'#f2d1a1');
    for(const x of [d.x,d.x+d.w-.08])scene.ground(x,d.y,.08,d.h,'#f2d1a1');return;
  }
  const warning=d.mode==='warning',color=warning?(Math.floor(time*8)%2?'#edb780':'#f4da95'):p[0];
  if(detail)stoneSides(scene,d,p,seed);else scene.box(d.x,d.y,-.55,d.w,d.h,.55,p[2],{top:false});
  for(let a=0;a<d.w;a++)for(let b=0;b<d.h;b++){
    const tw=Math.min(1,d.w-a),th=Math.min(1,d.h-b),grain=(seed+a*17+b*29)%7;
    const shadeColor=shade(color,.95+grain*.015),x=d.x+a+.035,y=d.y+b+.035,sw=Math.max(.02,tw-.07),sh=Math.max(.02,th-.07),cut=Math.min(.075,sw*.18,sh*.18);
    // Small coplanar tiles keep painter depth local: one giant floor polygon
    // would incorrectly paint over a character standing near its far edge.
    scene.ground(d.x+a,d.y+b,tw,th,p[3],0);
    scene.face([V(x+cut,y,.008),V(x+sw-cut,y,.008),V(x+sw,y+cut,.008),V(x+sw,y+sh-cut,.008),
      V(x+sw-cut,y+sh,.008),V(x+cut,y+sh,.008),V(x,y+sh-cut,.008),V(x,y+cut,.008)],shadeColor);
    if(detail&&sw>.15&&sh>.15){
      const bevel=Math.min(.025,sw*.1,sh*.1);
      scene.ground(x+cut,y,sw-2*cut,bevel,warning?shade(color,1.15):p[1],.012);
      scene.ground(x,y+cut,bevel,sh-2*cut,warning?shade(color,1.1):p[1],.012);
      scene.ground(x+cut,y+sh-bevel,sw-2*cut,bevel,p[2],.012);
    }
    if(detail&&tw>.55&&th>.55){
      scene.ground(x+.18+(grain%3)*.11,y+.22,.07,.035,p[1],.014);
      if(grain%2===0)scene.ground(x+.5,y+.54,.09,.04,p[2],.014);
    }
  }
  if(d.kind==='moving'){
    for(const [x,y] of [[d.x+.16,d.y+.16],[d.x+d.w-.29,d.y+.16],[d.x+.16,d.y+d.h-.29],[d.x+d.w-.29,d.y+d.h-.29]]){
      scene.box(x-.025,y-.025,.012,.18,.18,.055,'#707d90');scene.box(x,y,.067,.13,.13,.055,'#fff3bc');
    }
    for(const y of [d.y,d.y+d.h-.06])scene.box(d.x+.4,y,-.4,d.w-.8,.06,.14,'#91c9cf');
  }
  if(d.kind==='flip'&&warning){
    for(const y of [d.y+.13,d.y+d.h-.2])for(let i=0;i<5;i++)scene.ground(d.x+.21+i*(d.w-.62)/4,y,.18,.07,'#fff3bb',.025);
  }
}
function platform(scene,d,time,cache,followX){
  if(d.kind==='belt'){drawConveyor(scene,d,time,followX);return;}
  const detail=d.x+d.w>followX-1&&d.x<followX+20,mode=d.mode==='warning'?'warning'+Math.floor(time*8)%2:d.mode==='open'?'open':'stone';
  const key=d.id+':'+mode+':'+detail;
  if(!cache.has(key)){
    const mesh=new Geometry();platformSurface(mesh,{...d,x:0,y:0},time,detail);cache.set(key,mesh.geometry);
  }
  for(const f of cache.get(key))scene.submit(f,d.x,d.y);
  if(d.mode==='open')return;
  if(d.mode==='warning')scene.label(d.x+d.w/2,d.y+d.h/2,.08,'FLIP!','#a66a74',11);
}
function helpBell(scene,bell,state,time,followX){
  if(bell.x<followX-1.2||bell.x>scene.view.x+scene.view.far)return;
  const active=time<state.until,ready=time>=state.readyAt,age=time-state.pressedAt;
  scene.box(bell.x-.28,bell.y-.28,0,.56,.56,.22,'#b1a1bc',{stroke:true});
  scene.box(bell.x-.12,bell.y-.12,.22,.24,.24,.7,'#c4b6cd');
  const sway=active?Math.sin(age*24)*.12:0;
  const gold=ready||active?'#f4d17f':'#b9a8bf';
  scene.box(bell.x-.28,bell.y-.28+sway,.98,.56,.56,.2,gold,{stroke:true});
  scene.box(bell.x-.2,bell.y-.2+sway,1.18,.4,.4,.16,gold);scene.box(bell.x-.1,bell.y-.1+sway,1.34,.2,.2,.13,'#fff0b4');
  scene.box(bell.x-.35,bell.y-.34+sway,.9,.7,.68,.09,active?'#98dfc9':'#fff0b4');
  scene.box(bell.x-.07,bell.y-.07+sway,.78,.14,.14,.15,'#f0b56d');
  scene.label(bell.x,bell.y,1.75,active?'HELPING!':ready?'HELP BACK':'WAIT '+Math.ceil(state.readyAt-time)+'s',active?'#4c9587':INK,11);
  if(active)for(let i=0;i<8;i++){const a=i*Math.PI/4+age*2,r=.6+(age%.6);scene.box(bell.x+Math.cos(a)*r,bell.y+Math.sin(a)*r,1.2+Math.sin(age*3+i)*.25,.08,.08,.08,'#fff1ae');}
}
export function slimeSpritePose(view,p,g,clock=0){
  const falling=p.status==='falling',age=falling?Math.max(0,g.time-p.fallAt):0;
  if(age>.9)return null;
  const z=falling?p.fallZ-age*age*7:p.z,point=projectPoint(view,p.x,p.y,z);
  if(!point)return null;
  const shrink=falling?Math.max(.18,1-age*.65):1,scale=point.scale*1.05/18*shrink;
  const walk=falling||!p.grounded?-1:g.time-p.hitAt<.18?1:Math.hypot(p.vx,p.vy)>.3?Math.floor(clock*8)%2:0;
  // The shared sprite's feet are four sprite pixels below its origin. Keep
  // that exact anchor and one uniform scale; no mesh deformation or stretching.
  return {x:point.x,y:point.y-4*scale,scale,feetY:point.y,depth:point.depth-.55,
    alpha:falling?Math.max(0,1-age):1,face:Math.sin(p.heading||0)<-.1?-1:1,walk,color:COLORS[p.color??0]};
}
function spriteOverlaps(a,aHat,b,bHat){
  const top=(p,hat)=>p.y-(hat?34:18)*p.scale;
  return a.x-12*a.scale<b.x+12*b.scale&&a.x+12*a.scale>b.x-12*b.scale&&
    top(a,aHat)<b.y+4*b.scale&&a.y+4*a.scale>top(b,bHat);
}
function slime(scene,p,g,me,clock){
  const pose=slimeSpritePose(scene.view,p,g,clock);if(!pose)return;
  const falling=p.status==='falling';
  if(!falling&&floorAt(p.x,p.y,g.time)){
    const shadow=Array.from({length:12},(_,i)=>V(p.x+Math.cos(i*Math.PI/6)*.5,p.y+Math.sin(i*Math.PI/6)*.55,.035));
    scene.face(shadow,'#47486235',{double:true,bias:.01});
    if(p.id===me){
      const ring=Array.from({length:16},(_,i)=>V(p.x+Math.cos(i*Math.PI/8)*.62,p.y+Math.sin(i*Math.PI/8)*.64,.028));
      for(let i=0;i<16;i++){const j=(i+1)%16,a=ring[i],b=ring[j];scene.beam(a,b,.035,'#fff2b4');}
    }
  }
  // Treat body + face + accessory as one depth-sorted billboard, preserving
  // the original accessory anchor through every jump and squash pose.
  scene.faces.push({slime:true,pose,player:p,clock,depth:pose.depth,alpha:pose.alpha*scene.alpha});
  if(!falling&&scene.alpha>.5)scene.label(p.x,p.y,p.z+(p.hat?2.35:1.5),p.id===me?'YOU':p.name.slice(0,7),p.id===me?'#5b8244':INK,p.id===me?13:11);
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.camera=null;this.clock=null;this.platformMeshes=new Map();this.mechanismMeshes=new Map();}
  draw(g,me,clock,followId=null){
    const cssW=this.canvas.clientWidth||1280,cssH=this.canvas.clientHeight||520,ratio=Math.min(1,1100/cssW),w=Math.round(cssW*ratio),h=Math.max(180,Math.round(cssH*ratio)),small=h<320;
    if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
    this.camera=cameraFor(g,me,w,h,followId,this.camera,this.clock===null?0:clock-this.clock);this.clock=clock;
    const c=this.c,cam=this.camera,view=perspectiveView(cam,w,h),self=g.players.find(p=>p.id===me)||g.players[0],watched=g.players.find(p=>p.id===cam.id)||self;
    c.imageSmoothingEnabled=false;
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#89c5e6');sky.addColorStop(.55,'#c4e5ee');sky.addColorStop(1,'#e5eeec');c.fillStyle=sky;c.fillRect(0,0,w,h);
    // Pixel cloud banks drift below the floating course, never masquerading as floors.
    for(let i=0;i<14;i++){
      const x=((i*173-cam.y*13+clock*(i%2?1:-1))%(w+260)+w+260)%(w+260)-130,y=h*(i<7?.1:.68)+(i%7)*h*.034;
      rect(c,x,y,80+(i%3)*24,9,'#ffffff76');rect(c,x+15,y-10,49,13,'#ffffff76');rect(c,x+37,y-17,36,14,'#ffffff76');
    }
    const scene=new Scene(view,this.mechanismMeshes);
    for(const spec of DECKS){const d=deckAt(spec,g.time);if(d.x+d.w<view.x+view.near||d.x>view.x+view.far)continue;platform(scene,d,g.time,this.platformMeshes,cam.x);}
    for(const spec of HAZARDS)if(spec.x>cam.x-1.35&&spec.x<view.x+view.far)drawMechanism(scene,spec,g.time,cam.x,g.assists);
    for(const bell of ASSIST_SWITCHES)helpBell(scene,bell,g.assists.find(s=>s.id===bell.id),g.time,cam.x);
    for(const [i,cp] of CHECKPOINTS.entries()){
      // A portal already behind the followed slime must not fill the chase camera.
      if(cp.x<cam.x+1.2||cp.x>view.x+view.far)continue;
      const d=DECKS.find(d=>d.id===cp.deck),saved=watched.checkpoint>=i,color=saved?'#aace80':i===4?'#e4a1bc':'#c5a6df';
      for(const y of [d.y+.15,d.y+d.h-.32]){scene.box(cp.x-.12,y,0,.24,.2,2.65,'#8e729e');scene.box(cp.x-.14,y-.02,2.55,.28,.24,.18,'#ffebba');}
      scene.box(cp.x-.12,d.y+.15,2.3,.24,d.h-.3,.45,color,{stroke:true});
      for(let k=0;k<Math.floor(d.h/.3);k++)scene.ground(cp.x-.22,d.y+k*.3,.44,.3,k%2?'#7a6285':'#fff0ce',.018);
      scene.label(cp.x,d.y+d.h/2,3.05,i===0?'START':i===4?'FINISH':'FLAG '+i,saved?'#6d8a4b':INK,17);
    }
    const watchedPose=slimeSpritePose(view,watched,g,clock);
    for(const p of g.players){
      if(p.connected===false)continue;
      if(p.x<=view.x+.5||p.x>=view.x+view.far)continue;
      const between=p.id!==watched.id&&p.x<=watched.x+.1,pose=between&&slimeSpritePose(view,p,g,clock);
      // Near-camera players must not tint/stack their whole sprite over the
      // followed slime. Their race position stays visible in the fixed HUD.
      if(between&&pose&&watchedPose&&spriteOverlaps(pose,p.hat,watchedPose,watched.hat))continue;
      scene.alpha=between?.24:1;slime(scene,p,g,me,clock);
    }
    scene.alpha=1;
    for(const e of g.events){
      const age=g.time-e.time;if(age>.65||!['hit','checkpoint','finish'].includes(e.type))continue;
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7,x=e.x+Math.cos(a)*age*2,y=e.y+Math.sin(a)*age*2,z=.3+Math.sin(age*4)*.8;scene.box(x,y,z,.07,.07,.07,i%2?'#fff1a7':'#e9abc4');}
    }
    const shock=watched.status==='running'?Math.max(0,1-(g.time-watched.hitAt)/.2):0;
    c.save();c.translate(Math.round(Math.sin(clock*107)*shock*4),Math.round(Math.cos(clock*89)*shock*3));scene.draw(c);c.restore();
    this.faceCount=scene.faces.length;
    // HUD is anchored to the screen, not projected onto the course.
    const roster=standings(g),rw=small?105:126,row=small?17:22;
    drawPartyPanel(c,10,10,rw,31+row*roster.length,'panel',9);text(c,'THE RACE',10+rw/2,30,small?11:14);
    roster.forEach((p,i)=>{const y=47+i*row;rect(c,20,y-7,5,5,COLORS[p.color??i%8]);text(c,placeLabel(p.place??i+1,p.tied)+'. '+(p.id===me?'YOU':p.name.slice(0,5)),31,y,small?9:11,p.id===me?'#6b8b43':INK,'left');text(c,p.connected===false?'LEFT':p.finishTime!==null?'✓':p.status==='falling'?'↻':String(p.checkpoint+1),rw,y,10,'#9a7b9f','right');});
    const mw=small?205:260,mx=w-mw-10,my=10;drawPartyPanel(c,mx,my,mw,small?52:62,'panel',9);
    text(c,STAGES[Math.min(3,watched.checkpoint)],mx+mw/2,my+19,small?11:14);
    const lx=mx+13,lw=mw-26;for(let i=0;i<4;i++){const helped=ASSIST_SWITCHES.some(b=>b.stage===i&&g.assists.some(s=>s.id===b.id&&g.time<s.until));rect(c,lx+i*lw/4,my+31,lw/4-3,6,helped?'#76cab5':PALETTES[i][0]);}
    for(const p of g.players)rect(c,lx+Math.min(1,p.progress/4)*lw-2,my+27,p===self?5:3,p===self?14:9,COLORS[p.color??0]);
    if(!small)text(c,'THIRD PERSON · '+Math.min(4,watched.checkpoint+1)+' / 4',mx+mw/2,my+53,8,'#9a7b9f');
    const event=g.events.findLast(e=>e.player===me&&e.type==='checkpoint'&&g.time-e.time<1.4);
    const help=g.events.findLast(e=>e.type==='help'&&g.time-e.time<1.4),nearBell=assistInteraction(g,self);
    const helper=help&&g.players.find(p=>p.id===help.player);
    const hint=self.status==='falling'?'BACK TO YOUR FLAG · QUICK RETRY':self.finishTime!==null?'FINISHED! · Q / E TO SPECTATE':help?(helper?.id===me?'YOU':helper?.name.slice(0,10))+' OPENED TRIAL '+(help.stage+1)+' · 2.2s SAFE':nearBell?(nearBell.ready?'F / HELP · OPEN A SAFE WINDOW FOR RUNNERS BEHIND':'HELP BELL · RECHARGING '+Math.ceil(nearBell.remaining)+'s'):event?'CHECKPOINT SAVED!':self.checkpoint===0?'W FORWARD · A / D STRAFE · SPACE JUMP':self.checkpoint===1?'NARROW BRIDGES · WATCH THE DOUBLE SWING':self.checkpoint===2?'JUMP THE ROLLER · COUNTER THE BELTS':'TIME THE PRESS · WATCH THE FLIPPING PADS';
    const hw=Math.min(w*.7,g.networkView?500:540),hx=g.networkView?w*.42:w/2;drawPartyPanel(c,hx-hw/2,h-30,hw,24,'panel',7);text(c,hint,hx,h-14,small?9:11);
    if(g.phase==='countdown'){
      c.font=partyFont(small?58:83,true);c.textAlign='center';c.lineWidth=6;c.strokeStyle='#fff4d4';const n=String(Math.max(1,Math.ceil(-g.time)));c.strokeText(n,w*.5,h*.44);c.fillStyle='#80508d';c.fillText(n,w*.5,h*.44);
    }else if(g.phase==='playing'&&g.time<.65)text(c,'SCRAMBLE!',w*.5,h*.42,small?36:54);
  }
}
