import test from 'node:test';
import assert from 'node:assert/strict';
import {RallyDrivingSound} from '../public/rallyAudio.js';
function context(){
  const nodes=[],parameter=()=>({value:0,events:[],setValueAtTime(...v){this.events.push(['set',...v]);},linearRampToValueAtTime(...v){this.events.push(['ramp',...v]);},setTargetAtTime(...v){this.events.push(['target',...v]);},cancelScheduledValues(){}});
  const node=kind=>{const n={kind,gain:parameter(),frequency:parameter(),Q:parameter(),connect(){},disconnect(){this.disconnected=true;},start(at){this.started=at;},stop(at){this.stopped=at;}};nodes.push(n);return n;};
  const c={state:'running',sampleRate:8000,currentTime:2,destination:{},resume:async()=>{},
    createBuffer:(_channels,length)=>({getChannelData:()=>new Float32Array(length)}),
    createBufferSource:()=>node('noise'),createOscillator:()=>node('oscillator'),createGain:()=>node('gain'),createBiquadFilter:()=>node('filter')};
  return {c,nodes};
}
const game={phase:'playing'},player={alive:true,finishTime:null,drifting:true,boostLeft:0,speed:440,driftCharge:.6};
test('Rally audio: sustained drift reuses one friction voice and nitro adds a distinct rush immediately',()=>{
  const {c,nodes}=context(),sound=new RallyDrivingSound(()=>c);
  sound.update(game,player);const friction=sound.voices.get('drift');
  assert.ok(friction);assert.equal(friction.source.loop,true);assert.equal(friction.source.started,2);
  for(let i=0;i<120;i++)sound.update(game,player);assert.equal(sound.voices.get('drift'),friction);assert.equal(nodes.length,5);
  sound.update(game,{...player,boostLeft:1.15});assert.equal(sound.voices.size,2);
  const rush=sound.voices.get('nitro');assert.notEqual(rush.filter.Q.value,friction.filter.Q.value);assert.notEqual(rush.motor.type,friction.motor.type);
  sound.update(game,{...player,drifting:false,boostLeft:1});assert.equal(sound.voices.has('drift'),false);assert.equal(sound.voices.has('nitro'),true);
  assert.equal(friction.source.stopped,2.06);friction.source.onended();assert.ok(Object.values(friction).every(n=>n.disconnected));
});
test('Rally audio: mute, release, pause, finish and round changes stop loops with a short click-free fade',()=>{
  for(const end of ['mute','release','pause','finish','countdown','ended','retired','leaving']){
    const {c}=context(),sound=new RallyDrivingSound(()=>c);sound.update(game,{...player,boostLeft:1});const voices=[...sound.voices.values()];
    if(end==='mute'||end==='pause')sound.update(game,player,false);
    else if(end==='release')sound.update(game,{...player,drifting:false,boostLeft:0});
    else if(end==='finish')sound.update(game,{...player,finishTime:70});
    else if(end==='retired')sound.update(game,{...player,alive:false});
    else if(end==='leaving')sound.update(null,null);
    else sound.update({phase:end},player);
    assert.equal(sound.voices.size,0,end);
    for(const v of voices){assert.equal(v.source.stopped,2.06);assert.equal(v.motor.stopped,2.06);assert.ok(v.gain.gain.events.some(e=>e[0]==='target'&&e[1]===0));}
  }
});
test('Rally audio: idle screens do not allocate an audio context, and later drift can restart',()=>{
  const {c}=context();let created=0;const sound=new RallyDrivingSound(()=>{created++;return c;});
  sound.update({phase:'countdown'},player);sound.update(game,{...player,drifting:false});sound.update(game,player,false);assert.equal(created,0);
  sound.update(game,player);const first=sound.voices.get('drift');sound.stop();c.currentTime=3;sound.update(game,player);
  assert.equal(created,1);assert.notEqual(sound.voices.get('drift'),first);assert.equal(sound.voices.get('drift').source.started,3);
});
