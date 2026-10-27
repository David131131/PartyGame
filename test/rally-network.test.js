import test from 'node:test';
import assert from 'node:assert/strict';
import * as rally from '../public/rally.js';
import {pointAt} from '../public/rallyTrack.js';
import {POINTS} from '../public/engine.js';
import {RoundPrediction} from '../public/roundPrediction.js';
import {enqueueRound,roundInputs,releaseRound,INPUT_DT} from '../realtimeSync.js';
const copy=structuredClone,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≈ ${b}`);
function place(p,s,lane=0,speed=350){const at=pointAt(s);Object.assign(p,{x:at.x-at.ty*lane,y:at.y+at.tx*lane,angle:at.angle,progress:s,roadS:at.s,speed,vx:at.tx*speed,vy:at.ty*speed});}
function fixture(){
  const g=rally.createGame([rally.createPlayer('me','Driver'),rally.createPlayer('other','Rival')]);
  g.phase='playing';g.time=1;g.players.forEach(p=>p.ackSeq=0);
  place(g.players[0],400);place(g.players[1],rally.TRACK.length*.5);return g;
}
test('Rally prediction: steering, drift and nitro respond before any packet using real driving physics',()=>{
  const g=fixture(),before=JSON.stringify(g),p=new RoundPrediction();p.receive(g,'me','rally',1,0);
  p.advance(INPUT_DT,{x:-.3,dash:true,jump:true});
  assert.ok(p.local.x>g.players[0].x);assert.ok(p.local.angle<g.players[0].angle);
  assert.equal(p.local.drifting,true);assert.ok(p.local.boostLeft>0);assert.ok(p.local.nitro<36);
  assert.equal(JSON.stringify(g),before,'shared snapshot and opponents stay untouched');
  const server=copy(g);rally.step(server,INPUT_DT,{me:p.pending[0]});
  for(const key of ['x','y','angle','speed','nitro','progress'])near(p.local[key],server.players[0][key]);
  assert.equal(p.local.checkpoint,g.players[0].checkpoint);assert.equal(p.local.finishTime,null);
});
test('Rally prediction: held drift works at 30/60/120 FPS while a nitro press spends once',()=>{
  const states=[];
  for(const fps of [30,60,120]){
    const p=new RoundPrediction();p.receive(fixture(),'me','rally',1,0);
    let press=true;
    for(let n=0;n<fps*.4;n++)if(p.advance(1/fps,{x:-.2,dash:true,jump:press}))press=false;
    assert.ok(p.pending.every(f=>f.dash));assert.equal(p.pending.filter(f=>f.jump).length,1);
    assert.equal(p.local.drifting,true);assert.ok(p.local.driftCharge>.39);states.push(p.local);
  }
  for(const p of states)for(const key of ['x','y','angle','driftCharge','nitro'])near(p[key],states[0][key]);
});
test('Rally prediction: acknowledgement replays only outstanding inputs without double-spending nitro',()=>{
  const server=fixture(),p=new RoundPrediction();p.receive(copy(server),'me','rally',1,0);
  for(let i=0;i<24;i++)p.advance(INPUT_DT,{x:-.1,dash:true,jump:i===0});
  const expected=copy(p.local);
  for(const frame of p.pending.slice(0,14)){rally.step(server,INPUT_DT,{me:frame});server.players[0].ackSeq=frame.seq;}
  p.receive(copy(server),'me','rally',1,250);assert.equal(p.pending.length,10);
  for(const key of ['x','y','angle','nitro','driftCharge'])near(p.local[key],expected[key]);
  p.receive(copy(server),'me','rally',1,251);near(p.local.nitro,expected.nitro);
});
test('Rally prediction: 200ms RTT, jitter and a missing packet keep immediate steering and bounded reconciliation',()=>{
  const server=fixture(),p=new RoundPrediction(),controllers={},events=[];
  p.receive(copy(server),'me','rally',1,0);let maxError=0;
  for(let tick=0;tick<240;tick++){
    const now=tick*1000/60;events.sort((a,b)=>a.at-b.at);
    while(events[0]?.at<=now)events.shift().run();
    if(tick<160){
      const input={x:tick<30?-.2:tick<60?.2:0,dash:tick<60,jump:tick===5,action:tick>=100};
      p.advance(INPUT_DT,input);p.view(now);
      if(tick===0){assert.ok(p.local.angle<0);assert.equal(server.players[0].angle,0);}
    }
    if(tick%2===0){const frames=copy(p.batch());p.sent(frames.at(-1)?.seq);if(tick!==40&&frames.length){const at=now+90+(tick%7)*3;events.push({at,run:()=>enqueueRound(controllers,'me',frames,at,'rally')});}}
    rally.step(server,INPUT_DT,roundInputs(server,controllers,{},now));
    if(tick%2===0){const state=copy(server),at=now+90+(tick%5)*4;events.push({at,run:()=>p.receive(state,'me','rally',1,at)});}
    assert.ok(p.pending.length<=30);assert.ok(Number.isFinite(p.local.angle));
    maxError=Math.max(maxError,Math.hypot(p.local.x-server.players[0].x,p.local.y-server.players[0].y));
  }
  assert.ok(maxError<180,`corrections remain under one road half-width (${maxError.toFixed(1)})`);
  p.receive(copy(server),'me','rally',1,4100);assert.equal(p.pending.length,0);
  for(const key of ['x','y','angle','nitro'])near(p.local[key],server.players[0][key]);
});
test('Rally prediction: remote high-speed karts interpolate position and take the short angle across ±pi',()=>{
  const p=new RoundPrediction(),a=fixture();a.players[1].angle=Math.PI-.04;p.receive(copy(a),'me','rally',1,0);
  const b=copy(a);b.time+=1/30;b.players[1].x+=21;b.players[1].angle=-Math.PI+.04;p.receive(b,'me','rally',1,33);
  const view=p.view(86).players[1];assert.ok(view.x>a.players[1].x&&view.x<b.players[1].x);assert.ok(Math.abs(view.angle-Math.PI)<.01);
  b.players[1].recoverAt=b.time;b.players[1].x+=1000;p.receive(copy(b),'me','rally',1,66);
  assert.equal(p.view(100).players[1].x,b.players[1].x,'recovery snaps instead of sweeping through the map');
});
test('Rally prediction: recovery is immediate, consumes nitro once, and server finish/result state wins',()=>{
  const g=fixture();g.players[0].checkpoint=2;place(g.players[0],rally.TRACK.length*.18);
  const p=new RoundPrediction();p.receive(copy(g),'me','rally',1,0);p.advance(INPUT_DT,{interact:true});
  assert.ok(p.local.progress<rally.TRACK.length*2/g.gates);near(p.local.nitro,55);
  const server=copy(g);rally.step(server,INPUT_DT,{me:p.pending[0]});server.players[0].ackSeq=1;p.receive(server,'me','rally',1,30);
  near(p.local.x,server.players[0].x);near(p.local.nitro,55);
  const finished=copy(server);finished.players[0].finishTime=119;finished.players[0].speed=0;finished.firstFinishAt=119;finished.time=120.02;
  p.receive(finished,'me','rally',1,60);assert.equal(p.advance(INPUT_DT,{jump:true,x:1}),false);assert.ok(p.view(100).time>120);
  finished.phase='ended';finished.players[0].score=25;finished.winners=['me'];p.receive(copy(finished),'me','rally',1,100);
  assert.equal(p.view(1000).players[0].score,25);assert.deepEqual(p.view(1000).winners,['me']);
  p.receive(fixture(),'me','rally',2,1100);assert.equal(p.seq,0);assert.equal(p.pending.length,0);assert.equal(p.local.finishTime,null);
});
test('Rally transport: gaps retain steering, brake and drift but never replay nitro or recovery',()=>{
  const g=fixture(),controllers={};enqueueRound(controllers,'me',[{seq:1,x:.5,action:true,dash:true,jump:true,interact:true}],0,'rally');
  assert.equal(roundInputs(g,controllers,{},0).me.jump,true);
  for(const time of [17,34,51]){const input=roundInputs(g,controllers,{},time).me;assert.equal(input.x,.5);assert.equal(input.action,true);assert.equal(input.dash,true);assert.equal(input.jump,false);assert.equal(input.interact,false);}
  enqueueRound(controllers,'me',[{seq:2,x:0,action:false,dash:false}],70,'rally');assert.equal(roundInputs(g,controllers,{},70).me.dash,false);
  releaseRound(g,controllers,'me');assert.deepEqual(roundInputs(g,controllers,{},80),{});
  enqueueRound(controllers,'me',[{seq:3,x:1,dash:true}],90,'rally');roundInputs(g,controllers,{},90);
  assert.deepEqual(roundInputs(g,controllers,{},441),{});
});
test('Rally transport: a coalesced backlog preserves one boost press without granting extra ticks',()=>{
  const g=fixture(),controllers={};
  const frames=Array.from({length:20},(_,i)=>({seq:i+1,x:.1,dash:true,jump:i===0}));
  enqueueRound(controllers,'me',frames,0,'rally');assert.equal(controllers.me.queue.length,6);
  let presses=0;for(let i=0;i<10;i++)presses+=Number(roundInputs(g,controllers,{},i*16).me?.jump||false);
  assert.equal(presses,1);assert.equal(g.players[0].ackSeq,20);
});
test('Rally driving: down brakes, up does not, and boost ends with gradual deceleration',()=>{
  const down=fixture(),up=fixture();
  for(let i=0;i<20;i++){rally.step(down,INPUT_DT,{me:{y:1}});rally.step(up,INPUT_DT,{me:{y:-1}});}
  assert.ok(down.players[0].speed<200);assert.ok(up.players[0].speed>400);
  const g=fixture(),p=g.players[0];place(p,400,0,650);p.boostLeft=.001;
  rally.step(g,INPUT_DT);assert.ok(p.speed>630,'boost must not snap from 650 to 460');
});
test('Rally scoring: placement adds to existing party points and disconnected cars do not collide',()=>{
  const g=fixture();g.players[0].score=31;g.players[1].score=19;g.duration=g.time+INPUT_DT;
  rally.step(g,INPUT_DT);assert.equal(g.phase,'ended');assert.equal(g.players[0].score,31+POINTS[2][1]);assert.equal(g.players[1].score,19+POINTS[2][0]);
  const race=fixture(),[retired,driver]=race.players;retired.alive=false;place(driver,400);Object.assign(retired,{x:driver.x,y:driver.y});
  const x=retired.x;rally.step(race,INPUT_DT);assert.equal(retired.x,x);assert.equal(driver.hitSerial,0);assert.equal(rally.standings(race).at(-1).id,retired.id);
});
