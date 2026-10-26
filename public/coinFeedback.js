// Consume authoritative impact IDs once, even while the same SSE snapshot is drawn.
export class CoinFeedback{
  constructor(){this.reset();}
  reset(){this.hits=new Map();this.time=null;this.notice=0;this.pickups=0;this.player=null;}
  update(g,me,play,announce=()=>{},collect=()=>{}){
    const self=g.players.find(p=>p.id===me),prime=()=>{
      this.hits=new Map(g.players.map(p=>[p.id,p.hitSerial]));this.notice=g.notice?.serial||0;this.pickups=self?.pickupSerial||0;this.player=me;this.time=g.time;
    };
    if(g.phase==='countdown'){prime();return;}
    const continuous=this.time!==null&&g.time>=this.time&&this.player===me;
    if(g.phase!=='playing'&&g.phase!=='ended'){this.reset();return;}
    if(!continuous){if(g.phase==='playing')prime();else this.reset();return;}
    const picked=self?.pickupSerial||0,age=self?.pickupAt==null?Infinity:g.time-self.pickupAt;
    if(picked>this.pickups&&age>=0&&age<.5)collect(picked-this.pickups);
    this.pickups=picked;
    if(g.phase==='ended'){this.reset();return;}
    this.time=g.time;
    const notices=[g.dropNotice,g.notice].filter(Boolean).sort((a,b)=>a.serial-b.serial);
    for(const notice of notices)if(notice.serial>this.notice){this.notice=notice.serial;if(g.time>=notice.at&&g.time-notice.at<4)announce(notice);}
    for(const p of g.players){
      const last=this.hits.get(p.id);this.hits.set(p.id,p.hitSerial);
      if(last===undefined||p.hitSerial===last||p.hitAt===null||g.time-p.hitAt<0||g.time-p.hitAt>.5)continue;
      const local=p.id===me,near=self&&Math.hypot(self.x-p.hitX,self.y-p.hitY)<6;
      if(local||near)play(local,p.hitLost);
    }
  }
}
