import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,RULES} from '../public/potato.js';
const fixture=n=>{const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));g.time=0;g.phase='playing';return g;};
const finishCountdown=g=>{while(g.phase==='countdown')step(g,.05);};
test('hot potato: countdown assigns the bomb to one player when play starts',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);finishCountdown(g);
  assert.equal(g.phase,'playing');
  assert.ok(g.holder);assert.ok(['a','b'].includes(g.holder));
  assert.ok(g.bombAt>g.time);
});
test('hot potato: pass hands the bomb to a slime within range and locks the new holder',()=>{
  const g=fixture(2);g.holder='p0';
  const h=g.players[0],t=g.players[1];
  h.x=5;h.y=5;t.x=6;t.y=5;g.bombAt=g.time+5;h.passLock=0;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p1');
  assert.ok(t.passLock>g.time);
  assert.ok(g.bombAt>g.time+4);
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
  assert.equal(g.holder,null);
});
test('hot potato: bomb is re-dealt after an explosion and play continues',()=>{
  const g=fixture(3);g.holder='p0';
  g.players[0].x=5;g.players[0].y=5;g.players[1].x=9;g.players[1].y=9;g.players[2].x=9;g.players[2].y=5;
  g.bombAt=g.time+.1;
  for(let i=0;i<30;i++)step(g,.05);
  assert.equal(g.players[0].alive,false);
  assert.ok(['p1','p2'].includes(g.holder));
});
test('hot potato: last slime standing wins and party points follow placement',()=>{
  const g=fixture(3);
  // Eliminate p1 then p2; p0 survives.
  g.holder='p1';g.players[1].x=5;g.players[1].y=5;g.bombAt=g.time+.1;g.players[0].x=13;g.players[0].y=9;g.players[2].x=13;g.players[2].y=3;
  for(let i=0;i<16;i++)step(g,.05);              // p1 out, bomb re-dealt
  g.holder='p2';g.players[2].x=9;g.players[2].y=9;g.bombAt=g.time+.1;
  for(let i=0;i<16;i++)step(g,.05);              // p2 out
  assert.equal(g.phase,'ended');
  assert.deepEqual(g.winners,['p0']);
  assert.equal(g.players[0].score,10);
  assert.equal(g.players[2].score,7);            // died second → 2nd place
  assert.equal(g.players[1].score,4);            // died first → 3rd place
});
test('hot potato: players stay inside the arena',()=>{
  const g=fixture(2);g.holder='p0';
  for(let i=0;i<60;i++)step(g,.05,{p0:{x:1,y:1},p1:{x:-1,y:-1}});
  for(const p of g.players){
    assert.ok(p.x>=.4&&p.x<=RULES.cols-.4,'x in bounds');
    assert.ok(p.y>=.4&&p.y<=RULES.rows-.4,'y in bounds');
  }
});
