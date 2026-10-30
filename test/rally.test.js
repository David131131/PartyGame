import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,start,step,resolveCollisions,recover,standings,finishRemaining,needsStart,angleDelta,botInput,TRACK,RULES} from '../public/rally.js';
import {pointAt,nearestRoad,arcDelta,roadWidthAt,START_FINISH} from '../public/rallyTrack.js';
import {POINTS} from '../public/engine.js';
import {followCamera,perspectiveView,projectPoint} from '../public/rallyRenderer.js';
const race=(count=1)=>{const g=createGame(Array.from({length:count},(_,i)=>createPlayer('p'+i,'Racer '+i,false,i)));g.phase='playing';g.time=0;return g;};
function place(p,s,lane=0,speed=0){const at=pointAt(s);Object.assign(p,{x:at.x-at.ty*lane,y:at.y+at.tx*lane,angle:at.angle,roadS:at.s,progress:s,speed,vx:at.tx*speed,vy:at.ty*speed});}
function run(g,seconds,input={},hz=60){for(let n=0;n<Math.round(seconds*hz);n++)step(g,1/hz,{p0:input});}

test('Rally keeps the shared slime identity and freezes all cars until GO',()=>{
  const player={...createPlayer('me','Jelly',false,3,17),skin:'rainbow'},g=createGame([player]);
  assert.equal(g.players[0].hat,17);assert.equal(g.players[0].skin,'rainbow');
  const x=g.players[0].x;step(g,.1,{me:{nitro:true}});assert.equal(g.players[0].x,x);
  start(g);for(let i=0;i<175;i++)step(g,1/60,{me:{nitro:true}});
  assert.equal(g.phase,'countdown');assert.equal(g.players[0].x,x);assert.equal(g.players[0].nitro,70);
  for(let i=0;i<10;i++)step(g,1/60);assert.equal(g.phase,'playing');assert.ok(g.players[0].speed>0);
});
test('Track wraps continuously and exposes a substantial two-lap circuit',()=>{
  assert.ok(TRACK.length>13000);assert.equal(RULES.laps,2);
  assert.ok(Math.hypot(pointAt(0).x-pointAt(TRACK.length).x,pointAt(0).y-pointAt(TRACK.length).y)<1e-7);
  assert.ok(Math.abs(arcDelta(TRACK.length-5,5)-10)<1e-7);
  for(const s of [0,1000,3500,6700,10000])assert.ok(nearestRoad(pointAt(s).x,pointAt(s).y).distance<1e-7);
});
test('Up to eight karts fit on the paved four-wide grid without overlapping',()=>{
  for(let count=1;count<=8;count++){
    const g=createGame(Array.from({length:count},(_,i)=>createPlayer('p'+i,'Racer '+i)));
    for(const [i,p] of g.players.entries()){
      const near=nearestRoad(p.x,p.y);
      assert.ok(near.distance+RULES.radius<near.width/2-6,'the whole kart starts on asphalt');
      assert.equal(p.gridRow,Math.floor(i/4));assert.ok(Math.abs(p.angle)<1e-8);
      for(const q of g.players.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>RULES.radius*2+20);
    }
    const firstRow=g.players.slice(0,4);
    assert.equal(new Set(firstRow.map(p=>p.x)).size,1);
    assert.ok(Math.abs(firstRow.reduce((sum,p)=>sum+p.gridLane,0))<1e-8,'short rows stay centered');
    if(count===8)assert.ok(Math.abs(g.players[0].x-g.players[4].x-120)<1e-7);
  }
});
test('All eight bots can launch together without contact or grass slowdown',()=>{
  const g=createGame(Array.from({length:8},(_,i)=>createPlayer('p'+i,'Bot '+i,true,i)));
  start(g);for(let n=0;n<4.2*60;n++){
    step(g,1/60);
    for(const p of g.players){assert.equal(p.hitSerial,0);assert.equal(p.offroad,false);}
  }
  for(const p of g.players){
    assert.ok(p.speed>RULES.speed,'each lane can accelerate and boost');
    assert.ok(Math.abs(p.speed-g.players[0].speed)<1e-7,'all eight starting lanes have equal speed');
    assert.ok(p.nitro<40,'each lane can use nitro');
  }
});
test('Wide launch lanes stay drivable and taper continuously before the first bend',()=>{
  for(const lane of [-138,-46,46,138]){
    const g=race(),p=g.players[0];place(p,-230,lane);
    for(let n=0;n<2.3*60;n++){step(g,1/60);assert.equal(p.offroad,false);assert.equal(p.hitSerial,0);}
  }
  assert.equal(roadWidthAt(-230),480);assert.equal(roadWidthAt(800),480);
  assert.equal(roadWidthAt(1800),300);assert.equal(roadWidthAt(3500),300);
  let previous=480;
  for(let s=800;s<=1800;s+=5){const width=roadWidthAt(s);assert.ok(width<=previous);assert.ok(previous-width<2);previous=width;}
  for(const s of [-950,-450,0,800,1800])assert.ok(Math.abs(roadWidthAt(s)-roadWidthAt(s+TRACK.length))<1e-8);
});
test('Automatic acceleration has the same physics at 30, 60 and 120 FPS',()=>{
  const games=[30,60,120].map(hz=>{const g=race();place(g.players[0],400);run(g,2,{},hz);return g;});
  for(const g of games){assert.ok(g.players[0].speed>420);assert.ok(Math.abs(g.players[0].x-games[0].players[0].x)<.05);}
});
test('Nitro spends 35 once per press and accelerates faster than normal',()=>{
  const fast=race(),normal=race();place(fast.players[0],350);place(normal.players[0],350);
  run(fast,.8,{nitro:true});run(normal,.8);
  assert.ok(fast.players[0].speed>normal.players[0].speed+150);
  assert.ok(fast.players[0].nitro>35&&fast.players[0].nitro<38);
  run(fast,1,{nitro:true});assert.ok(fast.players[0].nitro>35,'holding a key does not repeatedly spend nitro');
});
test('Holding Shift while turning creates slip; release earns nitro and mini turbo',()=>{
  const g=race(),p=g.players[0];place(p,600,0,350);p.nitro=20;
  run(g,.8,{steer:-.28,drift:true});
  assert.equal(p.drifting,true);assert.ok(p.driftCharge>.7);assert.ok(Math.abs(p.slip)>.08);
  const before=p.nitro;run(g,1/60,{});
  assert.equal(p.drifting,false);assert.ok(p.miniBoost>0);assert.ok(p.nitro>before+15);
});
test('Holding drift on a straight does not farm nitro or trigger a mini turbo',()=>{
  const g=race(),p=g.players[0];place(p,300,0,300);p.nitro=20;
  run(g,1,{drift:true});run(g,1/60);
  assert.equal(p.driftCharge,0);assert.equal(p.miniBoost,0);assert.ok(p.nitro<23);
});
test('Normal steering is gentler while drifting retains a noticeably tighter turn',()=>{
  const normal=race(),drift=race();
  for(const g of [normal,drift])place(g.players[0],300,0,440);
  run(normal,.2,{steer:.5});run(drift,.2,{steer:.5,drift:true});
  assert.ok(normal.players[0].angle>.1&&normal.players[0].angle<.15);
  assert.ok(drift.players[0].angle>normal.players[0].angle*1.65);
  assert.ok(Math.abs(drift.players[0].slip)>Math.abs(normal.players[0].slip));
});
test('Grass makes inside cuts costly and blocks a fresh nitro burst',()=>{
  const g=race(),p=g.players[0];place(p,600,roadWidthAt(600)/2+25,400);
  run(g,.8,{nitro:true});assert.equal(p.offroad,true);assert.ok(p.speed<=RULES.grassSpeed+1);assert.ok(p.nitro>=70);
});
test('Head-on cars separate and exchange equal impulses, with an impact event',()=>{
  const g=race(2),[a,b]=g.players;a.x=100;a.y=100;b.x=145;b.y=100;a.vx=300;a.vy=0;b.vx=-300;b.vy=0;
  resolveCollisions(g);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=RULES.radius*2);
  assert.ok(a.vx<0&&b.vx>0);assert.ok(Math.abs(a.vx+b.vx)<1e-8);assert.equal(a.hitSerial,1);assert.equal(b.hitSerial,1);
});
test('Safety fence and tire stacks stop a boosted car escaping the circuit',()=>{
  const g=race(),p=g.players[0];place(p,500,roadWidthAt(500)/2+45,650);p.angle=Math.PI/2;p.vx=0;p.vy=650;
  run(g,.5,{nitro:true});const edge=nearestRoad(p.x,p.y);assert.ok(edge.distance<=edge.width/2+80-RULES.radius+.1);assert.ok(p.hitSerial>0);
});
test('Reverse start-line crossings and a teleport across the island cannot finish a lap',()=>{
  const g=race(),p=g.players[0];place(p,10,0,100);p.angle=Math.PI;p.vx=-100;p.vy=0;
  run(g,.4);assert.equal(p.checkpoint,0);assert.equal(p.lap,1);assert.equal(p.finishTime,null);
  const far=pointAt(TRACK.length*.8);p.x=far.x;p.y=far.y;step(g,1/60);
  assert.equal(p.checkpoint,0);assert.equal(p.finishTime,null);
});
test('All starting lanes finish exactly on the painted start stripe, independent of projection error',()=>{
  for(const lane of [-200,-138,-46,0,46,138,200]){
    const g=race(),p=g.players[0];place(p,TRACK.length*2-10,lane,440);p.checkpoint=31;p.lap=2;
    p.progress+=18; // A road-distance estimate alone must never award the finish.
    step(g,1/120);assert.equal(p.finishTime,null);assert.equal(g.firstFinishAt,null);
    run(g,.05);assert.notEqual(p.finishTime,null);assert.ok(p.finishTime>1/120&&p.finishTime<.05);
    assert.ok(Math.abs((p.x-START_FINISH.x)*START_FINISH.tx+(p.y-START_FINISH.y)*START_FINISH.ty)<1e-7);
    assert.equal(p.progress,TRACK.length*2);assert.equal(p.checkpoint,32);
    assert.equal(g.firstFinishAt,p.finishTime);assert.equal(g.phase,'playing');
  }
});
test('The shared stripe counts completed laps but rejects the initial launch, reverse and grass bypass',()=>{
  const launch=race();place(launch.players[0],-3,0,440);run(launch,.05);
  assert.equal(launch.players[0].checkpoint,0);assert.equal(launch.players[0].lap,1);
  const lap=race(),p=lap.players[0];place(p,TRACK.length-3,0,440);p.checkpoint=15;run(lap,.05);
  assert.equal(p.checkpoint,16);assert.equal(p.lap,2);assert.equal(p.finishTime,null);assert.ok(p.lastLap>0);
  const grass=race(),q=grass.players[0];place(q,TRACK.length*2-3,START_FINISH.width/2+25,440);q.checkpoint=31;q.lap=2;
  run(grass,.05);assert.equal(q.checkpoint,31);assert.equal(q.finishTime,null);
  const reverse=race(),r=reverse.players[0];place(r,TRACK.length*2+3,0,440);r.checkpoint=31;r.lap=2;r.angle=Math.PI;r.vx=-440;
  run(reverse,.05);assert.equal(r.checkpoint,31);assert.equal(r.finishTime,null);
});
test('A normal wide racing line counts both laps despite nearest-road projection discontinuities',()=>{
  const g=race(),p=g.players[0];let firstLap=null;
  // Reproduces a human taking different lines through the bends. Unlike the
  // centre-seeking bots, this accumulates >48 units of projection error per lap.
  for(let tick=0;tick<90*60&&p.finishTime===null;tick++){
    const near=nearestRoad(p.x,p.y),at=pointAt(near.s+105+p.speed*.241),lane=Math.sin(near.s/375+3)*71;
    const error=angleDelta(p.angle,Math.atan2(at.y+at.tx*lane-p.y,at.x-at.ty*lane-p.x));
    const turn=Math.abs(angleDelta(pointAt(near.s+55).angle,pointAt(near.s+320).angle));
    step(g,1/60,{p0:{steer:Math.max(-1,Math.min(1,error*3)),brake:Math.abs(error)>.8||turn>1.1,
      drift:Math.abs(error)>.18&&p.speed>180,nitro:Math.abs(error)<.12&&turn<.25}});
    if(p.checkpoint>=16&&firstLap===null)firstLap={time:g.time,lap:p.lap};
  }
  assert.ok(firstLap&&firstLap.time<40,'the first physical crossing must advance the lap');
  assert.equal(firstLap.lap,2);assert.notEqual(p.finishTime,null);assert.equal(p.checkpoint,32);
  assert.equal(p.progress,TRACK.length*2);assert.ok(p.finishTime<80);
});
test('Earned checkpoints plus a forward stripe crossing survive substantial distance-estimate drift',()=>{
  for(const [checkpoint,lap] of [[15,1],[31,2]])for(const offset of [-250,-80,80,250]){
    const g=race(),p=g.players[0],distance=(checkpoint+1)*TRACK.length/RULES.gates;
    place(p,distance-10,46,440);p.checkpoint=checkpoint;p.lap=lap;p.progress+=offset;
    step(g,1/120);assert.equal(p.checkpoint,checkpoint,'distance alone cannot award a lap');
    run(g,.05);assert.equal(p.checkpoint,checkpoint+1);assert.equal(p.lap,2);
    if(checkpoint===15){assert.equal(p.finishTime,null);assert.ok(Math.abs(p.progress-TRACK.length)<30,'crossing rebases the estimate for the next lap');}
    else{assert.notEqual(p.finishTime,null);assert.equal(p.progress,TRACK.length*2);}
  }
});
test('Physical checkpoint crossings survive a distance estimate more than a sector behind',()=>{
  const sector=TRACK.length/RULES.gates;
  for(const next of [1,7,15,17,23,31]){
    const g=race(),p=g.players[0];place(p,next*sector-5,0,440);
    p.checkpoint=next-1;p.lap=next<=16?1:2;p.progress-=sector+150;
    run(g,.05);
    assert.equal(p.checkpoint,next,'a crossed gate must not be lost to accumulated road-projection error');
    assert.ok(Math.abs(p.progress-next*sector)<30,'each real gate restores the local distance estimate');
  }
});
test('An overestimated distance cannot award checkpoints that the kart has not crossed',()=>{
  const g=race(),p=g.players[0],sector=TRACK.length/RULES.gates;
  place(p,sector-5,0,440);p.progress=sector*5;
  run(g,.05);assert.equal(p.checkpoint,1);assert.ok(p.progress<sector*1.1);
});
test('Intermediate gates reject reverse crossings, skipped sectors and recovery teleports',()=>{
  const sector=TRACK.length/RULES.gates;
  const reverse=race(),p=reverse.players[0],at=pointAt(7*sector+3);
  place(p,7*sector+3,0,440);p.checkpoint=6;p.angle+=Math.PI;p.vx=-at.tx*440;p.vy=-at.ty*440;
  run(reverse,.05);assert.equal(p.checkpoint,6);
  const shortcut=race(),q=shortcut.players[0];place(q,3*sector-5,0,440);q.progress=5*sector;
  run(shortcut,.05);assert.equal(q.checkpoint,0,'crossing a later sector cannot skip the pending first gate');
  const reset=race(),r=reset.players[0];place(r,8*sector,0,440);r.checkpoint=5;
  run(reset,.1,{recover:true});assert.equal(r.checkpoint,5);assert.ok(r.progress<5*sector);assert.equal(r.finishTime,null);
});
test('A solo driver still completes both laps and starts the finish window after projection drift',()=>{
  const g=race(),p=g.players[0];let disturbed=false;
  for(let tick=0;tick<90*60&&p.finishTime===null;tick++){
    step(g,1/60,{p0:botInput(g,p)});
    if(!disturbed&&p.checkpoint===8){p.progress-=1200;disturbed=true;}
  }
  assert.equal(disturbed,true);assert.notEqual(p.finishTime,null);assert.equal(p.checkpoint,32);
  assert.equal(g.firstFinishAt,p.finishTime);assert.ok(finishRemaining(g)>9.9);
  run(g,10.1);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p0']);
});
test('Recovery returns behind the last checkpoint, costs nitro and has a cooldown',()=>{
  const g=race(),p=g.players[0];p.checkpoint=5;place(p,TRACK.length*5.8/RULES.gates,120,300);p.nitro=70;
  assert.equal(recover(g,p),true);assert.equal(p.checkpoint,5);assert.ok(p.progress<5*TRACK.length/RULES.gates);assert.equal(p.nitro,55);assert.equal(p.speed,0);
  assert.equal(recover(g,p),false);assert.equal(p.nitro,55);
});
test('Four- and eight-kart packs complete both laps through every gate in finish order',()=>{
  for(const count of [4,8]){
    const g=createGame(Array.from({length:count},(_,i)=>createPlayer('p'+i,'Bot '+i,true,i)));start(g);
    for(let n=0;n<125*60&&g.phase!=='ended';n++)step(g,1/60);
    assert.equal(g.phase,'ended');assert.equal(g.endReason,'finish');assert.ok(g.time<90);
    const list=standings(g);assert.deepEqual(g.winners,[list[0].id]);
    for(const p of list){
      assert.equal(p.checkpoint,32);assert.ok(p.finishTime>45&&p.finishTime<90);assert.ok(Number.isFinite(p.nitro));assert.ok(p.bestLap>20);
      assert.ok(Math.abs((p.x-START_FINISH.x)*START_FINISH.tx+(p.y-START_FINISH.y)*START_FINISH.ty)<1e-7);
    }
    assert.deepEqual(list.map(p=>p.score),POINTS[count]);
    const snapshot=JSON.stringify(g);step(g,.1);assert.equal(JSON.stringify(g),snapshot);
  }
});
test('A finished leader ends the race after ten seconds even if another racer is stuck',()=>{
  const g=race(2);g.players[1].bot=true;
  for(let n=0;n<120*60&&g.phase!=='ended';n++)step(g,1/60);
  assert.equal(g.phase,'ended');assert.equal(g.endReason,'finish');assert.equal(g.players[0].finishTime,null);
  assert.deepEqual(g.winners,['p1']);assert.ok(Math.abs(g.time-g.firstFinishAt-10)<1e-8);assert.ok(g.players.every(p=>p.speed===0));
});
test('Finishing alone enters the full ten-second window and freezes driving input',()=>{
  const g=race(),p=g.players[0];place(p,TRACK.length*2-3,0,440);p.checkpoint=31;p.lap=2;
  p.drifting=true;p.boostLeft=.5;run(g,.05);
  assert.equal(g.phase,'playing');assert.ok(p.finishTime!==null);assert.equal(finishRemaining(g)>9.9,true);
  assert.equal(p.drifting,false);assert.equal(p.boostLeft,0);
  const position=[p.x,p.y,p.progress,p.nitro];
  run(g,9.9,{steer:1,nitro:true,recover:true});
  assert.equal(g.phase,'playing');assert.deepEqual([p.x,p.y,p.progress,p.nitro],position);
  run(g,.1);assert.equal(g.phase,'ended');assert.equal(finishRemaining(g),0);
  assert.equal(g.time,g.firstFinishAt+10);
});
test('The earliest crossing in a physics step starts the finish window regardless of roster order',()=>{
  const g=race(2);g.time=40;
  place(g.players[0],TRACK.length*2-3,-46,440);place(g.players[1],TRACK.length*2-1,46,440);
  for(const p of g.players){p.checkpoint=31;p.lap=2;}
  step(g,1/120);
  assert.ok(g.players.every(p=>p.finishTime!==null));assert.equal(standings(g)[0].id,'p1');
  assert.equal(g.firstFinishAt,g.players[1].finishTime);assert.equal(g.phase,'playing');
});
test('Settlement takes the final order exactly at the deadline, including a last-second overtake',()=>{
  const g=race(4);g.firstFinishAt=1;g.time=10.95;
  const [winner,fast,slow,finisher]=g.players;
  winner.finishTime=1;winner.progress=TRACK.length*2;finisher.finishTime=2;finisher.progress=TRACK.length*2;
  place(fast,TRACK.length+500,-46,650);fast.boostLeft=1;
  place(slow,TRACK.length+520,46,0);
  assert.deepEqual(standings(g).map(p=>p.id),['p0','p3','p2','p1']);
  const startX=fast.x;step(g,.1);
  assert.equal(g.phase,'ended');assert.equal(g.time,11);assert.equal(g.endReason,'finish');
  assert.ok(fast.x-startX<34,'no movement can happen beyond the remaining 0.05 seconds');
  assert.deepEqual(standings(g).map(p=>p.id),['p0','p3','p1','p2']);
  assert.deepEqual(standings(g).map(p=>p.place),[1,2,3,4]);
  assert.deepEqual(standings(g).map(p=>p.score),POINTS[4]);
  const snapshot=JSON.stringify(g);step(g,.1);assert.equal(JSON.stringify(g),snapshot);
});
test('A leader crossing near the time limit still grants the full finish window',()=>{
  const g=race(2);g.time=119.95;
  place(g.players[0],TRACK.length*2-2,0,440);g.players[0].checkpoint=31;g.players[0].lap=2;
  step(g,.1);assert.equal(g.phase,'playing');assert.ok(g.firstFinishAt<120);assert.ok(g.time>=120);
  run(g,9.8);assert.equal(g.phase,'playing');run(g,.2);assert.equal(g.phase,'ended');
  assert.equal(g.endReason,'finish');assert.equal(g.time,g.firstFinishAt+10);
});
test('The time limit ends an unfinished race using actual forward progress',()=>{
  const g=race(2);g.duration=1;run(g,1.1);
  assert.equal(g.phase,'ended');assert.equal(g.endReason,'time');assert.equal(g.firstFinishAt,null);
  assert.deepEqual(g.winners,['p0','p1']);assert.ok(g.players.every(p=>p.place===1&&p.roundPoints===7.5));
});
test('Rally camera follows the nose even while stationary or drifting sideways',()=>{
  const p={x:100,y:200,angle:-Math.PI/2,vx:600,vy:0};
  const camera=followCamera(null,p,1/60);assert.deepEqual(camera,{x:100,y:200,angle:-Math.PI/2});
  assert.deepEqual(followCamera(camera,{...p,vx:-600},1/60),camera);
});
test('Rally camera takes the short turn across the angle boundary without snapping',()=>{
  const camera={x:100,y:200,angle:Math.PI-.02},p={x:100,y:200,angle:-Math.PI+.02};
  const next=followCamera(camera,p,1/60);
  assert.ok(next.angle>camera.angle&&next.angle<Math.PI+.02);
  const corner=followCamera({x:0,y:0,angle:0},{x:100,y:100,angle:Math.PI/2},1/60);
  assert.ok(corner.angle>0&&corner.angle<Math.PI/2);assert.ok(corner.x>0&&corner.x<100);
});
test('Rally camera smoothing settles consistently at 30, 60 and 120 FPS',()=>{
  const cameras=[30,60,120].map(hz=>{
    let camera={x:0,y:0,angle:0};
    for(let n=0;n<hz;n++)camera=followCamera(camera,{x:100,y:200,angle:Math.PI/2},1/hz);
    return camera;
  });
  for(const camera of cameras)for(const key of ['x','y','angle'])assert.ok(Math.abs(camera[key]-cameras[0][key])<1e-8);
});
test('Low rally camera keeps the local kart below center across headings and viewport shapes',()=>{
  for(const h of [300,380,630,850])for(const angle of [-Math.PI,-1,0,1,Math.PI]){
    const camera={x:1000,y:1000,angle},view=perspectiveView(camera,1280,h),at=projectPoint(view,1000,1000);
    assert.ok(Math.abs(at.x-640)<1e-8);assert.ok(Math.abs(at.y/h-.73)<1e-8);assert.ok(at.scale>0);
    const ahead=projectPoint(view,1000+view.fx*1000,1000+view.fy*1000);
    assert.ok(ahead.y<at.y&&ahead.y>view.horizon);assert.ok(ahead.scale<at.scale);
  }
});
test('Low rally projection agrees with the road sampling rays during a turn or sideways slide',()=>{
  for(const angle of [-2.9,-1.3,.7,2.8]){
    const view=perspectiveView({x:1500,y:1300,angle},1280,630);
    for(const [side,forward] of [[-120,0],[80,200],[200,1100]]){
      const x=1500+view.rx*side+view.fx*forward,y=1300+view.ry*side+view.fy*forward,at=projectPoint(view,x,y);
      const depth=view.focal*view.height/(at.y-view.horizon),scale=view.focal/depth,lateral=(at.x-view.w/2)/scale;
      assert.ok(Math.abs(view.x+view.fx*depth+view.rx*lateral-x)<1e-7);
      assert.ok(Math.abs(view.y+view.fy*depth+view.ry*lateral-y)<1e-7);
    }
  }
});
test('Low rally camera clips objects behind the camera instead of drawing inverted giant sprites',()=>{
  const view=perspectiveView({x:1000,y:1000,angle:0},1280,630);
  assert.equal(projectPoint(view,view.x,view.y),null);
  assert.equal(projectPoint(view,view.x-300,view.y),null);
  assert.equal(projectPoint(view,view.x+view.near,view.y),null);
  assert.ok(Number.isFinite(projectPoint(view,view.x+view.near+1,view.y).scale));
});

test('Rally accepts online party frames and leaves its start gate once asked',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C')]);
  assert.equal(g.phase,'ready');assert.equal(needsStart(g),true);
  start(g);assert.equal(g.phase,'countdown');assert.equal(needsStart(g),false);
  // countdown must run through the shared tick loop before driving counts
  for(let i=0;i<100;i++)step(g,1/30,{});
  assert.equal(g.phase,'playing');
  const a=g.players[0],b=g.players[1],c=g.players[2];
  const frames={a:{x:1,jump:true},b:{x:-0.7,y:0,dash:true},c:{steer:-1,brake:false,drift:false,nitro:false}};
  for(let i=0;i<30;i++)step(g,1/30,frames);
  assert.ok(a.speed>RULES.speed*.8,'x=1 steers and auto-accelerates');
  assert.ok(a.nitro<70,'jump maps to nitro');
  assert.ok(b.drifting||b.driftCharge>0,'dash maps to drift');
  assert.ok(b.speed>RULES.grassSpeed,'a drift frame still accelerates');
  assert.ok(Math.abs(c.speed-a.speed)>1,'native steer field still works alongside party frames');
});

test('Rally maps the touch BRAKE button (action) and treats held frames as drift',()=>{
  const drive=(g,ticks,frame)=>{for(let i=0;i<ticks;i++)step(g,1/30,{a:frame});};
  // Drift: hold a dash frame while turning at speed.
  const driftGame=createGame([createPlayer('a','A'),createPlayer('b','B')]);
  start(driftGame);drive(driftGame,100,{x:0});
  const a=driftGame.players[0];let drifted=false;
  for(let i=0;i<25;i++){drive(driftGame,1,{x:-.6,dash:true});if(a.drifting)drifted=true;}
  assert.ok(drifted,'held dash keeps the drift state');
  // Brake: straight-line speed must fall quickly when action=true arrives.
  const brakeGame=createGame([createPlayer('a','A'),createPlayer('b','B')]);
  start(brakeGame);drive(brakeGame,100,{x:0});
  const b=brakeGame.players[0];drive(brakeGame,45,{x:0});
  const peak=b.speed;
  drive(brakeGame,25,{x:0,action:true});
  assert.ok(b.speed<peak*.75,'action=true brakes the kart ('+peak.toFixed(0)+' -> '+b.speed.toFixed(0)+')');
});
