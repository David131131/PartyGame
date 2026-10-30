// Scripted controls on the real game engines. Only opening practice positions
// are staged; movement, pickups, passes, impacts, falls and scoring are simulated.
import * as sky from '../public/engine.js';
import * as potato from '../public/potato.js';
import * as color from '../public/colorRush.js';
import * as coin from '../public/coin.js';
import * as laser from '../public/laser.js';
import * as rally from '../public/rally.js';
import * as sumo from '../public/sumo.js';
import * as scramble from '../public/scramble.js';
import {lineClear,pathTo,walkableAt} from '../public/coinMap.js';
import {floorAt} from '../public/scrambleCourse.js';
export const INTRO_GAMES=['skywalker','potato','colorrush','coin','laser','rally','sumo','scramble'];
export const CLIP_SECONDS=5;
function seeded(make){const original=Math.random;let seed=48193;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};try{return make();}finally{Math.random=original;}}
const roster=(e,n=2)=>Array.from({length:n},(_,i)=>e.createPlayer(i?'rival'+i:'me',i?'JELLY '+i:'YOU',false,i?3+i:0));
function toward(p,target,tolerance=.08){const x=target.x-p.x,y=target.y-p.y,d=Math.hypot(x,y);return d<=tolerance?{}:{x:x/d,y:y/d};}
function route(p,points,memory){while(memory.i<points.length&&Math.hypot(p.x-points[memory.i][0],p.y-points[memory.i][1])<.12)memory.i++;return memory.i<points.length?toward(p,{x:points[memory.i][0],y:points[memory.i][1]}):{};}
function jumpBeam(g,p){let soon=Infinity,next=null;for(const b of g.lasers){const t=(b.x-p.x)/b.speed+Math.max(0,(b.moveAt??0)-g.time);if(t>=0&&t<soon){soon=t;next=b;}}const lead=g.jumpDuration/2-(next?.burstIndex===0?next.burstGap/2:0);return {jump:p.jump<1e-8&&soon<lead};}
export function createIntroScene(id){
 let engine,g,controls,caption,verify;const metrics={};
 if(id==='skywalker'){
  engine=sky;g=engine.createGame(roster(engine));Object.assign(g.players[0],{x:5.5,y:5.5});Object.assign(g.players[1],{x:6.5,y:4.5});
  const a={i:0},b={i:0};controls=t=>({me:route(g.players[0],[[9.5,5.5],[9.5,8.5],[6.5,8.5],[6.5,10.5],[11.5,10.5]],a),rival1:t<3?route(g.players[1],[[10.5,4.5],[10.5,7.5],[7.5,7.5]],b):{}});
  caption=t=>t<1.2?'KEEP MOVING':t<3.8?'TILES FALL BEHIND YOU':'LAST SLIME STANDING';
  verify=()=>({moving:g.players[0].x>6,collapsed:g.tiles.filter(v=>v!==null&&v<g.time).length,heroAlive:g.players[0].alive,rivalFell:!g.players[1].alive});
 }else if(id==='potato'){
  engine=potato;g=engine.createGame(roster(engine,3));g.phase='playing';g.time=16;g.holder='me';g.bombAt=20;
  const x=(g.plateau.x0+g.plateau.x1)/2+.5,y=(g.plateau.y0+g.plateau.y1)/2+.5;
  Object.assign(g.players[0],{x,y,passLock:0});Object.assign(g.players[1],{x:x+2.3,y,passLock:0});
  controls=t=>({me:t<.3?{x:1}:t<.38?{action:true}:t<1?{x:-1}:{},rival1:{},rival2:{x:t<2?.25:0}});
  caption=t=>t<.65?'E · PASS THE BOMB':t<3.6?'GET CLEAR BEFORE ZERO':'THE HOLDER IS OUT';
  verify=()=>({passed:metrics.passed===true,exploded:!g.players[1].alive,heroAlive:g.players[0].alive});
 }else if(id==='colorrush'){
  engine=color;g=seeded(()=>engine.createGame(roster(engine,3)));while(g.phase==='countdown')engine.step(g,1/60);
  const safe=g.tiles.map((v,i)=>v===g.target?i:-1).filter(i=>i>=0),cell=i=>({x:i%g.cols+.5,y:Math.floor(i/g.cols)+.5});
  safe.sort((a,b)=>Math.hypot(cell(a).x-g.cols/2,cell(a).y-g.rows/2)-Math.hypot(cell(b).x-g.cols/2,cell(b).y-g.rows/2));
  const target=cell(safe[0]),other=cell(safe.find(i=>Math.hypot(cell(i).x-target.x,cell(i).y-target.y)>1.4));
  const wrong=g.tiles.map((v,i)=>v!==g.target?i:-1).filter(i=>i>=0).sort((a,b)=>Math.hypot(cell(a).x-target.x,cell(a).y-target.y)-Math.hypot(cell(b).x-target.x,cell(b).y-target.y));
  Object.assign(g.players[0],cell(wrong[0]));Object.assign(g.players[1],cell(wrong.find(i=>Math.hypot(cell(i).x-target.x,cell(i).y-target.y)>2&&Math.hypot(cell(i).x-other.x,cell(i).y-other.y)>1)));Object.assign(g.players[2],other);
  controls=()=>({me:toward(g.players[0],target),rival1:{},rival2:{}});
  caption=t=>t<2.9?'MATCH THE CALLED COLOR':'WRONG COLORS DROP AWAY';
  verify=()=>({matched:g.tiles[color.tileIndex(g,g.players[0].x,g.players[0].y)]===g.target,heroAlive:g.players[0].alive,rivalFell:!g.players[1].alive,dropped:metrics.dropped===true});
 }else if(id==='coin'){
  engine=coin;g=seeded(()=>engine.createGame(roster(engine)));g.time=0;
  const choices=[...g.coins].filter(c=>lineClear(g,c,g.bank)).sort((a,b)=>Math.hypot(a.x-g.bank.x,a.y-g.bank.y)-Math.hypot(b.x-g.bank.x,b.y-g.bank.y));
  const c=choices.find(c=>{const d=Math.hypot(c.x-g.bank.x,c.y-g.bank.y);return walkableAt(g,c.x+(c.x-g.bank.x)/d*.9,c.y+(c.y-g.bank.y)/d*.9);});
  if(!c)throw Error('No real coin with a clear bank route');const distance=Math.hypot(c.x-g.bank.x,c.y-g.bank.y);
  Object.assign(g.players[0],{x:c.x+(c.x-g.bank.x)/distance*.9,y:c.y+(c.y-g.bank.y)/distance*.9});Object.assign(g.players[1],{x:3,y:g.rows-6});
  let dashed=false;controls=()=>{
   const p=g.players[0];if(p.carried>0)metrics.picked=true;
   const target=metrics.picked?g.bank:c,inside=metrics.picked&&Math.hypot(p.x-g.bank.x,p.y-g.bank.y)<g.bankRange-.15;
   const move=inside?{}:toward(p,target,.1);if(metrics.picked&&!dashed&&Math.hypot(move.x||0,move.y||0)>.5){move.dash=true;dashed=true;}return {me:move,rival1:{}};
  };
  caption=t=>!metrics.picked?'COLLECT COINS':g.players[0].bankProgress>0?'HOLD 1.5s TO BANK':g.players[0].banked>0?'COINS BANKED!':'RETURN TO THE SHARED BANK';
  verify=()=>({picked:metrics.picked===true,banked:g.players[0].banked,carried:g.players[0].carried,depositSeen:metrics.depositSeen===true});
 }else if(id==='laser'){
  engine=laser;g=seeded(()=>engine.createGame(roster(engine,3)));g.phase='playing';g.time=0;
  while(g.time<8){engine.step(g,1/60,Object.fromEntries(g.players.map(p=>[p.id,jumpBeam(g,p)])));if(g.lasers.some(b=>b.x>g.spawnX&&b.x<g.spawnX+2.5))break;}
  controls=()=>({me:jumpBeam(g,g.players[0]),rival1:{},rival2:jumpBeam(g,g.players[2])});
  caption=t=>t<2.4?'SPACE · JUMP THE BEAM':'JUMP AGAIN · WAVES GET FASTER';
  verify=()=>({heroAlive:g.players[0].alive,cleared:g.players[0].cleared,rivalHit:!g.players[1].alive});
 }else if(id==='rally'){
  engine=rally;g=engine.createGame(roster(engine));engine.start(g);while(g.phase==='countdown')engine.step(g,1/60);
  for(let i=0;i<3600;i++){
   const p=g.players[0],input=engine.botInput(g,p,0);input.nitro=false;engine.step(g,1/60,{me:input});
   if(p.speed>280&&!p.offroad&&Math.abs(input.steer)>.2&&Math.abs(input.steer)<.7)break;
  }
  let boosted=false;controls=t=>{const p=g.players[0],input=engine.botInput(g,p,0);if(t<2.2){input.drift=true;input.brake=false;input.nitro=false;}else{input.drift=false;if(!boosted&&!p.offroad&&Math.abs(input.steer)<.8){input.nitro=true;boosted=true;}}return {me:input,rival1:{}};};
  caption=t=>t<2.2?'SHIFT · HOLD A DRIFT':'SPACE · NITRO BOOST';
  verify=()=>({driftSeen:metrics.driftSeen===true,nitroSeen:metrics.nitroSeen===true,distance:metrics.distance,driving:g.players[0].speed>100});
 }else if(id==='sumo'){
  engine=sumo;g=engine.createGame(roster(engine));Object.assign(g.players[0],{x:1.5,y:0,facingX:1,facingY:0});Object.assign(g.players[1],{x:4.4,y:0,facingX:-1,facingY:0});
  controls=t=>({me:t<1.25?{x:1,charge:true}:{},rival1:{}});
  caption=t=>t<1.25?'HOLD SHIFT · CHARGE':t<2.3?'RELEASE · RAM!':'KNOCK RIVALS OFF THE RING';
  verify=()=>({launched:g.players[0].launchSerial>0,hit:g.players[1].hitSerial>0,knockout:!g.players[1].alive,heroAlive:g.players[0].alive});
 }else if(id==='scramble'){
  engine=scramble;g=engine.createGame(roster(engine));const p=g.players[0];g.time=0;
  Object.assign(p,{x:28.8,y:9,z:0,grounded:true,groundId:floorAt(28.8,9).id,lastGrounded:0,protectedUntil:-1,spawnShield:false});
  let jumped=false,fallStarted=false;controls=t=>{
   if(p.checkpoint===0){const move={x:1};if(!jumped&&t>.08){move.jump=true;jumped=true;}return {me:move};}
   if(p.respawnSerial>0)return {};
   if(p.status==='running'&&!fallStarted&&t>2){fallStarted=true;return {me:{y:1}};}
   return {me:fallStarted?{y:1}:{}};
  };
  caption=t=>g.players[0].respawnSerial>0?'RETRY FROM YOUR SAVED FLAG':g.players[0].checkpoint>0?'TOUCH A FLAG · SAVE PROGRESS':'SPACE · CLEAR THE GAP';
  verify=()=>({jumped:g.players[0].jumpSerial>0,saved:g.players[0].checkpoint>0,retried:g.players[0].respawnSerial>0});
 }else throw Error('Unknown intro game '+id);
 if(g.phase==='countdown'||g.phase==='ready'){g.phase='playing';g.time=0;}
 const startPosition={x:g.players[0].x,y:g.players[0].y};let elapsed=0;
 return {id,game:g,engine,metrics,caption:()=>caption(elapsed),get elapsed(){return elapsed;},step(dt){
  const input=controls(elapsed);engine.step(g,dt,input);elapsed+=dt;
  if(id==='potato'&&g.holder==='rival1')metrics.passed=true;
  if(id==='colorrush'&&g.stage==='drop')metrics.dropped=true;
  if(id==='coin'&&g.players[0].bankProgress>.1)metrics.depositSeen=true;
  if(id==='rally'){metrics.driftSeen ||= g.players[0].drifting;metrics.nitroSeen ||= g.players[0].boostLeft>0;metrics.distance=Math.hypot(g.players[0].x-startPosition.x,g.players[0].y-startPosition.y);}
 },verify};
}
