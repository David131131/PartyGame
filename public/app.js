import * as skyEngine from './engine.js';
import * as potatoEngine from './potato.js';
import * as colorRushEngine from './colorRush.js';
import {COLORS,HATS} from './engine.js';
import {Renderer as SkyRenderer,sprite,hatImage} from './renderer.js';
import {Renderer as PotatoRenderer} from './potatoRenderer.js';
import {Renderer as ColorRushRenderer} from './colorRushRenderer.js';
import {createJoystick} from './joystick.js';
const $=id=>document.getElementById(id),canvas=$('game');
const ENGINES={skywalker:skyEngine,potato:potatoEngine,colorrush:colorRushEngine},TITLES={skywalker:'SKYWALKER',potato:'HOT POTATO',colorrush:'COLOR RUSH'};
const renderers={skywalker:new SkyRenderer(canvas),potato:new PotatoRenderer(canvas),colorrush:new ColorRushRenderer(canvas)};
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
const gameBgm={skywalker:new Audio('/game-bgm.m4a'),potato:new Audio('/hotpotato-bgm.m4a')};
for(const a of Object.values(gameBgm)){a.loop=true;a.volume=.12;}
function startGameBgm(){const a=gameBgm[gameId];if(!a)return;try{a.currentTime=0;a.play();}catch{}}
function stopGameBgm(){for(const a of Object.values(gameBgm)){a.pause();a.currentTime=0;}}
/* Winner podium: the top three slimes stand on the generated podium with a
   looping confetti burst-and-fall layer. */
const podiumImg=new Image();podiumImg.src='/podium.webp';
const PODIUM_SPOTS=[{x:150,y:75},{x:324,y:90},{x:553,y:103}];   // 1st/2nd/3rd step tops
const confetti=[];let lastTop3=[],confettiActive=false,lastBurstAt=0;
function confettiBurst(){
  const cx=90+Math.random()*460,cy=24+Math.random()*46;
  const palette=['#ff6a55','#ffd54a','#6fd7ef','#ac9bff','#ff89b4','#a9ec67'];
  for(let i=0;i<64;i++){
    const ang=Math.random()*Math.PI*2,sp=1.4+Math.random()*4.6;
    confetti.push({x:cx,y:cy,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-1.2,g:.06+Math.random()*.03,life:1,fade:.004+Math.random()*.004,size:3+Math.random()*4,rot:Math.random()*6.3,color:palette[Math.floor(Math.random()*palette.length)]});
  }
}
function drawPodium(){
  const c=$('podium-canvas').getContext('2d');c.imageSmoothingEnabled=false;
  c.clearRect(0,0,640,400);
  if(podiumImg.complete&&podiumImg.naturalWidth)c.drawImage(podiumImg,0,0,640,400);
  lastTop3.forEach((p,i)=>{
    const spot=PODIUM_SPOTS[i],sc=2.6;
    sprite(c,spot.x,spot.y-4*sc,COLORS[p.color!=null?p.color:0],sc,1,0,false,hatImage(p.hat));
    const label=p.name.slice(0,10)+' · '+(p.score||0);
    c.font='bold 12px monospace';c.textAlign='center';
    c.fillStyle='#ffffffee';c.fillRect(spot.x-56,spot.y-48,112,16);
    c.fillStyle='#315d28';c.fillText(label,spot.x,spot.y-36);
    c.fillStyle=['#f6d55c','#d7dde3','#e3b98c'][i];c.fillRect(spot.x-17,spot.y-70,34,16);
    c.fillStyle=['#6b4d00','#44505c','#7a4a1e'][i];c.font='bold 10px monospace';c.fillText(['1ST','2ND','3RD'][i],spot.x,spot.y-58);
  });
  for(const p of confetti){
    c.globalAlpha=Math.max(0,p.life);c.fillStyle=p.color;
    c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillRect(-p.size/2,-p.size/2,p.size,p.size*.62);c.restore();
  }
  c.globalAlpha=1;
}
let currentScreen='profile',enteringRoom=false;
let introTimer=0,practiceHoldUntil=0,mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,passQueued=false,dashQueued=false,interactQueued=false,lastPhase='',lastAlive=4,sound=true,audio,spectateId=null,wasJumping=false,lastStepAt=0,stepParity=0,lastCount=0,lastColorBeat='',wasSelfAlive=true,lastHolder=0;
// Slime customization: color index (0-7) and accessory id (0 = none, 1-16).
let myColor=0,myHat=0;
try{myColor=Number(sessionStorage.getItem('partygame-color'))||0;myHat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
myColor=Math.max(0,Math.min(7,myColor));if(myHat!==0&&!HATS.includes(myHat))myHat=0;
const previewPlayers=()=>{
  const count=4;
  return [ENGINES[gameId].createPlayer('me',$('nickname').value||'Player 1',false,myColor,myHat),...['Mochi','Nova','Pixel','Pip','Luna','Boba','Kiwi'].slice(0,count-1).map((n,i)=>ENGINES[gameId].createPlayer('bot'+i,n,true,(myColor+1+i)%8,0))];
};
function resetPreview(){stopGameBgm();$('podium-screen').hidden=true;confettiActive=false;confetti.length=0;$('game-intro').hidden=true;clearTimeout(introTimer);game=ENGINES[gameId].createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';spectateId=null;lastHolder=0;showScreen('party');$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='Ready to jump in?';$('session-subtitle').textContent='Warm up against 3 practice bots first.';$('mode-label').textContent='CLOUD GARDEN';$('phase-label').textContent='WAITING TO START';$('message').textContent='';}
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
  currentScreen=screen;document.body.dataset.screen=screen;clearInput();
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
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');beep();};
/* UI interaction feedback: every clickable control gets a soft cartoon blip. */
document.addEventListener('click',e=>{
  if(!sound)return;
  const el=e.target.closest('button, a, .game-slot, .color-swatch, .hat-cell, .text-button, .room-option, .identity-strip');
  if(!el)return;
  if(el.disabled||el.getAttribute('aria-disabled')==='true')return;
  sfx(720,620,.05,.02,'square');
});
function focusArena(){clearInput();if(!document.body.classList.contains("portrait-blocked"))canvas.focus({preventScroll:true});}
function practice(){showScreen('arena');mode='practice';practiceHoldUntil=performance.now()+5000;game=ENGINES[gameId].createGame(previewPlayers());lastPhase='';spectateId=null;lastHolder=0;$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent=gameId==='colorrush'?'Color Rush warm-up':gameId==='potato'?'Hot potato warm-up':'Practice ready';$('session-subtitle').textContent=gameId==='colorrush'?game.players.length+' players · You + bots · 18 shades · 15 rounds':gameId==='potato'?'You + 3 bots · Space jumps · E passes · Shift: 2 dashes · F: bomb-only tunnels':'You + 3 bots · 120-second survival';$('message').textContent='';$('mode-label').textContent=TITLES[gameId]+' · SOLO';focusArena();beep(660);}
/* Solo menu: icon-only buttons, drawn in pixel art. */
function paintSoloIcon(id, draw){
  const cv=document.querySelector('#'+id+' canvas');if(!cv)return;
  const c=cv.getContext('2d');c.imageSmoothingEnabled=false;draw(c);
}
paintSoloIcon('solo-skywalker',c=>{
  for(let y=0;y<3;y++)for(let x=0;x<3;x++){
    if(x===2&&y===0)continue;
    c.fillStyle='#3f6b40';c.fillRect(3+x*12,3+y*12,11,11);
    c.fillStyle=(x+y)%2?'#a8d974':'#79b052';c.fillRect(4+x*12,4+y*12,9,9);
    c.fillStyle='#d3efa1';c.fillRect(4+x*12,4+y*12,9,2);
  }
});
paintSoloIcon('solo-potato',c=>{
  c.fillStyle='#20242e';c.beginPath();c.arc(19,24,11,0,Math.PI*2);c.fill();
  c.fillStyle='#3c4250';c.beginPath();c.arc(15,20,3,0,Math.PI*2);c.fill();
  c.fillStyle='#6d4a2f';c.fillRect(24,9,3,9);
  c.fillStyle='#ff8f3c';c.fillRect(22,5,6,5);
});
paintSoloIcon('solo-colorrush',c=>{
  const sw=['#5fd0e6','#e85f8f','#7ea8e8','#8f5fd0'];
  for(let i=0;i<4;i++){
    const x=i%2,y=(i/2)|0;
    c.fillStyle='#241a38';c.fillRect(3+x*18,3+y*18,16,16);
    c.fillStyle=sw[i];c.fillRect(4+x*18,4+y*18,14,14);
    c.fillStyle='#ffffff55';c.fillRect(4+x*18,4+y*18,14,2);
  }
});
$('solo-skywalker').onclick=()=>{gameId='skywalker';$('solo-menu').hidden=true;practice();};
$('solo-potato').onclick=()=>{gameId='potato';$('solo-menu').hidden=true;practice();};
$('solo-colorrush').onclick=()=>{gameId='colorrush';$('solo-menu').hidden=true;practice();};
$('solo-toggle').onclick=()=>{$('solo-menu').hidden=!$('solo-menu').hidden;};
$('quit-practice').onclick=()=>{resetPreview();$('solo-toggle').focus();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('Could not reach the server.');}if(!res.ok)throw new Error(result.error||'Request failed');return result;}
function showMessage(text){$('message').textContent=text;$('entry-message').textContent=text;$('host-message').textContent=text;}
async function enterRoom(action,{intros=false}={}){
  if(enteringRoom)return;
  if(action==='create'&&!PICKABLE.some(id=>$('select-'+id)?.checked))return showMessage('Pick at least one game for your party.');
  if(action==='join'&&!/^\d{6}$/.test($('room-code').value.trim()))return showMessage('Enter the 6-digit room code.');
  enteringRoom=true;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('host-create').disabled=$('host-back').disabled=true;for(const id of PICKABLE)$('select-'+id).disabled=true;
  try{
    const games=PICKABLE.filter(id=>$('select-'+id)?.checked);
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim(),color:myColor,hat:myHat,game:gameId,games,intros});room=result;gameId=room.gameId;showScreen('arena');mode='online';game=null;lastPhase='';
    $('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='Party gathering';$('session-subtitle').textContent='Open the game on the same server and enter the room code.';$('mode-label').textContent='ONLINE ROOM · '+TITLES[gameId];showMessage('');
    connection=new EventSource('/events?token='+room.token);
    connection.onmessage=e=>{const data=JSON.parse(e.data);Object.assign(room,data);game=data.game;if(data.gameId)gameId=data.gameId;showMessage('');$('start').disabled=room.host!==room.id||room.players.length<2||(game&&game.phase!=='ended');$('start').textContent=room.host!==room.id?'Waiting for host':game&&game.phase!=='ended'?'Round in progress':room.players.length<2?'Waiting for players':'START ROUND ↗';if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('podium-screen').hidden=true;confettiActive=false;$('session-title').textContent=gameId==='potato'?'Hot Potato Showdown':'SkyWalker Showdown';}};
    connection.onerror=()=>showMessage('Connection lost — reconnecting…');focusArena();
  }catch(e){showMessage(e.message);}finally{enteringRoom=false;$('create').disabled=$('join').disabled=$('edit-profile').disabled=$('solo-skywalker').disabled=$('solo-potato').disabled=$('solo-colorrush').disabled=$('host-back').disabled=false;for(const id of PICKABLE)$('select-'+id).disabled=false;updateLineup();}
}
const PICKABLE=['skywalker','potato','colorrush'];
function updateLineup(){
  const sel=Object.fromEntries(PICKABLE.map(id=>[id,!!$('select-'+id)?.checked]));
  const names={skywalker:'SkyWalker',potato:'Hot Potato',colorrush:'Color Rush'};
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
  let remembered=null;try{remembered=sessionStorage.getItem('partygame-intros');}catch{}
  if(remembered!==null)return enterRoom('create',{intros:remembered==='1'});
  $('intros-modal').hidden=false;
};
$('intros-yes').onclick=()=>{try{sessionStorage.setItem('partygame-intros','1');}catch{}$('intros-modal').hidden=true;enterRoom('create',{intros:true});};
$('intros-no').onclick=()=>{try{sessionStorage.setItem('partygame-intros','0');}catch{}$('intros-modal').hidden=true;enterRoom('create',{intros:false});};
const cover=$('skywalker-cover').getContext('2d');cover.imageSmoothingEnabled=false;
cover.fillStyle='#a8dced';cover.fillRect(0,0,300,160);
cover.fillStyle='#f8fdff';cover.fillRect(17,32,52,12);cover.fillRect(29,25,28,10);cover.fillRect(235,102,48,12);cover.fillRect(248,95,22,10);
for(let y=0;y<3;y++)for(let x=0;x<5;x++){if(x===4&&y===0)continue;cover.fillStyle='#628c53';cover.fillRect(60+x*35,50+y*30,33,28);cover.fillStyle=(x+y)%2?'#96bd6e':'#afd187';cover.fillRect(62+x*35,52+y*30,29,24);cover.fillStyle='#d6e9b3';cover.fillRect(62+x*35,52+y*30,29,2);}
sprite(cover,144,85,COLORS[0],3,1,-1);sprite(cover,207,111,COLORS[1],2,-1);
const pcover=$('potato-cover').getContext('2d');pcover.imageSmoothingEnabled=false;
pcover.fillStyle='#f6ecc8';pcover.fillRect(0,0,300,160);
pcover.fillStyle='#ffe9a8';pcover.fillRect(17,26,52,12);pcover.fillRect(238,98,44,11);
for(let y=0;y<3;y++)for(let x=0;x<5;x++){pcover.fillStyle='#c9a06a';pcover.fillRect(60+x*35,50+y*30,33,28);pcover.fillStyle=(x+y)%2?'#e8c58d':'#f2d6a4';pcover.fillRect(62+x*35,52+y*30,29,24);pcover.fillStyle='#fbf0d5';pcover.fillRect(62+x*35,52+y*30,29,2);}
sprite(pcover,133,86,COLORS[2],3,-1);sprite(pcover,205,108,COLORS[4],2,1);
pcover.fillStyle='#20242e';pcover.fillRect(141,57,13,12);pcover.fillRect(144,50,7,9);pcover.fillRect(146,42,3,9);pcover.fillStyle='#ff8f3c';pcover.fillRect(145,38,5,5);
const crcover=$('colorrush-cover').getContext('2d');crcover.imageSmoothingEnabled=false;
crcover.fillStyle='#f3ecff';crcover.fillRect(0,0,300,160);
crcover.fillStyle='#ffffff';crcover.fillRect(56,22,188,26);
crcover.fillStyle='#7a5fd0';crcover.font='bold 15px monospace';crcover.textAlign='center';crcover.fillText('MATCH THE COLOR',150,40);
const CR_SWATCHES=['#5fd0e6','#e85f8f','#7ea8e8','#8f5fd0','#e8a05f','#c9d05f','#d05f9f','#5fd08f'];
for(let y=0;y<3;y++)for(let x=0;x<6;x++){
  const c=CR_SWATCHES[(y*6+x)%CR_SWATCHES.length];
  crcover.fillStyle='#241a38';crcover.fillRect(58+x*32,56+y*32,28,28);
  crcover.fillStyle=c;crcover.fillRect(60+x*32,58+y*32,24,24);
  crcover.fillStyle='#ffffff55';crcover.fillRect(60+x*32,58+y*32,24,2);
}
sprite(crcover,118,96,COLORS[0],2.4,1,-1);sprite(crcover,196,110,COLORS[3],2,-1);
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
function clearInput(){keys.clear();dpadKeys.clear();jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;joystick.reset();}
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
  if(playKeys.includes(e.code)||e.code==='KeyE'||(gameId==='potato'&&(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyF'))){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;if(e.code==='KeyE'&&!e.repeat)passQueued=true;if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&!e.repeat)dashQueued=true;if(e.code==='KeyF'&&!e.repeat)interactQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
$('touch-pass').addEventListener('pointerdown',e=>{e.preventDefault();passQueued=true;});
$('touch-dash').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled)dashQueued=true;});
$('touch-tunnel').addEventListener('pointerdown',e=>{e.preventDefault();if(!e.currentTarget.disabled)interactQueued=true;});
function input(){
  const stick=joystick.read();
  // Choose one movement source; never add touch and keyboard velocities.
  if(stick.x||stick.y)return {...stick,jump:jumpQueued,action:passQueued,dash:gameId==='potato'&&dashQueued,interact:gameId==='potato'&&interactQueued};
  if(touchScheme==='dpad'&&dpadKeys.size)return {x:Number(dpadKeys.has('right'))-Number(dpadKeys.has('left')),y:Number(dpadKeys.has('down'))-Number(dpadKeys.has('up')),jump:jumpQueued,action:passQueued,dash:gameId==='potato'&&dashQueued,interact:gameId==='potato'&&interactQueued};
  return {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),jump:jumpQueued,action:passQueued,dash:gameId==='potato'&&dashQueued,interact:gameId==='potato'&&interactQueued};
}
setInterval(async()=>{if(mode!=='online'||!room||sendBusy)return;sendBusy=true;const data=input();jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;try{await request('input',data);}catch(e){showMessage(e.message);if(e.message.includes('expired')){connection?.close();connection=null;room=null;resetPreview();showMessage(e.message);}}finally{sendBusy=false;}},50);
window.addEventListener('pagehide',()=>{if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
/* Short, 3-second game intros. */
const GAME_INTRO={
  skywalker:{name:'SKYWALKER',bullets:['Tiles fall 1 second after you step on them.','Move to the next tile — never stand still.','Last slime standing wins.']},
  potato:{name:'HOT POTATO',bullets:['The bomb burns for 20 seconds.','Press E next to a slime to pass it.','Shift dashes twice per bomb — dodge or close in.','Whoever holds it at zero is out.']},
  colorrush:{name:'COLOR RUSH',bullets:['A color is called out — match it.','3 seconds to reach a tile of that color.','Wrong colors drop away. Survive 15 rounds.']}
};
function showGameIntro(){
  const info=GAME_INTRO[gameId];if(!info)return;
  $('intro-game').textContent=info.name;
  $('intro-text').replaceChildren(...info.bullets.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
  const el=$('game-intro');el.classList.remove('out');el.hidden=false;
  clearTimeout(introTimer);
  introTimer=setTimeout(()=>{el.classList.add('out');introTimer=setTimeout(()=>{el.hidden=true;},380);},5000);
}
function updateUI(g){
  const active=mode==='practice'||(mode==='online'&&game),playing=active&&g.phase==='playing',me=mode==='online'?room.id:'me',self=g.players.find(p=>p.id===me),alive=g.players.filter(p=>p.alive).length;
  document.body.dataset.round=active?'active':'lobby';
  document.body.dataset.phase=g.phase;
  document.body.dataset.game=gameId;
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
  $('touch-jump').hidden=gameId==='colorrush';
  $('touch-jump').textContent=self?.cooldown>0?self.cooldown.toFixed(1)+'s':'JUMP ↗';
  $('touch-pass').hidden=$('touch-dash').hidden=$('touch-tunnel').hidden=gameId!=='potato';
  $('dash-status').hidden=gameId!=='potato'&&gameId!=='colorrush';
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


  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  $('phase-label').textContent=active?(gameId==='colorrush'&&playing?'ROUND '+g.round+'/'+g.maxRounds+' · '+g.stage.toUpperCase():{countdown:'GET READY',playing:'IN PLAY',ended:'ROUND OVER'}[g.phase]):'WAITING TO START';
  if(gameId==='colorrush'){
    $('dash-status').textContent='R'+g.round+'/'+g.maxRounds+' · SAFE '+g.safeCount;
    $('dash-status').classList.toggle('ready',Boolean(playing&&g.stage==='cue'));
    const target=g.target===null?'Get ready':colorRushEngine.PALETTE[g.target].name;
    const cue=g.phase==='countdown'?Math.ceil(-g.time)+' countdown':g.stage==='cue'?Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage==='recover'?'rest '+Math.max(0,g.stageEndsAt-g.time).toFixed(1)+' seconds':g.stage;
    canvas.setAttribute('aria-label','Color Rush arena — '+target+' — '+cue+' — round '+g.round+' of '+g.maxRounds+' — '+g.safeCount+' safe tiles — move with WASD or arrow keys');
  }else canvas.setAttribute('aria-label',TITLES[gameId]+' arena — move with WASD or arrow keys, jump with Space');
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
  $('spectating').hidden=!spectatingNow;
  if(spectatingNow){
    const aliveList=g.players.filter(p=>p.alive);
    if(spectateId&&!aliveList.some(p=>p.id===spectateId))spectateId=null;
    const target=aliveList.find(p=>p.id===spectateId)||aliveList[0];
    $('spectate-name').textContent=target?target.name.slice(0,12):'—';
  }
  document.querySelector('.touch-controls').classList.toggle('active',Boolean(playing));
  // Scoreboard: always visible, sorted by party score, crown on the leader.
  const list=(mode==='online'&&!game?room.players:g.players).slice().sort((a,b)=>(b.score||0)-(a.score||0));$('player-count').textContent=String(list.length).padStart(2,'0');
  const signature=list.map(p=>[p.id,p.name,p.alive,p.bot,p.score]).join('|');
  if($('players').dataset.signature!==signature){$('players').dataset.signature=signature;$('players').replaceChildren(...list.map((p,i)=>{const row=document.createElement('div');row.className='player-row'+(p.alive===false?' dead':'');row.style.setProperty('--c',COLORS[p.color!=null?p.color:i%8]);const avatar=document.createElement('span');avatar.className='avatar';const name=document.createElement('span');name.className='player-name';name.textContent=(i===0&&(p.score||0)>0?'♛ ':'')+p.name;const tag=document.createElement('small');tag.textContent=p.alive===false?'OUT':p.id===me?'YOU':p.bot?'BOT':'LIVE';const dot=document.createElement('span');dot.className='player-dot';const score=document.createElement('b');score.className='player-score';score.textContent=String(p.score||0);row.append(avatar,name,tag,dot,score);return row;}));}
  if(active&&g.phase!==lastPhase){
    if(g.phase==='countdown'&&(mode==='practice'||(mode==='online'&&room.intros))){
      // The intro runs during the 3-2-1 countdown, then clears for play.
      showGameIntro();
    }
    if(g.phase==='playing'){focusArena();spectateId=null;if(gameId!=='colorrush')chime();startGameBgm();}
    if(g.phase==='ended'){
      stopGameBgm();
      const win=g.winners.includes(me),draw=g.winners.length!==1;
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
      $('result-detail').textContent=final?('Champion: '+leader.name+' · '+(leader.score||0)+' pts'):draw?(gameId==='potato'?'The bomb took everyone — one more round to decide.':gameId==='colorrush'?(g.winners.length?'Time is up — shared survival. Play again!':'Everyone missed the color — try another round.'):'No one owns the sky — one more round to decide.'):'Winner: '+(g.players.find(p=>p.id===g.winners[0])?.name||'')+' · Survived '+Math.max(0,Math.floor(g.time))+' seconds';
      // Party scoreboard between rounds; medals for the top three.
      $('standings').replaceChildren(...sorted.map((p,i)=>{const medal=i<3&&(p.score||0)>0?['gold','silver','bronze'][i]:'';const row=document.createElement('div');row.className='st-row'+(p.id===me?' you':'')+(medal?' '+medal:'');row.style.setProperty('--c',COLORS[p.color!=null?p.color:0]);const av=document.createElement('span');av.className='avatar';if(medal){const m=document.createElement('span');m.className='st-medal';m.textContent=['1ST','2ND','3RD'][i];row.append(m);}const nm=document.createElement('span');nm.className='st-name';nm.textContent=(i===0&&(p.score||0)>0?'♛ ':'')+p.name;const sc=document.createElement('b');sc.textContent=String(p.score||0);row.append(av,nm,sc);return row;}));
      const readyCount=(room.ready||[]).length,alreadyReady=(room.ready||[]).includes(room.id);
      if(isParty&&!final){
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
  if(mode==='practice'&&performance.now()>=practiceHoldUntil){acc+=dt;while(acc>=1/60){const i=input();ENGINES[gameId].step(game,1/60,{me:i});if(game.phase==='playing'){jumpQueued=false;passQueued=false;dashQueued=false;interactQueued=false;}acc-=1/60;}}
  let display=game;if(!display){display=ENGINES[gameId].createGame(room.players);display.phase='preview';display.time=0;}
  if(currentScreen==='arena')renderers[gameId].draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview'||!game,mode==='online',spectateId);
  // Confetti: bursts every ~1.6s, particles explode outward then drift down.
  if(confettiActive){
    if(now-lastBurstAt>1600){lastBurstAt=now;confettiBurst();}
    for(let i=confetti.length-1;i>=0;i--){const p=confetti[i];p.vy+=p.g;p.x+=p.vx;p.y+=p.vy;p.rot+=.14;p.life-=p.fade;if(p.life<=0||p.y>404)confetti.splice(i,1);}
    drawPodium();
  }
  uiClock+=dt;if(uiClock>.08){updateUI(display);uiClock=0;}requestAnimationFrame(frame);
}requestAnimationFrame(frame);
