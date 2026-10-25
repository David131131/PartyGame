import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,jumpHeight,speedForWave,RULES} from '../public/laser.js';
const fixture=(n=2)=>{
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i)));
  g.phase='playing';g.time=0;g.nextLaserAt=Infinity;return g;
};
const run=(g,seconds,inputs={},dt=1/60)=>{
  for(let left=seconds;left>1e-9&&g.phase!=='ended';left-=dt)step(g,Math.min(dt,left),inputs);
};
const airborne=(p,age)=>{p.jumpAt=-age;p.jump=RULES.jumpDuration-age;};
const beam=(g,x,speed=RULES.maxSpeed)=>{g.lasers=[{id:1,x,speed,cleared:false}];};

test('laser: 2–8 players share one start column with distinct vertical positions, preserving cosmetics and score',()=>{
  for(let n=2;n<=8;n++){
    const players=Array.from({length:n},(_,i)=>({...createPlayer('p'+i,'P'+i,false,i,17),skin:'rainbow',score:7,alive:false,jump:1}));
    const before=JSON.stringify(players),g=createGame(players);
    assert.equal(JSON.stringify(players),before);
    assert.equal(new Set(g.players.map(p=>p.x)).size,1);
    assert.equal(new Set(g.players.map(p=>p.y)).size,n);
    assert.ok(g.players.every(p=>p.alive&&p.jump===0&&p.jumpAt===null&&p.hat===17&&p.skin==='rainbow'&&p.score===7));
    assert.ok(g.players.every(p=>p.x>0&&p.x<g.cols&&p.y>0&&p.y<g.rows));
    assert.equal(g.phase,'countdown');assert.equal(g.lasers.length,0);
  }
});
test('laser: countdown ignores jumps and emits the first right-to-left beam only after GO',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);
  run(g,2.9,{a:{jump:true}});
  assert.equal(g.phase,'countdown');assert.equal(g.wave,0);assert.equal(g.players[0].jumpAt,null);
  run(g,.2);
  assert.equal(g.phase,'playing');assert.equal(g.wave,1);
  assert.equal(g.lasers[0].x,g.cols+.5);assert.ok(g.lasers[0].moveAt>g.time,'emitter warns before moving');
  run(g,.4);
  assert.ok(g.lasers[0].x<g.cols+.5&&g.lasers[0].x>g.spawnX);
});
test('laser: jump has a real clearance window, lasts 0.8s, and permits movement in the air',()=>{
  const g=fixture(),p=g.players[0],start={x:p.x,y:p.y};
  step(g,.05,{p0:{jump:true,x:1,y:-1}});
  assert.equal(p.jumpAt,0);assert.ok(p.jump>0);
  assert.ok(p.x>start.x&&p.y<start.y);
  assert.ok(Math.abs(Math.hypot(p.x-start.x,p.y-start.y)-RULES.moveSpeed*.05)<1e-9);
  assert.equal(jumpHeight(p,0),0);assert.equal(jumpHeight(p,.8),0);
  assert.equal(jumpHeight(p,.4),RULES.jumpPeak);
  run(g,.85,{p0:{jump:true}});
  assert.equal(p.jump,0);assert.equal(p.jumpAt,0,'holding cannot auto jump');
  step(g,.01);step(g,.01,{p0:{jump:true}});
  assert.ok(p.jumpAt>.8,'a released and fresh press jumps immediately');
});
test('laser: a fast beam cannot tunnel through a grounded slime between frame endpoints',()=>{
  for(const dt of [1/30,1/60,.05]){
    const g=fixture(),[p,q]=g.players;airborne(q,.4);
    beam(g,p.x+.3);run(g,.08,{},dt);
    assert.equal(p.alive,false);assert.equal(q.alive,true);
    assert.equal(g.phase,'ended');assert.deepEqual(g.winners,[q.id]);
    assert.equal(q.score,10);assert.equal(p.score,5);
  }
});
test('laser: a correctly timed jump clears the whole laser and counts the wave',()=>{
  for(const dt of [1/30,1/60,.05]){
    const g=fixture();for(const p of g.players)airborne(p,.3);
    beam(g,g.spawnX+.3);run(g,.1,{},dt);
    assert.ok(g.players.every(p=>p.alive));assert.equal(g.phase,'playing');
    assert.equal(g.cleared,1);assert.ok(g.players.every(p=>p.cleared===1));
  }
});
test('laser: pressing exactly at contact is too late; landing while the beam overlaps also hits',()=>{
  const g=fixture(3),[late,landing,safe]=g.players;
  airborne(landing,.74);airborne(safe,.4);beam(g,g.spawnX+.02);
  step(g,.05,{p0:{jump:true}});
  assert.equal(late.alive,false);assert.equal(late.eliminatedAt,0);
  assert.equal(landing.alive,false);assert.ok(landing.eliminatedAt>0&&landing.eliminatedAt<.05);
  assert.equal(safe.alive,true);assert.deepEqual(g.winners,[safe.id]);
});
test('laser: exact simultaneous final hits are a draw, with no artificial roster-order winner',()=>{
  const g=fixture();beam(g,g.spawnX+.3);run(g,.1);
  assert.equal(g.phase,'ended');assert.deepEqual(g.winners,[]);
  assert.ok(g.players.every(p=>!p.alive&&p.score===5));
  assert.equal(g.players[0].eliminatedAt,g.players[1].eliminatedAt);
});
test('laser: final survivor is decided at the first elimination, before a later contact in the same tick',()=>{
  for(const dt of [1/30,1/60,.05]){
    const g=fixture(),[out,winner]=g.players;airborne(winner,.73);
    beam(g,g.spawnX+.3);run(g,.05,{},dt);
    assert.equal(out.alive,false);assert.equal(winner.alive,true);
    assert.deepEqual(g.winners,[winner.id]);
    const settled=JSON.stringify(g);run(g,2);step(g,.05,{p0:{jump:true},p1:{jump:true}});
    assert.equal(JSON.stringify(g),settled,'no subsequent hit or duplicate points after the round ends');
  }
});
test('laser: wave speed rises to a finite cap, with enough time for identical jumps on every wave',()=>{
  assert.equal(speedForWave(1),RULES.startSpeed);
  assert.ok(speedForWave(2)>speedForWave(1));
  assert.equal(speedForWave(100),RULES.maxSpeed);
  const g=fixture();g.nextLaserAt=0;
  // Perfect midpoint timing is available to both human controls and bots.
  const crossings=[];let lastWave=0;
  for(let i=0;i<90*120&&g.phase!=='ended';i++){
    const inputs={};
    for(const p of g.players){
      const b=g.lasers.find(b=>b.x>=p.x);
      inputs[p.id]={jump:!!b&&(b.x-p.x)/b.speed+Math.max(0,(b.moveAt??0)-g.time)<=.4&&p.jump<=0};
    }
    step(g,1/120,inputs);
    if(g.wave!==lastWave){
      const b=g.lasers.at(-1);crossings.push(g.time+(b.x-g.spawnX)/b.speed);lastWave=g.wave;
    }
  }
  assert.ok(g.wave>=15);assert.equal(g.time,RULES.duration);
  assert.equal(g.endReason,'time');assert.ok(g.players.every(p=>p.alive));
  assert.equal(g.winners.length,2);
  for(let i=1;i<crossings.length;i++)assert.ok(crossings[i]-crossings[i-1]>=RULES.minGap-1e-6);
});
test('laser: practice bots jump through early waves and can be eliminated as speed increases',()=>{
  const g=createGame(Array.from({length:4},(_,i)=>createPlayer('p'+i,'Bot'+i,true,i)));
  run(g,9);
  assert.ok(g.players.every(p=>p.alive&&p.cleared>=1));
  run(g,100);
  assert.equal(g.phase,'ended');assert.ok(g.players.some(p=>!p.alive));
  assert.ok(g.players.filter(p=>p.alive).length<=1);
});
test('laser: round restart clears beams, wave speed, jump state and elimination markers',()=>{
  const g=fixture();beam(g,g.spawnX+.3);run(g,.1);
  const next=createGame(g.players);
  assert.equal(next.wave,0);assert.equal(next.speed,RULES.startSpeed);assert.equal(next.cleared,0);
  assert.deepEqual(next.lasers,[]);assert.ok(next.players.every(p=>p.alive&&p.eliminatedAt===null&&p.jumpAt===null&&p.botWave===0&&p.cleared===0));
});
test('laser: a departing finalist leaves the remaining player the winner before another beam hits',()=>{
  const g=fixture();g.players[1].alive=false;g.players[1].eliminatedAt=g.time;
  step(g,1/60);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p0']);assert.equal(g.players[0].score,10);
});

test('laser: cardinal, diagonal and full-stick inputs have the same movement speed',()=>{
  for(const input of [{x:1,y:0},{x:0,y:-1},{x:1,y:1},{x:Math.SQRT1_2,y:Math.SQRT1_2}]){
    const g=fixture(),p=g.players[0],x=p.x,y=p.y;
    run(g,.1,{p0:input});
    assert.ok(Math.abs(Math.hypot(p.x-x,p.y-y)-RULES.moveSpeed*.1)<1e-9);
  }
  const g=fixture(),p=g.players[0];step(g,.05,{p0:{x:NaN,y:Infinity}});
  assert.equal(p.x,g.spawnX);assert.equal(p.dx,0);assert.equal(p.dy,0);
});
test('laser: map edges contain grounded and jumping players; dead players cannot move',()=>{
  for(const jump of [true,false]){
    const g=fixture(),p=g.players[0];
    p.x=g.cols-.55;p.y=.55;
    run(g,.1,{p0:{x:1,y:-1,jump}});
    assert.equal(p.x,g.cols-g.edgeMargin);assert.equal(p.y,g.edgeMargin);
    p.alive=false;const x=p.x,y=p.y;
    run(g,.1,{p0:{x:-1,y:1,jump}});assert.equal(p.x,x);assert.equal(p.y,y);
  }
});
test('laser: swept collision includes players moving toward or away from the beam',()=>{
  const toward=fixture(),away=fixture();
  airborne(toward.players[1],.4);airborne(away.players[1],.4);
  beam(toward,toward.spawnX+.42,3.2);beam(away,away.spawnX+.42,3.2);
  run(toward,.05,{p0:{x:1}});run(away,.05,{p0:{x:-1}});
  assert.equal(toward.players[0].alive,false);
  assert.equal(away.players[0].alive,true);
  assert.ok(toward.players[0].x<toward.spawnX+RULES.moveSpeed*.05,'eliminated movement stops at actual contact time');
});
test('laser: moving left back through an already passed, slower beam is still a collision',()=>{
  const g=fixture();airborne(g.players[1],.4);
  beam(g,g.spawnX-.3,3.2);run(g,.05,{p0:{x:-1}});
  assert.equal(g.players[0].alive,false);assert.equal(g.players[1].alive,true);
});
test('laser: stopping at the left wall changes relative velocity before beam contact',()=>{
  const g=fixture();g.players[0].x=.55;airborne(g.players[1],.4);
  beam(g,.87,3.2);step(g,.05,{p0:{x:-1}});
  assert.equal(g.players[0].alive,false);assert.equal(g.players[0].x,g.edgeMargin);
  assert.ok(g.players[0].eliminatedAt>.013&&g.players[0].eliminatedAt<.05);
});
test('laser: cleared waves track each moving player once, rather than the shared spawn column',()=>{
  const g=fixture();g.players[0].x=3;g.players[1].x=9;
  for(const p of g.players)airborne(p,.3);
  beam(g,6,12);step(g,.05);
  assert.equal(g.players[0].cleared,0);assert.equal(g.players[1].cleared,1);
  run(g,.25);
  assert.ok(g.players.every(p=>p.alive&&p.cleared===1));
  run(g,.1);assert.ok(g.players.every(p=>p.cleared===1));
});
test('laser: a second beam launches before the first reaches the starting column',()=>{
  const g=fixture();g.nextLaserAt=0;step(g,.01);
  assert.ok(g.nextLaserAt<3,'first launch gap is under three seconds, previously almost five');
  run(g,2.9);
  assert.ok(g.wave>=2&&g.lasers.length>=2);assert.ok(g.players.every(p=>p.alive));
});
test('laser: shorter gaps stay jumpable at both map edges for the entire speed ramp',()=>{
  for(const x of [RULES.edgeMargin,RULES.cols-RULES.edgeMargin]){
    const g=fixture();g.nextLaserAt=0;for(const p of g.players)p.x=x;
    for(let i=0;i<90*120&&g.phase!=='ended';i++){
      const inputs={};
      for(const p of g.players){
        const b=g.lasers.find(b=>b.x>=p.x);
        inputs[p.id]={jump:!!b&&(b.x-p.x)/b.speed+Math.max(0,(b.moveAt??0)-g.time)<=.4&&p.jump<=0};
      }
      step(g,1/120,inputs);
    }
    assert.equal(g.time,RULES.duration);assert.ok(g.players.every(p=>p.alive));
  }
});
