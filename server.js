import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomInt} from 'node:crypto';
import * as sky from './public/engine.js';
import * as potato from './public/potato.js';
import * as colorRush from './public/colorRush.js';
import * as coin from './public/coin.js';
import * as waitingRoom from './public/waitingRoom.js';
import {enqueueFrames,stepLobby} from './lobbySync.js';
/* Mini-game registry: each game exposes the same engine interface. */
const ENGINES={skywalker:sky,potato,colorrush:colorRush,coin};
const rooms=new Map(),sessions=new Map();
const token=()=>randomBytes(18).toString('hex');
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
function snapshot(r){return {code:r.code,host:r.host,gameId:r.gameId,games:r.games,queue:r.queue,queueIndex:r.queueIndex,ready:[...r.ready],partyDone:!!r.partyDone,intros:!!r.intros,holdLeft:Math.max(0,(r.holdUntil||0)-Date.now()),players:r.players.map(({id,name,bot,color,hat,skin,score})=>({id,name,bot,color,hat,skin,score})),lobby:r.game?null:r.lobby,game:r.game};}
function broadcast(r){const data=`data: ${JSON.stringify(snapshot(r))}\n\n`;for(const stream of r.streams.values())if(!stream.destroyed)stream.write(data);}
function leave(s){const r=rooms.get(s.code);if(!r)return;sessions.delete(s.token);r.streams.get(s.id)?.end();r.streams.delete(s.id);r.players=r.players.filter(p=>p.id!==s.id);waitingRoom.removePlayer(r.lobby,s.id);delete r.inputs[s.id];delete r.lobbyInputs[s.id];r.ready.delete(s.id);if(r.game){const p=r.game.players.find(p=>p.id===s.id);if(p){p.alive=false;p.eliminatedAt=r.game.time;}}if(!r.players.some(p=>!p.bot)){rooms.delete(r.code);return;}if(r.host===s.id)r.host=r.players.find(p=>!p.bot).id;broadcast(r);}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  try{
    if(req.method==='GET'&&url.pathname==='/events'){
      const s=sessions.get(url.searchParams.get('token'));const r=s&&rooms.get(s.code);if(!r)return json(res,401,{error:'This room is no longer available. Please rejoin.'});
      r.streams.get(s.id)?.end();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});r.streams.set(s.id,res);s.seen=Date.now();broadcast(r);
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
          r={code,players:[],host:null,game:null,lobby:waitingRoom.createLobby(),lobbyInputs:{},gamePhase:null,gameId,games,intros:!!b.intros,queue:null,queueIndex:0,ready:new Set(),partyDone:false,inputs:{},streams:new Map()};rooms.set(code,r);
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
      if(url.pathname==='/api/input'&&!r.game&&Array.isArray(b.frames)){const queuedSeq=enqueueFrames(r.lobbyInputs,s.id,b.frames,Date.now());return json(res,200,{ok:true,queuedSeq});}
      if(url.pathname==='/api/input'){r.inputs[s.id]={x:b.x,y:b.y,jump:b.jump===true,action:b.action===true,dash:b.dash===true,interact:b.interact===true,at:Date.now()};return json(res,200,{ok:true});}
      if(url.pathname==='/api/leave'){leave(s);return json(res,200,{ok:true});}
      if(url.pathname==='/api/ready'){
        if(r.partyDone)return json(res,409,{error:'The party is already complete.'});
        if(!r.game||r.game.phase!=='ended')return json(res,409,{error:'There is no finished round to ready up for.'});
        r.ready.add(s.id);
        const everyoneReady=r.players.every(p=>r.ready.has(p.id));
        if(everyoneReady){
          r.queueIndex++;
          if(!r.queue||r.queueIndex>=r.queue.length){r.partyDone=true;r.ready=new Set();broadcast(r);return json(res,200,{ok:true});}
          r.gameId=r.queue[r.queueIndex];
          r.game=ENGINES[r.gameId].createGame(r.players);r.gamePhase=r.game.phase;r.ready=new Set();r.inputs={};r.lobbyInputs={};r.holdUntil=r.intros?Date.now()+5000:0;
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
        r.gameId=pool[0];r.game=ENGINES[r.gameId].createGame(r.players);r.gamePhase=r.game.phase;r.inputs={};r.lobbyInputs={};r.holdUntil=r.intros?Date.now()+5000:0;broadcast(r);return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Not found'});
    }
    if(req.method==='GET'&&url.pathname.startsWith('/accessories/')){
      const name=url.pathname.slice(13);
      if(/^hat\d{2}\.webp$/.test(name)){
        res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-cache'});res.end(await readFile(fileURLToPath(new URL('./public/accessories/'+name,import.meta.url))));return;
      }
    }
    const assets={'/':'index.html','/home':'home.html','/index.html':'index.html','/party-background.jpeg':'party-background.jpeg','/home-bg.webp':'home-bg.webp','/home-bgm.m4a':'home-bgm.m4a','/game-bgm.m4a':'game-bgm.m4a','/hotpotato-bgm.m4a':'hotpotato-bgm.m4a','/podium.webp':'podium.webp','/colorrush-bgm.m4a':'colorrush-bgm.m4a','/coindash-bgm.m4a':'coindash-bgm.m4a','/enter-bg.mp4':'enter-bg.mp4','/enter-freeze.webp':'enter-freeze.webp','/click-enter.webp':'click-enter.webp','/title.webp':'title.webp','/buttons/start.webp':'buttons/start.webp','/buttons/rules.webp':'buttons/rules.webp','/buttons/quit.webp':'buttons/quit.webp','/style.css':'style.css','/landscape.css':'landscape.css','/orientation.js':'orientation.js','/app.js':'app.js','/joystick.js':'joystick.js','/engine.js':'engine.js','/potato.js':'potato.js','/renderer.js':'renderer.js','/potatoRenderer.js':'potatoRenderer.js','/colorRush.js':'colorRush.js','/colorRushRenderer.js':'colorRushRenderer.js','/favicon.svg':'favicon.svg'};
    Object.assign(assets,{'/waitingPrediction.js':'waitingPrediction.js','/waitingRoom.js':'waitingRoom.js','/waitingRoomRenderer.js':'waitingRoomRenderer.js','/waitingRoom.css':'waitingRoom.css','/coin.js':'coin.js','/coinRenderer.js':'coinRenderer.js','/coinMap.js':'coinMap.js','/coinSprite.js':'coinSprite.js','/coinFeedback.js':'coinFeedback.js','/coinEvents.js':'coinEvents.js','/coinAudio.js':'coinAudio.js','/coin-pickup.wav':'coin-pickup.wav','/coin-spin.png':'coin-spin.png'});
    const file=assets[url.pathname];if(req.method!=='GET'||!file){res.writeHead(404);return res.end('Not found');}
    const ext=file.split('.').pop();res.writeHead(200,{'Content-Type':{html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',wav:'audio/wav',m4a:'audio/mp4',mp4:'video/mp4'}[ext],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(await readFile(fileURLToPath(new URL('./public/'+file,import.meta.url))));
  }catch(e){if(!res.headersSent)json(res,500,{error:'Something went wrong. Please try again.'});else res.end();console.error(e.message);}
});
let tick=0;
setInterval(()=>{for(const r of rooms.values()){
  if(!r.game){
    const inputs={};for(const [id,input]of Object.entries(r.inputs))if(Date.now()-input.at<350)inputs[id]=input;
    stepLobby(r.lobby,1/30,inputs,r.lobbyInputs,Date.now());
    const winner=r.players.find(p=>p.id===r.lobby.rainbowWinner);
    if(winner)winner.skin='rainbow';
  }
  if(r.game){
    // Rooms with intros hold the round for 5 seconds so the bullets can be
    // read before the countdown starts. Snapshots keep flowing meanwhile.
    if(r.holdUntil&&Date.now()<r.holdUntil){if(tick%2===0)broadcast(r);continue;}
    const inputs={};for(const [id,input]of Object.entries(r.inputs))if(Date.now()-input.at<350)inputs[id]=input;ENGINES[r.gameId].step(r.game,1/30,inputs);
    // Round just ended: carry the earned points back to the room players so
    // they persist into the next round (and the lobby scoreboard).
    if(r.game.phase==='ended'&&r.gamePhase!=='ended'){
      for(const gp of r.game.players){const rp=r.players.find(q=>q.id===gp.id);if(rp)rp.score=gp.score;}
      // The last queued round finishes the party: straight to the final
      // standings, no ready gate for a game that will never come.
      if(r.queue&&r.queueIndex>=r.queue.length-1&&!r.partyDone){r.partyDone=true;r.ready=new Set();}
    }
    r.gamePhase=r.game.phase;
  }
  if(tick%2===0)broadcast(r);
}tick++;},1000/30);
setInterval(()=>{for(const s of sessions.values())if(Date.now()-s.seen>15000)leave(s);},3000).unref();
const port=Number(process.env.PORT||4173);server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log(`PartyGame ready: http://localhost:${port}`));
