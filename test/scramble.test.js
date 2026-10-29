import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,start,step,standings,spectatorView,finishRemaining,cameraInput,assistInteraction,RULES} from '../public/scramble.js';
import {CHECKPOINTS,DECKS,HAZARDS,ASSIST_SWITCHES,deckAt,floorAt,hazardAt} from '../public/scrambleCourse.js';
import {cameraFor,perspectiveView,projectPoint,clipFace,slimeSpritePose,Renderer} from '../public/scrambleRenderer.js';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ≈ ${b}`);
function fixture(n=2){
  const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'Slime '+i,false,i,17)));
  g.phase='playing';g.time=0;g.players[0].y=9;return g;
}
function run(g,seconds,inputs={},hz=60){for(let i=0;i<Math.round(seconds*hz)&&g.phase!=='ended';i++)step(g,1/hz,inputs);}
function place(g,p,x,y=9,extra={}){Object.assign(p,{x,y,z:0,vz:0,grounded:true,groundId:floorAt(x,y,g.time)?.id,lastGrounded:g.time,protectedUntil:-1,spawnShield:false,...extra});}

test('scramble: safe shared start for 2–8 entrants preserves profile and does not mutate roster',()=>{
  for(let n=2;n<=8;n++){
    const roster=Array.from({length:n},(_,i)=>({...createPlayer('p'+i,'Slime '+i,false,i,17),skin:'rainbow',score:12}));
    const before=JSON.stringify(roster),g=createGame(roster);assert.equal(JSON.stringify(roster),before);
    for(const p of g.players){assert.equal(p.x,CHECKPOINTS[0].x);assert.equal(p.checkpoint,0);assert.equal(p.hat,17);assert.equal(p.skin,'rainbow');assert.equal(p.score,12);assert.equal(floorAt(p.x,p.y).id,'start');}
    assert.equal(new Set(g.players.map(p=>p.y)).size,n);
  }
});
test('scramble: ready and countdown accept no movement, jump or manual respawn',()=>{
  const g=fixture();g.phase='ready';g.time=-3;const p=g.players[0],before=[p.x,p.y];
  run(g,1,{p0:{x:1,jump:true,reset:true}});assert.equal(g.time,-3);start(g);
  run(g,2.9,{p0:{x:1,jump:true,reset:true}});assert.equal(g.phase,'countdown');assert.deepEqual([p.x,p.y],before);assert.equal(p.deaths,0);assert.equal(p.jumpSerial,0);
  run(g,.2,{p0:{x:1}});assert.equal(g.phase,'playing');assert.ok(p.x>before[0]);
});
test('scramble: keyboard, diagonals and full joystick use the same constant speed at 30/60/120 FPS',()=>{
  for(const hz of [30,60,120])for(const input of [{x:1},{x:1,y:1},{x:Math.SQRT1_2,y:Math.SQRT1_2}]){
    const g=fixture(),p=g.players[0],x=p.x,y=p.y;run(g,.4,{p0:input},hz);near(Math.hypot(p.x-x,p.y-y),RULES.speed*.4);
  }
  const g=fixture(),[a,b]=g.players;place(g,a,5);place(g,b,5);run(g,.4,{p0:{x:1},p1:{x:1}});near(a.x,b.x);near(a.y,b.y);
});
test('scramble: a timed jump clears a real gap; walking through it falls and retries at the start',()=>{
  const jumper=fixture(),p=jumper.players[0];place(jumper,p,7.3);run(jumper,.42,{p0:{x:1,jump:true}});assert.ok(p.z>1.4);assert.equal(p.grounded,false);
  run(jumper,.48,{p0:{x:1}});assert.equal(p.status,'running');assert.equal(p.grounded,true);assert.equal(floorAt(p.x,p.y,jumper.time).id,'jump1');assert.equal(p.deaths,0);
  const walker=fixture(),w=walker.players[0];place(walker,w,7.5);run(walker,.3,{p0:{x:1}});assert.equal(w.status,'falling');assert.equal(w.deaths,1);run(walker,1.1);assert.equal(w.status,'running');near(w.x,CHECKPOINTS[0].x);
});
test('scramble: held jump fires once, releasing permits another jump and cancel clears input buffers',()=>{
  const g=fixture(),p=g.players[0];run(g,2,{p0:{jump:true}});assert.equal(p.jumpSerial,1);assert.equal(p.grounded,true);
  step(g,1/60);step(g,1/60,{p0:{jump:true}});assert.equal(p.jumpSerial,2);step(g,1/60,{p0:{cancel:true}});assert.equal(p.jumpHeld,false);assert.ok(p.jumpBufferedUntil<0);
});
test('scramble: coyote time and landing buffer rescue a near-edge jump without unlimited air jumps',()=>{
  const g=fixture(),p=g.players[0];place(g,p,7.98);run(g,.05,{p0:{x:1}});assert.equal(p.grounded,false);step(g,1/60,{p0:{x:1,jump:true}});assert.equal(p.jumpSerial,1);assert.ok(p.z>0);
  step(g,1/60);step(g,1/60,{p0:{jump:true}});assert.equal(p.jumpSerial,1);
  const b=fixture(),q=b.players[0];b.time=3;place(b,q,5,9,{z:.02,vz:-1,grounded:false,lastGrounded:2});
  step(b,1/60,{p0:{jump:true}});step(b,1/60,{p0:{jump:true}});assert.equal(q.jumpSerial,1);assert.ok(q.z>0);
});
test('scramble: each of the four trials retries at its saved safe flag after one second',()=>{
  for(let cp=0;cp<4;cp++){
    const g=fixture(8),p=g.players[0];p.checkpoint=cp;place(g,p,CHECKPOINTS[cp].x);step(g,1/120,{p0:{reset:true}});
    assert.equal(p.status,'falling');run(g,.9);assert.equal(p.status,'falling');run(g,.15);assert.equal(p.status,'running');assert.equal(p.checkpoint,cp);near(p.x,CHECKPOINTS[cp].x);assert.equal(p.groundId,CHECKPOINTS[cp].deck);assert.ok(p.protectedUntil>g.time);
    const safe=floorAt(p.x,p.y,g.time);assert.ok(p.y-safe.y>.6&&safe.y+safe.h-p.y>.6,'even an eight-player edge slot leaves room to retry');
  }
});
test('scramble: checkpoint flags activate in order and cannot be skipped by bypassing earlier flags',()=>{
  const g=fixture(),p=g.players[0];place(g,p,CHECKPOINTS[2].x);step(g,1/60);assert.equal(p.checkpoint,0);
  for(let cp=1;cp<4;cp++){place(g,p,CHECKPOINTS[cp].x-.01);step(g,1/60,{p0:{x:1}});assert.equal(p.checkpoint,cp);assert.ok(g.events.some(e=>e.type==='checkpoint'));}
});
test('scramble: a moving platform carries grounded slimes but cannot carry an airborne slime',()=>{
  const g=fixture(),p=g.players[0],spec=DECKS.find(d=>d.id==='lift1');g.time=1;const d=deckAt(spec,g.time);place(g,p,d.x+2,d.y+2);const x=p.x;
  run(g,.2);near(p.x-x,deckAt(spec,1.2).x-d.x);assert.equal(p.status,'running');
  const air=fixture(),q=air.players[0];air.time=1;place(air,q,d.x+2,d.y+2,{z:1,vz:1,grounded:false,lastGrounded:0});const ax=q.x;run(air,.2);near(q.x,ax);
});
test('scramble: conveyor movement affects feet on the belt, with no hidden airborne force',()=>{
  const g=fixture(),p=g.players[0];place(g,p,100,8);run(g,.3);near(p.y,8+2*.3);
  const air=fixture(),q=air.players[0];place(air,q,100,8,{z:1,vz:2,grounded:false,lastGrounded:-1});run(air,.2);near(q.y,8);
});
test('scramble: pendulums knock back even a jumping slime and use a short impact immunity',()=>{
  const g=fixture(),p=g.players[0];place(g,p,40,9,{z:1.4,vz:1,grounded:false,lastGrounded:-1});step(g,1/120);
  assert.equal(p.hitSerial,1);assert.ok(p.knockY>9);assert.equal(p.status,'running');step(g,1/120);assert.equal(p.hitSerial,1);
});
test('scramble: low sweepers can be jumped, while warning punches do not yet collide',()=>{
  const low=fixture(),high=fixture();place(low,low.players[0],121);place(high,high.players[0],121,9,{z:1.4,vz:1,grounded:false,lastGrounded:-1});
  step(low,1/120);step(high,1/120);assert.equal(low.players[0].hitSerial,1);assert.equal(high.players[0].hitSerial,0);
  const punch=HAZARDS.find(h=>h.id==='punch3');
  const warning=fixture(),p=warning.players[0];place(warning,p,punch.x,punch.y+.45);step(warning,1/120);assert.equal(hazardAt(punch,warning.time).mode,'warning');assert.equal(p.hitSerial,0);
  const active=fixture(),q=active.players[0];active.time=.4;place(active,q,punch.x,hazardAt(punch,active.time).y);step(active,1/120);assert.equal(q.hitSerial,1);
});
test('scramble: flip pads warn while still solid, then open on the shared trap clock',()=>{
  const flip=DECKS.find(d=>d.id==='flip1'),x=flip.x+flip.w/2;assert.equal(deckAt(flip,3.8).mode,'warning');assert.equal(floorAt(x,9,3.8)?.id,'flip1');assert.equal(deckAt(flip,4.8).mode,'open');assert.equal(floorAt(x,9,4.8),null);
  const g=fixture(),p=g.players[0];g.time=4.7;place(g,p,x);run(g,.2);assert.equal(p.status,'falling');
});
test('scramble: spawn shield ends on leaving the checkpoint island and does not bypass the next trap',()=>{
  const g=fixture(),p=g.players[0];p.checkpoint=1;place(g,p,37.39,9,{spawnShield:true,protectedUntil:100});step(g,1/60,{p0:{x:1}});assert.equal(p.spawnShield,false);assert.ok(p.protectedUntil<=g.time);
  const hammer=HAZARDS.find(h=>h.id==='hammer1');place(g,p,hammer.x,hazardAt(hammer,g.time).y);step(g,1/120);assert.equal(p.hitSerial,1);
});
test('scramble: first finish starts a 20-second spectator window; late finishes cap at the 3-minute limit',()=>{
  for(const time of [12,179.8]){
    const g=fixture(),p=g.players[0];g.time=time;p.checkpoint=3;place(g,p,CHECKPOINTS[4].x-.01);step(g,1/60,{p0:{x:1}});
    assert.equal(p.status,'finished');assert.equal(p.checkpoint,4);assert.ok(p.finishTime>time);assert.equal(spectatorView(g,p.id).active,true);assert.equal(spectatorView(g,'p1').active,false);
    const deadline=Math.min(180,p.finishTime+20);near(finishRemaining(g),deadline-g.time);run(g,21);assert.equal(g.phase,'ended');near(g.time,deadline);assert.equal(g.winners[0],p.id);const score=p.score;step(g,1);assert.equal(p.score,score);
  }
});
test('scramble: timeout ranks finishers by time, then unfinished runners by checkpoint and current progress',()=>{
  const g=fixture(5),[a,b,c,d,e]=g.players;
  Object.assign(a,{finishTime:80,status:'finished',checkpoint:4,progress:4});Object.assign(b,{finishTime:70,status:'finished',checkpoint:4,progress:4});
  Object.assign(c,{checkpoint:2,progress:2.2});Object.assign(d,{checkpoint:2,progress:2.8});Object.assign(e,{checkpoint:1,progress:1.9});
  assert.deepEqual(standings(g).map(p=>p.id),['p1','p0','p3','p2','p4']);g.firstFinishAt=70;g.time=90;step(g,1/60);assert.equal(g.phase,'ended');assert.equal(g.players[1].place,1);
  const timed=fixture();timed.time=179.99;step(timed,1/60);assert.equal(timed.endReason,'time');near(timed.time,180);
});
test('scramble: finishing enables free spectator switching; falling keeps the runner camera for their quick retry',()=>{
  const g=fixture(4),p=g.players[0];p.status='falling';assert.equal(spectatorView(g,p.id).active,false);
  p.finishTime=10;p.status='finished';const v=spectatorView(g,p.id);assert.notEqual(v.target.id,p.id);assert.notEqual(spectatorView(g,p.id,v.target.id,1).target.id,v.target.id);
  g.phase='ended';assert.equal(spectatorView(g,p.id).active,false);
});
test('scramble: camera follows forward and resets to the safe flag after respawn on desktop and landscape phone',()=>{
  const g=fixture(),p=g.players[0];
  for(const [w,h] of [[1280,500],[852,240]]){
    const camera=cameraFor(g,p.id,w,h);near(camera.x,p.x);near(camera.y,p.y);p.x+=4;const moved=cameraFor(g,p.id,w,h,null,camera,1/60);assert.ok(moved.x>camera.x&&moved.x<p.x);
    p.x=CHECKPOINTS[0].x;p.respawnSerial++;const respawned=cameraFor(g,p.id,w,h,null,moved,1/60);near(respawned.x,p.x);near(respawned.y,p.y);
  }
});
test('scramble: challenging 2/4/8 races remain finishable through normal controls, with real failures and retries',()=>{
  for(const n of [2,4,8]){
    const g=createGame(Array.from({length:n},(_,i)=>createPlayer('p'+i,'Bot '+i,true,i)));start(g);run(g,180);
    assert.equal(g.phase,'ended');assert.equal(g.endReason,'finish');assert.ok(g.firstFinishAt>40);
    const finishers=g.players.filter(p=>p.finishTime!==null);assert.ok(finishers.length>0);
    for(const p of finishers){assert.equal(p.checkpoint,4);assert.ok(p.jumpSerial>=12);assert.ok(p.finishTime>(CHECKPOINTS[4].x-CHECKPOINTS[0].x)/RULES.speed);}
    assert.ok(g.players.every(p=>p.checkpoint>=1));assert.ok(g.players.some(p=>p.deaths>0));
  }
});

test('scramble third-person: forward/back/strafe and diagonals follow the same camera axes on keyboard and stick',()=>{
  assert.deepEqual(cameraInput({x:0,y:-1}),{x:1,y:0});
  assert.deepEqual(cameraInput({x:1,y:0}),{x:-0,y:1});
  assert.deepEqual(cameraInput({x:-1,y:0}),{x:-0,y:-1});
  for(const input of [{x:1,y:-1},{x:Math.SQRT1_2,y:-Math.SQRT1_2}])near(Math.hypot(...Object.values(cameraInput(input))),1);
  const g=fixture(),p=g.players[0],before=p.x;run(g,.3,{p0:cameraInput({x:0,y:-1})});assert.ok(p.x>before);near(p.y,9);
  const x=p.x;run(g,.2,{p0:cameraInput({x:1,y:0})});near(p.x,x);assert.ok(p.y>9);assert.ok(p.heading>1,'model turns with input, camera remains course aligned');
});
test('scramble third-person: the camera stays behind the feet, depth shrinks platforms, and jumps lift the model without tilting the camera',()=>{
  const g=fixture(),p=g.players[0];
  for(const [w,h] of [[1280,500],[852,253]]){
    const camera=cameraFor(g,p.id,w,h),view=perspectiveView(camera,w,h),feet=projectPoint(view,p.x,p.y),head=projectPoint(view,p.x,p.y,1),next=projectPoint(view,p.x+5,p.y);
    assert.ok(view.x<p.x-6&&view.height>3);near(feet.x,w/2);assert.ok(feet.y>h*.7&&feet.y<h*.8);assert.ok(head.y<feet.y);assert.ok(next.y<feet.y&&next.scale<feet.scale);
    const lower={...view,height:3.8,horizon:h*.21},oldFeet=projectPoint(lower,p.x,p.y),oldNext=projectPoint(lower,p.x+5,p.y);
    assert.ok(view.height>lower.height+.5,'raised chase eye reveals more of the landings');
    assert.ok(next.y<oldNext.y-h*.04);assert.ok(Math.abs(feet.y-oldFeet.y)<h*.02,'keep the close lower-screen framing');near(feet.scale,oldFeet.scale);
    assert.ok(projectPoint(view,p.x,p.y+1).x>feet.x);assert.ok(projectPoint(view,p.x,p.y-1).x<feet.x);
    p.z=1.5;const airborne=cameraFor(g,p.id,w,h);assert.equal(airborne.y,camera.y);assert.equal(perspectiveView(airborne,w,h).height,view.height);assert.ok(projectPoint(view,p.x,p.y,p.z).y<head.y);
  }
});
test('scramble third-person: near/far clipping never projects geometry behind the camera or divides by zero',()=>{
  const view={x:0,y:0,height:3.8,w:852,h:253,focal:250,horizon:50,near:.45,far:64};
  assert.equal(projectPoint(view,-1,0),null);assert.equal(projectPoint(view,65,0),null);
  const face=[{x:-1,y:-1,z:0},{x:2,y:-1,z:0},{x:2,y:1,z:0},{x:-1,y:1,z:0}],clipped=clipFace(face,view);
  assert.equal(clipped.length,4);for(const p of clipped){assert.ok(p.x>=view.near-1e-7);const point=projectPoint(view,p.x,p.y,p.z);assert.ok(point&&Number.isFinite(point.x)&&Number.isFinite(point.y));}
  assert.deepEqual(clipFace(face.map(p=>({...p,x:p.x-10})),view),[]);
});
test('scramble hard course: small staggered islands, four flip pads, narrow bridges and varied trap types have reachable safe checkpoints',()=>{
  for(const id of ['jump1','jump2','jump3','jump4','lift1','lift2','lift3','flip1','flip2','flip3','flip4']){
    const d=DECKS.find(d=>d.id===id);assert.ok(d.w*d.h<=10.3,`${id} is a precision landing`);
  }
  for(const d of DECKS.filter(d=>d.id.startsWith('bridge')||d.id==='finalBridge'))assert.ok(d.h<=2.2);
  assert.equal(HAZARDS.length,17,'variety replaces repeated slots, without adding trap density');assert.equal(new Set(HAZARDS.map(h=>h.kind)).size,7);assert.equal(DECKS.filter(d=>d.kind==='flip').length,4);
  for(const cp of CHECKPOINTS){const floor=floorAt(cp.x,cp.y,50);assert.equal(floor.id,cp.deck);assert.ok(!HAZARDS.some(h=>Math.abs(h.x-cp.x)<1.8),'checkpoint flags have room to retry safely');}
});
test('scramble spikes: warning is safe, extended needles hit grounded feet and jumping above them clears the hazard',()=>{
  const h=HAZARDS.find(h=>h.id==='spikes1');
  const safe=fixture(),a=safe.players[0];place(safe,a,h.x,h.y);step(safe,1/120);assert.equal(hazardAt(h,safe.time).mode,'warning');assert.equal(a.hitSerial,0);
  const ground=fixture(),b=ground.players[0];place(ground,b,h.x,h.y);ground.time=.4;step(ground,1/120);assert.equal(b.hitSerial,1);
  const air=fixture(),c=air.players[0];place(air,c,h.x,h.y,{z:1.4,vz:1,grounded:false,lastGrounded:-1});air.time=.4;step(air,1/120);assert.equal(c.hitSerial,0);
});
test('scramble renderer: every trial and viewport draws finite, bounded perspective geometry without touching physics',()=>{
  let draws=0;const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})}, {get:(object,key)=>key in object?object[key]:(...args)=>{if(['moveTo','lineTo','fillRect','drawImage','translate'].includes(key)){for(const n of args.filter(v=>typeof v==='number'))assert.ok(Number.isFinite(n),String(key));draws++;}},set:(o,k,v)=>{o[k]=v;return true;}});
  for(const [width,height] of [[1280,500],[852,253]])for(let cp=0;cp<4;cp++){
    const g=fixture(8);g.time=26.4;for(const [i,p] of g.players.entries()){p.hat=0;p.checkpoint=cp;place(g,p,CHECKPOINTS[cp].x+i*.4,9+(i%3-1)*.4);}
    const before=JSON.stringify(g),renderer=new Renderer({getContext:()=>context,clientWidth:width,clientHeight:height,width,height});renderer.draw(g,'p0',30);
    assert.equal(JSON.stringify(g),before);assert.ok(renderer.faceCount>70&&renderer.faceCount<6000,`bounded visible scene: ${renderer.faceCount}`);
  }
  assert.ok(draws>1000);
});

test('scramble original slime: perspective keeps the shared pixel sprite uniformly scaled and planted on its feet',()=>{
  const g=fixture(),p=g.players[0],view=perspectiveView(cameraFor(g,p.id,1280,500),1280,500);
  const grounded=slimeSpritePose(view,p,g);near(grounded.y+4*grounded.scale,grounded.feetY);near(grounded.scale*18,projectPoint(view,p.x,p.y).scale*1.05);
  p.heading=Math.PI/2;near(slimeSpritePose(view,p,g).scale,grounded.scale);p.heading=-Math.PI/2;assert.equal(slimeSpritePose(view,p,g).face,-1);
  p.z=1.2;p.grounded=false;const air=slimeSpritePose(view,p,g);assert.equal(air.walk,-1);near(air.scale,grounded.scale);assert.ok(air.feetY<grounded.feetY);
  p.status='falling';p.fallZ=p.z;p.fallAt=0;g.time=.5;const falling=slimeSpritePose(view,p,g);assert.ok(falling.scale<air.scale&&falling.alpha<1);near(falling.y+4*falling.scale,falling.feetY);
  g.time=1;assert.equal(slimeSpritePose(view,p,g),null);
});
test('scramble original slime: shared eyes, flowing rainbow and attached hat render together, without a closer player ghosting over them',()=>{
  const originalImage=globalThis.Image,scales=[],images=[],colors=[];let gradients=0;
  globalThis.Image=class{constructor(){this.complete=true;this.naturalWidth=64;}};
  const c=new Proxy({createLinearGradient(){gradients++;return {addColorStop(){}};},scale(x,y){scales.push([x,y]);},drawImage(image,...args){images.push({image,args});},fillRect(){colors.push(c.fillStyle);}}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>{o[k]=v;return true;}});
  try{
    const g=fixture(),p=g.players[0],q=g.players[1];p.skin='rainbow';q.hat=0;place(g,p,5);place(g,q,4.8);
    const before=JSON.stringify(g),r=new Renderer({getContext:()=>c,clientWidth:1280,clientHeight:500,width:1280,height:500});r.draw(g,p.id,10);
    assert.equal(JSON.stringify(g),before);assert.deepEqual(scales.length,1,'only the followed sprite is drawn when a nearer runner overlaps it');assert.ok(scales.every(([x,y])=>x===y),'no nonuniform model stretching');
    assert.ok(colors.includes('#182c32'),'the original outlined eyes stay visible while moving forward');assert.ok(gradients>=2,'sky plus the shared smoothly flowing rainbow fill');
    assert.ok(images.some(({image,args})=>image.src==='/accessories/hat17.webp'&&args.length===4),'headwear is rendered inside the original sprite transform');
  }finally{if(originalImage===undefined)delete globalThis.Image;else globalThis.Image=originalImage;}
});

test('scramble rows: raised needles cover both sides of each pad, with the same jump clearance',()=>{
  for(const h of HAZARDS.filter(h=>h.kind==='spikes'))for(const side of [-1,1]){
    const g=fixture(),p=g.players[0];g.time=1.12-h.phase;if(g.time<0)g.time+=h.period;
    place(g,p,h.x,h.y+side*(h.length/2-.2));step(g,1/120);assert.equal(p.hitSerial,1,h.id+' side '+side);
    const air=fixture(),q=air.players[0];air.time=g.time;place(air,q,h.x,h.y+side*(h.length/2-.2),{z:1.2,vz:1,grounded:false,lastGrounded:-1});step(air,1/120);assert.equal(q.hitSerial,0);
  }
});
test('scramble new traps: wall warns safely, roller can be jumped and raised press allows passing underneath',()=>{
  const wall=HAZARDS.find(h=>h.kind==='slider');
  const safe=fixture();place(safe,safe.players[0],wall.x,9);step(safe,1/120);assert.equal(safe.players[0].hitSerial,0);
  const push=fixture();push.time=.65;place(push,push.players[0],wall.x,9);step(push,1/120);assert.equal(push.players[0].hitSerial,1);assert.ok(push.players[0].knockY>0);
  const roller=HAZARDS.find(h=>h.kind==='roller');
  for(const [z,hits] of [[0,1],[1.3,0]]){const g=fixture();place(g,g.players[0],hazardAt(roller,0).x,9,{z,grounded:z===0,vz:z?1:0,lastGrounded:-1});step(g,1/120);assert.equal(g.players[0].hitSerial,hits);}
  const press=HAZARDS.find(h=>h.kind==='crusher');
  for(const [age,hits] of [[.5,0],[1.15,1],[2.3,0]]){const g=fixture();g.time=age-press.phase;place(g,g.players[0],press.x,9);step(g,1/120);assert.equal(g.players[0].hitSerial,hits);assert.equal(g.players[0].status,'running','impact is knockback, not instant elimination');}
});
test('scramble bells: checkpoint/range/ground gates, one shared cooldown, no held-key repeat and independent round state',()=>{
  const g=fixture(),[p,q]=g.players,b=ASSIST_SWITCHES[0];place(g,p,b.x,b.y);assert.equal(assistInteraction(g,p),null);
  p.checkpoint=1;place(g,p,b.x+2,b.y);assert.equal(assistInteraction(g,p),null);place(g,p,b.x,b.y,{grounded:false,z:1});assert.equal(assistInteraction(g,p),null);
  place(g,p,b.x,b.y);q.checkpoint=1;place(g,q,b.x,b.y);assert.equal(assistInteraction(g,p).ready,true);
  step(g,1/60,{p0:{interact:true},p1:{interact:true}});const s=g.assists[0];assert.equal(s.serial,1);assert.equal(s.by,p.id);near(s.until-s.pressedAt,2.2);near(s.readyAt-s.pressedAt,10);assert.equal(assistInteraction(g,q).ready,false);
  run(g,10.1,{p0:{interact:true}});assert.equal(s.serial,1,'holding F never rings again');assert.equal(assistInteraction(g,p).ready,true);
  step(g,1/60);step(g,1/60,{p0:{interact:true}});assert.equal(s.serial,2);assert.equal(g.events.filter(e=>e.type==='help').length,1);
  const fresh=fixture();assert.equal(fresh.assists[0].serial,0);assert.equal(fresh.assists[0].readyAt,0);assert.notEqual(fresh.assists[0],s);
});
test('scramble bells: targeted hazards visibly park and cannot hit; restore warning precedes original shared phase',()=>{
  const g=fixture(),p=g.players[0],bell=ASSIST_SWITCHES[1];p.checkpoint=2;place(g,p,bell.x,bell.y);step(g,1/60,{p0:{interact:true}});
  const state=g.assists[1],spec=HAZARDS.find(h=>h.id==='hammer4'),original=hazardAt(spec,g.time);
  place(g,p,spec.x,original.y);step(g,1/120);assert.equal(p.hitSerial,0);assert.equal(hazardAt(spec,g.time,g.assists).harmless,true);
  assert.equal(hazardAt(spec,state.until+.1,g.assists).mode,'warning');assert.equal(hazardAt(spec,state.until+.1,g.assists).harmless,true);
  const after=state.until+bell.recovery+.01;assert.deepEqual(hazardAt(spec,after,g.assists),hazardAt(spec,after));
  const other=HAZARDS.find(h=>h.id==='hammer2');assert.deepEqual(hazardAt(other,g.time,g.assists),hazardAt(other,g.time),'a bell never disables the whole course');
});
