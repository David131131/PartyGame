import * as skyEngine from './engine.js';
import * as potatoEngine from './potato.js';
import * as colorRushEngine from './colorRush.js';
import * as coinEngine from './coin.js';
import * as laserEngine from './laser.js';
import * as rallyEngine from './rally.js';
import * as scrambleEngine from './scramble.js';
import * as sumoEngine from './sumo.js';
import {COLORS,HATS} from './engine.js';
import {ranking,compareScore,compareNumber,formatPoints,placeLabel} from './scoring.js';
import {Renderer as SkyRenderer,sprite,hatImage} from './renderer.js';
import {Renderer as PotatoRenderer} from './potatoRenderer.js';
import {Renderer as ColorRushRenderer} from './colorRushRenderer.js';
import {Renderer as CoinRenderer} from './coinRenderer.js';
import {Renderer as LaserRenderer} from './laserRenderer.js';
import {Renderer as RallyRenderer} from './rallyRenderer.js';
import {Renderer as ScrambleRenderer} from './scrambleRenderer.js';
import {Renderer as SumoRenderer} from './sumoRenderer.js';
import {ScrambleSound} from './scrambleAudio.js';
import {ScrambleMusic} from './scrambleMusic.js';
import {spectatorView} from './rallySpectator.js';
import {RallyDrivingSound} from './rallyAudio.js';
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
import {createGameIntro,preloadGameIntros,releaseIntroPreloads} from './gameIntro.js';
const $=id=>document.getElementById(id),canvas=$('game');
const ENGINES={skywalker:skyEngine,potato:potatoEngine,colorrush:colorRushEngine,coin:coinEngine,laser:laserEngine,rally:rallyEngine,scramble:scrambleEngine,sumo:sumoEngine},TITLES={skywalker:'SKYWALKER',potato:'HOT POTATO',colorrush:'COLOR RUSH',coin:'COIN DASH',laser:'LASER HOP',rally:'SLIME RALLY',scramble:'SLIME SCRAMBLE',sumo:'SLIME SUMO'};
const renderers={skywalker:new SkyRenderer(canvas),potato:new PotatoRenderer(canvas),colorrush:new ColorRushRenderer(canvas),coin:new CoinRenderer(canvas),laser:new LaserRenderer(canvas),rally:new RallyRenderer(canvas),scramble:new ScrambleRenderer(canvas),sumo:new SumoRenderer(canvas)};
const waitingRenderer=new WaitingRenderer(canvas),playerCard=document.querySelector('.players-card');
preparePartyUI();
const waitingPrediction=new WaitingPrediction(),roundPrediction=new RoundPrediction();
const gameIntro=createGameIntro($('game-intro'));
let onlineHoldUntil=0,practiceIntro=false;
let lastInputSend=0,lastInputSignature='';
const coinFeedback=new CoinFeedback();
const coinPickup=new CoinPickupSound();
const rallySound=new RallyDrivingSound(()=>audio??=new AudioContext());
const scrambleSound=new ScrambleSound({createContext:()=>audio??=new AudioContext()});
let gameId='skywalker';
let sumoSoundRound=null,sumoLastLaunch=0,sumoLastHit=0,sumoLastTone=-10,sumoLastWind=-1;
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
const gameBgm={skywalker:new Audio('/game-bgm.m4a'),potato:new Audio('/hotpotato-bgm.m4a'),colorrush:new Audio('/colorrush-bgm.m4a'),coin:new Audio('/coindash-bgm.m4a'),laser:new Audio('/laserhop-bgm.m4a'),rally:new Audio('/rally-bgm.m4a'),sumo:new Audio('/sumo-bgm.m4a'),scramble:$('scramble-bgm')};
const scrambleMusic=new ScrambleMusic(gameBgm.scramble);
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>scrambleMusic.retry());
for(const a of Object.values(gameBgm)){a.loop=true;a.volume=.12;}
function startGameBgm(){if(gameId==='scramble')return;const a=gameBgm[gameId];if(!a)return;try{a.currentTime=0;a.play().catch(()=>{});}catch{}}
function stopGameBgm(){scrambleMusic.stop(true);for(const a of Object.values(gameBgm)){a.pause();a.currentTime=0;}}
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
function standingsRows(entries,round=false){
  return entries.map(({player:p,place,tied})=>{
    const row=document.createElement('div'),medal=['gold','silver','bronze'][place-1];
    row.className='st-row'+(p.id===(mode==='online'?room.id:'me')?' you':'')+(medal?' '+medal:'');
    row.style.setProperty('--c',COLORS[p.color??0]);
    const badge=document.createElement('span');badge.className='st-medal';badge.textContent=placeLabel(place,tied);
    const avatar=document.createElement('span');avatar.className='avatar'+(p.skin==='rainbow'?' rainbow':'');
    const name=document.createElement('span');name.className='st-name';name.textContent=(place===1?'♛ ':'')+p.name;
    const score=document.createElement('b');score.textContent=round?'+'+formatPoints(p.roundPoints)+' · '+formatPoints(p.score)+' total':formatPoints(p.score)+' pts';
    row.append(badge,avatar,name,score);return row;
  });
}
function drawPodium(clock){
  const c=$('podium-canvas').getContext('2d');c.imageSmoothingEnabled=false;
  c.clearRect(0,0,640,400);
  const shared=lastTop3.some(p=>p.partyTied);
  if(!shared&&podiumImg.complete&&podiumImg.naturalWidth)c.drawImage(podiumImg,0,0,640,400);
  const spots=lastTop3.map((p,i)=>({...PODIUM_SPOTS[i],y:shared?PODIUM_SPOTS[Math.min(2,p.partyPlace-1)].y:PODIUM_SPOTS[i].y}));
  if(shared){
    c.fillStyle='#52365e';c.fillRect(74,362,492,22);c.fillStyle='#aa86b8';c.fillRect(80,362,480,10);
    lastTop3.forEach((p,i)=>{
      const spot=spots[i],top=spot.y+28,x=spot.x-74,height=362-top;
      c.fillStyle='#52365e';c.fillRect(x-5,top-5,158,height+5);
      c.fillStyle=['#f0c957','#b6adc6','#dca66a'][Math.min(2,p.partyPlace-1)];c.fillRect(x,top,148,height);
      c.fillStyle='#fff2b5';c.fillRect(x+5,top+5,138,9);
      c.font=partyFont(62);c.textAlign='center';c.fillStyle='#6a4276';c.fillText(String(p.partyPlace),spot.x,top+Math.min(95,height-12));
    });
  }
  lastTop3.forEach((p,i)=>{
    const spot=spots[i],sc=2.6;
    sprite(c,spot.x,spot.y-4*sc,COLORS[p.color!=null?p.color:0],sc,1,0,false,hatImage(p.hat),p.skin,clock);
    const label=placeLabel(p.partyPlace,p.partyTied)+' · '+p.name.slice(0,9)+' · '+formatPoints(p.score);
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
let practiceHoldUntil=0,brakeHeld=false,driftHeld=false,mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,passQueued=false,dashQueued=false,interactQueued=false,lastPhase='',lastAlive=4,sound=true,audio,spectateId=null,wasJumping=false,lastStepAt=0,stepParity=0,lastCount=0,lastColorBeat='',wasSelfAlive=true,lastHolder=0,lastLaserWave=0;
// Slime customization: color index (0-7) and accessory id (0 = none, 1-16).
let myColor=0,myHat=0;
try{myColor=Number(sessionStorage.getItem('partygame-color'))||0;myHat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
myColor=Math.max(0,Math.min(7,myColor));if(myHat!==0&&!HATS.includes(myHat))myHat=0;
const previewPlayers=()=>{
  const count=4;
  return [ENGINES[gameId].createPlayer('me',$('nickname').value||'Player 1',false,myColor,myHat),...['Mochi','Nova','Pixel','Pip','Luna','Boba','Kiwi'].slice(0,count-1).map((n,i)=>ENGINES[gameId].createPlayer('bot'+i,n,true,(myColor+1+i)%8,0))];
};
function resetPreview(){roundPrediction.reset();waitingPrediction.reset();setWaitingLayout(false);stopGameBgm();$('podium-screen').hidden=true;confettiActive=false;confetti.length=0;gameIntro.hide();releaseIntroPreloads();onlineHoldUntil=0;practiceIntro=false;game=ENGINES[gameId].createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';spectateId=null;lastHolder=0;showScreen('party');$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='Ready to jump in?';$('session-subtitle').textContent='Warm up against 3 practice bots first.';$('mode-label').textContent='CLOUD GARDEN';$('phase-label').textContent='WAITING TO START';$('message').textContent='';}
resetPreview();
try{$('nickname').value=sessionStorage.getItem('partygame-name')||'';}catch{}
const portrait=$('slime-preview').getContext('2d');portrait.imageSmoothingEnabled=false;
function drawSlimePreview(){
  portrait.clearRect(0,0,portrait.canvas.width,portrait.canvas.height);
  portrait.fillStyle='#89bdc64a';portrait.fillRect(124,244,112,12);
  // Reserve headroom for the tallest accessory in the shared sprite bounds.
  sprite(portrait,180,220,COLORS[myColor],6,1,0,false,hatImage(myHat));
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
  if(screen!=='arena'){coinPickup.stop();gameIntro.hide();}
  if(screen!=='arena'){scrambleSound.stop();scrambleMusic.stop(true);}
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
$('sound').onclick=()=>{sound=!sound;if(!sound){coinPickup.stop();rallySound.stop();}scrambleSound.enabled=sound;scrambleSound.stop();scrambleSound.history=null;if(sound&&gameId==='scramble')scrambleSound.unlock();$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');beep();};
/* UI interaction feedback: every clickable control gets a soft cartoon blip. */
document.addEventListener('click',e=>{
  if(!sound)return;
  const el=e.target.closest('button, a, .game-slot, .color-swatch, .hat-cell, .text-button, .room-option, .identity-strip');
  if(!el)return;
  if(el.disabled||el.getAttribute('aria-disabled')==='true')return;
  if(gameId==='scramble')scrambleSound.unlock();
  sfx(720,620,.05,.02,'square');
});
function focusArena(){clearInput();if(!document.body.classList.contains("portrait-blocked"))canvas.focus({preventScroll:true});}
function practice(){gameIntro.hide();preloadGameIntros([gameId]);showScreen('arena');mode='practice';practiceIntro=true;if(gameId==='coin')preparePartyUI();practiceHoldUntil=performance.now()+5000;game=ENGINES[gameId].createGame(previewPlayers());lastPhase='';spectateId=null;lastHolder=0;$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent=gameId==='laser'?'Laser Hop warm-up':gameId==='coin'?'Coin Dash warm-up':gameId==='colorrush'?'Color Rush warm-up':gameId==='potato'?'Hot potato warm-up':'Practice ready';$('session-subtitle').textContent=gameId==='rally'?'You + 3 bots · A/D steer · Shift drift · Space nitro · Two laps':gameId==='laser'?'You + 3 bots · Stand your lane · Space / tap: jump · Faster, closer lasers':gameId==='coin'?'You + 3 bots · First to 80 · 5-minute limit · Airdrops every 30s · Shift: dash':gameId==='colorrush'?game.players.length+' players · starts at 8 colors, +2 each round, 18 max · 15 rounds':gameId==='potato'?'You + 3 bots · Space jumps · E passes · Shift: 2 dashes · F: bomb-only tunnels':'You + 3 bots · 120-second survival';$('message').textContent='';$('mode-label').textContent=TITLES[gameId]+' · SOLO';focusArena();beep(660);}
$('solo-skywalker').onclick=()=>{gameId='skywalker';$('solo-menu').hidden=true;practice();};
$('solo-potato').onclick=()=>{gameId='potato';$('solo-menu').hidden=true;practice();};
$('solo-colorrush').onclick=()=>{gameId='colorrush';$('solo-menu').hidden=true;practice();};
$('solo-coin').onclick=()=>{gameId='coin';$('solo-menu').hidden=true;practice();};
$('solo-laser').onclick=()=>{gameId='laser';$('solo-menu').hidden=true;practice();};
$('solo-rally').onclick=()=>{if(!enteringRoom)location.assign('/rally');};
$('solo-sumo').onclick=()=>{if(!enteringRoom)location.assign('/sumo');};
$('solo-scramble').onclick=()=>{if(!enteringRoom)location.assign('/scramble');};
$('solo-toggle').onclick=()=>{$('solo-menu').hidden=!$('solo-menu').hidden;};
$('quit-practice').onclick=()=>{resetPreview();$('solo-toggle').focus();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('Could not reach the server.');}if(!res.ok)throw new Error(result.error||'Request failed');return result;}
function showMessage(text){$('message').textContent=text;$('entry-message').textContent=text;$('host-message').textContent=text;}
async function enterRoom(action,{intros=false}={}){
  if(enteringRoom)return;
  if(action==='create'&&!PICKABLE.some(id=>$('select-'+id)?.checked))return showMessage('Pick at least one game for your party.');
  if(action==='join'&&!/^\d{6}$/.test($('room-code').value.trim()))return showMessage('Enter the 6-digit room code.');
  enteringRoom=true;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('solo-coin').disabled=$('solo-laser').disabled=$('host-create').disabled=$('host-back').disabled=true;for(const id of PICKABLE)$('select-'+id).disabled=true;
  try{
    const games=PICKABLE.filter(id=>$('select-'+id)?.checked);
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim(),color:myColor,hat:myHat,game:gameId,games,intros});room=result;onlineHoldUntil=performance.now()+(room.holdLeft||0);if(room.intros)preloadGameIntros(room.games);gameId=room.gameId;showScreen('arena');mode='online';game=null;waitingPrediction.receive(room.lobby,room.id);lastPhase='';setWaitingLayout(true);
    $('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='Party gathering';$('session-subtitle').textContent='Open the game on the same server and enter the room code.';$('mode-label').textContent='ONLINE ROOM · '+TITLES[gameId];showMessage('');
    const connectedRoom=room;
    connection=new RealtimeConnection(room.token,{
      onSnapshot:data=>{
        if(room!==connectedRoom)return;
        if(room.roundId!==data.roundId){clearInput();roundPrediction.reset();waitingPrediction.reset();lastInputSend=0;spectateId=null;lastPhase='';}
        Object.assign(room,data);onlineHoldUntil=performance.now()+(data.holdLeft||0);game=data.game;if(data.gameId)gameId=data.gameId;showMessage('');
        if(!game&&data.lobby){waitingPrediction.receive(data.lobby,room.id);roundPrediction.reset();updateWaitingUI(waitingPrediction.view());}
        else if(game){waitingPrediction.reset();roundPrediction.receive(game,room.id,gameId,room.roundId,performance.now());}
        if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('podium-screen').hidden=true;confettiActive=false;$('session-title').textContent=TITLES[gameId]+' Showdown';}
      },
      onQueued:data=>{if(room===connectedRoom&&!game&&room.roundId===data.roundId)waitingPrediction.queued(data.queuedSeq);},
      onStatus:status=>{if(room===connectedRoom)showMessage(status==='reconnecting'?'Connection interrupted — reconnecting…':'');},
      onExpired:()=>{if(room===connectedRoom){connection?.close();connection=null;room=null;resetPreview();showMessage('This room is no longer available. Create or join another room.');}},
      onReconnect:()=>{if(room===connectedRoom){waitingPrediction.resend();roundPrediction.resend();lastInputSend=0;}}
    });focusArena();
  }catch(e){showMessage(e.message);}finally{enteringRoom=false;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('solo-coin').disabled=$('solo-laser').disabled=$('host-back').disabled=false;for(const id of PICKABLE)$('select-'+id).disabled=false;updateLineup();}
}
const PICKABLE=['skywalker','potato','colorrush','coin','laser','rally','sumo','scramble'];
function updateLineup(){
  const sel=Object.fromEntries(PICKABLE.map(id=>[id,!!$('select-'+id)?.checked]));
  const names={skywalker:'SkyWalker',potato:'Hot Potato',colorrush:'Color Rush',coin:'Coin Dash',laser:'Laser Hop',rally:'Slime Rally',sumo:'Slime Sumo',scramble:'Slime Scramble'};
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
mountGameCovers([['skywalker','skywalker-cover'],['potato','potato-cover'],['colorrush','colorrush-cover'],['coin','coin-cover'],['laser','laser-cover'],['rally','rally-cover'],['sumo','sumo-cover'],['scramble','scramble-cover']]);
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
  try{await request('start',{games});showScreen('arena');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}
}
$('back').onclick=()=>{if(mode==='online')leaveRoom();else resetPreview();};
$('nickname').oninput=updateProfile;
function clearInput(){
  rallySound.stop();
  scrambleSound.stop();
  keys.clear();dpadKeys.clear();jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;brakeHeld=false;driftHeld=false;joystick.reset();
  if(mode==='online'&&room){
    roundPrediction.release();waitingPrediction.release();connection?.release(room.roundId);
    if(connection&&connection.socket?.readyState!==1)request('input',{type:'release',roundId:room.roundId}).catch(()=>{});
  }
}
window.addEventListener('party-orientation-change',clearInput);
window.addEventListener('party-orientation-change',()=>scrambleMusic.sync(false));
window.addEventListener('resize',clearInput);
/* Spectator view: cycle through alive players. */
function spectateCycle(dir){
  if(gameId==='scramble'&&game){
    const view=scrambleEngine.spectatorView(game,mode==='online'?room.id:'me',spectateId,dir);
    if(view.active){spectateId=view.target.id;canvas.focus({preventScroll:true});}return;
  }
  if(gameId==='rally'&&game){
    const view=spectatorView(game,mode==='online'?room.id:'me',spectateId,dir);
    if(view.active){spectateId=view.target.id;canvas.focus({preventScroll:true});beep(520,.05);}return;
  }
  const list=(game?.players||[]).filter(p=>p.alive);
  if(list.length<2)return;
  const i=list.findIndex(p=>p.id===spectateId);
  const next=i===-1?(dir>0?0:list.length-1):(i+dir+list.length)%list.length;
  spectateId=list[next].id;beep(520,.05);
}
$('spectate-prev').onclick=()=>spectateCycle(-1);
$('spectate-next').onclick=()=>spectateCycle(1);
const playKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
window.addEventListener('keydown',e=>{if(document.body.classList.contains('portrait-blocked')||currentScreen!=='arena'||gameIntro.active||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;
  const me=mode==='online'?room?.id:'me',self=game?.players.find(p=>p.id===me);
  if(gameId==='scramble'){
    if(sound)scrambleSound.unlock();
    if(self?.finishTime!==null&&self?.finishTime!==undefined&&game.phase==='playing'){
      if(['ArrowLeft','ArrowRight','KeyQ','KeyE','KeyA','KeyD'].includes(e.code)){e.preventDefault();if(!e.repeat)spectateCycle(['ArrowLeft','KeyQ','KeyA'].includes(e.code)?-1:1);}return;
    }
    if(e.code==='KeyF'||e.code==='KeyR'){e.preventDefault();if(!e.repeat){if(e.code==='KeyF')interactQueued=true;else passQueued=true;}return;}
    if(e.code==='KeyE')return;
  }
  if(gameId==='sumo'&&self&&!self.alive&&game.phase==='playing'&&['ArrowLeft','ArrowRight','KeyQ','KeyE'].includes(e.code)){e.preventDefault();if(!e.repeat)spectateCycle(['ArrowLeft','KeyQ'].includes(e.code)?-1:1);return;}
  if(gameId==='rally'&&self?.finishTime!==null&&self?.finishTime!==undefined&&game.phase==='playing'){
    if(['ArrowLeft','ArrowRight','KeyQ','KeyE','KeyA','KeyD'].includes(e.code)){e.preventDefault();if(!e.repeat)spectateCycle(['ArrowLeft','KeyQ','KeyA'].includes(e.code)?-1:1);}return;
  }
  if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&game&&self&&!self.alive&&game.phase==='playing'){e.preventDefault();spectateCycle(e.code==='ArrowLeft'?-1:1);return;}
  if(playKeys.includes(e.code)||e.code==='KeyE'||((gameId==='potato'||gameId==='coin'||gameId==='rally'||gameId==='sumo')&&(e.code==='ShiftLeft'||e.code==='ShiftRight'))||(gameId==='potato'&&e.code==='KeyF')||(gameId==='rally'&&e.code==='KeyR')){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;if(e.code==='KeyE'&&!e.repeat)passQueued=true;if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&!e.repeat)dashQueued=true;if((e.code==='KeyF'||gameId==='rally'&&e.code==='KeyR')&&!e.repeat)interactQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
window.addEventListener('focus',()=>{scrambleSound.history=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)scrambleMusic.sync(false);});
window.addEventListener('pagehide',()=>scrambleMusic.stop(true));
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
const holdEnd=(el,flag)=>{const off=e=>{if(gameId==='sumo'&&el.id==='touch-dash'&&driftHeld&&e.type!=='pointerup')passQueued=true;flag(false);};for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])el.addEventListener(type,off);};
$('touch-pass').addEventListener('pointerdown',e=>{e.preventDefault();if(e.currentTarget.disabled)return;if(gameId==='rally')e.currentTarget.setPointerCapture(e.pointerId);passQueued=true;brakeHeld=true;});
$('touch-dash').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled){if(gameId==='rally'||gameId==='sumo')e.currentTarget.setPointerCapture(e.pointerId);dashQueued=true;driftHeld=true;}});
holdEnd($('touch-pass'),v=>{brakeHeld=v;});
holdEnd($('touch-dash'),v=>{driftHeld=v;});
$('touch-tunnel').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled)interactQueued=true;});
function input(){
  const stick=joystick.read();
  // Choose one movement source; never add touch and keyboard velocities.
  const canDash=gameId==='potato'||gameId==='coin'||gameId==='rally',rally=gameId==='rally',sumo=gameId==='sumo';
  const dashFrame=(rally||sumo)?(keys.has('ShiftLeft')||keys.has('ShiftRight')||driftHeld||dashQueued):(canDash&&dashQueued);
  const actionFrame=rally?(brakeHeld||passQueued):passQueued;
  const interact=(gameId==='potato'||gameId==='scramble'||rally)&&interactQueued;
  const buttons={jump:!sumo&&jumpQueued,action:actionFrame,dash:dashFrame,interact};
  const screen=stick.x||stick.y?stick:touchScheme==='dpad'&&dpadKeys.size?{x:Number(dpadKeys.has('right'))-Number(dpadKeys.has('left')),y:Number(dpadKeys.has('down'))-Number(dpadKeys.has('up'))}:
    {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))};
  return {...(gameId==='scramble'&&game?scrambleEngine.cameraInput(screen):screen),...buttons};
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
window.addEventListener('pagehide',()=>{gameIntro.hide();releaseIntroPreloads();if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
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
  gameIntro.hide();$('countdown').hidden=$('spectating').hidden=$('end-screen').hidden=$('podium-screen').hidden=true;
  $('session-title').textContent='Your friends. Your gate.';
  $('session-subtitle').textContent='Share your boarding pass. Everyone joins this same little terminal.';
  $('start').disabled=!isHost||g.players.length<2;
  $('start').textContent=!isHost?'WAITING FOR HOST':g.players.length<2?'WAITING FOR FRIENDS':'START PARTY ↗';
  $('waiting-reward').textContent=g.rainbowWinner?(g.rainbowWinner===room.id?'✦ RAINBOW UNLOCKED · YOURS IN THIS ROOM':'✦ Rainbow claimed by '+g.rainbowWinnerName):'✦ Finish 01 → 05 first to win the only rainbow skin.';
  $('waiting-status').textContent=!isHost?'Explore the terminal. Your host will start the party.':g.players.length<2?'Invite at least one friend to open the gate.':'Everyone is here? Open the gate whenever you’re ready.';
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
      const name=document.createElement('span');name.className='player-name';name.textContent=(compareNumber(value(p),value(list[0]))===0&&value(p)>0?'♛ ':'')+p.name;
      const tag=document.createElement('small');tag.textContent=waiting?(p.id===room.host?'HOST':p.id===me?'YOU':'HERE'):p.alive===false?'OUT':p.id===me?'YOU':p.bot?'BOT':'LIVE';
      const dot=document.createElement('span');dot.className='player-dot';
      const score=document.createElement('b');score.className='player-score';score.textContent=formatPoints(value(p));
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
  if(active&&$('mode-label').textContent!==modeText)$('mode-label').textContent=modeText;
  document.body.dataset.round=active?'active':'lobby';
  document.body.dataset.phase=g.phase;
  document.body.dataset.game=gameId;
  document.body.dataset.ui='party';
  document.querySelector('.arena-panel').setAttribute('aria-label',TITLES[gameId]+' arena');
  const rallyFinished=(gameId==='rally'||gameId==='scramble')&&self?.finishTime!==null&&self?.finishTime!==undefined;
  document.body.dataset.self=self?.alive&&!rallyFinished?'alive':'dead';
  if(!playing||!self?.alive||rallyFinished)joystick.reset();
  // Minimal HUD: hide the lobby panel while a game is running.
  document.body.classList.toggle('in-round',Boolean(game));
  // Movement sounds for the local slime: quiet footsteps, a rising jump blip.
  if(gameId!=='scramble'&&playing&&self&&self.alive){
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
  $('touch-jump').hidden=gameId==='colorrush'||gameId==='coin'||gameId==='sumo';
  $('touch-jump').disabled=gameId==='laser'&&(!playing||!self?.alive||self.jump>0);
  $('touch-jump').textContent=gameId==='laser'&&self?.jump>0?'AIRBORNE':self?.cooldown>0?self.cooldown.toFixed(1)+'s':gameId==='rally'?'NITRO ↗':'JUMP ↗';
  $('touch-pass').hidden=gameId!=='potato'&&gameId!=='rally';
  $('touch-tunnel').hidden=gameId!=='potato'&&gameId!=='rally';
  $('touch-dash').hidden=gameId!=='potato'&&gameId!=='coin'&&gameId!=='rally'&&gameId!=='sumo';
  if(gameId!=='sumo')$('touch-dash').removeAttribute('aria-label');
  $('dash-status').hidden=gameId!=='potato'&&gameId!=='colorrush'&&gameId!=='coin'&&gameId!=='laser'&&gameId!=='rally'&&gameId!=='sumo';
  if(gameId==='rally'){
    const nitro=Math.round(self?.nitro||0),driving=Boolean(playing&&self?.alive&&!rallyFinished),ready=Boolean(driving&&nitro>=35&&self.boostLeft<=0&&!self.offroad);
    $('touch-pass').disabled=!driving;$('touch-pass').textContent='BRAKE ✦';
    $('touch-dash').disabled=!driving;$('touch-dash').textContent='DRIFT ↗';
    const recoverLeft=Math.max(0,2-g.time+(self?.recoverAt??-10));
    $('touch-tunnel').disabled=!driving||recoverLeft>0;$('touch-tunnel').textContent=recoverLeft>0?'RESET '+recoverLeft.toFixed(1):'RESET · R';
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
  }else{if(gameId!=='rally')$('touch-pass').disabled=false;$('tunnel-hint').hidden=true;}
  if(gameId==='coin'){
    const cooldown=Math.max(0,(self?.dashReadyAt||0)-Math.max(0,g.time)),bound=Math.max(0,(self?.frozenUntil||0)-g.time),ready=Boolean(playing&&self?.alive&&bound<=0&&cooldown<=0&&self.dashLeft<=0);
    $('touch-dash').disabled=!ready;$('touch-dash').textContent=bound>0?'BOUND '+bound.toFixed(1)+'s':cooldown>0?'DASH '+cooldown.toFixed(1)+'s':'DASH ↗';
    $('dash-status').textContent=bound>0?'BOUND · '+bound.toFixed(1)+'s':cooldown>0?'SHIFT · '+cooldown.toFixed(1)+'s':'SHIFT · DASH READY';
    $('dash-status').classList.toggle('ready',ready);
  }
  if(gameId==='sumo'){
    const ready=Boolean(playing&&self?.alive&&self.dashLeft<=0&&g.time>=self.readyAt),power=Math.round((self?.charge||0)/g.chargeMax*100);
    $('touch-dash').disabled=!ready;$('touch-dash').textContent=self?.charging?'HOLD '+power+'%':ready?'HOLD · CHARGE':'RECOVERING';
    $('touch-dash').setAttribute('aria-label','Hold to charge, release to ram');
    $('dash-status').textContent=self?.charging?'CHARGE '+power+'% · RELEASE TO RAM':'SHIFT · HOLD & RELEASE';
    $('dash-status').classList.toggle('ready',ready);
    const key=mode==='online'?room.roundId:g;
    if(sumoSoundRound!==key){sumoSoundRound=key;sumoLastLaunch=sumoLastHit=0;sumoLastTone=-10;sumoLastWind=-1;}
    if(playing&&self){
      if(self.launchSerial>sumoLastLaunch){sumoLastLaunch=self.launchSerial;sfx(180,780,.18,.05,'sawtooth');}
      if(self.hitSerial>sumoLastHit){sumoLastHit=self.hitSerial;sfx(220,65,.17,.055,'square');}
      if(self.charging&&g.time-sumoLastTone>.16){sumoLastTone=g.time;sfx(220+power*5,240+power*6,.1,.012);}
      const wind=Math.floor((g.time-g.windStart)/g.windPeriod);
      if(g.wind.phase==='warning'&&wind!==sumoLastWind){sumoLastWind=wind;sfx(600,850,.3,.025,'sine');}
    }
  }
  if(gameId==='scramble'){
    const running=playing&&self?.status==='running'&&!rallyFinished,bell=scrambleEngine.assistInteraction(g,self);
    $('touch-jump').disabled=!running;$('touch-jump').textContent=self?.status==='falling'?'RETRYING…':self?.grounded?'JUMP · SPACE':'AIRBORNE';
    $('touch-pass').hidden=false;$('touch-pass').disabled=!running;$('touch-pass').textContent='RETRY · R';
    $('touch-tunnel').hidden=false;$('touch-tunnel').disabled=!running||!bell?.ready;
    $('touch-tunnel').textContent=bell&&!bell.ready?'HELP '+Math.ceil(bell.remaining)+'s':'HELP · F';
    $('dash-status').hidden=false;$('dash-status').textContent=self?.finishTime!==null?'FINISHED!':'FLAG '+(self?.checkpoint||0)+' · '+(self?.deaths||0)+' RETRIES';
    $('dash-status').classList.toggle('ready',Boolean(bell?.ready));
  }

  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=gameId==='coin'?g.players.length+' COURIERS':String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  document.querySelector('.arena-coordinate').textContent=gameId==='coin'?'SECTOR 04 / THE GOLDEN MINT':'SECTOR 01 / CLOUD GARDEN';
  $('phase-label').textContent=active?(gameId==='colorrush'&&playing?'ROUND '+g.round+'/'+g.maxRounds+' · '+g.stage.toUpperCase():{countdown:'GET READY',playing:'IN PLAY',ended:'ROUND OVER'}[g.phase]):'WAITING TO START';
  if(gameId==='scramble'){
    const left=scrambleEngine.finishRemaining(g),finished=g.players.filter(p=>p.finishTime!==null).length;
    if(left!==null)$('timer').textContent=left.toFixed(1)+'s';
    $('alive').textContent=finished+' / '+g.players.length+' FINISHED';
    $('phase-label').textContent=playing?(left!==null?'RESULTS IN '+left.toFixed(1)+'s':'TRIAL '+Math.min(4,(self?.checkpoint||0)+1)+' / 4'):g.phase==='ended'?'RUN COMPLETE':'GET READY';
    canvas.setAttribute('aria-label','Slime Scramble online — '+g.phase+' — checkpoint '+(self?.checkpoint||0)+' of 4 — '+self?.status+' — retries '+(self?.deaths||0)+' — position '+self?.x.toFixed(2)+', '+self?.y.toFixed(2)+' — height '+self?.z.toFixed(2)+' — jumps '+self?.jumpSerial+' — '+g.players.length+' runners — W forward, A/D strafe, Space jump, R retry, F help bell');
  }else if(gameId==='sumo'){
    canvas.setAttribute('aria-label','Slime Sumo online — '+g.phase+' — '+alive+' of '+g.players.length+' alive — charge '+Math.round((self?.charge||0)/g.chargeMax*100)+' percent — launches '+(self?.launchSerial||0)+' — hits '+(self?.hitSerial||0)+' — position '+self?.x.toFixed(2)+', '+self?.y.toFixed(2)+' — WASD move and aim, hold Shift then release to ram; eliminated players spectate with Q/E');
  }else if(gameId==='laser'){
    $('dash-status').textContent='WAVE '+Math.max(1,g.wave)+' · '+(g.speed/g.startSpeed).toFixed(2)+'×';
    $('dash-status').classList.toggle('ready',Boolean(playing&&self?.alive&&self.jump<=0));
    canvas.setAttribute('aria-label','Laser Hop arena — wave '+Math.max(1,g.wave)+' — speed '+(g.speed/g.startSpeed).toFixed(2)+' times — '+alive+' alive — cleared '+(self?.cleared||0)+' beams — '+(self?.alive?(self.jump>0?'airborne':'ready to jump'):'eliminated, spectating')+' — position '+self?.x.toFixed(1)+', '+self?.y.toFixed(1)+' — shared starting column; stay in your lane; Space or JUMP clears random single and double lasers sweeping from right to left');
  }else if(gameId==='colorrush'){
    $('dash-status').textContent='R'+g.round+'/'+g.maxRounds+' · SAFE '+g.safeCount;
    $('dash-status').classList.toggle('ready',Boolean(playing&&g.stage==='cue'));
    const target=g.target===null?'Get ready':colorRushEngine.PALETTE[g.target].name;
    const cue=g.phase==='countdown'?Math.ceil(-g.time)+' countdown':g.stage==='cue'?Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage==='recover'?'rest '+Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage;
    canvas.setAttribute('aria-label','Color Rush arena — '+target+' — '+cue+' — round '+g.round+' of '+g.maxRounds+' — '+g.safeCount+' safe tiles — move with WASD or arrow keys');
  }else if(gameId==='coin'){
    const notice=activeNotice(g);
    canvas.setAttribute('aria-label','Coin Dash arena — '+g.cols+' by '+g.rows+' gardens — banked '+(self?.banked||0)+' coins — carrying '+(self?.carried||0)+' of '+g.carryCap+' — '+g.coins.length+' loose coins — '+(self?.carried>g.heavyThreshold?'heavy load, slower movement — ':'')+'bank progress '+(self?.bankProgress||0).toFixed(1)+' of '+g.bankDuration+' seconds — opening '+(self?.openProgress||0).toFixed(1)+' of '+g.dropOpenDuration+' seconds — '+g.airdrops.filter(d=>!d.openedBy).length+' airdrops — '+(self?.doubleBank?'next bank doubled — ':'')+(self?.wipeCharges?'wipe hits '+self.wipeCharges+' — ':'')+(self?.frozenUntil>g.time?'bound '+(self.frozenUntil-g.time).toFixed(1)+' seconds — ':'')+(self?.lightUntil>g.time?'light feet '+(self.lightUntil-g.time).toFixed(1)+' seconds — ':'')+(notice?notice.text+' — ':'')+'first to '+g.targetBank+' — move with WASD or arrow keys, Shift or DASH to dash straight — shared spawn and bank at southwest depot; hits interrupt banking');
  }else if(gameId==='rally'){
    const place=rallyEngine.standings(g).findIndex(p=>p.id===me)+1;
    canvas.setAttribute('aria-label','Slime Rally arena — '+g.phase+' — position '+place+' of '+g.players.length+' — lap '+self?.lap+' of '+g.laps+' — speed '+Math.round((self?.speed||0)*.24)+' — nitro '+Math.floor(self?.nitro||0)+' percent — '+(self?.drifting?'drifting '+self.driftCharge.toFixed(1)+' seconds — ':'')+(self?.boostLeft>0?'nitro active — ':'')+'checkpoint '+self?.checkpoint+' of '+g.gates*g.laps+' — collisions '+self?.hitSerial+' — '+(self?.offroad?'on grass':'on track')+(rallyFinished?' — finished, spectating':'')+' — A/D steer, Shift drift, Space boost, S brake, R recover');
    const left=rallyEngine.finishRemaining(g);$('phase-label').textContent=left!==null&&playing?'RESULTS IN '+left.toFixed(1)+'s':g.phase==='ready'||g.phase==='countdown'?'GET READY':playing?'RACING':'RACE COMPLETE';
  }else canvas.setAttribute('aria-label',TITLES[gameId]+' arena — move with WASD or arrow keys, jump with Space');
  $('countdown').hidden=gameIntro.active||gameId==='rally'||gameId==='scramble'||gameId==='sumo'||!(active&&g.phase==='countdown');$('countdown').textContent=Math.max(1,Math.ceil(-g.time));
  // 3-2-1 beeps, ascending toward GO.
  if(!gameIntro.active&&gameId!=='scramble'&&active&&g.phase==='countdown'){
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
  if(gameId!=='scramble'&&self&&!self.alive&&wasSelfAlive){sfx(520,80,.45,.05,'sawtooth');}
  wasSelfAlive=self?self.alive:true;
  const spectatingNow=playing&&self&&(gameId==='scramble'?rallyFinished:!self.alive||rallyFinished);
  $('spectating').firstElementChild.textContent=(gameId==='rally'||gameId==='scramble')?'FINISHED · SPECTATING':gameId==='laser'?'LASER HIT · SPECTATING':'YOU FELL · SPECTATING';
  $('spectating').hidden=!spectatingNow;
  if(spectatingNow){
    const aliveList=gameId==='scramble'?scrambleEngine.spectatorView(g,me,spectateId).candidates:gameId==='rally'?spectatorView(g,me,spectateId).candidates:g.players.filter(p=>p.alive);
    if(spectateId&&!aliveList.some(p=>p.id===spectateId))spectateId=null;
    const target=aliveList.find(p=>p.id===spectateId)||aliveList[0];if(gameId==='rally'||gameId==='scramble')spectateId=target?.id||null;
    $('spectate-name').textContent=target?target.name.slice(0,12):'—';
  }
  document.querySelector('.touch-controls').classList.toggle('active',Boolean(playing));
  // Scoreboard: always visible, sorted by party score, crown on the leader.
  updatePlayers(g,me);
  if(active&&g.phase!==lastPhase){
    if(g.phase==='playing'){if(gameId==='rally'||gameId==='scramble'){if(!document.body.classList.contains('portrait-blocked'))canvas.focus({preventScroll:true});}else focusArena();spectateId=null;if(gameId!=='colorrush'&&gameId!=='scramble')chime();startGameBgm();}
    if(g.phase==='ended'){
      stopGameBgm();
      const win=g.winners.includes(me),draw=g.winners.length!==1;
      const isParty=!!(mode==='online'&&room.queue),final=isParty&&room.partyDone;
      const partyRanking=ranking(g.players,compareScore),sorted=partyRanking.map(r=>r.player);
      const leader=sorted[0];
      if(final){
        // Podium finale: slimes on the steps + confetti, instead of the card.
        $('end-screen').hidden=true;$('podium-screen').hidden=false;
        lastTop3=partyRanking.slice(0,3).map(r=>({...r.player,partyPlace:r.place,partyTied:r.tied}));
        const champions=partyRanking.filter(r=>r.place===1);
        $('podium-summary').textContent=(champions.length>1?'SHARED CHAMPIONS: ':'CHAMPION: ')+champions.map(r=>r.player.name).join(' · ')+' — '+formatPoints(champions[0]?.player.score)+' pts';
        $('podium-standings').replaceChildren(...standingsRows(partyRanking));confetti.length=0;confettiActive=true;lastBurstAt=0;confettiBurst();
        $('podium-again').disabled=mode==='online'&&room.host!==room.id;
        $('podium-again').textContent=$('podium-again').disabled?'WAITING FOR HOST':'CHOOSE GAMES ↗';
        beep(1047,.25);lastPhase=g.phase;return;
      }
      $('podium-screen').hidden=true;confettiActive=false;
      $('end-screen').hidden=false;
      $('round-info').textContent=final?'FINAL STANDINGS':isParty?`ROUND ${Math.min(room.queueIndex+1,room.queue.length)} / ${room.queue.length}${room.queueIndex+1<room.queue.length?' · NEXT: '+TITLES[room.queue[room.queueIndex+1]]:''}`:'ROUND COMPLETE';
      $('result-title').textContent=final?'PARTY COMPLETE!':draw?'DRAW':win?(gameId==='potato'?'YOU OUTLIVED THE BOMB!':gameId==='colorrush'?'YOU CLAIMED THE LAST TILE!':'YOU ARE THE LAST WALKER!'):'SO CLOSE — GO AGAIN';
      $('result-detail').textContent=final?('Champion: '+leader.name+' · '+(leader.score||0)+' pts'):draw?(gameId==='potato'?'The bomb took everyone — one more round to decide.':gameId==='colorrush'?(g.winners.length?'Time is up — shared survival. Play again!':'Everyone missed the color — try another round.'):'No one owns the sky — one more round to decide.'):'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'')+' · Survived '+Math.max(0,Math.floor(g.time))+' seconds';
      if(gameId==='laser'&&!final){
        $('result-title').textContent=draw?(g.winners.length?'SHARED SURVIVAL':'THE LASER GOT EVERYONE!'):win?'YOU OUTJUMPED THEM ALL!':'ONE JUMP TOO LATE!';
        $('result-detail').textContent=(g.endReason==='time'?'90 seconds complete. ':draw?'Try a different jump timing. ':'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'')+'. ')+'You cleared '+(self?.cleared||0)+' '+(self?.cleared===1?'wave':'waves')+' · Final speed '+(g.speed/g.startSpeed).toFixed(2)+'×';
      }
      if(gameId==='rally'&&!final){
        const best=game.players.find(p=>p.id===game.winners[0]);
        const place=placeLabel(self.place,self.tied);
        $('result-title').textContent=draw?'SHARED FIRST PLACE':win?'YOU TOOK THE CHECKERED FLAG!':'RACE COMPLETE!';
        $('result-detail').textContent='P'+place+' of '+game.players.length+' · '+game.players.find(p=>p.id===me)?.lap+' of '+game.laps+' laps · Winner: '+(best?.name||'—')+(game.endReason==='time'?' · Time limit reached.':'');
      }
      if(gameId==='sumo'&&!final){
        $('result-title').textContent=draw?(g.winners.length?'SHARED SURVIVAL':'A DOUBLE SPLAT!'):win?'THE RING IS YOURS!':'BONKED INTO THE CLOUDS!';
        $('result-detail').textContent=(draw?'Nobody takes the crown. ':'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'—')+' · ')+Math.floor(g.time)+' seconds · '+(self?.knockouts||0)+' KOs';
      }
      if(gameId==='scramble'&&!final){
        const place=placeLabel(self.place,self.tied);
        $('result-title').textContent=draw?'SHARED FIRST PLACE':win?'FIRST TO THE FLAG!':'SCRAMBLE COMPLETE!';
        $('result-detail').textContent='P'+place+' / '+g.players.length+' · '+(self?.finishTime!==null?'Finished in '+self.finishTime.toFixed(1)+'s':'Reached trial '+Math.min(4,(self?.checkpoint||0)+1))+' · '+(self?.deaths||0)+' retries';
      }
      if(gameId==='coin'&&!final){
        const best=g.players.find(p=>p.id===g.winners[0]);
        $('result-title').textContent=draw?'SHARED FIRST PLACE':win?'YOU BANKED THE MOST!':'THE MINT IS CLOSED!';
        $('result-detail').textContent=(g.endReason==='departure'?'Last courier remaining. ':g.endReason==='target'?g.targetBank+'-coin goal reached! ':'5 minutes are up. ')+(draw?'Tied at '+(best?.banked||0)+' coins':(best?.name||'Winner')+' banked '+(best?.banked||0)+' coins')+' · You banked '+(self?.banked||0)+' in '+Math.floor(g.time)+' seconds.';
      }
      // Show this round's placement and gain separately from cumulative totals.
      const roundRanking=ranking(g.players,(a,b)=>compareNumber(a.place,b.place)),top=roundRanking.filter(r=>r.place===1);
      if(draw)$('result-detail').textContent=top.map(r=>r.player.name).join(' · ')+' share first place. Only tied positions split their points.';
      $('result-detail').textContent+=' · You: '+placeLabel(self.place,self.tied)+' / '+g.players.length+' · +'+formatPoints(self.roundPoints)+' pts';
      $('standings').replaceChildren(...standingsRows(roundRanking,true));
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
  const showIntro=currentScreen==='arena'&&(mode==='online'?room?.introduction?.active:mode==='practice'&&practiceIntro);
  if(showIntro){
    const online=mode==='online',players=online?room.players:game.players;
    gameIntro.sync(gameId,Math.max(0,(online?onlineHoldUntil:practiceHoldUntil)-now),online?room.roundId:'practice',{
      players,selfId:online?room.id:'me',readyIds:online?room.introduction.ready:players.filter(p=>p.id!=='me').map(p=>p.id),
      onReady:async()=>{
        if(online){const joinedRoom=room,roundId=room.roundId;if(connection?.socket?.readyState!==1&&connection?.events?.readyState!==1)throw Error('Reconnecting… please try READY again.');await request('intro-ready',{roundId});if(room!==joinedRoom)return;}
        else{practiceIntro=false;practiceHoldUntil=0;acc=0;clearInput();gameIntro.hide();focusArena();}
      }
    });
  }else gameIntro.hide();
  if(mode==='practice'&&!practiceIntro){acc+=dt;while(acc>=1/60){const i=input();ENGINES[gameId].step(game,1/60,{me:i});if(game.phase==='playing'){jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;}acc-=1/60;}}
  if(mode==='online'&&room){
    const controls=input(),signature=controls.x+','+controls.y+(['rally','sumo'].includes(gameId)?','+controls.action+','+controls.dash:''),urgent=signature!==lastInputSignature||controls.jump||controls.interact||!['rally','sumo'].includes(gameId)&&(controls.action||controls.dash)||gameId==='sumo'&&controls.action;
    if(!game&&room.lobby){
      const wasInAir=waitingPrediction.local?.jump>0;
      if(waitingPrediction.advance(dt,controls))jumpQueued=false;
      if(!wasInAir&&waitingPrediction.local?.jump>0)sfx(300,760,.16,.055);
    }else if(game){
      const wasInAir=roundPrediction.local?.jump>0;
      if(roundPrediction.advance(dt,controls)){jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;}
      if(gameId!=='scramble'&&!wasInAir&&roundPrediction.local?.jump>0){sfx(300,760,.16,.055);wasJumping=true;}
    }
    sendOnlineInput(now,urgent);lastInputSignature=signature;
  }
  const display=mode==='online'&&game?roundPrediction.view(now)||game:game||waitingPrediction.view()||room?.lobby;
  scrambleMusic.sync(gameId==='scramble'&&display?.phase==='playing'&&currentScreen==='arena'&&!gameIntro.active&&!document.hidden&&!document.body.classList.contains('portrait-blocked'),mode==='online'?room?.roundId:game);
  if(gameId==='scramble'&&display?.inputMode==='scramble'){
    if(sound&&!gameIntro.active&&currentScreen==='arena'&&!document.hidden&&!document.body.classList.contains('portrait-blocked'))scrambleSound.update(display,mode==='online'?room.id:'me');
    else{scrambleSound.stop();if(gameIntro.active)scrambleSound.history=null;else scrambleSound.sync(display,mode==='online'?room?.id:'me');}
  }else scrambleSound.stop();
  rallySound.update(display,display?.players.find(p=>p.id===(mode==='online'?room?.id:'me')),
    sound&&gameId==='rally'&&currentScreen==='arena'&&!document.hidden&&!document.body.classList.contains('portrait-blocked'));
  if(display&&currentScreen==='arena'){
    renderers.coin.partyUI=true;
    if(mode==='online'&&!game)waitingRenderer.draw(display,room.id,now/1000,room.host);
    else{
      // Slime Rally sizes the backing store to its widescreen view; every other
      // renderer draws in the fixed 960x640 space, so restore it when switching.
      if(gameId!=='rally'&&gameId!=='scramble'&&gameId!=='sumo'&&(canvas.width!==960||canvas.height!==640)){canvas.width=960;canvas.height=640;}
      if(gameId==='sumo')renderers.sumo.draw(display,mode==='online'?room.id:'me',now/1000,spectateId);
      else if(gameId==='scramble')renderers.scramble.draw(display,mode==='online'?room.id:'me',now/1000,spectateId);
      else renderers[gameId].draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview',mode==='online',spectateId);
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
