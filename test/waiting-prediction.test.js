import test from 'node:test';
import assert from 'node:assert/strict';
import {createLobby,stepPlayer,floorAt} from '../public/waitingRoom.js';
import {WaitingPrediction,INPUT_DT} from '../public/waitingPrediction.js';
import {enqueueFrames,stepLobby} from '../lobbySync.js';
import {Renderer} from '../public/waitingRoomRenderer.js';
const copy=value=>structuredClone(value);
const fixture=()=>createLobby([{id:'me',name:'Me',color:0,hat:0,score:0},{id:'other',name:'Friend',color:1,hat:0,score:0}]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≈ ${b}`);

test('waiting prediction: movement, stopping, reversal and a jump respond before any server packet arrives',()=>{
  const g=fixture(),p=new WaitingPrediction();p.receive(g,'me');
  p.advance(INPUT_DT,{x:1,jump:true});near(p.local.x,5+4*INPUT_DT);assert.ok(p.local.jump>0);
  assert.equal(g.players[0].x,5);assert.equal(g.players[0].jump,0);
  const x=p.local.x;p.advance(INPUT_DT,{x:0});near(p.local.x,x);assert.equal(p.local.dx,0);
  p.advance(INPUT_DT,{x:-1});near(p.local.x,5);assert.equal(p.local.face,-1);
  assert.equal(p.view().players[1],g.players[1]);assert.equal(g.players[0].simTime,0);
});
test('waiting prediction: 30, 60 and 120 render FPS all cover the same distance in one second',()=>{
  for(const fps of [30,60,120]){
    const p=new WaitingPrediction();p.receive(fixture(),'me');
    for(let i=0;i<fps;i++)p.advance(1/fps,{x:1,jump:i===0});
    near(p.local.x,9);assert.equal(p.seq,60);assert.equal(p.local.jump,0);
  }
});
test('waiting prediction: receiving/queuing a packet never acknowledges unapplied frames or replays an input twice',()=>{
  const g=fixture(),p=new WaitingPrediction();p.receive(copy(g),'me');
  for(let i=0;i<10;i++)p.advance(INPUT_DT,{x:1,jump:i===0});
  const expected=copy(p.local);p.queued(10);assert.equal(p.batch().length,0);assert.equal(p.pending.length,10);
  for(const frame of p.pending.slice(0,4)){stepPlayer(g,g.players[0],INPUT_DT,frame);g.players[0].ackSeq=frame.seq;}
  const before=JSON.stringify(g);p.receive(g,'me');
  near(p.local.x,expected.x);near(p.local.jump,expected.jump);assert.equal(p.pending.length,6);assert.equal(JSON.stringify(g),before);
  p.receive(copy(g),'me');near(p.local.x,expected.x);near(p.local.jump,expected.jump);
  for(const frame of p.pending){stepPlayer(g,g.players[0],INPUT_DT,frame);g.players[0].ackSeq=frame.seq;}
  p.receive(g,'me');assert.equal(p.pending.length,0);near(p.local.x,expected.x);
});
test('waiting prediction: 200ms round-trip with jitter preserves immediate control and converges exactly',()=>{
  const server=fixture(),controllers={},p=new WaitingPrediction(),events=[];
  p.receive(copy(server),'me');let busy=false,lastSnapshotAt=0;
  for(let frame=0;frame<200;frame++){
    const now=frame*1000/60;
    for(let i=events.length-1;i>=0;i--){if(events[i].at<=now){events[i].run();events.splice(i,1);}}
    const input=frame<45?{x:1,jump:frame===6}:frame<60?{x:-1}:{};
    p.advance(INPUT_DT,input);
    if(frame<45)near(p.local.x,5+(frame+1)*4/60);
    if(frame>=60)near(p.local.x,7);
    if(frame===6){assert.ok(p.local.jump>0);assert.equal(server.players[0].jump,0,'jump starts before the uplink even delivers');}
    if(frame%3===0&&!busy){
      busy=true;const batch=copy(p.batch()),jitter=(frame%5)*4;
      events.push({at:now+90+jitter,run:()=>{
        const seq=enqueueFrames(controllers,'me',batch,now+90+jitter);
        events.push({at:now+200+jitter,run:()=>{p.queued(seq);busy=false;}});
      }});
    }
    if(frame%2===0)stepLobby(server,1/30,{},controllers,now);
    if(frame%4===0){
      const snapshot=copy(server),at=Math.max(lastSnapshotAt+1,now+90+(frame%7)*3);lastSnapshotAt=at;
      events.push({at,run:()=>p.receive(snapshot,'me')});
    }
  }
  near(server.players[0].x,7);near(p.local.x,7);assert.equal(server.players[0].jump,0);
});
test('waiting prediction: shared collisions and respawns stay consistent when snapshots arrive mid-jump or fall',()=>{
  const g=fixture(),p=new WaitingPrediction();g.players[0].x=6;g.players[0].y=8;p.receive(copy(g),'me');
  for(let i=0;i<45;i++)p.advance(INPUT_DT,{y:1});assert.ok(p.local.y<9);
  const barrier=p.local.y;
  for(const frame of p.pending){stepPlayer(g,g.players[0],INPUT_DT,frame);g.players[0].ackSeq=frame.seq;}
  p.receive(copy(g),'me');near(p.local.y,barrier);
  g.players[0].x=19.3;g.players[0].y=16;g.players[0].checkpoint=1;
  stepPlayer(g,g.players[0],INPUT_DT,{});assert.notEqual(g.players[0].fallAt,null);p.receive(copy(g),'me');
  for(let i=0;i<40;i++)p.advance(INPUT_DT,{});
  assert.equal(p.local.fallAt,null);assert.equal(p.local.alive,true);assert.ok(floorAt(p.local.x,p.local.y));
  for(const frame of p.pending){stepPlayer(g,g.players[0],INPUT_DT,frame);g.players[0].ackSeq=frame.seq;}
  p.receive(copy(g),'me');near(p.local.x,17.5);near(p.local.y,17.8);assert.equal(p.local.score,0);
});
test('waiting prediction: real-time credit limits flooded inputs, retries are deduplicated, and disconnects settle',()=>{
  const g=fixture(),controllers={};
  enqueueFrames(controllers,'me',[null,{seq:1,x:Infinity,jump:true},{seq:1,x:1},{seq:2,x:1}],0);
  assert.equal(controllers.me.queue.length,2);stepLobby(g,1/30,{},controllers,0);assert.equal(g.players[0].ackSeq,2);
  for(let i=0;i<5;i++)enqueueFrames(controllers,'me',Array.from({length:24},(_,j)=>({seq:3+i*24+j,x:1})),0);
  assert.equal(controllers.me.queue.length,30);
  const start=g.players[0].x;for(let i=1;i<=9;i++)stepLobby(g,1/30,{},controllers,i*1000/30);
  assert.ok(g.players[0].x-start<=4*.3+1e-8,'packets cannot create extra simulation time');
  for(let i=10;i<=45;i++)stepLobby(g,1/30,{},controllers,i*1000/30);
  assert.equal(g.players[0].jump,0);assert.equal(g.players[0].dx,0);assert.equal(g.players[0].dy,0);
});
test('waiting prediction: replay memory is bounded and a new room drops all old input',()=>{
  const p=new WaitingPrediction();p.receive(fixture(),'me');
  for(let i=0;i<1000;i++)p.advance(INPUT_DT,{});assert.equal(p.pending.length,120);assert.ok(p.batch().length<=24);
  p.reset();assert.equal(p.view(),null);p.receive(fixture(),'other');assert.equal(p.pending.length,0);assert.equal(p.seq,0);near(p.local.x,7);
});
test('waiting renderer: the local predicted position is drawn immediately, while peers keep smoothing',()=>{
  const noop=()=>{},c={save:noop,restore:noop,translate:noop,scale:noop,fillRect:noop,fillText:noop,measureText:t=>({width:t.length*6}),createLinearGradient:()=>({addColorStop:noop}),globalAlpha:1};
  const r=new Renderer({getContext:()=>c}),g=fixture();r.draw(g,'me',1,'me');
  g.players[0].x+=.1;g.players[1].x+=.1;const before=JSON.stringify(g);r.draw(g,'me',1+1/60,'me');
  near(r.positions.get('me').x,g.players[0].x);assert.ok(r.positions.get('other').x<g.players[1].x);assert.equal(JSON.stringify(g),before);
});
