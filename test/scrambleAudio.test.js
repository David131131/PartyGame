import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,start,step} from '../public/scramble.js';
import {collectScrambleSounds,ScrambleSound} from '../public/scrambleAudio.js';
const fixture=()=>{const g=createGame([createPlayer('me','Me'),createPlayer('bot','Bot')]);g.phase='playing';g.time=0;return g;};
const kinds=result=>result.cues.map(c=>c.kind);
test('scramble audio: count-in/GO and local actions emit once, with no historic respawn or landing on start',()=>{
  const g=fixture();g.phase='ready';g.time=-3;let r=collectScrambleSounds(null,g,'me');assert.deepEqual(r.cues,[]);start(g);
  r=collectScrambleSounds(r.state,g,'me');assert.deepEqual(kinds(r),['count3']);assert.deepEqual(collectScrambleSounds(r.state,g,'me').cues,[]);
  for(const n of [2,1]){g.time=-n;r=collectScrambleSounds(r.state,g,'me');assert.deepEqual(kinds(r),['count'+n]);}
  g.time=0;g.phase='playing';r=collectScrambleSounds(r.state,g,'me');assert.ok(kinds(r).includes('go'));
  const p=g.players[0];p.jumpSerial++;p.landSerial++;p.hitSerial++;p.checkpoint++;p.respawnSerial++;p.status='falling';
  r=collectScrambleSounds(r.state,g,'me');for(const kind of ['jump','land','hit','checkpoint','respawn','fall'])assert.ok(kinds(r).includes(kind));
  assert.deepEqual(collectScrambleSounds(r.state,g,'me').cues,[]);
  p.status='finished';r=collectScrambleSounds(r.state,g,'me');assert.ok(kinds(r).includes('finish'));
  g.phase='ended';r=collectScrambleSounds(r.state,g,'me');assert.ok(kinds(r).includes('result'));assert.deepEqual(collectScrambleSounds(r.state,g,'me').cues,[]);
});
test('scramble audio: trap transitions are distance limited, attenuated, bounded and collected without mutating physics',()=>{
  const g=fixture(),p=g.players[0];p.x=17.2;p.y=7.9;g.time=.2;const old=collectScrambleSounds(null,g,'me').state;
  g.time=.4;const before=JSON.stringify(g),r=collectScrambleSounds(old,g,'me');assert.ok(kinds(r).includes('spikes'));assert.equal(JSON.stringify(g),before);
  assert.ok(r.cues.length<=3);assert.ok(r.cues.every(c=>c.level>0&&c.level<=.5&&Math.abs(c.pan)<=.8));
  const distant=fixture();distant.players[0].x=-50;distant.time=.2;const state=collectScrambleSounds(null,distant,'me').state;distant.time=.4;assert.deepEqual(collectScrambleSounds(state,distant,'me').cues,[]);
  g.assists[0].serial++;g.assists[0].by='bot';const bell=collectScrambleSounds(r.state,g,'me');assert.deepEqual(kinds(bell),['bell']);assert.equal(bell.cues[0].level,.55);
  const next=fixture();next.players[0].jumpSerial=9;assert.deepEqual(collectScrambleSounds(bell.state,next,'me').cues,[],'new game never replays old action counters');
});
function fakeContext(){
  const nodes=[],param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>{const n={frequency:param(),gain:param(),pan:param(),connected:true,stops:[],connect(){},disconnect(){this.connected=false;},start(at){this.startAt=at;},stop(at){this.stops.push(at);}};nodes.push(n);return n;};
  return {state:'running',currentTime:1,sampleRate:8000,destination:{},nodes,createOscillator:node,createBufferSource:node,createGain:node,createBiquadFilter:node,createStereoPanner:node,
    createBuffer:(channels,length)=>({getChannelData:()=>new Float32Array(length)}),resume(){this.state='running';return Promise.resolve();},close(){this.state='closed';return Promise.resolve();}};
}
test('scramble audio: distinct mechanical/impact cues stay bounded and pause/mute disconnect scheduled notes immediately',()=>{
  const c=fakeContext(),audio=new ScrambleSound({createContext:()=>c}),g=fixture();audio.unlock();
  for(const kind of ['warning','swing','roll','spikes','press','piston','flip','jump','hit','bell'])audio.play({kind});
  assert.ok(c.nodes.some(n=>n.buffer),'mechanical foley has filtered noise');assert.ok(c.nodes.some(n=>n.type==='sine'));assert.ok(c.nodes.some(n=>n.type==='square'));
  for(let i=0;i<30;i++)audio.play({kind:'bell'});assert.ok(audio.voices.size<=16);assert.ok([...audio.voices].length>0);
  audio.stop();assert.equal(audio.voices.size,0);assert.ok(c.nodes.every(n=>!n.connected),'pause stops future scheduled notes too');
  audio.setEnabled(false,g,'me');const n=c.nodes.length;g.players[0].hitSerial++;audio.update(g,'me');assert.equal(c.nodes.length,n);
  audio.setEnabled(true,g,'me');audio.update(g,'me');assert.equal(c.nodes.length,n,'unmute does not replay muted actions');
  g.players[0].jumpSerial++;audio.update(g,'me');assert.ok(c.nodes.length>n);audio.dispose();assert.equal(audio.voices.size,0);assert.equal(c.state,'closed');
});
test('scramble audio: missing Web Audio support degrades silently and never blocks play',()=>{
  const audio=new ScrambleSound({createContext(){throw new Error('unsupported');}}),g=fixture();assert.doesNotThrow(()=>{audio.unlock();audio.update(g,'me');g.players[0].jumpSerial++;audio.update(g,'me');audio.stop();audio.dispose();});
});
test('scramble audio: an asynchronous audio unlock keeps the first count-in pending until the context runs',()=>{
  const c=fakeContext();c.state='suspended';c.resume=()=>Promise.resolve();const audio=new ScrambleSound({createContext:()=>c}),g=fixture();g.phase='countdown';g.time=-3;
  audio.unlock();audio.update(g,'me');assert.equal(audio.history,null);assert.equal(c.nodes.length,0);
  c.state='running';audio.update(g,'me');assert.equal(audio.history.count,3);assert.ok(audio.voices.size>0);const n=c.nodes.length;
  audio.update(g,'me');assert.equal(c.nodes.length,n);audio.dispose();
});
test('scramble audio: real jumps, knockback and checkpoint crossings trigger once across fresh network snapshots and acknowledgment replay',()=>{
  const snapshot=g=>({...structuredClone(g),networkRoundKey:'scramble-audio-round'});
  const g=fixture();g.networkRoundKey='scramble-audio-round';let history=collectScrambleSounds(null,snapshot(g),'me').state;
  step(g,1/60,{me:{jump:true}});let r=collectScrambleSounds(history,snapshot(g),'me');assert.equal(kinds(r).filter(k=>k==='jump').length,1);history=r.state;
  for(let i=0;i<54;i++)step(g,1/60);r=collectScrambleSounds(history,snapshot(g),'me');assert.ok(kinds(r).includes('land'));history=r.state;
  const p=g.players[0];g.time=3.6;Object.assign(p,{x:40,y:9,z:0,vz:0,grounded:true,groundId:'bridge1',lastGrounded:g.time,protectedUntil:-1,spawnShield:false});
  step(g,1/60);assert.equal(p.hitSerial,1);assert.ok(Math.abs(p.knockY)>1);r=collectScrambleSounds(history,snapshot(g),'me');assert.equal(kinds(r).filter(k=>k==='hit').length,1);history=r.state;
  Object.assign(p,{x:34.19,y:9,z:0,vz:0,grounded:true,groundId:'flag1',knockX:0,knockY:0,hitAt:-10,lastGrounded:g.time});step(g,1/60,{me:{x:1}});
  assert.equal(p.checkpoint,1);r=collectScrambleSounds(history,snapshot(g),'me');assert.equal(kinds(r).filter(k=>k==='checkpoint').length,1);
  assert.ok(!kinds(collectScrambleSounds(r.state,snapshot(g),'me')).includes('checkpoint'));
  const older=snapshot(g);older.players[0].jumpSerial=older.players[0].hitSerial=older.players[0].checkpoint=0;
  const replay=collectScrambleSounds(r.state,older,'me');assert.ok(!kinds(replay).some(k=>['jump','hit','checkpoint'].includes(k)));
  assert.ok(!kinds(collectScrambleSounds(replay.state,snapshot(g),'me')).some(k=>['jump','hit','checkpoint'].includes(k)));
});
test('scramble audio: foreground actions remain full level while nearby machinery is ducked and limited',()=>{
  const g=fixture();Object.assign(g.players[0],{x:17.2,y:7.9});g.time=.2;
  const history=collectScrambleSounds(null,g,'me').state;g.time=.4;const ambient=collectScrambleSounds(history,g,'me');
  assert.ok(kinds(ambient).includes('spikes'));
  for(const counter of ['jumpSerial','hitSerial','checkpoint']){
    const state=structuredClone(g);state.networkRoundKey=g;state.players[0][counter]++;
    const mixed=collectScrambleSounds(history,state,'me'),kind=counter==='jumpSerial'?'jump':counter==='hitSerial'?'hit':'checkpoint';
    assert.equal(mixed.cues.find(c=>c.kind===kind).level,1);
    assert.ok(mixed.cues.find(c=>c.kind==='spikes').level<ambient.cues.find(c=>c.kind==='spikes').level);
    assert.ok(mixed.cues.filter(c=>!['jump','hit','checkpoint'].includes(c.kind)).length<=1);
  }
});
