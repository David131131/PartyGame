import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayer,createGame,step,tileIndex,solidAt,blockedByPlayer,PALETTE,RULES,safeCountForRound,countdownBeat,paletteForRound,paletteSize,batchForRound,needsShuffle,COLOR_ORDER,START_COLORS,COLOR_STEP,FULL_COLORS} from '../public/colorRush.js';
const fixture=(n=2)=>{
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));
  // Tests call the first cue color 0. Relabel its whole plan and board together;
  // overriding only target could randomly make the next cue the same color.
  const first=g.roundTargets[0],relabel=color=>color===first?0:color===0?first:color;
  g.tiles=g.tiles.map(relabel);g.roundTargets=g.roundTargets.map(relabel);
  g.phase='playing';g.time=0;g.target=0;return g;
};
const advance=(g,seconds,inputs={})=>{let remaining=seconds;while(remaining>1e-9){const dt=Math.min(.05,remaining);step(g,dt,inputs);remaining-=dt;}};
const occupied=g=>g.players.filter(p=>p.alive&&p.fallAt===null).map(p=>tileIndex(g,p.x,p.y));

test('color rush: larger board has distinct 2–8 player starts, 18 shades and valid serializable floors',()=>{
  for(let n=2;n<=8;n++){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i,false,i,17)));
    assert.equal(new Set(occupied(g)).size,n);assert.ok(occupied(g).every(i=>i>=0));
    assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
    const rings=Math.max(0,Math.floor((n-2)/2));
    assert.equal(g.cols,11+2*rings);assert.equal(g.rows,9+2*rings);assert.equal(PALETTE.length,18);
    assert.equal(new Set(PALETTE.map(c=>c.fill)).size,18);
    const easy=paletteForRound(1);
    for(const color of easy)assert.ok(g.tiles.includes(color),'all early-tier shades are present, including similar decoys');
    assert.ok(g.tiles.every(c=>easy.includes(c)),'round one only uses the 12-colour tier');
    assert.ok(g.tiles.every(c=>Number.isInteger(c)&&c>=0&&c<PALETTE.length));
    g.roundTargets.forEach((color,i)=>assert.equal(g.tiles.filter(t=>t===color).length,safeCountForRound(i+1)));
    assert.ok(g.players.every(p=>p.hat===17));
  }
});
test('color rush: countdown prevents movement and starts a full three-second color cue',()=>{
  const g=createGame([createPlayer('p0','A'),createPlayer('p1','B')]),x=g.players[0].x;
  advance(g,2.95,{p0:{x:1}});assert.equal(g.players[0].x,x);assert.equal(g.target,null);
  step(g,.05);assert.equal(g.phase,'playing');assert.equal(g.time,0);assert.equal(g.stage,'cue');
  assert.equal(g.stageEndsAt,3);assert.ok(g.tiles.includes(g.target));
});
test('color rush: wrong floors disappear exactly at three seconds; all missed players fall together',()=>{
  for(const dt of [1/30,1/60,.05]){
    const g=fixture();g.tiles.fill(1);g.tiles[0]=0;
    while(g.time+dt<3-1e-9)step(g,dt);
    assert.equal(g.stage,'cue');assert.ok(g.players.every(p=>p.fallAt===null));
    step(g,3-g.time);
    assert.equal(g.stage,'drop');assert.ok(g.players.every(p=>Math.abs(p.fallAt-3)<1e-8));
    assert.equal(solidAt(g,.5,.5),true);assert.equal(solidAt(g,1.5,1.5),false);
    advance(g,.6);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,[]);
    assert.ok(g.players.every(p=>!p.alive&&p.score===7.5));
  }
});
test('color rush: a matching player wins after the other fall resolves and scores only once',()=>{
  const g=fixture(),[a,b]=g.players;g.tiles.fill(1);g.tiles[tileIndex(g,a.x,a.y)]=0;
  advance(g,3);assert.equal(a.fallAt,null);assert.equal(b.fallAt,3);assert.equal(g.phase,'playing');
  advance(g,.6);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,[a.id]);
  assert.equal(a.score,10);assert.equal(b.score,5);
  const settled=JSON.stringify(g);step(g,.05,{p0:{x:1}});assert.equal(JSON.stringify(g),settled);
});
test('color rush: late movement or jumping cannot rescue a player once the wrong tile drops',()=>{
  const g=fixture(),[p]=g.players;g.tiles.fill(0);g.tiles[tileIndex(g,p.x,p.y)]=1;
  advance(g,3);const x=p.x;advance(g,.3,{p0:{x:1,jump:true,dash:true,interact:true}});
  assert.equal(p.x,x);assert.equal(p.jump,0);assert.equal(p.fallAt,3);
});
test('color rush: colors return between cues and the floor re-lays each round while the palette grows',()=>{
  const g=fixture();
  const shelter=()=>{
    const safe=g.tiles.flatMap((color,i)=>color===g.target?[i]:[]);
    g.players.forEach((p,i)=>{p.x=safe[i]%g.cols+.5;p.y=Math.floor(safe[i]/g.cols)+.5;});
  };
  for(let round=1;round<=4;round++){
    assert.equal(g.round,round);shelter();
    // One board per round for the first five rounds (the palette grows by two).
    assert.equal(g.boardVersion,round);
    assert.equal(new Set(g.tiles).size,paletteSize(round));
    advance(g,g.stageEndsAt-g.time);assert.equal(g.stage,'drop');
    const wrong=g.tiles.findIndex(c=>c!==g.target);assert.equal(solidAt(g,wrong%g.cols+.5,Math.floor(wrong/g.cols)+.5),false);
    advance(g,g.dropTime);assert.equal(g.stage,'recover');
    assert.equal(solidAt(g,wrong%g.cols+.5,Math.floor(wrong/g.cols)+.5),false,'holes remain open during recovery');
    const oldTarget=g.target;advance(g,g.recoverTime);
    assert.equal(g.target===oldTarget,false,'next cue changes the target color');
  }
  assert.equal(g.round,5);assert.equal(g.stage,'cue');assert.ok(Math.abs(g.stageEndsAt-g.time-3)<1e-9);
});
test('color rush: occupied cells and neighboring body hitboxes block entry, even during jump input',()=>{
  const g=fixture(),[p,q]=g.players;p.x=1.5;p.y=1.5;q.x=2.8;q.y=1.8;
  assert.equal(blockedByPlayer(g,p,2.01,1.1),true,'the whole occupied tile is reserved');
  assert.equal(blockedByPlayer(g,p,1.99,1.8),false);
  q.x=2.1;q.y=1.5;assert.equal(blockedByPlayer(g,p,1.9,1.5),true,'bodies cannot overlap across tile boundaries');
  q.x=2.5;
  advance(g,.5,{p0:{x:1,jump:true}});
  assert.ok(p.x<2);assert.notEqual(tileIndex(g,p.x,p.y),tileIndex(g,q.x,q.y));
  advance(g,.3,{p1:{y:-1}});advance(g,.2,{p0:{x:1}});
  assert.equal(tileIndex(g,p.x,p.y),g.cols+2,'tile becomes available after its occupant leaves');
});
test('color rush: simultaneous attempts can claim an empty cell only once, without swapping or diagonal tunneling',()=>{
  const g=fixture(3),[a,b,c]=g.players;a.x=1.8;a.y=1.5;b.x=3.2;b.y=1.5;c.x=2.5;c.y=2.5;
  advance(g,.25,{p0:{x:1},p1:{x:-1},p2:{y:-1}});
  assert.equal(new Set(occupied(g)).size,3);assert.equal(occupied(g).filter(i=>i===g.cols+2).length,1);
  const h=fixture(),[p,q]=h.players;p.x=1.5;p.y=1.5;q.x=2.5;q.y=1.5;
  advance(h,.3,{p0:{x:1},p1:{x:-1}});assert.ok(p.x<2&&q.x>=2);
});
test('color rush: keyboard, unit joystick and diagonal movement have the same speed; dash/jump do not add speed',()=>{
  for(const vector of [{x:1,y:0},{x:1,y:1},{x:Math.SQRT1_2,y:Math.SQRT1_2},{x:9,y:9}]){
    const g=fixture(),p=g.players[0];p.x=3.5;p.y=3.5;
    step(g,.05,{p0:{...vector,jump:true,dash:true}});
    assert.ok(Math.abs(Math.hypot(p.x-3.5,p.y-3.5)-g.speed*.05)<1e-9);assert.equal(p.jump,0);
  }
});
test('color rush: off-board falls release the tile and cannot be controlled or rescued by floor restoration',()=>{
  const g=fixture(),[p,q]=g.players;p.x=.02;p.y=1.5;q.x=1.5;q.y=1.5;
  step(g,.05,{p0:{x:-1}});assert.ok(p.fallAt!==null);
  assert.equal(blockedByPlayer(g,q,p.x,p.y),false);
  const x=p.x;advance(g,.6,{p0:{x:1}});assert.equal(p.alive,false);assert.equal(p.x,x);
});
test('color rush: bots use real movement and share exclusive cells throughout multiple rounds',()=>{
  const g=createGame(Array.from({length:4},(_,i)=>createPlayer('p'+i,'Bot '+i,true)));
  for(let i=0;i<450&&g.phase!=='ended';i++){
    const before=g.players.map(p=>({x:p.x,y:p.y}));step(g,.05);
    assert.equal(new Set(occupied(g)).size,occupied(g).length);
    g.players.forEach((p,j)=>assert.ok(Math.hypot(p.x-before[j].x,p.y-before[j].y)<=RULES.speed*.05+1e-8,'bots never teleport onto safe tiles'));
  }
  assert.ok(g.round>=2||g.phase==='ended');
});

test('color rush: every round loses one safe tile and round 15 settles to at most one winner',()=>{
  const g=createGame([createPlayer('p0','A'),createPlayer('p1','B')]);advance(g,3);
  let layout=[...g.tiles];
  for(let round=1;round<=15;round++){
    assert.equal(g.round,round);assert.equal(g.stage,'cue');
    assert.equal(g.safeCount,16-round);
    assert.equal(g.tiles.filter(c=>c===g.target).length,16-round);
    const relayout=[1,2,3,4,5,6,9,12,15];
    assert.equal(g.boardVersion,relayout.filter(r=>r<=round).length);
    if(relayout.includes(round))layout=[...g.tiles];else assert.deepEqual(g.tiles,layout,'no recoloring inside a batch');
    const safe=g.tiles.flatMap((color,i)=>color===g.target?[i]:[]);
    const wrong=g.tiles.findIndex(color=>color!==g.target);
    g.players.forEach((p,i)=>{const cell=safe[i]??wrong;p.x=cell%g.cols+.5;p.y=Math.floor(cell/g.cols)+.5;});
    advance(g,g.stageEndsAt-g.time);
    assert.equal(g.stage,'drop');
    const solid=g.tiles.filter((_,i)=>solidAt(g,i%g.cols+.5,Math.floor(i/g.cols)+.5));
    assert.equal(solid.length,16-round);
    if(round===15){
      advance(g,.6);assert.equal(g.phase,'ended');assert.deepEqual(g.winners,['p0']);
      assert.equal(g.players[0].score,10);assert.equal(g.players[1].score,5);
      const settled=JSON.stringify(g);advance(g,2);assert.equal(JSON.stringify(g),settled);
    }else{advance(g,g.dropTime+g.recoverTime);assert.equal(g.phase,'playing');}
  }
});

test('color rush: every planned cue has a central safe tile reachable from any corner in three seconds',()=>{
  for(let sample=0;sample<10;sample++)for(const n of [2,3,4,5,6,7,8])for(const start of [1,4,7,10,13]){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));
    if(start>1){g.phase='playing';g.stage='recover';g.round=start-1;g.time=0;g.stageEndsAt=.01;step(g,.01);}
    const cx=Math.floor(g.cols/2),cy=Math.floor(g.rows/2);
    assert.equal(new Set(g.tiles).size,paletteForRound(start).length);
    g.roundTargets.forEach((color,offset)=>{
      const cells=g.tiles.flatMap((c,i)=>c===color?[i]:[]);
      assert.equal(cells.length,safeCountForRound(start+offset));
      const center=cells.find(i=>Math.abs(i%g.cols-cx)<=1&&Math.abs(Math.floor(i/g.cols)-cy)<=1);
      assert.notEqual(center,undefined,'central anchor was not consumed by another target');
      for(const [x,y] of [[.5,.5],[g.cols-.5,.5],[.5,g.rows-.5],[g.cols-.5,g.rows-.5]]){
        assert.ok(Math.min(...cells.map(cell=>Math.hypot(x-(cell%g.cols+.5),y-(Math.floor(cell/g.cols)+.5))))<g.speed*g.cueTime,'available movement time covers the distance');
      }
      if(cells.length<=3)assert.ok(cells.every(i=>Math.abs(i%g.cols-cx)<=1&&Math.abs(Math.floor(i/g.cols)-cy)<=1),'scarce final tiles stay in the contestable central area');
    });
  }
});

test('color rush: round 15 waits for a late fall to finish instead of freezing an alive falling player',()=>{
  const g=fixture(),[p,q]=g.players;g.round=15;g.tiles.fill(1);
  p.x=5.99;p.y=4.5;q.x=8.5;q.y=6.5;g.tiles[tileIndex(g,p.x,p.y)]=0;g.safeCount=1;
  advance(g,3);advance(g,.4);step(g,.05,{p0:{x:1}});
  assert.ok(p.fallAt>3,'last safe player stepped into the void after the initial drop');
  advance(g,.4);assert.equal(g.phase,'playing','the final drop must not skip a pending fall');
  assert.equal(p.alive,true);assert.equal(q.alive,false);
  advance(g,.2);assert.equal(g.phase,'ended');assert.ok(g.players.every(player=>!player.alive));
  assert.deepEqual(g.winners,['p0']);assert.equal(g.players[0].place,1);assert.equal(g.round,15);
});

test('color rush: three countdown tones follow cue seconds and stay silent outside the cue',()=>{
  const g=fixture();
  for(const [time,beat] of [[0,3],[.99,3],[1,2],[1.99,2],[2,1],[2.99,1],[3,null]]){g.time=time;assert.equal(countdownBeat(g),beat);}
  g.time=0;
  for(const stage of ['drop','recover']){g.stage=stage;assert.equal(countdownBeat(g),null);}
  g.stage='cue';
  for(const phase of ['preview','countdown','ended']){g.phase=phase;assert.equal(countdownBeat(g),null);}
  g.phase='playing';g.round=2;g.time=5.05;g.stageEndsAt=8.05;assert.equal(countdownBeat(g),3,'new round starts its own three tones');
});

test('color rush: survivors get a full 1.5 seconds after a fall, then the floor and new cue return atomically',()=>{
  const g=fixture(3),[p,q,r]=g.players;g.tiles.fill(0);const wrong=tileIndex(g,p.x,p.y);g.tiles[wrong]=1;
  advance(g,3);advance(g,g.fallTime-.01);assert.equal(p.alive,true);assert.equal(g.stage,'drop');
  step(g,.01);assert.equal(p.alive,false);assert.equal(g.stage,'recover');
  assert.ok(Math.abs(g.stageStartedAt-3-g.fallTime)<1e-9);
  assert.ok(Math.abs(g.stageEndsAt-g.time-1.5)<1e-9);
  const board=[...g.tiles],target=g.target,version=g.boardVersion,position=[q.x,q.y,r.x,r.y];
  advance(g,1.49,{p1:{x:1},p2:{y:1}});
  assert.equal(g.stage,'recover');assert.equal(g.round,1);assert.deepEqual(g.tiles,board);
  assert.equal(g.target,target);assert.equal(g.boardVersion,version);assert.equal(solidAt(g,p.x,p.y),false);
  assert.deepEqual([q.x,q.y,r.x,r.y],position,'survivors pause safely instead of drifting into holes');
  step(g,.01);assert.equal(g.stage,'cue');assert.equal(g.round,2);assert.notEqual(g.target,target);
  assert.equal(solidAt(g,p.x,p.y),true);assert.ok(Math.abs(g.stageEndsAt-g.time-3)<1e-9);
});

test('color rush: recovery does not start until the last late fall has finished',()=>{
  const g=fixture(4),[a,b]=g.players;g.tiles.fill(0);g.tiles[tileIndex(g,a.x,a.y)]=1;
  b.x=5.99;b.y=4.5;g.tiles[tileIndex(g,6.5,4.5)]=1;
  advance(g,3);advance(g,.4);step(g,.05,{p1:{x:1}});
  const lastFallEnds=b.fallAt+g.fallTime;
  advance(g,.15);assert.equal(a.alive,false);assert.equal(b.alive,true);assert.equal(g.stage,'drop');
  advance(g,lastFallEnds-g.time);assert.equal(b.alive,false);assert.equal(g.stage,'recover');
  assert.ok(Math.abs(g.stageStartedAt-lastFallEnds)<1e-9);
  assert.ok(Math.abs(g.stageEndsAt-lastFallEnds-1.5)<1e-9);
});

test('color rush: the starting party size fixes the arena size even after players are eliminated',()=>{
  for(const [n,cols,rows] of [[2,11,9],[3,11,9],[4,13,11],[5,13,11],[6,15,13],[7,15,13],[8,17,15]]){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'P'+i)));
    advance(g,3);for(const p of g.players.slice(2)){p.alive=false;p.eliminatedAt=0;}
    step(g,.05);assert.equal(g.cols,cols);assert.equal(g.rows,rows);assert.equal(g.tiles.length,cols*rows);
  }
});

test('color rush: starts at 8 colours and adds two per round up to 18',()=>{
  assert.equal(START_COLORS,8);assert.equal(COLOR_STEP,2);assert.equal(FULL_COLORS,18);
  assert.deepEqual([1,2,3,4,5,6,7,15].map(paletteSize),[8,10,12,14,16,18,18,18]);
  assert.deepEqual(paletteForRound(1),COLOR_ORDER.slice(0,8));
  assert.deepEqual(paletteForRound(6),COLOR_ORDER.slice(0,18));
  assert.equal(new Set(paletteForRound(1)).size,8);
  // Colours join family by family, so the first eight are all distinct hues.
  assert.deepEqual(paletteForRound(1).slice(0,6).map(i=>i%3),[0,0,0,0,0,0]);
  // Boards are re-laid every round while the palette grows, then in batches.
  for(const r of [1,2,3,4,5])assert.deepEqual(batchForRound(r),{base:r,size:1});
  assert.deepEqual(batchForRound(6),{base:6,size:3});
  assert.deepEqual(batchForRound(15),{base:15,size:1});
  assert.equal(needsShuffle(2,1,1),true);assert.equal(needsShuffle(6,5,1),true);
  assert.equal(needsShuffle(7,6,3),false);assert.equal(needsShuffle(9,6,3),true);
  const g=createGame([createPlayer('p0','A'),createPlayer('p1','B')]);
  assert.equal(g.batchBase,1);assert.equal(g.roundTargets.length,1);
  assert.ok(g.tiles.every(c=>paletteForRound(1).includes(c)));
  assert.equal(new Set(g.tiles).size,8,'round one paints exactly eight colours');
});
