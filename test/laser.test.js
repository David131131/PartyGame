import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,jumpHeight,speedForWave,RULES} from '../public/laser.js';
const fixture=(n=2,seed=12345)=>{
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i)),{seed});
  g.phase='playing';g.time=0;g.nextLaserAt=Infinity;return g;
};
const run=(g,seconds,inputs={},dt=1/60)=>{
  for(let left=seconds;left>1e-9&&g.phase!=='ended';left-=dt)step(g,Math.min(dt,left),inputs);
};
const airborne=(p,age)=>{p.jumpAt=-age;p.jump=RULES.jumpDuration-age;};
const beam=(g,x,speed=RULES.maxSpeed)=>{g.lasers=[{id:1,x,speed,cleared:false}];};
const timedInputs=g=>Object.fromEntries(g.players.map(p=>{
  const b=g.lasers.find(b=>b.x>=p.x);
  const lead=g.jumpDuration/2-(b?.burstIndex===0?b.burstGap/2:0);
  return [p.id,{jump:!!b&&(b.x-p.x)/b.speed+Math.max(0,(b.moveAt??0)-g.time)<=lead&&p.jump<=0}];
}));

test('laser: 2–8 players share one start column with distinct vertical positions, preserving cosmetics and score',()=>{
  for(let n=2;n<=8;n++){
    const players=Array.from({length:n},(_,i)=>({...createPlayer('p'+i,'P'+i,false,i,17),skin:'rainbow',score:7,alive:false,jump:1}));
    const before=JSON.stringify(players),g=createGame(players);
    assert.equal(JSON.stringify(players),before);
    assert.equal(new Set(g.players.map(p=>p.x)).size,1);
    assert.equal(new Set(g.players.map(p=>p.y)).size,n);
    assert.ok(g.players.every(p=>p.alive&&p.jump===0&&p.jumpAt===null&&p.hat===17&&p.skin==='rainbow'&&p.score===7));
    assert.ok(g.players.every(p=>p.x>0&&p.x<g.cols&&p.y>0&&p.y<g.rows));
    // A vertical column: same x, evenly spaced y, and the deck grows downward
    // for large parties instead of squeezing bodies together.
    const ys=g.players.map(p=>p.y).sort((a,b)=>a-b);
    const gaps=ys.slice(1).map((y,i)=>y-ys[i]);
    assert.ok(gaps.every(gap=>Math.abs(gap-gaps[0])<1e-6),'even spacing for '+n+' players');
    assert.ok(g.rows>=RULES.minRows&&g.rows>=1.2*2+(n-1)*1.6-1e-9,'deck fits the column');
    if(n===8)assert.ok(g.rows>12,'eight players extend the map downward');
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
test('laser: jump has a real clearance window, lasts 0.8s, and ignores steering input',()=>{
  const g=fixture(),p=g.players[0],start={x:p.x,y:p.y};
  step(g,.05,{p0:{jump:true,x:1,y:-1}});
  assert.equal(p.jumpAt,0);assert.ok(p.jump>0);
  assert.equal(p.x,start.x,'horizontal input never moves a grounded player');
  assert.equal(p.y,start.y,'vertical input never moves a grounded player');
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
  assert.ok(g.players.every(p=>!p.alive&&p.score===7.5));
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
test('laser: faster waves reach the raised cap while random singles and doubles remain jumpable',()=>{
  assert.equal(speedForWave(1),RULES.startSpeed);
  assert.ok(speedForWave(2)>speedForWave(1));
  assert.equal(speedForWave(100),RULES.maxSpeed);
  assert.ok(RULES.maxSpeed>12.3*1.8);
  const g=fixture();g.nextLaserAt=0;
  // Perfect midpoint timing is available to both human controls and bots.
  const crossings=[];let lastWave=0;
  for(let i=0;i<90*120&&g.phase!=='ended';i++){
    step(g,1/120,timedInputs(g));
    if(g.wave!==lastWave){
      const b=g.lasers.at(-1);crossings.push({at:b.moveAt+(b.x-g.spawnX)/b.speed,burst:b.burstId});lastWave=g.wave;
    }
  }
  assert.ok(g.wave>=15);assert.equal(g.time,RULES.duration);
  assert.equal(g.endReason,'time');assert.ok(g.players.every(p=>p.alive));
  assert.equal(g.winners.length,2);
  assert.equal(g.speed,RULES.maxSpeed);
  for(let i=1;i<crossings.length;i++){
    const gap=crossings[i].at-crossings[i-1].at;
    if(crossings[i].burst===crossings[i-1].burst)assert.ok(gap>=RULES.doubleGapMin-1e-6&&gap<=RULES.doubleGapMax+1e-6);
    else assert.ok(gap>=RULES.minGap-1e-6);
  }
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

test('laser: every steering input is ignored — players stay on their spawn spot',()=>{
  for(const input of [{x:1,y:0},{x:0,y:-1},{x:1,y:1},{x:Math.SQRT1_2,y:Math.SQRT1_2},{x:-1,y:0}]){
    const g=fixture(),p=g.players[0],x=p.x,y=p.y;
    run(g,.1,{p0:input});
    assert.equal(p.x,x);assert.equal(p.y,y);assert.equal(p.dx,0);assert.equal(p.dy,0);
  }
  const g=fixture(),p=g.players[0];
  step(g,.05,{p0:{x:NaN,y:Infinity}});
  assert.equal(p.x,g.spawnX);assert.equal(p.dx,0);assert.equal(p.dy,0);
});

test('laser: every spawn sits inside the deck and dead players never change position',()=>{
  for(let n=2;n<=8;n++){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i)));
    assert.ok(g.players.every(p=>p.x>0&&p.x<g.cols&&p.y>RULES.edgeMargin&&p.y<g.rows-RULES.edgeMargin),'spawns stay inside the deck for '+n+' players');
  }
  const g=fixture(),p=g.players[0];
  run(g,.1,{p0:{x:1,y:-1,jump:true}});
  assert.equal(p.x,g.spawnX);assert.equal(p.y,1.2);
  p.alive=false;const x=p.x,y=p.y;
  run(g,.1,{p0:{x:-1,y:1,jump:true}});assert.equal(p.x,x);assert.equal(p.y,y);
});

test('laser: steering cannot dodge a beam — only the jump window saves you',()=>{
  const toward=fixture(),away=fixture();
  airborne(toward.players[1],.4);airborne(away.players[1],.4);
  beam(toward,toward.spawnX+.42,3.2);beam(away,away.spawnX+.42,3.2);
  run(toward,.05,{p0:{x:1}});run(away,.05,{p0:{x:-1}});
  assert.equal(toward.players[0].alive,false,'steering right does not escape');
  assert.equal(away.players[0].alive,false,'steering left does not escape');
  assert.equal(away.players[0].x,away.spawnX,'the body never left its lane');
});

test('laser: a beam already past the column never comes back',()=>{
  const g=fixture();airborne(g.players[1],.4);
  beam(g,g.spawnX-.6,3.2);run(g,.05,{p0:{x:-1}});
  assert.equal(g.players[0].alive,true,'a beam left of the body only moves further left');
  assert.equal(g.players[0].x,g.spawnX);
  assert.ok(g.players.every(p=>p.cleared===1),'passing the column counts the wave');
});

test('laser: collision timing uses the beam speed only, since the body is static',()=>{
  const g=fixture();airborne(g.players[1],.4);
  beam(g,g.spawnX-.12,3.2);step(g,.05,{p0:{x:-1}});
  assert.equal(g.players[0].alive,false);
  assert.equal(g.players[0].x,g.spawnX);
  assert.ok(g.players[0].eliminatedAt>=0&&g.players[0].eliminatedAt<.05);
});

test('laser: cleared waves count once for every slime in the shared column',()=>{
  const g=fixture();
  for(const p of g.players)airborne(p,.3);
  beam(g,6,12);run(g,.2);
  assert.ok(g.players.every(p=>p.alive&&p.cleared===1),'a beam crossing the column counts for everyone');
  run(g,.25);assert.ok(g.players.every(p=>p.cleared===1));
  for(const p of g.players){p.jumpAt=g.time-.3;p.jump=RULES.jumpDuration-.3;}
  beam(g,6,12);run(g,.4);assert.ok(g.players.every(p=>p.cleared===2));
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
      step(g,1/120,timedInputs(g));
    }
    assert.equal(g.time,RULES.duration);assert.ok(g.players.every(p=>p.alive));
  }
});

test('laser: round seeds replay the same irregular pattern and different rounds vary it',()=>{
  function pattern(seed){
    const g=fixture(2,seed),result=[];g.nextLaserAt=0;let wave=0;
    for(let i=0;i<90*60&&g.phase!=='ended';i++){
      step(g,1/60,timedInputs(g));
      if(g.wave!==wave){const b=g.lasers.at(-1);result.push({wave:g.wave,at:b.moveAt,burst:b.burstId,size:b.burstSize,index:b.burstIndex,speed:b.speed,gap:b.burstGap});wave=g.wave;}
    }
    return {result,g};
  }
  const a=pattern(42),b=pattern(42),c=pattern(43);
  assert.deepEqual(a.result,b.result);assert.notDeepEqual(a.result,c.result);
  assert.ok(a.result.some(b=>b.size===1));assert.ok(a.result.some(b=>b.size===2));
  const starts=a.result.filter(b=>b.index===0),gaps=starts.slice(1).map((b,i)=>(b.at-starts[i].at).toFixed(2));
  assert.ok(new Set(gaps).size>12,'group spacing varies throughout the round');
  for(const first of a.result.filter(b=>b.size===2&&b.index===0)){
    const second=a.result.find(b=>b.wave===first.wave+1);
    if(!second)continue;
    assert.equal(second.burst,first.burst);assert.equal(second.speed,first.speed);
    assert.ok(Math.abs(second.at-first.at-first.gap)<1e-7);
  }
  const json=JSON.parse(JSON.stringify(a.g));assert.equal(json.randomState,a.g.randomState);
});

test('laser: a single timed jump clears both beams at every speed and double spacing extreme',()=>{
  for(const speed of [RULES.startSpeed,7,12.3,RULES.maxSpeed])for(const gap of [RULES.doubleGapMin,RULES.doubleGapMax]){
    const g=fixture(),x=g.spawnX+speed*(g.jumpDuration/2-gap/2);
    g.lasers=[{id:1,x,speed,passed:[]},{id:2,x:x+speed*gap,speed,passed:[]}];
    step(g,1/60,Object.fromEntries(g.players.map(p=>[p.id,{jump:true}])));run(g,1);
    assert.ok(g.players.every(p=>p.alive&&p.cleared===2),`pair is clearable at ${speed}, ${gap}`);
  }
});

test('laser: many random rounds have landing time between groups at 30/60/120 FPS and both map edges',()=>{
  for(const seed of [0,1,2,42,314,12345,0xffffffff,0xdeadbeef])for(const x of [RULES.edgeMargin,RULES.spawnX,RULES.cols-RULES.edgeMargin])for(const fps of [30,60,120]){
    const g=fixture(2,seed);g.nextLaserAt=0;for(const p of g.players)p.x=x;
    let jumpAt=null;
    for(let i=0;i<90*fps&&g.phase!=='ended';i++){
      step(g,1/fps,timedInputs(g));
      const current=g.players[0].jumpAt;
      if(jumpAt!==null&&current!==jumpAt)assert.ok(current-jumpAt>=g.jumpDuration+.05-1e-6,'landing and fresh-press recovery');
      jumpAt=current;
    }
    assert.equal(g.time,g.duration,`seed ${seed}, x ${x}, ${fps}FPS`);
    assert.ok(g.players.every(p=>p.alive),'no impossible pair or group transition');
  }
});
