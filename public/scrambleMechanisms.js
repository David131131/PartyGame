import {hazardAt,floorAt} from './scrambleCourse.js';
const V=(x,y,z)=>({x,y,z});
const C={frame:'#8c819f',dark:'#655c7b',steel:'#c7d0db',light:'#edf0df',pink:'#d989aa',top:'#f4b5c7',gold:'#edc885',safe:'#94d8c1',amber:'#ffd27b',red:'#e66e91'};
const wrap=(v,n)=>((v%n)+n)%n;

// A right-handed U/V frame: U follows the same velocity used by grounded feet.
// The top is kept at Z=0; visible machinery never introduces invisible walls.
export function conveyorFrame(d){
  const speed=Math.hypot(d.beltX,d.beltY),ux=d.beltX/speed,uy=d.beltY/speed,vx=-uy,vy=ux;
  const length=Math.abs(ux)*d.w+Math.abs(uy)*d.h,width=Math.abs(vx)*d.w+Math.abs(vy)*d.h,radius=.17,halfRun=length/2-.2;
  return {speed,ux,uy,vx,vy,length,width,radius,halfRun,trackWidth:width-.32,loop:4*halfRun+2*Math.PI*radius,
    point:(u,v,z)=>V(d.x+d.w/2+u*ux+v*vx,d.y+d.h/2+u*uy+v*vy,z)};
}
// Distance around a closed rubber belt. Top, nose, return and tail join with
// continuous tangents, rather than teleporting stripes between the two ends.
export function conveyorTreadAt(f,distance){
  let s=wrap(distance,f.loop);const a=f.halfRun,r=f.radius;
  if(s<2*a)return {u:-a+s,z:0,tu:1,tz:0};s-=2*a;
  if(s<Math.PI*r){const t=s/r;return {u:a+r*Math.sin(t),z:-r+r*Math.cos(t),tu:Math.cos(t),tz:-Math.sin(t)};}s-=Math.PI*r;
  if(s<2*a)return {u:a-s,z:-2*r,tu:-1,tz:0};s-=2*a;
  const t=s/r;return {u:-a-r*Math.sin(t),z:-r-r*Math.cos(t),tu:-Math.cos(t),tz:Math.sin(t)};
}
function conveyorBase(scene,f,detail){
  const a=f.halfRun,r=f.radius,w=f.width,t=f.trackWidth;
  const box=(u,v,z,du,dv,dz,color,cut=.035)=>block(scene,u,v,z,du,dv,dz,color,cut,f.point);
  // Rubber backing and return bed; the upper surface is split into small
  // faces so the perspective depth sorter cannot paint over a standing slime.
  const outline=[[-a,-t/2],[a,-t/2],[a,t/2],[-a,t/2]];
  for(let i=0;i<4;i++){
    const [u0,v0]=outline[i],[u1,v1]=outline[(i+1)%4],n=Math.ceil(Math.hypot(u1-u0,v1-v0)/.65);
    for(let j=0;j<n;j++){
      const u=u0+(u1-u0)*j/n,v=v0+(v1-v0)*j/n,eu=u0+(u1-u0)*(j+1)/n,ev=v0+(v1-v0)*(j+1)/n;
      scene.face([f.point(u,v,-.32),f.point(eu,ev,-.32),f.point(eu,ev,-.03),f.point(u,v,-.03)],'#344953',{lit:true});
    }
  }
  for(let u=-a;u<a;u+=.65)for(let v=-t/2;v<t/2;v+=.65){
    const du=Math.min(.65,a-u),dv=Math.min(.65,t/2-v);
    // Coplanar backing must precede the moving plates even on sideways belts,
    // whose depth tiles do not align with the moving tread segmentation.
    scene.face([f.point(u,v,.003),f.point(u+du,v,.003),f.point(u+du,v+dv,.003),f.point(u,v+dv,.003)],'#405c64',{bias:.8});
  }
  for(const side of [-1,1]){
    const v=side*w/2-(side>0?.14:0);
    box(-f.length/2,v,-.38,f.length,.14,.4,'#8396a5');
    box(-f.length/2+.05,v+.025,-.07,f.length-.1,.09,.09,'#d6d9c9',.015);
    for(let u=-a+.12;u<a;u+=detail?.7:1.4){
      box(u,v+.035,.023,.13,.07,.025,'#e7bd73',.012);
      if(detail)box(u+.03,side*(w/2+.007),-.26,.065,.025,.075,'#546779',.01);
    }
  }
  for(const u of [-a,a]){
    const ring=v=>Array.from({length:detail?12:8},(_,i)=>{const angle=i*Math.PI*2/(detail?12:8);return f.point(u+Math.sin(angle)*(r-.018),v,-r+Math.cos(angle)*(r-.018));});
    const sections=Math.ceil(t/.65);
    for(let k=0;k<sections;k++){
      const left=ring(-t/2-.035+(t+.07)*k/sections),right=ring(-t/2-.035+(t+.07)*(k+1)/sections);
      for(let i=0;i<left.length;i++){const j=(i+1)%left.length;scene.face([left[i],right[i],right[j],left[j]],i%2?'#bdc8c7':'#859b9e',{double:true,lit:true});}
    }
    for(const side of [-1,1]){
      const v=side*(w/2+.018),points=ring(v);scene.face(points,'#596f7e',{double:true,lit:true});
      box(u-.055,v-.028,-r-.055,.11,.056,.11,'#e9c982',.018);
    }
  }
  for(const u of [-a*.7,a*.7])for(let v=-w/2;v<w/2;v+=.65)box(u-.08,v,-.47,.16,Math.min(.65,w/2-v),.12,'#61778a');
  if(detail){
    const side=f.vx<0?1:-1,v=side>0?w/2:w/-2-.29;
    box(-a+.09,v,-.43,.5,.29,.24,'#9c8aa7',.06);
    box(-a+.17,v+.03,-.195,.28,.23,.035,'#eac685',.025);
    for(let i=0;i<3;i++)box(-a+.2+i*.065,v+(side>0?.29:-.015),-.36,.028,.018,.12,'#5c6279',.006);
    box(-a+.19,v+.1,-.15,.07,.07,.035,'#9cd8bd',.012);
  }
}
export function drawConveyor(scene,d,time,followX){
  const f=conveyorFrame(d),detail=d.x+d.w>followX-1&&d.x<followX+18;
  scene.cached('conveyor:'+d.id+':'+detail,s=>conveyorBase(s,conveyorFrame({...d,x:0,y:0}),detail),d.x,d.y);
  const count=Math.ceil(f.loop/(detail?.33:.6)),pitch=f.loop/count,travel=time*f.speed,sections=detail?Math.ceil(f.trackWidth/.7):2;
  for(let i=0;i<count;i++){
    const s=wrap(i*pitch+travel,f.loop),p=conveyorTreadAt(f,s),front=conveyorTreadAt(f,s+pitch*.43),back=conveyorTreadAt(f,s-pitch*.43);
    // The underside is back-facing from the chase camera. End arcs stay visible.
    if(p.tu<-.98)continue;
    for(let j=0;j<sections;j++){
      const v0=-f.trackWidth/2+j*f.trackWidth/sections,v1=v0+f.trackWidth/sections-.012;
      const point=(p,v)=>f.point(p.u-p.tz*.012,v,p.z+p.tu*.012);
      scene.face([point(back,v0),point(front,v0),point(front,v1),point(back,v1)],i%3===0?'#829da0':'#68868d',{lit:true});
      if(detail&&p.tu>.99)scene.face([f.point(back.u,v0,.013),f.point(front.u,v0,.013),f.point(front.u,v0+.025,.013),f.point(back.u,v0+.025,.013)],'#bfd0c5');
    }
    if(i%4===0&&p.tu>.999&&Math.abs(p.u)<f.halfRun-.27){
      const u=p.u,half=Math.min(.25,f.trackWidth*.16);
      scene.face([[-.19,-half],[-.02,-half],[.21,0],[-.02,half],[-.19,half],[.04,0]].map(([a,b])=>f.point(u+a,b,.029)),'#ebcb80');
    }
  }
  if(detail){
    const angle=travel/f.radius;
    for(const u of [-f.halfRun,f.halfRun])for(const side of [-1,1]){
      const v=side*(f.width/2+.022),center=f.point(u,v,-f.radius);
      for(let i=0;i<3;i++){const a=angle+i*Math.PI*2/3,tip=f.point(u+Math.sin(a)*.12,v,-f.radius+Math.cos(a)*.12);scene.beam(center,tip,.035,'#e3c587');}
    }
  }
}

// Both mounting directions use a proper rotation. Reflecting just Y would
// invert polygon normals and turn the right-mounted fist inside-out.
export function fistFrame(spec,pose){
  const side=spec.side===-1?-1:1,rootY=spec.y-side*.88;
  return {side,rootY,center:V(pose.x,pose.y,1.05),
    rodStart:V(spec.x,rootY+side*.35,1.02),rodEnd:V(pose.x,pose.y-side*.46,1.02),
    point:(x,y,z)=>V(pose.x+side*x,pose.y+side*y,z)};
}
function block(scene,x,y,z,w,d,h,color,cut=.08,transform=null){
  const k=Math.min(cut,w/3,d/3),ring=[[x+k,y],[x+w-k,y],[x+w,y+k],[x+w,y+d-k],[x+w-k,y+d],[x+k,y+d],[x,y+d-k],[x,y+k]];
  const point=(p,z)=>transform?transform(p[0],p[1],z):V(p[0],p[1],z),top=ring.map(p=>point(p,z+h)),bottom=ring.map(p=>point(p,z));
  scene.face(top,color,{lit:true});scene.face([...bottom].reverse(),color,{lit:true});
  for(let i=0;i<8;i++){const j=(i+1)%8;scene.face([bottom[i],bottom[j],top[j],top[i]],color,{lit:true});}
}
function localBox(scene,frame,x,y,z,w,d,h,color){scene.box(x,y,z,w,d,h,color,{transform:p=>frame.point(p.x,p.y,p.z)});}
function lamp(scene,x,y,z,color){scene.box(x-.055,y-.07,z,.11,.14,.09,C.dark);scene.box(x-.06,y-.05,z+.025,.12,.1,.05,color);}
function footprint(scene,spec,time,color,halfX,halfY){
  const floor=floorAt(spec.x,9,time);if(!floor)return;
  const x=spec.x-halfX,y=Math.max(floor.y,spec.y-halfY),end=Math.min(floor.y+floor.h,spec.y+halfY);
  if(end>y){scene.ground(x,y,halfX*2,.045,color,.026);scene.ground(x,end-.045,halfX*2,.045,color,.026);
    for(const dx of [0,halfX*2-.045])scene.ground(x+dx,y,.045,end-y,color,.026);}
}
function mounting(scene,spec,time,rootY){
  const d=floorAt(spec.x,9,time),edge=d?(spec.side>0?d.y:d.y+d.h):9;
  scene.beam(V(spec.x,edge,-.24),V(spec.x,rootY,-.24),.2,C.dark);
  block(scene,spec.x-.62,rootY-.42,-.24,1.24,.84,.3,C.frame,.12);
  block(scene,spec.x-.52,rootY-.32,.06,1.04,.64,1.42,C.frame,.1);
  scene.box(spec.x-.54,rootY-.18,.43,.06,.36,.7,C.steel);
  for(const z of [.27,1.29])for(const y of [rootY-.23,rootY+.19])scene.box(spec.x-.56,y,z,.08,.07,.07,C.gold);
}
function piston(scene,frame){
  const a=frame.rodStart,b=frame.rodEnd,dy=b.y-a.y;
  if(Math.abs(dy)<.025){block(scene,a.x-.18,a.y-.05,a.z-.18,.36,.1,.36,C.steel,.025);return;}
  scene.beam(a,b,.27,C.steel);
  const collar=V(a.x,a.y+dy*.32,a.z);scene.beam(a,collar,.39,C.dark);
  for(const t of [.08,.3,.62]){const y=a.y+dy*t;scene.box(a.x-.18,y-.045,a.z-.18,.36,.09,.36,t===.62?C.gold:C.light);}
}
function fistHead(scene,frame,h,detail){
  // The moving palm stays centered on the engine's circular hit volume.
  block(scene,-.37,-.57,.64,.74,.25,.76,C.dark,.055,frame.point);
  block(scene,-.42,-.4,.47,.84,.23,1.02,C.gold,.06,frame.point);
  block(scene,-.5,-.24,.72,1,.78,.74,h.harmless?C.safe:C.pink,.18,frame.point);
  block(scene,-.43,-.17,1.46,.86,.62,.21,h.harmless?'#c5eddb':C.top,.13,frame.point);
  block(scene,-.41,-.1,.56,.82,.58,.24,h.harmless?C.safe:C.pink,.1,frame.point);
  for(let i=0;i<4;i++){
    const x=-.43+i*.22,outer=i===0||i===3;
    block(scene,x,.4,outer?.87:.94,.2,outer?.2:.24,outer?.55:.59,h.harmless?C.safe:C.top,.045,frame.point);
    if(detail)localBox(scene,frame,x+.025,outer?.595:.635,1.12,.15,.024,.065,C.light);
  }
  block(scene,.34,-.42,.43,.25,.47,.58,h.harmless?C.safe:C.pink,.08,frame.point);
  if(detail){
    localBox(scene,frame,.37,-.34,.96,.16,.2,.055,C.top);
    for(const x of [-.25,0,.25])localBox(scene,frame,x,-.05,1.67,.09,.22,.025,C.light);
    // The chase camera sees the side of the glove: seams on both cheeks
    // preserve its rounded fist silhouette from either mounting direction.
    for(const x of [-.505,.48])localBox(scene,frame,x,.02,.86,.025,.25,.055,h.harmless?'#d3f0df':'#a85681');
  }
}
function fist(scene,spec,h,time,lampColor,detail){
  const frame=fistFrame(spec,h);
  scene.cached('mount:'+spec.id,s=>mounting(s,spec,time,frame.rootY));piston(scene,frame);
  const local={point:(x,y,z)=>V(frame.side*x,frame.side*y,z)};
  scene.cached('fist:'+frame.side+':'+Boolean(h.harmless)+':'+detail,s=>fistHead(s,local,h,detail),h.x,h.y);
  lamp(scene,spec.x-.56,frame.rootY,1.51,lampColor);
  const lane=floorAt(spec.x,9,time);
  if(lane){
    const y=lane.y+lane.h/2;footprint(scene,{...spec,y},time,h.mode==='warning'?C.amber:'#b4a4ba',.55,lane.h/2-.07);
    // Static arrows mark travel direction; they never pretend to be a floor.
    for(let i=0;i<3;i++){const py=lane.y+.3+i*(lane.h-.6)/2,s=spec.side;
      scene.face([V(spec.x-.15,py-s*.1,.028),V(spec.x+.15,py-s*.1,.028),V(spec.x,py+s*.12,.028)],h.mode==='warning'?C.amber:C.dark);
    }
  }
}
function roller(scene,h,time,detail,color){
  const z=h.z,a=h.y-h.length/2,b=h.y+h.length/2,segments=detail?12:8,radius=.34;
  scene.beam(V(h.x,a-.14,z),V(h.x,b+.14,z),.14,C.dark);
  const ring=y=>Array.from({length:segments},(_,i)=>{const angle=i*Math.PI*2/segments+h.angle;return V(h.x+Math.cos(angle)*radius,y,z+Math.sin(angle)*radius);});
  const left=ring(a),right=ring(b);
  for(let i=0;i<segments;i++){const j=(i+1)%segments;scene.face([left[i],left[j],right[j],right[i]],i%3?color:C.light,{lit:true,double:true});}
  for(const [y,points] of [[a,left],[b,right]]){
    scene.face(points,C.frame,{double:true,lit:true});
    for(let i=0;i<4;i++){const angle=h.angle+i*Math.PI/2;scene.beam(V(h.x,y,z),V(h.x+Math.cos(angle)*.27,y,z+Math.sin(angle)*.27),.06,C.gold);}
    block(scene,h.x-.16,y+(y===a?-.16:.04),.015,.32,.12,z+.18,C.frame,.035);
    if(z>1)scene.box(h.x-.17,y+(y===a?-.17:.03),.42,.34,.14,.12,C.gold);
  }
}
export function drawMechanism(scene,spec,time,followX,assists){
  const h=hazardAt(spec,time,assists),blink=Math.floor(time*7)%2,detail=Math.abs(spec.x-followX)<18;
  const warning=h.mode==='warning',lampColor=warning?(blink?C.amber:C.light):h.harmless?C.safe:h.mode==='active'?C.red:'#accf94';
  const foam=h.recovering&&blink?C.amber:h.harmless?C.safe:C.pink;
  if(h.kind==='punch')fist(scene,spec,h,time,lampColor,detail);
  else if(h.kind==='hammer'){
    if(h.x>followX+.8)scene.cached('gantry:'+spec.id,s=>{
      for(const y of [5.8,12]){block(s,h.x-.18,y-.02,0,.36,.34,4.15,C.frame,.06);block(s,h.x-.3,y-.1,-.08,.6,.5,.18,C.dark,.06);}
      block(s,h.x-.24,5.8,4.08,.48,6.5,.28,C.frame,.08);
      s.box(h.x-.27,spec.y-.25,3.92,.54,.5,.36,C.gold);
    });
    const rise=.55*((h.y-spec.y)/h.amplitude)**2,bottom=.3+rise,top=bottom+1.65;
    scene.beam(V(h.x,spec.y,4.2),V(h.x,h.y,top+.06),.17,C.dark);
    block(scene,h.x-.56,h.y-.63,bottom,1.12,1.26,1.65,foam,.2);
    for(const y of [h.y-.65,h.y+.52])block(scene,h.x-.58,y,bottom-.015,1.16,.13,1.68,C.gold,.035);
    scene.box(h.x-.57,h.y-.09,bottom+.03,.025,.18,1.58,C.light);
    block(scene,h.x-.17,h.y-.17,top,.34,.34,.15,C.steel,.045);
    if(detail)for(const y of [h.y-.43,h.y+.36])for(const z of [bottom+.23,top-.28])scene.box(h.x-.59,y,z,.055,.07,.07,C.light);
  }else if(h.kind==='spikes'){
    block(scene,h.x-.3,h.y-h.length/2,.012,.6,h.length,.12,C.frame,.06);
    const count=Math.floor(h.length/.34);
    for(let i=0;i<count;i++){
      const x=h.x,y=h.y-h.length/2+(i+.5)*h.length/count,base=.14,height=.015+h.extension*.92;
      scene.ground(x-.2,y-.12,.4,.24,C.dark,base+.002);
      const p=[V(x-.15,y-.12,base),V(x+.15,y-.12,base),V(x+.15,y+.12,base),V(x-.15,y+.12,base)],tip=V(x,y,base+height);
      for(let k=0;k<4;k++)scene.face([p[k],p[(k+1)%4],tip],k%2?C.light:C.steel,{double:true});
      scene.box(x-.3,y-.05,.14,.07,.1,.04,lampColor);
    }
  }else if(h.kind==='slider'){
    const rootY=spec.y-spec.side*.65;scene.cached('mount:'+spec.id,s=>mounting(s,spec,time,rootY));
    piston(scene,{rodStart:V(h.x,rootY+spec.side*.35,1.02),rodEnd:V(h.x,h.y-spec.side*.3,1.02)});
    const lane=floorAt(h.x,9,time);if(lane)for(const x of [h.x-.29,h.x+.24])scene.ground(x,lane.y,.05,lane.h,C.dark,.02);
    block(scene,h.x-.23,h.y-h.length/2,.12,.46,h.length,1.7,foam,.1);
    for(const z of [.15,1.65])block(scene,h.x-.26,h.y-h.length/2-.025,z,.52,h.length+.05,.14,C.gold,.04);
    if(detail)for(let i=0;i<5;i++){const y=h.y-h.length/2+.15+i*(h.length-.3)/4;scene.box(h.x-.25,y,.44,.035,.13,.92,C.top);}
    lamp(scene,h.x-.56,rootY,1.51,lampColor);
  }else if(h.kind==='roller')roller(scene,h,time,detail,foam);
  else if(h.kind==='crusher'){
    const half=h.length/2;
    footprint(scene,spec,time,warning&&blink?C.amber:'#b59aaa',.46,half);
    if(h.x>followX+.8){
      for(const y of [h.y-half-.35,h.y+half+.15]){
        block(scene,h.x-.18,y,0,.36,.2,3.7,C.frame,.05);
        block(scene,h.x-.32,y-.09,-.05,.64,.38,.18,C.dark,.05);
      }
      block(scene,h.x-.25,h.y-half-.35,3.58,.5,h.length+.7,.25,C.frame,.06);
      lamp(scene,h.x-.28,h.y,3.83,lampColor);
    }
    scene.beam(V(h.x,h.y,3.65),V(h.x,h.y,h.bottom+.57),.25,C.steel);
    block(scene,h.x-.42,h.y-half,h.bottom,.84,h.length,.58,foam,.1);
    for(let i=0;i<6;i++)scene.box(h.x-.435,h.y-half+i*h.length/6,h.bottom+.045,.87,.13,.12,i%2?C.light:C.gold);
    if(detail){
      block(scene,h.x-.23,h.y-.3,h.bottom+.56,.46,.6,.15,C.frame,.06);
      if(h.extension>.96&&!h.harmless)for(let i=0;i<6;i++)scene.box(h.x+Math.sin(time*11+i)*.7,h.y-half+i*h.length/5,.075,.07,.07,.08,C.light);
    }
  }else if(h.kind==='sweeper'){
    const dx=Math.cos(h.angle)*h.length,dy=Math.sin(h.angle)*h.length,z=h.z??.48;
    block(scene,h.x-.3,h.y-.3,0,.6,.6,.28,C.frame,.09);
    block(scene,h.x-.19,h.y-.19,.25,.38,.38,Math.max(.38,z-.25),C.dark,.08);
    if(z>1)block(scene,h.x-.23,h.y-.23,.58,.46,.46,.13,C.gold,.07);
    scene.beam(V(h.x-dx,h.y-dy,z),V(h.x+dx,h.y+dy,z),.39,foam);
    for(let i=0;i<7;i++){const k=i/6;block(scene,h.x-dx+2*dx*k-.1,h.y-dy+2*dy*k-.1,z-.21,.2,.2,.42,i%2?C.light:C.gold,.06);}
    block(scene,h.x-.19,h.y-.19,z+.2,.38,.38,.14,C.gold,.08);
    lamp(scene,h.x-.09,h.y,z+.36,h.harmless?lampColor:C.light);
  }
}
