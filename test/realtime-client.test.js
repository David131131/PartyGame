import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeConnection} from '../public/realtime.js';
test('realtime client: reconnects with a full baseline, falls back to SSE, bounds queued sends and closes cleanly',async()=>{
  const saved={WebSocket:globalThis.WebSocket,EventSource:globalThis.EventSource,location:globalThis.location,fetch:globalThis.fetch};
  const sockets=[],sources=[],states=[],statuses=[],acks=[];let rewinds=0,c;
  class Socket{
    constructor(url){this.url=url;this.readyState=0;this.bufferedAmount=0;this.sent=[];sockets.push(this);}
    send(data){this.sent.push(JSON.parse(data));}
    close(){this.readyState=3;this.onclose?.();}
  }
  class Events{constructor(url){this.url=url;sources.push(this);}close(){this.closed=true;}}
  try{
    globalThis.WebSocket=Socket;globalThis.EventSource=Events;globalThis.location={href:'https://party.test/',protocol:'https:'};
    c=new RealtimeConnection('opaque',{onSnapshot:s=>states.push(s),onStatus:s=>statuses.push(s),onQueued:s=>acks.push(s),onReconnect:()=>rewinds++});
    const a=sockets[0];assert.equal(new URL(a.url).protocol,'wss:');a.readyState=1;a.onopen();assert.equal(rewinds,1);
    assert.equal(c.sendInput({roundId:1,frames:[{seq:1,x:1}]}),true);assert.equal(a.sent[0].type,'input');
    a.bufferedAmount=9000;assert.equal(c.sendInput({frames:[]}),false);a.bufferedAmount=0;
    a.onmessage({data:JSON.stringify({type:'snapshot',full:true,roundId:1,revision:1,game:{map:{a:1},players:[]}})});
    a.onmessage({data:JSON.stringify({type:'snapshot',full:false,roundId:1,revision:2,game:{players:[{id:'p'}]}})});
    assert.deepEqual(states.at(-1).game.map,{a:1});
    a.onmessage({data:JSON.stringify({type:'input-ack',roundId:1,queuedSeq:1})});assert.equal(acks.length,1);
    a.close();assert.equal(rewinds,2);assert.equal(sources.length,1);assert.equal(statuses.at(-1),'reconnecting');
    sources[0].onmessage({data:JSON.stringify({roundId:1,revision:3,game:{map:{a:1},players:[]}})});assert.equal(statuses.at(-1),'fallback');
    c.open();const b=sockets[1];b.readyState=1;b.onopen();assert.equal(sources[0].closed,true);
    b.onmessage({data:JSON.stringify({type:'snapshot',full:true,roundId:2,revision:4,game:{map:{a:2},players:[]}})});
    assert.deepEqual(states.at(-1).game.map,{a:2});c.release(2);assert.equal(b.sent.at(-1).type,'release');
    c.close();assert.equal(b.readyState,3);assert.equal(c.closed,true);
    let expired=false;
    globalThis.fetch=async(url,options)=>{assert.equal(JSON.parse(options.body).type,'heartbeat');return {status:401};};
    c=new RealtimeConnection('expired',{onExpired:()=>{expired=true;}});await c.heartbeat();
    assert.equal(expired,true);assert.equal(c.closed,true,'an expired room stops reconnecting and can return to the lobby');
  }finally{c?.close();Object.assign(globalThis,saved);}
});
