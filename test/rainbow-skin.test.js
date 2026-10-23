import test from 'node:test';
import assert from 'node:assert/strict';
import {createLobby,addPlayer,removePlayer} from '../public/waitingRoom.js';
import {stepLobby,enqueueFrames} from '../lobbySync.js';
import {WaitingPrediction,INPUT_DT} from '../public/waitingPrediction.js';
import {sprite} from '../public/renderer.js';
import * as sky from '../public/engine.js';
import * as potato from '../public/potato.js';
import * as colorRush from '../public/colorRush.js';
import {courseFrames} from '../testSupport/waitingCourse.js';
const fixture=()=>createLobby([sky.createPlayer('a','Mochi',false,4,17),sky.createPlayer('b','Nova',false,2,3)]);
const finish=(g,p)=>{p.checkpoint=4;p.x=17.5;p.y=11;stepLobby(g,INPUT_DT,{}, {},0);};

test('rainbow: the first real course completion earns exactly one body skin, without points or accessory changes',()=>{
  const g=fixture(),frames=courseFrames(g.players[0]),controllers={};
  for(const frame of frames){enqueueFrames(controllers,'a',[frame],frame.seq*INPUT_DT*1000);stepLobby(g,INPUT_DT,{},controllers,frame.seq*INPUT_DT*1000);}
  const [a,b]=g.players;
  assert.equal(g.rainbowWinner,'a');assert.equal(g.rainbowWinnerName,'Mochi');assert.equal(a.skin,'rainbow');assert.equal(a.hat,17);assert.equal(a.color,4);assert.equal(a.score,0);
  finish(g,b);assert.equal(b.laps,1);assert.notEqual(b.skin,'rainbow');assert.equal(g.rainbowWinner,'a');
  finish(g,a);assert.equal(a.laps,2);assert.equal(g.players.filter(p=>p.skin==='rainbow').length,1);
});
test('rainbow: simultaneous finishes are resolved once, and the reward stays claimed after the winner leaves',()=>{
  const g=fixture();for(const p of g.players){p.checkpoint=4;p.x=17.5;p.y=11;}
  stepLobby(g,INPUT_DT,{}, {},0);assert.equal(g.players.filter(p=>p.skin==='rainbow').length,1);
  const winner=g.rainbowWinner,name=g.rainbowWinnerName;removePlayer(g,winner);
  addPlayer(g,sky.createPlayer('late','Late'));finish(g,g.players.at(-1));
  assert.equal(g.rainbowWinner,winner);assert.equal(g.rainbowWinnerName,name);assert.ok(g.players.every(p=>p.skin!=='rainbow'));
});
test('rainbow: local prediction cannot reserve the prize, and a confirmed skin survives replay and respawn',()=>{
  const g=fixture(),p=g.players[0];p.checkpoint=4;p.x=17.5;p.y=11;
  const prediction=new WaitingPrediction();prediction.receive(g,'a');prediction.advance(INPUT_DT,{});
  assert.equal(prediction.local.laps,1);assert.equal(prediction.local.skin,undefined);assert.equal(g.rainbowWinner,null);
  stepLobby(g,INPUT_DT,{}, {},0);prediction.receive(g,'a');assert.equal(prediction.local.skin,'rainbow');
  p.x=19.3;p.y=16;p.fallAt=p.simTime;
  for(let i=0;i<40;i++)stepLobby(g,INPUT_DT,{}, {},i*INPUT_DT*1000);
  assert.equal(p.fallAt,null);assert.equal(p.skin,'rainbow');assert.equal(p.hat,17);
});
test('rainbow: all mini-game constructors and later round recreation preserve body skin, base color and hat',()=>{
  const g=fixture();finish(g,g.players[0]);
  for(const engine of [sky,potato,colorRush]){
    const first=engine.createGame(g.players),next=engine.createGame(first.players);
    for(const game of [first,next]){const a=game.players[0];assert.equal(a.skin,'rainbow');assert.equal(a.hat,17);assert.equal(a.color,4);assert.notEqual(game.players[1].skin,'rainbow');}
  }
});
function drawing(skin,clock,walk=0,ghost=false){
  const rects=[],images=[],gradients=[],noop=()=>{};
  const c={save:noop,restore:noop,translate:noop,scale:noop,globalAlpha:.5,
    fillRect:(x,y,w,h)=>rects.push({x,y,w,h,fill:c.fillStyle,alpha:c.globalAlpha}),
    drawImage:(...args)=>images.push(args),
    createLinearGradient:(...axis)=>{const g={axis,stops:[],addColorStop(at,color){this.stops.push([at,color]);}};gradients.push(g);return g;}};
  const hat={complete:true,naturalWidth:128,dy:4};sprite(c,100,100,'#71dfc7',3,-1,walk,ghost,hat,skin,clock);
  return {rects,images,gradients};
}
test('rainbow: a flowing multi-color body preserves every outline, eye, highlight, pose and accessory draw',()=>{
  for(const walk of [-1,0,1]){
    const normal=drawing(null,0,walk,true),rainbow=drawing('rainbow',0,walk,true);
    assert.equal(rainbow.gradients.length,1);assert.ok(rainbow.gradients[0].stops.length>=8);
    assert.deepEqual(rainbow.images,normal.images);
    assert.deepEqual(rainbow.rects.map(r=>({...r,fill:typeof r.fill==='object'?'body':r.fill})),normal.rects.map(r=>({...r,fill:r.fill==='#71dfc7'?'body':r.fill})));
    assert.ok(rainbow.rects.every(r=>r.alpha===.15),'the caller fall/ghost opacity is retained');
  }
  assert.notDeepEqual(drawing('rainbow',0).gradients[0].stops,drawing('rainbow',.6).gradients[0].stops,'the colors flow through a stationary slime');
});
