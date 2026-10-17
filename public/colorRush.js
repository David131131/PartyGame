// Color Rush: three seconds to claim a matching tile. Solo demo engine.
import {COLORS,awardPoints} from './engine.js';
export {COLORS};
export const PALETTE=Object.freeze([
  {name:'CORAL',fill:'#f08083',dark:'#b94e63',light:'#ffc0b5',mark:'◆'},
  {name:'BLUE',fill:'#70bbe9',dark:'#3d7fab',light:'#bbeaff',mark:'≈'},
  {name:'GREEN',fill:'#99cf77',dark:'#588f58',light:'#d8efa4',mark:'✦'},
  {name:'YELLOW',fill:'#f3d26d',dark:'#bb9147',light:'#fff0b1',mark:'●'},
  {name:'VIOLET',fill:'#ae97df',dark:'#7560ac',light:'#dfceff',mark:'+'},
  {name:'PINK',fill:'#eaa2ca',dark:'#b26c9c',light:'#ffe0ed',mark:'♥'}
]);
export const RULES=Object.freeze({cols:9,rows:7,speed:3.75,countdown:3,cueTime:3,dropTime:.85,resetTime:.65,fallTime:.55,shuffleEvery:3,duration:120,radius:.28});
export function createPlayer(id,name,bot=false,color=null,hat=0){
  return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,fallAt:null,eliminatedAt:null,score:0};
}
export function tileIndex(g,x,y){
  const tx=Math.floor(x),ty=Math.floor(y);
  return tx<0||ty<0||tx>=g.cols||ty>=g.rows?-1:ty*g.cols+tx;
}
function shuffleFloor(g){
  const tiles=Array.from({length:g.cols*g.rows},(_,i)=>i%PALETTE.length);
  for(let i=tiles.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
  g.tiles=tiles;g.boardVersion++;
}
export function createGame(players){
  const g={...RULES,players:players.map(p=>({...p})),phase:'countdown',time:-RULES.countdown,winners:[],round:1,stage:'cue',stageStartedAt:0,stageEndsAt:RULES.cueTime,target:null,boardVersion:0};
  const starts=[[1,1],[7,5],[7,1],[1,5],[4,1],[4,5],[1,3],[7,3]];
  g.players.forEach((p,i)=>{const [x,y]=starts[i%starts.length];Object.assign(p,{x:x+.5,y:y+.5,alive:true,dx:0,dy:0,face:1,jump:0,fallAt:null,eliminatedAt:null});});
  shuffleFloor(g);return g;
}
export function solidAt(g,x,y){
  const i=tileIndex(g,x,y);
  return i>=0&&(g.stage!=='drop'||g.tiles[i]===g.target);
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
  const choices=[...new Set(g.tiles)].filter(color=>color!==g.target);
  g.target=choices[Math.floor(Math.random()*choices.length)]??g.tiles[0];
}
function beginFall(g,p){if(p.fallAt===null){p.fallAt=g.time;p.dx=p.dy=0;}}
function finish(g){
  g.phase='ended';g.winners=g.players.filter(p=>p.alive&&p.fallAt===null).map(p=>p.id);awardPoints(g);
}
function botInput(g,p){
  if(g.stage!=='cue'||g.time-g.stageStartedAt<.35+(g.players.indexOf(p)%3)*.18)return {};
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
      if(g.time+1e-9>=p.fallAt+g.fallTime){p.alive=false;p.eliminatedAt=p.fallAt+g.fallTime;}
      continue;
    }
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
      if(g.stage==='cue'){
        g.stage='drop';g.stageStartedAt=g.time;g.stageEndsAt=g.time+g.dropTime;
        for(const p of g.players)if(p.alive&&p.fallAt===null&&!solidAt(g,p.x,p.y))beginFall(g,p);
      }else if(g.stage==='drop'){
        g.stage='reset';g.stageStartedAt=g.time;g.stageEndsAt=g.time+g.resetTime;
      }else{
        g.round++;if((g.round-1)%g.shuffleEvery===0)shuffleFloor(g);beginCue(g);
      }
    }
    const alive=g.players.filter(p=>p.alive),falling=alive.some(p=>p.fallAt!==null);
    // Resolve all pending falls before choosing the winner, including a shared fall.
    if(!falling&&(alive.length<=1||g.time+1e-9>=g.duration))finish(g);
  }
}
