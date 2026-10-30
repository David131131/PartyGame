import {resetResults,awardSurvival} from './scoring.js';
export {POINTS} from './scoring.js';
export const awardPoints=awardSurvival;
export const RULES = Object.freeze({baseCols:17,baseRows:13,collapse:1,speed:3.4,jumpDuration:0.48,fallTime:0.55,duration:120,countdown:3});
export const COLORS=['#a9ec67','#ac9bff','#ffbe70','#ff89b4','#6fd7ef','#ffe58a','#f28b78','#bcd5ff'];
/* Curated accessory ids (halo, bow, backwards cap, flower crown and headphones
   were cut for looking off). 17 = the NYU baseball cap. 0 = no accessory. */
export const HATS=[1,2,3,4,5,6,7,8,9,13,14,17];
export function createPlayer(id,name,bot=false,color=null,hat=0){return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,cooldown:0,fallAt:null,score:0,eliminatedAt:null};}
/* Map scales with the party: 3 players or fewer keep the base 17×13 arena;
   every player beyond the third adds one outer ring (4 → 19×15, 8 → 27×23). */
export function createGame(players){
  const ring=Math.max(0,players.length-3);
  const cols=RULES.baseCols+2*ring,rows=RULES.baseRows+2*ring;
  const g={...RULES,cols,rows,phase:'countdown',time:-RULES.countdown,tiles:Array(cols*rows).fill(null),players:players.map(p=>({...p})),winners:[],round:1};
  const c0=3.5,c1x=cols-3.5,c1y=rows-3.5,mx=(cols-1)/2+.5,my=(rows-1)/2+.5;
  const starts=[[c0,c0],[c1x,c1y],[c1x,c0],[c0,c1y],[mx,c0],[mx,c1y],[c0,my],[c1x,my]];
  g.players.forEach((p,i)=>{[p.x,p.y]=starts[i%8];Object.assign(p,{alive:true,jump:0,cooldown:0,dx:0,dy:0,fallAt:null,eliminatedAt:null,target:null});});
  return resetResults(g);
}
export function tileIndex(g,x,y){const c=Math.floor(x),r=Math.floor(y);return c<0||r<0||c>=g.cols||r>=g.rows?-1:r*g.cols+c;}
export function exists(g,x,y,at=g.time){const i=tileIndex(g,x,y);return i>=0&&(g.tiles[i]===null||g.tiles[i]>at);}
/* Forgiving hitbox: while the slime's center is only slightly past the edge of
   a hole, a solid neighbor tile still supports it. Committed steps past the
   support radius (and walking off the map) fall. */
function supported(g,p,at=g.time){
  if(tileIndex(g,p.x,p.y)<0)return false;                 // off the map: never supported
  const x=Math.floor(p.x),y=Math.floor(p.y);
  for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    const i=tileIndex(g,nx,ny);
    if(i<0||!(g.tiles[i]===null||g.tiles[i]>at))continue;
    if(Math.max(Math.abs(p.x-(nx+.5)),Math.abs(p.y-(ny+.5)))<=.68)return true;
  }
  return false;
}
/* The tile that actually carries the slime's weight: normally the one under
   the center; while hovering over a hole edge, the solid neighbor supporting
   it. That tile starts its decay, so edge-walking still cracks the ground. */
function steppedTile(g,p){
  const i=tileIndex(g,p.x,p.y);
  if(i>=0&&(g.tiles[i]===null||g.tiles[i]>g.time))return i;
  const x=Math.floor(p.x),y=Math.floor(p.y);
  for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    const j=tileIndex(g,nx,ny);
    if(j<0||!(g.tiles[j]===null||g.tiles[j]>g.time))continue;
    if(Math.max(Math.abs(p.x-(nx+.5)),Math.abs(p.y-(ny+.5)))<=.68)return j;
  }
  return -1;
}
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
// Locate the support loss within this movement frame, rather than grouping
// distinct edge crossings at the same frame-end timestamp.
function lostSupportAt(g,p,x0,y0,x1,y1,from,to){
  const safe=at=>{const k=to>from?(at-from)/(to-from):1,q={...p,x:x0+(x1-x0)*k,y:y0+(y1-y0)*k};return exists(g,q.x,q.y,at)||supported(g,q,at);};
  if(!safe(from))return from;
  let a=from,b=to;for(let i=0;i<20;i++){const mid=(a+b)/2;if(safe(mid))a=mid;else b=mid;}
  return b;
}
export function stepPlayer(g,p,dt,input={}, {predict=false}={}){
  if(!p.alive)return;
  // Falling: no control; death is declared when the fall ends.
  if(p.fallAt!==null){if(!predict&&g.time+1e-9>=p.fallAt+g.fallTime){p.alive=false;p.eliminatedAt=p.fallAt;}return;}
  const from=Math.max(0,g.time-dt),oldX=p.x,oldY=p.y,oldJump=p.jump;
  let dx=Number.isFinite(input.x)?Math.max(-1,Math.min(1,input.x)):0,dy=Number.isFinite(input.y)?Math.max(-1,Math.min(1,input.y)):0;
  const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
  if(p.jump<=0&&!exists(g,p.x,p.y)&&!supported(g,p)){p.fallAt=lostSupportAt(g,p,oldX,oldY,p.x,p.y,from,g.time);p.dx=p.dy=0;return;}
  if(p.jump<=0){const s=steppedTile(g,p);if(!predict&&s>=0&&g.tiles[s]===null)g.tiles[s]=g.time+g.collapse;}
  // No cooldown: any grounded press jumps again right away.
  if(input.jump&&p.jump<=0){p.jump=g.jumpDuration;}
  p.dx=dx;p.dy=dy;if(dx)p.face=Math.sign(dx);
  const speed=g.speed;
  // Axis-split grounded movement: resolve X then Y so diagonal steps can't
  // clip a hole corner; supported() forgives steps that barely cross an edge.
  p.x+=dx*speed*dt;
  if(p.jump<=0&&!exists(g,p.x,p.y)&&!supported(g,p)){p.fallAt=lostSupportAt(g,p,oldX,oldY,p.x,p.y,from,g.time);p.dx=p.dy=0;return;}
  p.y+=dy*speed*dt;p.jump=Math.max(0,p.jump-dt);
  if(p.jump<=0){
    if(!exists(g,p.x,p.y)&&!supported(g,p)){
      p.fallAt=oldJump>0?lostSupportAt(g,p,p.x,p.y,p.x,p.y,from+Math.min(oldJump,dt),g.time):lostSupportAt(g,p,oldX,oldY,p.x,p.y,from,g.time);
      p.dx=p.dy=0;return;
    }
    const s=steppedTile(g,p);if(!predict&&s>=0&&g.tiles[s]===null)g.tiles[s]=g.time+g.collapse;
  }
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended'||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.05,Math.max(0,g.duration-g.time));g.time+=dt;
  if(g.time<0)return;
  g.phase='playing';
  // Outer rings warn for three seconds, beginning at 45s. Never overwrite earlier cracks.
  if(g.time>=45){const ring=Math.min(5,Math.floor((g.time-45)/12));for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
    if(Math.min(x,y,g.cols-1-x,g.rows-1-y)<=ring){const i=y*g.cols+x;g.tiles[i]=Math.min(g.tiles[i]??Infinity,48+Math.min(x,y,g.cols-1-x,g.rows-1-y)*12);}
  }}
  for(const p of g.players)stepPlayer(g,p,dt,p.bot?botInput(g,p):(inputs[p.id]||{}));
  const alive=g.players.filter(p=>p.alive);
  const falling=alive.some(p=>p.fallAt!==null);
  if(!falling&&alive.length<=1||g.time>=g.duration){
    for(const p of alive)if(p.fallAt!==null){p.alive=false;p.eliminatedAt=p.fallAt;}
    g.phase='ended';awardPoints(g);
  }
}
