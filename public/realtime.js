import {SnapshotDecoder} from './netProtocol.js';
// Lifecycle actions remain normal HTTP. Frequent input and snapshots share one
// duplex connection; environments without WebSocket retain SSE/HTTP fallback.
export class RealtimeConnection{
  constructor(token,{onSnapshot,onQueued,onStatus,onReconnect,onExpired}={}){
    this.token=token;this.onSnapshot=onSnapshot;this.onQueued=onQueued;this.onStatus=onStatus;this.onReconnect=onReconnect;this.onExpired=onExpired;
    this.closed=false;this.socket=null;this.events=null;this.retry=null;this.backoff=1000;this.decoder=new SnapshotDecoder();this.open();
    this.ping=setInterval(()=>this.heartbeat(),5000);
  }
  async heartbeat(){
    if(this.closed)return;
    if(this.socket?.readyState===1){this.socket.send(JSON.stringify({type:'ping',sent:performance.now()}));return;}
    try{
      const response=await fetch('/api/input',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:this.token,type:'heartbeat'})});
      if(response.status===401&&!this.closed){this.close();this.onExpired?.();}
    }catch{/* A real outage stays reconnectable; only an authoritative 401 expires it. */}
  }
  open(){
    if(this.closed)return;
    const url=new URL('/realtime',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',this.token);
    const socket=new WebSocket(url);this.socket=socket;this.decoder.reset();
    const timeout=this.openTimer=setTimeout(()=>{if(socket.readyState!==1){this.fallback();socket.close();}},1500);
    socket.onopen=()=>{
      if(this.closed||this.socket!==socket){socket.close();return;}
      clearTimeout(timeout);this.events?.close();this.events=null;this.backoff=1000;this.onStatus?.('connected');this.onReconnect?.();
    };
    socket.onmessage=e=>{
      if(this.closed||this.socket!==socket)return;
      let packet;try{packet=JSON.parse(e.data);}catch{return;}
      if(packet.type==='pong'){this.rtt=performance.now()-packet.sent;return;}
      if(packet.type==='input-ack'){this.onQueued?.(packet);return;}
      const state=this.decoder.decode(packet);if(state)this.onSnapshot?.(state);
    };
    socket.onerror=()=>{};
    socket.onclose=()=>{
      clearTimeout(timeout);if(this.closed||this.socket!==socket)return;
      this.onStatus?.('reconnecting');this.onReconnect?.();this.fallback();
      this.retry=setTimeout(()=>this.open(),this.backoff);this.backoff=Math.min(10000,this.backoff*2);
    };
  }
  fallback(){
    if(this.closed||this.events)return;
    this.events=new EventSource('/events?token='+encodeURIComponent(this.token));
    this.events.onmessage=e=>{if(!this.closed&&this.socket?.readyState!==1){this.onStatus?.('fallback');this.onSnapshot?.(JSON.parse(e.data));}};
    this.events.onerror=()=>this.onStatus?.('reconnecting');
  }
  sendInput(data){
    if(this.closed||this.socket?.readyState!==1||this.socket.bufferedAmount>8192)return false;
    this.socket.send(JSON.stringify({type:'input',...data}));return true;
  }
  release(roundId){if(this.socket?.readyState===1)this.socket.send(JSON.stringify({type:'release',roundId}));}
  close(){this.closed=true;clearInterval(this.ping);clearTimeout(this.retry);clearTimeout(this.openTimer);this.events?.close();this.socket?.close();}
}
