export const RULES = Object.freeze({cols:17,rows:13,collapse:1,speed:3.4,jumpDuration:0.48,jumpCooldown:2.4,duration:120,countdown:3});
export const COLORS=['#a9ec67','#ac9bff','#ffbe70','#ff89b4','#6fd7ef','#ffe58a','#f28b78','#bcd5ff'];
export function createPlayer(id,name,bot=false){return {id,name,bot,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,cooldown:0,score:0,eliminatedAt:null};}
export function createGame(players){
  const g={...RULES,phase:'countdown',time:-RULES.countdown,tiles:Array(RULES.cols*RULES.rows).fill(null),players:players.map(p=>({...p})),winners:[],round:1};
  const starts=[[3.5,3.5],[13.5,9.5],[13.5,3.5],[3.5,9.5],[8.5,2.5],[8.5,10.5],[2.5,6.5],[14.5,6.5]];
  g.players.forEach((p,i)=>{[p.x,p.y]=starts[i];Object.assign(p,{alive:true,jump:0,cooldown:0,dx:0,dy:0,eliminatedAt:null,target:null});});
  return g;
}
export function tileIndex(g,x,y){const c=Math.floor(x),r=Math.floor(y);return c<0||r<0||c>=g.cols||r>=g.rows?-1:r*g.cols+c;}
export function exists(g,x,y,at=g.time){const i=tileIndex(g,x,y);return i>=0&&(g.tiles[i]===null||g.tiles[i]>at);}
function botInput(g,p){
  if(p.target&&Math.hypot(p.target[0]-p.x,p.target[1]-p.y)<0.13)p.target=null;
  if(!p.target){
    const x=Math.floor(p.x),y=Math.floor(p.y),choices=[];
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const nx=x+dx+.5,ny=y+dy+.5,i=tileIndex(g,nx,ny);
      if(!exists(g,nx,ny,g.time+.36))continue;
      let neighbors=0;
      for(const [a,b] of [[0,-1],[1,0],[0,1],[-1,0]])if(exists(g,nx+a,ny+b,g.time+.8))neighbors++;
      choices.push({point:[nx,ny],score:neighbors*3+(g.tiles[i]===null?5:0)+Math.random()*2});
    }
    choices.sort((a,b)=>b.score-a.score);p.target=choices[0]?.point;
  }
  if(!p.target)return {x:0,y:0,jump:false};
  const dx=p.target[0]-p.x,dy=p.target[1]-p.y,d=Math.hypot(dx,dy);
  return {x:d?dx/d:0,y:d?dy/d:0,jump:false};
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended')return;
  dt=Math.min(Math.max(dt,0),.05);g.time+=dt;
  if(g.time<0)return;
  g.phase='playing';
  // Outer rings warn for three seconds, beginning at 45s. Never overwrite earlier cracks.
  if(g.time>=45){const ring=Math.min(5,Math.floor((g.time-45)/12));for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
    if(Math.min(x,y,g.cols-1-x,g.rows-1-y)<=ring){const i=y*g.cols+x;g.tiles[i]=Math.min(g.tiles[i]??Infinity,48+Math.min(x,y,g.cols-1-x,g.rows-1-y)*12);}
  }}
  for(const p of g.players){
    if(!p.alive)continue;
    p.cooldown=Math.max(0,p.cooldown-dt);
    const input=p.bot?botInput(g,p):(inputs[p.id]||{});
    let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
    const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
    if(p.jump<=0&&!exists(g,p.x,p.y)){p.alive=false;p.eliminatedAt=g.time;continue;}
    const before=tileIndex(g,p.x,p.y);
    if(p.jump<=0&&before>=0&&g.tiles[before]===null)g.tiles[before]=g.time+g.collapse;
    if(input.jump&&p.cooldown<=0&&p.jump<=0){p.jump=g.jumpDuration;p.cooldown=g.jumpCooldown;}
    p.dx=dx;p.dy=dy;if(dx)p.face=Math.sign(dx);
    const speed=g.speed*(p.jump>0?1.22:1);
    p.x+=dx*speed*dt;p.y+=dy*speed*dt;p.jump=Math.max(0,p.jump-dt);
    if(p.jump<=0){
      if(!exists(g,p.x,p.y)){p.alive=false;p.eliminatedAt=g.time;continue;}
      const i=tileIndex(g,p.x,p.y);if(g.tiles[i]===null)g.tiles[i]=g.time+g.collapse;
    }
  }
  const alive=g.players.filter(p=>p.alive);
  if(alive.length<=1||g.time>=g.duration){g.phase='ended';g.winners=alive.map(p=>p.id);}
}
