import {stepPlayer} from './waitingRoom.js';
// All lobby input frames have the same duration on both ends. Clients cannot
// request a larger timestep or a faster movement speed.
export const INPUT_DT=1/60;
export class WaitingPrediction{
  constructor(){this.reset();}
  reset(){this.id=null;this.snapshot=null;this.local=null;this.pending=[];this.seq=0;this.queuedSeq=0;this.acc=0;}
  receive(snapshot,id){
    const authoritative=snapshot?.players.find(p=>p.id===id);
    if(!authoritative)return;
    if(this.id!==id){this.reset();this.id=id;this.seq=authoritative.ackSeq||0;this.queuedSeq=this.seq;}
    this.snapshot=snapshot;
    const ack=authoritative.ackSeq||0;
    this.seq=Math.max(this.seq,ack);
    this.pending=this.pending.filter(frame=>frame.seq>ack);
    this.local={...authoritative};
    // Start from the confirmed state, then replay only frames not yet applied.
    // This never mutates the room snapshot, or predicts another player's state.
    for(const frame of this.pending)stepPlayer(snapshot,this.local,INPUT_DT,frame);
  }
  advance(dt,input){
    if(!this.local)return false;
    this.acc+=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0));
    let consumed=false;
    while(this.acc+1e-9>=INPUT_DT){
      this.acc=Math.max(0,this.acc-INPUT_DT);
      const frame={seq:++this.seq,x:input.x||0,y:input.y||0,jump:!consumed&&input.jump===true};
      // Bound replay/memory on a disconnected tab. The server's bounded queue
      // will acknowledge skipped old frames as well, correcting on reconnect.
      this.pending.push(frame);if(this.pending.length>120)this.pending.shift();
      stepPlayer(this.snapshot,this.local,INPUT_DT,frame);consumed=true;
    }
    return consumed;
  }
  batch(){return this.pending.filter(frame=>frame.seq>this.queuedSeq).slice(0,24);}
  resend(){this.queuedSeq=this.snapshot?.players.find(p=>p.id===this.id)?.ackSeq||0;}
  release(){this.pending=[];this.queuedSeq=this.seq;this.acc=0;if(this.local)this.local.dx=this.local.dy=0;}
  queued(seq){if(Number.isSafeInteger(seq))this.queuedSeq=Math.max(this.queuedSeq,seq);}
  view(){return this.snapshot&&{...this.snapshot,players:this.snapshot.players.map(p=>p.id===this.id?this.local:p)};}
}
