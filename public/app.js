import {createGame,createPlayer,step,COLORS,RULES} from './engine.js';
import {Renderer,sprite} from './renderer.js';
const $=id=>document.getElementById(id),canvas=$('game'),renderer=new Renderer(canvas);
// Keep touch controls immediately below the arena, before the lobby on narrow screens.
document.querySelector('.arena-panel').after(document.querySelector('.touch-controls'));
let currentScreen='profile',enteringRoom=false;
let mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,lastPhase='',lastAlive=4,sound=false,audio;
const previewPlayers=()=>[createPlayer('me',$('nickname').value||'Player 1'),...['Mochi','Nova','Pixel'].map((n,i)=>createPlayer('bot'+i,n,true))];
function resetPreview(){game=createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';showScreen('party');$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='Ready to jump in?';$('session-subtitle').textContent='Warm up against 3 practice bots first.';$('mode-label').textContent='CLOUD GARDEN';$('phase-label').textContent='WAITING TO START';$('message').textContent='';}
resetPreview();
try{$('nickname').value=sessionStorage.getItem('partygame-name')||'';}catch{}
const portrait=$('slime-preview').getContext('2d');portrait.imageSmoothingEnabled=false;
portrait.fillStyle='#89bdc64a';portrait.fillRect(124,191,112,12);sprite(portrait,180,170,COLORS[0],6);
function updateProfile(){const name=$('nickname').value;$('preview-name').textContent=name.trim()||'Your slime';$('name-count').textContent=name.length+' / 16';$('profile-error').textContent='';}
function showScreen(screen){
  currentScreen=screen;clearInput();
  $('welcome-screen').hidden=screen!=='profile';$('party-screen').hidden=screen!=='party';$('arena-screen').hidden=screen!=='arena';
  if(screen==='party'){$('party-name').textContent=$('nickname').value;$('entry-message').textContent='';}
  const heading=$(screen==='profile'?'welcome-screen':screen==='party'?'party-screen':'arena-screen').querySelector('h1');heading.tabIndex=-1;heading.focus({preventScroll:true});window.scrollTo(0,0);
  document.title=screen==='profile'?'PartyGame · Your Slime':screen==='party'?'PartyGame · Your Party':'PartyGame · SkyWalker';
}
$('profile-form').onsubmit=e=>{e.preventDefault();const name=$('nickname').value.trim();if(!name){$('profile-error').textContent='Give your slime a name to continue.';$('nickname').focus();return;}$('nickname').value=name;try{sessionStorage.setItem('partygame-name',name);}catch{}updateProfile();resetPreview();$('create').focus();};
$('edit-profile').onclick=()=>{showScreen('profile');$('nickname').focus();};
updateProfile();showScreen('profile');
function beep(hz=440,duration=.07){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),gain=audio.createGain();o.type='square';o.frequency.value=hz;gain.gain.setValueAtTime(.025,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');beep();};
function focusArena(){keys.clear();jumpQueued=false;canvas.focus({preventScroll:true});}
function practice(){showScreen('arena');mode='practice';game=createGame(previewPlayers());lastPhase='';$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent='Practice ready';$('session-subtitle').textContent='You + 3 bots · 120-second survival';$('message').textContent='';$('mode-label').textContent='SOLO PRACTICE';focusArena();beep(660);}
$('practice').onclick=practice;$('quit-practice').onclick=()=>{resetPreview();$('practice').focus();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('Could not reach the server.');}if(!res.ok)throw new Error(result.error||'Request failed');return result;}
function showMessage(text){$('message').textContent=text;$('entry-message').textContent=text;}
async function enterRoom(action){
  if(enteringRoom)return;
  if(action==='join'&&!/^[A-F0-9]{6}$/i.test($('room-code').value.trim()))return showMessage('Enter a 6-character room code.');
  enteringRoom=true;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('practice').disabled=true;
  try{
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim()});room=result;showScreen('arena');mode='online';game=null;lastPhase='';
    $('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='Party gathering';$('session-subtitle').textContent='Open the game on the same server and enter the room code.';$('mode-label').textContent='ONLINE ROOM';showMessage('');
    connection=new EventSource('/events?token='+room.token);
    connection.onmessage=e=>{const data=JSON.parse(e.data);Object.assign(room,data);game=data.game;showMessage('');$('start').disabled=room.host!==room.id||room.players.length<2||(game&&game.phase!=='ended');$('start').textContent=room.host!==room.id?'Waiting for host':game&&game.phase!=='ended'?'Round in progress':room.players.length<2?'Waiting for players':'START ROUND ↗';if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('session-title').textContent='SkyWalker Showdown';}};
    connection.onerror=()=>showMessage('Connection lost — reconnecting…');focusArena();
  }catch(e){showMessage(e.message);}finally{enteringRoom=false;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('practice').disabled=false;}
}
$('create').onclick=()=>enterRoom('create');$('join-form').onsubmit=e=>{e.preventDefault();enterRoom('join');};
$('start').onclick=async()=>{try{await request('start');focusArena();}catch(e){showMessage(e.message);}};
async function leaveRoom(){connection?.close();connection=null;try{await request('leave');}catch{}room=null;resetPreview();}
$('leave').onclick=leaveRoom;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);showMessage('Room code copied.');}catch{showMessage('Room code: '+room.code);}};
$('again').onclick=async()=>{if(mode==='practice')practice();else if(room?.host===room?.id){try{await request('start');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}}};
$('back').onclick=()=>{if(mode==='online')leaveRoom();else resetPreview();};
$('nickname').oninput=updateProfile;
function clearInput(){keys.clear();jumpQueued=false;}
const playKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
window.addEventListener('keydown',e=>{if(currentScreen!=='arena'||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;if(playKeys.includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
for(const button of document.querySelectorAll('[data-dir]')){const key={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'}[button.dataset.dir];button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);});for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>keys.delete(key));}
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
function input(){return {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),jump:jumpQueued};}
setInterval(async()=>{if(mode!=='online'||!room||sendBusy)return;sendBusy=true;const data=input();jumpQueued=false;try{await request('input',data);}catch(e){showMessage(e.message);if(e.message.includes('expired')){connection?.close();connection=null;room=null;resetPreview();showMessage(e.message);}}finally{sendBusy=false;}},50);
window.addEventListener('pagehide',()=>{if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
function updateUI(g){
  const active=mode==='practice'||(mode==='online'&&game),playing=active&&g.phase==='playing',me=mode==='online'?room.id:'me',self=g.players.find(p=>p.id===me),alive=g.players.filter(p=>p.alive).length;
  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  $('phase-label').textContent=active?{countdown:'GET READY',playing:'IN PLAY',ended:'ROUND OVER'}[g.phase]:'WAITING TO START';
  $('countdown').hidden=!(active&&g.phase==='countdown');$('countdown').textContent=Math.max(1,Math.ceil(-g.time));$('spectating').hidden=!(playing&&self&&!self.alive);
  $('jump-fill').style.width=(1-(self?.cooldown||0)/RULES.jumpCooldown)*100+'%';$('jump-status').textContent=self?.cooldown>0?self.cooldown.toFixed(1)+'s':'READY';
  document.querySelector('.touch-controls').classList.toggle('active',Boolean(playing));
  const list=mode==='online'&&!game?room.players:g.players;$('player-count').textContent=String(list.length).padStart(2,'0');
  const signature=list.map(p=>[p.id,p.name,p.alive,p.bot]).join('|');
  if($('players').dataset.signature!==signature){$('players').dataset.signature=signature;$('players').replaceChildren(...list.map((p,i)=>{const row=document.createElement('div');row.className='player-row'+(p.alive===false?' dead':'');row.style.setProperty('--c',COLORS[i%8]);const avatar=document.createElement('span');avatar.className='avatar';const name=document.createElement('span');name.className='player-name';name.textContent=p.name;const tag=document.createElement('small');tag.textContent=p.alive===false?'OUT':p.id===me?'YOU':p.bot?'BOT':'LIVE';const dot=document.createElement('span');dot.className='player-dot';row.append(avatar,name,tag,dot);return row;}));}
  if(active&&g.phase!==lastPhase){
    if(g.phase==='playing'){focusArena();beep(880,.12);}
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
  if(currentScreen==='arena')renderer.draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview'||!game,mode==='online');
  uiClock+=dt;if(uiClock>.08){updateUI(display);uiClock=0;}requestAnimationFrame(frame);
}requestAnimationFrame(frame);
