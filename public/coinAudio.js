// The user's video recording, trimmed to one coin sound with no pitch/speed change.
export class CoinPickupSound{
  constructor(url='/coin-pickup.wav',fetcher=(...args)=>fetch(...args)){
    this.url=url;this.fetcher=fetcher;this.buffer=null;this.loading=null;this.voices=[];
  }
  preload(context){
    if(this.buffer)return Promise.resolve(this.buffer);
    if(!this.loading)this.loading=this.fetcher(this.url).then(response=>{
      if(!response.ok)throw new Error('Coin sound unavailable');return response.arrayBuffer();
    }).then(data=>context.decodeAudioData(data)).then(buffer=>this.buffer=buffer).catch(error=>{this.loading=null;throw error;});
    return this.loading;
  }
  play(context,volume=1,count=1){
    if(!this.buffer){this.preload(context).catch(()=>{});return false;}
    if(context.state==='closed')return false;
    for(let i=0;i<Math.min(3,Math.max(1,count));i++){
      if(this.voices.length>=4)this.voices.shift().stop();
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=this.buffer;gain.gain.value=Math.max(0,Math.min(2,volume));source.connect(gain);gain.connect(context.destination);
      this.voices.push(source);source.onended=()=>{this.voices=this.voices.filter(s=>s!==source);source.disconnect();gain.disconnect();};
      source.start(context.currentTime+i*.04);
    }
    return true;
  }
  stop(){for(const source of this.voices.splice(0)){try{source.stop();}catch{}}}
}
