import test from 'node:test';
import assert from 'node:assert/strict';
import * as sumo from '../public/sumo.js';
import {RoundPrediction} from '../public/roundPrediction.js';
import {enqueueRound,roundInputs,releaseRound,INPUT_DT} from '../realtimeSync.js';
const copy=structuredClone,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≈ ${b}`);
function fixture(){const g=sumo.createGame([sumo.createPlayer('me','Me'),sumo.createPlayer('other','Rival')]);g.phase='playing';g.time=1;g.players[1].x=5;g.players[1].y=4;for(const p of g.players)p.ackSeq=0;return g;}
test('Sumo prediction: immediate held charging and release match server substeps without snapshot, collision or score authority',()=>{
 const server=fixture(),prediction=new RoundPrediction();prediction.receive(copy(server),'me','sumo',1,0);
 for(let i=0;i<24;i++){const input={x:.25,dash:i<20};prediction.advance(INPUT_DT,input);const frame=prediction.pending.at(-1);sumo.step(server,INPUT_DT,{me:frame});server.players[0].ackSeq=frame.seq;}
 assert.equal(prediction.local.launchSerial,1);assert.equal(server.players[0].launchSerial,1);
 for(const key of ['x','y','vx','vy','charge','dashLeft','readyAt'])near(prediction.local[key],server.players[0][key]);
 const untouched=fixture(),before=JSON.stringify(untouched),p=new RoundPrediction();p.receive(untouched,'me','sumo',2,0);p.advance(.1,{dash:true});p.advance(INPUT_DT,{dash:false});
 assert.equal(JSON.stringify(untouched),before);assert.equal(p.local.score,0);assert.equal(p.local.knockouts,0);assert.equal(p.local.hitSerial,0);assert.ok(p.local.alive);
 prediction.receive(copy(server),'me','sumo',1,400);assert.equal(prediction.pending.length,0);
});
test('Sumo prediction: 30/60/120 FPS hold continuously and preserve the same charge and release speed',()=>{
 const states=[];
 for(const fps of [30,60,120]){const p=new RoundPrediction();p.receive(fixture(),'me','sumo',1,0);for(let n=0;n<fps*.3;n++)p.advance(1/fps,{dash:true});assert.ok(p.pending.every(f=>f.dash));p.advance(1/30,{dash:false});states.push(p.local);}
 for(const p of states)for(const key of ['x','y','vx','vy','charge','dashLeft','readyAt'])near(p[key],states[0][key]);
});
test('Sumo transport: short packet gaps retain charge, release fires once, blur and timeout cancel safely',()=>{
 const g=fixture(),controllers={};enqueueRound(controllers,'me',[{seq:1,dash:true}],0,'sumo');
 for(let tick=0;tick<12;tick++)sumo.step(g,INPUT_DT,roundInputs(g,controllers,{},tick*1000/60));
 assert.ok(g.players[0].charging&&g.players[0].charge>.19);assert.equal(g.players[0].launchSerial,0);
 enqueueRound(controllers,'me',[{seq:2,dash:false}],210,'sumo');sumo.step(g,INPUT_DT,roundInputs(g,controllers,{},210));assert.equal(g.players[0].launchSerial,1);
 enqueueRound(controllers,'me',[{seq:2,dash:true}],220,'sumo');for(let tick=0;tick<5;tick++)sumo.step(g,INPUT_DT,roundInputs(g,controllers,{},230+tick*17));assert.equal(g.players[0].launchSerial,1);
 for(const mode of ['release','timeout','legacy timeout']){const state=fixture(),queue={},legacy={};if(mode==='legacy timeout')legacy.me={dash:true,at:0};else enqueueRound(queue,'me',[{seq:1,dash:true}],0,'sumo');sumo.step(state,INPUT_DT,roundInputs(state,queue,legacy,0));assert.equal(state.players[0].charging,true);if(mode==='release')releaseRound(state,queue,'me');sumo.step(state,INPUT_DT,roundInputs(state,queue,{},400));assert.equal(state.players[0].charging,false);assert.equal(state.players[0].launchSerial,0);}
 const p=new RoundPrediction();p.receive(fixture(),'me','sumo',1,0);p.advance(.1,{dash:true});p.release();p.advance(INPUT_DT);assert.equal(p.local.launchSerial,0);assert.equal(p.local.charging,false);
});
test('Sumo network: charge survives 200ms RTT and jitter, then acknowledgments reconcile cleanly',()=>{
 const server=fixture(),p=new RoundPrediction(),controllers={},events=[];p.receive(copy(server),'me','sumo',1,0);
 for(let tick=0;tick<170;tick++){const now=tick*1000/60;events.sort((a,b)=>a.at-b.at);while(events[0]?.at<=now)events.shift().run();if(tick<100)p.advance(INPUT_DT,{x:tick<20?.15:0,dash:tick<35});if(tick%2===0){const frames=copy(p.batch());p.sent(frames.at(-1)?.seq);if(frames.length){const at=now+90+tick%7*3;events.push({at,run:()=>enqueueRound(controllers,'me',frames,at,'sumo')});}}sumo.step(server,INPUT_DT,roundInputs(server,controllers,{},now));if(tick%2===0){const g=copy(server),at=now+90+tick%5*4;events.push({at,run:()=>p.receive(g,'me','sumo',1,at)});}assert.ok(Number.isFinite(p.view(now).players[0].x));}
 p.receive(copy(server),'me','sumo',1,4000);assert.equal(server.players[0].launchSerial,1);assert.equal(p.local.launchSerial,1);assert.equal(p.pending.length,0);near(p.local.x,server.players[0].x);
});
test('Sumo disconnect: removes a physical body and charge; the remaining survivor receives the round win',()=>{
 const g=fixture();g.players[1].charging=true;sumo.disconnect(g,'other');assert.equal(g.players[1].charging,false);assert.equal(g.players[1].connected,false);assert.ok(Number.isFinite(g.players[1].fallX));sumo.step(g,INPUT_DT);assert.deepEqual(g.winners,['me']);assert.equal(g.players[0].score,10);
});
