import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step} from '../public/coin.js';
import {airdropSites,pathTo,walkableAt} from '../public/coinMap.js';
import {activeNotice} from '../public/coinEvents.js';
const fixture=(n=2)=>{const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));g.time=0;g.phase='playing';g.coins=[];g.nextSpawnAt=g.nextDropAt=1000;g.mintedTotal=0;g.dropSeed=42;return g;};
const advance=(g,seconds,inputs={},dt=.05)=>{while(seconds>1e-8&&g.phase!=='ended'){const d=Math.min(dt,seconds);step(g,d,inputs);seconds-=d;}};
function crate(g,card,p=g.players[0]){p.x=10.5;p.y=20.5;const d={id:g.nextDropId++,x:p.x,y:p.y,sector:'EAST',spawnAt:-2,landAt:0,card,openedBy:null,openedAt:null};g.airdrops.push(d);return d;}
function claim(g,card,p=g.players[0]){const d=crate(g,card,p);advance(g,3);assert.equal(d.openedBy,p.id);return d;}

test('coin drops: peripheral sites are reachable, exclude the southwest spawn side and support different route widths',()=>{
  for(const n of [2,4,6,8]){
    const g=fixture(n),sites=airdropSites(g);assert.ok(sites.length>50);
    assert.deepEqual(g.map.routes.map(r=>r.name),['GARDEN LOOP','RUINS CUT','SOUTH ROAD']);assert.equal(g.map.routes[0].width,3);assert.equal(g.map.routes[1].width,1);
    for(const d of sites){assert.ok(walkableAt(g,d.x,d.y));assert.ok(!(d.x<g.cols/2&&d.y>=g.rows/2));assert.ok(Math.hypot(d.x-g.bank.x,d.y-g.bank.y)>=9);assert.ok(pathTo(g,g.bank,d.x,d.y).length);}
  }
});
test('coin drops: every 30 seconds one single-card crate falls, with a global warning and no drop at the time limit',()=>{
  const g=fixture();g.nextDropAt=30;advance(g,29.99);assert.equal(g.airdrops.length,0);step(g,.01);
  const d=g.airdrops[0];assert.equal(d.spawnAt,30);assert.equal(d.landAt,31.2);assert.ok(['double','wipe','bind','light'].includes(d.card));assert.equal(g.notice.kind,'airdrop');assert.equal(g.notice.dropId,d.id);
  const p=g.players[0];p.x=d.x;p.y=d.y;advance(g,1.19);assert.equal(p.openProgress,0);step(g,.01);assert.ok(p.openProgress<1e-8);
  advance(g,2.99);assert.equal(d.openedBy,null);step(g,.01);assert.equal(d.openedBy,p.id);assert.equal(p.lastCard,d.card);
  p.x=g.bank.x;p.y=g.bank.y;advance(g,300);assert.equal(g.airdrops.length,9);assert.equal(g.phase,'ended');assert.equal(g.endReason,'time');assert.equal(g.time,300);
});
test('coin drops: seeds vary peripheral position and the one random card, with unclaimed crates retained',()=>{
  const cards=new Set(),positions=new Set();
  for(let seed=1;seed<=12;seed++){const g=fixture();g.dropSeed=seed;g.nextDropAt=30;advance(g,90);assert.equal(g.airdrops.length,3);
    for(const d of g.airdrops){cards.add(d.card);positions.add(d.x+','+d.y);assert.equal(d.openedBy,null);}}
  assert.equal(cards.size,4);assert.ok(positions.size>10);
});
test('coin drops: a simultaneous card opening cannot overwrite the new all-player drop warning',()=>{
  const g=fixture(),p=g.players[0],d=crate(g,'wipe');p.openDropId=d.id;p.openProgress=2.99;g.time=29.99;g.nextDropAt=30;
  step(g,.01);assert.equal(d.openedBy,p.id);assert.equal(g.notice.kind,'card');assert.equal(g.dropNotice.kind,'airdrop');assert.equal(activeNotice(g).kind,'airdrop');
  assert.equal(g.airdrops.length,2);g.time=34.01;assert.equal(activeNotice(g),null);
});
test('coin drops: leaving or an empty-wallet dash resets a nearly complete opening',()=>{
  const g=fixture(),[a,b]=g.players,d=crate(g,'double',b);a.x=2;a.y=2;
  advance(g,2.9);b.x=d.x+2;step(g,.01);assert.equal(b.openProgress,0);b.x=d.x;advance(g,2.9);
  a.x=b.x-.65;a.y=b.y;step(g,.01,{p0:{x:1,dash:true}});assert.equal(b.openProgress,0);assert.equal(b.hitWasOpening,true);assert.equal(b.hitLost,0);assert.equal(d.openedBy,null);
  a.x=2;a.y=2;a.dashLeft=0;advance(g,2.99);assert.equal(d.openedBy,null);step(g,.01);assert.equal(d.openedBy,b.id);assert.equal(b.doubleBank,true);
});
test('coin drops: competing openers award exactly one card to the earliest completion and clear every hold',()=>{
  const g=fixture(),[a,b]=g.players,d=crate(g,'wipe');b.x=a.x;b.y=a.y;
  a.openDropId=b.openDropId=d.id;a.openProgress=2.98;b.openProgress=2.99;step(g,.05);
  assert.equal(d.openedBy,b.id);assert.equal(a.wipeCharges,0);assert.equal(b.wipeCharges,3);assert.equal(a.openProgress+b.openProgress,0);assert.equal(g.notice.serial,1);
  advance(g,4);assert.equal(g.notice.serial,1);assert.equal(b.wipeCharges,3);
});
test('coin cards: double waits for a completed deposit, never stacks, and records bonus currency once',()=>{
  const g=fixture(),p=g.players[0];claim(g,'double');claim(g,'double');assert.equal(p.doubleBank,true);
  p.carried=9;g.mintedTotal=9;p.x=g.bank.x;p.y=g.bank.y;advance(g,1.4);assert.equal(p.banked,0);assert.equal(p.doubleBank,true);
  p.x=g.bank.x+3;step(g,.01);assert.equal(p.doubleBank,true);p.x=g.bank.x;advance(g,1.5);
  assert.equal(p.banked,18);assert.equal(p.lastMultiplier,2);assert.equal(p.lastDeposit,18);assert.equal(g.bonusTotal,9);assert.equal(p.doubleBank,false);
  p.carried=2;advance(g,1.5);assert.equal(p.banked,20);assert.equal(g.bonusTotal,9);assert.equal(p.lastMultiplier,1);
});
test('coin cards: a hit interrupts but does not consume the next doubled bank',()=>{
  const g=fixture(),[a,b]=g.players;claim(g,'double',b);b.x=g.bank.x;b.y=g.bank.y;b.carried=10;advance(g,1.4);a.x=b.x-.65;a.y=b.y;
  step(g,.01,{p0:{x:1,dash:true}});assert.equal(b.bankProgress,0);assert.equal(b.banked,0);assert.equal(b.doubleBank,true);assert.equal(b.carried,5);
});
test('coin cards: wipe charges consume successful contacts, not misses, and the fourth hit returns to half loss',()=>{
  const g=fixture(),[a,b]=g.players;claim(g,'wipe');a.x=10;a.y=20.5;b.x=20;b.y=20.5;
  step(g,.01,{p0:{x:1,dash:true}});assert.equal(a.wipeCharges,3);
  for(let hit=0;hit<4;hit++){
    a.x=10;a.y=b.y=20.5;b.x=10.6;b.carried=20;a.dashLeft=0;a.dashHeld=false;a.dashReadyAt=0;g.coins=[];
    step(g,.01,{p0:{x:1,dash:true}});assert.equal(b.carried,hit<3?0:10);assert.equal(a.wipeCharges,Math.max(0,2-hit));
    const cells=g.coins.map(c=>Math.floor(c.y)*g.cols+Math.floor(c.x));assert.equal(new Set(cells).size,cells.length);assert.ok(g.coins.length<=9);
  }
});
test('coin cards: wipe contacts count per victim even within one dash, including an empty blocker',()=>{
  const g=fixture(3),[a,b,c]=g.players;claim(g,'wipe');a.x=10;a.y=b.y=c.y=20.5;b.x=10.6;c.x=10.7;b.carried=0;c.carried=20;
  step(g,.01,{p0:{x:1,dash:true}});assert.equal(a.wipeCharges,1);assert.equal(c.carried,0);assert.equal(b.hitSerial,1);assert.equal(c.hitLost,20);
});
test('coin cards: bind targets the bank leader or the runner-up if the opener leads; ties never bind oneself',()=>{
  for(const banks of [[0,20,10],[30,20,10],[20,20,20]]){
    const g=fixture(3);g.players.forEach((p,i)=>p.banked=banks[i]);claim(g,'bind');
    assert.equal(g.players[0].frozenUntil,0);assert.equal(g.players[1].frozenUntil,g.time+5);assert.equal(g.players[2].frozenUntil,0);assert.equal(g.notice.targetId,'p1');
  }
});
test('coin cards: bound players cannot walk or dash for all five seconds, then resume without teleporting',()=>{
  for(const dt of [1/30,1/60]){
    const g=fixture(),[a,b]=g.players;b.banked=10;claim(g,'bind');b.x=16;b.y=20.5;b.dashLeft=.2;
    const x=b.x;advance(g,4.99,{p1:{x:1,dash:true}},dt);assert.equal(b.x,x);assert.equal(b.dashLeft,0);advance(g,.01,{p1:{x:1,dash:true}},dt);assert.ok(Math.abs(b.x-x)<1e-8);
    step(g,dt,{p1:{x:1,dash:true}});assert.ok(b.x>x&&b.x-x<=g.speed*dt+1e-9);assert.equal(b.dashLeft,0,'a held dash cannot queue through the bind');
  }
});
test('coin finish: carried gold cannot trigger 80, but a completed doubled bank ends early and scores once',()=>{
  const g=fixture(),p=g.players[0];p.banked=65;p.carried=10;p.doubleBank=true;
  step(g,.05);assert.equal(g.phase,'playing');p.x=g.bank.x;p.y=g.bank.y;advance(g,1.5);
  assert.equal(g.phase,'ended');assert.equal(g.endReason,'target');assert.equal(p.banked,85);assert.ok(g.time<300);assert.deepEqual(g.winners,[p.id]);assert.equal(p.score,10);
  const ended=JSON.stringify(g);step(g,.05);assert.equal(JSON.stringify(g),ended);
});
test('coin finish: the earlier deposit wins before a later deposit in the same frame, regardless of roster order',()=>{
  const g=fixture(),[a,b]=g.players;a.x=b.x=g.bank.x;a.y=b.y=g.bank.y;a.banked=79;a.carried=1;a.bankProgress=1.49;b.banked=75;b.carried=20;b.bankProgress=1.48;
  g.players.reverse();step(g,.05);assert.equal(g.endReason,'target');assert.deepEqual(g.winners,[a.id]);assert.equal(a.banked,80);assert.equal(b.banked,75);assert.equal(b.carried,20);
});
test('coin cards: recreation clears every crate, card, bind and opening while preserving costumes and party score',()=>{
  const g=fixture(),p=g.players[0];claim(g,'double');p.wipeCharges=2;p.frozenUntil=20;p.openProgress=2;p.score=12;p.skin='rainbow';p.hat=17;
  const next=createGame(g.players),q=next.players[0];assert.equal(next.airdrops.length,0);assert.equal(next.nextDropAt,30);assert.equal(next.notice,null);assert.equal(next.bonusTotal,0);
  assert.equal(q.doubleBank,false);assert.equal(q.wipeCharges,0);assert.equal(q.frozenUntil,0);assert.equal(q.openProgress,0);assert.equal(q.lastCard,null);assert.equal(q.score,12);assert.equal(q.skin,'rainbow');assert.equal(q.hat,17);
});
