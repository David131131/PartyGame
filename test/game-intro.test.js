import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {GAME_INTROS,introMedia,introRemaining,createGameIntro} from '../public/gameIntro.js';
import {mediaRange} from '../introMediaServer.js';
function harness(){
 let now=0,next=0;const timers=new Map(),listeners=new Map(),nodes=new Map();
 const element=()=>({hidden:false,textContent:'',style:{},attributes:{},listeners:new Map(),duration:5,readyState:4,currentTime:0,muted:false,paused:true,plays:0,loads:0,
 addEventListener(k,f){this.listeners.set(k,f);},removeEventListener(k){this.listeners.delete(k);},
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return k==='src'?this.src:this.attributes[k];},removeAttribute(k){delete this[k];},
 replaceChildren(...children){this.children=children;},pause(){this.paused=true;},play(){this.plays++;this.paused=false;return Promise.resolve();},load(){this.loads++;}});
 const doc={hidden:false,createElement:element,addEventListener(k,f){listeners.set(k,f);},removeEventListener(k){listeners.delete(k);}};
 const root={hidden:false,ownerDocument:doc,classList:{remove(){}},querySelector(selector){if(!nodes.has(selector))nodes.set(selector,element());return nodes.get(selector);}};
 const intro=createGameIntro(root,{clock:()=>now,schedule:(f,delay)=>{timers.set(++next,{f,at:now+delay});return next;},cancel:id=>timers.delete(id)});
 return {intro,root,doc,node:name=>nodes.get(`[data-intro-${name}]`),setTime(t){now=t;},advance(t){now=t;for(const [id,v] of [...timers])if(v.at<=now){timers.delete(id);v.f();}},visibility(hidden){doc.hidden=hidden;listeners.get('visibilitychange')?.();}};
}
test('all eight games have local, valid 5-second H.264 clips and a gameplay poster',async()=>{
 assert.equal(Object.keys(GAME_INTROS).length,8);
 for(const id of Object.keys(GAME_INTROS)){
  const m=introMedia(id),clip=await readFile(new URL('../public'+m.src,import.meta.url)),meta=JSON.parse(await readFile(new URL(`../public/intro/${id}-v1.json`,import.meta.url)));
  assert.equal(clip.subarray(4,8).toString(),'ftyp',id);assert.ok(clip.includes(Buffer.from('avc1')),id+' H.264');
  assert.ok(meta.duration>=4.8&&meta.duration<=5.2,id);assert.equal(meta.bytes,clip.length);assert.ok(meta.renders>=100);
  assert.equal(meta.width,720);assert.equal(meta.height,480);assert.ok((await stat(new URL('../public'+m.poster,import.meta.url))).size>1000);
  assert.ok(GAME_INTROS[id].bullets.length>=3);
 }
 assert.equal(introMedia('../secret'),null);
});
test('the optional intro uses the remaining server hold, never the ordinary countdown',()=>{
 assert.equal(introRemaining({mode:'online',phase:'countdown',intros:true,holdUntil:5000,now:1700}),3300);
 for(const data of [{mode:'online',phase:'countdown',intros:false},{mode:'online',phase:'playing',intros:true},{mode:'preview',phase:'countdown',intros:true}])assert.equal(introRemaining({...data,holdUntil:5000}),0);
 assert.equal(introRemaining({mode:'online',phase:'countdown',intros:true,holdUntil:1000,now:1200}),0);
 assert.equal(introRemaining({mode:'practice',phase:'countdown',holdUntil:5000,now:1000}),4000);
});
test('a late snapshot seeks the demo, hides at the hold deadline and pauses on leave',()=>{
 const h=harness();h.intro.sync('coin',2300,7);const video=h.node('video');
 assert.equal(h.root.hidden,false);assert.equal(h.node('title').textContent,'COIN DASH');assert.equal(video.src,'/intro/coin-v1.mp4');assert.equal(video.muted,true);assert.equal(video.currentTime,2.7);
 h.setTime(500);h.intro.sync('coin',1800,7);assert.equal(video.plays,1,'snapshots must not restart the clip');
 h.advance(2300);assert.equal(h.root.hidden,true);assert.equal(video.paused,true);
 h.intro.sync('rally',5000,8);assert.equal(video.src,'/intro/rally-v1.mp4');assert.equal(video.plays,2);
 h.intro.hide();assert.equal(video.paused,true);assert.equal(h.root.hidden,true);
});
test('hidden tabs pause and resume at the current hold position; expired holds stay hidden',()=>{
 const h=harness();h.intro.sync('skywalker',5000,1);const video=h.node('video');h.visibility(true);assert.equal(video.paused,true);
 h.setTime(2000);h.visibility(false);assert.equal(video.currentTime,2);assert.equal(video.paused,false);
 h.visibility(true);h.setTime(5200);h.visibility(false);assert.equal(h.root.hidden,true);assert.equal(video.paused,true);
 h.intro.destroy();h.intro.sync('coin',5000,2);assert.equal(h.root.hidden,true);
});
test('a blocked autoplay offers a retry without blocking round timing',async()=>{
 const h=harness(),video=h.node('video');video.play=()=>Promise.reject(Error('blocked'));
 h.intro.sync('sumo',5000,1);await Promise.resolve();assert.equal(h.node('play').hidden,false);
 h.advance(5000);assert.equal(h.root.hidden,true);assert.equal(h.node('play').hidden,true);
});
test('MP4 range parsing supports Safari probes, suffix requests and rejects invalid ranges',()=>{
 assert.deepEqual(mediaRange('bytes=0-1',100),{start:0,end:1,partial:true});
 assert.deepEqual(mediaRange('bytes=90-',100),{start:90,end:99,partial:true});
 assert.deepEqual(mediaRange('bytes=-20',100),{start:80,end:99,partial:true});
 assert.deepEqual(mediaRange('bytes=0-1000',100),{start:0,end:99,partial:true});
 assert.deepEqual(mediaRange(undefined,100),{start:0,end:99,partial:false});
 for(const r of ['bytes=100-','bytes=8-2','bytes=-0','bytes=-','items=0-2','bytes=0-1,4-5','bytes=9999999999999999999-'])assert.equal(mediaRange(r,100),null,r);
});

function gateState(onReady=()=>{}){return {players:[{id:'me',name:'You'},{id:'peer',name:'Jelly'}],selfId:'me',readyIds:[],onReady};}
function watch(h,state,from=0,to=5000){for(let t=from+100;t<=to;t+=100){h.setTime(t);h.intro.sync('coin',Math.max(0,5000-t),7,state);}}
test('READY appears only after five visible playback seconds, then video keeps looping until everyone is ready',async()=>{
 const h=harness();let requests=0;const state=gateState(()=>requests++);h.intro.sync('coin',5000,7,state);
 assert.equal(h.node('confirm').hidden,true);await h.node('confirm').listeners.get('click')();assert.equal(requests,0);
 watch(h,state,0,4900);assert.equal(h.node('confirm').hidden,true);watch(h,state,4900,5000);
 assert.equal(h.node('confirm').hidden,false);assert.equal(h.node('confirm').disabled,false);assert.equal(h.root.hidden,false);assert.equal(h.node('video').paused,false);
 await h.node('confirm').listeners.get('click')();assert.equal(requests,1);assert.equal(h.node('confirm').disabled,true);
 state.readyIds=['me'];watch(h,state,5000,15000);assert.equal(h.root.hidden,false);assert.equal(h.node('video').paused,false);assert.equal(h.node('video').plays,1,'snapshots must not restart the loop');assert.equal(h.node('status').textContent,'1 / 2 READY');
 await h.node('confirm').listeners.get('click')();assert.equal(requests,1);h.intro.hide();assert.equal(h.node('video').paused,true);
});
test('background time and blocked autoplay do not count as mandatory viewing; late clients still watch five seconds',async()=>{
 const h=harness(),state=gateState();h.intro.sync('coin',0,7,state);watch(h,state,0,2000);h.visibility(true);watch(h,state,2000,10000);assert.equal(h.node('confirm').hidden,true);
 h.visibility(false);watch(h,state,10000,12900);assert.equal(h.node('confirm').hidden,true);watch(h,state,12900,13000);assert.equal(h.node('confirm').hidden,false);
 const b=harness();b.node('video').play=()=>Promise.reject(Error('blocked'));b.intro.sync('coin',0,7,state);watch(b,state);await Promise.resolve();assert.equal(b.node('confirm').hidden,true);assert.equal(b.node('play').hidden,false);
});
test('a failed READY can be retried and a new round clears the submitted state',async()=>{
 const h=harness();const state=gateState(()=>{throw Error('Connection interrupted');});h.intro.sync('coin',5000,7,state);watch(h,state);
 await h.node('confirm').listeners.get('click')();assert.equal(h.node('confirm').disabled,false);assert.equal(h.node('error').textContent,'Connection interrupted');
 state.onReady=()=>{};h.intro.sync('coin',0,7,state);await h.node('confirm').listeners.get('click')();assert.equal(h.node('confirm').disabled,true);
 h.intro.sync('coin',5000,8,gateState());assert.equal(h.node('confirm').hidden,true);assert.equal(h.node('error').hidden,true);
});
