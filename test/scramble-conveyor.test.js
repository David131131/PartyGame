import test from 'node:test';
import assert from 'node:assert/strict';
import {DECKS,HAZARDS,floorAt} from '../public/scrambleCourse.js';
import * as scramble from '../public/scramble.js';
import {conveyorFrame,conveyorTreadAt} from '../public/scrambleMechanisms.js';
import {Renderer} from '../public/scrambleRenderer.js';
import {RoundPrediction} from '../public/roundPrediction.js';
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} ≈ ${b}`);
const copy=structuredClone;
const belts=DECKS.filter(d=>d.kind==='belt');
function fixture(d){
 const g=scramble.createGame([scramble.createPlayer('me','YOU')]);g.phase='playing';g.time=2;
 // Isolate belt transport from the third trial's adjacent punch and roller.
 Object.assign(g.players[0],{x:d.x+d.w/2,y:d.y+d.h/2,z:0,vz:0,grounded:true,groundId:d.id,checkpoint:d.stage,lastGrounded:g.time,protectedUntil:1000,spawnShield:false});return g;
}
test('Scramble conveyors: two gentle first-trial belts avoid spike pads, share real grounded drift, and release jumping feet',()=>{
 const early=belts.filter(d=>d.stage===0);assert.equal(early.length,2);
 for(const d of early){assert.ok(Math.hypot(d.beltX,d.beltY)<1);assert.ok(!HAZARDS.some(h=>h.stage===0&&h.x>=d.x&&h.x<=d.x+d.w));}
 for(const d of belts){
  const g=fixture(d),p=g.players[0],before={...p};for(let i=0;i<24;i++)scramble.step(g,1/120);
  near(p.x-before.x,d.beltX*.2);near(p.y-before.y,d.beltY*.2);assert.equal(p.groundId,d.id);assert.equal(p.status,'running');
  const air=fixture(d),q=air.players[0],at={...q};for(let i=0;i<24;i++)scramble.step(air,1/120,{me:{jump:i===0}});
  near(q.x,at.x);near(q.y,at.y);assert.ok(q.z>1);assert.equal(q.grounded,false);
 }
 assert.equal(floorAt(3,9).kind,'stone','shared spawn remains a safe stationary floor');
});
test('Scramble conveyor loop: both end turns join continuously, return reverses, and visible top speed matches foot transport in all directions',()=>{
 for(const d of belts){
  const f=conveyorFrame(d),a=f.halfRun,r=f.radius;
  near(f.ux*f.vy-f.uy*f.vx,1);
  for(const s of [0,2*a,2*a+Math.PI*r,4*a+Math.PI*r,f.loop]){
   const before=conveyorTreadAt(f,s-1e-8),after=conveyorTreadAt(f,s+1e-8);
   for(const k of ['u','z','tu','tz'])near(before[k],after[k],2e-6);
  }
  const p=conveyorTreadAt(f,a),q=conveyorTreadAt(f,a+f.speed*.1),wp=f.point(p.u,0,p.z),wq=f.point(q.u,0,q.z);
  near(wq.x-wp.x,d.beltX*.1);near(wq.y-wp.y,d.beltY*.1);near(p.z,0);
  const returnRun=conveyorTreadAt(f,3*a+Math.PI*r);near(returnRun.tu,-1);near(returnRun.z,-2*r);
  for(let i=-200;i<400;i++){
   const s=i*.037,p=conveyorTreadAt(f,s),again=conveyorTreadAt(f,s+f.loop*10);
   near(p.u,again.u);near(p.z,again.z);near(Math.hypot(p.tu,p.tz),1);
   assert.ok(Math.abs(p.u)<=f.length/2&&p.z<=1e-8&&p.z>=-2*r-1e-8);
  }
 }
});
test('Scramble conveyor prediction: grounded movement and belt-to-jump transitions agree with the authoritative 120 Hz substeps',()=>{
 for(const d of belts)for(const hz of [30,60,120]){
  const g=fixture(d),prediction=new RoundPrediction();prediction.receive(copy(g),'me','scramble',1,0);
  let fired=false,consumed=0;
  for(let i=0;i<hz/2;i++){
   const input={x:0,y:0,jump:!fired&&i>=Math.floor(hz/5)};
   if(prediction.advance(1/hz,input)&&input.jump)fired=true;
   for(const frame of prediction.pending.slice(consumed))scramble.step(g,1/60,{me:frame});consumed=prediction.pending.length;
  }
  for(const k of ['x','y','z'])near(prediction.local[k],g.players[0][k],1e-6);
  assert.equal(prediction.local.grounded,g.players[0].grounded);assert.equal(g.players[0].jumpSerial,1);
 }
});
test('Scramble conveyor rendering: machinery stays below foot level, moving treads do not mutate cached frames, and scene geometry stays finite',()=>{
 let vertices=0;const c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));vertices++;},lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));vertices++;}}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 for(const d of belts){
  const g=fixture(d),r=new Renderer({getContext:()=>c,clientWidth:1280,clientHeight:500,width:1280,height:500});r.draw(g,'me',1);
  const key='conveyor:'+d.id+':true',mesh=r.mechanismMeshes.get(key),before=JSON.stringify(mesh);assert.ok(mesh?.length>40);
  assert.ok(mesh.every(f=>f.points.every(p=>p.z<.08)),'frame is a shallow floor, not an invisible blocking rail');
  // Large near-floor caps can overpaint the slats in the painter renderer.
  for(const f of mesh)if(Math.abs(f.n[2])>.01&&f.center.z>-.04){
   const xs=f.points.map(p=>p.x),ys=f.points.map(p=>p.y);assert.ok((Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys))<.8,'working surface uses small faces');
  }
  for(let i=0;i<20;i++){g.time+=.071;r.draw(g,'me',2+i*.071);}
  assert.equal(r.mechanismMeshes.get(key),mesh);assert.equal(JSON.stringify(mesh),before);assert.ok(r.mechanismMeshes.size<25);assert.ok(r.faceCount<6000);
 }
 assert.ok(vertices>5000);
});
