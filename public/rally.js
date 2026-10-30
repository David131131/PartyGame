import {resetResults,settlePlacements,compareNumber} from './scoring.js';
import {createPlayer as basePlayer,COLORS} from './engine.js';
import {TRACK,pointAt,nearestRoad,arcDelta,gridSlot,crossStartFinish,crossCheckpoint} from './rallyTrack.js';
export {TRACK,COLORS};
export const RULES=Object.freeze({laps:2,duration:120,countdown:3,speed:440,acceleration:245,
  nitroSpeed:650,nitroCost:35,nitroDuration:1.15,grassSpeed:195,brakeSpeed:145,
  radius:29,turnRate:1.35,driftTurnRate:2.35,grip:10,driftGrip:3.7,gates:16,finishGrace:10});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function createPlayer(id,name,bot=false,color=null,hat=0){return basePlayer(id,name,bot,color,hat);}
export function createGame(players){
  return resetResults({...RULES,inputMode:'rally',phase:'ready',time:-RULES.countdown,winners:[],firstFinishAt:null,endReason:null,
    players:players.map((p,i)=>{
      const start=gridSlot(i,players.length);
      return {...p,x:start.x,y:start.y,angle:start.angle,vx:0,vy:0,gridLane:start.lane,gridRow:start.row,
        speed:0,alive:true,progress:start.distance,roadS:start.s,checkpoint:0,lap:1,finishTime:null,
        nitro:70,boostLeft:0,miniBoost:0,nitroHeld:false,drifting:false,driftCharge:0,
        driftAward:0,offroad:false,slip:0,hitAt:-10,hitSerial:0,recoverAt:-10,
        lapStartedAt:0,lastLap:null,bestLap:null};
    })});
}
export function compareRacers(a,b){
  if(a.finishTime!==null||b.finishTime!==null)return compareNumber(a.finishTime??Infinity,b.finishTime??Infinity);
  if(a.alive!==b.alive)return a.alive?-1:1;
  return compareNumber(b.checkpoint,a.checkpoint)||compareNumber(b.progress,a.progress);
}
export function standings(g){return [...g.players].sort(compareRacers);}
export function finishRemaining(g){return g.firstFinishAt===null?null:Math.max(0,g.firstFinishAt+g.finishGrace-g.time);}
export function start(g){if(g.phase==='ready')g.phase='countdown';}
// Party rooms call this after the intro hold; solo calls start() from its button.
export function needsStart(g){return g.phase==='ready';}
function impact(g,p,strength){if(strength>45&&g.time-p.hitAt>.32){p.hitAt=g.time;p.hitSerial++;p.hitStrength=Math.min(1,strength/400);}}
function wall(g,p,nx,ny,depth){
  p.x+=nx*depth;p.y+=ny*depth;
  const into=p.vx*nx+p.vy*ny;
  if(into<0){p.vx-=1.35*into*nx;p.vy-=1.35*into*ny;impact(g,p,-into);}
}
export function recover(g,p){
  if(g.phase!=='playing'||p.finishTime!==null||g.time-p.recoverAt<2)return false;
  // Return to the last earned gate, never advance a lap or skip a corner.
  const distance=Math.max(0,p.checkpoint*TRACK.length/g.gates-55),at=pointAt(distance);
  Object.assign(p,{x:at.x,y:at.y,angle:at.angle,vx:0,vy:0,speed:0,roadS:at.s,
    progress:distance,lap:Math.min(g.laps,1+Math.floor(distance/TRACK.length)),boostLeft:0,miniBoost:0,
    drifting:false,driftCharge:0,nitro:Math.max(0,p.nitro-15),recoverAt:g.time});
  return true;
}
export function botInput(g,p,index=0){
  const near=nearestRoad(p.x,p.y),look=105+p.speed*.27,target=pointAt(near.s+look);
  // Hold the starting lane while the pack accelerates, then merge gradually.
  const opening=clamp((1200-p.progress)/800,0,1);
  const lane=(p.gridLane||0)*opening+Math.sin(near.s/540+index*2)*26*(1-opening),tx=target.x-target.ty*lane,ty=target.y+target.tx*lane;
  const error=angleDelta(p.angle,Math.atan2(ty-p.y,tx-p.x));
  const turn=Math.abs(angleDelta(pointAt(near.s+55).angle,pointAt(near.s+320).angle));
  const drifting=Math.abs(error)>.2&&Math.abs(error)<.65&&p.speed>220&&!p.offroad;
  return {steer:clamp(error*3,-1,1),brake:Math.abs(error)>.73||turn>1.05,
    drift:drifting,nitro:Math.abs(error)<.12&&turn<.28&&!p.offroad&&p.boostLeft<=0&&p.nitro>=g.nitroCost};
}
function drive(g,p,dt,input){
  const steer=clamp(Number.isFinite(input.steer)?input.steer:0,-1,1);
  if(input.recover){recover(g,p);return;}
  const road=nearestRoad(p.x,p.y);p.offroad=road.distance>road.width/2-6;
  p.boostLeft=Math.max(0,p.boostLeft-dt);p.miniBoost=Math.max(0,p.miniBoost-dt);
  if(input.nitro&&!p.nitroHeld&&p.nitro>=g.nitroCost&&!p.offroad&&p.boostLeft<=0){
    p.nitro-=g.nitroCost;p.boostLeft=g.nitroDuration;
  }
  p.nitroHeld=Boolean(input.nitro);
  const drift=Boolean(input.drift&&Math.abs(steer)>.08&&p.speed>140&&!p.offroad&&!input.brake);
  if(drift)p.driftCharge=Math.min(2,p.driftCharge+dt);
  else if(p.drifting){
    if(p.driftCharge>=.4){p.driftAward=10+Math.min(25,p.driftCharge*14);p.nitro=Math.min(100,p.nitro+p.driftAward);p.miniBoost=.32+Math.min(.48,p.driftCharge*.24);p.driftAwardAt=g.time;}
    p.driftCharge=0;
  }
  p.drifting=drift;p.nitro=Math.min(100,p.nitro+dt*2.5);
  const target=p.offroad?g.grassSpeed:input.brake?g.brakeSpeed:p.boostLeft>0?g.nitroSpeed:p.miniBoost>0?g.speed*1.15:g.speed;
  const turning=(drift?g.driftTurnRate:g.turnRate)*clamp(p.speed/290,.15,1);
  p.angle+=steer*turning*dt;
  const fx=Math.cos(p.angle),fy=Math.sin(p.angle);
  let forward=p.vx*fx+p.vy*fy,lateral=-p.vx*fy+p.vy*fx;
  forward+=clamp(target-forward,-(input.brake?690:p.offroad?500:380)*dt,(p.boostLeft>0?520:g.acceleration)*dt);
  lateral*=Math.exp(-(p.offroad?6:drift?g.driftGrip:g.grip)*dt);
  p.vx=fx*forward-fy*lateral;p.vy=fy*forward+fx*lateral;
  // Boost release and braking use the deceleration above, rather than abruptly
  // clamping a moving kart back to cruising speed in a single physics step.
  const max=g.nitroSpeed+20,speed=Math.hypot(p.vx,p.vy);
  if(speed>max&&!p.offroad){p.vx*=max/speed;p.vy*=max/speed;}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.slip=Math.atan2(lateral,Math.max(1,forward));
  // A soft grass shoulder followed by a real safety fence. Swept small steps
  // below keep boosted karts from tunnelling through the boundary or each other.
  const edge=nearestRoad(p.x,p.y),limit=edge.width/2+80-g.radius;
  if(edge.distance>limit){const nx=(edge.x-p.x)/edge.distance,ny=(edge.y-p.y)/edge.distance;wall(g,p,nx,ny,edge.distance-limit);}
  for(const b of TRACK.bumpers){
    const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy),radius=g.radius+b.radius;
    if(d<radius){const nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0;wall(g,p,nx,ny,radius-d);}
  }
}
export function resolveCollisions(g){
  for(let i=0;i<g.players.length;i++)for(let j=i+1;j<g.players.length;j++){
    const a=g.players[i],b=g.players[j];if(!a.alive||!b.alive||a.finishTime!==null||b.finishTime!==null)continue;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),diameter=g.radius*2;
    if(d>=diameter)continue;
    const nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0,overlap=(diameter-d)/2+.02;
    a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
    const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
    if(relative<0){
      const impulse=-relative*.74;
      a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
      impact(g,a,-relative);impact(g,b,-relative);
    }
  }
}
export function drivingInput(raw={}){
  return {steer:raw.steer??raw.x??0,brake:raw.brake??(Number(raw.y)>0||raw.action===true),
    drift:raw.drift??raw.dash===true,nitro:raw.nitro??raw.jump===true,recover:raw.recover??raw.interact===true};
}
// Client prediction shares the real driving/terrain/bumper physics. Opponents
// are disposable copies; checkpoints, finish times and scores stay authoritative.
export function stepPlayer(g,p,dt,raw={},options={}){
  if(g.phase!=='playing'||!p.alive||p.finishTime!==null)return;
  let left=Number.isFinite(dt)?clamp(dt,0,.1):0,elapsed=0;
  const input=drivingInput(raw);
  while(left>1e-8){
    const slice=Math.min(left,1/120);left-=slice;elapsed+=slice;
    const ctx={...g,time:g.time-dt+elapsed};drive(ctx,p,slice,input);
    if(options.predict){
      const ahead=clamp((options.ahead||0)+elapsed,0,.12);
      const others=g.players.filter(q=>q.id!==p.id).map(q=>({...q,x:q.x+(q.vx||0)*ahead,y:q.y+(q.vy||0)*ahead}));
      resolveCollisions({...ctx,players:[p,...others]});
    }
    p.speed=Math.hypot(p.vx,p.vy);
    const near=nearestRoad(p.x,p.y),delta=arcDelta(p.roadS,near.s);p.roadS=near.s;
    if(Math.abs(delta)<Math.max(48,p.speed*slice*2.5))p.progress+=delta;
  }
}
function progress(g,p,from,dt,before){
  const near=nearestRoad(p.x,p.y),delta=arcDelta(p.roadS,near.s);p.roadS=near.s;
  // Adjacent arms of a hairpin cannot teleport the lap counter forward.
  if(Math.abs(delta)<Math.max(48,p.speed*dt*2.5))p.progress+=delta;
  const gate=TRACK.length/g.gates;
  // Recovery is a teleport, not a driven crossing. Keep the same protection
  // for large corrections instead of granting a gate along the jump segment.
  const crossingMove=p.recoverAt<=from&&Math.hypot(p.x-before.x,p.y-before.y)<=Math.max(48,p.speed*dt*2.5);
  while(crossingMove&&p.checkpoint<g.gates*g.laps){
    const next=p.checkpoint+1,lapLine=next%g.gates===0;
    const crossing=lapLine?crossStartFinish(before,p):crossCheckpoint(before,p,next,g.gates);
    if(crossing===null)break;
    p.checkpoint++;
    // Hairpin projections can jump between adjacent road segments. Rebase at
    // every earned gate so an old estimate cannot block the next gate/lap.
    p.progress=next*gate+arcDelta(next*gate%TRACK.length,near.s);
    if(lapLine){
      const at=from+dt*crossing;
      p.lastLap=at-p.lapStartedAt;p.bestLap=p.bestLap===null?p.lastLap:Math.min(p.bestLap,p.lastLap);p.lapStartedAt=at;
      if(p.checkpoint===g.gates*g.laps){
        p.x=before.x+(p.x-before.x)*crossing;p.y=before.y+(p.y-before.y)*crossing;
        p.progress=p.checkpoint*gate;p.roadS=0;
        p.finishTime=at;p.vx=p.vy=p.speed=0;p.drifting=false;p.boostLeft=p.miniBoost=0;
        if(g.firstFinishAt===null||at<g.firstFinishAt)g.firstFinishAt=at;
      }
    }
  }
  p.lap=Math.min(g.laps,1+Math.floor(p.checkpoint/g.gates));
}
function finish(g,reason){
  g.phase='ended';g.endReason=reason;const ranked=settlePlacements(g,compareRacers);
  g.winners=ranked.filter(r=>r.place===1&&(r.player.alive||r.player.finishTime!==null)).map(r=>r.player.id);
  for(const p of g.players){p.vx=p.vy=p.speed=0;p.drifting=false;p.boostLeft=p.miniBoost=0;}
}
export function step(g,dt,inputs={}){
  if(g.phase==='ready'||g.phase==='ended')return;
  let left=Number.isFinite(dt)?clamp(dt,0,.1):0;
  while(left>1e-8&&g.phase!=='ended'){
    // Stop exactly at the first finisher's deadline so nobody moves past the
    // positions used for settlement. A late finish still gets the full window.
    const deadline=g.firstFinishAt===null?g.duration:g.firstFinishAt+g.finishGrace;
    if(deadline-g.time<=1e-8){g.time=deadline;finish(g,g.firstFinishAt===null?'time':'finish');break;}
    const slice=Math.min(left,1/120,deadline-g.time);left-=slice;
    if(g.phase==='countdown'){g.time+=slice;if(g.time>=0){g.time=0;g.phase='playing';}continue;}
    const from=g.time,before=g.players.map(p=>({x:p.x,y:p.y}));g.time+=slice;
    g.players.forEach((p,i)=>{
      if(!p.alive||p.finishTime!==null)return;
      if(p.bot){drive(g,p,slice,botInput(g,p,i));return;}
      const raw=inputs[p.id]||{};
      drive(g,p,slice,drivingInput(raw));
    });
    resolveCollisions(g);
    for(const [i,p] of g.players.entries())if(p.alive&&p.finishTime===null){p.speed=Math.hypot(p.vx,p.vy);progress(g,p,from,slice,before[i]);}
    const endAt=g.firstFinishAt===null?g.duration:g.firstFinishAt+g.finishGrace;
    if(endAt-g.time<=1e-8){g.time=endAt;finish(g,g.firstFinishAt===null?'time':'finish');}
  }
}
