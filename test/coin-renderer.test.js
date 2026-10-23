import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer} from '../public/coin.js';
import {Renderer} from '../public/coinRenderer.js';
import {cameraFor} from '../public/renderer.js';
function fixture(n=4){
  const noop=()=>{},labels=[],rects=[],stack=[],translations=[];
  const c={globalAlpha:1,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();},translate:(x,y)=>translations.push([x,y]),scale:noop,clearRect:noop,
    fillRect:(x,y,w,h)=>rects.push({x,y,w,h,color:c.fillStyle}),fillText:(value,x,y)=>labels.push({value,x,y}),
    measureText:value=>({width:value.length*6}),createLinearGradient:()=>({addColorStop:noop})};
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'Player '+i,false,i)));
  return {g,c,labels,rects,translations,renderer:new Renderer({getContext:()=>c})};
}
test('coin renderer: 2x follow camera and preview work at every party size without mutating state',()=>{
  for(let n=2;n<=8;n++){
    const {g,c,labels,rects,renderer}=fixture(n),before=JSON.stringify(g);
    renderer.draw(g,'p0',1);
    assert.deepEqual({x:renderer.camX,y:renderer.camY},cameraFor(g,'p0',76,960,640,64));
    assert.ok(labels.some(l=>l.value==='STAY 1.5s TO BANK'));assert.ok(labels.some(l=>l.value==='CARRY 0/20   ·   BANKED 0'));
    for(const route of g.map.routes)assert.ok(labels.some(l=>l.value===route.name));
    renderer.draw(g,'p0',2,true);assert.equal(renderer.camX,null);assert.equal(renderer.camY,null);
    assert.equal(JSON.stringify(g),before);assert.equal(c.globalAlpha,1);assert.ok(rects.every(r=>Number.isFinite(r.x+r.y+r.w+r.h)&&r.w>0&&r.h>0));
  }
});

test('coin renderer: every player sees the peripheral warning, chute, map marker and a three-second opening bar',()=>{
  const {g,renderer,labels,rects}=fixture();g.phase='playing';g.time=30.5;
  const d={id:1,x:g.players[0].x+2,y:g.players[0].y-1,spawnAt:30,landAt:31.2,openedBy:null,openedAt:null,card:'double'};
  g.airdrops=[d];g.notice={serial:1,at:30,kind:'airdrop',text:'WARNING · EAST AIRDROP'};
  for(const me of ['p0','p1']){labels.length=0;renderer.draw(g,me,2);assert.ok(labels.some(l=>l.value===g.notice.text));assert.ok(labels.some(l=>l.value==='INCOMING'));}
  g.time=32;g.players[0].x=d.x;g.players[0].y=d.y;g.players[0].openProgress=1.5;labels.length=0;rects.length=0;
  const before=JSON.stringify(g);renderer.draw(g,'p0',2.1);assert.ok(labels.some(l=>l.value==='OPENING 1.5 / 3.0s'));assert.ok(rects.some(r=>r.color==='#c48a6b'&&r.w===139));assert.equal(JSON.stringify(g),before);
  g.time=34.1;labels.length=0;renderer.draw(g,'p0',2.2);assert.ok(!labels.some(l=>l.value===g.notice.text),'warning expires without hiding the crate');assert.ok(labels.some(l=>l.value==='HOLD 3s'));
});
test('coin renderer: automatic card effects expose next-bank, remaining hits and exact bind countdown',()=>{
  const {g,renderer,labels,rects}=fixture();g.phase='playing';g.time=40;
  Object.assign(g.players[0],{doubleBank:true,wipeCharges:2,frozenUntil:44.2});
  const before=JSON.stringify(g);renderer.draw(g,'p0',2);
  assert.ok(labels.some(l=>l.value.includes('NEXT BANK x2')&&l.value.includes('WIPE HITS 2')&&l.value.includes('BOUND 4.2s')));assert.ok(rects.some(r=>r.color==='#d1edf1'));assert.equal(JSON.stringify(g),before);
});
test('coin renderer: follow motion eases smoothly and carrier, bank and cooldown labels use game data',()=>{
  const {g,labels,renderer}=fixture();g.phase='playing';g.time=5;
  renderer.draw(g,'p0',1);const start={x:renderer.camX,y:renderer.camY},p=g.players[0];
  p.x=25;p.y=20;p.carried=4;p.banked=7;p.dashReadyAt=6.5;p.skin='rainbow';
  g.coins.push({id:1,x:9,y:6,bornAt:4.9,pickupAt:4.9});
  const before=JSON.stringify(g);labels.length=0;renderer.draw(g,'p0',1.1);
  const target=cameraFor(g,'p0',76,960,640,64);
  assert.ok(renderer.camX>start.x&&renderer.camX<target.x);assert.ok(renderer.camY>start.y&&renderer.camY<target.y);
  assert.ok(labels.some(l=>l.value==='× 4'));assert.ok(labels.some(l=>l.value==='CARRY 4/20   ·   BANKED 7'));
  assert.ok(labels.some(l=>l.value.includes('SHIFT 1.5s')));assert.equal(JSON.stringify(g),before);
});

test('coin renderer: shower flights travel from the fountain and land without changing authoritative loot',()=>{
  const {g,rects,renderer}=fixture();g.phase='playing';g.players[0].x=g.vault.x;g.players[0].y=g.vault.y+3;
  g.coins=[{id:1000,x:g.vault.x+3,y:g.vault.y+2,bornAt:0,pickupAt:2,kind:'mint'}];
  const frames=[];
  for(const time of [.5,1.5,2.1]){
    g.time=time;const before=JSON.stringify(g);rects.length=0;renderer.draw(g,'p0',2);
    assert.equal(JSON.stringify(g),before);assert.ok(rects.every(r=>Number.isFinite(r.x+r.y+r.w+r.h)));
    frames.push(rects.filter(r=>r.color==='#ffe18377').map(({x,y})=>[x,y]));
  }
  assert.notDeepEqual(frames[0],frames[1]);assert.notDeepEqual(frames[1],frames[2]);
});

test('coin renderer: bursting spills keep final ground shadows while their sprites arc out of the body',()=>{
  const {g,renderer,rects}=fixture();g.phase='playing';g.players[0].x=g.bank.x;g.players[0].y=g.bank.y;
  g.coins=[{id:1000,x:g.bank.x+1,y:g.bank.y,bornAt:0,pickupAt:.25,kind:'spill',fromX:g.bank.x,fromY:g.bank.y}];
  const shadows=[];
  for(const time of [0,.1,.3]){g.time=time;rects.length=0;renderer.draw(g,'p0',2);shadows.push(rects.filter(r=>r.color==='#625a3933'));}
  assert.equal(shadows[0].length,1);assert.deepEqual(shadows[0],shadows[1]);assert.deepEqual(shadows[1],shadows[2]);
});

test('coin renderer: only the hit victim gets a short camera shake, with angry emote and interrupted-bank feedback',()=>{
  const {g,c,labels,rects,translations,renderer}=fixture();g.phase='playing';g.time=1;
  const [a,b]=g.players;Object.assign(a,{hitAt:.9,hitSerial:1,hitX:a.x,hitY:a.y,hitLost:5,hitWasBanking:true});
  const before=JSON.stringify(g);renderer.draw(g,'p0',1);
  assert.ok(Math.abs(translations[0][0])<=7&&Math.abs(translations[0][1])<=7);assert.notDeepEqual(translations[0],[0,0]);
  assert.ok(labels.some(l=>l.value==='BANK INTERRUPTED'));assert.ok(rects.some(r=>r.color==='#c8584b'));
  translations.length=0;renderer.draw(g,'p1',1.01);assert.ok(translations.every(([x,y])=>Math.abs(x)>7||Math.abs(y)>7),'peers do not shake');
  g.time=1.3;translations.length=0;renderer.draw(g,'p0',1.02);assert.ok(translations.every(([x,y])=>Math.abs(x)>7||Math.abs(y)>7),'shake expires');
  g.time=1;assert.equal(JSON.stringify(g),before);assert.equal(c.globalAlpha,1);
});
test('coin renderer: deposit progress and heavy warning show authoritative values',()=>{
  const {g,labels,rects,renderer}=fixture();g.phase='playing';g.time=5;
  Object.assign(g.players[0],{carried:20,bankProgress:.75});renderer.draw(g,'p0',1);
  assert.ok(labels.some(l=>l.value==='BANKING 0.8 / 1.5s'));assert.ok(labels.some(l=>l.value.includes('HEAVY LOAD')));
  assert.ok(rects.some(r=>r.color==='#6d9d7c'&&r.w===139));
});
