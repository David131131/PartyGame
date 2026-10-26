import * as skyEngine from './engine.js';
import * as potatoEngine from './potato.js';
import * as colorRushEngine from './colorRush.js';
import * as coinEngine from './coin.js';
import * as laserEngine from './laser.js';
import * as rallyEngine from './rally.js';
import * as colorboxEngine from './colorbox.js';
import {COLORS,HATS} from './engine.js';
import {Renderer as SkyRenderer,sprite,hatImage} from './renderer.js';
import {Renderer as PotatoRenderer} from './potatoRenderer.js';
import {Renderer as ColorRushRenderer} from './colorRushRenderer.js';
import {Renderer as CoinRenderer} from './coinRenderer.js';
import {Renderer as LaserRenderer} from './laserRenderer.js';
import {Renderer as RallyRenderer} from './rallyRenderer.js';
import {Renderer as ColorboxRenderer} from './colorboxRenderer.js';
import {PALETTE,COLOR_NAMES} from './colorbox.js';
import {createColorboxUI} from './colorboxUI.js';
import {CoinFeedback} from './coinFeedback.js';
import {CoinPickupSound} from './coinAudio.js';
import {preparePartyUI,partyFont} from './partyUI.js';
import {mountGameCovers} from './gameCovers.js';
import {activeNotice} from './coinEvents.js';
import {Renderer as WaitingRenderer} from './waitingRoomRenderer.js';
import {WaitingPrediction} from './waitingPrediction.js';
import {RoundPrediction} from './roundPrediction.js';
import {RealtimeConnection} from './realtime.js';
import {createJoystick} from './joystick.js';
const $=id=>document.getElementById(id),canvas=$('game');
const ENGINES={skywalker:skyEngine,potato:potatoEngine,colorrush:colorRushEngine,coin:coinEngine,laser:laserEngine,rally:rallyEngine,colorbox:colorboxEngine},TITLES={skywalker:'SKYWALKER',potato:'HOT POTATO',colorrush:'COLOR RUSH',coin:'COIN DASH',laser:'LASER HOP',rally:'SLIME RALLY',colorbox:'BLIND BOX CODEBREAKER'};
const renderers={skywalker:new SkyRenderer(canvas),potato:new PotatoRenderer(canvas),colorrush:new ColorRushRenderer(canvas),coin:new CoinRenderer(canvas),laser:new LaserRenderer(canvas),rally:new RallyRenderer(canvas),colorbox:new ColorboxRenderer(canvas)};
const waitingRenderer=new WaitingRenderer(canvas),playerCard=document.querySelector('.players-card');
preparePartyUI();
const waitingPrediction=new WaitingPrediction(),roundPrediction=new RoundPrediction();
let lastInputSend=0,lastInputSignature='';
const coinFeedback=new CoinFeedback();
const coinPickup=new CoinPickupSound();
let gameId='skywalker';
const joystick=createJoystick($('touch-stick'));
/* Touch control scheme: virtual joystick (default) or on-screen WASD pad.
   The picker lives on the profile screen and only shows on touch devices;
   desktop keyboard players are unaffected. */
let touchScheme='joystick';
try{touchScheme=sessionStorage.getItem('partygame-controls')==='dpad'?'dpad':'joystick';}catch{}
const isTouchDevice=('ontouchstart' in window)||navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
function applyTouchScheme(){
  $('ctl-joystick').classList.toggle('on',touchScheme==='joystick');
  $('ctl-dpad').classList.toggle('on',touchScheme==='dpad');
  document.querySelector('.joystick-group').hidden=touchScheme!=='joystick';
  $('dpad').hidden=touchScheme!=='dpad';
}
if(isTouchDevice){$('controls-pick').hidden=false;applyTouchScheme();}
$('ctl-joystick').onclick=()=>{touchScheme='joystick';try{sessionStorage.setItem('partygame-controls',touchScheme);}catch{}applyTouchScheme();beep(660);};
$('ctl-dpad').onclick=()=>{touchScheme='dpad';try{sessionStorage.setItem('partygame-controls',touchScheme);}catch{}applyTouchScheme();beep(660);};
/* On-screen WASD pad: held directions combine like keyboard keys. */
const dpadKeys=new Set();
for(const btn of document.querySelectorAll('#dpad button[data-dir]')){
  const dir=btn.dataset.dir,release=()=>dpadKeys.delete(dir);
  btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);dpadKeys.add(dir);});
  btn.addEventListener('pointerup',release);
  btn.addEventListener('pointercancel',release);
  btn.addEventListener('lostpointercapture',release);
  btn.addEventListener('contextmenu',e=>e.preventDefault());
}
// Keep touch controls immediately below the arena, before the lobby on narrow screens.
document.querySelector('.arena-panel').after(document.querySelector('.touch-controls'));
/* In-game battle BGM: loops quietly while a round is running. */
const SFX_GAIN=1.6;   // uniform boost so SFX sit clearly above the music
/* Each mini-game has its own quiet looping battle BGM. */
const gameBgm={skywalker:new Audio('/game-bgm.m4a'),potato:new Audio('/hotpotato-bgm.m4a'),colorrush:new Audio('/colorrush-bgm.m4a'),coin:new Audio('/coindash-bgm.m4a')};
for(const a of Object.values(gameBgm)){a.loop=true;a.volume=.12;}
function startGameBgm(){const a=gameBgm[gameId];if(!a)return;try{a.currentTime=0;a.play();}catch{}}
function stopGameBgm(){for(const a of Object.values(gameBgm)){a.pause();a.currentTime=0;}}
/* Winner podium: the top three slimes stand on the generated podium with a
   looping confetti burst-and-fall layer. */
const podiumImg=new Image();podiumImg.src='/podium.webp';
const PODIUM_SPOTS=[{x:324,y:94},{x:156,y:156},{x:488,y:214}];   // Gold center, silver left, bronze right in the supplied artwork
const confetti=[];let lastTop3=[],confettiActive=false,lastBurstAt=0;
function confettiBurst(){
  const cx=90+Math.random()*460,cy=24+Math.random()*46;
  const palette=['#ff6a55','#ffd54a','#6fd7ef','#ac9bff','#ff89b4','#a9ec67'];
  for(let i=0;i<64;i++){
    const ang=Math.random()*Math.PI*2,sp=1.4+Math.random()*4.6;
    confetti.push({x:cx,y:cy,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-1.2,g:.06+Math.random()*.03,life:1,fade:.004+Math.random()*.004,size:3+Math.random()*4,rot:Math.random()*6.3,color:palette[Math.floor(Math.random()*palette.length)]});
  }
}
function drawPodium(clock){
  const c=$('podium-canvas').getContext('2d');c.imageSmoothingEnabled=false;
  c.clearRect(0,0,640,400);
  if(podiumImg.complete&&podiumImg.naturalWidth)c.drawImage(podiumImg,0,0,640,400);
  lastTop3.forEach((p,i)=>{
    const spot=PODIUM_SPOTS[i],sc=2.6;
    sprite(c,spot.x,spot.y-4*sc,COLORS[p.color!=null?p.color:0],sc,1,0,false,hatImage(p.hat),p.skin,clock);
    const label=['1ST','2ND','3RD'][i]+' · '+p.name.slice(0,9)+' · '+(p.score||0);
    c.font=partyFont(11);c.textAlign='center';
    // Keep nameplates below the feet, leaving hats clear above each step.
    c.fillStyle='#fff9ebee';c.fillRect(spot.x-65,spot.y+8,130,18);
    c.fillStyle='#684077';c.fillText(label,spot.x,spot.y+21);
  });
  for(const p of confetti){
    c.globalAlpha=Math.max(0,p.life);c.fillStyle=p.color;
    c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillRect(-p.size/2,-p.size/2,p.size,p.size*.62);c.restore();
  }
  c.globalAlpha=1;
}
let currentScreen='profile',enteringRoom=false;
let introTimer=0,practiceHoldUntil=0,brakeHeld=false,driftHeld=false,mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,passQueued=false,dashQueued=false,interactQueued=false,lastPhase='',lastAlive=4,sound=true,audio,spectateId=null,wasJumping=false,lastStepAt=0,stepParity=0,lastCount=0,lastColorBeat='',wasSelfAlive=true,lastHolder=0,lastLaserWave=0,colorAction=null;
const colorUI=createColorboxUI({root:$('color-controls'),palette:PALETTE,names:COLOR_NAMES,onSubmit:payload=>{if(mode==='practice')colorAction=payload;else if(mode==='online'&&room)request('input',{roundId:room.roundId,...payload}).catch(e=>showMessage(e.message));}});$('color-confirm-button').onclick=()=>colorUI.confirm();

canvas.addEventListener('click',e=>{if(gameId!=='colorbox')return;const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=(e.clientX-rect.left)*960/rect.width,y=(e.clientY-rect.top)*640/rect.height,pos=Math.round((x-384)/64);if(pos>=0&&pos<4&&Math.abs(x-(384+pos*64))<=25&&Math.abs(y-180)<=25)colorUI.selectSlot(pos);});
// Slime customization: color index (0-7) and accessory id (0 = none, 1-16).
let myColor=0,myHat=0;
try{myColor=Number(sessionStorage.getItem('partygame-color'))||0;myHat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
myColor=Math.max(0,Math.min(7,myColor));if(myHat!==0&&!HATS.includes(myHat))myHat=0;
const previewPlayers=()=>{
  const count=4;
  return [ENGINES[gameId].createPlayer('me',$('nickname').value||'Player 1',false,myColor,myHat),...['Mochi','Nova','Pixel','Pip','Luna','Boba','Kiwi'].slice(0,count-1).map((n,i)=>ENGINES[gameId].createPlayer('bot'+i,n,true,(myColor+1+i)%8,0))];
};
function resetPreview(){roundPrediction.reset();waitingPrediction.reset();setWaitingLayout(false);stopGameBgm();$('podium-screen').hidden=true;confettiActive=false;confetti.length=0;$('game-intro').hidden=true;clearTimeout(introTimer);game=ENGINES[gameId].createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';spectateId=null;lastHolder=0;showScreen('party');$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='Ready to jump in?';$('session-subtitle').textContent='Warm up against 3 practice bots first.';$('mode-label').textContent='CLOUD GARDEN';$('phase-label').textContent='WAITING TO START';$('message').textContent='';}
resetPreview();
try{$('nickname').value=sessionStorage.getItem('partygame-name')||'';}catch{}
const portrait=$('slime-preview').getContext('2d');portrait.imageSmoothingEnabled=false;
function drawSlimePreview(){
  portrait.clearRect(0,0,360,260);
  portrait.fillStyle='#89bdc64a';portrait.fillRect(124,191,112,12);
  sprite(portrait,180,170,COLORS[myColor],6,1,0,false,hatImage(myHat));
}
/* Color swatches + accessory grid in the profile studio. */
const swatchBox=$('color-swatches'),hatBox=$('hat-grid');
COLORS.forEach((c,i)=>{
  const b=document.createElement('button');
  b.type='button';b.className='color-swatch'+(i===myColor?' on':'');b.style.background=c;b.setAttribute('aria-label','Color '+(i+1));
  b.onclick=()=>{myColor=i;try{sessionStorage.setItem('partygame-color',String(i));}catch{}document.querySelectorAll('#color-swatches .color-swatch').forEach(x=>x.classList.toggle('on',x===b));drawSlimePreview();};
  swatchBox.appendChild(b);
});
function buildHatGrid(){
  hatBox.innerHTML='';
  const mk=(id,label)=>{
    const b=document.createElement('button');
    b.type='button';b.className='hat-cell'+(id===myHat?' on':'');
    if(id===0){b.textContent='NONE';b.classList.add('hat-none');}
    else{const img=document.createElement('img');img.src='/accessories/hat'+String(id).padStart(2,'0')+'.webp';img.alt=label;b.appendChild(img);}
    b.setAttribute('aria-label',label);
    b.onclick=()=>{myHat=id;try{sessionStorage.setItem('partygame-hat',String(id));}catch{}document.querySelectorAll('#hat-grid .hat-cell').forEach(x=>x.classList.toggle('on',x===b));drawSlimePreview();const h=hatImage(id);if(h&&!h.complete)h.onload=drawSlimePreview;};
    hatBox.appendChild(b);
  };
  mk(0,'No accessory');
  for(const i of HATS)mk(i,'Accessory '+i);
}
buildHatGrid();drawSlimePreview();
{const h=hatImage(myHat);if(h&&!h.complete)h.onload=drawSlimePreview;}
function updateProfile(){const name=$('nickname').value;$('preview-name').textContent=name.trim()||'Your slime';$('name-count').textContent=name.length+' / 16';$('profile-error').textContent='';}
function showScreen(screen){
  $('color-confirm-button').hidden=screen!=='arena';
  if(screen!=='arena')coinPickup.stop();
  currentScreen=screen;document.body.dataset.screen=screen;document.body.dataset.ui='party';clearInput();
  $('welcome-screen').hidden=screen!=='profile';$('party-screen').hidden=screen!=='party';$('arena-screen').hidden=screen!=='arena';$('host-screen').hidden=screen!=='host';
  if(screen==='party'){$('party-name').textContent=$('nickname').value;$('entry-message').textContent='';}
  const heading=$(screen==='profile'?'welcome-screen':screen==='party'?'party-screen':screen==='host'?'host-screen':'arena-screen').querySelector('h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}window.scrollTo(0,0);
  document.title=screen==='profile'?'PartyGame · Your Slime':screen==='party'?'PartyGame · Your Party':screen==='host'?'PartyGame · Game Lineup':'PartyGame · '+TITLES[gameId];
}
$('profile-form').onsubmit=e=>{e.preventDefault();const name=$('nickname').value.trim();if(!name){$('profile-error').textContent='Give your slime a name to continue.';$('nickname').focus();return;}$('nickname').value=name;try{sessionStorage.setItem('partygame-name',name);}catch{}updateProfile();resetPreview();$('create').focus();};
$('edit-profile').onclick=()=>{showScreen('profile');$('nickname').focus();};
updateProfile();showScreen('profile');
function beep(hz=440,duration=.07){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),gain=audio.createGain();o.type='square';o.frequency.value=hz;gain.gain.setValueAtTime(.025*SFX_GAIN,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
/* Swept chip tone for movement sounds — footsteps are quiet, jumps rise. */
function sfx(f0,f1,duration=.1,vol=.02,type='square'){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const t=audio.currentTime,o=audio.createOscillator(),gain=audio.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(30,f0),t);o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+duration);gain.gain.setValueAtTime(vol*SFX_GAIN,t);gain.gain.exponentialRampToValueAtTime(.0008,t+duration);o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+duration+.02);}catch{}}
/* Ding-a-ling: a quick ascending bell arpeggio for round start. */
function chime(){sfx(880,880,.12,.07,'triangle');setTimeout(()=>sfx(1109,1109,.12,.06,'triangle'),100);setTimeout(()=>sfx(1319,1319,.28,.06,'triangle'),200);}
$('sound').onclick=()=>{sound=!sound;if(!sound)coinPickup.stop();$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');beep();};
/* UI interaction feedback: every clickable control gets a soft cartoon blip. */
document.addEventListener('click',e=>{
  if(!sound)return;
  const el=e.target.closest('button, a, .game-slot, .color-swatch, .hat-cell, .text-button, .room-option, .identity-strip');
  if(!el)return;
  if(el.disabled||el.getAttribute('aria-disabled')==='true')return;
  sfx(720,620,.05,.02,'square');
});
function focusArena(){clearInput();if(!document.body.classList.contains("portrait-blocked"))canvas.focus({preventScroll:true});}
function practice(){colorAction=null;colorUI.reset();showScreen('arena');mode='practice';if(gameId==='coin')preparePartyUI();practiceHoldUntil=performance.now()+5000;game=ENGINES[gameId].createGame(previewPlayers(),gameId==='colorbox'?0:undefined);lastPhase='';spectateId=null;lastHolder=0;$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent=gameId==='laser'?'Laser Hop warm-up':gameId==='coin'?'Coin Dash warm-up':gameId==='colorrush'?'Color Rush warm-up':gameId==='colorbox'?'Blind Box Codebreaker':gameId==='potato'?'Hot potato warm-up':'Practice ready';$('session-subtitle').textContent=gameId==='rally'?'You + 3 bots · A/D steer · Shift drift · Space nitro · Two laps':gameId==='laser'?'You + 3 bots · WASD / stick: move · Space / tap: jump · Faster, closer lasers':gameId==='coin'?'You + 3 bots · First to 80 · 5-minute limit · Airdrops every 30s · Shift: dash':gameId==='colorrush'?game.players.length+' players · starts at 8 colors, +2 each round, 18 max · 15 rounds':gameId==='colorbox'?'4 colors per code · every player sets once · up to 8 guesses each':gameId==='potato'?'You + 3 bots · Space jumps · E passes · Shift: 2 dashes · F: bomb-only tunnels':'You + 3 bots · 120-second survival';$('message').textContent='';$('mode-label').textContent=TITLES[gameId]+' · SOLO';focusArena();beep(660);}
$('solo-skywalker').onclick=()=>{gameId='skywalker';$('solo-menu').hidden=true;practice();};
$('solo-potato').onclick=()=>{gameId='potato';$('solo-menu').hidden=true;practice();};
$('solo-colorrush').onclick=()=>{gameId='colorrush';$('solo-menu').hidden=true;practice();};
$('solo-coin').onclick=()=>{gameId='coin';$('solo-menu').hidden=true;practice();};
$('solo-laser').onclick=()=>{gameId='laser';$('solo-menu').hidden=true;practice();};
$('solo-rally').onclick=()=>{if(!enteringRoom)location.assign('/rally');};
$('solo-colorbox').onclick=()=>{gameId='colorbox';$('solo-menu').hidden=true;practice();};
$('solo-toggle').onclick=()=>{$('solo-menu').hidden=!$('solo-menu').hidden;};
$('quit-practice').onclick=()=>{resetPreview();$('solo-toggle').focus();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('Could not reach the server.');}if(!res.ok)throw new Error(result.error||'Request failed');return result;}
function showMessage(text){$('message').textContent=text;$('entry-message').textContent=text;$('host-message').textContent=text;}
async function enterRoom(action,{intros=false}={}){
  if(enteringRoom)return;
  if(action==='create'&&!PICKABLE.some(id=>$('select-'+id)?.checked))return showMessage('Pick at least one game for your party.');
  if(action==='join'&&!/^\d{6}$/.test($('room-code').value.trim()))return showMessage('Enter the 6-digit room code.');
  enteringRoom=true;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('solo-coin').disabled=$('solo-laser').disabled=$('solo-colorbox').disabled=$('host-create').disabled=$('host-back').disabled=true;for(const id of PICKABLE)$('select-'+id).disabled=true;
  try{
    const games=PICKABLE.filter(id=>$('select-'+id)?.checked);
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim(),color:myColor,hat:myHat,game:gameId,games,intros});room=result;gameId=room.gameId;showScreen('arena');mode='online';game=null;waitingPrediction.receive(room.lobby,room.id);lastPhase='';setWaitingLayout(true);
    $('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='Party gathering';$('session-subtitle').textContent='Open the game on the same server and enter the room code.';$('mode-label').textContent='ONLINE ROOM · '+TITLES[gameId];showMessage('');
    const connectedRoom=room;
    connection=new RealtimeConnection(room.token,{
      onSnapshot:data=>{
        if(room!==connectedRoom)return;
        if(room.roundId!==data.roundId){clearInput();roundPrediction.reset();waitingPrediction.reset();lastInputSend=0;}
        Object.assign(room,data);game=data.game;if(data.gameId)gameId=data.gameId;showMessage('');
        if(!game&&data.lobby){waitingPrediction.receive(data.lobby,room.id);roundPrediction.reset();updateWaitingUI(waitingPrediction.view());}
        else if(game){waitingPrediction.reset();roundPrediction.receive(game,room.id,gameId,room.roundId,performance.now());}
        if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('podium-screen').hidden=true;confettiActive=false;$('session-title').textContent=TITLES[gameId]+' Showdown';}
      },
      onQueued:data=>{if(room===connectedRoom&&!game&&room.roundId===data.roundId)waitingPrediction.queued(data.queuedSeq);},
      onStatus:status=>{if(room===connectedRoom)showMessage(status==='reconnecting'?'Connection interrupted — reconnecting…':'');},
      onExpired:()=>{if(room===connectedRoom){connection?.close();connection=null;room=null;resetPreview();showMessage('This room is no longer available. Create or join another room.');}},
      onReconnect:()=>{if(room===connectedRoom){waitingPrediction.resend();roundPrediction.resend();lastInputSend=0;}}
    });focusArena();
  }catch(e){showMessage(e.message);}finally{enteringRoom=false;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('solo-coin').disabled=$('solo-laser').disabled=$('solo-colorbox').disabled=$('host-back').disabled=false;for(const id of PICKABLE)$('select-'+id).disabled=false;updateLineup();}
}
const PICKABLE=['skywalker','potato','colorrush','coin','laser','rally','colorbox'];
function updateLineup(){
  const sel=Object.fromEntries(PICKABLE.map(id=>[id,!!$('select-'+id)?.checked]));
  const names={skywalker:'SkyWalker',potato:'Hot Potato',colorrush:'Color Rush',coin:'Coin Dash',laser:'Laser Hop',rally:'Slime Rally',colorbox:'Blind Box Codebreaker'};
  const picked=PICKABLE.filter(id=>sel[id]);
  if(picked.length)gameId=picked[0];
  $('lineup-title').textContent=picked.length?picked.map(id=>names[id]).join(' + '):'Choose your games';
  $('lineup-detail').textContent=picked.length?`${picked.length} game${picked.length>1?'s':''} selected · played in random order · about ${picked.length*2} min`:'Pick at least one game to get your party started.';
  $('host-create').disabled=enteringRoom||!picked.length;
}
for(const id of PICKABLE)$('select-'+id).onchange=()=>{updateLineup();$('host-message').textContent='';};
$('create').onclick=()=>{hostFromRoom=false;$('host-create').textContent='CREATE ROOM ↗';showMessage('');updateLineup();showScreen('host');};
$('host-back').onclick=()=>{if(hostFromRoom){hostFromRoom=false;$('host-create').textContent='CREATE ROOM ↗';showScreen('arena');}else{showScreen('party');$('create').focus();}};
$('host-create').onclick=()=>{
  if(room)return hostStart();
  $('intros-modal').hidden=false;
  $('intros-yes').focus();
};
$('intros-yes').onclick=()=>{$('intros-modal').hidden=true;enterRoom('create',{intros:true});};
$('intros-no').onclick=()=>{$('intros-modal').hidden=true;enterRoom('create',{intros:false});};
mountGameCovers([['skywalker','skywalker-cover'],['potato','potato-cover'],['colorrush','colorrush-cover'],['coin','coin-cover'],['laser','laser-cover'],['rally','rally-cover']]);
$('coin-cover').closest('.game-slot').querySelector('.slot-status').textContent='FIRST TO '+coinEngine.RULES.targetBank+' · 2–8 PLAYERS · 5 MIN MAX';
$('join-form').onsubmit=e=>{e.preventDefault();enterRoom('join');};
$('start').onclick=async()=>{try{await request('start');focusArena();}catch(e){showMessage(e.message);}};
async function leaveRoom(){connection?.close();connection=null;try{await request('leave');}catch{}room=null;resetPreview();}
$('leave').onclick=leaveRoom;
$('landscape-exit').onclick=()=>mode==='online'?leaveRoom():resetPreview();
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);showMessage('Room code copied.');}catch{showMessage('Room code: '+room.code);}};
$('podium-again').onclick=()=>{if(room?.host===room?.id){$('podium-screen').hidden=true;confettiActive=false;openHostChooser();}};
$('podium-leave').onclick=leaveRoom;
$('again').onclick=async()=>{
  if(mode==='practice'){practice();return;}
  if(room?.queue&&!room.partyDone){try{await request('ready');}catch(e){showMessage(e.message);}return;}
  if(room?.partyDone&&room.host===room.id){openHostChooser();return;}
  if(room?.host===room?.id){try{await request('start');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}}
};
/* After the final standings, the host reselects games in the SAME room. */
let hostFromRoom=false;
function openHostChooser(){
  hostFromRoom=true;
  for(const id of PICKABLE)$('select-'+id).checked=!!(room.games||[]).includes(id);
  updateLineup();
  $('host-create').textContent='START PARTY ↗';
  showScreen('host');
}
async function hostStart(){
  const games=PICKABLE.filter(id=>$('select-'+id)?.checked);
  if(!games.length)return showMessage('Pick at least one game.');
  if(games.includes('colorbox')&&room.players.length<3)return showMessage('Blind Box Codebreaker needs at least 3 players.');
  try{await request('start',{games});showScreen('arena');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}
}
$('back').onclick=()=>{if(mode==='online')leaveRoom();else resetPreview();};
$('nickname').oninput=updateProfile;
function clearInput(){
  keys.clear();dpadKeys.clear();jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;joystick.reset();
  if(mode==='online'&&room){
    roundPrediction.release();waitingPrediction.release();connection?.release(room.roundId);
    if(connection&&connection.socket?.readyState!==1)request('input',{type:'release',roundId:room.roundId}).catch(()=>{});
  }
}
window.addEventListener('party-orientation-change',clearInput);
window.addEventListener('resize',clearInput);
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
  if(playKeys.includes(e.code)||e.code==='KeyE'||((gameId==='potato'||gameId==='coin'||gameId==='rally')&&(e.code==='ShiftLeft'||e.code==='ShiftRight'))||(gameId==='potato'&&e.code==='KeyF')){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;if(e.code==='KeyE'&&!e.repeat)passQueued=true;if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&!e.repeat)dashQueued=true;if(e.code==='KeyF'&&!e.repeat)interactQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
const holdEnd=(el,flag)=>{const off=()=>{flag(false);};el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off);el.addEventListener('pointerleave',off);};
$('touch-pass').addEventListener('pointerdown',e=>{e.preventDefault();passQueued=true;brakeHeld=true;});
$('touch-dash').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled){dashQueued=true;driftHeld=true;}});
holdEnd($('touch-pass'),v=>{brakeHeld=v;});
holdEnd($('touch-dash'),v=>{driftHeld=v;});
$('touch-tunnel').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled)interactQueued=true;});
function input(){
  const stick=joystick.read();
  // Choose one movement source; never add touch and keyboard velocities.
  const canDash=gameId==='potato'||gameId==='coin'||gameId==='rally',rally=gameId==='rally';
  const dashFrame=rally?(keys.has('ShiftLeft')||keys.has('ShiftRight')||driftHeld||dashQueued):(canDash&&dashQueued);
  const actionFrame=rally?(brakeHeld||passQueued):passQueued;
  if(stick.x||stick.y)return {...stick,jump:jumpQueued,action:actionFrame,dash:dashFrame,interact:gameId==='potato'&&interactQueued};
  if(touchScheme==='dpad'&&dpadKeys.size)return {x:Number(dpadKeys.has('right'))-Number(dpadKeys.has('left')),y:Number(dpadKeys.has('down'))-Number(dpadKeys.has('up')),jump:jumpQueued,action:actionFrame,dash:dashFrame,interact:gameId==='potato'&&interactQueued};
  return {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),jump:jumpQueued,action:actionFrame,dash:dashFrame,interact:gameId==='potato'&&interactQueued};
}
function sendOnlineInput(now,urgent=false){
  if(mode!=='online'||!room||(!urgent&&now-lastInputSend<1000/30))return;
  const lobby=!game,frames=lobby?waitingPrediction.batch():roundPrediction.batch();if(!frames.length)return;
  const data={roundId:room.roundId,frames},seq=frames.at(-1).seq;
  const mark=()=>{if(lobby)waitingPrediction.queued(seq);else roundPrediction.sent(seq);};
  if(connection?.sendInput(data)){lastInputSend=now;mark();return;}
  if(connection?.socket?.readyState===1||sendBusy)return;
  const sendingRoom=room,roundId=room.roundId;sendBusy=true;lastInputSend=now;
  request('input',data).then(result=>{
    if(room===sendingRoom&&room.roundId===roundId&&!result.ignored)mark();
  }).catch(e=>{if(room===sendingRoom){showMessage(e.message);if(e.message.includes('expired')){connection?.close();connection=null;room=null;resetPreview();}}})
    .finally(()=>{sendBusy=false;});
}
window.addEventListener('pagehide',()=>{if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
/* Short, 3-second game intros. */
const GAME_INTRO={
  skywalker:{name:'SKYWALKER',bullets:['Tiles fall 1 second after you step on them.','Move to the next tile — never stand still.','Last slime standing wins.']},
  potato:{name:'HOT POTATO',bullets:['The bomb burns for 20 seconds.','Press E next to a slime to pass it.','Shift dashes twice per bomb — dodge or close in.','Whoever holds it at zero is out.']},
  colorrush:{name:'COLOR RUSH',bullets:['A color is called out — match it.','3 seconds to reach a tile of that color.','Start with 8 colors; two more join each round (18 max).','Wrong colors drop away. Survive 15 rounds.']},
  laser:{name:'LASER HOP',bullets:['Everyone starts in one vertical line.','Move freely with WASD / arrows or the joystick.','Space or JUMP: leap over the pink lasers.','Every wave is faster. Last slime standing wins.']},
  rally:{name:'SLIME RALLY',bullets:['Auto accelerate; A / D or the stick steers.','Hold SHIFT to drift, release for a mini turbo.','SPACE spends nitro for a speed burst.','Two laps of Jelly Gardens — first across wins.']},
  colorbox:{name:'BLIND BOX CODEBREAKER',bullets:['One setter picks four unique colors from a six-color palette.','Players take turns guessing; every guess is public.','Feedback shows how many colors are in the correct position.','Everyone sets one code. Crack it for 5 points; each setter scores every guess and earns 5 if the code survives eight guesses. Highest score after all setters wins.']},
  coin:{name:'COIN DASH',bullets:['Bank 80 coins first, or lead when 5 minutes end.','Hold the depot 1.5s. Hits spill half and interrupt.','Peripheral airdrops every 30s: hold 3s, hits reset.','Cards: x2 bank, 3 wipe hits, 5s bind, 10s light feet.']}
};
function showGameIntro(){
  const info=GAME_INTRO[gameId];if(!info)return;
  $('intro-game').textContent=info.name;
  $('intro-text').replaceChildren(...info.bullets.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
  const el=$('game-intro');el.classList.remove('out');el.hidden=false;
  clearTimeout(introTimer);
  introTimer=setTimeout(()=>{el.classList.add('out');introTimer=setTimeout(()=>{el.hidden=true;},380);},5000);
}
function setWaitingLayout(waiting){
  if(!waiting&&document.body.dataset.space==='waiting'&&currentScreen==='arena'){
    document.title='PartyGame · '+TITLES[gameId];
    $('mode-label').textContent=TITLES[gameId]+(mode==='online'?' · ONLINE':' · SOLO');
    clearInput();
  }
  document.body.dataset.space=waiting?'waiting':'game';
  $('waiting-header').hidden=$('waiting-instructions').hidden=$('waiting-lineup').hidden=$('waiting-status').hidden=$('waiting-reward').hidden=!waiting;
  const target=waiting?$('waiting-roster-slot'):document.querySelector('.canvas-wrap');
  if(playerCard.parentElement!==target)target.appendChild(playerCard);
  playerCard.setAttribute('aria-label',waiting?'Waiting players':'Scoreboard');
  $('players-label').textContent=waiting?'CHECKED IN':'SCOREBOARD';
  $('session-label').textContent=waiting?'YOUR BOARDING PASS':'YOUR PARTY';
}
function updateWaitingUI(g){
  $('color-confirm-button').hidden=true;
  setWaitingLayout(true);
  const self=g.players.find(p=>p.id===room.id),isHost=room.host===room.id;
  document.body.dataset.ui='party';
  document.body.dataset.round='waiting';document.body.dataset.phase='waiting';document.body.dataset.game='waiting';document.body.dataset.self='alive';
  document.body.classList.remove('in-round');
  document.title='PartyGame · Waiting Room';
  document.querySelector('.arena-panel').setAttribute('aria-label','Party Terminal waiting room');
  $('mode-label').textContent='PARTY TERMINAL';$('phase-label').textContent='FREE ROAM · NO ELIMINATION';
  $('alive').textContent=g.players.length+' / 8 CHECKED IN';$('timer').textContent='OPEN';
  $('dash-status').hidden=$('touch-pass').hidden=$('touch-dash').hidden=$('touch-tunnel').hidden=$('tunnel-hint').hidden=true;
  $('touch-jump').hidden=false;$('touch-jump').textContent='JUMP ↗';
  $('countdown').hidden=$('spectating').hidden=$('game-intro').hidden=$('end-screen').hidden=$('podium-screen').hidden=true;
  $('session-title').textContent='Your friends. Your gate.';
  $('session-subtitle').textContent='Share your boarding pass. Everyone joins this same little terminal.';
  const minPlayers=(room.games||[]).includes('colorbox')?3:2;
  $('start').disabled=!isHost||g.players.length<minPlayers;
  $('start').textContent=!isHost?'WAITING FOR HOST':g.players.length<minPlayers?`INVITE ${minPlayers-g.players.length} MORE`:'START PARTY ↗';
  $('waiting-reward').textContent=g.rainbowWinner?(g.rainbowWinner===room.id?'✦ RAINBOW UNLOCKED · YOURS IN THIS ROOM':'✦ Rainbow claimed by '+g.rainbowWinnerName):'✦ Finish 01 → 05 first to win the only rainbow skin.';
  $('waiting-status').textContent=!isHost?'Explore the terminal. Your host will start the party.':g.players.length<minPlayers?`Invite ${minPlayers-g.players.length} more player${minPlayers-g.players.length===1?'':'s'} to start this lineup.`:'Everyone is here? Open the gate whenever you’re ready.';
  const lineup=(room.games.length?room.games:['skywalker']).join('|');
  if($('waiting-lineup').dataset.lineup!==lineup){
    $('waiting-lineup').dataset.lineup=lineup;
    $('waiting-lineup').replaceChildren(...lineup.split('|').map(id=>{const chip=document.createElement('span');chip.textContent=TITLES[id];return chip;}));
  }
  canvas.setAttribute('aria-label','Party Terminal waiting room — '+g.players.length+' players — move with WASD or arrows, jump with Space — practice checkpoints '+(self?.checkpoint??0)+' of 5, laps '+(self?.laps??0)+' — no eliminations — '+(g.rainbowWinner?'rainbow winner '+g.rainbowWinnerName:'rainbow reward available'));
  document.querySelector('.touch-controls').classList.add('active');
  if(self?.fallAt!==null)joystick.reset();
  updatePlayers(g,room.id,true);
}
function updatePlayers(g,me,waiting=false){
  const coinRound=!waiting&&gameId==='coin',value=p=>coinRound?(p.banked||0):(p.score||0);
  const list=g.players.slice().sort((a,b)=>value(b)-value(a));$('player-count').textContent=String(list.length).padStart(2,'0');
  $('players-label').textContent=waiting?'CHECKED IN':coinRound?'BANKED COINS':'SCOREBOARD';
  const signature=(waiting?'waiting:'+room.host:coinRound?'coin':'game')+list.map(p=>[p.id,p.name,p.alive,p.bot,p.score,p.banked,p.skin,p.color,p.hat]).join('|');
  if($('players').dataset.signature!==signature){
    $('players').dataset.signature=signature;
    $('players').replaceChildren(...list.map((p,i)=>{
      const row=document.createElement('div');row.className='player-row'+(p.alive===false?' dead':'')+(p.id===me?' is-you':'');row.style.setProperty('--c',COLORS[p.color??i%8]);
      const avatar=document.createElement('span');avatar.className='avatar'+(p.skin==='rainbow'?' rainbow':'');
      const face=document.createElement('canvas');face.width=face.height=64;face.setAttribute('aria-hidden','true');face.dataset.player=p.id;avatar.appendChild(face);
      const name=document.createElement('span');name.className='player-name';name.textContent=(i===0&&value(p)>0?'♛ ':'')+p.name;
      const tag=document.createElement('small');tag.textContent=waiting?(p.id===room.host?'HOST':p.id===me?'YOU':'HERE'):p.alive===false?'OUT':p.id===me?'YOU':p.bot?'BOT':'LIVE';
      const dot=document.createElement('span');dot.className='player-dot';
      const score=document.createElement('b');score.className='player-score';score.textContent=String(value(p));
      row.append(avatar,name,tag,dot,score);return row;
    }));
  }
  // Repaint at the UI cadence so arriving hats and flowing rainbow paint stay visible.
  for(const face of $('players').querySelectorAll('canvas[data-player]')){
    const p=list.find(p=>p.id===face.dataset.player);if(!p)continue;
    const ctx=face.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,64,64);
    sprite(ctx,32,49,COLORS[p.color??list.indexOf(p)%8],2,1,0,false,hatImage(p.hat),p.skin,performance.now()/1000);
  }
}
function updateUI(g){
  if(mode==='online'&&!game){updateWaitingUI(g);return;}
  setWaitingLayout(false);
  const active=mode==='practice'||(mode==='online'&&game),playing=active&&g.phase==='playing',me=mode==='online'?room.id:'me',self=g.players.find(p=>p.id===me),alive=g.players.filter(p=>p.alive).length;
  const modeText=TITLES[gameId]+(mode==='online'?' · ONLINE':' · SOLO');
  if(gameId==='colorbox')colorUI.render(g,gameId,me);else colorUI.render(null,'',me);
  const roundNotice=g.phase==='transition'&&g.roundNotice;
  $('code-round-notice').hidden=!roundNotice;
  if(roundNotice){const n=g.roundNotice;$('code-round-notice-title').textContent=n.kind==='cracked'?'CODE CRACKED!':'CODE HELD!';$('code-round-notice-detail').textContent=n.kind==='cracked'?n.solverName+' cracked '+n.setterName+'’s code on guess '+g.history.filter(row=>row.codeRound===n.codeRound).length+' and scored 5 points.':n.setterName+'’s code survived all 8 guesses; the setter earned the 5-point bonus.';$('code-round-next-setter').textContent=n.nextSetterName==='—'?'ALL SETTERS HAVE PLAYED':'NEXT SETTER: '+n.nextSetterName+' · CODE '+(n.codeRound+1)+' OF '+n.total;$('code-round-notice-countdown').textContent=n.nextSetterName==='—'?'Final standings in 3 seconds':'Next code starts in 3 seconds';}
  const confirmButton=$('color-confirm-button'),confirmPhase=g.phase==='setup'||g.phase==='guess';confirmButton.hidden=gameId!=='colorbox'||!confirmPhase;confirmButton.disabled=!colorUI.canConfirm();confirmButton.textContent=g.phase==='setup'?'CONFIRM CODE':'CONFIRM GUESS';confirmButton.title=confirmButton.disabled?$('color-controls').querySelector('.cb-confirm-hint')?.textContent||'Complete all four slots to enable confirmation':'Click to confirm or press Enter';
  if(active&&$('mode-label').textContent!==modeText)$('mode-label').textContent=modeText;
  document.body.dataset.round=active?'active':'lobby';
  document.body.dataset.phase=g.phase;
  document.body.dataset.game=gameId;
  document.body.dataset.ui='party';
  document.querySelector('.arena-panel').setAttribute('aria-label',TITLES[gameId]+' arena');
  document.body.dataset.self=self?.alive?'alive':'dead';
  if(!playing||!self?.alive)joystick.reset();
  // Minimal HUD: hide the lobby panel while a game is running.
  document.body.classList.toggle('in-round',Boolean(game));
  // Movement sounds for the local slime: quiet footsteps, a rising jump blip.
  if(playing&&self&&self.alive){
    const moving=Math.abs(self.dx)+Math.abs(self.dy)>.1&&(self.jump??0)<=0,now=performance.now();
    if(moving&&now-lastStepAt>190){lastStepAt=now;stepParity^=1;sfx(170+stepParity*40,140,.05,.022);}
    if(self.jump>0&&!wasJumping)sfx(300,760,.16,.055);
    wasJumping=self.jump>0;
  }else{wasJumping=false;lastStepAt=0;}
  // Hot Potato: blip when the bomb changes hands (alarm if it lands on you).
  if(gameId==='potato'&&playing&&g.holder&&g.holder!==lastHolder){sfx(g.holder===me?700:520,g.holder===me?420:300,.1,g.holder===me?.05:.03);}
  lastHolder=g.holder||0;
  if(gameId==='laser'&&playing&&g.wave!==lastLaserWave&&g.wave>0)sfx(1100,480,.15,.035,'triangle');
  lastLaserWave=gameId==='laser'?g.wave:0;
  if(gameId==='coin'&&active&&sound&&audio)coinPickup.preload(audio).catch(()=>{});
  if(gameId==='coin'&&active)coinFeedback.update(g,me,(local,lost)=>{
    sfx(180,55,.12,local?.07:.035,'square');
    if(lost>0){sfx(1500,2100,.09,local?.05:.025,'triangle');setTimeout(()=>sfx(1900,950,.14,local?.035:.018,'triangle'),65);}
  },notice=>{
    if(notice.kind==='airdrop'){sfx(420,900,.22,.06,'square');setTimeout(()=>sfx(620,1100,.22,.05,'square'),180);}
    else sfx(780,1500,.23,.045,'triangle');
  },count=>{if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();coinPickup.play(audio,.75*SFX_GAIN,count);}catch{}});else coinFeedback.reset();
  $('touch-jump').hidden=gameId==='colorrush'||gameId==='coin';
  $('touch-jump').disabled=gameId==='laser'&&(!playing||!self?.alive||self.jump>0);
  $('touch-jump').textContent=gameId==='laser'&&self?.jump>0?'AIRBORNE':self?.cooldown>0?self.cooldown.toFixed(1)+'s':gameId==='rally'?'NITRO ↗':'JUMP ↗';
  $('touch-pass').hidden=gameId!=='potato'&&gameId!=='rally';
  $('touch-tunnel').hidden=gameId!=='potato';
  $('touch-dash').hidden=gameId!=='potato'&&gameId!=='coin'&&gameId!=='rally';
  $('dash-status').hidden=gameId!=='potato'&&gameId!=='colorrush'&&gameId!=='coin'&&gameId!=='laser'&&gameId!=='rally';
  if(gameId==='rally'){
    const nitro=Math.round(self?.nitro||0),ready=Boolean(playing&&self?.alive&&nitro>=35&&self.boostLeft<=0&&!self.offroad);
    $('touch-pass').disabled=!playing;$('touch-pass').textContent='BRAKE ✦';
    $('touch-dash').disabled=!playing;$('touch-dash').textContent='DRIFT ↗';
    $('touch-jump').disabled=!ready;$('touch-jump').textContent=nitro>=35?'NITRO '+nitro:'NITRO '+nitro;
    const status='SHIFT · DRIFT · SPACE · NITRO';
    if($('dash-status').textContent!==status)$('dash-status').textContent=status;
    $('dash-status').classList.toggle('ready',ready);
  }
  if(gameId==='potato'){
    const ready=Boolean(playing&&self?.alive&&self.dashCharges>0&&self.dashLeft<=0),charges=self?.alive?(self.dashCharges||0):0,maxDash=g.dashMax;
    $('touch-dash').disabled=!ready;$('touch-dash').textContent=self?.alive?'DASH '+charges+'/'+maxDash:'DASH —';
    const status='SHIFT · DASH '+charges+'/'+maxDash;if($('dash-status').textContent!==status)$('dash-status').textContent=status;
    $('dash-status').classList.toggle('ready',ready);
    $('touch-pass').disabled=!playing||!self?.alive||g.holder!==me||g.time<self.passLock;
    const passLeft=Math.max(0,(self?.passLock||0)-g.time);
    $('touch-pass').textContent=playing&&g.holder===me&&passLeft>0?'PASS '+passLeft.toFixed(1)+'s':'PASS ✦';
    const tunnel=potatoEngine.tunnelNear(g,self),lock=potatoEngine.tunnelCooldown(g,tunnel),hasBomb=Boolean(self?.alive&&g.holder===me);
    // Tunnels are strictly a bomb-holder tool: nothing appears for anyone else.
    $('touch-tunnel').hidden=!hasBomb;
    $('touch-tunnel').disabled=!playing||!tunnel||lock>1e-9;
    $('touch-tunnel').textContent=lock>1e-9?'TUNNEL '+lock.toFixed(1)+'s':tunnel?'ENTER → '+tunnel.to:'TUNNEL · F';
    $('touch-tunnel').title=tunnel?(lock>1e-9?'Route '+tunnel.pair+' is locked for everyone':'Travel to '+tunnel.to):'Move close to a tunnel hatch';
    const popup=$('tunnel-hint'),showTunnel=Boolean(playing&&hasBomb&&tunnel);
    popup.hidden=!showTunnel;
    if(showTunnel){
      const cooling=lock>1e-9,prompt=cooling?'Route '+tunnel.pair+' is cooling down':'Press F to enter tunnel';
      const route=tunnel.id+' → '+tunnel.to+' · Shared 5s cooldown';
      $('tunnel-touch-tip').textContent='Or tap ENTER on the right';
      popup.classList.toggle('cooling',cooling);popup.dataset.pair=tunnel.pair;
      if($('tunnel-prompt').textContent!==prompt)$('tunnel-prompt').textContent=prompt;
      if($('tunnel-route').textContent!==route)$('tunnel-route').textContent=route;
      $('tunnel-countdown').hidden=!cooling;
      const countdown='Route ready in '+lock.toFixed(1)+'s';
      if($('tunnel-countdown').textContent!==countdown)$('tunnel-countdown').textContent=countdown;
    }
  }else{$('touch-pass').disabled=false;$('tunnel-hint').hidden=true;}
  if(gameId==='coin'){
    const cooldown=Math.max(0,(self?.dashReadyAt||0)-Math.max(0,g.time)),bound=Math.max(0,(self?.frozenUntil||0)-g.time),ready=Boolean(playing&&self?.alive&&bound<=0&&cooldown<=0&&self.dashLeft<=0);
    $('touch-dash').disabled=!ready;$('touch-dash').textContent=bound>0?'BOUND '+bound.toFixed(1)+'s':cooldown>0?'DASH '+cooldown.toFixed(1)+'s':'DASH ↗';
    $('dash-status').textContent=bound>0?'BOUND · '+bound.toFixed(1)+'s':cooldown>0?'SHIFT · '+cooldown.toFixed(1)+'s':'SHIFT · DASH READY';
    $('dash-status').classList.toggle('ready',ready);
  }


  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=gameId==='colorbox'?String(g.settersCompleted+1).padStart(2,'0')+'/'+String(g.players.length).padStart(2,'0'):String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=gameId==='colorbox'?String(g.players.length).padStart(2,'0')+' PLAYERS':gameId==='coin'?g.players.length+' COURIERS':String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  document.querySelector('.arena-coordinate').textContent=gameId==='colorbox'?'BLIND BOX · SHARED TABLE':gameId==='coin'?'SECTOR 04 / THE GOLDEN MINT':'SECTOR 01 / CLOUD GARDEN';document.querySelector('.arena-coordinate').hidden=gameId==='colorbox';
  $('phase-label').textContent=active?(gameId==='colorrush'&&playing?'ROUND '+g.round+'/'+g.maxRounds+' · '+g.stage.toUpperCase():(gameId==='colorbox'?(g.phase==='setup'?'CODE '+(g.settersCompleted+1)+'/'+g.players.length+' · SETUP':g.phase==='guess'?'CODE '+(g.settersCompleted+1)+'/'+g.players.length+' · GUESS '+g.round+'/8':'ROUND OVER'):{countdown:'GET READY',setup:'SET THE CODE',guess:'SHARED GUESSING',playing:'IN PLAY',ended:'ROUND OVER'}[g.phase])):'WAITING TO START';
  if(gameId==='laser'){
    $('dash-status').textContent='WAVE '+Math.max(1,g.wave)+' · '+(g.speed/g.startSpeed).toFixed(2)+'×';
    $('dash-status').classList.toggle('ready',Boolean(playing&&self?.alive&&self.jump<=0));
    canvas.setAttribute('aria-label','Laser Hop arena — wave '+Math.max(1,g.wave)+' — speed '+(g.speed/g.startSpeed).toFixed(2)+' times — '+alive+' alive — cleared '+(self?.cleared||0)+' beams — '+(self?.alive?(self.jump>0?'airborne':'ready to jump'):'eliminated, spectating')+' — position '+self?.x.toFixed(1)+', '+self?.y.toFixed(1)+' — shared starting column; move freely with WASD, arrows or joystick; Space or JUMP to jump; pink lasers sweep from right to left');
  }else if(gameId==='colorrush'){
    $('dash-status').textContent='R'+g.round+'/'+g.maxRounds+' · SAFE '+g.safeCount;
    $('dash-status').classList.toggle('ready',Boolean(playing&&g.stage==='cue'));
    const target=g.target===null?'Get ready':colorRushEngine.PALETTE[g.target].name;
    const cue=g.phase==='countdown'?Math.ceil(-g.time)+' countdown':g.stage==='cue'?Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage==='recover'?'rest '+Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage;
    canvas.setAttribute('aria-label','Color Rush arena — '+target+' — '+cue+' — round '+g.round+' of '+g.maxRounds+' — '+g.safeCount+' safe tiles — move with WASD or arrow keys');
  }else if(gameId==='coin'){
    const notice=activeNotice(g);
    canvas.setAttribute('aria-label','Coin Dash arena — '+g.cols+' by '+g.rows+' gardens — banked '+(self?.banked||0)+' coins — carrying '+(self?.carried||0)+' of '+g.carryCap+' — '+g.coins.length+' loose coins — '+(self?.carried>g.heavyThreshold?'heavy load, slower movement — ':'')+'bank progress '+(self?.bankProgress||0).toFixed(1)+' of '+g.bankDuration+' seconds — opening '+(self?.openProgress||0).toFixed(1)+' of '+g.dropOpenDuration+' seconds — '+g.airdrops.filter(d=>!d.openedBy).length+' airdrops — '+(self?.doubleBank?'next bank doubled — ':'')+(self?.wipeCharges?'wipe hits '+self.wipeCharges+' — ':'')+(self?.frozenUntil>g.time?'bound '+(self.frozenUntil-g.time).toFixed(1)+' seconds — ':'')+(self?.lightUntil>g.time?'light feet '+(self.lightUntil-g.time).toFixed(1)+' seconds — ':'')+(notice?notice.text+' — ':'')+'first to '+g.targetBank+' — move with WASD or arrow keys, Shift or DASH to dash straight — shared spawn and bank at southwest depot; hits interrupt banking');
  }else if(gameId==='colorbox')canvas.setAttribute('aria-label','Blind Box Codebreaker — shared guesses, feedback, and score');else canvas.setAttribute('aria-label',TITLES[gameId]+' arena — move with WASD or arrow keys, jump with Space');
  $('countdown').hidden=!(active&&g.phase==='countdown');$('countdown').textContent=Math.max(1,Math.ceil(-g.time));
  // 3-2-1 beeps, ascending toward GO.
  if(active&&g.phase==='countdown'){
    const n=Math.max(1,Math.ceil(-g.time));
    if(n!==lastCount){lastCount=n;beep(300+(3-n)*110,.14);}
  }else if(lastCount){lastCount=0;}
  // One chip tone for each second of every Color Rush cue, never during rest.
  const colorBeat=active&&gameId==='colorrush'?colorRushEngine.countdownBeat(g):null;
  if(colorBeat!==null){
    const key=g.round+':'+colorBeat;
    if(lastColorBeat!==key){lastColorBeat=key;beep(440+(3-colorBeat)*180,colorBeat===1?.18:.12);}
  }else lastColorBeat='';
  // Local slime death: womp + the fall already grays the sprite.
  if(self&&!self.alive&&wasSelfAlive){sfx(520,80,.45,.05,'sawtooth');}
  wasSelfAlive=self?self.alive:true;
  const spectatingNow=playing&&self&&!self.alive;
  $('spectating').firstElementChild.textContent=gameId==='laser'?'LASER HIT · SPECTATING':'YOU FELL · SPECTATING';
  $('spectating').hidden=!spectatingNow;
  if(spectatingNow){
    const aliveList=g.players.filter(p=>p.alive);
    if(spectateId&&!aliveList.some(p=>p.id===spectateId))spectateId=null;
    const target=aliveList.find(p=>p.id===spectateId)||aliveList[0];
    $('spectate-name').textContent=target?target.name.slice(0,12):'—';
  }
  document.querySelector('.touch-controls').classList.toggle('active',Boolean(playing));
  // Scoreboard: always visible, sorted by party score, crown on the leader.
  updatePlayers(g,me);
  if(active&&g.phase!==lastPhase){
    if(g.phase==='countdown'&&(mode==='practice'||(mode==='online'&&room.intros))){
      // The intro runs during the 3-2-1 countdown, then clears for play.
      showGameIntro();
    }
    if(g.phase==='playing'){focusArena();spectateId=null;if(gameId!=='colorrush')chime();startGameBgm();}
    if(g.phase==='ended'){
      stopGameBgm();
      const colorWinner=gameId==='colorbox'?g.players.find(p=>p.id===g.winner):null,winners=gameId==='colorbox'?(g.winners||(g.winner?[g.winner]:[])):(g.winners||[]);const win=winners.includes(me),draw=winners.length!==1;
      const isParty=!!(mode==='online'&&room.queue),final=isParty&&room.partyDone;
      const sorted=(mode==='online'?room.players:g.players).slice().sort((a,b)=>(b.score||0)-(a.score||0));
      const leader=sorted[0];
      if(final){
        // Podium finale: slimes on the steps + confetti, instead of the card.
        $('end-screen').hidden=true;$('podium-screen').hidden=false;
        lastTop3=sorted.slice(0,3);confetti.length=0;confettiActive=true;lastBurstAt=0;confettiBurst();
        $('podium-again').disabled=mode==='online'&&room.host!==room.id;
        $('podium-again').textContent=$('podium-again').disabled?'WAITING FOR HOST':'CHOOSE GAMES ↗';
        beep(1047,.25);lastPhase=g.phase;return;
      }
      $('podium-screen').hidden=true;confettiActive=false;
      $('end-screen').hidden=false;
      $('round-info').textContent=final?'FINAL STANDINGS':isParty?`ROUND ${Math.min(room.queueIndex+1,room.queue.length)} / ${room.queue.length}${room.queueIndex+1<room.queue.length?' · NEXT: '+TITLES[room.queue[room.queueIndex+1]]:''}`:'ROUND COMPLETE';
      $('result-title').textContent=final?'PARTY COMPLETE!':draw?'DRAW':win?(gameId==='potato'?'YOU OUTLIVED THE BOMB!':gameId==='colorrush'?'YOU CLAIMED THE LAST TILE!':'YOU ARE THE LAST WALKER!'):'SO CLOSE — GO AGAIN';
      $('result-detail').textContent=final?('Champion: '+leader.name+' · '+(leader.score||0)+' pts'):draw?(gameId==='potato'?'The bomb took everyone — one more round to decide.':gameId==='colorrush'?(winners.length?'Time is up — shared survival. Play again!':'Everyone missed the color — try another round.'):'No one owns the sky — one more round to decide.'):'Winner: '+(g.players.find(p=>p.id===winners[0])?.name||'')+' · Survived '+Math.max(0,Math.floor(g.time))+' seconds';
      if(gameId==='colorbox'&&!final){$('result-title').textContent=draw?'TIE GAME':win?'CODEBREAKER CHAMPION!':(colorWinner?.name||'THE SETTER')+' WINS!';$('result-detail').textContent=g.message;}
      if(gameId==='laser'&&!final){
        $('result-title').textContent=draw?(g.winners.length?'SHARED SURVIVAL':'THE LASER GOT EVERYONE!'):win?'YOU OUTJUMPED THEM ALL!':'ONE JUMP TOO LATE!';
        $('result-detail').textContent=(g.endReason==='time'?'90 seconds complete. ':draw?'Try a different jump timing. ':'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'')+'. ')+'You cleared '+(self?.cleared||0)+' '+(self?.cleared===1?'wave':'waves')+' · Final speed '+(g.speed/g.startSpeed).toFixed(2)+'×';
      }
      if(gameId==='rally'&&!final){
        const best=game.players.find(p=>p.id===game.winners[0]);
        const place=game.players.filter(p=>p.place&&self?.place&&p.place<self.place).length+1;
        $('result-title').textContent=win?'YOU TOOK THE CHECKERED FLAG!':'RACE COMPLETE!';
        $('result-detail').textContent='P'+place+' of '+game.players.length+' · '+game.players.find(p=>p.id===me)?.lap+' of '+game.laps+' laps · Winner: '+(best?.name||'—')+(game.endReason==='time'?' · Time limit reached.':'');
      }
      if(gameId==='coin'&&!final){
        const best=g.players.find(p=>p.id===g.winners[0]);
        $('result-title').textContent=draw?'SHARED FIRST PLACE':win?'YOU BANKED THE MOST!':'THE MINT IS CLOSED!';
        $('result-detail').textContent=(g.endReason==='departure'?'Last courier remaining. ':g.endReason==='target'?g.targetBank+'-coin goal reached! ':'5 minutes are up. ')+(draw?'Tied at '+(best?.banked||0)+' coins':(best?.name||'Winner')+' banked '+(best?.banked||0)+' coins')+' · You banked '+(self?.banked||0)+' in '+Math.floor(g.time)+' seconds.';
      }
      // Party scoreboard between rounds; medals for the top three.
      $('standings').replaceChildren(...sorted.map((p,i)=>{const medal=i<3&&(p.score||0)>0?['gold','silver','bronze'][i]:'';const row=document.createElement('div');row.className='st-row'+(p.id===me?' you':'')+(medal?' '+medal:'');row.style.setProperty('--c',COLORS[p.color!=null?p.color:0]);const av=document.createElement('span');av.className='avatar'+(p.skin==='rainbow'?' rainbow':'');if(medal){const m=document.createElement('span');m.className='st-medal';m.textContent=['1ST','2ND','3RD'][i];row.append(m);}const nm=document.createElement('span');nm.className='st-name';nm.textContent=(i===0&&(p.score||0)>0?'♛ ':'')+p.name;const sc=document.createElement('b');sc.textContent=String(p.score||0);row.append(av,nm,sc);return row;}));
      if(isParty&&!final){
        const readyCount=(room.ready||[]).length,alreadyReady=(room.ready||[]).includes(room.id);
        $('again').textContent=alreadyReady?'WAITING FOR OTHERS…':'READY NEXT ↗';
        $('again').disabled=alreadyReady;
        $('ready-status').textContent=alreadyReady?`${readyCount} / ${room.players.length} ready · next game starts when everyone is ready.`:'Everyone presses READY to start the next game.';
      }else if(final){
        $('again').disabled=mode==='online'&&room.host!==room.id;
        $('again').textContent=$('again').disabled?'WAITING FOR HOST':'CHOOSE GAMES ↗';
        $('ready-status').textContent=$('again').disabled?'The host picks the next games for this party.':'Pick the next games — same room, same scoreboard.';
      }else{
        $('again').disabled=mode==='online'&&room.host!==room.id;
        $('again').textContent=$('again').disabled?'Waiting for host':mode==='online'?'START NEXT ROUND ↗':'PLAY AGAIN ↗';
        $('ready-status').textContent='';
      }
      $('back').textContent=mode==='online'?'LEAVE ROOM':'BACK TO LOBBY';beep(win||final?1047:220,.25);
    }lastPhase=g.phase;
  }
  if(alive<lastAlive)beep(150,.12);lastAlive=alive;
}
let uiClock=0;
function frame(now){
  const dt=Math.min((now-last)/1000,.1);last=now;
  if(mode==='practice'&&performance.now()>=practiceHoldUntil){acc+=dt;while(acc>=1/60){const i=input(),localInput=gameId==='colorbox'?{...colorAction}:i;colorAction=null;ENGINES[gameId].step(game,1/60,{me:localInput});if(game.phase==='playing'){jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;}acc-=1/60;}}
  if(mode==='online'&&room){
    const controls=input(),signature=controls.x+','+controls.y,urgent=signature!==lastInputSignature||controls.jump||controls.action||controls.dash||controls.interact;
    if(!game&&room.lobby){
      const wasInAir=waitingPrediction.local?.jump>0;
      if(waitingPrediction.advance(dt,controls))jumpQueued=false;
      if(!wasInAir&&waitingPrediction.local?.jump>0)sfx(300,760,.16,.055);
    }else if(game){
      const wasInAir=roundPrediction.local?.jump>0;
      if(roundPrediction.advance(dt,controls)){jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;}
      if(!wasInAir&&roundPrediction.local?.jump>0){sfx(300,760,.16,.055);wasJumping=true;}
    }
    sendOnlineInput(now,urgent);lastInputSignature=signature;
  }
  const display=mode==='online'&&game?roundPrediction.view(now)||game:game||waitingPrediction.view()||room?.lobby;
  if(display&&currentScreen==='arena'){
    renderers.coin.partyUI=true;
    if(mode==='online'&&!game)waitingRenderer.draw(display,room.id,now/1000,room.host);
    else{
      // Slime Rally sizes the backing store to its widescreen view; every other
      // renderer draws in the fixed 960x640 space, so restore it when switching.
      if(gameId!=='rally'&&gameId!=='colorbox'&&(canvas.width!==960||canvas.height!==640)){canvas.width=960;canvas.height=640;}
      if(gameId==='colorbox')renderers.colorbox.render(display,colorUI.getDraft());else renderers[gameId].draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview',mode==='online',spectateId);
    }
  }
  // Confetti: bursts every ~1.6s, particles explode outward then drift down.
  if(confettiActive){
    if(now-lastBurstAt>1600){lastBurstAt=now;confettiBurst();}
    for(let i=confetti.length-1;i>=0;i--){const p=confetti[i];p.vy+=p.g;p.x+=p.vx;p.y+=p.vy;p.rot+=.14;p.life-=p.fade;if(p.life<=0||p.y>404)confetti.splice(i,1);}
    drawPodium(now/1000);
  }
  uiClock+=dt;if(uiClock>.08&&display&&currentScreen==='arena'){updateUI(display);uiClock=0;}requestAnimationFrame(frame);
}requestAnimationFrame(frame);
