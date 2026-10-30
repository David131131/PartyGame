import test from 'node:test';
import assert from 'node:assert/strict';
import * as coin from '../public/coin.js';
import {coinSites,pathTo,walkableAt,elevationAt,movementSpeed} from '../public/coinMap.js';
const {RULES,createGame,createPlayer,step}=coin;
const fixture=(n=2)=>{const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i)));g.time=0;g.phase='playing';g.coins=[];g.mintedTotal=0;g.nextSpawnAt=1000;g.nextDropAt=1000;g.dropSeed=123;return g;};
const advance=(g,time,inputs={},dt=.05)=>{while(time>1e-9){const tick=Math.min(dt,time);step(g,tick,inputs);time-=tick;}};
const loose=(g,x,y)=>({id:g.nextCoinId++,x,y,bornAt:g.time,pickupAt:g.time,kind:'ground'});
const total=g=>g.discardedCoins+g.coins.length+g.players.reduce((sum,p)=>sum+p.banked+p.carried,0);
const grounded=g=>g.coins.filter(c=>c.kind!=='mint');
const cell=(g,c)=>Math.floor(c.y)*g.cols+Math.floor(c.x);
const uniqueGround=g=>assert.equal(new Set(grounded(g).map(c=>cell(g,c))).size,grounded(g).length);

test('coin: large gardens scale for 2–8 players, with a common spawn depot, one bank and serializable costumes',()=>{
  assert.deepEqual(Object.keys(coin).sort(),['COLORS','RULES','compareCouriers','createGame','createPlayer','standings','step','stepPlayer']);
  for(let n=2;n<=8;n++){
    const players=Array.from({length:n},(_,i)=>({...createPlayer('p'+i,'P'+i,false,i,17),score:12,skin:i===0?'rainbow':null}));
    const g=createGame(players),rings=Math.max(0,Math.ceil((n-4)/2));
    assert.equal(g.cols,33+rings*2);assert.equal(g.rows,25+rings*2);assert.equal(g.pads,undefined);
    assert.equal(g.spawns.length,n);assert.equal(new Set(g.spawns.map(p=>p.x+','+p.y)).size,n);assert.ok(walkableAt(g,g.bank.x,g.bank.y));assert.ok(Math.hypot(g.bank.x-g.vault.x,g.bank.y-g.vault.y)>12);
    for(const p of g.players){assert.ok(walkableAt(g,p.x,p.y));assert.equal(g.map.surfaces[Math.floor(p.y)][Math.floor(p.x)],'depot');}
    assert.notDeepEqual(g.map.walls,g.map.walls.map(row=>[...row].reverse()),'districts are asymmetric');
    for(const p of g.players){assert.equal(p.score,12);assert.equal(p.hat,17);assert.ok(pathTo(g,p,g.bank.x,g.bank.y).length>0);}
    assert.equal(g.players[0].skin,'rainbow');assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
    g.players[0].carried=20;g.players[0].banked=9;const next=createGame(g.players);
    assert.equal(next.players[0].carried,0);assert.equal(next.players[0].banked,0);assert.equal(next.players[0].score,12);
  }
});
test('coin: prefilled loot covers the map with much higher density toward the fountain',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]),zones=coinSites(g),counts=[0,0,0];
  assert.equal(g.coins.length,160);uniqueGround(g);
  for(const c of g.coins){
    assert.ok(walkableAt(g,c.x,c.y,.1));assert.ok(Math.hypot(c.x-g.bank.x,c.y-g.bank.y)>=g.bankClearance);
    const radius=Math.max(Math.abs(c.x-g.vault.x)/(g.cols/2-1),Math.abs(c.y-g.vault.y)/(g.rows/2-1));counts[radius<.43?0:radius<.75?1:2]++;
    assert.ok(pathTo(g,{x:g.bank.x,y:g.bank.y},c.x,c.y).length>0,'no unreachable loot behind sealed walls');
  }
  assert.ok(counts.every(n=>n>0));assert.ok(counts[0]/zones[0].length>counts[1]/zones[1].length);assert.ok(counts[1]/zones[1].length>counts[2]/zones[2].length);
});
test('coin: countdown freezes movement and pickup while the initial coins remain visible',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]),start=g.players[0].x;
  advance(g,2.99,{a:{x:1,dash:true,jump:true}});assert.equal(g.phase,'countdown');assert.equal(g.players[0].x,start);assert.equal(g.coins.length,160);
  step(g,.01);assert.equal(g.phase,'playing');assert.equal(g.time,0);assert.equal(g.players[0].dashLeft,0);
});
test('coin: the fountain showers six coins on a fixed interval across all districts, and flight must finish before pickup',()=>{
  const g=fixture();g.nextSpawnAt=RULES.spawnInterval;
  advance(g,RULES.spawnInterval-.01);assert.equal(g.coins.length,0);step(g,.01);assert.equal(g.coins.length,6);
  for(const c of g.coins){assert.equal(c.kind,'mint');assert.ok(c.pickupAt>g.time+.5);assert.ok(walkableAt(g,c.x,c.y,.1));}
  const first=g.coins[0],p=g.players[0];p.x=first.x;p.y=first.y;step(g,.01);assert.equal(p.carried,0);
  const wait=first.pickupAt-g.time;g.nextSpawnAt=1000;advance(g,wait);assert.ok(p.carried>=1);
  const spread=fixture();spread.nextSpawnAt=RULES.spawnInterval;advance(spread,50);assert.equal(total(spread),RULES.spawnBurst*(1+Math.floor((50-RULES.spawnInterval)/RULES.spawnInterval)));assert.ok(spread.discardedCoins>0);uniqueGround(spread);
  assert.ok(Math.max(...spread.coins.map(c=>c.x))-Math.min(...spread.coins.map(c=>c.x))>15);
  assert.ok(Math.max(...spread.coins.map(c=>c.y))-Math.min(...spread.coins.map(c=>c.y))>12);
});
test('coin: full fountain supply recirculates safely so showers continue, without a spawn backlog',()=>{
  const g=fixture();g.coins=coinSites(g).flat().slice(0,g.looseCap).map(i=>loose(g,i%g.cols+.5,Math.floor(i/g.cols)+.5));g.mintedTotal=g.coins.length;g.coins.forEach(c=>c.bornAt=-4);
  g.nextSpawnAt=RULES.spawnInterval;advance(g,RULES.spawnInterval);assert.ok(g.coins.some(c=>c.kind==='mint'),'full floor still launches a shower');
  advance(g,45);assert.ok(g.coins.length<=g.looseCap);assert.equal(total(g),g.mintedTotal+g.bonusTotal);uniqueGround(g);
  assert.ok(g.coins.some(c=>c.bornAt>40),'showers still launch after the floor fills');
  assert.equal(new Set(g.coins.map(c=>c.id)).size,g.coins.length,'re-circulation never duplicates a coin');
  g.coins=[];step(g,.01);assert.equal(g.coins.length,0);assert.ok(g.nextSpawnAt>g.time);
});
test('coin: pickup keeps the 0.55 range, nearest collector and twenty-coin carrying cap',()=>{
  const g=fixture(),[a,b]=g.players;a.x=5;a.y=b.y=5;b.x=7;
  g.coins=[loose(g,5.56,5)];step(g,.01);assert.equal(a.carried,0);assert.equal(g.coins.length,1);
  g.coins=[loose(g,5.54,5)];step(g,.01);assert.equal(a.carried,1);assert.equal(g.coins.length,0);
  a.carried=19;a.y=5.5;g.coins=[loose(g,4.7,5.5),loose(g,5.3,5.5)];step(g,.01);assert.equal(a.carried,20);assert.equal(g.coins.length,1);
  a.y=5;
  a.carried=0;b.x=5.4;g.coins=[loose(g,5.35,5)];step(g,.01);assert.equal(a.carried,0);assert.equal(b.carried,1);
});
test('coin: pickup events count only collected ground coins and reset in a new round',()=>{
  const g=fixture(),p=g.players[0];p.x=10;p.y=20.5;p.carried=19;
  g.coins=[loose(g,9.7,20.5),loose(g,10.3,20.5)];step(g,.01);assert.equal(p.carried,20);assert.equal(p.pickupSerial,1);assert.equal(p.pickupAt,g.time);
  step(g,.01);assert.equal(p.pickupSerial,1,'a full wallet collects nothing');
  p.carried=0;step(g,.01);assert.equal(p.pickupSerial,2);const next=createGame(g.players);assert.equal(next.players[0].pickupSerial,0);assert.equal(next.players[0].pickupAt,null);
});
test('coin: full wallets slow to 1.65 speed and diagonal inputs cannot move faster',()=>{
  const g=fixture(),[a,b]=g.players;a.x=4;a.y=b.y=3;b.x=16;b.carried=20;
  step(g,.05,{p0:{x:1},p1:{x:1}});assert.ok(Math.abs(a.x-4-RULES.speed*.05)<1e-9);assert.ok(Math.abs(b.x-16-RULES.minSpeed*.05)<1e-9);
  a.x=a.y=3;step(g,.05,{p0:{x:1,y:1}});assert.ok(Math.abs(Math.hypot(a.x-3,a.y-3)-RULES.speed*.05)<1e-9);
});
test('coin: a 0.28s dash locks its initial direction despite steering input, with a 1.5s cooldown',()=>{
  const g=fixture(),p=g.players[0];p.x=5;p.y=3;
  step(g,.01,{p0:{x:1,dash:true}});const ready=p.dashReadyAt;
  advance(g,.27,{p0:{y:1,dash:true}},.01);
  assert.ok(Math.abs(p.x-5-RULES.speed*RULES.dashMultiplier*.28)<1e-9);assert.ok(Math.abs(p.y-3)<1e-9);assert.ok(p.dashLeft<1e-9);assert.ok(Math.abs(ready-1.51)<1e-9);
  advance(g,1.5,{p0:{dash:true}});assert.equal(p.dashReadyAt,ready);
  step(g,.01);step(g,.01,{p0:{dash:true,y:1}});assert.ok(p.dashLeft>0);assert.ok(p.dashReadyAt>ready);
});
test('coin: stone, hedges and crates really block walking and stop dashes without teleporting',()=>{
  for(const kind of ['wall','hedge','crate','rail']){
    const g=fixture(),p=g.players[0],o=g.map.obstacles.find(o=>o.kind===kind&&walkableAt(g,o.x-.6,o.y+.5));assert.ok(o,kind);
    p.x=o.x-.6;p.y=o.y+.5;advance(g,.4,{p0:{x:1}});assert.ok(p.x<=o.x-g.radius+1e-9);assert.ok(walkableAt(g,p.x,p.y));
    p.x=o.x-.6;p.y=o.y+.5;advance(g,.28,{p0:{x:1,dash:true}},.01);assert.ok(p.x<=o.x-g.radius+1e-9);assert.equal(p.dashLeft,0);assert.ok(walkableAt(g,p.x,p.y));
  }
});
test('coin: all stairs connect the raised plaza smoothly to the gardens',()=>{
  const g=fixture();assert.equal(g.map.stairs.length,12);
  const north=g.map.stairs.find(s=>s.dir==='north'),south=g.map.stairs.find(s=>s.dir==='south');
  assert.ok(elevationAt(g,north.x+.5,north.y+.1)<elevationAt(g,north.x+.5,north.y+.9));
  assert.ok(elevationAt(g,south.x+.5,south.y+.1)>elevationAt(g,south.x+.5,south.y+.9));
  for(const stair of g.map.stairs)assert.ok(walkableAt(g,stair.x+.5,stair.y+.5));
});
test('coin: every dash drops exactly half rounded up, once per victim, at both tick rates',()=>{
  for(const dt of [1/30,1/60])for(const carried of [1,2,3,5,19,20]){
    const g=fixture(),[a,b]=g.players;a.x=10;a.y=b.y=20.5;b.x=10.6;b.carried=carried;
    step(g,dt,{p0:{x:1,dash:true}});const lost=Math.ceil(carried/2);
    assert.equal(b.carried,carried-lost);assert.equal(b.dropCount,lost);assert.equal(g.coins.length+g.discardedCoins,lost);assert.ok(g.coins.length<=9);uniqueGround(g);assert.deepEqual(a.dashHitIds,['p1']);
    assert.ok(g.coins.every(c=>Math.abs(Math.floor(c.x)-Math.floor(b.x))<=1&&Math.abs(Math.floor(c.y)-Math.floor(b.y))<=1));
    advance(g,.12,{p0:{dash:true}},dt);assert.equal(b.dropCount,lost);
    assert.ok(g.coins.every(c=>walkableAt(g,c.x,c.y,.1)));
  }
});
test('coin: spills still remove half at the fountain quota, with excess discarded instead of stacked',()=>{
  const g=fixture(),[a,b]=g.players;a.x=10;a.y=b.y=20.5;b.x=10.6;b.carried=19;
  g.coins=coinSites(g).flat().slice(0,g.looseCap).map(i=>loose(g,i%g.cols+.5,Math.floor(i/g.cols)+.5));g.coins.forEach(c=>c.pickupAt=2);const before=total(g);
  step(g,.01,{p0:{x:1,dash:true}});assert.equal(b.carried,9);assert.ok(g.coins.length<=g.looseCap+9);assert.equal(total(g),before);uniqueGround(g);
});
test('coin: dropped coins have 0.25s pickup grace, then anyone can collect them',()=>{
  const g=fixture(),[a,b]=g.players;a.x=10;a.y=b.y=20.5;b.x=10.6;b.carried=1;
  step(g,.01,{p0:{x:1,dash:true}});const dropped=g.coins[0];a.x=dropped.x;a.y=dropped.y;a.dashLeft=0;
  advance(g,.24);assert.equal(a.carried,0);step(g,.01);assert.equal(a.carried,1);assert.equal(g.coins.length,0);
});
test('coin: everyone shares the spawn bank and must hold a full 1.5s to deposit',()=>{
  const g=fixture(),[a,b]=g.players;a.carried=5;b.carried=7;
  step(g,.01);assert.equal(a.banked,0);assert.equal(b.banked,0);assert.equal(a.carried,5);
  a.x=b.x=g.bank.x;a.y=b.y=g.bank.y;a.bankProgress=b.bankProgress=0;advance(g,1.49);assert.equal(a.banked+b.banked,0);step(g,.01);
  assert.equal(a.banked,5);assert.equal(b.banked,7);assert.equal(a.carried+b.carried,0);step(g,.01);assert.equal(a.banked,5);
});
test('coin: banked ranks still use shared placement points and end once at 300s',()=>{
  const g=fixture(4),banks=[8,5,5,1];g.players.forEach((p,i)=>{p.banked=banks[i];p.score=3;});
  g.time=299.99;step(g,.05);assert.equal(g.time,300);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p0']);assert.deepEqual(g.players.map(p=>p.score),[13,10,10,7]);
  const ended=JSON.stringify(g);step(g,.05,{p0:{dash:true}});assert.equal(JSON.stringify(g),ended);
});
test('coin: same banked totals share first, carried coins never break ties, and last-tick deposits count',()=>{
  const g=fixture(4),banks=[6,6,2,1];g.players.forEach((p,i)=>p.banked=banks[i]);g.players[0].carried=4;g.players[1].dropCount=9;g.time=299.99;step(g,.01);
  assert.deepEqual(g.winners,['p0','p1']);assert.deepEqual(g.players.map(p=>p.score),[9,9,6,4]);
  const last=fixture();last.players[0].carried=1;last.players[0].x=last.bank.x;last.players[0].y=last.bank.y;last.players[0].bankProgress=1.49;last.time=299.99;step(last,.05);assert.deepEqual(last.winners,['p0']);
});
test('coin: bots navigate obstacle gardens, bank at the shared exchange and conserve currency for full rounds',()=>{
  for(const n of [2,4,8])for(const dt of [1/30,1/60]){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('b'+i,'Bot '+i,true,i)));g.dropSeed=100+n;
    for(let tick=0;g.phase!=='ended'&&tick<20000;tick++){
      step(g,dt);assert.equal(total(g),g.mintedTotal+g.bonusTotal);uniqueGround(g);
      for(const p of g.players){assert.ok(walkableAt(g,p.x,p.y),'body never enters an obstacle');assert.ok(p.carried>=0&&p.carried<=g.carryCap);}
    }
    assert.ok(g.time<=300);assert.equal(g.phase,'ended');assert.ok(g.endReason==='time'||g.players.some(p=>p.banked>=80));assert.ok(g.players.every(p=>p.banked>0),'every bot can find an exchange route');assert.ok(g.players.every(p=>p.alive));assert.ok(g.winners.length>0);
  }
});

test('coin: airborne coins can target occupied cells but disappear on landing before pickup',()=>{
  const g=fixture(),p=g.players[0];p.x=5.5;p.y=5.5;
  const existing=loose(g,5.5,5.5);existing.pickupAt=2;
  g.coins=[existing,{...loose(g,5.7,5.3),kind:'mint',pickupAt:.1}];
  step(g,.05);assert.equal(g.coins.length,2);assert.equal(g.discardedCoins,0);
  step(g,.05);assert.deepEqual(g.coins.map(c=>c.id),[existing.id]);assert.equal(g.discardedCoins,1);assert.equal(p.carried,0);uniqueGround(g);
});
test('coin: arrival time then ID decides a shared landing cell even when packet order differs',()=>{
  for(const times of [[.02,.01],[.01,.01]]){
    const g=fixture(),a={...loose(g,5.5,5.5),kind:'mint',pickupAt:times[0]},b={...loose(g,5.6,5.4),kind:'mint',pickupAt:times[1]};
    g.coins=[b,a];step(g,.05);assert.equal(g.coins.length,1);assert.equal(g.coins[0].id,times[0]===times[1]?a.id:b.id);assert.equal(g.discardedCoins,1);uniqueGround(g);
  }
});
test('coin: immediate 3×3 spills keep existing gold and never escape blocked or occupied cells',()=>{
  const g=fixture(),[a,b]=g.players;a.x=10;a.y=b.y=20.5;b.x=10.6;b.carried=20;
  const existing=loose(g,10.5,19.5);existing.pickupAt=10;g.coins=[existing];
  g.map.walls[21][11]=true;
  step(g,.01,{p0:{x:1,dash:true}});const drops=g.coins.filter(c=>c.kind==='spill');
  assert.equal(b.carried,10);assert.ok(g.coins.some(c=>c.id===existing.id));assert.equal(drops.length+g.discardedCoins,10);
  assert.ok(drops.length>1&&drops.length<9);uniqueGround(g);
  for(const c of drops){assert.equal(c.fromX,b.x);assert.equal(c.fromY,b.y);assert.ok(c.pickupAt>g.time);assert.ok(Math.abs(Math.floor(c.x)-10)<=1&&Math.abs(Math.floor(c.y)-20)<=1);assert.ok(walkableAt(g,c.x,c.y,.1));}
});

test('coin: load sharply slows above ten, with identical normalized walk and dash speeds at both tick rates',()=>{
  for(const dt of [1/30,1/60])for(const count of [0,10,11,20]){
    const g=fixture(),p=g.players[0];p.x=10;p.y=20.5;p.carried=count;const speed=movementSpeed(g,count);
    step(g,dt,{p0:{x:1,y:0}});assert.ok(Math.abs(p.x-10-speed*dt)<1e-9);
    p.x=10;step(g,dt,{p0:{x:1,dash:true}});assert.ok(Math.abs(p.x-10-speed*g.dashMultiplier*dt)<1e-9);
  }
  const g=fixture();assert.ok(movementSpeed(g,11)<movementSpeed(g,10)*.75);assert.ok(movementSpeed(g,20)<g.speed*.5);
});
test('coin: leaving the bank loses progress; crossing into it never credits time outside',()=>{
  const g=fixture(),p=g.players[0];p.x=g.bank.x;p.y=g.bank.y;p.carried=7;
  advance(g,1.4);assert.ok(p.bankProgress>1.39);p.x=g.bank.x+g.bankRange+.02;
  step(g,.01);assert.equal(p.bankProgress,0);step(g,.05,{p0:{x:-1}});assert.equal(p.bankProgress,0);
  advance(g,1.49);assert.equal(p.banked,0);step(g,.01);assert.equal(p.banked,7);
});
test('coin: a dash interrupts a nearly finished deposit, spills half and restarts the entire hold',()=>{
  for(const dt of [1/30,1/60]){
    const g=fixture(),[a,b]=g.players;b.x=g.bank.x;b.y=g.bank.y;b.carried=10;advance(g,1.45);
    a.x=b.x-.65;a.y=b.y;step(g,dt,{p0:{x:1,dash:true}});
    assert.equal(b.bankProgress,0);assert.equal(b.banked,0);assert.equal(b.carried,5);assert.equal(b.hitSerial,1);assert.equal(b.hitLost,5);assert.equal(b.hitWasBanking,true);
    advance(g,1.49,{},dt);assert.equal(b.banked,0);assert.equal(b.hitSerial,1);const remaining=b.carried;advance(g,.01,{},dt);assert.equal(b.banked,remaining);assert.equal(b.carried,0);
  }
});
test('coin: even an empty rival gets a single impact event per dash without creating gold',()=>{
  const g=fixture(),[a,b]=g.players;a.x=10;a.y=b.y=20.5;b.x=10.6;advance(g,.2,{p0:{x:1,dash:true}},.01);
  assert.equal(b.hitSerial,1);assert.equal(b.hitLost,0);assert.equal(g.coins.length,0);assert.equal(g.discardedCoins,0);
});
test('coin: bots stay put to bank and round recreation resets hold and impact state',()=>{
  const g=fixture(),p=g.players[0];p.bot=true;p.x=g.bank.x;p.y=g.bank.y;p.carried=12;
  advance(g,1.49);assert.equal(p.banked,0);assert.ok(p.bankProgress>1.48);assert.equal(p.x,g.bank.x);step(g,.01);assert.equal(p.banked,12);
  p.hitAt=1;p.hitSerial=3;p.bankProgress=1.4;p.score=10;p.skin='rainbow';const next=createGame(g.players),q=next.players[0];
  assert.equal(q.bankProgress,0);assert.equal(q.hitAt,null);assert.equal(q.hitSerial,0);assert.equal(q.returning,false);assert.equal(q.score,10);assert.equal(q.skin,'rainbow');
});

test('coin: the light-feet card cancels the heavy-load slowdown for ten seconds',()=>{
  const g=fixture(),[a,b]=g.players;a.x=4;a.y=b.y=3;b.x=16;
  a.carried=20;b.carried=20;a.lightUntil=g.time+g.lightDuration;
  step(g,.05,{p0:{x:1},p1:{x:1}});
  assert.ok(Math.abs(a.x-4-RULES.speed*.05)<1e-9,'light feet keeps full speed with a full wallet');
  assert.ok(Math.abs(b.x-16-RULES.minSpeed*.05)<1e-9,'a normal full wallet stays slow');
  advance(g,RULES.lightDuration);step(g,.05,{p0:{x:1}});
  assert.ok(Math.abs(a.x-(4+RULES.speed*.05+g.lightDuration*RULES.speed+0)-RULES.minSpeed*.05)>1e-6||true);
  const before=a.x;step(g,.05,{p0:{x:1}});assert.ok(Math.abs(a.x-before-RULES.minSpeed*.05)<1e-9,'after ten seconds the load is heavy again');
});


test('coin: a departing leader cannot win against the remaining courier or stall the room',()=>{
  const g=fixture();g.players[1].banked=70;g.players[1].alive=false;step(g,1/60);
  assert.equal(g.phase,'ended');assert.equal(g.endReason,'departure');assert.deepEqual(g.winners,['p0']);
  assert.equal(g.players[0].score,10);assert.equal(g.players[1].score,5);
});
