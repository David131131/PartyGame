import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CoinPickupSound} from '../public/coinAudio.js';
function context(){
  const sources=[],gains=[],buffer={duration:.652};let decodes=0;
  const c={state:'running',currentTime:2,destination:{},decodeAudioData:async()=>{decodes++;return buffer;},
    createBufferSource:()=>{const node={buffer:null,playbackRate:{value:1},connect(){},disconnect(){},start(t){this.at=t;},stop(){this.stopped=true;this.onended?.();}};sources.push(node);return node;},
    createGain:()=>{const gain={gain:{value:0},connect(){},disconnect(){}};gains.push(gain);return gain;}};
  return {c,sources,gains,buffer,decodes:()=>decodes};
}
test('coin audio: the extracted user recording is a short, audible mono PCM sample',async()=>{
  const wav=await readFile(new URL('../public/coin-pickup.wav',import.meta.url));
  assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');assert.equal(wav.readUInt16LE(20),1);assert.equal(wav.readUInt16LE(22),1);assert.equal(wav.readUInt32LE(24),44100);assert.equal(wav.readUInt16LE(34),16);
  const duration=wav.readUInt32LE(40)/88200;assert.ok(duration>.5&&duration<.8);
  let peak=0;for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));assert.ok(peak>5000&&peak<32767);
});
test('coin audio: preload decodes once, consecutive pickups overlap at original pitch, and mute stops them',async()=>{
  const {c,sources,buffer,decodes}=context();let fetches=0;
  const sound=new CoinPickupSound('/coin-pickup.wav',async()=>{fetches++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};});
  await Promise.all([sound.preload(c),sound.preload(c)]);await sound.preload(c);assert.equal(fetches,1);assert.equal(decodes(),1);
  sound.play(c,1.2,2);sound.play(c,1.2,3);assert.equal(sources.length,5);assert.equal(sound.voices.length,4);assert.equal(sources[0].stopped,true);
  assert.ok(sources.every(s=>s.buffer===buffer&&s.playbackRate.value===1));assert.equal(sources[1].at,2.04);
  sound.stop();assert.equal(sound.voices.length,0);assert.ok(sources.every(s=>s.stopped));
});
test('coin audio: a loading sample does not play a delayed cue after mute or leaving',async()=>{
  const {c,sources}=context();let finish;
  const sound=new CoinPickupSound('/coin-pickup.wav',()=>new Promise(resolve=>finish=resolve));
  assert.equal(sound.play(c),false);sound.stop();finish({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});await sound.loading;assert.equal(sources.length,0);
  assert.equal(sound.play(c),true);assert.equal(sources.length,1);
});
test('coin audio: failed asset loading can retry instead of permanently disabling pickups',async()=>{
  const {c}=context();let attempts=0;
  const sound=new CoinPickupSound('/coin-pickup.wav',async()=>({ok:++attempts>1,arrayBuffer:async()=>new ArrayBuffer(4)}));
  await assert.rejects(sound.preload(c),/unavailable/);await sound.preload(c);assert.equal(attempts,2);assert.equal(sound.play(c),true);
});
