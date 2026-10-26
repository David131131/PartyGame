// A shared, non-competitive space before the host starts the party.
export const RULES=Object.freeze({cols:30,rows:20,speed:4,jumpDuration:.68,fallTime:.45});
export const COURSE=Object.freeze([
  {x:16,y:15,w:3,h:2},
  {x:20,y:13,w:2,h:2},
  {x:23,y:10,w:2,h:2},
  {x:20,y:8,w:2,h:2},
  {x:16,y:10,w:3,h:2}
].map(Object.freeze));
// Low queue barriers and benches. These are independent of every mini-game.
export const WALLS=Object.freeze([
  {x:3,y:9,w:9,h:.18},{x:5,y:11,w:9,h:.18},{x:3,y:13,w:9,h:.18},
  {x:3,y:15,w:9,h:.18},{x:3,y:9,w:.18,h:6},
  {x:5,y:5.5,w:3,h:.7},{x:10,y:5.5,w:3,h:.7},
  {x:25.5,y:5.5,w:2.4,h:.7}
].map(Object.freeze));
const radius=.25;
const inside=(r,x,y,pad=0)=>x>=r.x-pad&&x<=r.x+r.w+pad&&y>=r.y-pad&&y<=r.y+r.h+pad;
export function floorAt(x,y){
  if(x<1||x>29||y<3||y>19)return false;
  // The practice course is over a shallow cloud pool. Misses simply reset you.
  if(x>=15.5&&x<28&&y>=7.5&&y<17)return COURSE.some(r=>inside(r,x,y));
  return true;
}
function blocked(x,y){return WALLS.some(r=>inside(r,x,y,radius));}
export function createLobby(players=[]){
  const g={...RULES,phase:'waiting',time:0,players:[],rainbowWinner:null,rainbowWinnerName:''};
  for(const p of players)addPlayer(g,p);
  return g;
}
export function addPlayer(g,player){
  if(g.players.some(p=>p.id===player.id))return;
  const spot=g.players.length%8,x=5+(spot%4)*2,y=7+Math.floor(spot/4)*.8;
  g.players.push({...player,alive:true,x,y,spawnX:x,spawnY:y,dx:0,dy:0,face:1,jump:0,jumpHeld:false,fallAt:null,checkpoint:0,laps:0,simTime:0,ackSeq:0});
}
export function removePlayer(g,id){g.players=g.players.filter(p=>p.id!==id);}
const clampDt=dt=>Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0));
// One deterministic player step, shared by the authority and local prediction.
// A player clock also lets queued input frames replay falls without changing peers.
export function stepPlayer(g,p,dt,input={}){
  dt=clampDt(dt);p.simTime=(p.simTime??g.time)+dt;
  const pressed=input.jump===true&&!p.jumpHeld;p.jumpHeld=input.jump===true;
  if(p.fallAt!==null){
    p.dx=p.dy=0;
    if(p.simTime-p.fallAt>=g.fallTime){
      p.x=p.checkpoint?17.5:p.spawnX;p.y=p.checkpoint?17.8:p.spawnY;
      p.fallAt=null;p.jump=0;p.checkpoint=0;
    }
    return;
  }
  let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
  const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
  p.dx=dx;p.dy=dy;if(dx)p.face=Math.sign(dx);
  if(pressed&&p.jump<=0)p.jump=g.jumpDuration;
  // Split-axis collision keeps queue poles solid without snagging on corners.
  const nx=p.x+dx*g.speed*dt;if(!blocked(nx,p.y))p.x=nx;
  const ny=p.y+dy*g.speed*dt;if(!blocked(p.x,ny))p.y=ny;
  p.jump=Math.max(0,p.jump-dt);
  if(p.jump<=0){
    if(!floorAt(p.x,p.y)){p.fallAt=p.simTime;p.dx=p.dy=0;return;}
    if(inside(COURSE[p.checkpoint],p.x,p.y)){
      p.checkpoint++;
      if(p.checkpoint===COURSE.length){p.laps++;p.checkpoint=0;}
    }
  }
}
export function step(g,dt,inputs={}){
  dt=clampDt(dt);g.time+=dt;
  for(const p of g.players)stepPlayer(g,p,dt,inputs[p.id]||{});
}
