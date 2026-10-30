import {resetResults,compareSurvival} from './scoring.js';
// Slime Sumo — fixed-step intent, physical bodies and momentum transfer.
import {COLORS,createPlayer as basePlayer,awardPoints} from './engine.js';
export {COLORS};
export const RULES=Object.freeze({duration:90,countdown:3,moveSpeed:3.15,bodyRadius:.68,
  chargeMax:1.3,chargeSlow:.38,launchMin:8.5,launchMax:15,launchTime:.22,
  launchExtra:.1,recovery:1.15,slipTime:.65,edgeGrace:.1,windStart:30,windPeriod:12});
const EPS=1e-9,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const createPlayer=(id,name,bot=false,color=null,hat=0)=>basePlayer(id,name,bot,color,hat);
export function createGame(players,{seed=7319}={}){
  const startRadius=7.8+Math.max(0,players.length-2)*.28;
  const g={...RULES,seed,inputMode:'sumo',phase:'ready',time:-RULES.countdown,startRadius,radius:startRadius,
    winners:[],endReason:null,events:[],nextEventId:1,players:players.map((p,i)=>{
      const angle=-Math.PI/2+i*Math.PI*2/players.length,r=3.1+players.length*.12;
      return {...p,x:Math.cos(angle)*r,y:Math.sin(angle)*r,vx:0,vy:0,dx:0,dy:0,face:1,
        facingX:-Math.cos(angle),facingY:-Math.sin(angle),alive:true,jump:0,fallAt:null,
        eliminatedAt:null,edgeTime:0,charging:false,charge:0,chargeHeld:false,
        dashLeft:0,dashX:0,dashY:0,slipLeft:0,readyAt:0,launchSerial:0,launchAt:-10,
        launchPower:0,hitAt:-10,hitSerial:0,hitStrength:0,lastHitBy:null,lastHitAt:-10,
        knockouts:0,botChargeTarget:.45+(i%4)*.2};
    })};
  g.wind=windAt(g,g.time);return resetResults(g);
}
export function start(g){if(g.phase==='ready')g.phase='countdown';}
export const needsStart=g=>g.phase==='ready';
export function disconnect(g,id){
  const p=g.players.find(p=>p.id===id);if(!p)return;
  p.connected=false;if(!p.alive)return;
  p.alive=false;p.eliminatedAt=p.fallAt=g.time;p.fallX=p.x;p.fallY=p.y;p.fallVX=p.fallVY=0;
  p.charging=p.chargeHeld=false;p.charge=p.dashLeft=p.vx=p.vy=p.dx=p.dy=0;
}
export function radiusAt(g,time=g.time){
  const t=Math.max(0,time);
  const stops=[[0,1],[12,1],[45,.72],[68,.4],[84,.16],[90,0]];
  for(let i=1;i<stops.length;i++)if(t<=stops[i][0]){
    const [a,r0]=stops[i-1],[b,r1]=stops[i];return g.startRadius*(r0+(r1-r0)*(t-a)/(b-a));
  }
  return 0;
}
export function windAt(g,time=g.time){
  if(time<g.windStart)return {phase:'calm',x:0,y:0,strength:0,remaining:g.windStart-Math.max(0,time)};
  const index=Math.floor((time-g.windStart)/g.windPeriod),age=time-g.windStart-index*g.windPeriod;
  const angle=(g.seed%17)*.37+index*2.399963;
  return {phase:age<2?'warning':age<6?'gust':'calm',x:Math.cos(angle),y:Math.sin(angle),
    strength:age>=2&&age<6?2.8+time/90:0,remaining:age<2?2-age:age<6?6-age:g.windPeriod-age};
}
function direction(input){
  let x=Number.isFinite(input.x)?clamp(input.x,-1,1):0,y=Number.isFinite(input.y)?clamp(input.y,-1,1):0;
  const d=Math.hypot(x,y);if(d>1){x/=d;y/=d;}return {x,y};
}
function event(g,type,p,power=0){
  g.events.push({id:g.nextEventId++,type,player:p.id,x:p.x,y:p.y,time:g.time,power});
}
export function botInput(g,p,index=0){
  const distance=Math.hypot(p.x,p.y),rivals=g.players.filter(q=>q.alive&&q.id!==p.id);
  const target=rivals.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  if(!target)return {};
  if(distance>g.radius-1.25)return {x:-p.x/Math.max(.01,distance),y:-p.y/Math.max(.01,distance),cancelCharge:true};
  const threat=rivals.find(q=>{
    if(q.dashLeft<=0&&(!q.charging||q.charge<.23))return false;
    const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);
    return d<4.8&&q.facingX*dx+q.facingY*dy>d*.75;
  });
  if(threat&&p.dashLeft<=0){
    // Dodge across the attack line rather than feeding a single-file train.
    const a={x:-threat.facingY,y:threat.facingX},b={x:-a.x,y:-a.y};
    const side=p.x*a.x+p.y*a.y<p.x*b.x+p.y*b.y?a:b;
    return {x:side.x-p.x*.06,y:side.y-p.y*.06,cancelCharge:true};
  }
  const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy),ready=g.time>=p.readyAt;
  const opportunity=Math.sin(g.time*.9+index*2.3)>.15;
  const charge=p.charging?p.charge<p.botChargeTarget:ready&&d<4.6&&opportunity;
  // Close in on a slightly different line; never use a speed or knockback bonus.
  const orbit=charge?0:Math.sin(g.time*.8+index*2.2)*.2;
  return {x:dx/Math.max(.01,d)-dy/Math.max(.01,d)*orbit,y:dy/Math.max(.01,d)+dx/Math.max(.01,d)*orbit,charge};
}
function drive(g,p,dt,input){
  const move=direction(input),held=Boolean(input.charge??input.dash);
  if(p.dashLeft<=0&&p.slipLeft<.35&&Math.hypot(move.x,move.y)>.01){
    const d=Math.hypot(move.x,move.y);p.facingX=move.x/d;p.facingY=move.y/d;
    if(Math.abs(move.x)>.05)p.face=Math.sign(move.x);
  }
  if(input.cancelCharge||input.action){p.charging=false;p.charge=0;}
  else{
    if(held&&!p.chargeHeld&&g.time>=p.readyAt&&p.dashLeft<=0){p.charging=true;p.charge=0;}
    if(p.charging&&held)p.charge=Math.min(g.chargeMax,p.charge+dt);
    if(p.charging&&!held){
      const power=clamp(p.charge/g.chargeMax,0,1),speed=g.launchMin+(g.launchMax-g.launchMin)*power;
      p.charging=false;p.charge=0;p.launchPower=power;p.launchAt=g.time;p.launchSerial++;
      p.dashX=p.facingX;p.dashY=p.facingY;p.vx=p.dashX*speed;p.vy=p.dashY*speed;
      p.dashLeft=g.launchTime+g.launchExtra*power;p.slipLeft=0;p.readyAt=g.time+g.recovery;
      event(g,'launch',p,power);
    }
  }
  p.chargeHeld=held;
  const dashing=p.dashLeft>0;
  if(dashing){
    p.dashLeft=Math.max(0,p.dashLeft-dt);
    if(p.dashLeft<=EPS){p.dashLeft=0;p.slipLeft=g.slipTime;}
  }else{
    const slipping=p.slipLeft>0,grip=slipping?2:10,blend=1-Math.exp(-grip*dt);
    const speed=g.moveSpeed*(p.charging?g.chargeSlow:1)*(slipping?.45:1);
    p.vx+=(move.x*speed-p.vx)*blend;p.vy+=(move.y*speed-p.vy)*blend;
    p.slipLeft=Math.max(0,p.slipLeft-dt);
  }
  p.vx+=g.wind.x*g.wind.strength*dt;p.vy+=g.wind.y*g.wind.strength*dt;
  const speed=Math.hypot(p.vx,p.vy);if(speed>22){p.vx*=22/speed;p.vy*=22/speed;}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.dx=p.vx/g.moveSpeed;p.dy=p.vy/g.moveSpeed;
}
// Prediction moves only the local body. Contacts, falls, KOs and points remain
// authoritative; speculative attacks must never mutate a shared snapshot.
export function stepPlayer(g,p,dt,input={}, {predict=false}={}){
  if(g.phase!=='playing'||!p.alive||!Number.isFinite(dt)||dt<=0)return;
  let left=Math.min(.1,dt),time=g.time-left;
  while(left>EPS){
    const slice=Math.min(left,1/120);left-=slice;time+=slice;
    drive({...g,time,wind:windAt(g,time),events:predict?[]:g.events},p,slice,input);
  }
}
function hit(g,p,by,strength){
  p.charging=false;p.charge=0;p.slipLeft=Math.max(p.slipLeft,.55);
  p.lastHitBy=by.lastHitBy&&g.time-by.lastHitAt<.7&&by.dashLeft<=0?by.lastHitBy:by.id;p.lastHitAt=g.time;
  if(g.time-p.hitAt<.12)return;
  p.hitAt=g.time;p.hitSerial++;p.hitStrength=clamp(strength/13,0,1);event(g,'hit',p,p.hitStrength);
}
export function resolveCollisions(g){
  const list=g.players.filter(p=>p.alive).sort((a,b)=>a.id.localeCompare(b.id));
  // Repeated contact passes propagate an impulse through a whole slime pile.
  for(let pass=0;pass<6;pass++)for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),diameter=g.bodyRadius*2;
    if(d>=diameter-.00001)continue;
    const nx=d>EPS?dx/d:1,ny=d>EPS?dy/d:0,overlap=(diameter-d)/2+.0001;
    a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
    const va=a.vx*nx+a.vy*ny,vb=b.vx*nx+b.vy*ny,closing=va-vb;
    if(closing<=0)continue;
    const impulse=closing*(a.dashLeft>0||b.dashLeft>0?.92:.62);
    a.vx-=nx*impulse;a.vy-=ny*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;
    if(closing>2.8){
      const source=va>=-vb?a:b,victim=source===a?b:a;hit(g,victim,source,closing);
      source.dashLeft=0;source.slipLeft=Math.max(source.slipLeft,.18);
      if(g.time-source.hitAt>=.12){source.hitAt=g.time;source.hitSerial++;source.hitStrength=clamp(closing/18,0,1);}
    }
  }
}
export function standings(g){return [...g.players].sort((a,b)=>compareSurvival(a,b));}
function finish(g,reason){
  g.phase='ended';g.endReason=reason;g.winners=g.players.filter(p=>p.alive).map(p=>p.id);awardPoints(g);
  for(const p of g.players){p.vx=p.vy=p.dx=p.dy=0;p.charging=false;p.charge=0;p.dashLeft=0;}
}
function advance(g,dt,inputs){
  g.time+=dt;g.radius=radiusAt(g);g.wind=windAt(g);
  g.players.forEach((p,i)=>{if(p.alive)drive(g,p,dt,p.bot?botInput(g,p,i):inputs[p.id]||{});});
  resolveCollisions(g);
  const falling=[];
  for(const p of g.players){
    if(!p.alive)continue;
    p.edgeTime=Math.hypot(p.x,p.y)>g.radius+.025?p.edgeTime+dt:0;
    if(p.edgeTime+EPS>=g.edgeGrace)falling.push(p);
  }
  // Batch simultaneous exits before deciding the final survivor. A genuine
  // double fall is a draw, never a winner chosen by roster iteration order.
  for(const p of falling){
    p.alive=false;p.eliminatedAt=p.fallAt=g.time-Math.max(0,p.edgeTime-g.edgeGrace);p.fallX=p.x;p.fallY=p.y;p.fallVX=p.vx;p.fallVY=p.vy;
    p.charging=false;p.charge=0;p.dashLeft=0;p.vx=p.vy=p.dx=p.dy=0;event(g,'fall',p);
    if(g.time-p.lastHitAt<4){const by=g.players.find(q=>q.id===p.lastHitBy&&q.id!==p.id);if(by)by.knockouts++;}
  }
  g.events=g.events.filter(e=>g.time-e.time<1.2).slice(-64);
  if(g.players.filter(p=>p.alive).length<=1)finish(g,'survival');
  else if(g.time>=g.duration-EPS)finish(g,'time');
}
export function step(g,dt,inputs={}){
  if(g.phase==='ready'||g.phase==='ended'||!Number.isFinite(dt)||dt<=0)return;
  let left=Math.min(.1,dt);
  while(left>EPS&&g.phase!=='ended'){
    let slice=Math.min(left,1/120);
    if(g.phase==='countdown'){
      slice=Math.min(slice,-g.time);g.time+=slice;left-=slice;
      if(g.time>=-EPS){g.time=0;g.phase='playing';}continue;
    }
    slice=Math.min(slice,g.duration-g.time);left-=slice;advance(g,slice,inputs);
  }
}
export function spectatorView(g,me,current=null,direction=0){
  const self=g.players.find(p=>p.id===me)||g.players[0],candidates=g.players.filter(p=>p.alive);
  if(self.alive||g.phase!=='playing'||!candidates.length)return {active:false,target:self,candidates:[]};
  const index=Math.max(0,candidates.findIndex(p=>p.id===current)),next=(index+Math.sign(direction)+candidates.length)%candidates.length;
  return {active:true,target:candidates[next],candidates};
}
