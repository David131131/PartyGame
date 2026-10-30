import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayer,createGame,start,step,resolveCollisions,radiusAt,windAt,spectatorView,RULES} from '../public/sumo.js';
import {sumoCameraFor} from '../public/sumoRenderer.js';
function fixture(n=2){
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'Slime '+i,false,i,17)));
  g.phase='playing';g.time=0;g.players.forEach((p,i)=>Object.assign(p,{x:-2+i*4,y:0,facingX:1,facingY:0}));return g;
}
function run(g,seconds,input={},hz=60){for(let n=0;n<Math.round(seconds*hz)&&g.phase!=='ended';n++)step(g,1/hz,input);}
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,`${a} ≈ ${b}`);
test('sumo camera: closer local-player framing works on desktop and landscape phone without changing physics',()=>{
  const g=fixture(4),p=g.players[0];p.x=3;p.y=-4;
  const positioned=JSON.stringify(g);
  for(const [w,h] of [[1280,500],[852,250]]){
    const camera=sumoCameraFor(g,p.id,w,h);
    near(camera.cx+p.x*camera.scale,w*.5);near(camera.cy+p.y*camera.scale,h*.56);
    const oldScale=Math.min(h*(h<390?.37:.39),w*.3)/g.startRadius;
    assert.ok(camera.scale>oldScale*1.5&&camera.scale<oldScale*2);
    assert.ok(h/camera.scale>10,'close framing still leaves room to see an approaching ram');
  }
  assert.equal(JSON.stringify(g),positioned);
});
test('sumo camera: smooth following and spectator transitions agree at 30/60/120 FPS',()=>{
  const end=[];
  for(const hz of [30,60,120]){
    const g=fixture(),p=g.players[0];let camera=sumoCameraFor(g,p.id,1280,500);p.x=4;p.y=3;
    const initial=camera;camera=sumoCameraFor(g,p.id,1280,500,null,camera,1/hz);
    assert.ok(camera.x>initial.x&&camera.x<p.x,'movement eases toward the target instead of snapping');
    for(let n=1;n<hz/2;n++)camera=sumoCameraFor(g,p.id,1280,500,null,camera,1/hz);
    assert.ok(Math.hypot(camera.x-p.x,camera.y-p.y)<.03);end.push(camera);
  }
  for(const camera of end){near(camera.x,end[0].x);near(camera.y,end[0].y);}
});
test('sumo camera: spectating follows the selected survivor and never follows a falling body',()=>{
  const g=fixture(4);g.players[0].alive=false;g.players[0].x=1000;
  let camera=sumoCameraFor(g,'p0',1280,500,'p2');near(camera.x,g.players[2].x);
  const previous=camera;camera=sumoCameraFor(g,'p0',1280,500,'p3',camera,1/60);
  assert.ok(camera.x>previous.x&&camera.x<g.players[3].x,'switching targets pans smoothly');
  g.players[3].alive=false;camera=sumoCameraFor(g,'p0',1280,500,'p3');near(camera.x,g.players[1].x);
  g.players.forEach(p=>p.alive=false);camera=sumoCameraFor(g,'p0',1280,500,'p3');near(camera.x,0);near(camera.y,0);
});
test('sumo camera: shrinking keeps zoom stable; resizing and new rounds reset framing safely',()=>{
  const g=fixture(),p=g.players[0],camera=sumoCameraFor(g,p.id,1280,500);g.radius*=.2;
  near(sumoCameraFor(g,p.id,1280,500,null,camera,1/60).scale,camera.scale);
  p.x=4;p.y=3;
  for(const dt of [NaN,-1,0]){
    const held=sumoCameraFor(g,p.id,1280,500,null,camera,dt);near(held.x,camera.x);near(held.y,camera.y);
  }
  const resized=sumoCameraFor(g,p.id,852,250,null,camera,1/60);near(resized.x,p.x);near(resized.y,p.y);
  const next=createGame(g.players),reset=sumoCameraFor(next,p.id,1280,500);near(reset.x,next.players[0].x);near(reset.y,next.players[0].y);
  const resumed=sumoCameraFor(g,p.id,1280,500,null,camera,60);assert.ok(resumed.x>camera.x&&resumed.x<p.x);
});
test('sumo: 2–8 unique safe starts preserve identities, accessories, skins and cumulative scores',()=>{
  for(let n=2;n<=8;n++){
    const roster=Array.from({length:n},(_,i)=>({...createPlayer('p'+i,'Slime '+i,false,i,17),skin:'rainbow',score:12,alive:false}));
    const before=JSON.stringify(roster),g=createGame(roster);
    assert.equal(JSON.stringify(roster),before);assert.equal(g.phase,'ready');
    for(const [i,p] of g.players.entries()){
      assert.equal(p.alive,true);assert.equal(p.hat,17);assert.equal(p.skin,'rainbow');assert.equal(p.score,12);
      assert.ok(Math.hypot(p.x,p.y)<g.radius-1);assert.equal(p.charge,0);
      for(const q of g.players.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>g.bodyRadius*2);
    }
  }
});
test('sumo: no movement or charging before the 3-2-1 countdown completes',()=>{
  const g=createGame([createPlayer('p0','A'),createPlayer('p1','B')]),p=g.players[0],before=[p.x,p.y];
  run(g,1,{p0:{x:1,charge:true}});assert.deepEqual([p.x,p.y],before);assert.equal(g.time,-3);
  start(g);run(g,2.9,{p0:{x:1,charge:true}});assert.equal(g.phase,'countdown');assert.equal(p.charge,0);assert.deepEqual([p.x,p.y],before);
  run(g,.2,{p0:{x:1,charge:true}});assert.equal(g.phase,'playing');assert.ok(p.charge>0);
});
test('sumo: charging slows movement, caps at maximum and never auto-fires while held',()=>{
  const a=fixture(),b=fixture();run(a,.4,{p0:{x:-1,charge:true}});run(b,.4,{p0:{x:-1}});
  near((a.players[0].x+2)/(b.players[0].x+2),RULES.chargeSlow);
  const g=fixture();run(g,3,{p0:{charge:true}});assert.equal(g.players[0].charge,g.chargeMax);assert.equal(g.players[0].launchSerial,0);
  step(g,1/120,{p0:{charge:false}});assert.equal(g.players[0].launchSerial,1);assert.ok(g.players[0].dashLeft>0);
});
test('sumo: longer charge launches harder in the last aimed direction; holding cannot repeat a launch',()=>{
  const a=fixture(),b=fixture();run(a,.2,{p0:{charge:true,x:0,y:-1}});run(b,1.3,{p0:{charge:true,x:0,y:-1}});
  for(const g of [a,b])step(g,1/120,{p0:{charge:false}});
  assert.ok(Math.hypot(b.players[0].vx,b.players[0].vy)>Math.hypot(a.players[0].vx,a.players[0].vy)+4);
  assert.ok(b.players[0].vy<0);near(b.players[0].vx,0);
  const g=fixture();run(g,.1,{p0:{charge:true}});step(g,1/120);assert.equal(g.players[0].launchSerial,1);
  run(g,.4,{p0:{charge:true}});assert.equal(g.players[0].launchSerial,1,'a press during recovery cannot bypass the cooldown');
});
test('sumo: a missed attack carries momentum into a risky slide instead of stopping on release',()=>{
  const g=fixture(),p=g.players[0];g.startRadius=g.radius=20;g.players[1].y=5;
  run(g,1.3,{p0:{charge:true}});step(g,1/120);run(g,.4,{p0:{x:-1}});
  assert.equal(p.dashLeft,0);assert.ok(p.slipLeft>0);assert.ok(p.vx>3,'reverse steering does not instantly cancel a whiff');
});
test('sumo: collision transfers momentum symmetrically and propagates through a pile',()=>{
  const g=fixture(),[a,b]=g.players;a.x=-.5;b.x=.5;a.vx=8;b.vx=-8;resolveCollisions(g);
  assert.ok(a.vx<0&&b.vx>0);near(a.vx+b.vx,0);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>g.bodyRadius*2-.001);
  const chain=fixture(3),[one,two,three]=chain.players;[one,two,three].forEach((p,i)=>{p.x=i;p.y=0;});one.vx=14;one.dashLeft=.3;
  resolveCollisions(chain);assert.ok(three.vx>5,'the last slime receives the chain impact');assert.ok(two.hitSerial>0&&three.hitSerial>0);
});
test('sumo: 30/60/120 FPS share launch physics and fast rams cannot tunnel through a victim',()=>{
  const states=[];
  for(const hz of [30,60,120]){
    const g=fixture();g.startRadius=g.radius=20;g.players[1].y=6;
    run(g,.6,{p0:{x:0,y:1,charge:true}},hz);run(g,.3,{},hz);states.push(g.players[0]);
    const hit=fixture(),[a,b]=hit.players;a.x=-1.8;b.x=0;a.vx=15;a.dashLeft=.3;
    run(hit,.15,{},hz);assert.ok(b.hitSerial>0);assert.ok(b.vx>0);
  }
  for(const p of states)for(const field of ['x','y','vx','vy','charge','dashLeft','readyAt'])near(p[field],states[0][field]);
});
test('sumo: focus loss / cancelled touch safely discards a charge rather than launching',()=>{
  const g=fixture(),p=g.players[0];run(g,.7,{p0:{charge:true}});assert.equal(p.charging,true);
  step(g,1/60,{p0:{cancelCharge:true,charge:false}});run(g,.1);
  assert.equal(p.charging,false);assert.equal(p.charge,0);assert.equal(p.launchSerial,0);
  step(g,1/60,{p0:{charge:true}});assert.equal(p.charging,true);
});
test('sumo: shrinking is gradual and wind warns before applying a directional gust',()=>{
  const g=fixture();near(radiusAt(g,0),g.startRadius);near(radiusAt(g,12),g.startRadius);
  assert.ok(radiusAt(g,45)>radiusAt(g,68));assert.ok(radiusAt(g,68)>radiusAt(g,84));near(radiusAt(g,90),0);
  assert.equal(windAt(g,30.5).phase,'warning');assert.equal(windAt(g,30.5).strength,0);
  assert.equal(windAt(g,32.5).phase,'gust');assert.ok(windAt(g,32.5).strength>0);assert.equal(windAt(g,37).phase,'calm');
  const calm=fixture(),gust=fixture();calm.time=gust.time=32.5;calm.windStart=1000;
  step(calm,1/60);step(gust,1/60);assert.ok(Math.hypot(gust.players[0].vx,gust.players[0].vy)>Math.hypot(calm.players[0].vx,calm.players[0].vy));
});
test('sumo: the last survivor wins once; a genuinely simultaneous final double fall is a draw',()=>{
  for(const reversed of [false,true]){
    const g=fixture(),[a,b]=g.players;a.x=0;b.x=g.radius+2;if(reversed)g.players.reverse();
    run(g,.2);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p0']);assert.equal(a.alive,true);assert.equal(b.alive,false);assert.equal(a.score,10);
    const final=JSON.stringify(g);run(g,2,{p1:{charge:true,x:-1}});assert.equal(JSON.stringify(g),final);
  }
  const g=fixture();g.players[0].x=-g.radius-2;g.players[1].x=g.radius+2;run(g,.2);
  assert.equal(g.phase,'ended');assert.deepEqual(g.winners,[]);assert.equal(g.players[0].eliminatedAt,g.players[1].eliminatedAt);assert.ok(g.players.every(p=>p.score===7.5));
});
test('sumo: a recent pusher earns the knockout, fallen bodies stop colliding and restarting clears mechanics',()=>{
  const g=fixture(3),[a,b,c]=g.players;a.x=0;b.x=g.radius+2;c.x=-2;b.lastHitBy=a.id;b.lastHitAt=0;
  run(g,.2);assert.equal(b.alive,false);assert.equal(a.knockouts,1);assert.equal(g.phase,'playing');
  const before=[b.x,b.y];run(g,.2,{p1:{charge:true,x:-1}});assert.deepEqual([b.x,b.y],before);
  const next=createGame(g.players);assert.ok(next.players.every(p=>p.alive&&p.fallAt===null&&p.charge===0&&p.launchSerial===0&&p.knockouts===0));
});
test('sumo: spectator switching only follows survivors and resets for the next round',()=>{
  const g=fixture(4);assert.equal(spectatorView(g,'p0').active,false);g.players[0].alive=false;
  assert.equal(spectatorView(g,'p0').target.id,'p1');assert.equal(spectatorView(g,'p0','p1',1).target.id,'p2');assert.equal(spectatorView(g,'p0','p1',-1).target.id,'p3');
  g.players[2].alive=false;assert.equal(spectatorView(g,'p0','p2').target.id,'p1');
  assert.equal(spectatorView(createGame(g.players),'p0','p3').active,false);
});
test('sumo: keyboard cardinal, diagonal and full-stick movement share one speed; invalid inputs stay finite',()=>{
  const distances=[];
  for(const input of [{x:-1,y:0},{x:0,y:-1},{x:-1,y:-1},{x:-Math.SQRT1_2,y:-Math.SQRT1_2}]){
    const g=fixture(),p=g.players[0],before={x:p.x,y:p.y};run(g,.2,{p0:input});distances.push(Math.hypot(p.x-before.x,p.y-before.y));
  }
  distances.forEach(d=>near(d,distances[0]));const g=fixture();run(g,.2,{p0:{x:NaN,y:Infinity}});assert.ok(g.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.vx)));
  const before=JSON.stringify(g);step(g,NaN);step(g,-1);assert.equal(JSON.stringify(g),before);
});
test('sumo: 2–8 practice opponents use real charge/release and finish inside the 90-second limit',()=>{
  for(const count of [2,4,8]){
    const g=createGame(Array.from({length:count},(_,i)=>createPlayer('p'+i,'Bot '+i,true,i)));start(g);
    let launches=0,hit=false;
    for(let tick=0;tick<94*60&&g.phase!=='ended';tick++){
      step(g,1/60);launches=Math.max(launches,g.players.reduce((n,p)=>n+p.launchSerial,0));hit||=g.players.some(p=>p.hitSerial>0);
    }
    assert.equal(g.phase,'ended');assert.ok(g.time<=90+1e-7);assert.ok(launches>2);assert.equal(hit,true);assert.ok(g.players.filter(p=>p.alive).length<=1);
  }
});
