import {airdropSites} from './coinMap.js';
export const CARD_NAMES=Object.freeze({double:'DOUBLE BANK',wipe:'WIPE STRIKE',bind:'LEADER BIND',light:'LIGHT FEET'});
export function activeNotice(g){
  const fresh=n=>n&&g.time>=n.at&&g.time-n.at<4;
  return fresh(g.dropNotice)?g.dropNotice:fresh(g.notice)?g.notice:null;
}
const EPS=1e-9,hash=n=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
function announce(g,kind,text,extra={}){g.notice={serial:g.nextNoticeId++,at:g.time,kind,text,...extra};}
export function spawnDrops(g){
  while(g.nextDropAt<=g.time+EPS&&g.nextDropAt<g.duration){
    const id=g.nextDropId++,sites=airdropSites(g),free=sites.filter(c=>g.airdrops.every(d=>d.openedBy||Math.hypot(c.x-d.x,c.y-d.y)>3));
    const pool=free.length?free:sites,site=pool[hash(g.dropSeed+id*71)%pool.length];
    const drop={id,...site,spawnAt:g.nextDropAt,landAt:g.nextDropAt+g.dropFallDuration,card:['double','wipe','bind','light'][hash(g.dropSeed+id*193)%4],openedBy:null,openedAt:null};
    g.airdrops.push(drop);g.nextDropAt+=g.dropInterval;
    announce(g,'airdrop',`WARNING · ${drop.sector} AIRDROP`,{dropId:id,x:drop.x,y:drop.y});
    g.dropNotice=g.notice;
  }
}
export function dropNear(g,p){
  if(!p?.alive)return null;
  let closest=null,distance=g.dropRange+EPS;
  for(const d of g.airdrops){
    if(d.openedBy||g.time+EPS<d.landAt)continue;const r=Math.hypot(p.x-d.x,p.y-d.y);
    if(r<distance){closest=d;distance=r;}
  }
  return closest;
}
function useCard(g,p,d){
  p.lastCard=d.card;p.cardAt=g.time;
  if(d.card==='double'){
    p.doubleBank=true;p.returning=p.carried>0;
    announce(g,'card',`${p.name} · NEXT BANK x2`,{playerId:p.id,card:d.card});
  }else if(d.card==='wipe'){
    p.wipeCharges=g.wipeHits;
    announce(g,'card',`${p.name} · ${g.wipeHits} WIPE HITS`,{playerId:p.id,card:d.card});
  }else if(d.card==='light'){
    p.lightUntil=g.time+g.lightDuration;
    announce(g,'card',`${p.name} · ${g.lightDuration}s NO WEIGHT`,{playerId:p.id,card:d.card});
  }else{
    // Excluding the opener gives the leader, or second place when the opener leads.
    // Stable roster order breaks equal bank totals without ever binding oneself.
    const target=g.players.filter(q=>q.alive&&q.id!==p.id).sort((a,b)=>b.banked-a.banked)[0];
    if(target){target.frozenUntil=Math.max(target.frozenUntil,g.time+g.rootDuration);target.dashLeft=0;target.dx=target.dy=0;}
    announce(g,'bind',target?`${target.name} · BOUND ${g.rootDuration}s`:`${p.name} · LEADER BIND`,{playerId:p.id,targetId:target?.id??null,card:d.card});
  }
}
export function openDrops(g,dt,previous){
  const completed=[];
  for(const [i,p]of g.players.entries()){
    const d=dropNear(g,p),old=previous[i];
    if(!d||p.hitAt===g.time){p.openProgress=0;p.openDropId=null;continue;}
    if(p.openDropId!==d.id){p.openDropId=d.id;p.openProgress=0;}
    const wasInside=Math.hypot(old.x-d.x,old.y-d.y)<=g.dropRange;
    if(wasInside)p.openProgress+=Math.max(0,g.time-Math.max(g.time-dt,d.landAt));else p.openProgress=0;
    if(p.openProgress+EPS>=g.dropOpenDuration)completed.push({p,d,at:g.time-(p.openProgress-g.dropOpenDuration)});
  }
  completed.sort((a,b)=>a.at-b.at||a.p.id.localeCompare(b.p.id));
  for(const {p,d}of completed){
    if(d.openedBy)continue;d.openedBy=p.id;d.openedAt=g.time;useCard(g,p,d);
    for(const q of g.players)if(q.openDropId===d.id){q.openDropId=null;q.openProgress=0;}
  }
}
