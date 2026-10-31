import test from 'node:test';
import assert from 'node:assert/strict';
import {ScrambleMusic} from '../public/scrambleMusic.js';

function fixture(){
  const pending=[];
  const media={paused:true,currentTime:0,plays:0,pauses:0,
    play(){this.plays++;this.paused=false;return new Promise((resolve,reject)=>pending.push({resolve,reject}));},
    pause(){this.paused=true;this.pauses++;}};
  return {media,pending,music:new ScrambleMusic(media)};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('Scramble BGM loops through running/spectating snapshots, resumes after pause, and resets for the next round',async()=>{
  const {media,pending,music}=fixture();
  music.sync(false,'round-1');assert.equal(media.plays,0,'ready/countdown stay silent');
  music.sync(true,'round-1');pending[0].resolve();await flush();
  assert.equal(media.loop,true);assert.equal(media.volume,.12);
  media.currentTime=28;
  for(let i=0;i<120;i++)music.sync(true,'round-1');
  assert.equal(media.plays,1,'network snapshots and spectator changes do not restart the track');assert.equal(media.currentTime,28);
  music.sync(false,'round-1');assert.equal(media.paused,true);assert.equal(media.currentTime,28,'pause/hidden preserves position');
  music.sync(true,'round-1');pending[1].resolve();await flush();assert.equal(media.paused,false);assert.equal(media.currentTime,28);
  music.stop(true);assert.equal(media.paused,true);assert.equal(media.currentTime,0,'results/exit resets');
  music.retry();assert.equal(media.plays,2,'gestures on the results screen cannot start music');
  music.sync(false,'round-2');assert.equal(media.plays,2);
  music.sync(true,'round-2');assert.equal(media.plays,3);assert.equal(media.currentTime,0);
});

test('Scramble BGM tolerates autoplay denial and retries only on a later gesture, without piling up play requests',async()=>{
  const {media,pending,music}=fixture();music.sync(true,'round');
  for(let i=0;i<30;i++){music.sync(true,'round');music.retry();}assert.equal(media.plays,1);
  media.paused=true;pending[0].reject(new Error('NotAllowedError'));await flush();
  for(let i=0;i<120;i++)music.sync(true,'round');assert.equal(media.plays,1,'no retry on every animation frame');
  music.retry();assert.equal(media.plays,2);pending[1].resolve();await flush();assert.equal(media.paused,false);
});

test('Scramble BGM cannot leak a delayed play request past pause, results or navigation',async()=>{
  for(const reset of [false,true]){
    const {media,pending,music}=fixture();music.sync(true,'round');music.stop(reset);
    media.paused=false;pending[0].resolve();await flush();assert.equal(media.paused,true);
  }
  const {media,pending,music}=fixture();music.sync(true,'old');music.stop(true);music.sync(true,'new');
  pending[0].resolve();await flush();assert.equal(media.paused,false,'an old completion must not pause the new active round');
  music.retry();assert.equal(media.plays,2,'old completion must not clear the new pending request');pending[1].resolve();await flush();
});

test('Scramble BGM gracefully handles browsers that throw synchronously from play or seek',()=>{
  const media={paused:true,pause(){},play(){throw new Error('unavailable');},set currentTime(value){throw new Error('metadata unavailable');}};
  const music=new ScrambleMusic(media);assert.doesNotThrow(()=>{music.sync(true,'round');music.retry();music.stop(true);});
});
