import test from 'node:test';
import assert from 'node:assert/strict';
import {CoinFeedback} from '../public/coinFeedback.js';
import {createGame,createPlayer,step} from '../public/coin.js';
const fixture=()=>{const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);g.phase='playing';g.time=0;return g;};
test('coin feedback: local impact sounds once per authoritative hit, even if intermediate snapshots are missed',()=>{
  const g=fixture(),feedback=new CoinFeedback(),calls=[],play=(...v)=>calls.push(v),p=g.players[0];
  feedback.update(g,'a',play);g.time=1;Object.assign(p,{hitAt:1,hitSerial:1,hitLost:5});
  feedback.update(g,'a',play);feedback.update(JSON.parse(JSON.stringify(g)),'a',play);assert.deepEqual(calls,[[true,5]]);
  g.time=2;Object.assign(p,{hitAt:2,hitSerial:3,hitLost:1});feedback.update(g,'a',play);assert.deepEqual(calls,[[true,5],[true,1]]);
  g.phase='countdown';g.time=-3;p.hitSerial=0;p.hitAt=null;feedback.update(g,'a',play);
  g.phase='playing';g.time=.01;Object.assign(p,{hitAt:.01,hitSerial:1,hitLost:2});feedback.update(g,'a',play);assert.deepEqual(calls.at(-1),[true,2],'a hit on the first playing frame is audible');
});
test('coin feedback: local pickups sound once even when a same-tick bank leaves the wallet lower',()=>{
  const g=fixture(),p=g.players[0],feedback=new CoinFeedback(),calls=[],noop=()=>{};
  g.coins=[];g.nextSpawnAt=1000;p.x=g.bank.x;p.y=g.bank.y;p.carried=2;p.bankProgress=1.49;
  feedback.update(g,'a',noop,noop,n=>calls.push(n));
  g.coins=[{id:g.nextCoinId++,x:p.x,y:p.y,bornAt:0,pickupAt:0,kind:'ground'}];step(g,.01);
  assert.equal(p.carried,0);assert.equal(p.banked,3);assert.equal(p.pickupSerial,1);
  feedback.update(g,'a',noop,noop,n=>calls.push(n));feedback.update(JSON.parse(JSON.stringify(g)),'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[1]);
});
test('coin feedback: remote pickups, losses and deposits never fake a local collection sound',()=>{
  const g=fixture(),[a,b]=g.players,feedback=new CoinFeedback(),calls=[],noop=()=>{};
  feedback.update(g,'a',noop,noop,n=>calls.push(n));g.time=1;b.pickupSerial=2;b.pickupAt=1;a.carried=10;
  feedback.update(g,'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[]);
  g.time=2;a.pickupSerial=2;a.pickupAt=2;a.carried=3;feedback.update(g,'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[2]);
  g.time=3;a.pickupSerial=3;a.pickupAt=2;feedback.update(g,'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[2],'stale pickup packets stay silent');
  const late=new CoinFeedback();late.update(g,'a',noop,noop,()=>assert.fail('late join replays no historical pickups'));
});
test('coin feedback: a final-tick pickup is audible once, while countdown and player changes reset its baseline',()=>{
  const g=fixture(),p=g.players[0],feedback=new CoinFeedback(),calls=[],noop=()=>{};
  feedback.update(g,'a',noop,noop,n=>calls.push(n));g.time=2;p.pickupSerial=1;p.pickupAt=2;g.phase='ended';
  feedback.update(g,'a',noop,noop,n=>calls.push(n));feedback.update(g,'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[1]);
  g.phase='countdown';g.time=-3;p.pickupSerial=0;p.pickupAt=null;feedback.update(g,'a',noop,noop,n=>calls.push(n));
  g.phase='playing';g.time=.01;p.pickupSerial=1;p.pickupAt=.01;feedback.update(g,'a',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[1,1]);
  g.players[1].pickupSerial=9;g.players[1].pickupAt=.01;feedback.update(g,'b',noop,noop,n=>calls.push(n));assert.deepEqual(calls,[1,1]);
});

test('coin feedback: drop and card warnings reach everyone exactly once, without replaying old announcements',()=>{
  const g=fixture(),a=new CoinFeedback(),b=new CoinFeedback(),heard=[[],[]],noop=()=>{};
  a.update(g,'a',noop,n=>heard[0].push(n.kind));b.update(g,'b',noop,n=>heard[1].push(n.kind));
  g.time=30;g.notice={serial:1,at:30,kind:'airdrop'};
  for(let i=0;i<3;i++){a.update(g,'a',noop,n=>heard[0].push(n.kind));b.update(g,'b',noop,n=>heard[1].push(n.kind));}
  assert.deepEqual(heard,[['airdrop'],['airdrop']]);g.time=34;g.notice={serial:2,at:34,kind:'card'};a.update(g,'a',noop,n=>heard[0].push(n.kind));assert.deepEqual(heard[0],['airdrop','card']);
  const late=new CoinFeedback();late.update(g,'b',noop,()=>assert.fail('late snapshots must not sound historical warnings'));
  g.time=60;g.dropNotice={serial:3,at:60,kind:'airdrop'};g.notice={serial:4,at:60,kind:'card'};
  a.update(g,'a',noop,n=>heard[0].push(n.kind));assert.deepEqual(heard[0].slice(-2),['airdrop','card'],'same-frame card effects cannot silence the drop warning');
});
test('coin feedback: nearby hits are quieter; remote, historical and new-round hits stay silent',()=>{
  const g=fixture(),feedback=new CoinFeedback(),calls=[],play=(...v)=>calls.push(v),p=g.players[1],self=g.players[0];
  feedback.update(g,'a',play);g.time=1;Object.assign(p,{hitAt:1,hitSerial:1,hitLost:0,hitX:self.x+1,hitY:self.y});feedback.update(g,'a',play);assert.deepEqual(calls,[[false,0]]);
  g.time=2;Object.assign(p,{hitAt:2,hitSerial:2,hitX:self.x+12});feedback.update(g,'a',play);
  g.time=4;Object.assign(p,{hitAt:3,hitSerial:3,hitX:self.x});feedback.update(g,'a',play);assert.equal(calls.length,1);
  g.phase='ended';feedback.update(g,'a',play);g.phase='countdown';g.time=-3;feedback.update(g,'a',play);
  g.phase='playing';g.time=0;feedback.update(g,'a',play);assert.equal(calls.length,1);
});
