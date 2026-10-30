import test from 'node:test';
import assert from 'node:assert/strict';
import {POINTS,ranking,compareNumber,compareScore,awardSurvival,recordDeparture,formatPoints} from '../public/scoring.js';
import * as sky from '../public/engine.js';
import * as potato from '../public/potato.js';
import * as color from '../public/colorRush.js';
import * as coin from '../public/coin.js';
import * as laser from '../public/laser.js';
import * as rally from '../public/rally.js';
import * as sumo from '../public/sumo.js';
import * as scramble from '../public/scramble.js';
const engines={skywalker:sky,potato,colorrush:color,coin,laser,rally,sumo,scramble};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≈ ${b}`);
const fixture=(engine,n=4)=>{const g=engine.createGame(Array.from({length:n},(_,i)=>({...engine.createPlayer('p'+i,'P'+i),score:11})));g.phase='playing';g.time=5;return g;};
const byId=g=>[...g.players].sort((a,b)=>a.id.localeCompare(b.id));
const gain=g=>byId(g).map(p=>p.roundPoints);

test('placements: every tie partition for 2–8 players conserves the point pool and is independent of roster order',()=>{
  for(let n=2;n<=8;n++)for(let mask=0;mask<2**(n-1);mask++){
    const players=[];let group=0;
    for(let i=0;i<n;i++){if(i&&mask&(1<<(i-1)))group++;players.push({id:'p'+i,alive:false,eliminatedAt:100-group,score:11});}
    const g={players:structuredClone(players),winners:[]};awardSurvival(g);
    near(g.players.reduce((s,p)=>s+p.roundPoints,0),POINTS[n].reduce((s,v)=>s+v,0));
    for(const p of g.players){
      const first=players.findIndex(q=>q.eliminatedAt===p.eliminatedAt),count=players.filter(q=>q.eliminatedAt===p.eliminatedAt).length;
      assert.equal(p.place,first+1);near(p.roundPoints,POINTS[n].slice(first,first+count).reduce((s,v)=>s+v,0)/count);near(p.score,11+p.roundPoints);
    }
    const reversed={players:structuredClone(players).reverse(),winners:[]};awardSurvival(reversed);
    assert.deepEqual(byId(reversed),byId(g));const settled=JSON.stringify(g);awardSurvival(g);assert.equal(JSON.stringify(g),settled,'settlement is idempotent');
  }
});

for(const [id,engine] of Object.entries(engines)){
  test(`${id}: the real end-of-round path averages only the tied group and clears results for the next round`,()=>{
    for(const reverse of [false,true]){
      const g=fixture(engine),p=g.players;
      if(['coin','rally','scramble'].includes(id)){
        if(id==='coin'){g.time=g.duration;p.forEach((q,i)=>q.banked=[8,5,5,1][i]);}
        else{
          g.firstFinishAt=1;g.time=1+g.finishGrace;
          p.forEach((q,i)=>{q.finishTime=[1,2,2,3][i];q.status='finished';});
        }
      }else p.forEach((q,i)=>Object.assign(q,{alive:false,eliminatedAt:[5,4,4,3][i],fallAt:[5,4,4,3][i]}));
      if(reverse)g.players.reverse();engine.step(g,1/60);
      assert.equal(g.phase,'ended');assert.deepEqual(gain(g),[10,7,7,4]);assert.deepEqual(byId(g).map(q=>q.place),[1,2,2,4]);
      assert.deepEqual(g.winners,['p0']);const settled=JSON.stringify(g);engine.step(g,1);assert.equal(JSON.stringify(g),settled);
      const next=engine.createGame(g.players);assert.equal(next.pointsAwarded,false);
      assert.ok(next.players.every(q=>q.place===null&&q.roundPoints===0&&!q.tied));
      assert.deepEqual(byId(next).map(q=>q.score),byId(g).map(q=>q.score),'party totals survive the next game');
    }
  });
}

test('SkyWalker: earlier fourth/third places stay 4/6; only the final simultaneous pair split 10+8',()=>{
  for(const reverse of [false,true]){
    const g=fixture(sky),[a,b,c,d]=g.players;
    Object.assign(a,{alive:false,eliminatedAt:1});Object.assign(b,{alive:false,eliminatedAt:2});
    Object.assign(c,{fallAt:4.5});Object.assign(d,{fallAt:4.5});g.time=5.03;
    if(reverse)g.players.reverse();sky.step(g,.03);
    assert.equal(g.phase,'ended');assert.deepEqual(gain(g),[4,6,9,9]);assert.deepEqual(byId(g).map(p=>p.place),[4,3,1,1]);assert.deepEqual(g.winners,[]);
  }
});
test('SkyWalker: distinct crossings in one input frame are ordered by support loss, even when animations finish in the same tick',()=>{
  for(const reverse of [false,true]){
    const g=fixture(sky,2),[a,b]=g.players;a.x=.02;b.x=.08;a.y=b.y=3.5;
    if(reverse)g.players.reverse();sky.step(g,.05,{p0:{x:-1},p1:{x:-1}});
    assert.ok(a.fallAt<b.fallAt);assert.equal(g.phase,'playing');
    for(let i=0;i<20;i++)sky.step(g,.05);
    assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p1']);assert.deepEqual(gain(g),[5,10]);assert.ok(a.eliminatedAt<b.eliminatedAt);
  }
});
test('SkyWalker: timer expiration never ranks a mid-fall body above an actual survivor',()=>{
  const g=fixture(sky,3),[a,b,c]=g.players;g.time=g.duration-.01;
  a.fallAt=g.time-.1;b.alive=false;b.eliminatedAt=1;c.x=8.5;c.y=6.5;
  sky.step(g,.05);assert.equal(g.time,g.duration);assert.deepEqual(g.winners,['p2']);assert.deepEqual(gain(g),[7,4,10]);
});
test('Sumo: different edge-grace expirations in one physics slice do not become a false tie',()=>{
  const g=fixture(sumo,2),[a,b]=g.players;a.x=-g.radius-3;b.x=g.radius+3;a.y=b.y=0;a.edgeTime=.099;b.edgeTime=.095;
  sumo.step(g,1/120);assert.equal(g.phase,'ended');assert.ok(a.eliminatedAt<b.eliminatedAt);assert.deepEqual(g.winners,['p1']);assert.deepEqual(gain(g),[5,10]);
});
test('Scramble: crossing order within a physics slice uses finish-line intersection, not roster iteration',()=>{
  const g=fixture(scramble,2),[a,b]=g.players,finish=scramble.CHECKPOINTS[4];
  for(const [i,p] of g.players.entries())Object.assign(p,{checkpoint:3,x:finish.x-(i?0.03:0.01),y:finish.y,z:0,vz:0,grounded:true,groundId:finish.deck,protectedUntil:100,spawnShield:false});
  scramble.step(g,1/120,{p0:{x:1},p1:{x:1}});assert.notEqual(a.finishTime,null);assert.notEqual(b.finishTime,null);assert.ok(a.finishTime<b.finishTime);
  g.time=g.firstFinishAt+g.finishGrace;scramble.step(g,1/120);assert.deepEqual(g.winners,['p0']);assert.deepEqual(gain(g),[10,5]);
});
test('race/parkour timeouts: identical progress is tied; retries, IDs and carried coins cannot invent a winner',()=>{
  for(const engine of [rally,scramble]){
    const g=fixture(engine);g.time=g.duration;g.firstFinishAt=null;
    g.players.forEach((p,i)=>{p.checkpoint=2;p.progress=2.5;p.deaths=i*3;});engine.step(g,1/120);
    assert.equal(g.winners.length,4);assert.ok(g.players.every(p=>p.place===1&&p.roundPoints===7));
  }
  const g=fixture(coin);g.time=g.duration;g.players.forEach((p,i)=>{p.banked=5;p.carried=i;});coin.step(g,.01);
  assert.equal(g.winners.length,4);assert.ok(g.players.every(p=>p.place===1&&p.roundPoints===7));
});
test('party standings: tied champions are labeled equally; fractional awards stay numeric and display cleanly',()=>{
  const players=[{id:'a',score:15},{id:'b',score:15},{id:'c',score:12},{id:'d',score:0}];
  assert.deepEqual(ranking(players,compareScore).map(r=>[r.place,r.tied]),[[1,true],[1,true],[3,false],[4,false]]);
  assert.equal(formatPoints(7.5),'7.5');assert.equal(formatPoints(14/3),'4.67');assert.equal(formatPoints(10),'10');assert.equal(formatPoints(0),'0');
  assert.equal(compareNumber(.1+.2,.3),0);
});
test('departures: leaving after elimination or settlement cannot promote a player or rewrite earned ranks',()=>{
  const g=fixture(sky),[a,b]=g.players;a.alive=false;a.eliminatedAt=1;
  recordDeparture(g,a.id);assert.equal(a.eliminatedAt,1,'a dead player leaving later keeps the original elimination time');
  b.fallAt=4;recordDeparture(g,b.id);assert.equal(b.eliminatedAt,4,'departing mid-fall keeps the original support loss time');
  g.players[2].alive=false;g.players[2].eliminatedAt=2;sky.step(g,.01);
  const result=g.players.map(p=>[p.id,p.alive,p.eliminatedAt,p.place,p.roundPoints,p.score]);
  recordDeparture(g,g.winners[0]);assert.deepEqual(g.players.map(p=>[p.id,p.alive,p.eliminatedAt,p.place,p.roundPoints,p.score]),result);
});
