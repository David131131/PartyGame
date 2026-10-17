import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,wallAt,RULES} from '../public/potato.js';
const fixture=n=>{const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));g.time=0;g.phase='playing';return g;};
const finishCountdown=g=>{while(g.phase==='countdown')step(g,.05);};
test('hot potato: countdown assigns the bomb to one player when play starts',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);finishCountdown(g);
  assert.equal(g.phase,'playing');
  assert.ok(g.holder);assert.ok(['a','b'].includes(g.holder));
  assert.ok(Math.abs(g.bombAt-g.time-RULES.bombTime)<1e-9);
});
test('hot potato: game length is (players-1) x 20 seconds',()=>{
  assert.equal(createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C'),createPlayer('d','D')]).duration,60);
  assert.equal(createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C'),createPlayer('d','D'),createPlayer('e','E')]).duration,80);
});
test('hot potato: pass hands the bomb over without resetting the fuse and locks both slimes',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  const h=g.players[0],t=g.players[1];
  h.x=5;h.y=5;t.x=6;t.y=5;h.passLock=0;
  const fuse=g.bombAt;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p1');
  assert.ok(t.passLock>g.time,'receiver on exchange cooldown');
  assert.ok(h.passLock>g.time,'passer on exchange cooldown');
  assert.equal(g.bombAt,fuse,'the fuse keeps burning through the pass');
});
test('hot potato: pass fails out of range or while locked',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  const h=g.players[0],t=g.players[1];
  h.x=5;h.y=5;t.x=10;t.y=5;h.passLock=0;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p0');
  t.x=6;h.passLock=g.time+1;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p0');
});
test('hot potato: the holder is eliminated when the fuse runs out',()=>{
  const g=fixture(3);g.holder='p0';
  const h=g.players[0];
  h.x=5;h.y=5;g.players[1].x=9;g.players[1].y=9;g.players[2].x=9;g.players[2].y=5;
  g.bombAt=g.time+.2;
  for(let i=0;i<10;i++)step(g,.05);
  assert.equal(h.alive,false);
  assert.ok(h.eliminatedAt>0);
});
test('hot potato: a fresh bomb lands on a random survivor right after an explosion',()=>{
  const g=fixture(3);g.holder='p0';
  g.players[0].x=5;g.players[0].y=5;g.players[1].x=9;g.players[1].y=9;g.players[2].x=9;g.players[2].y=5;
  g.bombAt=g.time+.1;
  for(let i=0;i<3;i++)step(g,.05);
  assert.equal(g.players[0].alive,false);
  assert.ok(['p1','p2'].includes(g.holder));
  assert.ok(g.bombAt>g.time+19);
});
test('hot potato: last slime standing wins and party points follow placement',()=>{
  const g=fixture(3);
  g.holder='p1';g.players[1].x=5;g.players[1].y=5;g.bombAt=g.time+.1;g.players[0].x=13;g.players[0].y=9;g.players[2].x=13;g.players[2].y=3;
  for(let i=0;i<4;i++)step(g,.05);              // p1 out, bomb re-dealt instantly
  g.holder='p2';g.players[2].x=9;g.players[2].y=9;g.bombAt=g.time+.1;
  for(let i=0;i<4;i++)step(g,.05);              // p2 out
  assert.equal(g.phase,'ended');
  assert.deepEqual(g.winners,['p0']);
  assert.equal(g.players[0].score,10);
  assert.equal(g.players[2].score,7);
  assert.equal(g.players[1].score,4);
});
test('hot potato: the bomb holder runs faster',()=>{
  const g=fixture(2);g.holder='p1';g.bombAt=g.time+5;
  const h=g.players[0],v=g.players[1];
  h.x=3.5;h.y=3.5;v.x=12;v.y=6;
  step(g,.05,{p0:{x:1},p1:{x:0}});
  const normalStep=h.x-3.5;
  step(g,.05,{p0:{x:0},p1:{x:1}});
  const holderStep=v.x-12;
  assert.ok(holderStep>normalStep*1.2,'holder moves further per tick');
});
test('hot potato: walls block movement and spawns sit on open tiles',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);
  for(const p of g.players)assert.equal(wallAt(g,p.x,p.y),false,'spawn on open tile');
  assert.equal(wallAt(g,0.5,0.5),true,'rim is solid');
  assert.equal(wallAt(g,6.5,4.5),true,'plateau edge is solid');
  assert.equal(wallAt(g,8.5,4.5),false,'stair is open');
  const w=createGame([createPlayer('a','A')]);
  const p=w.players[0];p.x=6.5;p.y=3.2;
  for(let i=0;i<12;i++)step(w,.05,{a:{y:1}});
  assert.ok(p.y<4,'cannot enter the plateau wall tile');
});
test('hot potato: Space jumps and the hop clears obstacles',()=>{
  const g=fixture(2);g.holder='p1';g.bombAt=g.time+5;
  const p=g.players[0];
  p.x=5.5;p.y=5.5;                     // wall at (6,5) blocks grounded moves
  for(let i=0;i<10;i++)step(g,.05,{p0:{x:1,jump:i===0},p1:{}});
  assert.ok(p.x>7,'landed inside the plateau');
  assert.equal(wallAt(g,p.x,p.y),false);
});
test('hot potato: players stay inside the arena',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  for(let i=0;i<60;i++)step(g,.05,{p0:{x:1,y:1},p1:{x:-1,y:-1}});
  for(const p of g.players){
    assert.ok(p.x>=.5&&p.x<=RULES.cols-.5,'x in bounds');
    assert.ok(p.y>=.5&&p.y<=RULES.rows-.5,'y in bounds');
  }
});
