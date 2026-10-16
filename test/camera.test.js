import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraFor} from '../public/renderer.js';

const mk=(players,cols=17,rows=13)=>({cols,rows,players});
const SIZE=76,VW=960,VH=640; // 17*76=1292, 13*76=988

test('camera centers the map when it fits inside the view',()=>{
  const g=mk([{id:'me',x:1,y:1,alive:true}],5,5);
  const t=cameraFor(g,'me',SIZE,VW,VH);
  assert.equal(t.x,(5*SIZE-VW)/2);
  assert.equal(t.y,(5*SIZE-VH)/2);
});

test('camera follows the local player and clamps to map edges with a sky margin',()=>{
  const g=mk([{id:'me',x:2,y:2,alive:true},{id:'b',x:14,y:10,alive:true}]);
  const tl=cameraFor(g,'me',SIZE,VW,VH);
  assert.equal(tl.x,-64);   // near top-left: leaves 64px of sky beyond the edge
  assert.equal(tl.y,-64);
  const br=cameraFor(g,'b',SIZE,VW,VH);
  assert.equal(br.x,17*SIZE-VW+64);
  assert.equal(br.y,13*SIZE-VH+64);
});

test('camera follows an explicit spectate target even when the local player is dead',()=>{
  const g=mk([{id:'me',x:1,y:1,alive:false},{id:'a',x:2,y:2,alive:true},{id:'b',x:14,y:10,alive:true}]);
  const t=cameraFor(g,'me',SIZE,VW,VH,64,'b');
  assert.equal(t.x,17*SIZE-VW+64);
  assert.equal(t.y,13*SIZE-VH+64);
});

test('camera falls back to a survivor when the spectate target dies',()=>{
  const g=mk([{id:'me',x:1,y:1,alive:false},{id:'a',x:14,y:10,alive:false},{id:'b',x:8,y:5,alive:true}]);
  const t=cameraFor(g,'me',SIZE,VW,VH,64,'a');
  assert.equal(t.x,8.5*SIZE-VW/2);
  assert.equal(t.y,5.5*SIZE-VH/2);
});

test('dead local player falls back to a survivor, then to map center',()=>{
  const g=mk([{id:'me',x:1,y:1,alive:0},{id:'a',x:8,y:5,alive:true}]);
  const t=cameraFor(g,'me',SIZE,VW,VH);
  assert.equal(t.x,8.5*SIZE-VW/2);
  assert.equal(t.y,5.5*SIZE-VH/2);
  const g2=mk([{id:'me',x:1,y:1,alive:0},{id:'a',x:8,y:5,alive:0}]);
  const t2=cameraFor(g2,'me',SIZE,VW,VH);
  assert.equal(t2.x,9*SIZE-VW/2);
  assert.equal(t2.y,7*SIZE-VH/2);
});
