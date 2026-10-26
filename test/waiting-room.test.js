import test from 'node:test';
import assert from 'node:assert/strict';
import {createLobby,addPlayer,removePlayer,step,floorAt,RULES} from '../public/waitingRoom.js';
import {createPlayer} from '../public/engine.js';
const fixture=(n=2)=>createLobby(Array.from({length:n},(_,i)=>createPlayer('p'+i,'Guest '+i,false,i,0)));
const advance=(g,seconds,inputs={})=>{for(let left=seconds;left>1e-9;){const dt=Math.min(left,.02);step(g,dt,inputs);left-=dt;}};

test('waiting room: eight guests retain their profiles in serializable, safe, unique starts',()=>{
  const g=fixture(8);
  assert.equal(new Set(g.players.map(p=>p.x+':'+p.y)).size,8);
  assert.ok(g.players.every((p,i)=>floorAt(p.x,p.y)&&p.alive&&p.color===i));
  assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
  advance(g,130);assert.equal(g.phase,'waiting');
  assert.ok(g.players.every(p=>p.alive&&p.score===0&&p.fallAt===null));
});
test('waiting room: arrivals and departures preserve other guests positions and practice progress',()=>{
  const g=fixture(),p=g.players[0];p.x=14;p.y=7;p.checkpoint=2;
  addPlayer(g,createPlayer('late','Late'));addPlayer(g,createPlayer('late','Duplicate'));
  assert.equal(g.players.length,3);assert.equal(p.x,14);assert.equal(p.checkpoint,2);
  removePlayer(g,'p1');assert.deepEqual(g.players.map(p=>p.id),['p0','late']);
});
test('waiting room: keyboard, unit joystick and diagonal movement share one speed',()=>{
  for(const input of [{x:1,y:0},{x:.6,y:.8},{x:1,y:1},{x:100,y:100}]){
    const g=fixture(),p=g.players[0],x=p.x,y=p.y;
    advance(g,.25,{p0:input});assert.ok(Math.abs(Math.hypot(p.x-x,p.y-y)-RULES.speed*.25)<1e-8);
  }
  const g=fixture(),p=g.players[0];advance(g,.1,{p0:{x:Infinity,y:NaN}});assert.equal(p.x,5);assert.equal(p.y,7);
});
test('waiting room: queue barriers stop movement and release correctly in the other direction',()=>{
  const g=fixture(),p=g.players[0];p.x=6;p.y=8;
  advance(g,1,{p0:{y:1}});assert.ok(p.y<9);const before=p.y;
  advance(g,.1,{p0:{y:-1}});assert.ok(p.y<before);
});
test('waiting room: missed jumps reset safely without death, score changes or repeated held jumps',()=>{
  const g=fixture(),p=g.players[0];p.x=19.3;p.y=16;p.score=7;p.checkpoint=1;
  step(g,.02);assert.notEqual(p.fallAt,null);
  advance(g,.6,{p0:{x:1,jump:true}});
  assert.equal(p.alive,true);assert.equal(p.score,7);assert.equal(p.checkpoint,0);assert.equal(p.fallAt,null);
  assert.ok(floorAt(p.x,p.y));assert.equal(p.jump,0,'holding jump during reset does not auto-launch');
});
test('waiting room: every course gap can be crossed with a real jump, and a lap grants no party points',()=>{
  const g=fixture(),p=g.players[0];p.checkpoint=1;
  const gaps=[[[18.7,15.3],[20.3,14.5]],[[21.7,13.3],[23.3,11.7]],[[23.3,10.3],[21.7,9.7]],[[20.3,9.7],[18.7,10.3]]];
  gaps.forEach(([from,to],i)=>{
    [p.x,p.y]=from;p.jump=0;p.jumpHeld=false;
    for(let t=0;t<.8;t+=.01){
      const dx=to[0]-p.x,dy=to[1]-p.y,d=Math.hypot(dx,dy),speed=Math.min(1,d/(g.speed*.01));
      step(g,.01,{p0:{x:d?dx/d*speed:0,y:d?dy/d*speed:0,jump:t===0}});
      assert.equal(p.fallAt,null,'jump '+(i+1)+' lands on the next numbered platform');
    }
    assert.equal(p.checkpoint,i===3?0:i+2);
  });
  assert.equal(p.laps,1);assert.equal(p.score,0);assert.equal(g.phase,'waiting');
});
