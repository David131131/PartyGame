/* Scramble's supplied music is independent from action SFX. Playback failures
   never block the round; a later player gesture can retry browser autoplay. */
export class ScrambleMusic{
  constructor(media){
    this.media=media;media.loop=true;media.volume=.12;
    this.active=false;this.pending=false;this.round=null;this.request=0;
  }
  sync(active,round=this.round){
    if(round!==this.round){this.stop(true);this.round=round;}
    if(this.active===active)return;
    this.active=active;
    if(active)this.retry();else this.stop();
  }
  retry(){
    if(!this.active||this.pending||!this.media.paused)return;
    const request=++this.request;this.pending=true;
    const done=()=>{if(request===this.request)this.pending=false;};
    try{
      Promise.resolve(this.media.play()).then(()=>{
        // A play request can settle after pause, results or navigation.
        if(!this.active)this.media.pause();
      },()=>{}).finally(done);
    }catch{done();}
  }
  stop(reset=false){
    this.active=false;this.pending=false;this.request++;
    this.media.pause();
    if(reset){try{this.media.currentTime=0;}catch{}}
  }
}
