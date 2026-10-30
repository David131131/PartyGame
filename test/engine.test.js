import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,tileIndex,exists} from '../public/engine.js';
const fixture=()=>{const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);g.time=0;return g;};
test('scoring: 2 players give 10 to the survivor and 5 to the eliminated',()=>{const g=createGame([createPlayer('a','A',true),createPlayer('b','B')]);g.time=0;g.tiles[tileIndex(g,g.players[1].x,g.players[1].y)]=0;for(let i=0;i<20;i++)step(g,.05);assert.equal(g.phase,'ended');assert.equal(g.players[0].score,10);assert.equal(g.players[1].score,5);});
test('scoring: 3 players award 10/7/4 by elimination order',()=>{const g=createGame([createPlayer('a','A',true),createPlayer('b','B'),createPlayer('c','C')]);g.time=0;for(const id of ['b','c']){const p=g.players.find(q=>q.id===id);g.tiles[tileIndex(g,p.x,p.y)]=0;for(let k=0;k<14;k++)step(g,.05);}assert.equal(g.phase,'ended');assert.equal(g.players[0].score,10);assert.equal(g.players[1].score,4);assert.equal(g.players[2].score,7);});
test('scoring: 4 players award 10/8/6/4',()=>{const g=createGame([createPlayer('a','A',true),createPlayer('b','B'),createPlayer('c','C'),createPlayer('d','D')]);g.time=0;for(const id of ['b','c','d']){const p=g.players.find(q=>q.id===id);g.tiles[tileIndex(g,p.x,p.y)]=0;for(let k=0;k<14;k++)step(g,.05);}assert.equal(g.phase,'ended');assert.equal(g.players[0].score,10);assert.equal(g.players[1].score,4);assert.equal(g.players[2].score,6);assert.equal(g.players[3].score,8);});
test('scoring: simultaneous elimination splits first and second place points',()=>{const g=fixture();for(let i=0;i<35;i++)step(g,.05);assert.equal(g.phase,'ended');assert.equal(g.players[0].score,7.5);assert.equal(g.players[1].score,7.5);});
test('scoring: tied survivors share first place and the fallen take the last rank',()=>{const g=createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C')]);g.time=0;const c=g.players[2];g.tiles[tileIndex(g,c.x,c.y)]=0;for(let i=0;i<13;i++)step(g,.05);g.time=119.98;for(const p of [g.players[0],g.players[1]])g.tiles[tileIndex(g,p.x,p.y)]=null;step(g,.03);assert.equal(g.phase,'ended');assert.equal(g.players[0].score,8.5);assert.equal(g.players[1].score,8.5);assert.equal(g.players[2].score,4);});
test('scoring accumulates across rounds',()=>{const g=createGame([createPlayer('a','A',true),createPlayer('b','B')]);g.time=0;g.tiles[tileIndex(g,g.players[1].x,g.players[1].y)]=0;for(let i=0;i<20;i++)step(g,.05);const g2=createGame(g.players);g2.time=0;g2.tiles[tileIndex(g2,g2.players[1].x,g2.players[1].y)]=0;for(let i=0;i<20;i++)step(g2,.05);assert.equal(g2.players[0].score,20);assert.equal(g2.players[1].score,10);});
test('createPlayer carries color and hat customization',()=>{const p=createPlayer('a','A',false,3,7);assert.equal(p.color,3);assert.equal(p.hat,7);const q=createPlayer('b','B',true);assert.equal(q.color,null);assert.equal(q.hat,0);});
test('countdown does not move players or damage tiles',()=>{const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);const x=g.players[0].x;for(let i=0;i<30;i++)step(g,1/30,{a:{x:1}});assert.equal(g.players[0].x,x);assert.ok(g.tiles.every(t=>t===null));});
test('first step cracks a tile, and revisiting never resets its one-second deadline',()=>{const g=fixture();step(g,.01);const index=tileIndex(g,g.players[0].x,g.players[0].y),deadline=g.tiles[index];assert.equal(deadline,1.01);for(let i=0;i<10;i++)step(g,.05);assert.equal(g.tiles[index],deadline);assert.ok(exists(g,g.players[0].x,g.players[0].y,deadline-.01));assert.equal(exists(g,g.players[0].x,g.players[0].y,deadline),false);});
test('stationary players fall together and draw rather than awarding loop-order winner',()=>{const g=fixture();for(let i=0;i<35;i++)step(g,.05);assert.equal(g.phase,'ended');assert.equal(g.players.filter(p=>p.alive).length,0);assert.deepEqual(g.winners,[]);});
test('stepping into a hole at time zero preserves the fall and resolves at fallTime',()=>{const g=fixture(),p=g.players[0];g.tiles[tileIndex(g,p.x,p.y)]=0;step(g,.05);assert.equal(p.alive,true);assert.equal(p.fallAt,0);while(g.time<g.fallTime-.01)step(g,.01);assert.equal(p.alive,true);step(g,.01);assert.equal(p.alive,false);assert.equal(p.eliminatedAt,0);});
test('leaving the map eliminates a player after the fall and awards survivor',()=>{const g=fixture();g.players[0].x=.01;step(g,.05,{a:{x:-1}});assert.equal(g.players[0].alive,true);for(let i=0;i<12;i++)step(g,.05);assert.equal(g.players[0].alive,false);assert.deepEqual(g.winners,['b']);});
test('jump clears a missing tile but a deep landing in the hole starts a fall',()=>{const g=fixture();g.players[0].x=3.9;g.tiles[3*g.cols+4]=0;for(let i=0;i<3;i++)step(g,.05,{a:{x:1,jump:i===0}});assert.equal(g.players[0].alive,true);g.players[0].jump=.001;step(g,.01);assert.ok(g.players[0].fallAt>0);for(let i=0;i<12;i++)step(g,.05);assert.equal(g.players[0].alive,false);});
test('hovering over a hole edge decays the tile that supports the slime',()=>{const g=fixture();const p=g.players[0];g.tiles[3*g.cols+4]=0;p.x=4.05;p.y=3.5;step(g,.05);assert.equal(p.alive,true);assert.ok(g.tiles[3*g.cols+3]>g.time);});
test('forgiving hitbox lets the slime clip a hole edge without falling',()=>{const g=fixture();const p=g.players[0];g.tiles[3*g.cols+4]=0;p.x=3.95;p.y=3.5;step(g,1/30,{a:{x:1}});assert.equal(p.alive,true);assert.ok(p.x>4&&p.x<4.2);});
test('walking well into a hole still falls',()=>{const g=fixture();const p=g.players[0];g.tiles[3*g.cols+4]=0;p.x=3.5;p.y=3.5;for(let i=0;i<9;i++)step(g,1/30,{a:{x:1}});assert.ok(p.fallAt>0);});
test('jump re-triggers the moment it lands',()=>{const g=fixture();step(g,.01,{a:{jump:true}});assert.ok(g.players[0].jump>0);g.players[0].jump=0;step(g,.01,{a:{jump:true}});assert.ok(g.players[0].jump>g.jumpDuration-.02);});
test('diagonal and out-of-range input cannot exceed movement speed',()=>{const g=fixture(),p=g.players[0],x=p.x,y=p.y;step(g,.05,{a:{x:900,y:900}});assert.ok(Math.abs(Math.hypot(p.x-x,p.y-y)-g.speed*.05)<1e-8);});
test('round hard-stops at 120 seconds and preserves tied survivors',()=>{const g=fixture();g.players[0].x=8.5;g.players[0].y=6.5;g.players[1].x=9.5;g.players[1].y=6.5;g.time=119.99;step(g,.02);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['a','b']);});
test('outer-ring warning does not resurrect a previously collapsed tile',()=>{const g=fixture();g.time=45;g.tiles[0]=1;step(g,.01);assert.equal(g.tiles[0],1);assert.equal(g.tiles[1],48);});
test('map stays 17x13 for up to 3 players',()=>{const g=createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C')]);assert.equal(g.cols,17);assert.equal(g.rows,13);});
test('each player beyond the third adds one outer ring',()=>{
  for(const n of [4,5,6,7,8]){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));
    assert.equal(g.cols,17+2*(n-3),`cols for ${n} players`);
    assert.equal(g.rows,13+2*(n-3),`rows for ${n} players`);
    assert.equal(g.tiles.length,g.cols*g.rows);
  }
});
test('larger maps still spawn all players on valid inner tiles',()=>{
  const g=createGame(Array.from({length:8},(_,i)=>createPlayer('p'+i,'P'+i)));
  for(const p of g.players)assert.ok(tileIndex(g,p.x,p.y)>=0);
});
