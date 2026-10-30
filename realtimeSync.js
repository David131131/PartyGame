import {cleanFrame,INPUT_DT} from './public/netProtocol.js';
export {INPUT_DT};
// Clients submit intent, never elapsed time, position, velocity or outcomes.
// Exactly one fixed-size frame can be applied per player/server tick.
export function enqueueRound(controllers,id,frames,now,mode=null){
  const state=controllers[id]??={queue:[],received:0,at:now};
  for(const value of frames.slice(0,24)){
    const frame=cleanFrame(value);if(!frame||frame.seq<=state.received)continue;
    state.received=frame.seq;state.at=now;state.queue.push(frame);
  }
  if(state.queue.length>6){
    const skipped=state.queue.splice(0,state.queue.length-6);state.skipped=skipped.at(-1).seq;
    if(mode==='rally'||mode==='scramble')for(const key of mode==='scramble'?['jump','action','interact']:['jump','interact'])if(skipped.some(frame=>frame[key]))state.queue[0][key]=true;
  }
  return state.received;
}
export function roundInputs(g,controllers,legacy,now){
  const inputs={};
  for(const p of g.players){
    const state=controllers[p.id];
    if(state){
      if(state.skipped){p.ackSeq=state.skipped;state.skipped=0;}
      if(now-state.at>350){p.ackSeq=state.received;state.queue.length=0;state.held=null;if(g.inputMode==='sumo'){p.charging=p.chargeHeld=false;p.charge=0;}}
      const frame=state.queue.shift();
      if(frame){
        p.ackSeq=frame.seq;inputs[p.id]=frame;
        if(g.inputMode==='rally')state.held={x:frame.x,y:frame.y,action:frame.action,dash:frame.dash,jump:false,interact:false};
        if(g.inputMode==='sumo')state.held={x:frame.x,y:frame.y,action:false,dash:frame.dash,jump:false,interact:false};
        if(g.inputMode==='scramble')state.held={x:frame.x,y:frame.y,action:false,dash:false,jump:false,interact:false};
      }else if(['rally','scramble','sumo'].includes(g.inputMode)&&state.held)inputs[p.id]={...state.held};
    }else if(legacy[p.id]&&now-legacy[p.id].at<350){
      inputs[p.id]={...legacy[p.id]};
      // HTTP compatibility path also treats buttons as one-shot events.
      for(const key of g.inputMode==='rally'?['jump','interact']:g.inputMode==='sumo'?['jump','action','interact']:['jump','action','dash','interact'])legacy[p.id][key]=false;
    }else if(g.inputMode==='sumo'){
      p.charging=p.chargeHeld=false;p.charge=0;
    }
  }
  return inputs;
}
export function releaseRound(g,controllers,id){
  const state=controllers[id],p=g.players.find(p=>p.id===id);
  if(state){state.queue.length=0;state.skipped=0;state.held=null;if(p)p.ackSeq=state.received;}
  if(p)p.dx=p.dy=0;
  if(p&&g.inputMode==='scramble'){p.jumpHeld=p.resetHeld=p.helpHeld=false;p.jumpBufferedUntil=-10;}
  if(p&&g.inputMode==='sumo'){p.charging=p.chargeHeld=false;p.charge=0;}
}
export class SnapshotEncoder{
  constructor(){this.roundId=null;this.sections={};}
  encode(snapshot){
    const full=this.roundId!==snapshot.roundId;this.roundId=snapshot.roundId;
    if(full)this.sections={};
    let game=snapshot.game;
    if(game){
      game={...game,players:game.players.map(({navPath,navTarget,navRepathAt,...p})=>p)};
      for(const field of ['map','spawns','tiles','coins','assists','events']){
        if(!(field in game))continue;
        const serialized=JSON.stringify(game[field]);
        if(!full&&serialized===this.sections[field])delete game[field];
        else this.sections[field]=serialized;
      }
    }
    return JSON.stringify({...snapshot,type:'snapshot',full,game});
  }
}
// Wall-clock driven fixed steps avoid setInterval's 16 ms rounding speeding up
// game clocks. A stalled process does bounded work instead of a catch-up spiral.
export class SimulationClock{
  constructor(now=0){this.last=now;this.acc=0;}
  advance(now,step){
    this.acc=Math.min(.25,this.acc+Math.max(0,(now-this.last)/1000));this.last=now;
    let count=0;
    while(this.acc+1e-9>=INPUT_DT&&count<8){this.acc-=INPUT_DT;step(INPUT_DT);count++;}
    return count;
  }
}
