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
test('realtime client: a silent hosted socket recovers even when its close event never arrives',async()=>{
  const saved={WebSocket:globalThis.WebSocket,EventSource:globalThis.EventSource,location:globalThis.location,fetch:globalThis.fetch};
  const sockets=[],sources=[],states=[],statuses=[];let c;
  class Socket{constructor(){this.readyState=0;this.bufferedAmount=0;sockets.push(this);}send(){}close(){this.readyState=2;}}
  class Events{constructor(){sources.push(this);}close(){this.closed=true;}}
  try{
    globalThis.WebSocket=Socket;globalThis.EventSource=Events;globalThis.location={href:'https://party.test/',protocol:'https:'};globalThis.fetch=async()=>({status:200});
    c=new RealtimeConnection('opaque',{onSnapshot:s=>states.push(s),onStatus:s=>statuses.push(s)});
    const old=sockets[0];old.readyState=1;old.onopen();const staleMessage=old.onmessage;
    c.lastPacketAt=performance.now()-11000;await c.heartbeat();
    assert.equal(c.socket,null);assert.equal(old.readyState,2);assert.equal(statuses.at(-1),'reconnecting');assert.equal(sources.length,1);
    sources[0].onmessage({data:'broken packet'});assert.equal(states.length,0);
    sources[0].onmessage({data:JSON.stringify({roundId:1,revision:1})});assert.equal(states.length,1,'fallback delivers without waiting for the old socket to close');
    c.open();const next=sockets[1];next.readyState=1;next.onopen();assert.equal(sources[0].closed,true);
    staleMessage({data:JSON.stringify({type:'snapshot',full:true,roundId:1,revision:99,game:null})});assert.equal(states.length,1,'late packets from the abandoned socket are ignored');
    next.onmessage({data:JSON.stringify({type:'pong',sent:performance.now()-20})});assert.ok(c.rtt>=19);await c.heartbeat();assert.equal(c.socket,next,'a healthy connection stays open');
    next.send=()=>{throw Error('transport closed');};assert.equal(c.sendInput({frames:[]}),false);assert.equal(c.socket,null);assert.equal(sources.length,2);
    c.close();sources[1].onerror();assert.equal(statuses.at(-1),'reconnecting');
  }finally{c?.close();Object.assign(globalThis,saved);}
});
