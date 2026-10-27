import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {SnapshotDecoder,INPUT_DT} from '../public/netProtocol.js';
import {RoundPrediction} from '../public/roundPrediction.js';
import {botInput,finishRemaining,angleDelta} from '../public/rally.js';
import {pointAt,nearestRoad,START_FINISH} from '../public/rallyTrack.js';
import {POINTS} from '../public/engine.js';
import {SimulationClock} from '../realtimeSync.js';
const base=process.env.DEMO_TEST_URL;
async function post(action,data){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200,action);return r.json();}
function connect(client){
  const url=new URL('/realtime',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',client.token);
  const ws=new WebSocket(url),decoder=new SnapshotDecoder(),prediction=new RoundPrediction(),waiters=[];
  const link={ws,prediction,state:null,firstPacket:null,driftSeen:false,boostSeen:false,recovered:false,lapSeen:false,samples:0,maxLocalError:0};
  ws.on('error',()=>{});ws.on('message',raw=>{
    const packet=JSON.parse(raw.toString());if(packet.type!=='snapshot')return;
    link.firstPacket??=packet;const state=decoder.decode(packet);if(!state)return;link.state=state;link.samples++;
    if(state.game){
      prediction.receive(state.game,client.id,'rally',state.roundId,performance.now());
      const p=state.game.players.find(p=>p.id===client.id);
      link.driftSeen||=p.driftCharge>.4;link.boostSeen||=p.boostLeft>0;link.recovered||=p.recoverAt>0;
      link.lapSeen||=p.lap===2&&p.checkpoint>=16;
    }
    for(const waiter of [...waiters])if(waiter.predicate(state)){clearTimeout(waiter.timer);waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(state);}
  });
  link.until=(predicate,timeout=15000)=>new Promise((resolve,reject)=>{
    if(link.state&&predicate(link.state))return resolve(link.state);
    const waiter={predicate,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(waiter),1);reject(Error('Rally network state timed out'));},timeout)};waiters.push(waiter);
  });
  link.close=()=>{for(const w of waiters)clearTimeout(w.timer);ws.close();};return link;
}
test('Rally online: eight real clients drive, reconnect, spectate and settle exactly ten seconds after the winner',{skip:!base,timeout:150000},async t=>{
  const clients=[],links=[];let pump;
  try{
    clients.push(await post('create',{name:'Rally host',games:['rally'],intros:false,hat:17,color:0}));
    for(let i=1;i<8;i++)clients.push(await post('join',{name:'Racer '+i,code:clients[0].code,color:i}));
    for(const c of clients){const link=connect(c);links.push(link);await link.until(s=>s.lobby?.players.length===8);}
    await post('start',{token:clients[0].token,games:['rally']});
    const first=await links[0].until(s=>s.game?.phase==='playing');assert.equal(first.game.inputMode,'rally');
    const born=first.game.players.map(p=>({x:p.x,y:p.y}));assert.equal(new Set(born.slice(0,4).map(p=>p.x)).size,1);
    const began=performance.now(),clock=new SimulationClock(began);let tick=0;
    pump=setInterval(()=>{
      clock.advance(performance.now(),dt=>{
        tick++;
        links.forEach((link,index)=>{
          const g=link.state?.game,p=link.prediction.local;if(!g||g.phase!=='playing'||!p||link.ws.readyState!==1)return;
          let native=botInput({...g,time:link.prediction.simTime},p,index);
          // A varying racing line reproduces human cornering, where the old
          // cumulative-distance check could reject a valid physical crossing.
          if(index===1){
            const near=nearestRoad(p.x,p.y),at=pointAt(near.s+105+p.speed*.241),lane=Math.sin(near.s/375+3)*71;
            const error=angleDelta(p.angle,Math.atan2(at.y+at.tx*lane-p.y,at.x-at.ty*lane-p.x));
            const turn=Math.abs(angleDelta(pointAt(near.s+55).angle,pointAt(near.s+320).angle));
            native={steer:Math.max(-1,Math.min(1,error*3)),brake:Math.abs(error)>.8||turn>1.1,
              drift:Math.abs(error)>.18&&p.speed>180,nitro:Math.abs(error)<.12&&turn<.25};
          }
          // Exercise real held controls before allowing the host to race normally.
          if(index===0&&g.time<2.8)native={steer:g.time>=1.4?-.18:0,drift:g.time>=1.4,brake:false,nitro:false};
          if(index===0&&g.time>=2.8&&g.time<3.25)native={steer:0,brake:true,drift:false,nitro:false};
          const controls={x:native.steer||0,y:0,dash:!!native.drift,action:!!native.brake,jump:!!native.nitro,
            interact:index===0&&g.time>=3.25&&!link.recovered};
          link.prediction.advance(dt,controls);
          if(tick%2===0){
            const frames=link.prediction.batch();if(frames.length){link.ws.send(JSON.stringify({type:'input',roundId:link.state.roundId,frames}));link.prediction.sent(frames.at(-1).seq);}
          }
        });
      });
    },8);
    await links[0].until(s=>s.game.time>4.5);
    assert.equal(links[0].driftSeen,true);assert.equal(links[0].recovered,true);
    // Reconnect one active racer; its fresh baseline must preserve its car/score.
    const old=links[7],previous=old.state.game.players.find(p=>p.id===clients[7].id);old.close();
    links[7]=connect(clients[7]);const fresh=await links[7].until(s=>s.game?.phase==='playing');
    assert.equal(links[7].firstPacket.full,true);assert.equal(fresh.game.players.find(p=>p.id===clients[7].id).color,7);
    assert.ok(fresh.game.players.find(p=>p.id===clients[7].id).progress>=previous.progress-30);
    const firstFinish=await links[0].until(s=>s.game.firstFinishAt!==null,125000);
    assert.equal(firstFinish.game.phase,'playing');assert.ok(finishRemaining(firstFinish.game)>9.8);
    const ended=await links[1].until(s=>s.game.phase==='ended',15000);
    assert.equal(ended.game.endReason,'finish');assert.equal(ended.partyDone,true);
    assert.ok(Math.abs(ended.game.time-ended.game.firstFinishAt-10)<1e-7);
    const ranked=[...ended.game.players].sort((a,b)=>a.place-b.place);
    assert.ok(links.every(link=>link.lapSeen),'every client receives the second-lap update');
    for(const p of ranked){
      assert.notEqual(p.finishTime,null);assert.equal(p.checkpoint,32);
      assert.ok(Math.abs((p.x-START_FINISH.x)*START_FINISH.tx+(p.y-START_FINISH.y)*START_FINISH.ty)<1e-7);
    }
    assert.deepEqual(ranked.map(p=>p.roundPoints),POINTS[8]);assert.equal(ended.game.winners[0],ranked[0].id);
    assert.ok(links.every(link=>link.samples>100));assert.ok(links.some(link=>link.boostSeen));
    assert.equal(ended.game.players.find(p=>p.id===clients[0].id).hat,17);
    t.diagnostic(JSON.stringify({players:8,firstFinish:firstFinish.game.firstFinishAt,settled:ended.game.time,finished:ranked.filter(p=>p.finishTime!==null).length,elapsedSeconds:(performance.now()-began)/1000}));
  }finally{clearInterval(pump);for(const link of links)link.close();for(const client of clients)await post('leave',{token:client.token});}
});
