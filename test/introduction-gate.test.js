import test from 'node:test';
import assert from 'node:assert/strict';
import {beginIntroduction,introductionSnapshot,readyForIntroduction,removeIntroductionPlayer} from '../introductionGate.js';
const room=()=>({roundId:1,intros:true,players:[{id:'a'},{id:'b'},{id:'c'}],inputs:{old:{}},roundInputs:{old:{}},ready:new Set(['scoreboard-ready'])});
test('introduction requires five seconds and an explicit vote from every participant',()=>{
 const r=room();beginIntroduction(r,1000);assert.equal(introductionSnapshot(r,2000).watchLeft,4000);
 assert.equal(readyForIntroduction(r,'a',1,5999).status,409);assert.equal(r.introduction.ready.size,0);
 for(const id of ['a','b'])assert.equal(readyForIntroduction(r,id,1,6000).status,200);
 assert.equal(introductionSnapshot(r,60000).active,true,'no timeout auto-start');assert.equal(r.holdUntil,6000);
 assert.equal(readyForIntroduction(r,'c',1,60000).status,200);assert.equal(r.introduction.active,false);assert.equal(r.holdUntil,0);
 assert.deepEqual(r.inputs,{});assert.deepEqual(r.roundInputs,{});assert.deepEqual([...r.ready],['scoreboard-ready']);
});
test('readiness is idempotent, scoped to the round, and resets for the next game',()=>{
 const r=room();beginIntroduction(r,0);assert.equal(readyForIntroduction(r,'a',0,6000).status,409);
 readyForIntroduction(r,'a',1,6000);readyForIntroduction(r,'a',1,6001);assert.equal(r.introduction.ready.size,1);
 assert.deepEqual(introductionSnapshot(r,7000).ready,['a'],'snapshot retains readiness for reconnect');
 r.roundId++;beginIntroduction(r,10000);assert.equal(r.introduction.ready.size,0);assert.equal(readyForIntroduction(r,'a',1,20000).status,409);assert.equal(readyForIntroduction(r,'a',2,10001).status,409);
});
test('departed players stop counting and cannot leave stale READY votes',()=>{
 const r=room();beginIntroduction(r,0);readyForIntroduction(r,'a',1,5000);readyForIntroduction(r,'b',1,5000);
 r.players=r.players.filter(p=>p.id!=='c');removeIntroductionPlayer(r,'c');assert.equal(r.introduction.active,false);
 const q=room();beginIntroduction(q,0);readyForIntroduction(q,'a',1,5000);q.players=q.players.filter(p=>p.id!=='a');removeIntroductionPlayer(q,'a');assert.equal(q.introduction.ready.size,0);assert.equal(q.introduction.active,true);
 assert.equal(readyForIntroduction(q,'a',1,6000).status,403);
});
test('skipping introductions adds no hold or readiness gate',()=>{
 const r=room();r.intros=false;beginIntroduction(r,1000);assert.equal(r.holdUntil,0);assert.deepEqual(introductionSnapshot(r),{active:false,watchLeft:0,ready:[]});
});
