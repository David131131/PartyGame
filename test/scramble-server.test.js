import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {SnapshotDecoder} from '../public/netProtocol.js';
import {botInput,standings} from '../public/scramble.js';
import {POINTS} from '../public/engine.js';
const base=process.env.DEMO_TEST_URL;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function post(action,data){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200,action);return r.json();}
function connect(client){
  const url=new URL('/realtime',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',client.token);
  const ws=new WebSocket(url),decoder=new SnapshotDecoder(),waiters=[];let state,firstPacket,maxBytes=0;
  ws.on('error',()=>{});ws.on('message',raw=>{
    const packet=JSON.parse(raw.toString());firstPacket??=packet;if(packet.type==='snapshot')maxBytes=Math.max(maxBytes,raw.length);
    const decoded=decoder.decode(packet);if(decoded)state=decoded;
    for(const w of [...waiters])if(w.predicate(state)){clearTimeout(w.timer);waiters.splice(waiters.indexOf(w),1);w.resolve(state);}
  });
  const until=(predicate,timeout=15000)=>new Promise((resolve,reject)=>{
    if(state&&predicate(state))return resolve(state);const w={predicate,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(w),1);reject(Error('Scramble authoritative state timeout'));},timeout)};waiters.push(w);
  });
  return {ws,until,get state(){return state;},get firstPacket(){return firstPacket;},get maxBytes(){return maxBytes;},send:data=>ws.send(JSON.stringify(data)),close:()=>{for(const w of waiters)clearTimeout(w.timer);ws.close();}};
}
test('Scramble live: eight real clients move/jump/retry, ring shared bells, finish/score, reconnect and READY without stale input',{skip:!base,timeout:200000},async t=>{
  const clients=[],links=[];let pilot;
  try{
    clients.push(await post('create',{name:'Scramble Host',games:['scramble','scramble'],color:4,hat:17}));
    for(let i=1;i<8;i++)clients.push(await post('join',{name:'Runner '+i,code:clients[0].code,color:i%8}));
    for(const c of clients){const link=connect(c);links.push(link);await link.until(s=>s?.lobby?.players.length===8);}
    await post('start',{token:clients[0].token});const playing=await links[0].until(s=>s?.gameId==='scramble'&&s.game?.phase==='playing');
    assert.equal(playing.game.inputMode,'scramble');const before=playing.game.players[0],at=performance.now();
    links[0].send({type:'input',roundId:playing.roundId,frames:[{seq:1,x:1,jump:true}]});
    const moved=await links[1].until(s=>s?.game?.players[0].ackSeq===1),p=moved.game.players[0];
    assert.ok(p.x>before.x&&p.z>0);assert.equal(p.hat,17);assert.equal(p.color,4);assert.ok(performance.now()-at<1000);
    links[0].send({type:'release',roundId:playing.roundId});
    links[0].send({type:'input',roundId:playing.roundId,frames:[{seq:2,action:true}]});
    await links[1].until(s=>s?.game?.players[0].status==='falling');
    await links[0].until(s=>s?.game?.players[0].respawnSerial===1&&s.game.players[0].status==='running');
    const brains=clients.map((_,i)=>({seq:i===0?2:0,respawn:-1,checkpoint:0,waypoint:0,helped:0,wait:0}));let helped=false,firstFinish=null;
    pilot=setInterval(()=>{
      for(let i=0;i<clients.length;i++){
        const state=links[i].state,g=state?.game,p=g?.players.find(p=>p.id===clients[i].id);if(g?.phase!=='playing'||!p)continue;
        helped ||= g.assists.some(s=>s.serial>0);if(g.firstFinishAt!==null)firstFinish??=g.firstFinishAt;
        if(p.finishTime!==null||p.status!=='running')continue;
        const brain=brains[i];
        if(brain.respawn!==p.respawnSerial){brain.respawn=p.respawnSerial;brain.waypoint=p.waypoint;brain.wait=g.time+.5+i*.07;}
        if(brain.checkpoint!==p.checkpoint){brain.checkpoint=p.checkpoint;brain.wait=g.time+1.8+(i%3)*.4;}
        const runner={...p,waypoint:brain.waypoint,botWaitUntil:brain.wait,botHelpedCheckpoint:brain.helped},input=botInput(g,runner,i);
        brain.waypoint=runner.waypoint;brain.helped=runner.botHelpedCheckpoint;
        links[i].send({type:'input',roundId:state.roundId,frames:[{...input,seq:++brain.seq},{...input,seq:++brain.seq,jump:false,interact:false,action:false}]});
      }
    },1000/30);
    const end=await links[0].until(s=>s?.game?.phase==='ended',185000);clearInterval(pilot);pilot=null;
    const peers=await Promise.all(links.map(l=>l.until(s=>s?.game?.phase==='ended')));
    assert.equal(end.game.endReason,'finish');assert.ok(firstFinish!==null);assert.equal(end.partyDone,false);assert.ok(helped,'bells synchronize between real clients');
    assert.ok(Math.abs(end.game.time-end.game.firstFinishAt-20)<.02,'first finish leaves exactly 20 seconds');
    for(const peer of peers){assert.deepEqual(peer.game.winners,end.game.winners);assert.equal(peer.game.players.filter(p=>p.finishTime!==null).length,end.game.players.filter(p=>p.finishTime!==null).length);}
    for(const p of end.game.players){const count=end.game.players.filter(q=>q.place===p.place).length,expected=POINTS[8].slice(p.place-1,p.place-1+count).reduce((n,v)=>n+v,0)/count;assert.equal(p.roundPoints,expected);assert.equal(p.score,expected);assert.equal(end.players.find(q=>q.id===p.id).score,p.score);}
    assert.ok(links[0].maxBytes<14000,'no platform meshes are streamed in snapshots');
    links[7].close();links[7]=connect(clients[7]);await links[7].until(s=>s?.game?.phase==='ended');assert.equal(links[7].firstPacket.full,true);
    for(const c of clients)await post('ready',{token:c.token});const next=await links[0].until(s=>s?.roundId>playing.roundId&&s.game?.phase==='countdown');
    links[0].send({type:'input',roundId:playing.roundId,frames:[{seq:999999,x:1,action:true,jump:true}]});
    const fresh=await links[1].until(s=>s?.roundId===next.roundId&&s.game?.phase==='playing');
    assert.ok(fresh.game.players.every(p=>p.ackSeq===0&&p.deaths===0&&p.checkpoint===0&&p.jumpSerial===0));assert.ok(fresh.game.assists.every(s=>s.serial===0));
    await post('leave',{token:clients[0].token});const left=await links[1].until(s=>s?.host===clients[1].id&&s.game?.players[0].connected===false);
    assert.equal(left.game.players[0].status,'left');assert.equal(standings(left.game).at(-1).id,clients[0].id);
    t.diagnostic(JSON.stringify({players:8,firstFinishSeconds:end.game.firstFinishAt,finished:end.game.players.filter(p=>p.finishTime!==null).length,bells:end.game.assists.map(s=>s.serial),maxSnapshotBytes:links[1].maxBytes}));
  }finally{
    clearInterval(pilot);for(const l of links)l.close();
    for(const c of clients)await fetch(base+'/api/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c.token})});
  }
});
test('Scramble compatibility: intro freezes countdown, HTTP input reaches an SSE guest and a release stops held movement',{skip:!base,timeout:18000},async()=>{
  const clients=[],links=[];const abort=new AbortController();let latest,stream;
  try{
    clients.push(await post('create',{name:'Intro host',games:['scramble'],intros:true}));clients.push(await post('join',{name:'SSE runner',code:clients[0].code}));
    links.push(connect(clients[0]));await links[0].until(s=>s?.lobby?.players.length===2);
    stream=(async()=>{try{
      const response=await fetch(base+'/events?token='+clients[1].token,{signal:abort.signal}),reader=response.body.getReader(),decoder=new TextDecoder();let text='';
      while(true){const {value,done}=await reader.read();if(done)break;text+=decoder.decode(value,{stream:true});let end;while((end=text.indexOf('\n\n'))>=0){const part=text.slice(0,end);text=text.slice(end+2);if(part.startsWith('data: '))latest=JSON.parse(part.slice(6));}}
    }catch(error){if(!abort.signal.aborted)throw error;}})();
    await post('start',{token:clients[0].token});const initial=await links[0].until(s=>s?.game?.phase==='countdown');assert.ok(initial.holdLeft>4500);assert.equal(initial.game.time,-3);
    await wait(180);assert.equal(links[0].state.game.time,-3);
    await links[0].until(s=>s.introduction.watchLeft===0);for(const c of clients)await post('intro-ready',{token:c.token,roundId:initial.roundId});
    const playing=await links[0].until(s=>s?.game?.phase==='playing'),before=playing.game.players[0].x;
    await post('input',{token:clients[0].token,roundId:playing.roundId,frames:[{seq:1,x:1,jump:true}]});
    await links[0].until(s=>s?.game?.players[0].ackSeq===1);await wait(90);assert.equal(latest.game.players[0].ackSeq,1);assert.ok(latest.game.players[0].x>before);assert.ok(latest.game.players[0].z>0);
    await post('input',{token:clients[0].token,roundId:playing.roundId,type:'release'});await wait(80);const x=links[0].state.game.players[0].x;await wait(100);assert.equal(links[0].state.game.players[0].x,x);
  }finally{abort.abort();await stream;for(const l of links)l.close();for(const c of clients)await post('leave',{token:c.token});}
});
