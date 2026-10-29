import {HAZARDS,DECKS,hazardAt,deckAt} from './scrambleCourse.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Collect transitions from the same poses used for rendering and collision.
// Taking a silent snapshot on pause/mute prevents old cues replaying on resume.
export function collectScrambleSounds(previous,g,listenerId){
  const round=g.networkRoundKey??g,p=g.players.find(p=>p.id===listenerId)||g.players[0],fresh=previous?.round!==round;
  const state={round,time:g.time,phase:g.phase,count:g.phase==='countdown'?Math.max(1,Math.ceil(-g.time)):0,
    local:{jump:p.jumpSerial,land:p.landSerial,hit:p.hitSerial,respawn:p.respawnSerial,checkpoint:p.checkpoint,status:p.status},traps:{},bells:{}};
  const cues=[],old=fresh?null:previous,add=(kind,level=1,pan=0)=>cues.push({kind,level,pan});
  if(g.phase==='countdown'&&state.count!==old?.count)add('count'+state.count);
  if(g.phase==='playing'&&old?.phase==='countdown')add('go');
  if(g.phase==='ended'&&old&&old.phase!=='ended')add('result');
  if(old&&g.phase==='playing'){
    for(const [key,kind] of [['jump','jump'],['land','land'],['hit','hit'],['respawn','respawn'],['checkpoint','checkpoint']]){
      if(state.local[key]>old.local[key])add(kind);state.local[key]=Math.max(state.local[key],old.local[key]);
    }
    if(p.status==='falling'&&old.local.status!=='falling')add('fall');
    if(p.status==='finished'&&old.local.status!=='finished')add('finish');
  }
  const ambient=[];
  for(const spec of HAZARDS){
    const h=hazardAt(spec,g.time,g.assists);
    const marker=h.harmless?'safe':h.kind==='hammer'?Math.floor((g.time*Math.PI*2/h.period+h.phase)/Math.PI):h.kind==='roller'?Math.floor(g.time/.8):h.kind==='sweeper'?Math.floor((h.angle+Math.PI/4)/(Math.PI/2)):h.mode;
    state.traps[h.id]=marker;
    const distance=Math.hypot(h.x-p.x,(spec.y??9)-p.y);
    if(!old||g.phase!=='playing'||marker===old.traps[h.id]||marker==='safe'||distance>10||p.status!=='running')continue;
    const kind=h.recovering||h.mode==='warning'?'warning':h.kind==='hammer'?'swing':h.kind==='roller'?'roll':h.kind==='sweeper'?'swing':h.mode==='active'?h.kind==='crusher'?'press':h.kind==='spikes'?'spikes':'piston':'retract';
    ambient.push({kind,level:(1-distance/12)*.5,pan:clamp((spec.y-p.y)/4,-.8,.8),distance});
  }
  for(const spec of DECKS.filter(d=>d.kind==='flip')){
    const d=deckAt(spec,g.time);state.traps[d.id]=d.mode;
    const distance=Math.hypot(d.x+d.w/2-p.x,d.y+d.h/2-p.y);
    if(old&&g.phase==='playing'&&d.mode!==old.traps[d.id]&&distance<10&&p.status==='running')ambient.push({kind:d.mode==='warning'?'warning':'flip',level:(1-distance/12)*.45,pan:0,distance});
  }
  for(const bell of g.assists){
    state.bells[bell.id]=bell.serial;
    if(old&&g.phase==='playing'&&bell.serial!==old.bells[bell.id])add('bell',bell.by===p.id?1:.55);
  }
  // Keep the runner's launch/impact/save readable over nearby machinery.
  const foreground=cues.some(c=>['jump','hit','checkpoint','finish','respawn'].includes(c.kind));
  ambient.sort((a,b)=>a.distance-b.distance);cues.push(...ambient.slice(0,foreground?1:3).map(c=>foreground?{...c,level:c.level*.4}:c));return {state,cues};
}

export class ScrambleSound{
  constructor({createContext=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)()}={}){this.createContext=createContext;this.context=null;this.enabled=true;this.history=null;this.voices=new Set();this.noise=null;}
  unlock(){
    if(!this.enabled)return;
    try{this.context??=this.createContext();if(this.context.state==='suspended')Promise.resolve(this.context.resume()).catch(()=>{});}catch{}
  }
  sync(g,id){this.history=collectScrambleSounds(this.history,g,id).state;}
  update(g,id){if(this.enabled&&this.context?.state==='suspended')return;const result=collectScrambleSounds(this.history,g,id);this.history=result.state;if(this.enabled)for(const cue of result.cues)this.play(cue);}
  setEnabled(enabled,g,id){this.enabled=enabled;this.stop();this.sync(g,id);if(enabled)this.unlock();}
  stop(){for(const voice of [...this.voices])voice.cleanup(true);}
  dispose(){this.stop();try{this.context?.close()?.catch?.(()=>{});}catch{}this.context=null;this.noise=null;}
  voice({from=440,to=from,duration=.12,gain=.03,type='triangle',delay=0,pan=0,noise=false,cutoff=1200}){
    const c=this.context;if(!this.enabled||!c||c.state!=='running')return;
    while(this.voices.size>=16)this.voices.values().next().value.cleanup(true);
    const at=c.currentTime+delay,source=noise?c.createBufferSource():c.createOscillator(),volume=c.createGain();
    let filter=null,stereo=null;
    if(noise){
      if(!this.noise){this.noise=c.createBuffer(1,Math.ceil(c.sampleRate*.5),c.sampleRate);const samples=this.noise.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;}
      source.buffer=this.noise;filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.setValueAtTime(cutoff,at);source.connect(filter);filter.connect(volume);
    }else{source.type=type;source.frequency.setValueAtTime(from,at);source.frequency.exponentialRampToValueAtTime(Math.max(20,to),at+duration);source.connect(volume);}
    volume.gain.setValueAtTime(.0001,at);volume.gain.linearRampToValueAtTime(gain,at+.008);volume.gain.exponentialRampToValueAtTime(.0001,at+duration);
    if(c.createStereoPanner){stereo=c.createStereoPanner();stereo.pan.setValueAtTime(pan,at);volume.connect(stereo);stereo.connect(c.destination);}else volume.connect(c.destination);
    let closed=false;const voice={cleanup:(stop=false)=>{if(closed)return;closed=true;this.voices.delete(voice);source.onended=null;if(stop)try{source.stop();}catch{}source.disconnect();volume.disconnect();filter?.disconnect();stereo?.disconnect();}};
    this.voices.add(voice);source.onended=()=>voice.cleanup();source.start(at);source.stop(at+duration+.02);
  }
  play({kind,level=1,pan=0}){
    const mix=clamp(level,0,1)*(['jump','land','hit','checkpoint','respawn'].includes(kind)?1.8:1);
    const tone=(from,to,duration=.12,type='triangle',delay=0,gain=.025)=>this.voice({from,to,duration,type,delay,gain:gain*mix,pan});
    const noise=(duration,cutoff,gain=.035)=>this.voice({noise:true,duration,cutoff,gain:gain*mix,pan});
    if(kind.startsWith('count')){const n=Number(kind.slice(5));tone(420+(3-n)*100,430+(3-n)*100,.11,'square',0,.014);}
    else if(kind==='go'){tone(660,880,.15);tone(990,1320,.22,'triangle',.09);}
    else if(kind==='jump'){
      // A rubbery compression/rebound, followed by the spring settling.
      tone(190,740,.095,'sine',0,.046);tone(650,320,.16,'sine',.075,.032);
      tone(980,720,.065,'triangle',.035,.009);
    }
    else if(kind==='land'){noise(.065,600,.023);tone(155,65,.11,'sine',0,.029);tone(270,150,.075,'sine',.015,.013);}
    else if(kind==='hit'){
      // Short soft-body impact, then a cartoon launch whistle; distinct from falling.
      noise(.11,1650,.055);tone(115,42,.17,'sine',0,.06);
      tone(300,1120,.12,'triangle',.025,.031);tone(1080,300,.2,'sine',.12,.024);
    }
    else if(kind==='fall'){noise(.35,900,.026);tone(360,65,.35,'sine',0,.022);}
    else if(kind==='respawn'){tone(420,820,.13,'triangle',0,.032);tone(740,980,.16,'sine',.08,.031);}
    else if(kind==='checkpoint'){
      for(const [i,f] of [784,988,1175].entries())tone(f,f*.999,.22,'triangle',i*.065,.035);
      tone(1568,1568,.32,'sine',.2,.039);tone(2352,2340,.17,'sine',.25,.012);
    }
    else if(kind==='bell')for(const [i,f] of [660,880,1320].entries())tone(f,f*.998,.28,'sine',i*.07,.028);
    else if(kind==='finish'||kind==='result')for(const [i,f] of [523,659,784,1046].entries())tone(f,f,.22,'triangle',i*.1,.03);
    else if(kind==='warning'){tone(820,820,.055,'sine',0,.022);tone(1040,1040,.055,'sine',.12,.019);}
    else if(kind==='swing')noise(.2,700,.04);
    else if(kind==='roll'){noise(.09,350,.025);tone(90,70,.09,'sawtooth',0,.009);}
    else if(kind==='spikes'){noise(.09,3300,.035);tone(1600,500,.065,'square',0,.009);}
    else if(kind==='press'){noise(.17,500,.055);tone(100,42,.18,'sine',0,.05);}
    else if(kind==='piston'){noise(.13,1600,.035);tone(200,80,.11,'triangle',0,.022);}
    else if(kind==='flip'){noise(.09,1800,.025);tone(380,120,.12,'triangle',0,.018);}
    else if(kind==='retract')noise(.08,950,.02);
  }
}
