import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {SnapshotDecoder} from '../public/netProtocol.js';
import {botInput} from '../public/sumo.js';
const base=process.env.DEMO_TEST_URL,wait=ms=>new Promise(r=>setTimeout(r,ms));
async function post(action,data){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,200,action);return r.json();}
function connect(client){const url=new URL('/realtime',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',client.token);const ws=new WebSocket(url),decoder=new SnapshotDecoder(),waiters=[];let state,first;
 ws.on('error',()=>{});ws.on('message',raw=>{const packet=JSON.parse(raw.toString());first??=packet;const next=decoder.decode(packet);if(!next)return;state=next;for(const w of [...waiters])if(w.predicate(state)){clearTimeout(w.timer);waiters.splice(waiters.indexOf(w),1);w.resolve(state);}});
 return {ws,get state(){return state;},get first(){return first;},send:data=>ws.send(JSON.stringify(data)),until:(predicate,timeout=15000)=>new Promise((resolve,reject)=>{if(state&&predicate(state))return resolve(state);const w={predicate,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(w),1);reject(Error('Sumo state timeout: '+String(predicate)+'; '+JSON.stringify({phase:state?.game?.phase,time:state?.game?.time,introActive:state?.introduction?.active,player:state?.game?.players[0]&&{alive:state.game.players[0].alive,charge:state.game.players[0].charge,charging:state.game.players[0].charging,launches:state.game.players[0].launchSerial,ack:state.game.players[0].ackSeq}})));},timeout)};waiters.push(w);}),close(){for(const w of waiters)clearTimeout(w.timer);ws.close();}};
}
test('Sumo live: eight clients share intro, charge/release, safe cancel, collisions, eliminations, scores, reconnect and next round',{skip:!base,timeout:125000},async t=>{
 const clients=[],links=[];let pilot;const sequences=Array(8).fill(0);let hits=false,launches=0;
 try{
  clients.push(await post('create',{name:'Sumo Host',games:['sumo','sumo'],intros:true,hat:17,color:4}));assert.deepEqual(clients[0].games,['sumo','sumo']);
  for(let i=1;i<8;i++)clients.push(await post('join',{name:'Sumo '+i,code:clients[0].code}));
  for(const c of clients)links.push(connect(c));await links[0].until(s=>s.lobby?.players.length===8);
  await post('start',{token:clients[0].token});const intro=await links[0].until(s=>s.gameId==='sumo'&&s.introduction.active);assert.equal(intro.game.phase,'countdown');assert.equal(intro.game.time,-3);await wait(150);assert.equal(links[1].state.game.time,-3);
  await links[0].until(s=>s.introduction.watchLeft===0);for(const c of clients)await post('intro-ready',{token:c.token,roundId:intro.roundId});const first=await links[0].until(s=>s.game.phase==='playing');
  const send=(i,input)=>links[i].send({type:'input',roundId:first.roundId,frames:[{seq:++sequences[i],...input}]});
  send(0,{dash:true});await links[1].until(s=>s.game.players[0].charging);await wait(150);assert.equal(links[1].state.game.players[0].launchSerial,0);assert.ok(links[1].state.game.players[0].charge>.1);
  send(0,{dash:false});await links[1].until(s=>s.game.players[0].launchSerial===1);links[0].send({type:'input',roundId:first.roundId,frames:[{seq:sequences[0],dash:true}]});
  await links[0].until(s=>s.game.players[0].launchSerial===1&&s.game.time>=s.game.players[0].readyAt);send(0,{dash:true});await links[1].until(s=>s.game.players[0].charging);await post('input',{token:clients[0].token,roundId:first.roundId,type:'release'});await links[1].until(s=>!s.game.players[0].charging);assert.equal(links[1].state.game.players[0].launchSerial,1);
  links[7].close();links[7]=connect(clients[7]);await links[7].until(s=>s.game?.phase==='playing');assert.equal(links[7].first.full,true);
  pilot=setInterval(()=>{for(let i=0;i<8;i++){const state=links[i].state,g=state?.game,p=g?.players.find(p=>p.id===clients[i].id);if(g?.phase!=='playing'||!p?.alive)continue;hits||=g.players.some(p=>p.hitSerial>0);launches=Math.max(launches,g.players.reduce((n,p)=>n+p.launchSerial,0));const intent=botInput(g,p,i),frame={x:intent.x||0,y:intent.y||0,dash:intent.charge===true,action:intent.cancelCharge===true};links[i].send({type:'input',roundId:first.roundId,frames:[{...frame,seq:++sequences[i]},{...frame,seq:++sequences[i],action:false}]});}},1000/30);
  const end=await links[0].until(s=>s.game.phase==='ended',100000);clearInterval(pilot);pilot=null;assert.ok(hits);assert.ok(launches>2);assert.ok(end.game.players.filter(p=>p.alive).length<=1);assert.ok(end.game.time<=90.1);assert.equal(end.partyDone,false);
  const peers=await Promise.all(links.map(l=>l.until(s=>s.game.phase==='ended')));for(const peer of peers){assert.deepEqual(peer.game.winners,end.game.winners);assert.deepEqual(peer.players.map(p=>p.score),end.players.map(p=>p.score));}
  const host=end.game.players[0];assert.equal(host.hat,17);assert.equal(host.color,4);for(const p of end.game.players)assert.equal(p.score,end.players.find(q=>q.id===p.id).score);
  if(end.game.winners.length)assert.equal(end.game.players.find(p=>p.id===end.game.winners[0]).score,10);
  for(const c of clients)await post('ready',{token:c.token});const next=await links[1].until(s=>s.roundId>first.roundId);assert.equal(next.gameId,'sumo');assert.equal(next.introduction.active,true);assert.ok(next.game.players.every(p=>p.alive&&p.charge===0&&p.launchSerial===0&&p.hitSerial===0&&p.ackSeq===0));
  links[0].send({type:'input',roundId:first.roundId,frames:[{seq:99999,dash:true}]});await wait(100);assert.ok(links[1].state.game.players.every(p=>p.charge===0));
  await post('leave',{token:clients[0].token});await links[1].until(s=>s.host===clients[1].id&&s.game.players[0].connected===false);assert.equal(links[1].state.game.players[0].alive,false);
  t.diagnostic(JSON.stringify({players:8,seconds:end.game.time,launches,hits,winners:end.game.winners.length}));
 }finally{clearInterval(pilot);for(const l of links)l.close();for(const c of clients)await fetch(base+'/api/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c.token})});}
});
