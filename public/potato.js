import {resetResults} from './scoring.js';
// Hot Potato — chase & pass the bomb on a two-level arena with obstacles.
// Same engine interface as SkyWalker.
import {COLORS,awardPoints} from './engine.js';
export {COLORS};
export const RULES = Object.freeze({cols:21,rows:17,speed:3.75,holderMultiplier:1.2,countdown:3,passRange:1.6,passCd:1.5,jumpDuration:0.48,bombTime:20,boostMultiplier:1.35,boostDuration:2,tunnelCd:5,tunnelRange:.75,dashMax:2,dashMultiplier:2.6,dashDuration:.28});
export function createPlayer(id,name,bot=false,color=null,hat=0){return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,passLock:0,lastSafe:null,score:0,eliminatedAt:null,dashCharges:RULES.dashMax,dashLeft:0,dashX:1,dashY:0,dashHeld:false,moveX:1,moveY:0,terrain:'normal',boostUntil:0,tunnelHeld:false,teleportedAt:null,tunnelFrom:null};}
/* Arena layout: a rocky rim, wooden crates, and a raised stone plateau in the
   middle reached only through four stair tiles. walls[y][x] blocks movement. */
function buildWalls(cols,rows,pl){
  const cx=(pl.x0+pl.x1)/2,cy=(pl.y0+pl.y1)/2;
  const w=Array.from({length:rows},()=>Array(cols).fill(false));
  for(let x=0;x<cols;x++){w[0][x]=w[rows-1][x]=true;}
  for(let y=0;y<rows;y++){w[y][0]=w[y][cols-1]=true;}
  // Centered terrace: interior walkable, perimeter walls except four stairs.
  for(let y=pl.y0;y<=pl.y1;y++)for(let x=pl.x0;x<=pl.x1;x++){
    const edge=x===pl.x0||x===pl.x1||y===pl.y0||y===pl.y1;
    if(!edge)continue;
    const stair=(x===cx&&(y===pl.y0||y===pl.y1))||(y===cy&&(x===pl.x0||x===pl.x1));
    if(!stair)w[y][x]=true;
  }
  // Keep the original courtyard centered while adding an open outer ring.
  for(const [cx,cy] of [[2,5],[2,7],[14,5],[14,7],[4,2],[5,2],[11,2],[12,2],[4,10],[5,10],[11,10],[12,10],[2,4],[2,8],[14,4],[14,8]]){
    const x=cx+(cols-17)/2,y=cy+(rows-13)/2;
    if(!w[y][x])w[y][x]=true;
  }
  return w;
}
/* Render data uses the same collision grid as the engine. The central terrace
   is one continuous floor, not a collection of individually extruded cubes.
   All values are plain data so room snapshots remain JSON-serializable. */
function buildMap(walls,cols,rows,pl){
  const cx=(pl.x0+pl.x1)/2,cy=(pl.y0+pl.y1)/2;
  const heights=Array.from({length:rows},()=>Array(cols).fill(0));
  const surfaces=Array.from({length:rows},()=>Array(cols).fill('sandstone'));
  const obstacles=[];
  const stairs=[{x:cx,y:pl.y0,dir:'north'},{x:cx,y:pl.y1,dir:'south'},{x:pl.x0,y:cy,dir:'west'},{x:pl.x1,y:cy,dir:'east'}];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const terrace=x>=pl.x0&&x<=pl.x1&&y>=pl.y0&&y<=pl.y1;
    if(terrace){heights[y][x]=1;surfaces[y][x]='mosaic';}
    else if(x===cx||y===cy||x===cx-6||x===cx+6)surfaces[y][x]='paving';
    if(walls[y][x])obstacles.push({x,y,kind:x===0||y===0||x===cols-1||y===rows-1?'rampart':terrace?'parapet':'crate'});
  }
  for(const stair of stairs)surfaces[stair.y][stair.x]='stairs';
  const effects=Array.from({length:rows},()=>Array(cols).fill('normal')),pads=[];
  const add=(x,y,kind)=>{if(!walls[y][x]&&surfaces[y][x]!=='stairs'){effects[y][x]=kind;pads.push({x,y,kind});}};
  for(const [x,y] of [[cx,cy-5],[cx,cy+5],[cx-5,cy],[cx+5,cy],[cx,cy]])add(x,y,'boost');
  for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]])add(cx+dx,cy+dy,'boost');
  // Extra pads sit within each corner district, clear of spawns and hatches.
  for(const [x,y] of [[cx-4,cy-3],[cx+4,cy-3],[cx-4,cy+3],[cx+4,cy+3]])add(x,y,'boost');
  const tunnels=[
    {id:'A1',pair:'A',x:cx-5,y:cy-3,to:'A2'},
    {id:'A2',pair:'A',x:cx+5,y:cy+3,to:'A1'},
    {id:'B1',pair:'B',x:cx+5,y:cy-3,to:'B2'},
    {id:'B2',pair:'B',x:cx-5,y:cy+3,to:'B1'}
  ];
  return {theme:'sunset-bazaar',version:7,heights,surfaces,obstacles,stairs,effects,pads,tunnels};
}
// Visual floor elevation in tile units; controls and collisions stay in XY.
// Ramps rise continuously, so the slime never pops vertically at a stair edge.
export function elevationAt(g,x,y){
  const tx=Math.floor(x),ty=Math.floor(y),map=g.map;
  if(!map||tx<0||ty<0||tx>=g.cols||ty>=g.rows)return 0;
  const stair=map.stairs.find(s=>s.x===tx&&s.y===ty);
  if(stair){
    if(stair.dir==='north')return y-ty;
    if(stair.dir==='south')return 1-(y-ty);
    if(stair.dir==='west')return x-tx;
    return 1-(x-tx);
  }
  return map.heights[ty][tx];
}
export function terrainAt(g,x,y){return g.map?.effects?.[Math.floor(y)]?.[Math.floor(x)]||'normal';}
// Four marked hatches form two bidirectional routes. Each route shares one
// lock across both entrances and every player in the authoritative game state.
export function tunnelNear(g,p){
  if(!p?.alive||p.jump>0)return null;
  return g.map?.tunnels?.find(t=>Math.hypot(p.x-(t.x+.5),p.y-(t.y+.5))<=g.tunnelRange)||null;
}
export function tunnelCooldown(g,tunnel){return tunnel?Math.max(0,(g.tunnelLocks?.[tunnel.pair]||0)-g.time):0;}
export function createGame(players){
  const n=players.length,cx=Math.floor(RULES.cols/2),cy=Math.floor(RULES.rows/2),plateau={x0:cx-2,y0:cy-2,x1:cx+2,y1:cy+2};
  const g={...RULES,duration:(n-1)*20,phase:'countdown',time:-RULES.countdown,players:players.map(p=>({...p})),winners:[],holder:null,bombAt:0,walls:buildWalls(RULES.cols,RULES.rows,plateau),plateau};
  g.map=buildMap(g.walls,g.cols,g.rows,g.plateau);
  g.tunnelLocks=Object.fromEntries(g.map.tunnels.map(t=>[t.pair,0]));
  const mx=cx+.5,my=cy+.5,left=mx-6,right=mx+6,top=my-4,bottom=my+4;
  const starts=[[left,top],[right,bottom],[right,top],[left,bottom],[mx,top],[mx,bottom],[left,my],[right,my]];
  g.players.forEach((p,i)=>{[p.x,p.y]=starts[i%8];Object.assign(p,{alive:true,dx:0,dy:0,jump:0,passLock:0,lastSafe:{x:starts[i%8][0],y:starts[i%8][1]},eliminatedAt:null,dashCharges:RULES.dashMax,dashLeft:0,dashX:1,dashY:0,dashHeld:false,moveX:1,moveY:0,terrain:'normal',boostUntil:0,tunnelHeld:false,teleportedAt:null,tunnelFrom:null});});
  return resetResults(g);
}
export function wallAt(g,x,y){
  const tx=Math.floor(x),ty=Math.floor(y);
  return tx<0||ty<0||tx>=g.cols||ty>=g.rows||g.walls[ty][tx];
}
function assignBomb(g){
  const alive=g.players.filter(p=>p.alive);
  if(alive.length<2)return;
  g.holder=alive[Math.floor(Math.random()*alive.length)].id;
  g.bombAt=g.time+g.bombTime;   // a fresh 20-second fuse for the new bomb
  const h=g.players.find(p=>p.id===g.holder);if(h)h.passLock=g.time+g.passCd;
}
function nearestAlive(g,p,range){
  let best=null,bd=Infinity;
  for(const q of g.players){
    if(q===p||!q.alive)continue;
    const d=Math.hypot(q.x-p.x,q.y-p.y);
    if(d<bd){bd=d;best=q;}
  }
  return best&&bd<=range?best:null;
}
function botTunnel(g,p,target,flee=false){
  if(p.id!==g.holder)return false;
  const entrance=tunnelNear(g,p);if(!entrance||tunnelCooldown(g,entrance)>1e-9)return false;
  const exit=g.map.tunnels.find(t=>t.id===entrance.to);if(!exit)return false;
  const here=Math.hypot(p.x-target.x,p.y-target.y),there=Math.hypot(exit.x+.5-target.x,exit.y+.5-target.y);
  return flee?there>here+2:there+2<here;
}
function botInput(g,p){
  const holder=g.players.find(q=>q.id===g.holder);
  if(!holder||!holder.alive||g.players.filter(q=>q.alive).length<2)return {x:0,y:0,action:false};
  if(p.id===g.holder){
    // Chase the nearest victim and pass on contact.
    const t=nearestAlive(g,p,Infinity);
    if(!t)return {x:0,y:0,action:false};
    const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy)||1;
    return {x:dx/d,y:dy/d,action:d<=g.passRange,interact:botTunnel(g,p,t),jump:wallAt(g,p.x+dx/d*.7,p.y+dy/d*.7),dash:p.dashCharges>0&&d>g.passRange+1&&d<6};
  }
  // Everyone else flees the holder.
  const dx=p.x-holder.x,dy=p.y-holder.y,d=Math.hypot(dx,dy)||1;
  return {x:dx/d,y:dy/d,action:false,interact:botTunnel(g,p,holder,true),jump:wallAt(g,p.x+dx/d*.7,p.y+dy/d*.7),dash:p.dashCharges>0&&d<3.8};
}
export function stepPlayer(g,p,dt,input={}, {predict=false}={}){
  if(!p.alive){p.dashCharges=0;p.dashLeft=0;p.boostUntil=0;return;}
  const wasDashHeld=p.dashHeld,wantsDash=input.dash===true;
  const wasTunnelHeld=p.tunnelHeld,wantsTunnel=input.interact===true;
  p.dashHeld=wantsDash;p.tunnelHeld=wantsTunnel;
  const entrance=wantsTunnel&&!wasTunnelHeld&&p.id===g.holder?tunnelNear(g,p):null;
  const exit=entrance&&g.map.tunnels.find(t=>t.id===entrance.to);
  if(exit&&tunnelCooldown(g,entrance)<=1e-9&&!wallAt(g,exit.x+.5,exit.y+.5)){
    p.tunnelFrom={x:p.x,y:p.y};p.x=exit.x+.5;p.y=exit.y+.5;
    p.lastSafe={x:p.x,y:p.y};p.jump=0;p.dashLeft=0;p.dx=p.dy=0;
    if(!predict)g.tunnelLocks[entrance.pair]=g.time+g.tunnelCd;p.teleportedAt=g.time;p.terrain=terrainAt(g,p.x,p.y);
    return; // Arrive at the hatch; movement resumes on the next tick.
  }
  let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
  const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
  if(dx||dy){const d=Math.hypot(dx,dy);p.moveX=dx/d;p.moveY=dy/d;}
  if(wantsDash&&!wasDashHeld&&p.dashCharges>0&&p.dashLeft<=0){
    p.dashCharges--;p.dashLeft=g.dashDuration;p.dashX=p.moveX;p.dashY=p.moveY;
  }
  p.dx=p.dashLeft>0?p.dashX:dx;p.dy=p.dashLeft>0?p.dashY:dy;if(p.dx)p.face=Math.sign(p.dx);
  // Space hops retain their animation; walls and crates stay solid in the air.
  if(input.jump===true&&p.jump<=0)p.jump=g.jumpDuration;
  const airborne=p.jump>0;
  // Small swept steps keep dashes from skipping walls or special floor tiles.
  let left=dt;
  while(left>1e-9){
    const dashing=p.dashLeft>1e-9,at=g.time-left;
    let slice=Math.min(left,.01,dashing?p.dashLeft:Infinity);
    const mx=dashing?p.dashX:dx,my=dashing?p.dashY:dy;
    const onPad=!airborne&&terrainAt(g,p.x,p.y)==='boost';
    if(onPad)p.boostUntil=at+g.boostDuration;
    const boosted=p.boostUntil>at+1e-9;
    if(boosted&&!onPad)slice=Math.min(slice,p.boostUntil-at);
    const factor=boosted?g.boostMultiplier:1;
    const spd=g.speed*(p.id===g.holder?g.holderMultiplier:1)*factor*(dashing?g.dashMultiplier:1);
    p.x+=mx*spd*slice;if(wallAt(g,p.x,p.y))p.x-=mx*spd*slice;
    p.y+=my*spd*slice;if(wallAt(g,p.x,p.y))p.y-=my*spd*slice;
    if(dashing)p.dashLeft=Math.max(0,p.dashLeft-slice);
    left-=slice;
    if(!airborne&&terrainAt(g,p.x,p.y)==='boost')p.boostUntil=g.time-left+g.boostDuration;
  }
  p.terrain=airborne?'normal':terrainAt(g,p.x,p.y);
  p.jump=Math.max(0,p.jump-dt);
  if(!wallAt(g,p.x,p.y))p.lastSafe={x:p.x,y:p.y};
  p.x=Math.max(.5,Math.min(g.cols-.5,p.x));p.y=Math.max(.5,Math.min(g.rows-.5,p.y));
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended')return;
  dt=Math.min(Math.max(dt,0),.05);g.time+=dt;
  if(g.time<0)return;
  if(g.phase==='countdown'){g.phase='playing';assignBomb(g);}
  // Movement with wall collision (axis-split so slimes slide along walls).
  // The current holder gets a 1.2x role multiplier, including boosts/dashes.
  for(const p of g.players)stepPlayer(g,p,dt,p.bot?botInput(g,p):(inputs[p.id]||{}));
  // Pass: the holder hands the bomb to the nearest slime in range. The fuse
  // keeps burning — passing never resets the countdown — but both slimes
  // share a short exchange cooldown.
  const holder=g.players.find(p=>p.id===g.holder);
  if(holder&&holder.alive&&g.time+1e-9>=holder.passLock){
    const act=holder.bot?botInput(g,holder).action:(inputs[holder.id]||{}).action===true;
    if(act){
      const t=nearestAlive(g,holder,g.passRange);
      if(t){g.holder=t.id;holder.passLock=g.time+g.passCd;t.passLock=g.time+g.passCd;t.dx=t.dy=0;}
    }
  }
  // Explosion: the holder is out and a fresh bomb lands on a random player
  // right away — each 20-second fuse eliminates exactly one slime.
  if(g.holder&&g.time+1e-9>=g.bombAt){
    const h=g.players.find(p=>p.id===g.holder);
    if(h&&h.alive){h.alive=false;h.eliminatedAt=g.time;h.dashCharges=0;h.dashLeft=0;h.boostUntil=0;}
    for(const p of g.players){p.dashCharges=p.alive?g.dashMax:0;p.dashLeft=0;}
    g.holder=null;
    assignBomb(g);
  }
  const alive=g.players.filter(p=>p.alive);
  // duration is an estimate. Tick rounding can put the final fuse just beyond
  // it, so only the actual survivors decide the result after an explosion.
  if(alive.length<=1){g.phase='ended';g.winners=alive.map(p=>p.id);awardPoints(g);}
}
