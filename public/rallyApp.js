import {placeLabel,formatPoints} from './scoring.js';
import {createGame,createPlayer,start,step,standings,finishRemaining,RULES,TRACK} from './rally.js';
import {spectatorView} from './rallySpectator.js';
import {RallyDrivingSound} from './rallyAudio.js';
import {Renderer} from './rallyRenderer.js';
import {preparePartyUI} from './partyUI.js';
import {HATS} from './engine.js';
import {createGameIntro,preloadGameIntros,releaseIntroPreloads} from './gameIntro.js';
const $=id=>document.getElementById(id),canvas=$('rally'),renderer=new Renderer(canvas);
preparePartyUI();
const gameIntro=createGameIntro($('race-guide'));preloadGameIntros(['rally']);
let name='Player 1',color=0,hat=0;
try{name=sessionStorage.getItem('partygame-name')||name;color=Number(sessionStorage.getItem('partygame-color'))||0;hat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
color=Math.max(0,Math.min(7,color));if(!HATS.includes(hat))hat=0;
const roster=()=>[createPlayer('me',name,false,color,hat),...['Mochi','Nova','Pixel'].map((n,i)=>createPlayer('bot'+i,n,true,(color+i+1)%8))];
let game=createGame(roster()),paused=false,sound=true,audio,last=performance.now(),acc=0,uiClock=0,lastCount=0,lastHit=0,lastAward=-1;
const drivingSound=new RallyDrivingSound(()=>audio??=new AudioContext());
const raceBgm=$('race-bgm');raceBgm.volume=.12;
let musicActive=false;
function stopMusic(reset=false){musicActive=false;raceBgm.pause();if(reset)raceBgm.currentTime=0;}
function syncMusic(){
  const active=game.phase==='playing'&&!paused&&!portrait.matches&&!document.hidden;
  if(active===musicActive)return;musicActive=active;
  if(active)raceBgm.play().catch(()=>{});else raceBgm.pause();
}
let watching=false,spectatorId=null,launchBoostUsed=false;
const keys=new Set(),touch=new Map();
const format=t=>{t=Math.max(0,t);return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');};
function clear(){keys.clear();touch.clear();drivingSound.stop();for(const b of document.querySelectorAll('.held'))b.classList.remove('held');}
function tone(from,to,duration=.1,gain=.035,type='triangle'){
  if(!sound)return;
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);v.gain.setValueAtTime(gain,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(v);v.connect(audio.destination);o.start();o.stop(t+duration+.02);}catch{}
}
function focus(){canvas.focus({preventScroll:true});}
function begin(){
  if(game.phase!=='ready'){
    gameIntro.hide();stopMusic(true);clear();game=createGame(roster());paused=false;acc=0;watching=false;spectatorId=null;
    $('race-overlay').hidden=false;$('card-title').textContent='Slime Rally';$('results').hidden=true;$('restart').hidden=true;update();return;
  }
  if(!gameIntro.readyAllowed)return;
  gameIntro.hide();stopMusic(true);game=createGame(roster());start(game);paused=false;acc=0;lastCount=0;lastHit=0;lastAward=-1;watching=false;spectatorId=null;launchBoostUsed=false;clear();$('race-overlay').hidden=true;$('pause').textContent='Ⅱ PAUSE';$('pause').setAttribute('aria-label','Pause race');focus();update();}
function syncSpectator(){
  const view=spectatorView(game,'me',spectatorId);
  if(view.active!==watching){watching=view.active;clear();if(watching){tone(750,1300,.2,.04);focus();}}
  spectatorId=view.active?view.target.id:null;
  return view;
}
function switchSpectator(direction){
  if(paused||!watching)return;
  spectatorId=spectatorView(game,'me',spectatorId,direction).target.id;clear();focus();update();
}
$('spectate-prev').onclick=()=>switchSpectator(-1);$('spectate-next').onclick=()=>switchSpectator(1);
function pause(){
  if(game.phase==='ready'||game.phase==='ended')return;
  paused=!paused;if(paused)stopMusic();clear();acc=0;$('race-overlay').hidden=!paused;
  $('pause').textContent=paused?'▶ RESUME':'Ⅱ PAUSE';$('pause').setAttribute('aria-label',paused?'Resume race':'Pause race');
  if(paused){$('card-eyebrow').textContent='TAKE A PIT STOP';$('card-title').textContent='Race paused';$('card-description').textContent='Your racing line will be right here.';gameIntro.hide();$('results').hidden=true;$('restart').hidden=false;$('card-note').textContent='P / Esc to resume';$('race-action').textContent='BACK ON TRACK ↗';$('race-action').focus();}else focus();
}
$('race-action').onclick=()=>{if(paused)pause();else begin();};$('restart').onclick=begin;$('pause').onclick=pause;
$('sound').onclick=()=>{sound=!sound;if(!sound)drivingSound.stop();$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');focus();};
for(const [id,value] of [['steer-left','left'],['steer-right','right'],['brake','brake'],['drift','drift'],['nitro','nitro']]){
  const b=$(id);
  b.addEventListener('pointerdown',e=>{if(b.disabled)return;e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,value);b.classList.add('held');});
  const release=e=>{touch.delete(e.pointerId);b.classList.remove('held');};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,release);
  b.addEventListener('contextmenu',e=>e.preventDefault());
}
const controls=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space','KeyR']);
window.addEventListener('keydown',e=>{
  if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return;}
  if(watching&&!portrait.matches){
    if(['KeyQ','KeyE','ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
      e.preventDefault();if(!e.repeat)switchSpectator(['KeyQ','ArrowLeft','KeyA'].includes(e.code)?-1:1);return;
    }
    if(controls.has(e.code)){e.preventDefault();return;}
  }
  if(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)return;
  if(controls.has(e.code)&&!portrait.matches){e.preventDefault();keys.add(e.code);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{clear();if(!paused)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(!paused)pause();}});
window.addEventListener('pagehide',()=>{gameIntro.destroy();releaseIntroPreloads();stopMusic(true);});
const portrait=matchMedia('(orientation:portrait)');
function orient(){const locked=portrait.matches;$('rotate').hidden=!locked;document.querySelector('.rally-shell').inert=locked;clear();if(locked&&!paused)pause();}
portrait.addEventListener('change',orient);orient();
function input(){
  if(watching)return {};
  const held=new Set(touch.values()),left=keys.has('KeyA')||keys.has('ArrowLeft')||held.has('left'),right=keys.has('KeyD')||keys.has('ArrowRight')||held.has('right');
  return {steer:Number(right)-Number(left),brake:keys.has('KeyS')||keys.has('ArrowDown')||held.has('brake'),drift:keys.has('ShiftLeft')||keys.has('ShiftRight')||held.has('drift'),nitro:keys.has('Space')||held.has('nitro'),recover:keys.has('KeyR')};
}
function results(){
  stopMusic(true);clear();const list=standings(game),self=list.find(p=>p.id==='me'),place=self.place;
  $('race-overlay').hidden=false;$('card-eyebrow').textContent='JELLY GARDENS · CHECKERED FLAG';$('card-title').textContent=self.tied&&place===1?'Shared first place!':place===1?'What a finish!':'Race complete!';
  $('card-description').textContent='You placed '+placeLabel(place,self.tied)+' / '+game.players.length+(self.finishTime!==null?' · '+format(self.finishTime):game.endReason==='time'?' · Time limit reached':' · Finish window closed');
  gameIntro.hide();$('results').hidden=false;$('restart').hidden=true;$('race-action').textContent='RACE AGAIN ↗';
  $('card-note').textContent=game.endReason==='finish'?'Final order at the end of the 10-second finish window.':self.bestLap!==null?'Your best lap: '+format(self.bestLap):'Try linking drifts for more nitro on the straight.';
  $('results').replaceChildren(...list.map((p,i)=>{
    const li=document.createElement('li');if(p.id==='me')li.className='is-you';const rank=document.createElement('b'),name=document.createElement('span'),time=document.createElement('small');rank.textContent=placeLabel(p.place,p.tied);name.textContent=p.id==='me'?p.name+' · YOU':p.name;time.textContent='+'+formatPoints(p.roundPoints)+' pts · '+(p.finishTime===null?'LAP '+p.lap+' · '+Math.floor(Math.max(0,p.progress)/game.laps/TRACK.length*100)+'%':format(p.finishTime));li.append(rank,name,time);return li;
  }));tone(660,1100,.35,.05);$('race-action').focus();
}
function update(){
  $('race-action').hidden=game.phase==='ready';
  if(game.phase==='ready')gameIntro.sync('rally',0,'rally-ready',{players:game.players,selfId:'me',readyIds:game.players.filter(p=>p.id!=='me').map(p=>p.id),onReady:begin});
  const p=game.players[0],playing=game.phase==='playing',list=standings(game),place=list.findIndex(p=>p.id==='me')+1,view=syncSpectator(),target=view.target;
  if(playing&&p.boostLeft>0)launchBoostUsed=true;
  const counting=game.phase==='countdown',go=playing&&game.time<.8;
  const launchHint=counting||playing&&game.time<6&&!launchBoostUsed&&game.firstFinishAt===null&&!view.active;
  $('start-cue').hidden=paused||!counting&&!go&&!launchHint;
  $('start-cue').classList.toggle('is-hint-only',!counting&&!go);
  $('start-signal').hidden=!counting&&!go;$('launch-hint').hidden=!launchHint;
  const count=counting?Math.max(1,Math.ceil(-game.time)):0,label=counting?'GET READY':"LET’S RACE!",value=counting?String(count):'GO!';
  if($('start-number').textContent!==value)$('start-number').textContent=value;
  if($('start-label').textContent!==label)$('start-label').textContent=label;
  $('start-signal').classList.toggle('is-go',go);
  document.querySelectorAll('.start-lights i').forEach((light,index)=>{light.dataset.active=String(go||index<4-count);});
  $('launch-instruction').textContent=counting?'BOOST WHEN IT SAYS GO!':'PRESS TO BOOST!';
  $('spectator-controls').hidden=!view.active;document.querySelector('.rally-bottom').classList.toggle('is-spectating',view.active);
  if($('spectator-name').textContent!==target.name)$('spectator-name').textContent=target.name;
  $('spectator-status').textContent=target.finishTime!==null?'FINISHED · '+format(target.finishTime):'POS '+(list.indexOf(target)+1)+' / '+game.players.length+' · LAP '+target.lap+' / '+game.laps+' · '+Math.round(target.speed*.24)+' KM/H';
  for(const id of ['spectate-prev','spectate-next'])$(id).disabled=!view.active||paused||view.candidates.length<2;
  const remaining=finishRemaining(game);$('finish-window').hidden=!playing||remaining===null;
  $('finish-countdown').textContent=(remaining??10).toFixed(1)+'s';
  for(const id of ['steer-left','steer-right','brake'])$(id).disabled=!playing||paused||p.finishTime!==null;
  $('race-clock').textContent=format(game.time);$('speed').textContent=String(Math.round(p.speed*.24));
  $('nitro-amount').textContent=Math.floor(p.nitro)+'%';$('nitro-fill').style.width=p.nitro+'%';document.querySelector('.nitro-track').setAttribute('aria-valuenow',String(Math.floor(p.nitro)));
  $('nitro').disabled=!playing||paused||p.nitro<RULES.nitroCost||p.boostLeft>0||p.offroad||p.finishTime!==null;
  $('drift').disabled=!playing||paused||p.finishTime!==null;
  $('drift-hint').textContent=p.drifting?'Drifting '+p.driftCharge.toFixed(1)+'s · release for turbo':p.offroad?'Grass slows you down':p.boostLeft>0?'NITRO BOOST!':'Drift to refill · Space to boost';
  $('pause').disabled=game.phase==='ready'||game.phase==='ended';
  canvas.setAttribute('aria-label','Slime Rally — '+game.phase+(paused?' paused':'')+(view.active?' — spectating '+target.name:'')+' — position '+place+' of '+game.players.length+' — lap '+p.lap+' of '+game.laps+' — speed '+Math.round(p.speed*.24)+' — nitro '+Math.floor(p.nitro)+' percent — '+(p.drifting?'drifting '+p.driftCharge.toFixed(1)+' seconds — ':'')+(p.boostLeft>0?'nitro active — ':'')+'collisions '+p.hitSerial+' — checkpoint '+p.checkpoint+' of '+RULES.gates*game.laps+' — '+(p.offroad?'on grass':'on track')+(remaining!==null?' — results in '+remaining.toFixed(1)+' seconds':'')+' — time '+format(game.time));
  if(!paused&&game.phase==='countdown'){
    const n=Math.max(1,Math.ceil(-game.time));if(n!==lastCount){lastCount=n;tone(350+(3-n)*120,350+(3-n)*120,.13,.035,'square');}
  }else if(lastCount){lastCount=0;tone(700,1200,.2,.04);}
  if(p.hitSerial!==lastHit){lastHit=p.hitSerial;tone(170,45,.16,.055,'square');}
  if(p.driftAwardAt!==undefined&&p.driftAwardAt!==lastAward){lastAward=p.driftAwardAt;tone(1000,1600,.17,.035);}
}
function frame(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;
  if(!paused&&!portrait.matches){acc+=dt;while(acc>=1/60){const phase=game.phase;step(game,1/60,{me:input()});acc-=1/60;if(phase!=='ended'&&game.phase==='ended')results();}}else acc=0;
  const view=syncSpectator();drivingSound.update(game,game.players[0],sound&&!paused&&!portrait.matches&&!document.hidden);syncMusic();
  renderer.draw(game,'me',now/1000,view.target.id);uiClock+=dt;if(uiClock>.08){update();uiClock=0;}requestAnimationFrame(frame);
}
update();requestAnimationFrame(frame);
