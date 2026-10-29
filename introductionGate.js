/* Round-scoped readiness, separate from the scoreboard's READY NEXT votes. */
export const INTRO_WATCH_MS=5000;
export function beginIntroduction(room,now=Date.now()){
  room.introduction=room.intros?{active:true,unlockAt:now+INTRO_WATCH_MS,ready:new Set()}:null;
  room.holdUntil=room.introduction?.unlockAt||0;
}
export function introductionSnapshot(room,now=Date.now()){
  const intro=room.introduction;
  return {active:!!intro?.active,watchLeft:intro?.active?Math.max(0,intro.unlockAt-now):0,ready:intro?[...intro.ready]:[]};
}
export function finishIntroduction(room){
  const intro=room.introduction;
  if(!intro?.active||!room.players.length||!room.players.every(p=>intro.ready.has(p.id)))return false;
  intro.active=false;room.holdUntil=0;room.inputs={};room.roundInputs={};return true;
}
export function readyForIntroduction(room,id,roundId,now=Date.now()){
  if(roundId!==room.roundId)return {status:409,error:'This introduction belongs to another round.'};
  if(!room.introduction?.active)return {status:200,ok:true,ignored:true};
  if(now<room.introduction.unlockAt)return {status:409,error:'Watch the introduction for 5 seconds before getting ready.'};
  if(!room.players.some(p=>p.id===id))return {status:403,error:'You are no longer in this room.'};
  room.introduction.ready.add(id);finishIntroduction(room);return {status:200,ok:true};
}
export function removeIntroductionPlayer(room,id){room.introduction?.ready.delete(id);finishIntroduction(room);}
