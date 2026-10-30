import {resetResults,settlePlacements,compareNumber} from './scoring.js';
import {COLORS,createPlayer as basePlayer} from './engine.js';
import {CHECKPOINTS,DECKS,HAZARDS,ASSIST_SWITCHES,WAYPOINTS,deckAt,floorAt,contains,hazardAt,waypointAt} from './scrambleCourse.js';
export {COLORS,CHECKPOINTS};
export const RULES=Object.freeze({duration:180,countdown:3,finishGrace:20,speed:4.9,radius:.36,
  gravity:18,jumpSpeed:7.5,coyote:.1,jumpBuffer:.12,respawnDelay:1,spawnProtection:1});
const EPS=1e-8,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const createPlayer=(id,name,bot=false,color=null,hat=0)=>basePlayer(id,name,bot,color,hat);
function spawn(g,p){
  const cp=CHECKPOINTS[p.checkpoint],index=g.players.indexOf(p),safeDeck=DECKS.find(d=>d.id===cp.deck);
  const spacing=Math.min(.7,(safeDeck.h-1.4)/Math.max(1,g.players.length-1));
  p.x=cp.x;p.y=cp.y+(index-(g.players.length-1)/2)*spacing;p.z=0;p.vz=0;
  p.heading=0;
  p.knockX=p.knockY=p.vx=p.vy=0;p.grounded=true;p.groundId=cp.deck;p.status='running';p.alive=true;
  p.jumpHeld=p.resetHeld=p.helpHeld=false;p.jumpBufferedUntil=-10;p.lastGrounded=g.time;
  p.protectedUntil=g.time+g.spawnProtection;p.spawnShield=true;p.respawnSerial++;
  p.progress=p.checkpoint;
  p.botWaitUntil=Math.max(0,g.time)+(p.bot ? .5+index*.21 : 0);
  p.waypoint=WAYPOINTS.findIndex((_,i)=>waypointAt(i,g.time).x>cp.x+.8);if(p.waypoint<0)p.waypoint=WAYPOINTS.length-1;
}
export function createGame(roster){
  const g={...RULES,inputMode:'scramble',phase:'ready',time:-RULES.countdown,firstFinishAt:null,winners:[],endReason:null,events:[],nextEvent:1,
    assists:ASSIST_SWITCHES.map(s=>({id:s.id,until:-10,pressedAt:-10,readyAt:0,by:null,serial:0})),
    players:roster.map(p=>({...p,connected:true,checkpoint:0,status:'running',finishTime:null,deaths:0,respawnSerial:-1,
      jumpSerial:0,hitSerial:0,landSerial:0,hitAt:-10,fallAt:null,face:1,waypoint:0,botHelpedCheckpoint:0}))};
  for(const p of g.players)spawn(g,p);
  // Ready/countdown never consumes a participant's initial protection.
  for(const p of g.players)p.protectedUntil=g.spawnProtection;
  return resetResults(g);
}
export function start(g){if(g.phase==='ready')g.phase='countdown';}
export const needsStart=g=>g.phase==='ready';
export function disconnect(g,id){
  const p=g.players.find(p=>p.id===id);if(!p)return;
  p.connected=false;p.alive=false;p.vx=p.vy=p.knockX=p.knockY=0;
  if(p.finishTime===null){p.status='left';p.progress=p.checkpoint;}
}
export function finishRemaining(g){return g.firstFinishAt===null?null:Math.max(0,Math.min(g.duration,g.firstFinishAt+g.finishGrace)-g.time);}
export function compareRunners(a,b){
  if(a.finishTime!==null||b.finishTime!==null)return compareNumber(a.finishTime??Infinity,b.finishTime??Infinity);
  if(a.connected===false||b.connected===false)return Number(b.connected!==false)-Number(a.connected!==false);
  return compareNumber(b.checkpoint,a.checkpoint)||compareNumber(b.progress,a.progress);
}
export function standings(g){return [...g.players].sort(compareRunners);}
export function spectatorView(g,me,current=null,direction=0){
  const self=g.players.find(p=>p.id===me)||g.players[0],active=g.phase==='playing'&&self.finishTime!==null;
  if(!active)return {active:false,target:self,candidates:[]};
  const others=standings(g).filter(p=>p.id!==self.id&&p.connected!==false),running=others.filter(p=>p.finishTime===null),candidates=running.length?running:others.length?others:[self];
  const at=Math.max(0,candidates.findIndex(p=>p.id===current)),index=(at+Math.sign(direction)+candidates.length)%candidates.length;
  return {active:true,target:candidates[index],candidates};
}
function emit(g,p,type,detail={}){g.events.push({id:g.nextEvent++,type,player:p.id,x:p.x,y:p.y,time:g.time,...detail});}
export function assistInteraction(g,p){
  if(!p||p.status!=='running'||!p.grounded||g.phase!=='playing')return null;
  const bell=ASSIST_SWITCHES.find(s=>p.checkpoint>=s.checkpoint&&Math.hypot(p.x-s.x,p.y-s.y)<=s.radius);
  if(!bell)return null;const state=g.assists.find(s=>s.id===bell.id);
  return {...bell,...state,ready:g.time>=state.readyAt,remaining:Math.max(0,state.readyAt-g.time)};
}
function ringBell(g,p){
  const bell=assistInteraction(g,p);if(!bell?.ready)return;
  const state=g.assists.find(s=>s.id===bell.id);Object.assign(state,{pressedAt:g.time,until:g.time+bell.duration,readyAt:g.time+bell.cooldown,by:p.id,serial:state.serial+1});
  emit(g,p,'help',{bell:bell.id,stage:bell.stage});
}
function fall(g,p,predict=false){
  if(p.status!=='running')return;
  p.status='falling';p.alive=false;p.fallAt=g.time;p.fallX=p.x;p.fallY=p.y;p.fallZ=p.z;
  p.grounded=false;p.jumpBufferedUntil=-10;
  if(!predict){p.deaths++;p.progress=p.checkpoint;emit(g,p,'fall');}
}
function direction(input){
  let x=Number.isFinite(input.x)?clamp(input.x,-1,1):0,y=Number.isFinite(input.y)?clamp(input.y,-1,1):0;
  const d=Math.hypot(x,y);if(d>1){x/=d;y/=d;}return {x,y};
}
// Camera faces +X down the course. A/D and stick left/right move across it;
// W/up pushes away from the camera. Normalize once in the shared simulation.
export function cameraInput(input={}){const move=direction(input);return {x:-move.y,y:move.x};}
export function segmentDistance(x,y,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,k=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(x-ax-k*dx,y-ay-k*dy);
}
function hit(g,p,x,y){
  if(g.time<p.protectedUntil)return;
  p.knockX=x;p.knockY=y;p.hitAt=g.time;p.hitSerial++;p.protectedUntil=g.time+.55;p.spawnShield=false;emit(g,p,'hit');
}
function hazards(g,p){
  for(const spec of HAZARDS){
    if(Math.abs(p.x-spec.x)>4.5)continue;
    const h=hazardAt(spec,g.time,g.assists);if(h.harmless)continue;
    if(h.kind==='hammer'&&Math.hypot(p.x-h.x,p.y-h.y)<h.radius+g.radius){
      hit(g,p,Math.sign(p.x-h.x||1)*2.5,Math.sign(h.vy||p.y-h.y||1)*10);
    }else if(h.kind==='punch'&&h.mode==='active'&&h.extension>.15&&Math.hypot(p.x-h.x,p.y-h.y)<h.radius+g.radius){
      hit(g,p,1.6,h.side*10.5);
    }else if(h.kind==='spikes'&&h.extension>.2&&p.z<.95&&segmentDistance(p.x,p.y,h.x,h.y-h.length/2,h.x,h.y+h.length/2)<h.radius+g.radius){
      hit(g,p,-3,Math.sign(p.y-h.y||1)*8);
    }else if(h.kind==='slider'&&h.mode==='active'&&h.extension>.2&&segmentDistance(p.x,p.y,h.x,h.y-h.length/2,h.x,h.y+h.length/2)<h.radius+g.radius){
      hit(g,p,-4,h.side*6);
    }else if(h.kind==='roller'&&p.z<.9&&segmentDistance(p.x,p.y,h.x,h.y-h.length/2,h.x,h.y+h.length/2)<.24+g.radius){
      hit(g,p,Math.sign(p.x-h.x||-1)*7,0);
    }else if(h.kind==='crusher'&&p.z+1.3>h.bottom&&p.z<h.bottom+.58&&Math.abs(p.x-h.x)<.42+g.radius&&Math.abs(p.y-h.y)<h.length/2+g.radius){
      hit(g,p,-6,0);
    }else if(h.kind==='sweeper'&&p.z<.9){
      const dx=Math.cos(h.angle)*h.length,dy=Math.sin(h.angle)*h.length;
      if(segmentDistance(p.x,p.y,h.x-dx,h.y-dy,h.x+dx,h.y+dy)<.23+g.radius){
        const side=(p.x-h.x)*Math.cos(h.angle)+(p.y-h.y)*Math.sin(h.angle)>=0?1:-1;
        hit(g,p,-Math.sin(h.angle)*side*8.5,Math.cos(h.angle)*side*8.5);
      }
    }
  }
}
export function botInput(g,p,index=0){
  if(p.status!=='running')return {};
  const bell=assistInteraction(g,p);
  if(bell?.ready&&p.checkpoint>p.botHelpedCheckpoint&&(index+p.checkpoint)%2===0&&g.time>p.botWaitUntil-.7){p.botHelpedCheckpoint=p.checkpoint;return {interact:true};}
  if(g.time<p.botWaitUntil)return {};
  let target=waypointAt(p.waypoint,g.time);
  while(p.waypoint<WAYPOINTS.length-1&&(Math.hypot(p.x-target.x,p.y-target.y)<.45||p.x>target.x+.8))target=waypointAt(++p.waypoint,g.time);
  const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy),move={x:dx/Math.max(d,.01),y:dy/Math.max(d,.01),jump:false};
  if(!p.grounded)return move;
  // Plan a jump only when its predicted landing is supported. Waiting is a
  // normal input, not immunity, a teleport or an easier personal trap phase.
  const probe=floorAt(p.x+move.x*.65,p.y+move.y*.65,g.time+.1);
  if(!probe){
    const flight=2*g.jumpSpeed/g.gravity,landing=floorAt(p.x+move.x*g.speed*flight,p.y+move.y*g.speed*flight,g.time+flight);
    if(landing)move.jump=true;else return {x:0,y:clamp((target.y-p.y)*2,-1,1)};
  }
  for(const spec of HAZARDS){
    const ahead=spec.x-p.x;if(ahead<.7||ahead>3.2)continue;
    const eta=ahead/g.speed;
    if(spec.kind==='hammer'){
      const danger=[-.12,0,.12].some(dt=>{const h=hazardAt(spec,g.time+eta+dt,g.assists);return !h.harmless&&Math.abs(h.y-p.y)<1.25+(index%3)*.06;});
      if(danger&&ahead>1.45)return {x:0,y:clamp((9-p.y)*2,-1,1)};
    }else if(['punch','slider','crusher'].includes(spec.kind)&&!['rest','safe'].includes(hazardAt(spec,g.time+eta,g.assists).mode)&&ahead>1.45)return {x:0,y:clamp((9-p.y)*2,-1,1)};
    else if(['sweeper','spikes','roller'].includes(spec.kind)&&ahead<2.1)move.jump=true;
  }
  return move;
}
function drive(g,p,dt,input,previousTime,predict=false){
  if(p.connected===false||p.status==='left')return;
  if(p.status==='falling'){if(!predict&&g.time-p.fallAt+EPS>=g.respawnDelay)spawn(g,p);return;}
  if(p.finishTime!==null)return;
  if(input.cancel){p.jumpBufferedUntil=-10;p.jumpHeld=false;p.resetHeld=p.helpHeld=false;}
  const helpPressed=Boolean(input.interact)&&!p.helpHeld;p.helpHeld=Boolean(input.interact);
  const jump=Boolean(input.jump),reset=Boolean(input.reset||input.recover||input.action);
  if(reset&&!p.resetHeld){p.resetHeld=true;fall(g,p,predict);return;}p.resetHeld=reset;
  if(jump&&!p.jumpHeld)p.jumpBufferedUntil=g.time+g.jumpBuffer;p.jumpHeld=jump;
  if(p.grounded&&p.groundId){
    const spec=DECKS.find(d=>d.id===p.groundId);
    if(spec?.kind==='moving'){
      const before=deckAt(spec,previousTime),now=deckAt(spec,g.time);p.x+=now.x-before.x;p.y+=now.y-before.y;
    }
  }
  let floor=floorAt(p.x,p.y,g.time);
  if(p.grounded&&!floor)p.grounded=false;
  if(p.grounded)p.lastGrounded=g.time;
  if(p.jumpBufferedUntil+EPS>=g.time&&(p.grounded||g.time-p.lastGrounded<=g.coyote+EPS)&&p.vz<=0){
    p.vz=g.jumpSpeed;p.grounded=false;p.jumpBufferedUntil=-10;p.jumpSerial++;if(!predict)emit(g,p,'jump');
  }
  const beforeMove={x:p.x,y:p.y};
  const move=direction(input),control=g.time-p.hitAt<.18?.45:1;
  const belt=p.grounded&&floor?.kind==='belt'?floor:null;
  p.vx=move.x*g.speed*control+p.knockX+(belt?.beltX||0);p.vy=move.y*g.speed*control+p.knockY+(belt?.beltY||0);
  p.x+=p.vx*dt;p.y+=p.vy*dt;if(Math.abs(move.x)>.05)p.face=Math.sign(move.x);
  if(Math.hypot(move.x,move.y)>.05){const angle=Math.atan2(move.y,move.x),delta=Math.atan2(Math.sin(angle-p.heading),Math.cos(angle-p.heading));p.heading+=delta*(1-Math.exp(-18*dt));}
  p.knockX*=Math.exp(-5*dt);p.knockY*=Math.exp(-5*dt);
  if(p.spawnShield&&!contains(DECKS.find(d=>d.id===CHECKPOINTS[p.checkpoint].deck),p.x,p.y)){
    p.spawnShield=false;p.protectedUntil=Math.min(p.protectedUntil,g.time);
  }
  if(!p.grounded){
    if(p.vz>0||p.z>0){p.z+=p.vz*dt-.5*g.gravity*dt*dt;p.vz-=g.gravity*dt;}
    if(p.z<=0&&p.vz<=0){
      p.z=0;p.vz=0;floor=floorAt(p.x,p.y,g.time);
      if(floor){p.grounded=true;p.groundId=floor.id;p.lastGrounded=g.time;p.landSerial++;}
      else if(g.time-p.lastGrounded>g.coyote+EPS){fall(g,p,predict);return;}
    }
  }else{
    floor=floorAt(p.x,p.y,g.time);if(floor)p.groundId=floor.id;else p.grounded=false;
  }
  if(predict)return; // Flags, bells, impacts, respawns and scoring remain server decisions.
  hazards(g,p);if(p.status!=='running')return;
  const next=CHECKPOINTS[p.checkpoint+1],base=next&&DECKS.find(d=>d.id===next.deck);
  if(next&&p.x>=next.x&&contains(base,p.x,p.y)){
    p.checkpoint++;emit(g,p,'checkpoint');
    if(p.bot)p.botWaitUntil=g.time+1.8+(g.players.indexOf(p)%3)*.4;
    if(p.checkpoint===4){
      const fraction=p.x>beforeMove.x?clamp((next.x-beforeMove.x)/(p.x-beforeMove.x),0,1):1;
      p.finishTime=previousTime+dt*fraction;p.status='finished';p.vx=p.vy=p.knockX=p.knockY=0;p.z=p.vz=0;p.grounded=true;
      if(g.firstFinishAt===null||p.finishTime<g.firstFinishAt)g.firstFinishAt=p.finishTime;emit(g,p,'finish');
    }
  }
  const a=CHECKPOINTS[p.checkpoint],b=CHECKPOINTS[p.checkpoint+1];
  p.progress=b?p.checkpoint+clamp((p.x-a.x)/(b.x-a.x),0,.999):4;
  if(helpPressed)ringBell(g,p);
}
// The client replays exactly the server's two 120 Hz substeps per input frame.
export function stepPlayer(g,p,dt,input={},options={}){
  let left=Math.min(.1,Math.max(0,dt)),time=g.time-left;
  while(left>EPS){const slice=Math.min(left,1/120);time+=slice;left-=slice;drive({...g,time},p,slice,input,time-slice,options.predict===true);}
}
function finish(g,reason){
  g.phase='ended';g.endReason=reason;const ranked=settlePlacements(g,compareRunners);
  g.winners=ranked.filter(r=>r.place===1&&(r.player.connected!==false||r.player.finishTime!==null)).map(r=>r.player.id);
  for(const p of g.players)p.vx=p.vy=0;
}
export function step(g,dt,inputs={}){
  if(g.phase==='ready'||g.phase==='ended'||!Number.isFinite(dt)||dt<=0)return;
  let left=Math.min(dt,.1);
  while(left>EPS&&g.phase!=='ended'){
    const endAt=Math.min(g.duration,g.firstFinishAt===null?Infinity:g.firstFinishAt+g.finishGrace);
    if(endAt-g.time<=EPS){g.time=endAt;finish(g,g.firstFinishAt===null?'time':'finish');break;}
    const slice=Math.min(left,1/120,endAt-g.time),previous=g.time;left-=slice;g.time+=slice;
    if(g.phase==='countdown'){if(g.time>=-EPS){g.time=0;g.phase='playing';}continue;}
    g.players.forEach((p,i)=>drive(g,p,slice,p.bot?botInput(g,p,i):inputs[p.id]||{},previous));
    g.events=g.events.filter(e=>g.time-e.time<1.4).slice(-72);
  }
}
