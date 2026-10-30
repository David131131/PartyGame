import test from 'node:test';
import assert from 'node:assert/strict';
import {enqueueRound,roundInputs,releaseRound,SnapshotEncoder,SimulationClock,INPUT_DT} from '../realtimeSync.js';
import {SnapshotDecoder} from '../public/netProtocol.js';
import * as coin from '../public/coin.js';
test('realtime input: fixed frames deduplicate packets and consume action presses only once',()=>{
  const g={players:[{id:'me',ackSeq:0}]},controllers={};
  enqueueRound(controllers,'me',[null,{seq:1,x:9,y:NaN,jump:true},{seq:1,x:-1},{seq:2,x:1}],0);
  const a=roundInputs(g,controllers,{},0);assert.equal(a.me.x,1);assert.equal(a.me.y,0);assert.equal(a.me.jump,true);assert.equal(g.players[0].ackSeq,1);
  const b=roundInputs(g,controllers,{},16);assert.equal(b.me.jump,false);assert.equal(g.players[0].ackSeq,2);
  const held={me:{x:1,y:0,jump:false,action:false,dash:false,interact:false}};
  assert.deepEqual(roundInputs(g,controllers,{},32),held);
  enqueueRound(controllers,'me',[{seq:1,jump:true},{seq:2,jump:true}],33);assert.deepEqual(roundInputs(g,controllers,{},34),held);
});
test('realtime input: flood cannot grant extra simulation time and old intent is bounded/discarded',()=>{
  const g={players:[{id:'me',ackSeq:0}]},controllers={};
  for(let i=0;i<20;i++)enqueueRound(controllers,'me',Array.from({length:24},(_,j)=>({seq:i*24+j+1,x:1})),0);
  assert.equal(controllers.me.queue.length,6);let moved=0;
  for(let i=0;i<6;i++){const input=roundInputs(g,controllers,{},i*1000/60);if(input.me)moved+=3.75*INPUT_DT;}
  assert.ok(Math.abs(moved-3.75*.1)<1e-9);assert.equal(g.players[0].ackSeq,480);
  enqueueRound(controllers,'me',[{seq:481,x:1,jump:true}],100);
  assert.deepEqual(roundInputs(g,controllers,{},500),{});assert.equal(g.players[0].ackSeq,481);
});
test('realtime input: every game bridges packet gaps, honors release, and never repeats edge abilities',()=>{
  for(const mode of [undefined,'potato','colorrush','coin','laser','rally','scramble','sumo']){
    const g={inputMode:mode,players:[{id:'me',ackSeq:0}]},controllers={};
    enqueueRound(controllers,'me',[{seq:1,x:1,jump:true,action:true,dash:true,interact:true}],0,mode);
    const first=roundInputs(g,controllers,{},0).me;assert.equal(first.jump,true);
    for(const now of [17,33,67,100,200,350]){
      const held=roundInputs(g,controllers,{},now).me;
      assert.equal(held.x,1,`${mode}: movement survives a short gap`);
      assert.equal(held.jump,false);assert.equal(held.interact,false);
      assert.equal(held.action,mode==='rally');assert.equal(held.dash,mode==='rally'||mode==='sumo');
      assert.equal(g.players[0].ackSeq,1,'holding never acknowledges nonexistent frames');
    }
    enqueueRound(controllers,'me',[{seq:2}],351,mode);
    assert.equal(roundInputs(g,controllers,{},351).me.x,0,'an explicit key-up stops immediately');
    enqueueRound(controllers,'me',[{seq:3,x:1}],360,mode);roundInputs(g,controllers,{},360);
    assert.deepEqual(roundInputs(g,controllers,{},711),{},'lost connections cannot leave movement stuck');
  }
});
test('realtime input: queue trimming preserves a single ability press in every game',()=>{
  for(const mode of [undefined,'potato','coin','laser','scramble']){
    const controllers={},g={inputMode:mode,players:[{id:'me'}]};
    enqueueRound(controllers,'me',Array.from({length:12},(_,i)=>({seq:i+1,x:1,jump:i===0,dash:i===0,interact:i===0})),0,mode);
    let jumps=0,dashes=0,interactions=0;
    for(let i=0;i<12;i++){const input=roundInputs(g,controllers,{},i*INPUT_DT*1000).me;jumps+=+input.jump;dashes+=+input.dash;interactions+=+input.interact;}
    assert.equal(jumps,1);assert.equal(dashes,1);assert.equal(interactions,1);
  }
});
test('realtime input: blur/release clears old movement without reusing an action; legacy buttons are one-shot',()=>{
  const g={players:[{id:'me',ackSeq:0,dx:1,dy:0}]},controllers={},legacy={me:{x:1,jump:true,dash:true,at:0}};
  assert.equal(roundInputs(g,{},legacy,0).me.jump,true);assert.equal(roundInputs(g,{},legacy,16).me.jump,false);
  enqueueRound(controllers,'me',[{seq:1,x:1,jump:true},{seq:2,x:1}],0);releaseRound(g,controllers,'me');
  assert.equal(g.players[0].ackSeq,2);assert.equal(g.players[0].dx,0);assert.deepEqual(roundInputs(g,controllers,{},1),{});
});
test('realtime snapshots: unchanged large sections are omitted, while decoder preserves them and rejects stale packets',()=>{
  const encoder=new SnapshotEncoder(),decoder=new SnapshotDecoder();
  const initial={roundId:1,revision:1,gameId:'coin',game:coin.createGame([coin.createPlayer('a','A'),coin.createPlayer('b','B')])};
  const first=encoder.encode(initial),full=JSON.parse(first);assert.equal(full.full,true);
  const a=decoder.decode(full);assert.deepEqual(a.game.map,initial.game.map);
  const next={...initial,revision:2,game:{...initial.game,time:1}},delta=JSON.parse(encoder.encode(next));
  assert.equal(delta.full,false);assert.equal(delta.game.map,undefined);assert.equal(delta.game.coins,undefined);
  assert.ok(JSON.stringify(delta).length<first.length/3);
  const b=decoder.decode(delta);assert.deepEqual(b.game.coins,initial.game.coins);assert.equal(b.game.time,1);
  assert.equal(decoder.decode(full),null);assert.equal(decoder.decode({...delta,roundId:2,revision:3}),null);
  const restart=JSON.parse(encoder.encode({...initial,roundId:2,revision:3}));assert.equal(restart.full,true);
  assert.equal(decoder.decode(restart).roundId,2);assert.equal(new SnapshotDecoder().decode(delta),null);
  const reconnect=JSON.parse(new SnapshotEncoder().encode({...next,revision:4}));assert.equal(reconnect.full,true);
});
test('realtime snapshots: changed coins and disappearing tiles transmit, and score/winner state is never predicted away',()=>{
  const enc=new SnapshotEncoder(),dec=new SnapshotDecoder();
  dec.decode(JSON.parse(enc.encode({roundId:1,revision:1,game:{phase:'playing',tiles:[null,null],coins:[{id:1}],players:[],winners:[]}})));
  const end={roundId:1,revision:2,game:{phase:'ended',tiles:[1,null],coins:[],players:[{id:'p',score:10}],winners:['p']}};
  const state=dec.decode(JSON.parse(enc.encode(end)));assert.deepEqual(state.game,end.game);
});
test('simulation clock: wall time advances exactly 60 physics steps per second across pump rates',()=>{
  for(const rate of [30,60,120,144]){
    const clock=new SimulationClock(0);let elapsed=0,count=0;
    for(let i=1;i<=rate;i++)clock.advance(i*1000/rate,dt=>{elapsed+=dt;count++;});
    assert.equal(count,60);assert.ok(Math.abs(elapsed-1)<1e-9);
  }
  const clock=new SimulationClock(0);let count=0;clock.advance(2000,()=>count++);assert.equal(count,8);
  clock.advance(2000,()=>count++);assert.equal(count,15,'a long stall has a bounded 250ms catch-up budget');
});
