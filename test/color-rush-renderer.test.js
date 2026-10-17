import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,PALETTE} from '../public/colorRush.js';
import {Renderer} from '../public/colorRushRenderer.js';
import {cameraFor} from '../public/renderer.js';

function fixture(n=4){
  const noop=()=>{},labels=[],rects=[];
  const c={save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,rect:noop,clip:noop,
    fillRect:(x,y,w,h)=>rects.push({x,y,w,h,color:c.fillStyle}),
    fillText:(value,x,y)=>labels.push({value,x,y}),measureText:value=>({width:value.length*6}),
    createLinearGradient:()=>({addColorStop:noop}),globalAlpha:1};
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i)));
  g.phase='playing';g.time=1;g.target=g.roundTargets[0];
  return {g,renderer:new Renderer({getContext:()=>c}),labels,rects};
}

test('color rush: enlarged tiles keep their size across player counts, while previews fit the board',()=>{
  for(const n of [2,4,8]){
    const {g,renderer,rects}=fixture(n),colors=new Set(PALETTE.map(p=>p.fill));
    renderer.draw(g,'p0',1);
    assert.equal(rects.filter(r=>colors.has(r.color)&&r.w===62&&r.h===61).length,g.cols*g.rows);
    assert.deepEqual({x:renderer.camX,y:renderer.camY},cameraFor(g,'p0',68,960,436,64));
    rects.length=0;renderer.draw(g,'p0',2,true);
    assert.equal(renderer.camX,null);assert.equal(renderer.camY,null);
    const size=Math.floor(Math.min(60,420/g.rows,620/g.cols));
    assert.equal(rects.filter(r=>colors.has(r.color)&&r.w===size-6&&r.h===size-7).length,g.cols*g.rows);
  }
});

test('color rush: camera smoothly follows movement while the target cue stays fixed and rules stay untouched',()=>{
  const {g,renderer,labels}=fixture(8);
  renderer.draw(g,'p0',1);
  const start={x:renderer.camX,y:renderer.camY},p=g.players[0];
  p.x=g.cols-3;p.y=g.rows-3;
  const before=JSON.stringify(g),target=cameraFor(g,'p0',68,960,436,64);
  labels.length=0;renderer.draw(g,'p0',1.1);
  assert.ok(renderer.camX>start.x&&renderer.camX<target.x);
  assert.ok(renderer.camY>start.y&&renderer.camY<target.y);
  assert.deepEqual(labels.find(l=>l.value===PALETTE[g.target].name),{value:PALETTE[g.target].name,x:375,y:77});
  assert.equal(JSON.stringify(g),before);
});

test('color rush: elimination, spectator switches and restarts immediately focus the correct survivor',()=>{
  const {g,renderer}=fixture(8);
  renderer.draw(g,'p0',1);
  g.players[0].alive=false;g.players[0].fallAt=1;g.players[0].eliminatedAt=1;
  renderer.draw(g,'p0',1.1);
  assert.deepEqual({x:renderer.camX,y:renderer.camY},cameraFor(g,'p0',68,960,436,64));
  renderer.draw(g,'p0',1.2,false,false,'p3');
  assert.deepEqual({x:renderer.camX,y:renderer.camY},cameraFor(g,'p0',68,960,436,64,'p3'));
  const next=fixture(4).g;renderer.draw(next,'p0',1.3);
  assert.deepEqual({x:renderer.camX,y:renderer.camY},cameraFor(next,'p0',68,960,436,64));
});
