import {recordDeparture} from './public/scoring.js';
import http from 'node:http';
import {WebSocketServer} from 'ws';
import {serveIntroMedia} from './introMediaServer.js';
import {beginIntroduction,introductionSnapshot,readyForIntroduction,removeIntroductionPlayer} from './introductionGate.js';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomInt} from 'node:crypto';
import * as sky from './public/engine.js';
import * as potato from './public/potato.js';
import * as colorRush from './public/colorRush.js';
import * as coin from './public/coin.js';
import * as laser from './public/laser.js';
import * as rally from './public/rally.js';
import * as scramble from './public/scramble.js';
import * as sumo from './public/sumo.js';
import * as waitingRoom from './public/waitingRoom.js';
import {enqueueFrames,stepLobby} from './lobbySync.js';
import {enqueueRound,roundInputs,releaseRound,SnapshotEncoder,SimulationClock} from './realtimeSync.js';
/* Mini-game registry: each game exposes the same engine interface. */
const ENGINES={skywalker:sky,potato,colorrush:colorRush,coin,laser,rally,scramble,sumo};
const rooms=new Map(),sessions=new Map();
const token=()=>randomBytes(18).toString('hex');
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
function snapshot(r){return {roundId:r.roundId,revision:r.revision,serverTick:r.tick,serverNow:performance.now(),code:r.code,host:r.host,gameId:r.gameId,games:r.games,queue:r.queue,queueIndex:r.queueIndex,ready:[...r.ready],partyDone:!!r.partyDone,intros:!!r.intros,introduction:introductionSnapshot(r),holdLeft:Math.max(0,(r.holdUntil||0)-Date.now()),players:r.players.map(({id,name,bot,color,hat,skin,score})=>({id,name,bot,color,hat,skin,score})),lobby:r.game?null:r.lobby,game:r.game};}
function broadcast(r){
  r.revision++;const state=snapshot(r);
  if(r.streams.size){const data=`data: ${JSON.stringify(state)}\n\n`;for(const stream of r.streams.values()){
    if(stream.destroyed)continue;if(stream.writableLength>524288){stream.destroy();continue;}
    if(stream.writableLength<131072){stream.write(data);if(stream.session)stream.session.seen=Date.now();}
  }}
  for(const ws of r.sockets.values()){
    if(ws.readyState!==1)continue;
    if(ws.bufferedAmount>131072){if(Date.now()-ws.lastSent>2000)ws.terminate();continue;}
    ws.lastSent=Date.now();ws.send(ws.encoder.encode(state),error=>{if(error)ws.terminate();});
  }
}
function beginRound(r){
  r.roundId++;r.game=ENGINES[r.gameId].createGame(r.players);
  if(ENGINES[r.gameId].needsStart?.(r.game))ENGINES[r.gameId].start(r.game);
  for(const p of r.game.players)p.ackSeq=0;
  r.gamePhase=r.game.phase;r.ready=new Set();r.inputs={};r.lobbyInputs={};r.roundInputs={};
  beginIntroduction(r);
}
function acceptInput(r,s,b){
  const now=Date.now();
  if(b.type==='heartbeat')return {ok:true};
  if(b.type==='release'){
    if(b.roundId!==r.roundId)return {ok:true,ignored:true};
    delete r.inputs[s.id];
    if(r.game)releaseRound(r.game,r.roundInputs,s.id);
    else{const state=r.lobbyInputs[s.id],p=r.lobby.players.find(p=>p.id===s.id);if(state){state.queue.length=0;state.credit=0;state.skipped=0;if(p)p.ackSeq=state.received;}}
    return {ok:true};
  }
  if(Array.isArray(b.frames)){
    if(!r.game&&(b.roundId==null||b.roundId===r.roundId))return {ok:true,queuedSeq:enqueueFrames(r.lobbyInputs,s.id,b.frames,now)};
    if(r.game&&b.roundId===r.roundId&&r.game.phase==='playing'&&!r.introduction?.active){
      return {ok:true,queuedSeq:enqueueRound(r.roundInputs,s.id,b.frames,now,r.game.inputMode)};
    }
    return {ok:true,ignored:true};
  }
  if(b.roundId!=null&&b.roundId!==r.roundId)return {ok:true,ignored:true};
  r.inputs[s.id]={x:b.x,y:b.y,jump:b.jump===true,action:b.action===true,dash:b.dash===true,interact:b.interact===true,at:now};
  return {ok:true};
}
function leave(s){const r=rooms.get(s.code);if(!r)return;sessions.delete(s.token);r.streams.get(s.id)?.end();r.streams.delete(s.id);r.sockets.get(s.id)?.close(1000);r.sockets.delete(s.id);r.players=r.players.filter(p=>p.id!==s.id);waitingRoom.removePlayer(r.lobby,s.id);delete r.inputs[s.id];delete r.lobbyInputs[s.id];delete r.roundInputs[s.id];r.ready.delete(s.id);removeIntroductionPlayer(r,s.id);if(r.game){const p=r.game.players.find(p=>p.id===s.id);if(p){if(r.game.phase!=='ended'&&ENGINES[r.gameId].disconnect)ENGINES[r.gameId].disconnect(r.game,s.id);else recordDeparture(r.game,s.id);}}if(!r.players.some(p=>!p.bot)){rooms.delete(r.code);return;}if(r.host===s.id)r.host=r.players.find(p=>!p.bot).id;broadcast(r);}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  try{
    if(req.method==='GET'&&url.pathname==='/healthz')return json(res,200,{ok:true});
    if(await serveIntroMedia(req,res,url.pathname))return;
    if(req.method==='GET'&&url.pathname==='/events'){
      const s=sessions.get(url.searchParams.get('token'));const r=s&&rooms.get(s.code);if(!r)return json(res,401,{error:'This room is no longer available. Please rejoin.'});
      r.streams.get(s.id)?.end();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();req.socket.setNoDelay(true);res.session=s;r.streams.set(s.id,res);s.seen=Date.now();broadcast(r);
      res.on('close',()=>{if(r.streams.get(s.id)===res)r.streams.delete(s.id);});return;
    }
    if(req.method==='POST'&&url.pathname.startsWith('/api/')){
      if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(res,403,{error:'Invalid origin'});
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)return json(res,413,{error:'Request too large'});}
      let b;try{b=JSON.parse(raw||'{}');}catch{return json(res,400,{error:'Invalid JSON'});}
      if(url.pathname==='/api/create'||url.pathname==='/api/join'){
        let r;
        if(url.pathname==='/api/create'){
          if(rooms.size>=100)return json(res,429,{error:'Too many rooms right now. Try again in a moment.'});
          let code;do{code=String(randomInt(100000,1000000));}while(rooms.has(code));
          const games=Array.isArray(b.games)?b.games.filter(g=>ENGINES[g]):[];
          const gameId=games.length?games[0]:'skywalker';
          r={code,roundId:0,revision:0,tick:0,roundInputs:{},sockets:new Map(),players:[],host:null,game:null,lobby:waitingRoom.createLobby(),lobbyInputs:{},gamePhase:null,gameId,games,intros:!!b.intros,queue:null,queueIndex:0,ready:new Set(),partyDone:false,inputs:{},streams:new Map()};rooms.set(code,r);
        }else r=rooms.get(String(b.code||'').trim());
        if(!r)return json(res,404,{error:'Room not found. Double-check the room code.'});
        if(r.game&&r.game.phase!=='ended')return json(res,409,{error:'A round is in progress. Please wait for the next one.'});
        if(r.players.length>=8)return json(res,409,{error:'Room is full (max 8 players).'});
        const id=token(),key=token(),name=String(b.name||'Walker').trim().slice(0,16)||'Walker';
        const pl=ENGINES[r.gameId].createPlayer(id,name);
        const color=Number(b.color);if(Number.isInteger(color)&&color>=0&&color<sky.COLORS.length)pl.color=color;
        const hat=Number(b.hat);if(Number.isInteger(hat)&&(hat===0||sky.HATS.includes(hat)))pl.hat=hat;
        pl.skin=null;
        r.players.push(pl);waitingRoom.addPlayer(r.lobby,pl);if(!r.host)r.host=id;sessions.set(key,{token:key,id,code:r.code,seen:Date.now()});broadcast(r);return json(res,200,{token:key,id,...snapshot(r)});
      }
      const s=sessions.get(b.token),r=s&&rooms.get(s.code);if(!r)return json(res,401,{error:'Your session expired. Please rejoin the room.'});s.seen=Date.now();
      if(url.pathname==='/api/input')return json(res,200,acceptInput(r,s,b));
      if(url.pathname==='/api/leave'){leave(s);return json(res,200,{ok:true});}
      if(url.pathname==='/api/intro-ready'){
        const {status,...result}=readyForIntroduction(r,s.id,b.roundId);
        if(result.ok)broadcast(r);return json(res,status,result);
      }
      if(url.pathname==='/api/ready'){
        if(r.partyDone)return json(res,409,{error:'The party is already complete.'});
        if(!r.game||r.game.phase!=='ended')return json(res,409,{error:'There is no finished round to ready up for.'});
        r.ready.add(s.id);
        const everyoneReady=r.players.every(p=>r.ready.has(p.id));
        if(everyoneReady){
          r.queueIndex++;
          if(!r.queue||r.queueIndex>=r.queue.length){r.partyDone=true;r.ready=new Set();broadcast(r);return json(res,200,{ok:true});}
          r.gameId=r.queue[r.queueIndex];
          beginRound(r);
        }
        broadcast(r);return json(res,200,{ok:true});
      }
      if(r.host!==s.id)return json(res,403,{error:'Only the host can start the game.'});
      if(url.pathname==='/api/start'){
        if(r.game&&r.game.phase!=='ended')return json(res,409,{error:'The game has already started.'});
        if(r.players.length<2)return json(res,400,{error:'You need at least 2 players to start.'});
        // The host may reselect the game pool between parties (same room).
        const sel=Array.isArray(b.games)?b.games.filter(g=>ENGINES[g]):[];
        if(sel.length)r.games=sel;
        // Build the shuffled party queue, then deal the first game.
        const pool=(r.games.length?r.games:['skywalker']).slice();
        for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
        r.queue=pool;r.queueIndex=0;r.partyDone=false;r.ready=new Set();
        r.gameId=pool[0];beginRound(r);broadcast(r);return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Not found'});
    }
    if(req.method==='GET'&&url.pathname.startsWith('/accessories/')){
      const name=url.pathname.slice(13);
      if(/^hat\d{2}\.webp$/.test(name)){
        res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-cache'});res.end(await readFile(fileURLToPath(new URL('./public/accessories/'+name,import.meta.url))));return;
      }
    }
    const assets={'/':'index.html','/home':'home.html','/home.html':'home.html','/index.html':'index.html','/party':'party.html','/party.html':'party.html','/party-background.jpeg':'party-background.jpeg','/home-bg.webp':'home-bg.webp','/home-bgm.m4a':'home-bgm.m4a','/game-bgm.m4a':'game-bgm.m4a','/hotpotato-bgm.m4a':'hotpotato-bgm.m4a','/podium.webp':'podium.webp','/colorrush-bgm.m4a':'colorrush-bgm.m4a','/coindash-bgm.m4a':'coindash-bgm.m4a','/enter-bg.mp4':'enter-bg.mp4','/enter-freeze.webp':'enter-freeze.webp','/click-enter.webp':'click-enter.webp','/title.webp':'title.webp','/buttons/start.webp':'buttons/start.webp','/buttons/rules.webp':'buttons/rules.webp','/buttons/quit.webp':'buttons/quit.webp','/style.css':'style.css','/landscape.css':'landscape.css','/orientation.js':'orientation.js','/app.js':'app.js','/joystick.js':'joystick.js','/engine.js':'engine.js','/potato.js':'potato.js','/renderer.js':'renderer.js','/potatoRenderer.js':'potatoRenderer.js','/colorRush.js':'colorRush.js','/colorRushRenderer.js':'colorRushRenderer.js','/favicon.svg':'favicon.svg'};
    Object.assign(assets,{'/waitingPrediction.js':'waitingPrediction.js','/waitingRoom.js':'waitingRoom.js','/waitingRoomRenderer.js':'waitingRoomRenderer.js','/waitingRoom.css':'waitingRoom.css','/coin.js':'coin.js','/coinRenderer.js':'coinRenderer.js','/coinMap.js':'coinMap.js','/coinSprite.js':'coinSprite.js','/coinFeedback.js':'coinFeedback.js','/coinEvents.js':'coinEvents.js','/coinAudio.js':'coinAudio.js','/coin-pickup.wav':'coin-pickup.wav','/coin-spin.png':'coin-spin.png','/rally.js':'rally.js','/rallyTrack.js':'rallyTrack.js','/rallyRenderer.js':'rallyRenderer.js','/rallyKart.js':'rallyKart.js'});
    Object.assign(assets,{'/scoring.js':'scoring.js','/netProtocol.js':'netProtocol.js','/roundPrediction.js':'roundPrediction.js','/realtime.js':'realtime.js','/laser.js':'laser.js','/laserRenderer.js':'laserRenderer.js'});
    Object.assign(assets,{'/laserhop-bgm.m4a':'laserhop-bgm.m4a','/rally-bgm.m4a':'rally-bgm.m4a','/sumo-bgm.m4a':'sumo-bgm.m4a','/scramble-bgm.m4a':'scramble-bgm.m4a','/scrambleMusic.js':'scrambleMusic.js'});
    Object.assign(assets,{'/gameIntro.js':'gameIntro.js','/gameIntro.css':'gameIntro.css'});
    Object.assign(assets,{'/gameCovers.js':'gameCovers.js','/partyUI.js':'partyUI.js','/partyUI.css':'partyUI.css','/profile.css':'profile.css','/ui/party-panel.png':'ui/party-panel.png','/ui/party-button.png':'ui/party-button.png','/fonts/LilitaOne-Regular.ttf':'fonts/LilitaOne-Regular.ttf','/fonts/Nunito-Variable.ttf':'fonts/Nunito-Variable.ttf'});
    Object.assign(assets,{'/rally':'rally.html','/rally.html':'rally.html','/rally.css':'rally.css','/rallyApp.js':'rallyApp.js','/rallyTrack.js':'rallyTrack.js','/rally.js':'rally.js','/rallySpectator.js':'rallySpectator.js','/rallyAudio.js':'rallyAudio.js','/rallyRenderer.js':'rallyRenderer.js','/rallyKart.js':'rallyKart.js','/rally-kart':'rallyKart.html','/rallyKartPreview.js':'rallyKartPreview.js'});
    Object.assign(assets,{'/sumo':'sumo.html','/sumo.html':'sumo.html','/sumo.css':'sumo.css','/sumoApp.js':'sumoApp.js','/sumoRenderer.js':'sumoRenderer.js','/sumo.js':'sumo.js'});
    Object.assign(assets,{'/scramble':'scramble.html','/scramble.html':'scramble.html','/scramble.css':'scramble.css','/scrambleApp.js':'scrambleApp.js','/scrambleRenderer.js':'scrambleRenderer.js','/scrambleMechanisms.js':'scrambleMechanisms.js','/scrambleCourse.js':'scrambleCourse.js','/scrambleAudio.js':'scrambleAudio.js','/scramble.js':'scramble.js'});
    const file=assets[url.pathname];if(req.method!=='GET'||!file){res.writeHead(404);return res.end('Not found');}
    const ext=file.split('.').pop();res.writeHead(200,{'Content-Type':{html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',wav:'audio/wav',ttf:'font/ttf',m4a:'audio/mp4',mp4:'video/mp4'}[ext],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(await readFile(fileURLToPath(new URL('./public/'+file,import.meta.url))));
  }catch(e){if(!res.headersSent)json(res,500,{error:'Something went wrong. Please try again.'});else res.end();console.error(e.message);}
});
const realtime=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
// Keep pooled HTTP connections alive across the five-second introduction gate.
// A proxy reusing a socket at Node's default five-second timeout can lose READY.
server.keepAliveTimeout=75000;server.headersTimeout=80000;
server.on('upgrade',(req,socket,head)=>{
  socket.on('error',()=>{});
  try{
    const url=new URL(req.url,'http://localhost'),s=sessions.get(url.searchParams.get('token')),r=s&&rooms.get(s.code);
    if(url.pathname!=='/realtime'||!r){socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return;}
    if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return;}
    realtime.handleUpgrade(req,socket,head,ws=>{
      socket.setNoDelay(true);r.sockets.get(s.id)?.close(1000);
      ws.encoder=new SnapshotEncoder();ws.lastSent=Date.now();ws.lastPong=Date.now();ws.rateAt=Date.now();ws.rateCount=0;
      r.sockets.set(s.id,ws);s.seen=Date.now();
      ws.on('error',()=>{});
      ws.on('pong',()=>{ws.lastPong=Date.now();s.seen=Date.now();});
      ws.on('message',(data,binary)=>{
        if(r.sockets.get(s.id)!==ws||!sessions.has(s.token))return;
        if(binary){ws.close(1003);return;}
        if(Date.now()-ws.rateAt>=1000){ws.rateAt=Date.now();ws.rateCount=0;}
        if(++ws.rateCount>180){ws.close(1008,'Input rate exceeded');return;}
        let b;try{b=JSON.parse(data.toString());}catch{ws.close(1007);return;}
        if(!b||typeof b!=='object')return;s.seen=Date.now();
        if(b.type==='ping'){ws.send(JSON.stringify({type:'pong',sent:b.sent}));return;}
        if(b.type!=='input'&&b.type!=='release')return;
        const result=acceptInput(r,s,b);if(result.queuedSeq!=null)ws.send(JSON.stringify({type:'input-ack',roundId:r.roundId,queuedSeq:result.queuedSeq}));
      });
      ws.on('close',()=>{if(r.sockets.get(s.id)===ws)r.sockets.delete(s.id);});
      broadcast(r);
    });
  }catch{socket.destroy();}
});
setInterval(()=>{for(const r of rooms.values())for(const ws of r.sockets.values()){
  if(Date.now()-ws.lastPong>20000)ws.terminate();else if(ws.readyState===1)ws.ping();
}},10000).unref();
const simulationClock=new SimulationClock(performance.now());let networkTicks=0;
setInterval(()=>{
  let broadcastDue=false;
  simulationClock.advance(performance.now(),dt=>{
    for(const r of rooms.values()){
      r.tick++;
      if(!r.game){
        const inputs={};for(const [id,input]of Object.entries(r.inputs))if(Date.now()-input.at<350)inputs[id]=input;
        stepLobby(r.lobby,dt,inputs,r.lobbyInputs,Date.now());
        const winner=r.players.find(p=>p.id===r.lobby.rainbowWinner);if(winner)winner.skin='rainbow';
      }else{
        if(r.introduction?.active)continue;
        // Slime Rally waits on its own start gate; release it when the intro ends.
        if(ENGINES[r.gameId]?.needsStart?.(r.game))ENGINES[r.gameId].start(r.game);
        const inputs=roundInputs(r.game,r.roundInputs,r.inputs,Date.now());
        ENGINES[r.gameId].step(r.game,dt,inputs);
        if(r.game.phase==='ended'&&r.gamePhase!=='ended'){
          for(const gp of r.game.players){const rp=r.players.find(q=>q.id===gp.id);if(rp)rp.score=gp.score;}
          if(r.queue&&r.queueIndex>=r.queue.length-1&&!r.partyDone){r.partyDone=true;r.ready=new Set();}
        }
        r.gamePhase=r.game.phase;
      }
    }
    if(++networkTicks%2===0)broadcastDue=true;
  });
  if(broadcastDue)for(const r of rooms.values())broadcast(r);
},1000/120);
setInterval(()=>{for(const s of sessions.values())if(Date.now()-s.seen>15000)leave(s);},3000).unref();
const port=Number(process.env.PORT||4173);server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log(`PartyGame ready: http://localhost:${port}`));
