import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {SnapshotDecoder} from '../public/netProtocol.js';
const base=process.env.DEMO_TEST_URL,wait=ms=>new Promise(r=>setTimeout(r,ms));
async function post(action,data){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200);return r.json();}
function connect(client){
  const decoder=new SnapshotDecoder(),url=new URL('/realtime',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',client.token);
  const ws=new WebSocket(url),samples=[],packets=[],waiters=[];let latest;
  ws.on('error',()=>{});ws.on('message',raw=>{
    const packet=JSON.parse(raw.toString());packets.push({packet,bytes:raw.length,at:performance.now()});if(packets.length>300)packets.shift();
    const state=decoder.decode(packet);if(state){latest=state;samples.push(state);if(samples.length>300)samples.shift();}
    for(const w of [...waiters])if(w.predicate(latest,packet)){clearTimeout(w.timeout);waiters.splice(waiters.indexOf(w),1);w.resolve(latest);}
  });
  const until=(predicate,timeout=15000)=>new Promise((resolve,reject)=>{
    if(latest&&predicate(latest))return resolve(latest);
    const w={predicate,resolve,timeout:setTimeout(()=>{waiters.splice(waiters.indexOf(w),1);reject(Error('Timed out waiting for authoritative network state'));},timeout)};waiters.push(w);
  });
  return {ws,samples,packets,until,get state(){return latest;},send:b=>ws.send(JSON.stringify(b)),close:()=>{for(const w of waiters)clearTimeout(w.timeout);ws.close();}};
}
test('realtime: all five games synchronize actions, positions and acknowledgments over duplex connections',{skip:!base,timeout:45000},async t=>{
  const measurements=[];
  for(const id of ['skywalker','potato','colorrush','coin','laser']){
    const clients=[],links=[];
    try{
      clients.push(await post('create',{name:id+' host',games:[id],hat:17,color:4}));
      const count=id==='coin'?8:2;
      for(let i=1;i<count;i++)clients.push(await post('join',{name:'Guest '+i,code:clients[0].code}));
      for(const c of clients){const link=connect(c);links.push(link);await link.until(s=>s.lobby?.players.length===count);}
      await post('start',{token:clients[0].token});
      const first=await links[0].until(s=>s.game?.phase==='playing');assert.equal(first.gameId,id);
      const start=first.game.players.find(p=>p.id===clients[0].id),sent=performance.now();
      links[0].send({type:'input',roundId:first.roundId,frames:[{seq:1,x:1,y:0,jump:true,dash:true}]});
      const moved=await links[1].until(s=>s.game?.players.find(p=>p.id===clients[0].id)?.ackSeq===1);
      const p=moved.game.players.find(p=>p.id===clients[0].id);
      // Laser Hop's current engine fixes the starting column; its replicated
      // action is the jump, whereas the other games also accept walking axes.
      if(id==='laser'){assert.equal(p.x,start.x);assert.ok(p.jump>0);}else assert.ok(p.x>start.x,id+' movement');
      assert.equal(p.hat,17);assert.equal(p.color,4);
      const responseMs=performance.now()-sent;assert.ok(responseMs<1000);
      if(id==='potato')assert.equal(p.dashCharges,1);if(id==='coin')assert.ok(p.dashReadyAt>first.game.time+1);
      links[0].send({type:'input',roundId:first.roundId,frames:[{seq:1,x:-1,jump:true,dash:true}]});
      const beginTick=moved.serverTick,beginTime=moved.game.time,beginPackets=links[1].packets.length;
      await wait(1050);const last=links[1].state;
      assert.ok(last.serverTick-beginTick>=55&&last.serverTick-beginTick<=70,'physics runs at wall-clock 60 Hz');
      assert.ok(Math.abs((last.game.time-beginTime)-1.05)<.12);
      const packets=links[1].packets.slice(beginPackets).filter(p=>p.packet.type==='snapshot');assert.ok(packets.length>=25&&packets.length<=36);
      if(id==='potato')assert.equal(last.game.players.find(p=>p.id===clients[0].id).dashCharges,1,'duplicate cannot spend a second dash');
      const peer=links[0].samples.find(s=>s.revision===last.revision);if(peer)assert.deepEqual(peer.game.players,last.game.players);
      const avgBytes=packets.reduce((n,p)=>n+p.bytes,0)/packets.length;
      if(id==='coin'){const full=links[1].packets.find(p=>p.packet.full&&p.packet.game);assert.ok(avgBytes<full.bytes*.5);}
      measurements.push({game:id,players:count,inputToPeerMs:Math.round(responseMs),snapshots:packets.length,meanSnapshotBytes:Math.round(avgBytes)});
    }finally{for(const l of links)l.close();for(const c of clients)await post('leave',{token:c.token});}
  }
  t.diagnostic(JSON.stringify(measurements));
});
test('laser online: shared results, READY, stale-round protection, reconnect baseline and final party scoring',{skip:!base,timeout:40000},async()=>{
  const clients=[],links=[];
  try{
    clients.push(await post('create',{name:'Laser host',games:['laser','laser'],intros:true,color:4,hat:17}));
    clients.push(await post('join',{name:'Laser guest',code:clients[0].code}));
    links.push(connect(clients[0]),connect(clients[1]));await Promise.all(links.map(l=>l.until(s=>s.lobby?.players.length===2)));
    await post('start',{token:clients[0].token});const hold=await links[0].until(s=>s.game?.phase==='countdown');
    assert.ok(hold.holdLeft>4500);assert.equal(hold.game.time,-3);await wait(150);assert.equal(links[1].state.game.time,-3);
    await links[0].until(s=>s.introduction.watchLeft===0);for(const c of clients)await post('intro-ready',{token:c.token,roundId:hold.roundId});
    const first=await links[0].until(s=>s.game?.phase==='playing');let seq=0;
    const drive=setInterval(()=>{
      const g=links[0].state?.game;if(g?.phase!=='playing')return;
      const p=g.players.find(p=>p.id===clients[0].id),beam=g.lasers.find(b=>b.x>=p.x);
      const jump=!!beam&&(beam.x-p.x)/beam.speed+Math.max(0,(beam.moveAt??0)-g.time)<=.4&&p.jump<=0;
      links[0].send({type:'input',roundId:first.roundId,frames:[{seq:++seq,x:0,y:0,jump},{seq:++seq,x:0,y:0}]});
    },1000/30);
    let end;try{end=await links[1].until(s=>s.game?.phase==='ended',10000);}finally{clearInterval(drive);}
    assert.deepEqual(end.game.winners,[clients[0].id]);assert.equal(end.partyDone,false);
    assert.equal(end.players.find(p=>p.id===clients[0].id).score,10);assert.equal(end.game.players.find(p=>p.id===clients[0].id).hat,17);
    links[1].close();const reconnected=connect(clients[1]);links.push(reconnected);await reconnected.until(s=>s.game?.phase==='ended');
    assert.equal(reconnected.packets[0].packet.full,true);assert.deepEqual(reconnected.state.game.winners,end.game.winners);
    await post('ready',{token:clients[0].token});await wait(80);assert.equal(reconnected.state.game.phase,'ended');
    await post('ready',{token:clients[1].token});const next=await reconnected.until(s=>s.roundId>first.roundId);
    assert.equal(next.queueIndex,1);assert.ok(next.game.players.every(p=>p.ackSeq===0&&p.alive&&p.jump===0));
    links[0].send({type:'input',roundId:first.roundId,frames:[{seq:9999,x:1,jump:true}]});
    links[0].send({type:'release',roundId:first.roundId});
    await reconnected.until(s=>s.introduction.watchLeft===0);for(const c of clients)await post('intro-ready',{token:c.token,roundId:next.roundId});
    await reconnected.until(s=>s.game?.phase==='playing');assert.ok(reconnected.state.game.players.every(p=>p.ackSeq===0&&p.x===next.game.spawnX));
    const final=await reconnected.until(s=>s.game?.phase==='ended',10000);assert.equal(final.partyDone,true);assert.deepEqual(final.game.winners,[]);
    assert.equal(final.players.find(p=>p.id===clients[0].id).score,17.5);assert.equal(final.players.find(p=>p.id===clients[1].id).score,12.5);
  }finally{for(const l of links)l.close();for(const c of clients)await post('leave',{token:c.token});}
});
test('realtime: upgrade authenticates the room and origin; unexpected/oversized binary payloads are rejected',{skip:!base,timeout:8000},async()=>{
  const c=await post('create',{name:'Protocol check',games:['laser']});
  const url=new URL('/realtime',base);url.protocol='ws:';
  const rejected=options=>new Promise(resolve=>{const ws=new WebSocket(url,options);ws.on('unexpected-response',(req,res)=>{res.resume();req.abort();resolve(res.statusCode);});ws.on('error',()=>{});});
  try{
    url.searchParams.set('token','invalid');assert.equal(await rejected({}),401);
    url.searchParams.set('token',c.token);assert.equal(await rejected({headers:{Origin:'http://unrelated.invalid'}}),403);
    for(const [payload,binary,expected] of [[Buffer.from([1,2]),true,1003],['x'.repeat(5000),false,1009]]){
      const code=await new Promise(resolve=>{const ws=new WebSocket(url);ws.on('error',()=>{});ws.on('open',()=>ws.send(payload,{binary}));ws.on('close',code=>resolve(code));});
      assert.equal(code,expected);
    }
  }finally{await post('leave',{token:c.token});}
});
test('SSE fallback: connected idle clients retain their sessions without repeated input requests',{skip:!base,timeout:25000},async()=>{
  const clients=[],streams=[];
  try{
    clients.push(await post('create',{name:'Fallback host',games:['laser']}));
    clients.push(await post('join',{name:'Fallback guest',code:clients[0].code}));
    for(const c of clients){
      const controller=new AbortController(),stream={controller,latest:null};streams.push(stream);
      stream.run=(async()=>{
        try{
          const res=await fetch(base+'/events?token='+c.token,{signal:controller.signal}),reader=res.body.getReader();let text='';
          assert.equal(res.headers.get('x-accel-buffering'),'no');
          while(true){const {value,done}=await reader.read();if(done)break;text+=new TextDecoder().decode(value);
            let end;while((end=text.indexOf('\n\n'))>=0){const message=text.slice(0,end);text=text.slice(end+2);if(message.startsWith('data: '))stream.latest=JSON.parse(message.slice(6));}
          }
        }catch(error){if(!controller.signal.aborted)throw error;}
      })();
    }
    await wait(18500);
    assert.ok(streams.every(s=>s.latest?.players.length===2),'passive connected guests are not expired');
    await post('start',{token:clients[0].token});await wait(80);
    assert.ok(streams.every(s=>s.latest?.gameId==='laser'&&s.latest.game?.phase==='countdown'));
  }finally{for(const s of streams)s.controller.abort();await Promise.all(streams.map(s=>s.run));for(const c of clients)await post('leave',{token:c.token});}
});
