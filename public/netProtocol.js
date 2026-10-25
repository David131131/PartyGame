export const INPUT_DT=1/60;
export function cleanFrame(frame){
  if(!frame||!Number.isSafeInteger(frame.seq)||frame.seq<1||frame.seq>=Number.MAX_SAFE_INTEGER)return null;
  const axis=n=>Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;
  return {seq:frame.seq,x:axis(frame.x),y:axis(frame.y),jump:frame.jump===true,
    action:frame.action===true,dash:frame.dash===true,interact:frame.interact===true};
}
// Only large unchanged sections are omitted on the wire. Every connection gets
// a full baseline, and every new round replaces it, including reconnects.
export class SnapshotDecoder{
  constructor(){this.reset();}
  reset(){this.state=null;}
  decode(packet){
    if(packet.type!=='snapshot')return null;
    if(this.state&&packet.revision<=this.state.revision)return null;
    if(!packet.full&&(!this.state||packet.roundId!==this.state.roundId))return null;
    const game=packet.game===null?null:packet.full?packet.game:{...this.state.game,...packet.game};
    this.state={...packet,game};return this.state;
  }
}
