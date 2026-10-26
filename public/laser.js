// Laser Hop — freely move and jump over full-height right-to-left beams.
import {COLORS,awardPoints,createPlayer as basePlayer} from './engine.js';
export {COLORS};

export const RULES=Object.freeze({cols:18,countdown:3,duration:90,spawnX:5.4,
  startSpeed:3.2,speedStep:.65,maxSpeed:12.3,moveSpeed:3.75,edgeMargin:.5,
  firstGap:1.8,minGap:1.25,gapStep:.04,beamWarning:.4,
  jumpDuration:.8,jumpPeak:1.2,clearance:.3,bodyRadius:.23,beamWidth:.12});
const EPS=1e-9;
export function speedForWave(wave){return Math.min(RULES.maxSpeed,RULES.startSpeed+Math.max(0,wave-1)*RULES.speedStep);}
export function gapForWave(wave){return Math.max(RULES.minGap,RULES.firstGap-Math.max(0,wave-1)*RULES.gapStep);}
export function createPlayer(id,name,bot=false,color=null,hat=0){return basePlayer(id,name,bot,color,hat);}
export function createGame(players){
  const g={...RULES,rows:players.length*2+2,phase:'countdown',time:-RULES.countdown,
    wave:0,speed:RULES.startSpeed,cleared:0,lasers:[],nextLaserAt:0,winners:[],endReason:null,
    players:players.map((p,i)=>({...p,x:RULES.spawnX,y:(i+.5)*(players.length*2+2)/players.length,alive:true,dx:0,dy:0,face:1,
      jump:0,jumpAt:null,jumpHeld:false,fallAt:null,eliminatedAt:null,hitWave:null,
      cleared:0,botWave:0}))};
  return g;
}
export function jumpHeight(p,at){
  if(p.jumpAt===null)return 0;
  const age=(at-p.jumpAt)/RULES.jumpDuration;
  return age>0&&age<1?4*RULES.jumpPeak*age*(1-age):0;
}
function launch(g){
  g.wave++;g.speed=speedForWave(g.wave);
  const x=g.cols+.5;
  g.lasers.push({id:g.wave,x,speed:g.speed,moveAt:g.time+g.beamWarning,cleared:false,passed:[]});
  // Emit before the previous beam leaves. Compensate for the faster next beam
  // so even at the far left they retain a jumpable gap instead of catching up.
  const travel=x-g.edgeMargin+g.bodyRadius+g.beamWidth/2;
  g.nextLaserAt=g.time+gapForWave(g.wave)+travel/g.speed-travel/speedForWave(g.wave+1);
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function direction(input){
  let x=Number.isFinite(input?.x)?clamp(input.x,-1,1):0,y=Number.isFinite(input?.y)?clamp(input.y,-1,1):0;
  const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}return {x,y};
}
function botInput(g,p,index){
  const beat=Math.floor(g.time/2.6),tx=g.spawnX+Math.sin(beat*1.7+index*2.1)*2.6;
  const ty=.9+(.5+.5*Math.sin(beat*1.3+index*2.7))*(g.rows-1.8);
  const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);
  const move=d<.06?{x:0,y:0}:{x:dx/d*Math.min(1,d/(g.moveSpeed*.03)),y:dy/d*Math.min(1,d/(g.moveSpeed*.03))};
  // Stop changing horizontal approach speed near a beam; wandering through a
  // target or choosing a new target mid-jump must not invalidate its timing.
  if(g.lasers.some(b=>Math.abs(b.x-p.x)/b.speed+Math.max(0,(b.moveAt??0)-g.time)<1.2))move.x=0;
  if(p.jump>EPS)return {...move,jump:false};
  const vx=(p.x<=g.edgeMargin+EPS&&move.x<0)||(p.x>=g.cols-g.edgeMargin-EPS&&move.x>0)?0:move.x*g.moveSpeed;
  const approaches=g.lasers.map(beam=>({beam,until:(beam.x-p.x)/(beam.speed+vx)+Math.max(0,(beam.moveAt??0)-g.time)}))
    .filter(a=>Number.isFinite(a.until)&&a.until>=0).sort((a,b)=>a.until-b.until);
  const first=approaches[0];if(!first)return {...move,jump:false};
  // Different timing errors make practice rivals fallible as the tempo rises.
  // They use the same jump arc and swept collision rules as the human player.
  const error=Math.sin(first.beam.id*2.39+index*4.17)*(.025+first.beam.id*.018*(1+index*.12));
  const jump=first.until<=g.jumpDuration/2-error+EPS;
  if(jump)p.botWave=first.beam.id;
  return {...move,jump};
}
// Earliest unsafe contact during a tick. Checking the entire overlap interval
// catches both a fast beam crossing between frames and landing inside a beam.
function hitTime(g,p,beam,motion,from,to){
  const radius=g.bodyRadius+g.beamWidth/2,speed=from+EPS>=(beam.moveAt??0)?beam.speed:0;
  const duration=to-from,ends=[0,duration];
  // Movement stops at the edge. Split there so wall-clamped movement does not
  // create phantom laser hits or let a player outrun a beam through the wall.
  const wall=(motion.vx>0?g.cols-g.edgeMargin:g.edgeMargin);
  const stop=motion.vx?(wall-motion.x)/motion.vx:Infinity;
  if(stop>EPS&&stop<duration-EPS)ends.splice(1,0,stop);
  for(let i=1;i<ends.length;i++){
    const start=ends[i-1],end=ends[i],x=clamp(motion.x+motion.vx*start,g.edgeMargin,g.cols-g.edgeMargin);
    const vx=start+EPS>=stop?0:motion.vx,relative=beam.x-speed*start-x,velocity=-speed-vx;
    let a=start,b=end;
    if(Math.abs(velocity)<EPS){if(Math.abs(relative)>radius+EPS)continue;}
    else{
      const first=(-radius-relative)/velocity,last=(radius-relative)/velocity;
      a=Math.max(start,start+Math.min(first,last));b=Math.min(end,start+Math.max(first,last));
      if(a>b+EPS)continue;
    }
    a+=from;b+=from;
    if(p.jumpAt===null)return a;
    const edge=g.jumpDuration/2*(1-Math.sqrt(1-g.clearance/g.jumpPeak));
    const safeStart=p.jumpAt+edge,safeEnd=p.jumpAt+g.jumpDuration-edge;
    if(a<safeStart-EPS||a>safeEnd+EPS)return a;
    if(b>safeEnd+EPS)return Math.max(a,safeEnd);
  }
  return null;
}
function finish(g,reason){
  g.phase='ended';g.endReason=reason;
  g.winners=g.players.filter(p=>p.alive).map(p=>p.id);awardPoints(g);
}
function prepareMotion(g,p,input,from){
  const move=direction(input),pressed=Boolean(input?.jump);
  if(pressed&&!p.jumpHeld&&p.jump<=EPS)p.jumpAt=from;
  p.jumpHeld=pressed;
  return {x:p.x,y:p.y,vx:move.x*g.moveSpeed,vy:move.y*g.moveSpeed};
}
function applyMotion(g,p,m,elapsed){
  p.x=clamp(m.x+m.vx*elapsed,g.edgeMargin,g.cols-g.edgeMargin);
  p.y=clamp(m.y+m.vy*elapsed,g.edgeMargin,g.rows-g.edgeMargin);
  p.dx=p.alive&&elapsed>EPS?(p.x-m.x)/elapsed/g.moveSpeed:0;
  p.dy=p.alive&&elapsed>EPS?(p.y-m.y)/elapsed/g.moveSpeed:0;
  if(m.vx)p.face=Math.sign(m.vx);
}
// Client prediction shares movement/jump integration without predicting hits,
// removals, winners or points. The authoritative step below owns those events.
export function stepPlayer(g,p,dt,input={}){
  if(!p.alive)return;
  const motion=prepareMotion(g,p,input,g.time-dt);applyMotion(g,p,motion,dt);
  p.jump=p.jumpAt===null?0:Math.max(0,p.jumpAt+g.jumpDuration-g.time);
}
function advance(g,dt,inputs){
  const from=g.time,to=from+dt,motions=new Map();
  g.players.forEach((p,i)=>{
    if(!p.alive)return;
    motions.set(p.id,prepareMotion(g,p,p.bot?botInput(g,p,i):inputs[p.id],from));
  });
  const hits=[];
  for(const p of g.players){
    if(!p.alive)continue;
    let first=null;
    for(const beam of g.lasers){
      const at=hitTime(g,p,beam,motions.get(p.id),from,to);
      if(at!==null&&(!first||at<first.at))first={p,at,wave:beam.id};
    }
    if(first)hits.push(first);
  }
  hits.sort((a,b)=>a.at-b.at);
  let end=to;
  for(let i=0;i<hits.length;){
    let j=i+1;while(j<hits.length&&Math.abs(hits[j].at-hits[i].at)<EPS)j++;
    // Resolve simultaneous contacts together, independent of roster order.
    for(let k=i;k<j;k++)Object.assign(hits[k].p,{alive:false,jump:0,eliminatedAt:hits[i].at,hitWave:hits[k].wave});
    if(g.players.filter(p=>p.alive).length<=1){end=hits[i].at;g.time=end;finish(g,'survival');break;}
    i=j;
  }
  g.time=end;
  for(const p of g.players){
    const m=motions.get(p.id);if(!m)continue;
    const elapsed=Math.max(0,(p.alive?end:p.eliminatedAt)-from);
    applyMotion(g,p,m,elapsed);
  }
  for(const beam of g.lasers){
    if(from+EPS>=(beam.moveAt??0))beam.x-=beam.speed*(end-from);
    beam.passed??=[];
    for(const p of g.players)if(p.alive&&!beam.passed.includes(p.id)&&beam.x<p.x-g.bodyRadius-g.beamWidth/2-EPS){
      beam.passed.push(p.id);p.cleared++;
    }
    if(!beam.cleared&&beam.x<g.spawnX-g.bodyRadius-g.beamWidth/2-EPS){
      beam.cleared=true;g.cleared++;
    }
  }
  g.lasers=g.lasers.filter(b=>b.x>-1);
  for(const p of g.players)p.jump=p.alive&&p.jumpAt!==null?Math.max(0,p.jumpAt+g.jumpDuration-g.time):0;
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended')return;
  let left=Number.isFinite(dt)?Math.min(.05,Math.max(0,dt)):0;
  while(left>EPS&&g.phase!=='ended'){
    if(g.phase==='countdown'){
      const slice=Math.min(left,-g.time);g.time+=slice;left-=slice;
      if(g.time>=-EPS){g.time=0;g.phase='playing';}else continue;
    }
    if(g.players.filter(p=>p.alive).length<=1){finish(g,'survival');break;}
    if(g.time+EPS>=g.duration){g.time=g.duration;finish(g,'time');break;}
    if(g.time+EPS>=g.nextLaserAt)launch(g);
    const starts=g.lasers.map(b=>(b.moveAt??0)-g.time).filter(delay=>delay>EPS);
    const slice=Math.min(left,.01,g.duration-g.time,g.nextLaserAt-g.time,...starts);
    advance(g,slice,inputs);left-=slice;
    if(g.phase!=='ended'&&g.time+EPS>=g.duration){g.time=g.duration;finish(g,'time');}
  }
}
