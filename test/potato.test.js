import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,wallAt,elevationAt,terrainAt,tunnelNear,tunnelCooldown,RULES} from '../public/potato.js';
const fixture=n=>{const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));g.time=0;g.phase='playing';return g;};
const finishCountdown=g=>{while(g.phase==='countdown')step(g,.05);};
test('hot potato: countdown assigns the bomb to one player when play starts',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);finishCountdown(g);
  assert.equal(g.phase,'playing');
  assert.ok(g.holder);assert.ok(['a','b'].includes(g.holder));
  assert.ok(Math.abs(g.bombAt-g.time-RULES.bombTime)<1e-9);
});
test('hot potato: game length is (players-1) x 20 seconds',()=>{
  assert.equal(createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C'),createPlayer('d','D')]).duration,60);
  assert.equal(createGame([createPlayer('a','A'),createPlayer('b','B'),createPlayer('c','C'),createPlayer('d','D'),createPlayer('e','E')]).duration,80);
});
test('hot potato: pass hands the bomb over without resetting the fuse and locks both slimes',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  const h=g.players[0],t=g.players[1];
  h.x=5;h.y=5;t.x=6;t.y=5;h.passLock=0;
  const fuse=g.bombAt;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p1');
  assert.ok(t.passLock>g.time,'receiver on exchange cooldown');
  assert.ok(h.passLock>g.time,'passer on exchange cooldown');
  assert.equal(g.bombAt,fuse,'the fuse keeps burning through the pass');
});
test('hot potato: pass fails out of range or while locked',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  const h=g.players[0],t=g.players[1];
  h.x=5;h.y=5;t.x=10;t.y=5;h.passLock=0;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p0');
  t.x=6;h.passLock=g.time+1;
  step(g,.05,{p0:{action:true}});
  assert.equal(g.holder,'p0');
});
test('hot potato: the holder is eliminated when the fuse runs out',()=>{
  const g=fixture(3);g.holder='p0';
  const h=g.players[0];
  h.x=5;h.y=5;g.players[1].x=9;g.players[1].y=9;g.players[2].x=9;g.players[2].y=5;
  g.bombAt=g.time+.2;
  for(let i=0;i<10;i++)step(g,.05);
  assert.equal(h.alive,false);
  assert.ok(h.eliminatedAt>0);
});
test('hot potato: a fresh bomb lands on a random survivor right after an explosion',()=>{
  const g=fixture(3);g.holder='p0';
  g.players[0].x=5;g.players[0].y=5;g.players[1].x=9;g.players[1].y=9;g.players[2].x=9;g.players[2].y=5;
  g.bombAt=g.time+.1;
  for(let i=0;i<3;i++)step(g,.05);
  assert.equal(g.players[0].alive,false);
  assert.ok(['p1','p2'].includes(g.holder));
  assert.ok(g.bombAt>g.time+19);
});
test('hot potato: last slime standing wins and party points follow placement',()=>{
  const g=fixture(3);
  g.holder='p1';g.players[1].x=5;g.players[1].y=5;g.bombAt=g.time+.1;g.players[0].x=13;g.players[0].y=9;g.players[2].x=13;g.players[2].y=3;
  for(let i=0;i<4;i++)step(g,.05);              // p1 out, bomb re-dealt instantly
  g.holder='p2';g.players[2].x=9;g.players[2].y=9;g.bombAt=g.time+.1;
  for(let i=0;i<4;i++)step(g,.05);              // p2 out
  assert.equal(g.phase,'ended');
  assert.deepEqual(g.winners,['p0']);
  assert.equal(g.players[0].score,10);
  assert.equal(g.players[2].score,7);
  assert.equal(g.players[1].score,4);
});
test('hot potato: complete rounds at server and solo tick rates always resolve the final bomb to one survivor',()=>{
  for(const dt of [1/30,1/60,.05])for(let count=2;count<=8;count++){
    const g=createGame(Array.from({length:count},(_,i)=>createPlayer('p'+i,'P'+i)));
    for(let tick=0;tick<20000&&g.phase!=='ended';tick++)step(g,dt);
    assert.equal(g.phase,'ended');
    const survivors=g.players.filter(p=>p.alive),eliminated=g.players.filter(p=>!p.alive);
    assert.equal(survivors.length,1,`${count} players at ${dt}s must not tie before the final fuse`);
    assert.deepEqual(g.winners,[survivors[0].id]);assert.equal(g.holder,null);
    assert.equal(eliminated.length,count-1);assert.equal(survivors[0].score,10);
    assert.ok(eliminated.every(p=>p.eliminatedAt!==null&&p.score<10));
    assert.equal(new Set(eliminated.map(p=>p.eliminatedAt)).size,count-1,'each bomb eliminates exactly one player');
    const settled=JSON.stringify(g);step(g,dt);step(g,dt);
    assert.equal(JSON.stringify(g),settled,'ended rounds never explode or score again');
  }
});
test('hot potato: final fuse runs to completion past the estimated duration, including a last-tick pass',()=>{
  const g=fixture(2),[a,b]=g.players;g.holder=a.id;
  g.time=g.duration-.05;g.bombAt=g.duration+.05;
  a.x=3.5;a.y=2.5;b.x=4.5;b.y=2.5;
  step(g,.05);
  assert.equal(g.phase,'playing','estimated total time must not declare both finalists winners');
  assert.ok(g.players.every(p=>p.alive));assert.deepEqual(g.winners,[]);
  step(g,.05,{p0:{action:true}});
  assert.equal(g.phase,'ended');assert.equal(a.alive,true);assert.equal(b.alive,false);
  assert.deepEqual(g.winners,[a.id]);assert.equal(a.score,10);assert.equal(b.score,5);
});
test('hot potato: bomb holder moves at exactly 1.2 times ordinary speed',()=>{
  const g=fixture(2);g.holder='p1';g.bombAt=5;
  assert.equal(g.speed,3.75);
  const a=g.players[0],b=g.players[1];a.x=3.5;a.y=3.5;b.x=15.5;b.y=3.5;
  step(g,.05,{p0:{x:1},p1:{x:1}});
  assert.ok(Math.abs((a.x-3.5)*1.2-(b.x-15.5))<1e-9);
  assert.ok(Math.abs(a.x-3.5-g.speed*.05)<1e-9);
});
test('hot potato: walls block movement and spawns sit on open tiles',()=>{
  const g=createGame([createPlayer('a','A'),createPlayer('b','B')]);
  for(const p of g.players)assert.equal(wallAt(g,p.x,p.y),false,'spawn on open tile');
  assert.equal(wallAt(g,0.5,0.5),true,'rim is solid');
  assert.equal(wallAt(g,g.plateau.x0+.5,g.plateau.y0+.5),true,'plateau edge is solid');
  assert.equal(wallAt(g,g.cols/2,g.plateau.y0+.5),false,'stair is open');
  const w=createGame([createPlayer('a','A'),createPlayer('b','B')]);w.time=0;
  const p=w.players[0];p.x=w.plateau.x0+.5;p.y=w.plateau.y0-.2;
  for(let i=0;i<12;i++)step(w,.05,{a:{y:1}});
  assert.ok(p.y<w.plateau.y0,'cannot enter the plateau wall tile');
});
test('hot potato: hopping stays blocked by parapets without snapping back on landing',()=>{
  const g=fixture(2);g.holder='p1';g.bombAt=g.time+5;
  const p=g.players[0];
  p.x=g.plateau.x0-.5;p.y=g.plateau.y0+1.5;
  p.lastSafe={x:3.5,y:3.5};
  for(let i=0;i<12;i++){
    const before={x:p.x,y:p.y};
    step(g,.05,{p0:{x:1,jump:i===0},p1:{}});
    if(i===0)assert.ok(p.jump>0,'hop animation still starts');
    assert.ok(p.x>=before.x&&p.x-before.x<=g.speed*.05+1e-9,'no backwards snap or teleport');
    assert.equal(p.y,before.y);assert.ok(p.x<g.plateau.x0);
    assert.equal(wallAt(g,p.x,p.y),false,'never enters a wall, even airborne');
  }
  assert.equal(p.jump,0);
});
test('hot potato: boosted holder jump-dashes cannot cross any side of crates or the rim',()=>{
  const cases=[
    [5.9,4.5,1,0],[8.1,4.5,-1,0],[6.5,3.9,0,1],[6.5,5.1,0,-1],
    [1.1,2.5,-1,0],[RULES.cols-1.1,2.5,1,0],[2.5,1.1,0,-1],[2.5,RULES.rows-1.1,0,1]
  ];
  for(const [x,y,dx,dy] of cases){
    const g=fixture(2),p=g.players[0];g.holder='p0';g.bombAt=5;
    p.x=x;p.y=y;p.boostUntil=2;
    assert.equal(wallAt(g,p.x,p.y),false,'fixture starts outside the obstacle');
    for(let i=0;i<12;i++){
      const before={x:p.x,y:p.y};
      step(g,.05,{p0:{x:dx,y:dy,jump:i===0,dash:i===0}});
      assert.equal(wallAt(g,p.x,p.y),false);
      assert.ok(Math.hypot(p.x-before.x,p.y-before.y)<.1,'remains on the starting side of the obstacle');
    }
    assert.equal(p.jump,0);assert.equal(p.dashCharges,1);
  }
});
test('hot potato: hopping can slide along a wall and use the open stairs',()=>{
  const g=fixture(2),p=g.players[0];g.holder='p1';g.bombAt=5;
  p.x=g.plateau.x0-.05;p.y=g.plateau.y0+.5;
  for(let i=0;i<6;i++)step(g,.05,{p0:{x:1,y:1,jump:i===0}});
  assert.ok(p.x<g.plateau.x0);assert.ok(p.y>g.plateau.y0+1);assert.equal(wallAt(g,p.x,p.y),false);
  p.x=g.cols/2;p.y=g.plateau.y0-.5;p.jump=0;p.boostUntil=0;
  for(let i=0;i<14;i++)step(g,.05,{p0:{y:1,jump:i===0}});
  assert.ok(p.y>g.plateau.y0+1,'stair still reaches the terrace');assert.equal(wallAt(g,p.x,p.y),false);
});
test('hot potato: players stay inside the arena',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=g.time+5;
  for(let i=0;i<60;i++)step(g,.05,{p0:{x:1,y:1},p1:{x:-1,y:-1}});
  for(const p of g.players){
    assert.ok(p.x>=.5&&p.x<=RULES.cols-.5,'x in bounds');
    assert.ok(p.y>=.5&&p.y<=RULES.rows-.5,'y in bounds');
  }
});
test('hot potato: map obstacles exactly match collision tiles and snapshots retain the map',()=>{
  const g=fixture(8),copy=JSON.parse(JSON.stringify(g));
  assert.deepEqual(copy,g);
  const obstacles=new Set(copy.map.obstacles.map(o=>`${o.x},${o.y}`));
  for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
    assert.equal(obstacles.has(`${x},${y}`),Boolean(wallAt(copy,x+.5,y+.5)));
    assert.equal(elevationAt(copy,x+.5,y+.5),elevationAt(g,x+.5,y+.5));
  }
});
test('hot potato: all eight spawns and four stairs share a connected walkable courtyard',()=>{
  const g=fixture(8),start=g.players[0],queue=[[Math.floor(start.x),Math.floor(start.y)]],seen=new Set();
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i],key=`${x},${y}`;if(seen.has(key)||wallAt(g,x+.5,y+.5))continue;
    seen.add(key);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]])queue.push([x+dx,y+dy]);
  }
  for(const p of g.players)assert.ok(seen.has(`${Math.floor(p.x)},${Math.floor(p.y)}`));
  for(const s of g.map.stairs)assert.ok(seen.has(`${s.x},${s.y}`));
  for(const pad of g.map.pads)assert.ok(seen.has(`${pad.x},${pad.y}`),'every boost pad is reachable without jumping');
  assert.ok(seen.has(`${Math.floor(g.cols/2)},${Math.floor(g.rows/2)}`),'terrace center is reachable without jumping');
});
test('hot potato: each stair continuously joins ground and terrace elevations',()=>{
  const g=fixture(2),e=.00001;
  for(const stair of g.map.stairs){
    const horizontal=stair.dir==='east'||stair.dir==='west',reverse=stair.dir==='south'||stair.dir==='east';
    const at=t=>elevationAt(g,stair.x+(horizontal?t:.5),stair.y+(horizontal?.5:t));
    assert.ok(Math.abs(at(e)-(reverse?1:0))<.0001);
    assert.equal(at(.5),.5);
    assert.ok(Math.abs(at(1-e)-(reverse?0:1))<.0001);
  }
  assert.equal(elevationAt(g,g.cols/2,g.rows/2),1);assert.equal(elevationAt(g,3.5,3.5),0);
});

test('hot potato: expanded arena has only walkable boost tiles and four paired tunnels',()=>{
  const g=fixture(8);assert.equal(g.cols,21);assert.equal(g.rows,17);
  for(let x=1;x<g.cols-1;x++)for(const y of [1,g.rows-2])assert.equal(wallAt(g,x+.5,y+.5),false,'new outer ring is open');
  for(let y=1;y<g.rows-1;y++)for(const x of [1,g.cols-2])assert.equal(wallAt(g,x+.5,y+.5),false,'new outer ring is open');
  assert.equal(g.map.pads.length,13);assert.ok(g.map.pads.every(p=>p.kind==='boost'));
  for(const [x,y] of [[6,5],[14,5],[6,11],[14,11]]){
    assert.ok(g.map.pads.some(p=>p.x===x&&p.y===y),'each corner district has a boost pad');
  }
  const cx=Math.floor(g.cols/2),cy=Math.floor(g.rows/2);
  for(const [dx,dy] of [[0,0],[0,-1],[0,1],[-1,0],[1,0]])assert.equal(terrainAt(g,cx+dx+.5,cy+dy+.5),'boost','central five-tile cross');
  assert.ok(g.map.effects.every(row=>!row.includes('ice')));assert.equal(g.map.tunnels.length,4);
  for(const t of g.map.tunnels){
    assert.equal(wallAt(g,t.x+.5,t.y+.5),false);
    const exit=g.map.tunnels.find(e=>e.id===t.to);assert.ok(exit);assert.equal(exit.to,t.id);assert.equal(exit.pair,t.pair);
    assert.ok(!g.map.pads.some(p=>p.x===t.x&&p.y===t.y));
  }
  for(const pad of g.map.pads){
    assert.equal(wallAt(g,pad.x+.5,pad.y+.5),false);
    assert.equal(terrainAt(g,pad.x+.5,pad.y+.5),pad.kind);
    assert.ok(!g.players.some(p=>Math.floor(p.x)===pad.x&&Math.floor(p.y)===pad.y));
  }
});
test('hot potato: boost lasts two seconds after leaving and composes with the holder speed bonus',()=>{
  for(const holder of ['p0','p1']){
    const g=fixture(2);g.holder=holder;g.bombAt=10;
    const roleSpeed=g.speed*(holder==='p0'?g.holderMultiplier:1);
    const pad=g.map.pads[0],p=g.players[0];p.x=pad.x+.2;p.y=pad.y+.5;
    step(g,.05,{p0:{x:1}});
    assert.ok(Math.abs(p.x-(pad.x+.2)-roleSpeed*g.boostMultiplier*.05)<1e-9);
    assert.ok(Math.abs(p.boostUntil-g.time-2)<1e-9);
    const until=p.boostUntil;
    p.x=1.3;p.y=2.5;step(g,.05,{p0:{x:1}});
    assert.equal(p.terrain,'normal');assert.equal(p.boostUntil,until);
    assert.ok(Math.abs(p.x-1.3-roleSpeed*g.boostMultiplier*.05)<1e-9);
    while(g.time<until-1e-8)step(g,.05);
    const x=p.x;step(g,.05,{p0:{x:1}});assert.ok(Math.abs(p.x-x-roleSpeed*.05)<1e-9);
  }
});
test('hot potato: staying on or revisiting boost pads refreshes time without stacking speed',()=>{
  const g=fixture(2),pad=g.map.pads[0],p=g.players[0];g.holder='p1';g.bombAt=10;
  p.x=pad.x+.5;p.y=pad.y+.5;
  for(let i=0;i<15;i++)step(g,.05);
  assert.ok(Math.abs(p.boostUntil-g.time-2)<1e-9);
  const x=p.x;step(g,.05,{p0:{x:1}});assert.ok(Math.abs(p.x-x-g.speed*g.boostMultiplier*.05)<1e-9);
  p.x=1.5;p.y=2.5;for(let i=0;i<10;i++)step(g,.05);
  const old=p.boostUntil;p.x=pad.x+.5;p.y=pad.y+.5;step(g,.05);
  assert.ok(p.boostUntil>old);assert.ok(Math.abs(p.boostUntil-g.time-2)<1e-9);
});
test('hot potato: jumping over a pad does not activate it; an existing boost survives a jump',()=>{
  const g=fixture(2),pad=g.map.pads[0],p=g.players[0];g.holder='p1';g.bombAt=10;
  p.x=pad.x+.2;p.y=pad.y+.5;step(g,.05,{p0:{x:1,jump:true}});
  assert.equal(p.boostUntil,0);assert.ok(Math.abs(p.x-(pad.x+.2)-g.speed*.05)<1e-9);
  p.x=1.3;p.y=2.5;p.jump=0;p.boostUntil=g.time+1;
  step(g,.05,{p0:{x:1,jump:true}});assert.ok(Math.abs(p.x-1.3-g.speed*g.boostMultiplier*.05)<1e-9);
});
test('hot potato: two separate dash presses spend two charges; holding or a third press cannot dash',()=>{
  const g=fixture(3),p=g.players[0];g.holder='p2';g.bombAt=10;p.x=3.5;p.y=2.5;
  assert.equal(g.dashMax,2);assert.ok(g.players.every(p=>p.dashCharges===2));
  for(let i=0;i<6;i++)step(g,.05,{p0:{x:1,dash:true}});
  assert.equal(p.dashCharges,1);assert.equal(p.dashLeft,0);
  const expected=g.speed*(g.dashMultiplier*g.dashDuration+.3-g.dashDuration);
  assert.ok(Math.abs(p.x-3.5-expected)<1e-9);
  const x=p.x;step(g,.05,{p0:{x:1,dash:true}});
  assert.ok(Math.abs(p.x-x-g.speed*.05)<1e-9);assert.equal(p.dashLeft,0);assert.equal(p.dashCharges,1);
  step(g,.05);const secondStart=p.x;
  for(let i=0;i<6;i++)step(g,.05,{p0:{x:1,dash:i===0}});
  assert.ok(Math.abs(p.x-secondStart-expected)<1e-9);assert.equal(p.dashCharges,0);
  const thirdStart=p.x;step(g,.05,{p0:{x:1,dash:true}});
  assert.ok(Math.abs(p.x-thirdStart-g.speed*.05)<1e-9);assert.equal(p.dashLeft,0);assert.equal(p.dashCharges,0);
  assert.equal(g.players[1].dashCharges,2,'unused charges belong to each individual');
});
test('hot potato: diagonal dashes and tiny direction inputs do not change dash speed',()=>{
  for(const vector of [{x:1,y:0},{x:1,y:1},{x:.001,y:.001}]){
    const g=fixture(2),p=g.players[0];g.holder='p1';g.bombAt=10;p.x=9.5;p.y=3.5;
    step(g,.05,{p0:{...vector,dash:true}});
    assert.ok(Math.abs(Math.hypot(p.x-9.5,p.y-3.5)-g.speed*g.dashMultiplier*.05)<1e-9);
  }
});
test('hot potato: dashes respect walls and cannot skip a one-tile crate',()=>{
  const g=fixture(2),p=g.players[0];g.holder='p1';g.bombAt=10;
  p.x=g.plateau.x0-.1;p.y=g.plateau.y0+.5;
  for(let i=0;i<8;i++)step(g,.05,{p0:{x:1,dash:i===0}});
  assert.ok(p.x<g.plateau.x0);assert.equal(wallAt(g,p.x,p.y),false);
  assert.equal(p.dashCharges,1);
});
test('hot potato: pass keeps the fuse and spent dash charges, explosion refills living slimes to exactly two',()=>{
  const g=fixture(4);g.holder='p0';g.bombAt=5;
  const [a,b,c,d]=g.players;a.x=3.5;a.y=2.5;b.x=4.5;b.y=2.5;
  a.dashCharges=0;b.dashCharges=0;c.dashCharges=2;d.alive=false;d.dashCharges=0;
  step(g,.05,{p0:{action:true}});assert.equal(g.holder,'p1');assert.equal(g.bombAt,5);
  assert.equal(a.dashCharges,0);assert.equal(b.dashCharges,0);
  g.bombAt=g.time+.05;step(g,.05);
  assert.equal(b.alive,false);assert.equal(b.dashCharges,0);assert.equal(b.dashLeft,0);
  assert.equal(a.dashCharges,2);assert.equal(c.dashCharges,2,'unused charges never stack above two');assert.equal(d.dashCharges,0);
  const replay=createGame(g.players);assert.ok(replay.players.every(p=>p.alive&&p.dashCharges===2&&p.dashLeft===0));
});
test('hot potato: held or stale dash input cannot automatically spend the fresh charge after an explosion',()=>{
  const g=fixture(3),p=g.players[1];g.holder='p0';g.bombAt=.05;p.dashCharges=0;p.x=9.5;p.y=3.5;
  step(g,.05,{p1:{dash:true,x:1}});assert.equal(p.dashCharges,2);
  step(g,.05,{p1:{dash:true,x:1}});assert.equal(p.dashCharges,2);
  step(g,.05,{p1:{dash:false}});step(g,.05,{p1:{dash:true,x:1}});assert.equal(p.dashCharges,1);
});
test('hot potato: dead players cannot move or dash and never regain a charge',()=>{
  const g=fixture(3),p=g.players[0];g.holder='p1';g.bombAt=.05;p.alive=false;p.dashCharges=1;
  const {x,y}=p;step(g,.05,{p0:{x:1,dash:true}});
  assert.equal(p.x,x);assert.equal(p.y,y);assert.equal(p.dashCharges,0);assert.equal(p.dashLeft,0);
});

test('hot potato: bomb may be passed back at 1.5 seconds but not before, without changing the fuse',()=>{
  const g=fixture(2);g.holder='p0';g.bombAt=5;
  g.players[0].x=3.5;g.players[0].y=2.5;g.players[1].x=4.5;g.players[1].y=2.5;
  step(g,.05,{p0:{action:true}});const lock=g.players[1].passLock;
  assert.equal(g.passCd,1.5);assert.ok(Math.abs(lock-g.time-1.5)<1e-9);
  for(let i=0;i<29;i++)step(g,.05,{p1:{action:true}});
  assert.equal(g.holder,'p1');
  step(g,.05,{p1:{action:true}});assert.equal(g.holder,'p0');assert.equal(g.bombAt,5);
});
test('hot potato: paired tunnels go both ways and have a five-second shared route cooldown',()=>{
  for(const entrance of fixture(2).map.tunnels){
    const g=fixture(2),p=g.players[0];g.holder='p0';g.bombAt=15;
    const exit=g.map.tunnels.find(t=>t.id===entrance.to);
    p.x=entrance.x+.5;p.y=entrance.y+.5;
    assert.equal(tunnelNear(g,p).id,entrance.id);
    step(g,.05,{p0:{interact:true}});
    assert.equal(p.x,exit.x+.5);assert.equal(p.y,exit.y+.5);
    assert.deepEqual(p.lastSafe,{x:p.x,y:p.y});assert.ok(Math.abs(tunnelCooldown(g,entrance)-5)<1e-9);
    assert.equal(tunnelCooldown(g,exit),tunnelCooldown(g,entrance));
    assert.equal(g.holder,'p0');assert.equal(g.bombAt,15);assert.equal(p.dashCharges,2);
    step(g,.05);step(g,.05,{p0:{interact:true}});assert.equal(p.x,exit.x+.5);
    step(g,.05);g.time=g.tunnelLocks[entrance.pair]-.1;
    step(g,.05,{p0:{interact:true}});assert.equal(p.x,exit.x+.5);
    step(g,.05);step(g,.05,{p0:{interact:true}});
    assert.equal(p.x,entrance.x+.5);assert.equal(p.y,entrance.y+.5);
  }
});
test('hot potato: using a route blocks every player at both entrances while the other route stays available',()=>{
  const g=fixture(4),[p,q,r,s]=g.players,[a,b,c,d]=g.map.tunnels;g.holder='p0';g.bombAt=15;
  p.x=a.x+.5;p.y=a.y+.5;step(g,.05,{p0:{interact:true}});
  const lock=g.tunnelLocks[a.pair];
  q.x=a.x+.5;q.y=a.y+.5;r.x=b.x+.5;r.y=b.y+.5;
  g.holder='p1';step(g,.05,{p1:{interact:true}});
  g.holder='p2';step(g,.05,{p2:{interact:true}});
  assert.equal(q.x,a.x+.5);assert.equal(q.y,a.y+.5);assert.equal(q.teleportedAt,null);
  assert.equal(r.x,b.x+.5);assert.equal(r.y,b.y+.5);assert.equal(r.teleportedAt,null);
  assert.equal(g.tunnelLocks[a.pair],lock,'failed attempts do not extend the cooldown');
  // The original traveller can immediately use a different, available route.
  g.holder='p0';p.x=c.x+.5;p.y=c.y+.5;step(g,.05,{p0:{interact:true}});
  assert.equal(p.x,d.x+.5);assert.equal(p.y,d.y+.5);assert.ok(g.tunnelLocks[c.pair]>g.time);
  step(g,.05);g.time=lock-.05;g.holder='p1';
  step(g,.05,{p1:{interact:true}});
  assert.equal(q.x,b.x+.5);assert.equal(q.y,b.y+.5);assert.ok(g.tunnelLocks[a.pair]>lock);
});
test('hot potato: simultaneous attempts on one route admit one player and lock both ends atomically',()=>{
  const g=fixture(3),[p,q]=g.players,[a,b]=g.map.tunnels;g.holder='p0';g.bombAt=15;
  p.x=a.x+.5;p.y=a.y+.5;q.x=b.x+.5;q.y=b.y+.5;
  step(g,.05,{p0:{interact:true},p1:{interact:true}});
  assert.notEqual(p.teleportedAt,null);assert.equal(q.teleportedAt,null);
  assert.equal(tunnelCooldown(g,a),5);assert.equal(tunnelCooldown(g,b),5);
});
test('hot potato: holding F cannot auto-return after cooldown; release and a new press are required',()=>{
  const g=fixture(2),p=g.players[0],[entrance,exit]=g.map.tunnels;g.holder='p0';g.bombAt=15;
  p.x=entrance.x+.5;p.y=entrance.y+.5;
  for(let i=0;i<110;i++)step(g,.05,{p0:{interact:true}});
  assert.equal(p.x,exit.x+.5);assert.equal(p.y,exit.y+.5);
  step(g,.05);step(g,.05,{p0:{interact:true}});
  assert.equal(p.x,entrance.x+.5);assert.equal(p.y,entrance.y+.5);
});
test('hot potato: remote, airborne and dead players cannot enter a tunnel',()=>{
  for(const state of ['remote','airborne','dead']){
    const g=fixture(3),p=g.players[0],entrance=g.map.tunnels[0];g.holder='p0';g.bombAt=15;
    p.x=entrance.x+.5;p.y=entrance.y+.5;
    if(state==='remote')p.x+=g.tunnelRange+.01;
    if(state==='airborne')p.jump=.2;
    if(state==='dead')p.alive=false;
    const {x,y}=p;assert.equal(tunnelNear(g,p),null);step(g,.05,{p0:{interact:true}});
    assert.equal(p.x,x);assert.equal(p.y,y);assert.ok(Object.values(g.tunnelLocks).every(t=>t===0));assert.equal(p.teleportedAt,null);
  }
});
test('hot potato: tunnel permission follows the bomb and rejected requests do not lock a route',()=>{
  const g=fixture(3),[p,q]=g.players,[entrance,exit]=g.map.tunnels;g.holder='p0';g.bombAt=5;
  p.x=q.x=entrance.x+.5;p.y=q.y=entrance.y+.5;
  const stationary={x:q.x,y:q.y};
  step(g,.05,{p1:{interact:true}});
  assert.equal(q.teleportedAt,null);assert.equal(g.tunnelLocks[entrance.pair],0);
  assert.deepEqual({x:q.x,y:q.y},stationary);
  step(g,.05,{p0:{action:true},p1:{interact:true}});assert.equal(g.holder,'p1');
  assert.equal(p.dashCharges,2);assert.equal(q.dashCharges,2,'passing never grants or spends dashes');
  step(g,.05,{p0:{interact:true},p1:{interact:true}});
  assert.equal(p.teleportedAt,null,'previous holder loses access immediately');
  assert.equal(q.teleportedAt,null,'holding F cannot auto-enter after receiving the bomb');
  assert.equal(g.tunnelLocks[entrance.pair],0);
  step(g,.05);step(g,.05,{p1:{interact:true}});
  assert.equal(q.x,exit.x+.5);assert.equal(q.y,exit.y+.5);assert.equal(g.bombAt,5);
  assert.equal(p.teleportedAt,null);assert.equal(q.dashCharges,2);
});
test('hot potato: a tunnel stops an in-flight dash and preserves boost, fuse and explosion timing',()=>{
  const g=fixture(3),p=g.players[0],[entrance,exit]=g.map.tunnels;g.holder='p0';g.bombAt=.1;
  p.x=entrance.x+.5;p.y=entrance.y+.5;p.dashCharges=0;p.dashLeft=.2;p.boostUntil=2;
  step(g,.05,{p0:{interact:true}});
  assert.equal(p.x,exit.x+.5);assert.equal(p.dashLeft,0);assert.equal(p.dashCharges,0);
  assert.equal(p.boostUntil,2);assert.equal(g.bombAt,.1);const lock=g.tunnelLocks[entrance.pair];
  step(g,.05);assert.equal(p.alive,false);assert.equal(p.boostUntil,0);assert.equal(g.tunnelLocks[entrance.pair],lock);
  const replay=createGame(g.players);assert.ok(replay.players.every(p=>p.boostUntil===0&&p.teleportedAt===null));assert.ok(Object.values(replay.tunnelLocks).every(t=>t===0));
});

test('hot potato: shared route locks survive an explosion and a different player dying',()=>{
  const g=fixture(3),p=g.players[0],[a]=g.map.tunnels;g.holder='p0';g.bombAt=.15;
  p.x=a.x+.5;p.y=a.y+.5;step(g,.05,{p0:{interact:true}});
  const lock=g.tunnelLocks[a.pair];assert.ok(lock>g.time);
  g.players[1].x=p.x;g.players[1].y=p.y;
  step(g,.05,{p0:{action:true}});assert.equal(g.holder,'p1');step(g,.05);
  assert.equal(g.players[1].alive,false);assert.equal(p.alive,true);assert.equal(g.tunnelLocks[a.pair],lock);
});
test('hot potato: holder bonus applies once to both boosts and diagonal dashes',()=>{
  for(const boost of [false,true])for(const dash of [false,true]){
    const g=fixture(3),[p,q]=g.players;g.holder='p1';g.bombAt=10;
    p.x=3.5;p.y=2.5;q.x=9.5;q.y=3.5;
    if(boost){p.boostUntil=2;q.boostUntil=2;}
    step(g,.05,{p0:{x:1,y:1,dash},p1:{x:1,y:1,dash}});
    const normal=Math.hypot(p.x-3.5,p.y-2.5),holder=Math.hypot(q.x-9.5,q.y-3.5);
    const expected=g.speed*(boost?g.boostMultiplier:1)*(dash?g.dashMultiplier:1)*.05;
    assert.ok(Math.abs(normal-expected)<1e-9);assert.ok(Math.abs(holder-normal*1.2)<1e-9);
  }
});
test('hot potato: passing the bomb immediately transfers the movement bonus to the new holder',()=>{
  const g=fixture(2),[p,q]=g.players;g.holder='p0';g.bombAt=10;p.x=3.5;p.y=2.5;q.x=4.5;q.y=2.5;
  step(g,.05,{p0:{action:true}});assert.equal(g.holder,'p1');
  const px=p.x,qx=q.x;step(g,.05,{p0:{x:1},p1:{x:1}});
  assert.ok(Math.abs(p.x-px-g.speed*.05)<1e-9);assert.ok(Math.abs(q.x-qx-g.speed*1.2*.05)<1e-9);
});
