import * as sky from './engine.js';
import * as potato from './potato.js';
import * as colorrush from './colorRush.js';
import * as coin from './coin.js';
import * as laser from './laser.js';
import * as rally from './rally.js';
import * as scramble from './scramble.js';
import * as sumo from './sumo.js';
import {INPUT_DT} from './netProtocol.js';
const engines={skywalker:sky,potato,colorrush,coin,laser,rally,scramble,sumo};
const BUTTONS=['jump','action','dash','interact'];
const changed=(a,b)=>a.alive!==b.alive||a.fallAt!==b.fallAt||a.teleportedAt!==b.teleportedAt||a.hitSerial!==b.hitSerial||a.frozenUntil!==b.frozenUntil||a.recoverAt!==b.recoverAt||a.finishTime!==b.finishTime||a.respawnSerial!==b.respawnSerial||a.status!==b.status||a.connected!==b.connected;
export class RoundPrediction{
  constructor(){this.reset();}
  reset(){this.snapshot=null;this.local=null;this.id=null;this.key=null;this.seq=0;this.sentSeq=0;this.pending=[];this.acc=0;this.history=[];this.jitter=0;this.renderAt=-Infinity;this.receivedAt=0;this.offset={x:0,y:0,at:0};this.drawn=null;}
  receive(snapshot,id,gameId,roundId,now){
    const p=snapshot?.players.find(p=>p.id===id);if(!p)return;
    const key=id+':'+roundId+':'+gameId;
    if(this.key!==key){this.reset();this.key=key;this.id=id;this.gameId=gameId;}
    const old=this.local,ack=p.ackSeq||0;
    this.seq=Math.max(this.seq,ack);this.pending=this.pending.filter(f=>f.seq>ack);
    const previous=this.history.at(-1);
    if(previous&&snapshot.time>previous.g.time){
      const variation=Math.abs((now-previous.at)-(snapshot.time-previous.g.time)*1000);
      this.jitter+=(Math.min(150,variation)-this.jitter)*.12;
    }
    this.snapshot=snapshot;this.receivedAt=now;this.history.push({g:snapshot,at:now});
    if(this.history.length>12)this.history.shift();
    this.local={...p};this.simTime=snapshot.time;
    if(snapshot.phase==='playing')for(const frame of gameId==='rally'?this.pending.slice(-30):this.pending)this.predict(frame);
    else{this.pending=[];this.acc=0;}
    const kart=gameId==='rally';
    if(old&&this.drawn&&!changed(old,p)&&Math.hypot(this.drawn.x-this.local.x,this.drawn.y-this.local.y)<(kart?85:1)){
      this.offset={x:this.drawn.x-this.local.x,y:this.drawn.y-this.local.y,angle:kart?rally.angleDelta(this.local.angle,this.drawn.angle):0,at:now};
    }else this.offset={x:0,y:0,at:now};
  }
  predict(frame){
    const g=this.snapshot,p=this.local,engine=engines[this.gameId];
    if(!g||!engine||!p.alive||['rally','scramble'].includes(this.gameId)&&p.finishTime!==null)return;
    const players=g.players.map(q=>q.id===p.id?p:q);
    if(this.gameId==='scramble'){
      engine.stepPlayer({...g,players,time:this.simTime+INPUT_DT},p,INPUT_DT,frame,{predict:true});
    }else if(this.gameId==='rally'){
      engine.stepPlayer({...g,players,time:this.simTime+INPUT_DT},p,INPUT_DT,frame,{predict:true,ahead:Math.max(0,this.simTime-g.time)});
    }else if(this.gameId==='colorrush'||this.gameId==='laser'){
      let left=INPUT_DT,from=this.simTime;
      while(left>1e-9){
        let slice=Math.min(.01,left);
        if(this.gameId==='colorrush'){
          if(from>=g.stageEndsAt-1e-9){p.dx=p.dy=0;break;}
          slice=Math.min(slice,g.stageEndsAt-from);
        }
        engine.stepPlayer({...g,players,time:this.gameId==='colorrush'?from:from+slice},p,slice,frame,{predict:true});
        left-=slice;from+=slice;
      }
    }else engine.stepPlayer({...g,players,time:this.simTime+INPUT_DT},p,INPUT_DT,frame,{predict:true});
    this.simTime+=INPUT_DT;
  }
  advance(dt,input={}){
    if(this.snapshot?.phase!=='playing'||!this.local?.alive||['rally','scramble'].includes(this.gameId)&&this.local.finishTime!==null)return false;
    this.acc+=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));let consumed=false;
    while(this.acc+1e-9>=INPUT_DT){
      this.acc=Math.max(0,this.acc-INPUT_DT);
      const frame={seq:++this.seq,x:input.x||0,y:input.y||0};
      for(const key of BUTTONS)frame[key]=(this.gameId==='rally'&&(key==='action'||key==='dash')||this.gameId==='sumo'&&key==='dash'||!consumed)&&input[key]===true;
      this.pending.push(frame);if(this.pending.length>120)this.pending.shift();
      // Bound speculative motion during a real outage; keep collecting input so
      // a restored connection can immediately send the player's current intent.
      if(this.pending.length<=30)this.predict(frame);consumed=true;
    }
    return consumed;
  }
  batch(){return this.pending.filter(f=>f.seq>this.sentSeq).slice(-6);}
  sent(seq){this.sentSeq=Math.max(this.sentSeq,seq||0);}
  resend(){this.sentSeq=this.snapshot?.players.find(p=>p.id===this.id)?.ackSeq||0;}
  release(){
    this.pending=[];this.sentSeq=this.seq;this.acc=0;
    if(this.local){this.local.dx=this.local.dy=0;if(this.gameId==='scramble'){this.local.jumpHeld=this.local.resetHeld=this.local.helpHeld=false;this.local.jumpBufferedUntil=-10;}}
    if(this.local&&this.gameId==='sumo'){this.local.charging=this.local.chargeHeld=false;this.local.charge=0;}
  }
  view(now){
    if(!this.snapshot)return null;
    const g=this.snapshot,active=g.phase==='playing',kart=this.gameId==='rally',parkour=this.gameId==='scramble';
    const deadline=(kart||parkour)&&g.firstFinishAt!==null?Math.min(parkour?g.duration:Infinity,g.firstFinishAt+g.finishGrace):g.duration;
    const time=active?Math.min(deadline,g.time+Math.min(.1,Math.max(0,(now-this.receivedAt)/1000))):g.time;
    // Buffer remote poses a little more when packets arrive in bursts. Local
    // input stays predicted immediately, and growing the buffer never rewinds.
    const delay=Math.min(120,(kart||parkour?70:40)+this.jitter*2);
    const renderAt=this.renderAt=Math.max(this.renderAt,now-delay);
    let a=this.history[0],b=a;
    for(const sample of this.history){if(sample.at<=renderAt)a=sample;else{b=sample;break;}b=sample;}
    const k=b.at>a.at?Math.max(0,Math.min(1,(renderAt-a.at)/(b.at-a.at))):1;
    const players=g.players.map(p=>{
      if(p.id===this.id&&this.local){
        const fade=active?Math.exp(-Math.max(0,now-this.offset.at)/70):0;
        const local={...this.local,x:this.local.x+this.offset.x*fade,y:this.local.y+this.offset.y*fade};
        if(this.gameId==='laser'&&local.jump>0)local.jumpAt=time-(g.jumpDuration-local.jump);
        if(kart&&active)local.angle=this.local.angle+(this.offset.angle||0)*fade;
        this.drawn=local;return local;
      }
      if(!active)return p;
      const prev=a.g.players.find(q=>q.id===p.id),next=b.g.players.find(q=>q.id===p.id);
      if(!prev||!next||changed(prev,next)||changed(next,p)||Math.hypot(next.x-prev.x,next.y-prev.y)>(kart?100:3))return p;
      const pose={...p,x:prev.x+(next.x-prev.x)*k,y:prev.y+(next.y-prev.y)*k,jump:prev.jump+(next.jump-prev.jump)*k};
      if(kart){
        pose.angle=prev.angle+rally.angleDelta(prev.angle,next.angle)*k;
        for(const field of ['speed','progress','slip'])pose[field]=prev[field]+(next[field]-prev[field])*k;
      }
      if(parkour){pose.z=prev.z+(next.z-prev.z)*k;pose.vz=prev.vz+(next.vz-prev.vz)*k;pose.heading=prev.heading+rally.angleDelta(prev.heading,next.heading)*k;}
      return pose;
    });
    const view={...g,time,players,networkView:true,networkRoundKey:this.key};
    if(this.gameId==='laser'&&active)view.lasers=g.lasers.map(b=>({...b,x:b.x-b.speed*Math.max(0,time-Math.max(g.time,b.moveAt??0))}));
    return view;
  }
}
