// Hot Potato — chase & pass the bomb on a two-level arena with obstacles.
// Same engine interface as SkyWalker.
import {COLORS,awardPoints} from './engine.js';
export {COLORS};
export const RULES = Object.freeze({cols:17,rows:13,speed:3.4,holderSpeed:4.3,countdown:3,passRange:1.6,passCd:1,jumpDuration:0.48,bombTime:20});
export function createPlayer(id,name,bot=false,color=null,hat=0){return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,passLock:0,lastSafe:null,score:0,eliminatedAt:null};}
/* Arena layout: a rocky rim, wooden crates, and a raised stone plateau in the
   middle reached only through four stair tiles. walls[y][x] blocks movement. */
function buildWalls(cols,rows){
  const w=Array.from({length:rows},()=>Array(cols).fill(false));
  for(let x=0;x<cols;x++){w[0][x]=w[rows-1][x]=true;}
  for(let y=0;y<rows;y++){w[y][0]=w[y][cols-1]=true;}
  // Plateau x6..10 / y4..8: interior walkable, perimeter walls except 4 stairs.
  for(let y=4;y<=8;y++)for(let x=6;x<=10;x++){
    const edge=x===6||x===10||y===4||y===8;
    if(!edge)continue;
    const stair=(x===8&&y===4)||(x===8&&y===8)||(x===6&&y===6)||(x===10&&y===6);
    if(!stair)w[y][x]=true;
  }
  // Crates scattered on the lower floor, clear of the spawn tiles.
  for(const [cx,cy] of [[2,5],[2,7],[14,5],[14,7],[4,2],[5,2],[11,2],[12,2],[4,10],[5,10],[11,10],[12,10],[2,4],[2,8],[14,4],[14,8]]){
    if(!w[cy][cx])w[cy][cx]=true;
  }
  return w;
}
export function createGame(players){
  const n=players.length;
  const g={...RULES,duration:(n-1)*20,phase:'countdown',time:-RULES.countdown,players:players.map(p=>({...p})),winners:[],holder:null,bombAt:0,walls:buildWalls(RULES.cols,RULES.rows),plateau:{x0:6,y0:4,x1:10,y1:8}};
  const c0=3.5,c1x=RULES.cols-3.5,c1y=RULES.rows-3.5,mx=(RULES.cols-1)/2+.5,my=(RULES.rows-1)/2+.5;
  const starts=[[c0,c0],[c1x,c1y],[c1x,c0],[c0,c1y],[mx,c0],[mx,c1y],[c0,my],[c1x,my]];
  g.players.forEach((p,i)=>{[p.x,p.y]=starts[i%8];Object.assign(p,{alive:true,dx:0,dy:0,jump:0,passLock:0,lastSafe:{x:starts[i%8][0],y:starts[i%8][1]},eliminatedAt:null});});
  return g;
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
function botInput(g,p){
  const holder=g.players.find(q=>q.id===g.holder);
  if(!holder||!holder.alive||g.players.filter(q=>q.alive).length<2)return {x:0,y:0,action:false};
  if(p.id===g.holder){
    // Chase the nearest victim and pass on contact.
    const t=nearestAlive(g,p,Infinity);
    if(!t)return {x:0,y:0,action:false};
    const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy)||1;
    return {x:dx/d,y:dy/d,action:d<=g.passRange};
  }
  // Everyone else flees the holder.
  const dx=p.x-holder.x,dy=p.y-holder.y,d=Math.hypot(dx,dy)||1;
  return {x:dx/d,y:dy/d,action:false};
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended')return;
  dt=Math.min(Math.max(dt,0),.05);g.time+=dt;
  if(g.time<0)return;
  if(g.phase==='countdown'){g.phase='playing';assignBomb(g);}
  // Movement with wall collision (axis-split so slimes slide along walls).
  // The bomb holder runs faster — catch them or cut them off.
  for(const p of g.players){
    if(!p.alive)continue;
    const input=p.bot?botInput(g,p):(inputs[p.id]||{});
    let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
    const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
    p.dx=dx;p.dy=dy;if(dx)p.face=Math.sign(dx);
    // Space jumps: a hop that clears walls and crates (no cooldown).
    if(input.jump===true&&p.jump<=0)p.jump=g.jumpDuration;
    const airborne=p.jump>0;
    const spd=p.id===g.holder?g.holderSpeed:g.speed;
    p.x+=dx*spd*dt;
    if(!airborne&&wallAt(g,p.x,p.y))p.x-=dx*spd*dt;
    p.y+=dy*spd*dt;
    if(!airborne&&wallAt(g,p.x,p.y))p.y-=dy*spd*dt;
    p.jump=Math.max(0,p.jump-dt);
    if(airborne&&p.jump===0){
      // Landing: if the hop fell short inside a wall, snap back to the last safe spot.
      if(wallAt(g,p.x,p.y)&&p.lastSafe){p.x=p.lastSafe.x;p.y=p.lastSafe.y;}
    }
    if(!airborne&&!wallAt(g,p.x,p.y))p.lastSafe={x:p.x,y:p.y};
    p.x=Math.max(.5,Math.min(g.cols-.5,p.x));p.y=Math.max(.5,Math.min(g.rows-.5,p.y));
  }
  // Pass: the holder hands the bomb to the nearest slime in range. The fuse
  // keeps burning — passing never resets the countdown — but both slimes
  // share a short exchange cooldown.
  const holder=g.players.find(p=>p.id===g.holder);
  if(holder&&holder.alive&&g.time>=holder.passLock){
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
    if(h&&h.alive){h.alive=false;h.eliminatedAt=g.time;}
    g.holder=null;
    assignBomb(g);
  }
  const alive=g.players.filter(p=>p.alive);
  if(alive.length<=1||g.time>=g.duration){g.phase='ended';g.winners=alive.map(p=>p.id);awardPoints(g);}
}
