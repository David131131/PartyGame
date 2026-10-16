// Hot Potato — chase & pass the bomb. Same engine interface as SkyWalker.
import {COLORS,awardPoints} from './engine.js';
export {COLORS};
export const RULES = Object.freeze({cols:17,rows:13,speed:3.4,countdown:3,passRange:1.6,passLock:1,bombTime:12,minBombTime:8,duration:120});
export function createPlayer(id,name,bot=false,color=null,hat=0){return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,passLock:0,score:0,eliminatedAt:null};}
export function createGame(players){
  const g={...RULES,phase:'countdown',time:-RULES.countdown,players:players.map(p=>({...p})),winners:[],round:1,holder:null,bombAt:0};
  const c0=3.5,c1x=RULES.cols-3.5,c1y=RULES.rows-3.5,mx=(RULES.cols-1)/2+.5,my=(RULES.rows-1)/2+.5;
  const starts=[[c0,c0],[c1x,c1y],[c1x,c0],[c0,c1y],[mx,c0],[mx,c1y],[c0,my],[c1x,my]];
  g.players.forEach((p,i)=>{[p.x,p.y]=starts[i%8];Object.assign(p,{alive:true,dx:0,dy:0,passLock:0,eliminatedAt:null});});
  return g;
}
function assignBomb(g){
  const alive=g.players.filter(p=>p.alive);
  if(!alive.length)return;
  g.holder=alive[Math.floor(Math.random()*alive.length)].id;
  g.bombAt=g.time+g.bombTime;
  const h=g.players.find(p=>p.id===g.holder);if(h)h.passLock=g.time+g.passLock;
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
  // Movement, clamped inside the arena (no falling in Hot Potato).
  for(const p of g.players){
    if(!p.alive)continue;
    const input=p.bot?botInput(g,p):(inputs[p.id]||{});
    let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
    const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
    p.dx=dx;p.dy=dy;if(dx)p.face=Math.sign(dx);
    p.x+=dx*g.speed*dt;p.y+=dy*g.speed*dt;
    p.x=Math.max(.4,Math.min(g.cols-.4,p.x));p.y=Math.max(.4,Math.min(g.rows-.4,p.y));
  }
  // Pass: the holder hands the bomb to the nearest slime in range.
  const holder=g.players.find(p=>p.id===g.holder);
  if(holder&&holder.alive&&g.time>=holder.passLock){
    const act=holder.bot?botInput(g,holder).action:(inputs[holder.id]||{}).action===true;
    if(act){
      const t=nearestAlive(g,holder,g.passRange);
      if(t){g.holder=t.id;g.bombAt=g.time+g.bombTime;t.passLock=g.time+g.passLock;t.dx=t.dy=0;}
    }
  }
  // Explosion: the holder is out; the bomb is re-dealt after a beat.
  if(g.holder&&g.time+1e-9>=g.bombAt){
    const h=g.players.find(p=>p.id===g.holder);
    if(h&&h.alive){h.alive=false;h.eliminatedAt=g.time;g.bombTime=Math.max(g.minBombTime,g.bombTime-1);}
    g.holder=null;g.bombAt=g.time+1.2;
  }else if(!g.holder&&g.time+1e-9>=g.bombAt){
    assignBomb(g);
  }
  const alive=g.players.filter(p=>p.alive);
  if(alive.length<=1||g.time>=g.duration){g.phase='ended';g.winners=alive.map(p=>p.id);awardPoints(g);}
}
