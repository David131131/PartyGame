import test from 'node:test';
import assert from 'node:assert/strict';
import * as scramble from '../public/scramble.js';
import {DECKS,deckAt,floorAt,HAZARDS} from '../public/scrambleCourse.js';
import {RoundPrediction} from '../public/roundPrediction.js';
import {enqueueRound,roundInputs,releaseRound,SnapshotEncoder,INPUT_DT} from '../realtimeSync.js';
import {SnapshotDecoder} from '../public/netProtocol.js';
import {cameraFor,Renderer} from '../public/scrambleRenderer.js';
import {collectScrambleSounds} from '../public/scrambleAudio.js';
const copy=structuredClone,near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} ≈ ${b}`);
function fixture(){const g=scramble.createGame([scramble.createPlayer('me','Me'),scramble.createPlayer('other','Rival')]);g.phase='playing';g.time=1;for(const p of g.players)p.ackSeq=0;g.players[0].y=9;return g;}
function place(g,p,x,y=9){Object.assign(p,{x,y,z:0,vz:0,grounded:true,groundId:floorAt(x,y,g.time)?.id,protectedUntil:-1,spawnShield:false,lastGrounded:g.time});}
test('Scramble online: start gate, immediate shared move/jump, no client impact, flag, bell or score authority',()=>{
  const g=fixture();g.phase='ready';assert.equal(scramble.needsStart(g),true);scramble.start(g);assert.equal(g.phase,'countdown');
  g.phase='playing';const before=JSON.stringify(g),p=new RoundPrediction();p.receive(g,'me','scramble',1,0);p.advance(INPUT_DT,{x:1,jump:true});
  assert.ok(p.local.x>g.players[0].x);assert.ok(p.local.z>0);assert.equal(JSON.stringify(g),before);
  const server=copy(g);scramble.step(server,INPUT_DT,{me:p.pending[0]});for(const k of ['x','y','z','vz','heading'])near(p.local[k],server.players[0][k]);
  for(const [x,cp] of [[34.19,0],[157.99,3]]){
    const state=fixture();state.players[0].checkpoint=cp;place(state,state.players[0],x);const prediction=new RoundPrediction();prediction.receive(state,'me','scramble',2,0);prediction.advance(INPUT_DT,{x:1,interact:true});
    assert.equal(prediction.local.checkpoint,cp);assert.equal(prediction.local.finishTime,null);assert.equal(prediction.local.score,0);assert.ok(state.assists.every(s=>s.serial===0));assert.equal(state.events.length,0);
  }
  const h=HAZARDS.find(h=>h.kind==='hammer'),state=fixture();place(state,state.players[0],h.x);const prediction=new RoundPrediction();prediction.receive(state,'me','scramble',3,0);prediction.advance(INPUT_DT);assert.equal(prediction.local.hitSerial,0);
});
test('Scramble prediction: 30/60/120 render FPS and acknowledged replay preserve jump height without mutating the snapshot',()=>{
  const results=[];
  for(const fps of [30,60,120]){const p=new RoundPrediction();p.receive(fixture(),'me','scramble',1,0);let jump=true;
    for(let i=0;i<fps*.4;i++)if(p.advance(1/fps,{x:1,jump}))jump=false;
    results.push(p.local);assert.equal(p.pending.filter(f=>f.jump).length,1);
  }
  for(const p of results)for(const k of ['x','y','z','vz'])near(p[k],results[0][k]);
  const server=fixture(),p=new RoundPrediction();p.receive(copy(server),'me','scramble',1,0);
  for(let i=0;i<24;i++)p.advance(INPUT_DT,{x:1,jump:i===0});const expected=copy(p.local);
  for(const frame of p.pending.slice(0,14)){scramble.step(server,INPUT_DT,{me:frame});server.players[0].ackSeq=frame.seq;}
  p.receive(copy(server),'me','scramble',1,250);assert.equal(p.pending.length,10);for(const k of ['x','y','z','vz'])near(p.local[k],expected[k]);
  const lift=DECKS.find(d=>d.id==='lift1'),g=fixture(),d=deckAt(lift,g.time);g.players[0].checkpoint=2;place(g,g.players[0],d.x+1,d.y+1);
  const moving=new RoundPrediction();moving.receive(copy(g),'me','scramble',2,0);moving.advance(INPUT_DT);scramble.step(g,INPUT_DT);near(moving.local.x,g.players[0].x);
});
test('Scramble prediction: 200ms RTT/jitter and a lost batch remain responsive and converge on authoritative input ack',()=>{
  const server=fixture(),p=new RoundPrediction(),controllers={},events=[];p.receive(copy(server),'me','scramble',1,0);let maxError=0;
  for(let tick=0;tick<210;tick++){
    const now=tick*1000/60;events.sort((a,b)=>a.at-b.at);while(events[0]?.at<=now)events.shift().run();
    if(tick<130)p.advance(INPUT_DT,{y:tick<50?.2:-.15,jump:tick===5||tick===95});
    if(tick%2===0){const frames=copy(p.batch());p.sent(frames.at(-1)?.seq);if(tick!==30&&frames.length){const at=now+90+tick%7*3;events.push({at,run:()=>enqueueRound(controllers,'me',frames,at,'scramble')});}}
    scramble.step(server,INPUT_DT,roundInputs(server,controllers,{},now));
    if(tick%2===0){const g=copy(server),at=now+90+tick%5*4;events.push({at,run:()=>p.receive(g,'me','scramble',1,at)});}
    maxError=Math.max(maxError,Math.hypot(p.local.x-server.players[0].x,p.local.y-server.players[0].y));assert.ok(p.pending.length<=30);assert.ok(Number.isFinite(p.view(now).players[0].z));
  }
  assert.ok(maxError<.6,`correction stays below a tile (${maxError})`);p.receive(copy(server),'me','scramble',1,4000);assert.equal(p.pending.length,0);for(const k of ['x','y','z'])near(p.local[k],server.players[0][k]);
});
test('Scramble transport: short gaps retain axes, jumps/bells/retry never repeat, flood cannot grant extra simulation and release clears buffers',()=>{
  const g=fixture(),controllers={};enqueueRound(controllers,'me',[{seq:1,x:1,jump:true,action:true,interact:true}],0,'scramble');
  assert.equal(roundInputs(g,controllers,{},0).me.action,true);
  for(const t of [17,34,51])assert.deepEqual(roundInputs(g,controllers,{},t).me,{x:1,y:0,jump:false,action:false,dash:false,interact:false});
  const frames=Array.from({length:20},(_,i)=>({seq:i+2,x:1,jump:i===0,action:i===1,interact:i===2}));enqueueRound(controllers,'me',frames,60,'scramble');assert.equal(controllers.me.queue.length,6);
  const counts={jump:0,action:0,interact:0};for(let i=0;i<10;i++){const input=roundInputs(g,controllers,{},60+i*17).me;for(const k in counts)counts[k]+=Number(input?.[k]||false);}assert.deepEqual(counts,{jump:1,action:1,interact:1});assert.equal(g.players[0].ackSeq,21);
  g.players[0].jumpBufferedUntil=10;releaseRound(g,controllers,'me');assert.deepEqual(roundInputs(g,controllers,{},250),{});assert.ok(g.players[0].jumpBufferedUntil<0);
  enqueueRound(controllers,'me',[{seq:22,x:1}],300,'scramble');roundInputs(g,controllers,{},300);assert.deepEqual(roundInputs(g,controllers,{},651),{});
  const prediction=new RoundPrediction();prediction.receive(g,'me','scramble',1,0);prediction.local.jumpHeld=true;prediction.local.jumpBufferedUntil=10;prediction.release();
  assert.equal(prediction.local.jumpHeld,false);assert.ok(prediction.local.jumpBufferedUntil<0);assert.equal(prediction.pending.length,0);
});
test('Scramble snapshots: remote height interpolates; respawn/finish snap, and a fresh round resets prediction',()=>{
  const a=fixture(),p=new RoundPrediction();a.players[1].z=.4;a.players[1].grounded=false;p.receive(copy(a),'me','scramble',1,0);
  const b=copy(a);b.time+=1/30;b.players[1].x+=.2;b.players[1].z=.8;p.receive(copy(b),'me','scramble',1,33);
  const remote=p.view(86).players[1];assert.ok(remote.z>.4&&remote.z<.8);assert.ok(remote.x>a.players[1].x&&remote.x<b.players[1].x);
  b.players[1].respawnSerial++;b.players[1].x=75.8;b.players[1].z=0;p.receive(copy(b),'me','scramble',1,66);assert.equal(p.view(100).players[1].x,75.8);
  b.players[0].finishTime=10;b.players[0].status='finished';b.firstFinishAt=10;b.time=10;p.receive(copy(b),'me','scramble',1,100);assert.equal(p.advance(INPUT_DT,{x:1}),false);
  assert.ok(p.view(120).time<=30);p.receive(fixture(),'me','scramble',2,150);assert.equal(p.seq,0);assert.equal(p.local.finishTime,null);
  const encoder=new SnapshotEncoder(),decoder=new SnapshotDecoder(),s={roundId:1,revision:1,game:fixture()};assert.deepEqual(decoder.decode(JSON.parse(encoder.encode(s))).game,s.game);
});
test('Scramble online camera/audio: fresh network view objects keep camera easing and deduplicated SFX within one round',()=>{
  const g=fixture(),p=new RoundPrediction();p.receive(copy(g),'me','scramble',1,0);const a=p.view(0),cam=cameraFor(a,'me',1280,500);let sounds=collectScrambleSounds(null,a,'me');
  p.advance(INPUT_DT,{x:1,jump:true});const b=p.view(16),moved=cameraFor(b,'me',1280,500,null,cam,INPUT_DT);assert.ok(moved.x>cam.x&&moved.x<b.players[0].x);
  sounds=collectScrambleSounds(sounds.state,b,'me');assert.ok(sounds.cues.some(c=>c.kind==='jump'));assert.deepEqual(collectScrambleSounds(sounds.state,p.view(17),'me').cues,[]);
  g.players[0].jumpSerial=0;p.receive(copy(g),'me','scramble',1,32);const replay=collectScrambleSounds(sounds.state,p.view(32),'me');assert.ok(!replay.cues.some(c=>c.kind==='jump'));
});
test('Scramble disconnect: retired runners cannot respawn, win an unfinished race or be chosen as spectator targets',()=>{
  const g=fixture();g.players[1].checkpoint=3;scramble.disconnect(g,'other');const x=g.players[1].x;
  scramble.step(g,.1,{other:{x:1,jump:true}});assert.equal(g.players[1].x,x);assert.equal(g.players[1].status,'left');assert.equal(scramble.standings(g)[0].id,'me');
  g.players[0].finishTime=1;g.players[0].status='finished';assert.equal(scramble.spectatorView(g,'me').target.id,'me');
});
test('Scramble bandwidth: unchanged bells/events reuse the baseline, then updates and reconnect replace them losslessly',()=>{
  const encoder=new SnapshotEncoder(),decoder=new SnapshotDecoder(),g=fixture();
  const first=JSON.parse(encoder.encode({roundId:1,revision:1,game:g}));decoder.decode(first);
  const delta=JSON.parse(encoder.encode({roundId:1,revision:2,game:g}));assert.equal(delta.game.assists,undefined);assert.equal(delta.game.events,undefined);
  assert.deepEqual(decoder.decode(delta).game.assists,g.assists);assert.ok(JSON.stringify(delta).length<JSON.stringify(first).length);
  g.assists[0].serial=1;g.assists[0].until=3;g.events.push({id:1,type:'help',time:1,player:'me'});
  const update=decoder.decode(JSON.parse(encoder.encode({roundId:1,revision:3,game:g})));assert.deepEqual(update.game.assists,g.assists);assert.deepEqual(update.game.events,g.events);
  const fresh=new SnapshotEncoder();const baseline=JSON.parse(fresh.encode({roundId:1,revision:4,game:g}));assert.equal(baseline.full,true);assert.deepEqual(new SnapshotDecoder().decode(baseline).game,g);
});
test('Scramble rendering: cached stonework stays bounded and moving lift vertices still follow the shared clock',()=>{
  const vertices=[],c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),moveTo:(x,y)=>vertices.push([x,y]),lineTo:(x,y)=>vertices.push([x,y])},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  const g=fixture();g.players[0].checkpoint=2;place(g,g.players[0],75.8);const r=new Renderer({getContext:()=>c,clientWidth:1280,clientHeight:500,width:1280,height:500});
  r.draw(g,'me',1);const mesh=r.platformMeshes.get('lift1:stone:true'),first=vertices.map(v=>v.join(',')).join('|');assert.ok(mesh?.length>0);
  vertices.length=0;g.time=2;r.draw(g,'me',1);assert.equal(r.platformMeshes.get('lift1:stone:true'),mesh);assert.notEqual(vertices.map(v=>v.join(',')).join('|'),first,'cached meshes must still translate with moving platforms');
  for(let i=0;i<120;i++){g.time=2+i/10;r.draw(g,'me',1+i/10);}assert.ok(r.platformMeshes.size<40,'clock and position never create per-frame meshes');
});
