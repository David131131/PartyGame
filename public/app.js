import {createGame,createPlayer,step,COLORS,RULES} from './engine.js';
import {Renderer,sprite} from './renderer.js';
const $=id=>document.getElementById(id),canvas=$('game'),renderer=new Renderer(canvas);
// Keep touch controls immediately below the arena, before the lobby on narrow screens.
document.querySelector('.arena-panel').after(document.querySelector('.touch-controls'));
let currentScreen='profile',enteringRoom=false;
let mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,lastPhase='',lastAlive=4,sound=true,audio,spectateId=null,wasJumping=false,lastStepAt=0,stepParity=0,lastCount=0,wasSelfAlive=true;
const previewPlayers=()=>[createPlayer('me',$('nickname').value||'Player 1'),...['Mochi','Nova','Pixel'].map((n,i)=>createPlayer('bot'+i,n,true))];
function resetPreview(){game=createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';spectateId=null;showScreen('party');$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='Ready to jump in?';$('session-subtitle').textContent='Warm up against 3 practice bots first.';$('mode-label').textContent='CLOUD GARDEN';$('phase-label').textContent='WAITING TO START';$('message').textContent='';}
resetPreview();
try{$('nickname').value=sessionStorage.getItem('partygame-name')||'';}catch{}
const portrait=$('slime-preview').getContext('2d');portrait.imageSmoothingEnabled=false;
portrait.fillStyle='#89bdc64a';portrait.fillRect(124,191,112,12);sprite(portrait,180,170,COLORS[0],6);
function updateProfile(){const name=$('nickname').value;$('preview-name').textContent=name.trim()||'Your slime';$('name-count').textContent=name.length+' / 16';$('profile-error').textContent='';}
function showScreen(screen){
  currentScreen=screen;document.body.dataset.screen=screen;clearInput();
  $('welcome-screen').hidden=screen!=='profile';$('party-screen').hidden=screen!=='party';$('arena-screen').hidden=screen!=='arena';$('host-screen').hidden=screen!=='host';
  if(screen==='party'){$('party-name').textContent=$('nickname').value;$('entry-message').textContent='';}
  const heading=$(screen==='profile'?'welcome-screen':screen==='party'?'party-screen':screen==='host'?'host-screen':'arena-screen').querySelector('h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}window.scrollTo(0,0);
  document.title=screen==='profile'?'PartyGame · Your Slime':screen==='party'?'PartyGame · Your Party':screen==='host'?'PartyGame · Game Lineup':'PartyGame · SkyWalker';
}
$('profile-form').onsubmit=e=>{e.preventDefault();const name=$('nickname').value.trim();if(!name){$('profile-error').textContent='Give your slime a name to continue.';$('nickname').focus();return;}$('nickname').value=name;try{sessionStorage.setItem('partygame-name',name);}catch{}updateProfile();resetPreview();$('create').focus();};
$('edit-profile').onclick=()=>{showScreen('profile');$('nickname').focus();};
updateProfile();showScreen('profile');
function beep(hz=440,duration=.07){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),gain=audio.createGain();o.type='square';o.frequency.value=hz;gain.gain.setValueAtTime(.025,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
/* Swept chip tone for movement sounds — footsteps are quiet, jumps rise. */
function sfx(f0,f1,duration=.1,vol=.02,type='square'){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const t=audio.currentTime,o=audio.createOscillator(),gain=audio.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(30,f0),t);o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+duration);gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.0008,t+duration);o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+duration+.02);}catch{}}
/* Ding-a-ling: a quick ascending bell arpeggio for round start. */
function chime(){sfx(880,880,.12,.07,'triangle');setTimeout(()=>sfx(1109,1109,.12,.06,'triangle'),100);setTimeout(()=>sfx(1319,1319,.28,.06,'triangle'),200);}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');beep();};
function focusArena(){clearInput();if(!document.body.classList.contains("portrait-blocked"))canvas.focus({preventScroll:true});}
function practice(){showScreen('arena');mode='practice';game=createGame(previewPlayers());lastPhase='';spectateId=null;$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent='Practice ready';$('session-subtitle').textContent='You + 3 bots · 120-second survival';$('message').textContent='';$('mode-label').textContent='SOLO PRACTICE';focusArena();beep(660);}
$('practice').onclick=practice;$('quit-practice').onclick=()=>{resetPreview();$('practice').focus();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('Could not reach the server.');}if(!res.ok)throw new Error(result.error||'Request failed');return result;}
function showMessage(text){$('message').textContent=text;$('entry-message').textContent=text;$('host-message').textContent=text;}
async function enterRoom(action){
  if(enteringRoom)return;
  if(action==='create'&&!$('select-skywalker').checked)return showMessage('Select at least one game to create your room.');
  if(action==='join'&&!/^[A-F0-9]{6}$/i.test($('room-code').value.trim()))return showMessage('Enter a 6-character room code.');
  enteringRoom=true;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('practice').disabled=$('host-create').disabled=$('host-back').disabled=$('select-skywalker').disabled=true;
  try{
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim()});room=result;showScreen('arena');mode='online';game=null;lastPhase='';
    $('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='Party gathering';$('session-subtitle').textContent='Open the game on the same server and enter the room code.';$('mode-label').textContent='ONLINE ROOM';showMessage('');
    connection=new EventSource('/events?token='+room.token);
    connection.onmessage=e=>{const data=JSON.parse(e.data);Object.assign(room,data);game=data.game;showMessage('');$('start').disabled=room.host!==room.id||room.players.length<2||(game&&game.phase!=='ended');$('start').textContent=room.host!==room.id?'Waiting for host':game&&game.phase!=='ended'?'Round in progress':room.players.length<2?'Waiting for players':'START ROUND ↗';if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('session-title').textContent='SkyWalker Showdown';}};
    connection.onerror=()=>showMessage('Connection lost — reconnecting…');focusArena();
  }catch(e){showMessage(e.message);}finally{enteringRoom=false;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('practice').disabled=$('host-back').disabled=$('select-skywalker').disabled=false;updateLineup();}
}
function updateLineup(){
  const selected=$('select-skywalker').checked;
  $('lineup-title').textContent=selected?'SkyWalker':'Choose a game';
  $('lineup-detail').textContent=selected?'1 game selected · Invite friends after creating your room.':'Select SkyWalker above to get your party started.';
  $('host-create').disabled=enteringRoom||!selected;
}
$('select-skywalker').onchange=()=>{updateLineup();$('host-message').textContent='';};
$('create').onclick=()=>{showMessage('');updateLineup();showScreen('host');};
$('host-back').onclick=()=>{showScreen('party');$('create').focus();};
$('host-create').onclick=()=>enterRoom('create');
const cover=$('skywalker-cover').getContext('2d');cover.imageSmoothingEnabled=false;
cover.fillStyle='#a8dced';cover.fillRect(0,0,300,160);
cover.fillStyle='#f8fdff';cover.fillRect(17,32,52,12);cover.fillRect(29,25,28,10);cover.fillRect(235,102,48,12);cover.fillRect(248,95,22,10);
for(let y=0;y<3;y++)for(let x=0;x<5;x++){if(x===4&&y===0)continue;cover.fillStyle='#628c53';cover.fillRect(60+x*35,50+y*30,33,28);cover.fillStyle=(x+y)%2?'#96bd6e':'#afd187';cover.fillRect(62+x*35,52+y*30,29,24);cover.fillStyle='#d6e9b3';cover.fillRect(62+x*35,52+y*30,29,2);}
sprite(cover,144,85,COLORS[0],3,1,-1);sprite(cover,207,111,COLORS[1],2,-1);
$('join-form').onsubmit=e=>{e.preventDefault();enterRoom('join');};
$('start').onclick=async()=>{try{await request('start');focusArena();}catch(e){showMessage(e.message);}};
async function leaveRoom(){connection?.close();connection=null;try{await request('leave');}catch{}room=null;resetPreview();}
$('leave').onclick=leaveRoom;
$('landscape-exit').onclick=()=>mode==='online'?leaveRoom():resetPreview();
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);showMessage('Room code copied.');}catch{showMessage('Room code: '+room.code);}};
$('again').onclick=async()=>{if(mode==='practice')practice();else if(room?.host===room?.id){try{await request('start');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}}};
$('back').onclick=()=>{if(mode==='online')leaveRoom();else resetPreview();};
$('nickname').oninput=updateProfile;
function clearInput(){keys.clear();jumpQueued=false;}
window.addEventListener('party-orientation-change',clearInput);
/* Spectator view: cycle through alive players. */
function spectateCycle(dir){
  const list=(game?.players||[]).filter(p=>p.alive);
  if(list.length<2)return;
  const i=list.findIndex(p=>p.id===spectateId);
  const next=i===-1?(dir>0?0:list.length-1):(i+dir+list.length)%list.length;
  spectateId=list[next].id;beep(520,.05);
}
$('spectate-prev').onclick=()=>spectateCycle(-1);
$('spectate-next').onclick=()=>spectateCycle(1);
const playKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
window.addEventListener('keydown',e=>{if(document.body.classList.contains('portrait-blocked')||currentScreen!=='arena'||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;
  const me=mode==='online'?room?.id:'me',self=game?.players.find(p=>p.id===me);
  if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&game&&self&&!self.alive&&game.phase==='playing'){e.preventDefault();spectateCycle(e.code==='ArrowLeft'?-1:1);return;}
  if(playKeys.includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
for(const button of document.querySelectorAll('[data-dir]')){const key={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'}[button.dataset.dir];button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);});for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>keys.delete(key));}
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
function input(){return {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),jump:jumpQueued};}
setInterval(async()=>{if(mode!=='online'||!room||sendBusy)return;sendBusy=true;const data=input();jumpQueued=false;try{await request('input',data);}catch(e){showMessage(e.message);if(e.message.includes('expired')){connection?.close();connection=null;room=null;resetPreview();showMessage(e.message);}}finally{sendBusy=false;}},50);
window.addEventListener('pagehide',()=>{if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
function updateUI(g){
  const active=mode==='practice'||(mode==='online'&&game),playing=active&&g.phase==='playing',me=mode==='online'?room.id:'me',self=g.players.find(p=>p.id===me),alive=g.players.filter(p=>p.alive).length;
  document.body.dataset.round=active?'active':'lobby';
  document.body.dataset.phase=g.phase;
  // Minimal HUD: hide the lobby panel while a game is running.
  document.body.classList.toggle('in-round',Boolean(game));
  // Movement sounds for the local slime: quiet footsteps, a rising jump blip.
  if(playing&&self&&self.alive){
    const moving=Math.abs(self.dx)+Math.abs(self.dy)>.1&&self.jump<=0,now=performance.now();
    if(moving&&now-lastStepAt>190){lastStepAt=now;stepParity^=1;sfx(170+stepParity*40,140,.05,.022);}
    if(self.jump>0&&!wasJumping)sfx(300,760,.16,.03);
    wasJumping=self.jump>0;
  }else{wasJumping=false;lastStepAt=0;}
  $('touch-jump').textContent=self?.cooldown>0?self.cooldown.toFixed(1)+'s':'JUMP ↗';
  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  $('phase-label').textContent=active?{countdown:'GET READY',playing:'IN PLAY',ended:'ROUND OVER'}[g.phase]:'WAITING TO START';
  $('countdown').hidden=!(active&&g.phase==='countdown');$('countdown').textContent=Math.max(1,Math.ceil(-g.time));
  // 3-2-1 beeps, ascending toward GO.
  if(active&&g.phase==='countdown'){
    const n=Math.max(1,Math.ceil(-g.time));
    if(n!==lastCount){lastCount=n;beep(300+(3-n)*110,.14);}
  }else if(lastCount){lastCount=0;}
  // Local slime death: womp + the fall already grays the sprite.
  if(self&&!self.alive&&wasSelfAlive){sfx(520,80,.45,.05,'sawtooth');}
  wasSelfAlive=self?self.alive:true;
  const spectatingNow=playing&&self&&!self.alive;
  $('spectating').hidden=!spectatingNow;
  if(spectatingNow){
    const aliveList=g.players.filter(p=>p.alive);
    if(spectateId&&!aliveList.some(p=>p.id===spectateId))spectateId=null;
    const target=aliveList.find(p=>p.id===spectateId)||aliveList[0];
    $('spectate-name').textContent=target?target.name.slice(0,12):'—';
  }
  document.querySelector('.touch-controls').classList.toggle('active',Boolean(playing));
  const list=mode==='online'&&!game?room.players:g.players;$('player-count').textContent=String(list.length).padStart(2,'0');
  const signature=list.map(p=>[p.id,p.name,p.alive,p.bot]).join('|');
  if($('players').dataset.signature!==signature){$('players').dataset.signature=signature;$('players').replaceChildren(...list.map((p,i)=>{const row=document.createElement('div');row.className='player-row'+(p.alive===false?' dead':'');row.style.setProperty('--c',COLORS[i%8]);const avatar=document.createElement('span');avatar.className='avatar';const name=document.createElement('span');name.className='player-name';name.textContent=p.name;const tag=document.createElement('small');tag.textContent=p.alive===false?'OUT':p.id===me?'YOU':p.bot?'BOT':'LIVE';const dot=document.createElement('span');dot.className='player-dot';row.append(avatar,name,tag,dot);return row;}));}
  if(active&&g.phase!==lastPhase){
    if(g.phase==='playing'){focusArena();spectateId=null;chime();}
    if(g.phase==='ended'){
      $('end-screen').hidden=false;const win=g.winners.includes(me),draw=g.winners.length!==1;
      $('result-title').textContent=draw?'DRAW':win?'YOU ARE THE LAST WALKER!':'SO CLOSE — GO AGAIN';
      $('result-detail').textContent=draw?'No one owns the sky — one more round to decide.':'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'')+' · Survived '+Math.max(0,Math.floor(g.time))+' seconds';
      $('again').disabled=mode==='online'&&room.host!==room.id;$('again').textContent=$('again').disabled?'Waiting for host':'PLAY AGAIN ↗';$('back').textContent=mode==='online'?'LEAVE ROOM':'BACK TO LOBBY';beep(win?1047:220,.25);
    }lastPhase=g.phase;
  }
  if(alive<lastAlive)beep(150,.12);lastAlive=alive;
}
let uiClock=0;
function frame(now){
  const dt=Math.min((now-last)/1000,.1);last=now;
  if(mode==='practice'){acc+=dt;while(acc>=1/60){const i=input();step(game,1/60,{me:i});if(game.phase==='playing')jumpQueued=false;acc-=1/60;}}
  let display=game;if(!display){display=createGame(room.players);display.phase='preview';display.time=0;}
  if(currentScreen==='arena')renderer.draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview'||!game,mode==='online',spectateId);
  uiClock+=dt;if(uiClock>.08){updateUI(display);uiClock=0;}requestAnimationFrame(frame);
}requestAnimationFrame(frame);
