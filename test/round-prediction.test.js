import test from 'node:test';
import assert from 'node:assert/strict';
import * as skywalker from '../public/engine.js';
import * as potato from '../public/potato.js';
import * as colorrush from '../public/colorRush.js';
import * as coin from '../public/coin.js';
import * as laser from '../public/laser.js';
import {RoundPrediction} from '../public/roundPrediction.js';
import {enqueueRound,roundInputs,INPUT_DT} from '../realtimeSync.js';
const engines={skywalker,potato,colorrush,coin,laser},copy=structuredClone;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≈ ${b}`);
function fixture(id){
  const e=engines[id],g=e.createGame([e.createPlayer('me','Me',false,0),e.createPlayer('other','Friend',false,1)]);
  g.phase='playing';g.time=1;for(const p of g.players)p.ackSeq=0;
  if(id==='coin'){g.coins=[];g.nextSpawnAt=1000;g.nextDropAt=1000;}
  if(id==='potato'){g.holder='other';g.bombAt=21;}
  if(id==='colorrush'){g.stageEndsAt=20;g.target=g.roundTargets[0];}
  if(id==='laser'){g.lasers=[];g.nextLaserAt=1000;}
  return g;
}
for(const id of Object.keys(engines)){
  test(`${id} prediction: movement responds in one frame without a server packet, using the same physics`,()=>{
    const g=fixture(id),before=JSON.stringify(g),p=new RoundPrediction();p.receive(g,'me',id,1,0);
    p.advance(INPUT_DT,{x:1,jump:true,dash:true});
    if(id==='laser'){assert.equal(p.local.x,g.players[0].x,'laser players never steer');assert.ok(p.local.jump>0);}
    else assert.ok(p.local.x>g.players[0].x);
    assert.equal(JSON.stringify(g),before,'prediction never mutates shared state or other players');
    if(id!=='coin'&&id!=='colorrush')assert.ok(p.local.jump>0);
    const server=copy(g),input=p.pending[0];engines[id].step(server,INPUT_DT,{me:input});
    near(server.players[0].x,p.local.x);near(server.players[0].y,p.local.y);near(server.players[0].jump,p.local.jump);
  });
  test(`${id} prediction: acknowledged frames are not replayed twice and duplicate snapshots preserve results`,()=>{
    const server=fixture(id),p=new RoundPrediction();p.receive(copy(server),'me',id,1,0);
    for(let i=0;i<18;i++)p.advance(INPUT_DT,{x:1,jump:i===0,dash:i===0});
    const expected=copy(p.local);
    for(const frame of p.pending.slice(0,10)){engines[id].step(server,INPUT_DT,{me:frame});server.players[0].ackSeq=frame.seq;}
    p.receive(copy(server),'me',id,1,200);near(p.local.x,expected.x);near(p.local.y,expected.y);assert.equal(p.pending.length,8);
    p.receive(copy(server),'me',id,1,201);near(p.local.x,expected.x);
    for(const frame of p.pending){engines[id].step(server,INPUT_DT,{me:frame});server.players[0].ackSeq=frame.seq;}
    p.receive(copy(server),'me',id,1,300);assert.equal(p.pending.length,0);near(p.local.x,server.players[0].x);
  });
  test(`${id} prediction: 200ms round-trip and jitter keep controls immediate, bounded and finally reconciled`,()=>{
    const server=fixture(id),p=new RoundPrediction(),controllers={},events=[];p.receive(copy(server),'me',id,1,0);
    let up=0,down=0;
    for(let tick=0;tick<240;tick++){
      const now=tick*1000/60;
      events.sort((a,b)=>a.at-b.at);
      while(events[0]?.at<=now)events.shift().run();
      const input=tick<30?{x:1,jump:tick===3}:tick<42?{x:-1}:{};
      const before=p.local.x;p.advance(INPUT_DT,input);
      if(tick===0){if(id==='laser')assert.equal(p.local.x,before,'laser players never steer');else assert.ok(p.local.x>before,'local motion precedes the first network response');}
      if(tick===3&&id!=='coin'&&id!=='colorrush')assert.ok(p.local.jump>0);
      if(tick%2===0){
        const frames=copy(p.batch());if(frames.length){p.sent(frames.at(-1).seq);up=Math.max(up+1,now+90+(tick%7)*3);const at=up;events.push({at,run:()=>enqueueRound(controllers,'me',frames,at)});}
      }
      const controls=roundInputs(server,controllers,{},now);server.time+=INPUT_DT;
      const ctx={...server,time:id==='colorrush'?server.time-INPUT_DT:server.time};
      // Isolate movement from timed world hazards; authoritative gameplay is
      // exercised separately by the full engine and live multiplayer suites.
      engines[id].stepPlayer(ctx,server.players[0],INPUT_DT,controls.me||{},{predict:true});
      if(tick%2===0){const state=copy(server);down=Math.max(down+1,now+90+(tick%5)*4);const at=down;events.push({at,run:()=>p.receive(state,'me',id,1,at)});}
      assert.ok(p.pending.length<=30);
    }
    near(p.local.x,server.players[0].x);near(p.local.y,server.players[0].y);assert.equal(p.local.dx,0);
  });
}
test('prediction: remote interpolation is separate from local control and snaps authoritative teleports/deaths',()=>{
  const p=new RoundPrediction(),a=fixture('laser');p.receive(copy(a),'me','laser',1,0);p.advance(INPUT_DT,{x:1});
  const b=copy(a);b.time+=1/30;b.players[1].x+=.2;p.receive(b,'me','laser',1,33);
  const view=p.view(50);assert.ok(view.players[1].x>a.players[1].x&&view.players[1].x<b.players[1].x);
  b.players[0].alive=false;b.players[0].score=5;b.players[1].score=10;b.phase='ended';b.winners=['other'];p.receive(copy(b),'me','laser',1,66);
  assert.equal(p.advance(INPUT_DT,{x:1,jump:true}),false);assert.equal(p.view(1000).players[0].alive,false);assert.deepEqual(p.view(1000).winners,['other']);
});
test('prediction: bursty arrivals adapt only remote buffering, never rewind it, and recover after jitter',()=>{
  const p=new RoundPrediction(),g=fixture('laser');
  p.receive(copy(g),'me','laser',1,0);
  let lastRender=-Infinity,peak=0;
  for(let i=1;i<=90;i++){
    g.time+=1/30;g.players[1].x+=.05;
    const now=i*1000/30+(i<35&&i%4===0?75:0);
    // WebSockets preserve packet order, but packets can arrive together.
    const arrival=Math.max(p.receivedAt+1,now);
    g.players[0].ackSeq=p.seq;
    p.receive(copy(g),'me','laser',1,arrival);p.advance(INPUT_DT,{jump:true});
    p.view(arrival);assert.ok(p.renderAt>=lastRender);lastRender=p.renderAt;
    peak=Math.max(peak,p.jitter);assert.ok(p.local.jump>0,'local control remains immediate');
    assert.ok(arrival-p.renderAt<=120+1e-7,'remote delay has a hard cap');
  }
  assert.ok(peak>15,'buffer responds to real arrival variation');assert.ok(p.jitter<1,'buffer settles after stable delivery');
  g.players[1].alive=false;g.players[1].fallAt=g.time;p.receive(copy(g),'me','laser',1,p.receivedAt+1);
  assert.equal(p.view(p.receivedAt).players[1].alive,false,'elimination bypasses interpolation');
});
test('prediction: room/round changes discard actions, bounded outage buffers resend, and new baselines restore state',()=>{
  const p=new RoundPrediction(),g=fixture('laser');p.receive(g,'me','laser',1,0);
  for(let i=0;i<1000;i++)p.advance(INPUT_DT,{x:1});assert.equal(p.pending.length,120);assert.ok(p.batch().length<=6);
  p.sent(p.seq);assert.equal(p.batch().length,0);p.resend();assert.ok(p.batch().length>0);
  p.receive(fixture('laser'),'me','laser',2,10000);assert.equal(p.pending.length,0);assert.equal(p.seq,0);
  p.advance(INPUT_DT,{jump:true});p.release();assert.equal(p.pending.length,0);assert.equal(p.local.dx,0);
});
test('prediction: tunnel motion responds immediately without reserving the shared tunnel or transferring a bomb',()=>{
  const g=fixture('potato');g.holder='me';const hatch=g.map.tunnels[0];g.players[0].x=hatch.x+.5;g.players[0].y=hatch.y+.5;
  const before=JSON.stringify(g),p=new RoundPrediction();p.receive(g,'me','potato',1,0);p.advance(INPUT_DT,{interact:true,action:true});
  assert.notEqual(p.local.x,g.players[0].x);assert.equal(JSON.stringify(g),before);assert.equal(g.holder,'me');
});
test('prediction: all five games move the same distance at 30, 60 and 120 render FPS',()=>{
  for(const id of Object.keys(engines)){
    const positions=[];
    for(const fps of [30,60,120]){
      const p=new RoundPrediction();p.receive(fixture(id),'me',id,1,0);
      for(let i=0;i<fps*.4;i++)p.advance(1/fps,{x:1});positions.push({x:p.local.x,y:p.local.y});
    }
    for(const point of positions){near(point.x,positions[0].x);near(point.y,positions[0].y);}
  }
});
