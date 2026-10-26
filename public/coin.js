// Coin Dash — a shared exchange, dense central loot, and coin showers over gardens.
import {COLORS,POINTS} from './engine.js';
import {buildMap,walkableAt,moveBody,pathTo,lineClear,coinSites,movementSpeed} from './coinMap.js';
import {spawnDrops,openDrops} from './coinEvents.js';
export {COLORS};
export const RULES=Object.freeze({baseCols:33,baseRows:25,basePlayers:4,countdown:3,duration:300,targetBank:80,
  initialCoins:160,spawnInterval:6.5,spawnBurst:6,looseCap:320,carryCap:20,pickupRange:.55,
  speed:3.4,lightPenalty:.04,heavyThreshold:10,heavySpeed:2.3,weightPenalty:.065,minSpeed:1.65,dashDuration:.28,dashMultiplier:2.6,dashCooldown:1.5,hitRange:.7,
  bankRange:1.8,bankDuration:1.5,bankClearance:6.5,radius:.28,dropPickupDelay:.25,burstDuration:.24,flightBase:.55,flightPerTile:.035,
  dropInterval:30,dropOpenDuration:3,dropFallDuration:1.2,dropRange:1.15,rootDuration:5,wipeHits:3,lightDuration:10,
  botCarryTarget:12,botDashRange:1.8});
const EPS=1e-9,clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const hash=n=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
export function createPlayer(id,name,bot=false,color=null,hat=0){
  return {id,name,bot,color,hat,alive:true,x:0,y:0,dx:0,dy:0,face:1,jump:0,score:0,eliminatedAt:null,
    carried:0,banked:0,dropCount:0,pickupSerial:0,pickupAt:null,dashLeft:0,dashReadyAt:0,dashHeld:false,dashX:1,dashY:0,
    moveX:1,moveY:0,dashHitIds:[],bankedAt:null,bankProgress:0,returning:false,hitAt:null,hitSerial:0,hitLost:0,hitX:0,hitY:0,hitWasBanking:false,hitWasOpening:false,
    openDropId:null,openProgress:0,doubleBank:false,wipeCharges:0,frozenUntil:0,lightUntil:0,lastCard:null,cardAt:null,lastDeposit:0,lastMultiplier:1,navPath:[],navTarget:null,navRepathAt:0};
}
export function createGame(players){
  const rings=Math.max(0,Math.ceil((players.length-RULES.basePlayers)/2)),cols=RULES.baseCols+rings*2,rows=RULES.baseRows+rings*2;
  const g={...RULES,cols,rows,phase:'countdown',time:-RULES.countdown,players:players.map(p=>({...p})),
    vault:{x:cols/2,y:rows/2},bank:{x:4.5,y:rows-4.5},spawns:[],coins:[],nextCoinId:1,showerIndex:0,mintedTotal:0,bonusTotal:0,discardedCoins:0,nextSpawnAt:RULES.spawnInterval,
    airdrops:[],nextDropId:1,nextDropAt:RULES.dropInterval,dropSeed:(Math.random()*0xffffffff)>>>0,notice:null,dropNotice:null,nextNoticeId:1,endReason:null,targetReachedAt:null,winners:[]};
  g.map=buildMap(cols,rows);
  const starts=Array.from({length:8},(_,i)=>[3+(i%4)*1.3,g.bank.y+(i<4?-1.3:1.3)]);
  g.players.forEach((p,i)=>{
    const [x,y]=starts[i%starts.length];
    Object.assign(p,{x,y,alive:true,dx:0,dy:0,face:1,jump:0,eliminatedAt:null,carried:0,banked:0,dropCount:0,pickupSerial:0,pickupAt:null,
      dashLeft:0,dashReadyAt:0,dashHeld:false,dashX:1,dashY:0,moveX:1,moveY:0,dashHitIds:[],bankedAt:null,bankProgress:0,returning:false,
      hitAt:null,hitSerial:0,hitLost:0,hitX:x,hitY:y,hitWasBanking:false,hitWasOpening:false,
      openDropId:null,openProgress:0,doubleBank:false,wipeCharges:0,frozenUntil:0,lightUntil:0,lastCard:null,cardAt:null,lastDeposit:0,lastMultiplier:1,
      navPath:[],navTarget:null,navRepathAt:0});
    g.spawns.push({id:p.id,x,y,color:p.color??i%COLORS.length});
  });
  for(let i=0;i<g.initialCoins;i++)mint(g,0,false);return g;
}
const cellOf=(g,c)=>Math.floor(c.y)*g.cols+Math.floor(c.x);
function mint(g,bornAt,airborne,recycledId=null){
  const id=recycledId??g.nextCoinId++,seed=++g.showerIndex,zones=coinSites(g),band=seed%10;
  let zone=zones[band<6?0:band<9?1:2];
  if(!airborne){
    const occupied=new Set(g.coins.map(c=>cellOf(g,c))),available=zone.filter(cell=>!occupied.has(cell));
    zone=available.length?available:zones.flat().filter(cell=>!occupied.has(cell));
    if(!zone.length)return;
  }
  const cell=zone[hash(seed*31)%zone.length],jitterX=(hash(seed*53)%401)/1000-.2,jitterY=(hash(seed*97)%401)/1000-.2;
  const x=cell%g.cols+.5+jitterX,y=Math.floor(cell/g.cols)+.5+jitterY;
  const flight=airborne?g.flightBase+Math.hypot(x-g.vault.x,y-g.vault.y)*g.flightPerTile:0;
  g.coins.push({id,x,y,bornAt,pickupAt:bornAt+flight,kind:airborne?'mint':'ground'});if(recycledId===null)g.mintedTotal++;
}
function settle(g){
  // Flying coins do not reserve tiles. The first arrival owns the ground slot.
  const occupied=new Set(),remaining=[],arrivals=[];
  for(const c of g.coins){
    if(c.kind==='mint'){if(c.pickupAt<=g.time+EPS)arrivals.push(c);else remaining.push(c);continue;}
    const cell=cellOf(g,c);if(occupied.has(cell)){g.discardedCoins++;continue;}occupied.add(cell);remaining.push(c);
  }
  arrivals.sort((a,b)=>a.pickupAt-b.pickupAt||a.id-b.id);
  for(const c of arrivals){const cell=cellOf(g,c);if(occupied.has(cell)){g.discardedCoins++;continue;}occupied.add(cell);c.kind='ground';remaining.push(c);}
  g.coins=remaining;
}
function shower(g,at){
  for(let i=0;i<g.spawnBurst;i++){
    if(g.coins.length<g.looseCap){mint(g,at,true);continue;}
    // Re-circulate unattended fountain gold at capacity so showers keep flying.
    // Never move a player's recent spill, a coin in flight, or loot near anyone.
    const index=g.coins.findIndex(c=>c.kind!=='spill'&&c.pickupAt<=g.time&&g.time-c.bornAt>3&&g.players.every(p=>!p.alive||Math.hypot(p.x-c.x,p.y-c.y)>3));
    if(index<0)continue;
    const [old]=g.coins.splice(index,1);mint(g,at,true,old.id);
  }
}
function navigation(g,p,target,key){
  const tile=Math.floor(target.y)*g.cols+Math.floor(target.x),signature=key+':'+tile;
  if(p.navTarget!==signature||g.time>=p.navRepathAt||!p.navPath.length){
    p.navPath=pathTo(g,p,target.x,target.y);p.navTarget=signature;p.navRepathAt=g.time+.75;
    if(p.navPath.length>1&&lineClear(g,p,{x:p.navPath[1]%g.cols+.5,y:Math.floor(p.navPath[1]/g.cols)+.5}))p.navPath.shift();
  }
  while(p.navPath.length&&Math.hypot(p.x-(p.navPath[0]%g.cols+.5),p.y-(Math.floor(p.navPath[0]/g.cols)+.5))<.15)p.navPath.shift();
  if(!p.navPath.length)return target;
  return {x:p.navPath[0]%g.cols+.5,y:Math.floor(p.navPath[0]/g.cols)+.5};
}
function botInput(g,p){
  let target=null,best=Infinity,key='bank';const bankDistance=Math.hypot(p.x-g.bank.x,p.y-g.bank.y);
  if(p.carried===0)p.returning=false;
  if(p.carried>=g.botCarryTarget||p.bankProgress>0||(p.carried>0&&g.duration-g.time<bankDistance/g.minSpeed+g.bankDuration+4))p.returning=true;
  if(p.returning&&bankDistance<g.bankRange*.65)return {x:0,y:0,dash:false};
  if(!p.returning){
    const drop=g.airdrops.filter(d=>!d.openedBy).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0];
    if(drop&&Math.hypot(p.x-drop.x,p.y-drop.y)<12){
      if(Math.hypot(p.x-drop.x,p.y-drop.y)<g.dropRange*.7)return {x:0,y:0,dash:false};
      target=drop;key='drop'+drop.id;
    }
  }
  if(!p.returning&&!target){
    for(const coin of g.coins){if(coin.pickupAt>g.time+.5)continue;const distance=Math.hypot(coin.x-p.x,coin.y-p.y);if(distance<best){target=coin;best=distance;key='coin'+coin.id;}}
  }
  if(!target)target=g.bank;
  const victim=!p.returning&&g.players.find(q=>q!==p&&q.alive&&(q.carried>0||q.openProgress>0)&&Math.hypot(q.x-p.x,q.y-p.y)<=g.botDashRange&&lineClear(g,p,q));
  const ready=g.time+EPS>=p.dashReadyAt&&p.dashLeft<=0;if(victim&&ready){target=victim;key='rival'+victim.id;}
  const waypoint=navigation(g,p,target,key),dx=waypoint.x-p.x,dy=waypoint.y-p.y,distance=Math.hypot(dx,dy);
  const dash=ready&&((victim&&target===victim)||(distance>2.7&&lineClear(g,p,waypoint)));
  return {x:distance>.04?dx/distance:0,y:distance>.04?dy/distance:0,dash};
}
function contactDistance(a,b,oldA,oldB){
  const x=oldA.x-oldB.x,y=oldA.y-oldB.y,dx=(a.x-b.x)-x,dy=(a.y-b.y)-y;
  const t=dx*dx+dy*dy?clamp(-(x*dx+y*dy)/(dx*dx+dy*dy),0,1):0;return Math.hypot(x+dx*t,y+dy*t);
}
function spill(g,victim,count){
  const occupied=new Set(g.coins.filter(c=>c.kind!=='mint').map(c=>cellOf(g,c))),cells=[],cx=Math.floor(victim.x),cy=Math.floor(victim.y);
  for(let y=cy-1;y<=cy+1;y++)for(let x=cx-1;x<=cx+1;x++){
    const cell=y*g.cols+x;if(!occupied.has(cell)&&walkableAt(g,x+.5,y+.5,.1))cells.push(cell);
  }
  const seed=g.nextCoinId;cells.sort((a,b)=>hash(a+seed*31)-hash(b+seed*31));
  const placed=Math.min(count,cells.length);g.discardedCoins+=count-placed;
  for(let k=0;k<placed;k++){
    const cell=cells[k],x=cell%g.cols+.5,y=Math.floor(cell/g.cols)+.5;
    g.coins.push({id:g.nextCoinId++,x,y,bornAt:g.time,pickupAt:g.time+g.dropPickupDelay,kind:'spill',fromX:victim.x,fromY:victim.y});
  }
}
function finish(g,reason){
  g.endReason=reason;
  g.phase='ended';const order=[...g.players].sort((a,b)=>Number(b.alive)-Number(a.alive)||b.banked-a.banked),points=POINTS[g.players.length]||POINTS[8];
  g.winners=order.filter(p=>p.alive&&p.banked===order[0]?.banked).map(p=>p.id);let rank=0;
  while(rank<order.length){let end=rank+1;while(end<order.length&&order[end].alive===order[rank].alive&&order[end].banked===order[rank].banked)end++;
    for(let i=rank;i<end;i++)order[i].score=(order[i].score||0)+(points[rank]??points.at(-1));rank=end;}
}
export function stepPlayer(g,p,dt,input={}){
  const before=g.time-dt;
  if(!p.alive)return false;
  const frozenTime=Math.max(0,Math.min(dt,p.frozenUntil-Math.max(0,before))),moveDt=dt-frozenTime;
  if(frozenTime>0){p.dashLeft=0;p.dashHeld=!!input.dash;}
  if(moveDt<=EPS){p.dx=p.dy=0;return false;}
  let dx=Number.isFinite(input.x)?clamp(input.x,-1,1):0,dy=Number.isFinite(input.y)?clamp(input.y,-1,1):0;
  const length=Math.hypot(dx,dy);if(length>1){dx/=length;dy/=length;}
  if(length>.01&&p.dashLeft<=0){const norm=Math.hypot(dx,dy);p.moveX=dx/norm;p.moveY=dy/norm;if(dx)p.face=Math.sign(dx);}
  if(input.dash&&!p.dashHeld&&p.dashLeft<=EPS&&g.time+EPS>=p.dashReadyAt){p.dashLeft=g.dashDuration;p.dashReadyAt=g.time+g.dashCooldown;p.dashX=p.moveX;p.dashY=p.moveY;p.dashHitIds=[];}
  p.dashHeld=!!input.dash;
  const dashDt=Math.min(moveDt,p.dashLeft),walkDt=moveDt-dashDt,speed=p.lightUntil>g.time?g.speed:movementSpeed(g,p.carried),oldX=p.x,oldY=p.y;
  const dashing=p.dashLeft>0;
  if(dashing){const blocked=moveBody(g,p,speed*p.dashX*g.dashMultiplier*dashDt,speed*p.dashY*g.dashMultiplier*dashDt,true);p.dashLeft=blocked?0:Math.max(0,p.dashLeft-moveDt);}
  if(walkDt>0)moveBody(g,p,speed*dx*walkDt,speed*dy*walkDt);
  p.dx=dt?(p.x-oldX)/(speed*dt):0;p.dy=dt?(p.y-oldY)/(speed*dt):0;
  return dashing;
}
export function step(g,dt,inputs={}){
  if(g.phase==='ended'||!Number.isFinite(dt))return;dt=clamp(dt,0,.05);if(!dt)return;
  const before=g.time;g.time=Math.min(g.duration,g.time+dt);if(g.time<-EPS)return;
  if(g.time<EPS)g.time=0;g.phase='playing';dt=g.time-Math.max(0,before);
  if(g.players.filter(p=>p.alive).length<=1){finish(g,'departure');return;}
  while(g.nextSpawnAt<=g.time+EPS){
    shower(g,g.nextSpawnAt);g.nextSpawnAt+=g.spawnInterval;
  }
  settle(g);
  spawnDrops(g);
  const previous=g.players.map(p=>({x:p.x,y:p.y,carried:p.carried})),dashing=new Set();
  for(const p of g.players)if(stepPlayer(g,p,dt,p.bot?botInput(g,p):(inputs[p.id]||{})))dashing.add(p.id);
  for(const [i,p]of g.players.entries())if(dashing.has(p.id))for(const [j,q]of g.players.entries()){
    if(q===p||!q.alive||p.dashHitIds.includes(q.id)||contactDistance(p,q,previous[i],previous[j])>g.hitRange||!lineClear(g,p,q))continue;
    p.dashHitIds.push(q.id);const wipe=p.wipeCharges>0,count=wipe?q.carried:Math.ceil(q.carried/2);if(wipe)p.wipeCharges--;
    q.carried-=count;q.dropCount+=count;
    Object.assign(q,{hitAt:g.time,hitSerial:q.hitSerial+1,hitLost:count,hitX:q.x,hitY:q.y,hitWasBanking:q.bankProgress>0,hitWasOpening:q.openProgress>0,bankProgress:0,openProgress:0});spill(g,q,count);
  }
  const remaining=[];
  for(const coin of g.coins){
    let collector=null,best=g.pickupRange+EPS;
    if(g.time+EPS>=coin.pickupAt)for(let offset=0;offset<g.players.length;offset++){
      const p=g.players[(offset+coin.id)%g.players.length];if(!p.alive||p.carried>=g.carryCap)continue;
      const distance=Math.hypot(p.x-coin.x,p.y-coin.y);if(distance<best){collector=p;best=distance;}
    }
    if(collector){collector.carried++;collector.pickupSerial++;collector.pickupAt=g.time;}else remaining.push(coin);
  }
  g.coins=remaining;
  openDrops(g,dt,previous);
  const deposits=[];
  for(const [i,p]of g.players.entries()){
    const old=previous[i],inside=Math.hypot(p.x-g.bank.x,p.y-g.bank.y)<=g.bankRange;
    if(!p.alive||p.carried<=0||!inside||p.hitAt===g.time){p.bankProgress=0;continue;}
    // Never credit time spent outside the bank, before pickup, or on the hit tick.
    if(old.carried>0&&Math.hypot(old.x-g.bank.x,old.y-g.bank.y)<=g.bankRange)p.bankProgress+=dt;
    else p.bankProgress=0;
    if(p.bankProgress+EPS>=g.bankDuration)deposits.push({p,at:g.time-(p.bankProgress-g.bankDuration)});
  }
  deposits.sort((a,b)=>a.at-b.at||a.p.id.localeCompare(b.p.id));
  let goalAt=null;
  for(const {p,at}of deposits){
    if(goalAt!==null&&at>goalAt+EPS)break;
    const multiplier=p.doubleBank?2:1,amount=p.carried*multiplier;g.bonusTotal+=amount-p.carried;
    Object.assign(p,{banked:p.banked+amount,carried:0,bankedAt:g.time,bankProgress:0,returning:false,doubleBank:false,lastDeposit:amount,lastMultiplier:multiplier});
    if(p.banked>=g.targetBank)goalAt=at;
  }
  if(goalAt!==null){g.targetReachedAt=goalAt;finish(g,'target');}
  else if(g.time+EPS>=g.duration){g.time=g.duration;finish(g,'time');}
}
