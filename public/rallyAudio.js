// Continuous tire friction and a distinct air/engine rush, shared by solo and
// online driving. Local predicted state starts them without a network wait.
export class RallyDrivingSound{
  constructor(getContext=()=>new AudioContext(),volume=1){
    this.getContext=getContext;this.volume=volume;this.context=null;this.noise=null;this.voices=new Map();
  }
  update(game,player,enabled=true){
    const driving=enabled&&game?.phase==='playing'&&player?.alive&&player.finishTime===null;
    const drift=Boolean(driving&&player.drifting),nitro=Boolean(driving&&player.boostLeft>0);
    if(!drift&&!nitro){this.stop();return;}
    try{
      const context=this.context??=this.getContext();
      if(context.state==='closed'){this.stop();return;}
      if(context.state==='suspended')context.resume().catch(()=>{});
      for(const [kind,active] of [['drift',drift],['nitro',nitro]]){
        if(!active){this.release(kind);continue;}
        const voice=this.voices.get(kind)??this.begin(kind),now=context.currentTime;
        const speed=Math.min(1,(player.speed||0)/650),charge=Math.min(1,(player.driftCharge||0)/2);
        voice.filter.frequency.setTargetAtTime(kind==='drift'?1250+speed*650+charge*400:950+speed*1800,now,.06);
        voice.motor.frequency.setTargetAtTime(kind==='drift'?250+speed*110+charge*90:85+speed*95,now,.05);
      }
    }catch{this.stop();}
  }
  begin(kind){
    const context=this.context,now=context.currentTime;
    if(!this.noise){
      this.noise=context.createBuffer(1,Math.ceil(context.sampleRate),context.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    const motor=context.createOscillator(),motorGain=context.createGain();
    source.buffer=this.noise;source.loop=true;filter.type='bandpass';filter.Q.value=kind==='drift'?2.8:.65;
    filter.frequency.value=kind==='drift'?1600:1400;
    motor.type=kind==='drift'?'triangle':'sawtooth';motor.frequency.value=kind==='drift'?300:100;motorGain.gain.value=kind==='drift'?.2:.12;
    source.connect(filter);filter.connect(gain);motor.connect(motorGain);motorGain.connect(gain);gain.connect(context.destination);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime((kind==='drift'?.065:.095)*this.volume,now+.045);
    source.start(now);motor.start(now);
    const voice={source,filter,gain,motor,motorGain};this.voices.set(kind,voice);return voice;
  }
  release(kind){
    const voice=this.voices.get(kind);if(!voice)return;this.voices.delete(kind);
    const now=this.context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setTargetAtTime(0,now,.012);
    voice.source.onended=()=>{for(const node of Object.values(voice))node.disconnect();};
    voice.source.stop(now+.06);voice.motor.stop(now+.06);
  }
  stop(){for(const kind of [...this.voices.keys()])this.release(kind);}
}
