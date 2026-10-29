import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {GAME_INTROS} from '../public/gameIntro.js';
import {SnapshotDecoder} from '../public/netProtocol.js';
const base=process.env.DEMO_TEST_URL;
async function post(action,body){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,200);return r.json();}
test('live intro media supports MP4 decoding probes, HEAD and rejects traversal/unregistered files',{skip:!base},async()=>{
 for(const id of Object.keys(GAME_INTROS)){
  const path=base+`/intro/${id}-v1.mp4`,head=await fetch(path,{method:'HEAD'});assert.equal(head.status,200);assert.equal(head.headers.get('content-type'),'video/mp4');assert.equal(head.headers.get('accept-ranges'),'bytes');assert.ok(Number(head.headers.get('content-length'))>10000);
  const r=await fetch(path,{headers:{Range:'bytes=0-31'}});assert.equal(r.status,206);assert.match(r.headers.get('content-range'),/^bytes 0-31\/\d+$/);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,32);assert.equal(b.subarray(4,8).toString(),'ftyp');
  assert.equal((await fetch(base+`/intro/${id}-v1.webp`,{method:'HEAD'})).status,200);
 }
 const invalid=await fetch(base+'/intro/coin-v1.mp4',{headers:{Range:'bytes=999999999-'}});assert.equal(invalid.status,416);
 for(const path of ['/intro/unknown-v1.mp4','/intro/coin-v1.json','/intro/%2e%2e%2fserver.js'])assert.equal((await fetch(base+path)).status,404);
});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function connect(client){
 const url=new URL('/realtime',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('token',client.token);const ws=new WebSocket(url),decoder=new SnapshotDecoder(),waiters=[];let state;
 ws.on('error',()=>{});ws.on('message',raw=>{const next=decoder.decode(JSON.parse(raw.toString()));if(!next)return;state=next;for(const w of [...waiters])if(w.predicate(state)){clearTimeout(w.timer);waiters.splice(waiters.indexOf(w),1);w.resolve(state);}});
 return {ws,get state(){return state;},until:(predicate,timeout=12000)=>new Promise((resolve,reject)=>{if(state&&predicate(state))return resolve(state);const w={predicate,resolve,timer:setTimeout(()=>reject(Error('Intro state timeout')),timeout)};waiters.push(w);}),close(){for(const w of waiters)clearTimeout(w.timer);ws.close();}};
}
async function rejected(action,body){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,409);return r.json();}
test('all seven games wait beyond five seconds for every READY; skipping starts the usual countdown',{skip:!base,timeout:18000},async()=>{
 const ids=Object.keys(GAME_INTROS).filter(id=>id!=='sumo');
 await Promise.all([...ids.map(id=>({id,intros:true})),{id:'skywalker',intros:false}].map(async({id,intros})=>{
  const clients=[],links=[];
  try{
   clients.push(await post('create',{name:'Intro test',games:[id],intros}));clients.push(await post('join',{name:'Intro peer',code:clients[0].code}));
   links.push(...clients.map(connect));await links[0].until(s=>s.lobby?.players.length===2);const startedAt=performance.now();await post('start',{token:clients[0].token});const first=await links[0].until(s=>s.game?.phase==='countdown');
   if(intros){
    assert.equal(first.introduction.active,true);assert.ok(first.holdLeft>4400,id);await rejected('intro-ready',{token:clients[0].token,roundId:first.roundId});
    await links[0].until(s=>s.introduction.watchLeft===0);await wait(180);assert.equal(links[0].state.game.time,-3,id+' must keep waiting after five seconds');
    await post('intro-ready',{token:clients[0].token,roundId:first.roundId});await post('intro-ready',{token:clients[0].token,roundId:first.roundId});
    const one=await links[1].until(s=>s.introduction.ready.length===1);assert.equal(one.introduction.active,true);await wait(150);assert.equal(links[0].state.game.time,-3);
    const readyAt=performance.now();await post('intro-ready',{token:clients[1].token,roundId:first.roundId});const playing=await links[0].until(s=>s.game.phase==='playing');
    assert.equal(playing.introduction.active,false);assert.equal(playing.introduction.ready.length,2);assert.ok(performance.now()-readyAt>=2800,id+' 3-2-1 starts only after all READY');
   }else{const playing=await links[0].until(s=>s.game?.phase==='playing');assert.equal(first.holdLeft,0);assert.equal(playing.introduction.active,false);assert.ok(performance.now()-startedAt<5000);}
  }finally{for(const l of links)l.close();for(const c of clients)await post('leave',{token:c.token});}
 }));
});
test('eight-player readiness survives reconnect/host transfer, removes leavers and resets before the next game',{skip:!base,timeout:18000},async()=>{
 const clients=[],links=[];const left=new Set();
 try{
  clients.push(await post('create',{name:'Gate host',games:['skywalker','skywalker'],intros:true}));for(let i=1;i<8;i++)clients.push(await post('join',{name:'Gate '+i,code:clients[0].code}));links.push(...clients.map(connect));await links[0].until(s=>s.lobby?.players.length===8);
  await post('start',{token:clients[0].token});const first=await links[0].until(s=>s.introduction.active);links[0].ws.send(JSON.stringify({type:'input',roundId:first.roundId,frames:[{seq:1,x:1,jump:true}]}));
  await links[0].until(s=>s.introduction.watchLeft===0);for(const c of clients.slice(0,7))await post('intro-ready',{token:c.token,roundId:first.roundId});await links[1].until(s=>s.introduction.ready.length===7);assert.equal(links[1].state.game.time,-3);
  links[2].close();links[2]=connect(clients[2]);const reconnected=await links[2].until(s=>s.introduction.active);assert.equal(reconnected.full,true);assert.ok(reconnected.introduction.ready.includes(clients[2].id));
  await post('leave',{token:clients[0].token});left.add(clients[0].token);const transfer=await links[1].until(s=>s.host===clients[1].id&&s.players.length===7);assert.equal(transfer.introduction.active,true);assert.equal(transfer.introduction.ready.length,6);
  await post('leave',{token:clients[7].token});left.add(clients[7].token);const released=await links[1].until(s=>!s.introduction.active&&s.players.length===6);assert.equal(released.game.phase,'countdown');
  const playing=await links[1].until(s=>s.game.phase==='playing');assert.ok(playing.game.players.every(p=>(p.ackSeq||0)===0));
  await links[1].until(s=>s.game.phase==='ended');for(const c of clients.slice(1,7))await post('ready',{token:c.token});
  const next=await links[1].until(s=>s.roundId>first.roundId);assert.equal(next.introduction.active,true);assert.deepEqual(next.introduction.ready,[]);assert.ok(next.introduction.watchLeft>4400);
  await rejected('intro-ready',{token:clients[1].token,roundId:first.roundId});await rejected('intro-ready',{token:clients[1].token,roundId:next.roundId});assert.equal(links[1].state.game.time,-3);
 }finally{for(const l of links)l.close();for(const c of clients)if(!left.has(c.token))await post('leave',{token:c.token});}
});
