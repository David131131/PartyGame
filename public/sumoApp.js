import {placeLabel,formatPoints} from './scoring.js';
import {createGame,createPlayer,start,step,standings,spectatorView,COLORS} from './sumo.js';
import {Renderer} from './sumoRenderer.js';
import {createJoystick} from './joystick.js';
import {preparePartyUI} from './partyUI.js';
import {HATS} from './engine.js';
import {createGameIntro,preloadGameIntros} from './gameIntro.js';
const $=id=>document.getElementById(id),canvas=$('sumo'),renderer=new Renderer(canvas),stick=createJoystick($('sumo-stick'));
preparePartyUI();
const gameIntro=createGameIntro($('sumo-guide'));preloadGameIntros(['sumo']);
let name='Player 1',color=0,hat=0;
try{name=sessionStorage.getItem('partygame-name')||name;color=Number(sessionStorage.getItem('partygame-color'))||0;hat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
color=Math.max(0,Math.min(7,color));if(!HATS.includes(hat))hat=0;
const count=Number(new URLSearchParams(location.search).get('players'));
if(Number.isInteger(count)&&count>=2&&count<=8)$('player-count').value=String(count);
const roster=()=>[createPlayer('me',name,false,color,hat),...['Mochi','Nova','Pixel','Pip','Luna','Boba','Kiwi'].slice(0,Number($('player-count').value)-1).map((n,i)=>createPlayer('bot'+i,n,true,(color+i+1)%COLORS.length))];
let game=createGame(roster()),paused=false,sound=true,audio,last=performance.now(),acc=0,uiClock=0;
let watching=false,followId=null,cancelCharge=false,touchCharge=false,lastCount=0,lastLaunch=0,lastHit=0,lastChargeTone=0,lastWind=-1,endedAt=null;
const keys=new Set(),portrait=matchMedia('(orientation:portrait)');
const battleBgm=$('sumo-bgm');battleBgm.volume=.12;
let musicActive=false;
function stopMusic(reset=false){musicActive=false;battleBgm.pause();if(reset)battleBgm.currentTime=0;}
function syncMusic(){
  const active=game.phase==='playing'&&!paused&&!portrait.matches&&!document.hidden;
  if(active===musicActive)return;musicActive=active;
  if(active)battleBgm.play().catch(()=>{});else battleBgm.pause();
}
function focus(){canvas.focus({preventScroll:true});}
function clear(){keys.clear();stick.reset();touchCharge=false;cancelCharge=true;$('charge').classList.remove('held');}
function tone(from,to,duration=.12,gain=.04,type='triangle'){
  if(!sound)return;
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);
    v.gain.setValueAtTime(gain,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+duration+.02);
    o.onended=()=>{o.disconnect();v.disconnect();};
  }catch{}
}
function syncSpectator(){
  const view=spectatorView(game,'me',followId);
  if(view.active!==watching){watching=view.active;clear();if(watching)tone(490,160,.3,.05,'sawtooth');}
  followId=view.active?view.target.id:null;return view;
}
function cycle(direction){
  if(!watching||paused)return;followId=spectatorView(game,'me',followId,direction).target.id;focus();update();
}
$('spectate-prev').onclick=()=>cycle(-1);$('spectate-next').onclick=()=>cycle(1);
function begin(){
  if(game.phase!=='ready'){
    gameIntro.hide();stopMusic(true);clear();game=createGame(roster());paused=false;acc=0;endedAt=null;watching=false;followId=null;
    $('sumo-overlay').hidden=false;$('card-title').textContent='Slime Sumo';$('roster-pick').hidden=false;$('results').hidden=true;$('restart').hidden=true;update();return;
  }
  if(!gameIntro.readyAllowed)return;
  gameIntro.hide();stopMusic(true);clear();cancelCharge=false;game=createGame(roster(),{seed:Math.floor(Math.random()*65536)});start(game);paused=false;acc=0;lastCount=0;lastLaunch=0;lastHit=0;lastChargeTone=0;lastWind=-1;endedAt=null;watching=false;followId=null;
  $('sumo-overlay').hidden=true;$('pause').textContent='Ⅱ PAUSE';$('pause').setAttribute('aria-label','Pause game');focus();update();
}
function pause(){
  if(game.phase==='ready'||game.phase==='ended')return;
  paused=!paused;if(paused)stopMusic();clear();acc=0;$('sumo-overlay').hidden=!paused;
  $('pause').textContent=paused?'▶ RESUME':'Ⅱ PAUSE';$('pause').setAttribute('aria-label',paused?'Resume game':'Pause game');
  if(paused){
    $('card-eyebrow').textContent='A LITTLE BREATHER';$('card-title').textContent='Sumo paused';$('card-description').textContent='Take a second. Keep your jelly on the ring.';
    gameIntro.hide();$('roster-pick').hidden=true;$('results').hidden=true;$('restart').hidden=false;$('card-note').textContent='P / Esc to resume';$('sumo-action').textContent='BACK TO THE RING ↗';$('sumo-action').focus();
  }else focus();
}
$('sumo-action').onclick=()=>{if(paused)pause();else begin();};$('restart').onclick=begin;$('pause').onclick=pause;
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');focus();};
$('player-count').onchange=()=>{if(game.phase==='ready'){game=createGame(roster());update();}};
const charge=$('charge');
charge.addEventListener('pointerdown',e=>{if(charge.disabled)return;e.preventDefault();charge.setPointerCapture(e.pointerId);touchCharge=true;charge.classList.add('held');});
charge.addEventListener('pointerup',e=>{e.preventDefault();touchCharge=false;charge.classList.remove('held');focus();});
for(const type of ['pointercancel','lostpointercapture'])charge.addEventListener(type,()=>{if(touchCharge){touchCharge=false;cancelCharge=true;}charge.classList.remove('held');});
charge.addEventListener('contextmenu',e=>e.preventDefault());
const controls=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||portrait.matches)return;
  if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return;}
  if(watching&&['KeyQ','KeyE','ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
    e.preventDefault();if(!e.repeat)cycle(['KeyQ','ArrowLeft','KeyA'].includes(e.code)?-1:1);return;
  }
  if(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)return;
  if(controls.has(e.code)){e.preventDefault();keys.add(e.code);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{clear();if(!paused)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(!paused)pause();}});
window.addEventListener('pagehide',()=>stopMusic(true));
function orient(){const locked=portrait.matches;$('rotate').hidden=!locked;document.querySelector('.sumo-shell').inert=locked;clear();if(locked&&!paused)pause();}
portrait.addEventListener('change',orient);orient();
function input(){
  const move=stick.read(),keyboard={x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))};
  return {...(move.x||move.y?move:keyboard),charge:!watching&&(touchCharge||keys.has('ShiftLeft')||keys.has('ShiftRight')),cancelCharge};
}
function results(){
  stopMusic(true);clear();const list=standings(game),win=game.winners.includes('me'),draw=game.winners.length!==1;
  $('sumo-overlay').hidden=false;$('card-eyebrow').textContent='SKY DOHYO · ROUND COMPLETE';
  $('card-title').textContent=draw?(game.winners.length?'Shared survival!':'A double splat!'):win?'The ring is yours!':'Bonked into the clouds!';
  const winner=game.players.find(p=>p.id===game.winners[0]);
  $('card-description').textContent=(draw?'The tied leaders split their placement points.':(winner?.name||'Winner')+' is the last slime standing.')+' '+Math.floor(game.time)+' seconds · '+game.players[0].knockouts+' KO'+(game.players[0].knockouts===1?'':'s');
  gameIntro.hide();$('roster-pick').hidden=false;$('results').hidden=false;$('restart').hidden=true;
  $('sumo-action').textContent='ANOTHER ROUND ↗';$('card-note').textContent='Try a shorter charge near the edge. Q / E switches spectators.';
  $('results').replaceChildren(...list.map((p,i)=>{
    const li=document.createElement('li');if(p.id==='me')li.className='is-you';
    const rank=document.createElement('b'),label=document.createElement('span'),detail=document.createElement('small');
    rank.textContent=placeLabel(p.place,p.tied);label.textContent=p.name+(p.id==='me'?' · YOU':'');detail.textContent='+'+formatPoints(p.roundPoints)+' pts · '+p.knockouts+' KO'+(p.knockouts===1?'':'s');li.append(rank,label,detail);return li;
  }));tone(win?700:260,win?1400:120,.3,.05);$('sumo-action').focus();
}
function update(){
  $('sumo-action').hidden=game.phase==='ready';
  const p=game.players[0],view=syncSpectator(),playing=game.phase==='playing',alive=game.players.filter(p=>p.alive).length;
  const seconds=Math.ceil(Math.max(0,game.duration-Math.max(0,game.time)));
  $('sumo-clock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');$('sumo-alive').textContent=alive+' / '+game.players.length+' IN THE RING';
  const ended=game.phase==='ended',observing=view.active||ended,target=ended?(game.players.find(p=>game.winners.includes(p.id))||view.target):view.target;
  $('playing-controls').hidden=observing;$('spectator-controls').hidden=!observing;
  document.querySelector('.spectator-heading>span').textContent=ended?'ROUND COMPLETE':'YOU FELL!';
  document.querySelector('.spectator-heading>strong').textContent=ended?(game.winners.length===1?'WINNER':'DRAW'):'SPECTATING';
  $('spectator-name').textContent=ended&&game.winners.length!==1?'Double splat!':target.name;
  $('spectator-status').textContent=ended?'LAST SLIME STANDING · '+Math.floor(game.time)+' SECONDS':target.knockouts+' KOs · '+alive+' slimes remain';
  for(const id of ['spectate-prev','spectate-next']){$(id).disabled=paused||ended||view.candidates.length<2;$(id).hidden=ended;}
  const left=game.phase==='ready'||game.phase==='countdown'?0:Math.max(0,p.readyAt-game.time),power=Math.round(p.charge/game.chargeMax*100);
  const interrupted=(touchCharge||keys.has('ShiftLeft')||keys.has('ShiftRight'))&&!p.charging&&p.dashLeft<=0&&game.time-p.hitAt<.9;
  charge.disabled=!playing||paused||!p.alive||(!p.charging&&left>0);charge.classList.toggle('is-charging',p.charging);
  charge.querySelector('strong').textContent=p.charging?'RELEASE!':interrupted?'LET GO':left>0?'RECOVER':'CHARGE';
  $('charge-label').textContent=p.charging?'CHARGING':interrupted?'INTERRUPTED · LET GO':left>0?'RECOVERING '+left.toFixed(1)+'s':'READY TO RAM';$('charge-value').textContent=power+'%';
  $('charge-fill').style.width=power+'%';document.querySelector('[aria-label="Charge power"]').setAttribute('aria-valuenow',String(power));
  $('charge-help').textContent=interrupted?'Release, then hold again to recharge.':p.slipLeft>.2?(game.time-p.hitAt<.6?'Knocked back! Steer to recover.':'Sliding… watch the edge.'):p.charging?'Aim with WASD / stick. Let go to launch.':'Hold SHIFT, aim, then release.';
  $('pause').disabled=game.phase==='ready'||game.phase==='ended';
  canvas.setAttribute('aria-label','Slime Sumo — '+game.phase+(paused?' paused':'')+' — '+alive+' of '+game.players.length+' alive — '+(p.alive?'you are in the ring':view.active?'you fell, spectating '+view.target.name:'you are eliminated')+' — charge '+power+' percent — launches '+p.launchSerial+' — hits '+p.hitSerial+' — ring '+Math.round(game.radius/game.startRadius*100)+' percent — wind '+game.wind.phase+' — position '+p.x.toFixed(2)+', '+p.y.toFixed(2)+' — time '+Math.max(0,game.time).toFixed(1)+' — WASD move and aim, hold Shift then release to ram');
  if(!paused&&game.phase==='countdown'){
    const n=Math.max(1,Math.ceil(-game.time));if(n!==lastCount){lastCount=n;tone(350+(3-n)*110,400+(3-n)*110,.12,.03,'square');}
  }else if(!paused&&game.phase==='playing'&&lastCount){lastCount=0;tone(650,1200,.2,.04);}
  if(!paused&&playing){
    if(p.charging&&game.time-lastChargeTone>.16){lastChargeTone=game.time;tone(220+power*5,240+power*6,.1,.012);}
    if(p.launchSerial!==lastLaunch){lastLaunch=p.launchSerial;tone(180,780,.18,.05,'sawtooth');}
    if(p.hitSerial!==lastHit){lastHit=p.hitSerial;tone(220,65,.17,.055,'square');}
    if(game.wind.phase==='warning'){
      const mark=Math.floor((game.time-game.windStart)/game.windPeriod);if(mark!==lastWind){lastWind=mark;tone(600,850,.3,.025,'sine');}
    }
  }
}
function frame(now){
  const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
  if(!paused&&!portrait.matches&&game.phase!=='ready'&&game.phase!=='ended'){
    acc+=dt;while(acc+1e-9>=1/60&&game.phase!=='ended'){step(game,1/60,{me:input()});cancelCharge=false;acc-=1/60;}
  }else acc=0;
  if(game.phase==='ready')gameIntro.sync('sumo',0,'sumo-ready',{players:game.players,selfId:'me',readyIds:game.players.filter(p=>p.id!=='me').map(p=>p.id),onReady:begin});
  syncMusic();const view=syncSpectator();renderer.draw(game,'me',now/1000,view.active?view.target.id:null);
  if(game.phase==='ended'&&endedAt===null)endedAt=now;
  if(endedAt!==null&&now-endedAt>.7*1000&&$('sumo-overlay').hidden)results();
  uiClock+=dt;if(uiClock>.06){update();uiClock=0;}requestAnimationFrame(frame);
}
update();requestAnimationFrame(frame);
