import {stepPlayer} from './public/waitingRoom.js';
import {INPUT_DT} from './public/waitingPrediction.js';
// Called only by the server's simulation. Local prediction may finish a lap,
// but it cannot grant a skin or reserve the room's single reward.
function advancePlayer(g,p,dt,input){
  const laps=p.laps;
  stepPlayer(g,p,dt,input);
  if(!g.rainbowWinner&&p.laps>laps){
    g.rainbowWinner=p.id;g.rainbowWinnerName=p.name;p.skin='rainbow';
  }
}
export function enqueueFrames(controllers,id,frames,now){
  const state=controllers[id]??={queue:[],received:0,credit:0,at:now};
  for(const frame of frames.slice(0,24)){
    if(!frame||typeof frame!=='object')continue;
    if(!Number.isSafeInteger(frame.seq)||frame.seq<=state.received||frame.seq>Number.MAX_SAFE_INTEGER-1)continue;
    state.received=frame.seq;state.at=now;
    state.queue.push({seq:frame.seq,x:Number.isFinite(frame.x)?Math.max(-1,Math.min(1,frame.x)):0,y:Number.isFinite(frame.y)?Math.max(-1,Math.min(1,frame.y)):0,jump:frame.jump===true});
  }
  // Long outages discard obsolete intent instead of moving for seconds after
  // reconnecting. Skipped sequences get acknowledged with the next state.
  if(state.queue.length>30){const skipped=state.queue.splice(0,state.queue.length-30);state.skipped=skipped.at(-1).seq;}
  return state.received;
}
export function stepLobby(g,dt,inputs,controllers,now){
  g.time+=dt;
  for(const p of g.players){
    const state=controllers[p.id];
    if(!state){advancePlayer(g,p,dt,inputs[p.id]||{});continue;}
    // Time is earned by the server, never by the number of client packets.
    // A small credit absorbs batching/jitter without changing long-term speed.
    state.credit=Math.min(.2,state.credit+dt);
    if(state.skipped){p.ackSeq=state.skipped;state.skipped=0;}
    let consumed=false;
    while(state.queue.length&&state.credit+1e-9>=INPUT_DT){
      const frame=state.queue.shift();state.credit=Math.max(0,state.credit-INPUT_DT);
      advancePlayer(g,p,INPUT_DT,frame);p.ackSeq=frame.seq;consumed=true;
    }
    if(!consumed&&!state.queue.length&&now-state.at>350){
      // Finish a jump/fall even when the tab is suspended or disconnected.
      advancePlayer(g,p,dt,{});p.dx=p.dy=0;state.credit=0;
    }
  }
}
