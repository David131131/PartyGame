import test from 'node:test';
import assert from 'node:assert/strict';
import {HAZARDS,ASSIST_SWITCHES,hazardAt} from '../public/scrambleCourse.js';
import {createGame,createPlayer} from '../public/scramble.js';
import {Renderer} from '../public/scrambleRenderer.js';
import {fistFrame,drawMechanism} from '../public/scrambleMechanisms.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≈ ${b}`);
const atAge=(h,age)=>((age-h.phase)%h.period+h.period)%h.period;
function renderer(){
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  return new Renderer({getContext:()=>c,clientWidth:1280,clientHeight:500,width:1280,height:500});
}
function gameAt(x){const g=createGame([createPlayer('me','YOU')]);g.phase='playing';g.time=2;Object.assign(g.players[0],{x,y:9});return g;}

test('Scramble fists: both mounting sides rotate with outward winding, and the cuff stays connected throughout each stroke',()=>{
  for(const spec of HAZARDS.filter(h=>h.kind==='punch')){
    let mount;
    for(const age of [.2,.7,.95,1.2,2]){
      const h=hazardAt(spec,atAge(spec,age)),f=fistFrame(spec,h),origin=f.point(0,0,0),x=f.point(1,0,0),y=f.point(0,1,0);
      near((x.x-origin.x)*(y.y-origin.y)-(x.y-origin.y)*(y.x-origin.x),1);
      near(f.center.x,h.x);near(f.center.y,h.y);
      const cuff=f.point(0,-.46,1.02);assert.deepEqual(f.rodEnd,cuff);
      const knuckles=f.point(0,.5,1.2);assert.ok((knuckles.y-h.y)*spec.side>0,'knuckles point into the lane');
      if(mount)assert.deepEqual(f.rodStart,mount,'only the glove and piston move');mount=f.rodStart;
    }
  }
});

test('Scramble fists: actual cached geometry is rotated in X and Y for the right-hand mount, never reflected inside out',()=>{
  const r=renderer(),g=gameAt(58);r.draw(g,'me',1);g.players[0].x=100;g.players[0].respawnSerial++;r.draw(g,'me',2);
  const left=r.mechanismMeshes.get('fist:1:false:true'),right=r.mechanismMeshes.get('fist:-1:false:true');
  assert.ok(left?.length>60);assert.equal(left.length,right.length);
  for(let i=0;i<left.length;i++){
    for(let j=0;j<left[i].points.length;j++){
      const a=left[i].points[j],b=right[i].points[j];near(a.x,-b.x);near(a.y,-b.y);near(a.z,b.z);
    }
    near(left[i].n[0],-right[i].n[0]);near(left[i].n[1],-right[i].n[1]);near(left[i].n[2],right[i].n[2]);
  }
});

test('Scramble mechanisms: every real trap phase and help-bell recovery produces finite connected geometry without changing gameplay state',()=>{
  let faces=0,beams=0;
  const numbers=(...values)=>values.forEach(n=>assert.ok(Number.isFinite(n),String(n)));
  const scene={
    face(points){faces++;assert.ok(points.length>=3);points.forEach(p=>numbers(p.x,p.y,p.z));},
    box(x,y,z,w,d,h,color,options={}){numbers(x,y,z,w,d,h);assert.ok(w>0&&d>0&&h>0);if(options.transform){const p=options.transform({x,y,z});numbers(p.x,p.y,p.z);}},
    ground(x,y,w,h,color,z){numbers(x,y,w,h,z);assert.ok(w>0&&h>0);},
    beam(a,b,width){beams++;numbers(a.x,a.y,a.z,b.x,b.y,b.z,width);assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>1e-9,'no zero-length piston or suspension');},
    cached(key,build,x=0,y=0,z=0){numbers(x,y,z);build(this);}
  };
  for(const spec of HAZARDS){
    for(const age of [0,.4,.65,.7,.82,.85,.95,1.05,1.15,1.4,1.55,2.2]){
      const time=atAge(spec,age),before=JSON.stringify(spec);drawMechanism(scene,spec,time,spec.x-2,[]);assert.equal(JSON.stringify(spec),before);
    }
    const bell=ASSIST_SWITCHES.find(b=>b.targets.includes(spec.id));
    if(bell){
      const assists=[{id:bell.id,pressedAt:1,until:3.2}];
      for(const time of [1.5,3.3,3.6]){const before=JSON.stringify(assists);drawMechanism(scene,spec,time,spec.x-2,assists);assert.equal(JSON.stringify(assists),before);}
    }
  }
  assert.ok(faces>3000&&beams>100);
});

test('Scramble mechanisms: animated gloves reuse local meshes and static mounts instead of growing per-frame caches',()=>{
  const r=renderer(),g=gameAt(58);r.draw(g,'me',1);
  const fist=r.mechanismMeshes.get('fist:-1:false:true'),mount=r.mechanismMeshes.get('mount:punch2'),before=JSON.stringify(fist);
  for(let i=0;i<100;i++){g.time=i*.07;r.draw(g,'me',1+i*.07);}
  assert.equal(r.mechanismMeshes.get('fist:-1:false:true'),fist);assert.equal(r.mechanismMeshes.get('mount:punch2'),mount);
  assert.equal(JSON.stringify(fist),before,'translation must not mutate shared glove vertices');assert.ok(r.mechanismMeshes.size<15);
});
