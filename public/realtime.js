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
    if(this.socket?.readyState===1){
      // Some hosted gateways leave a socket OPEN after the upstream disappears.
      // Recover independently of its close event instead of freezing forever.
      if(performance.now()-this.lastPacketAt>10000)this.recover(this.socket);
      else try{this.socket.send(JSON.stringify({type:'ping',sent:performance.now()}));return;}catch{this.recover(this.socket);}
    }
    try{
      const response=await fetch('/api/input',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:this.token,type:'heartbeat'})});
      if(response.status===401&&!this.closed){this.close();this.onExpired?.();}
    }catch{/* A real outage stays reconnectable; only an authoritative 401 expires it. */}
  }
  open(){
    if(this.closed)return;
    clearTimeout(this.retry);clearTimeout(this.openTimer);
    const url=new URL('/realtime',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',this.token);
    const socket=new WebSocket(url);this.socket=socket;this.decoder.reset();
    const timeout=this.openTimer=setTimeout(()=>{if(socket.readyState!==1)this.recover(socket);},4000);
    socket.onopen=()=>{
      if(this.closed||this.socket!==socket){socket.close();return;}
      clearTimeout(timeout);this.lastPacketAt=performance.now();this.events?.close();this.events=null;this.backoff=1000;this.onStatus?.('connected');this.onReconnect?.();
    };
    socket.onmessage=e=>{
      if(this.closed||this.socket!==socket)return;
      let packet;try{packet=JSON.parse(e.data);}catch{return;}
      if(packet.type==='pong'){this.lastPacketAt=performance.now();this.rtt=performance.now()-packet.sent;return;}
      if(packet.type==='input-ack'){this.lastPacketAt=performance.now();this.onQueued?.(packet);return;}
      const state=this.decoder.decode(packet);if(state){this.lastPacketAt=performance.now();this.onSnapshot?.(state);}
    };
    socket.onerror=()=>{};
    socket.onclose=()=>{
      clearTimeout(timeout);if(this.closed||this.socket!==socket)return;
      this.recover(socket);
    };
  }
  recover(socket){
    if(this.closed||this.socket!==socket)return;
    clearTimeout(this.openTimer);clearTimeout(this.retry);this.socket=null;
    socket.onopen=socket.onmessage=socket.onclose=null;socket.close();
    this.onStatus?.('reconnecting');this.onReconnect?.();this.fallback();
    this.retry=setTimeout(()=>this.open(),this.backoff);this.backoff=Math.min(10000,this.backoff*2);
  }
  fallback(){
    if(this.closed||this.events)return;
    const events=this.events=new EventSource('/events?token='+encodeURIComponent(this.token));
    events.onmessage=e=>{if(!this.closed&&this.events===events&&this.socket?.readyState!==1){let state;try{state=JSON.parse(e.data);}catch{return;}this.onStatus?.('fallback');this.onSnapshot?.(state);}};
    events.onerror=()=>{if(!this.closed&&this.events===events)this.onStatus?.('reconnecting');};
  }
  sendInput(data){
    if(this.closed||this.socket?.readyState!==1||this.socket.bufferedAmount>8192)return false;
    try{this.socket.send(JSON.stringify({type:'input',...data}));return true;}catch{this.recover(this.socket);return false;}
  }
  release(roundId){if(this.socket?.readyState===1)try{this.socket.send(JSON.stringify({type:'release',roundId}));}catch{this.recover(this.socket);}}
  close(){this.closed=true;clearInterval(this.ping);clearTimeout(this.retry);clearTimeout(this.openTimer);this.events?.close();this.socket?.close();}
}
