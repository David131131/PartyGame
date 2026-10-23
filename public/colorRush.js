// Color Rush: three seconds to claim a matching tile. Solo demo engine.
import {COLORS,awardPoints} from './engine.js';
export {COLORS};
// Three neighboring shades per family intentionally make visual matching harder.
function tint(hex,amount){
  const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  return '#'+rgb.map(v=>Math.round(amount<0?v*(1+amount):v+(255-v)*amount).toString(16).padStart(2,'0')).join('');
}
export const PALETTE=Object.freeze([
  ['CORAL','#ed8588'],['SALMON','#ee9991'],['ROSE','#df7f94'],
  ['ORANGE','#e9a86e'],['AMBER','#e6bb68'],['HONEY','#e6c77b'],
  ['LIME','#b8d47b'],['PISTACHIO','#a9cd83'],['MINT','#9bc7a2'],
  ['AQUA','#81c7cc'],['CYAN','#78c2d8'],['SKY','#8cbfe0'],
  ['LILAC','#b6a0d8'],['LAVENDER','#b1a8dc'],['VIOLET','#a492cf'],
  ['PINK','#e1a1c1'],['ORCHID','#cc9bc5'],['BERRY','#cb8eb0']
].map(([name,fill])=>Object.freeze({name,fill,dark:tint(fill,-.28),light:tint(fill,.42)})));
export const RULES=Object.freeze({baseCols:11,baseRows:9,speed:3.75,countdown:3,cueTime:3,dropTime:.55,recoverTime:1.5,fallTime:.55,shuffleEvery:3,maxRounds:15,duration:75.75,radius:.28});
// One fewer matching tile per round: 15, 14, ... 2, 1.
export function safeCountForRound(round){return Math.max(1,RULES.maxRounds-Math.max(1,round)+1);}
// Early rounds are friendlier: two shades per colour family (12 colours) for the
// first five rounds, then all three shades per family (18) from round six on.
export const EASY_ROUNDS=5;
export const PALETTE_TIERS=Object.freeze({easy:12,full:18});
export function paletteTier(round){return round>EASY_ROUNDS?PALETTE_TIERS.full:PALETTE_TIERS.easy;}
// A batch of cues shares one board; it never crosses the 12→18 boundary.
export function batchForRound(round){
  const tierEnd=paletteTier(round)===PALETTE_TIERS.full?RULES.maxRounds:EASY_ROUNDS;
  return {base:round,size:Math.max(1,Math.min(RULES.shuffleEvery,tierEnd-round+1))};
}
// The floor is re-laid on the cadence boundary or when the batch runs out
// (which happens exactly at the 12→18 boundary on round six).
export function needsShuffle(round,batchBase,targetsLength){
  return round-batchBase>=targetsLength;
}
export function paletteForRound(round){
  const all=PALETTE.map((_,i)=>i);
  return paletteTier(round)===PALETTE_TIERS.full?all:all.filter(i=>i%3!==2);
}
function shuffled(values){
  const out=[...values];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
export function createPlayer(id,name,bot=false,color=null,hat=0){
  return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,fallAt:null,eliminatedAt:null,score:0};
}
export function tileIndex(g,x,y){
  const tx=Math.floor(x),ty=Math.floor(y);
  return tx<0||ty<0||tx>=g.cols||ty>=g.rows?-1:ty*g.cols+tx;
}
function shuffleFloor(g){
  // Plan target colors with decreasing counts on ONE unchanged board.
  // Non-target colors also stay present, including similar-looking decoys.
  // The batch never crosses the 12→18 colour boundary, so a new tier always
  // gets a freshly laid floor.
  const batch=batchForRound(g.round);
  const palette=paletteForRound(g.round);
  const batchSize=batch.size;
  const colors=shuffled(palette);
  if(colors[0]===g.target)[colors[0],colors[1]]=[colors[1],colors[0]];
  g.batchBase=g.round;g.batchSize=batchSize;
  g.roundTargets=colors.slice(0,batchSize);
  const tiles=Array(g.cols*g.rows).fill(null),free=new Set(tiles.map((_,i)=>i));
  const cx=Math.floor(g.cols/2),cy=Math.floor(g.rows/2);
  const center=[...free].filter(i=>Math.abs(i%g.cols-cx)<=1&&Math.abs(Math.floor(i/g.cols)-cy)<=1);
  const middle=cy*g.cols+cx;
  const pairs=shuffled([[[-1,-1],[1,1]],[[1,-1],[-1,1]],[[-1,0],[1,0]],[[0,-1],[0,1]]]);
  // Opposite central pairs cover opposite corners on larger boards. The final
  // single safe cell is exactly central, reachable at the same movement speed.
  const reserved=g.roundTargets.map((color,offset)=>{
    const count=safeCountForRound(g.round+offset);
    const cells=count===1?[middle]:pairs.pop().map(([dx,dy])=>(cy+dy)*g.cols+cx+dx);
    for(const cell of cells){tiles[cell]=color;free.delete(cell);}
    return cells;
  });
  for(const [offset,color] of g.roundTargets.entries()){
    const count=safeCountForRound(g.round+offset);
    const candidates=shuffled([...free].filter(i=>count>3||center.includes(i)));
    for(const i of candidates.slice(0,count-reserved[offset].length)){tiles[i]=color;free.delete(i);}
  }
  const decoys=colors.slice(batchSize),remaining=shuffled([...free]);
  remaining.forEach((cell,i)=>{tiles[cell]=decoys[i%decoys.length];});
  g.tiles=tiles;g.boardVersion++;
}
export function createGame(players){
  const rings=Math.max(0,Math.floor((players.length-2)/2));
  const g={...RULES,cols:RULES.baseCols+2*rings,rows:RULES.baseRows+2*rings,players:players.map(p=>({...p})),phase:'countdown',time:-RULES.countdown,winners:[],round:1,stage:'cue',stageStartedAt:0,stageEndsAt:RULES.cueTime,target:null,dropStartedAt:null,safeCount:safeCountForRound(1),boardVersion:0,roundTargets:[]};
  const cx=Math.floor(g.cols/2),cy=Math.floor(g.rows/2);
  const starts=[[2,2],[g.cols-3,g.rows-3],[g.cols-3,2],[2,g.rows-3],[cx,2],[cx,g.rows-3],[2,cy],[g.cols-3,cy]];
  g.players.forEach((p,i)=>{const [x,y]=starts[i%starts.length];Object.assign(p,{x:x+.5,y:y+.5,alive:true,dx:0,dy:0,face:1,jump:0,fallAt:null,eliminatedAt:null});});
  shuffleFloor(g);return g;
}
export function solidAt(g,x,y){
  const i=tileIndex(g,x,y);
  return i>=0&&(g.stage==='cue'||g.tiles[i]===g.target);
}
// Claim the whole cell, plus a small body hitbox across neighboring cell edges.
// These collision rules are local to this engine; other games stay unchanged.
export function blockedByPlayer(g,p,x,y){
  const tile=tileIndex(g,x,y);
  return g.players.some(q=>q!==p&&q.alive&&q.fallAt===null&&(
    (tile>=0&&tileIndex(g,q.x,q.y)===tile)||
    (Math.abs(q.x-x)<g.radius*2-1e-9&&Math.abs(q.y-y)<g.radius*2-1e-9)
  ));
}
function beginCue(g){
  g.stage='cue';g.stageStartedAt=g.time;g.stageEndsAt=g.time+g.cueTime;
  g.players.forEach((p,i)=>{if(p.bot)p.botReadyAt=g.time+.65+(i%3)*.3+Math.random()*1.15;});
  g.target=g.roundTargets[Math.max(0,Math.min(g.roundTargets.length-1,g.round-(g.batchBase||1)))];
  g.safeCount=g.tiles.filter(color=>color===g.target).length;
}
// The caller deduplicates this integer per round; preview/recovery never beep.
export function countdownBeat(g){
  if(g.phase!=='playing'||g.stage!=='cue'||g.target===null)return null;
  const left=g.stageEndsAt-g.time;
  return left>1e-9?Math.min(3,Math.ceil(left-1e-9)):null;
}
function beginFall(g,p){if(p.fallAt===null){p.fallAt=g.time;p.dx=p.dy=0;}}
function finish(g){
  g.phase='ended';g.winners=g.players.filter(p=>p.alive&&p.fallAt===null).map(p=>p.id);awardPoints(g);
}
function botInput(g,p){
  if(g.stage!=='cue'||g.time<(p.botReadyAt??g.stageStartedAt+.65))return {};
  const start=tileIndex(g,p.x,p.y),queue=[start],previous=new Map([[start,null]]);
  let goal=null;
  for(let k=0;k<queue.length;k++){
    const cell=queue[k],x=cell%g.cols,y=Math.floor(cell/g.cols);
    if(g.tiles[cell]===g.target&&!blockedByPlayer(g,p,x+.5,y+.5)){goal=cell;break;}
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const nx=x+dx,ny=y+dy,next=tileIndex(g,nx+.5,ny+.5);
      if(next<0||previous.has(next)||blockedByPlayer(g,p,nx+.5,ny+.5))continue;
      previous.set(next,cell);queue.push(next);
    }
  }
  if(goal===null)return {};
  while(previous.get(goal)!==null&&previous.get(goal)!==start)goal=previous.get(goal);
  // Center in the current cell before turning, so the body clears neighbors.
  let x=goal%g.cols+.5,y=Math.floor(goal/g.cols)+.5;
  const sx=start%g.cols+.5,sy=Math.floor(start/g.cols)+.5;
  if(Math.abs(x-sx)>.1&&Math.abs(p.y-sy)>.04){x=sx;y=sy;}
  if(Math.abs(y-sy)>.1&&Math.abs(p.x-sx)>.04){x=sx;y=sy;}
  const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
  if(d<.025)return {};
  const scale=Math.min(1,d/(g.speed*.01));
  return {x:dx/d*scale,y:dy/d*scale};
}
function move(g,dt,inputs){
  for(const p of g.players){
    if(!p.alive)continue;
    if(p.fallAt!==null){
      if(g.time+dt+1e-9>=p.fallAt+g.fallTime){p.alive=false;p.eliminatedAt=p.fallAt+g.fallTime;}
      continue;
    }
    if(g.stage==='recover'){p.dx=p.dy=0;continue;}
    if(!solidAt(g,p.x,p.y)){beginFall(g,p);continue;}
    const input=p.bot?botInput(g,p):(inputs[p.id]||{});
    let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
    const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len;}
    const oldX=p.x,oldY=p.y;
    const nx=p.x+dx*g.speed*dt;
    if(!blockedByPlayer(g,p,nx,p.y))p.x=nx;
    if(!solidAt(g,p.x,p.y)){beginFall(g,p);continue;}
    const ny=p.y+dy*g.speed*dt;
    if(!blockedByPlayer(g,p,p.x,ny))p.y=ny;
    if(!solidAt(g,p.x,p.y)){beginFall(g,p);continue;}
    p.dx=(p.x-oldX)/dt/g.speed;p.dy=(p.y-oldY)/dt/g.speed;
    if(p.dx)p.face=Math.sign(p.dx);
  }
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended')return;
  let left=Number.isFinite(dt)?Math.min(.05,Math.max(0,dt)):0;
  while(left>1e-9&&g.phase!=='ended'){
    if(g.phase==='countdown'){
      const slice=Math.min(left,-g.time);g.time+=slice;left-=slice;
      if(g.time>=-1e-9){g.time=0;g.phase='playing';beginCue(g);}else continue;
    }
    // Split at cue boundaries: no late movement after the three-second deadline.
    const slice=Math.min(left,.01,Math.max(0,g.stageEndsAt-g.time));
    if(slice>1e-9){move(g,slice,inputs);g.time+=slice;left-=slice;}
    if(g.time+1e-9>=g.stageEndsAt){
      g.time=g.stageEndsAt;
      if(g.stage==='cue'){
        g.stage='drop';g.stageStartedAt=g.time;g.dropStartedAt=g.time;g.stageEndsAt=g.time+g.dropTime;
        for(const p of g.players)if(p.alive&&p.fallAt===null&&!solidAt(g,p.x,p.y))beginFall(g,p);
      }else if(g.stage==='drop'){
        const pending=g.players.filter(p=>p.alive&&p.fallAt!==null);
        if(pending.length){
          g.stageEndsAt=Math.max(g.time+.01,...pending.map(p=>p.fallAt+g.fallTime));
          continue;
        }
        if(g.round>=g.maxRounds){finish(g);continue;}
        // Full 1.5 seconds AFTER every fall resolves; holes stay open and
        // survivors pause until the floor and next color return together.
        g.stage='recover';g.stageStartedAt=g.time;g.stageEndsAt=g.time+g.recoverTime;
      }else{
        g.round++;if(needsShuffle(g.round,g.batchBase||1,g.roundTargets.length))shuffleFloor(g);beginCue(g);
      }
    }
    const alive=g.players.filter(p=>p.alive),falling=alive.some(p=>p.fallAt!==null);
    // Resolve all pending falls before choosing the winner, including a shared fall.
    if(!falling&&alive.length<=1)finish(g);
  }
}
