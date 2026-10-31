import {placeLabel,formatPoints} from './scoring.js';
import {createGame,createPlayer,start,step,standings,spectatorView,finishRemaining,cameraInput,assistInteraction,CHECKPOINTS,COLORS} from './scramble.js';
import {STAGES} from './scrambleCourse.js';
import {Renderer} from './scrambleRenderer.js';
import {createJoystick} from './joystick.js';
import {preparePartyUI} from './partyUI.js';
import {HATS} from './engine.js';
import {ScrambleSound} from './scrambleAudio.js';
import {ScrambleMusic} from './scrambleMusic.js';
import {createGameIntro,preloadGameIntros,releaseIntroPreloads} from './gameIntro.js';
const $=id=>document.getElementById(id),canvas=$('scramble'),renderer=new Renderer(canvas),stick=createJoystick($('scramble-stick'));
preparePartyUI();
const gameIntro=createGameIntro($('scramble-guide'));preloadGameIntros(['scramble']);
let name='Player 1',color=0,hat=0;
try{name=sessionStorage.getItem('partygame-name')||name;color=Number(sessionStorage.getItem('partygame-color'))||0;hat=Number(sessionStorage.getItem('partygame-hat'))||0;}catch{}
color=Math.max(0,Math.min(7,color));if(!HATS.includes(hat))hat=0;
const count=Number(new URLSearchParams(location.search).get('players'));if(Number.isInteger(count)&&count>=2&&count<=8)$('player-count').value=String(count);
const roster=()=>[createPlayer('me',name,false,color,hat),...['Mochi','Nova','Pixel','Pip','Luna','Boba','Kiwi'].slice(0,Number($('player-count').value)-1).map((name,i)=>createPlayer('bot'+i,name,true,(color+i+1)%COLORS.length))];
const audio=new ScrambleSound();
const music=new ScrambleMusic($('scramble-bgm'));
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>music.retry());
let game=createGame(roster()),paused=false,sound=true,last=performance.now(),acc=0,uiTime=0,watching=false,followId=null,cancel=false,touchJump=false,pendingJump=false,pendingReset=false,pendingHelp=false,shownResults=false;
const keys=new Set(),portrait=matchMedia('(orientation:portrait)'),format=t=>{t=Math.max(0,t);return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');};
function focus(){canvas.focus({preventScroll:true});}
function clear(){keys.clear();stick.reset();touchJump=pendingJump=pendingReset=pendingHelp=false;cancel=true;$('jump').classList.remove('held');}
function view(){const v=spectatorView(game,'me',followId);if(v.active!==watching){watching=v.active;clear();}followId=v.active?v.target.id:null;return v;}
function cycle(direction){if(!watching||paused)return;followId=spectatorView(game,'me',followId,direction).target.id;focus();update();}
$('spectate-prev').onclick=()=>cycle(-1);$('spectate-next').onclick=()=>cycle(1);
function begin(){
  if(game.phase!=='ready'){
    gameIntro.hide();music.stop(true);clear();audio.stop();audio.history=null;game=createGame(roster());paused=false;acc=0;shownResults=false;watching=false;followId=null;
    $('scramble-overlay').hidden=false;$('card-title').textContent='Slime Scramble';$('roster-pick').hidden=false;$('results').hidden=true;$('restart').hidden=true;update();return;
  }
  if(!gameIntro.readyAllowed)return;
  gameIntro.hide();music.stop(true);clear();cancel=false;game=createGame(roster());start(game);paused=false;acc=0;shownResults=false;watching=false;followId=null;
  audio.stop();audio.history=null;audio.unlock();audio.update(game,'me');$('scramble-overlay').hidden=true;$('pause').textContent='Ⅱ PAUSE';$('pause').setAttribute('aria-label','Pause game');focus();update();
}
function pause(){
  if(game.phase==='ready'||game.phase==='ended')return;paused=!paused;music.sync(game.phase==='playing'&&!paused&&!portrait.matches&&!document.hidden,game);clear();acc=0;audio.stop();audio.sync(game,'me');if(!paused)audio.unlock();$('scramble-overlay').hidden=!paused;
  $('pause').textContent=paused?'▶ RESUME':'Ⅱ PAUSE';$('pause').setAttribute('aria-label',paused?'Resume game':'Pause game');
  if(paused){$('card-eyebrow').textContent='YOUR FLAG IS WAITING';$('card-title').textContent='A little breather';$('card-description').textContent='Your checkpoint and trap timing are safe.';gameIntro.hide();$('roster-pick').hidden=true;$('results').hidden=true;$('restart').hidden=false;$('card-note').textContent='P / Esc to resume';$('scramble-action').textContent='BACK TO THE COURSE ↗';$('scramble-action').focus();}else focus();
  update();
}
$('scramble-action').onclick=()=>paused?pause():begin();$('restart').onclick=begin;$('pause').onclick=pause;
$('sound').onclick=()=>{sound=!sound;audio.setEnabled(sound,game,'me');$('sound').textContent='SFX '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'Disable sound effects':'Enable sound effects');focus();};
$('player-count').onchange=()=>{if(game.phase==='ready'){game=createGame(roster());update();}};
const jump=$('jump');jump.addEventListener('pointerdown',e=>{if(jump.disabled)return;e.preventDefault();jump.setPointerCapture(e.pointerId);touchJump=pendingJump=true;jump.classList.add('held');});
jump.addEventListener('pointerup',e=>{e.preventDefault();touchJump=false;jump.classList.remove('held');focus();});
for(const type of ['pointercancel','lostpointercapture'])jump.addEventListener(type,()=>{if(touchJump){touchJump=pendingJump=false;cancel=true;}jump.classList.remove('held');});
jump.addEventListener('contextmenu',e=>e.preventDefault());$('reset').onclick=()=>{if(!paused){pendingReset=true;focus();}};
$('help').onclick=()=>{if(!paused){pendingHelp=true;focus();}};
const controls=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyR','KeyF']);
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||portrait.matches)return;
  if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return;}
  if(watching&&['KeyQ','KeyE','ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){e.preventDefault();if(!e.repeat)cycle(['KeyQ','ArrowLeft','KeyA'].includes(e.code)?-1:1);return;}
  if(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)return;
  if(controls.has(e.code)){e.preventDefault();if(e.code==='KeyR'){if(!e.repeat)pendingReset=true;}else if(e.code==='KeyF'){if(!e.repeat)pendingHelp=true;}else{keys.add(e.code);if(e.code==='Space'&&!e.repeat)pendingJump=true;}}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{clear();audio.stop();if(!paused)pause();});
window.addEventListener('pagehide',()=>{music.stop(true);gameIntro.destroy();releaseIntroPreloads();audio.dispose();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(!paused)pause();}});
function orient(){const locked=portrait.matches;$('rotate').hidden=!locked;document.querySelector('.scramble-shell').inert=locked;clear();if(locked&&!paused)pause();}
portrait.addEventListener('change',orient);orient();
function input(){
  const move=stick.read(),keyboard={x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))};
  return {...cameraInput(move.x||move.y?move:keyboard),jump:!watching&&(pendingJump||touchJump||keys.has('Space')),reset:!watching&&pendingReset,interact:!watching&&pendingHelp,cancel};
}
function results(){
  music.stop(true);shownResults=true;clear();const list=standings(game),p=game.players[0],place=p.place;
  $('scramble-overlay').hidden=false;$('card-eyebrow').textContent='CLOUDTOP TRIALS · RUN COMPLETE';$('card-title').textContent=p.tied&&place===1?'Shared first place!':place===1?'Top of the clouds!':'What a scramble!';
  $('card-description').textContent='You placed '+placeLabel(place,p.tied)+' / '+game.players.length+' · '+(p.finishTime!==null?'Finished in '+p.finishTime.toFixed(1)+'s':'Reached trial '+Math.min(4,p.checkpoint+1))+' · '+p.deaths+' retr'+(p.deaths===1?'y':'ies');
  gameIntro.hide();$('roster-pick').hidden=false;$('results').hidden=false;$('restart').hidden=true;$('scramble-action').textContent='SCRAMBLE AGAIN ↗';$('card-note').textContent='Finish order first. Unfinished runners rank by checkpoint and current progress.';
  $('results').replaceChildren(...list.map((p,i)=>{const li=document.createElement('li');if(p.id==='me')li.className='is-you';const n=document.createElement('b'),name=document.createElement('span'),info=document.createElement('small');n.textContent=placeLabel(p.place,p.tied);name.textContent=p.name+(p.id==='me'?' · YOU':'');info.textContent='+'+formatPoints(p.roundPoints)+' pts · '+(p.finishTime!==null?p.finishTime.toFixed(1)+'s':'TRIAL '+Math.min(4,p.checkpoint+1));li.append(n,name,info);return li;}));$('scramble-action').focus();
}
function update(){
  $('scramble-action').hidden=game.phase==='ready';
  if(game.phase==='ready')gameIntro.sync('scramble',0,'scramble-ready',{players:game.players,selfId:'me',readyIds:game.players.filter(p=>p.id!=='me').map(p=>p.id),onReady:begin});
  const p=game.players[0],v=view(),playing=game.phase==='playing',left=finishRemaining(game),observing=v.active;
  $('scramble-clock').textContent=format(Math.ceil(left??Math.max(0,game.duration-Math.max(0,game.time))));$('stage-label').textContent=p.finishTime!==null?'FINISHED!':'TRIAL '+Math.min(4,p.checkpoint+1)+' / 4';
  $('finish-window').hidden=!playing||left===null;$('finish-countdown').textContent=(left??20).toFixed(1)+'s';
  $('playing-controls').hidden=observing;$('spectator-controls').hidden=!observing;$('spectator-name').textContent=v.target.name;$('spectator-status').textContent='TRIAL '+Math.min(4,v.target.checkpoint+1)+' / 4 · '+v.target.deaths+' RETRIES';
  for(const id of ['spectate-prev','spectate-next'])$(id).disabled=paused||!observing||v.candidates.length<2;
  $('trial-name').textContent=STAGES[Math.min(3,p.checkpoint)];$('checkpoint-label').textContent=p.checkpoint===0?'START':'FLAG '+Math.min(3,p.checkpoint)+' SAVED';
  const percent=Math.floor(p.progress/4*100);$('course-fill').style.width=percent+'%';document.querySelector('[aria-label="Course progress"]').setAttribute('aria-valuenow',String(percent));
  $('run-status').textContent=p.status==='falling'?'Quick respawn at '+CHECKPOINTS[p.checkpoint].name:p.finishTime!==null?'FINISHED!':p.deaths+' retr'+(p.deaths===1?'y':'ies')+' · SPACE to jump · R to respawn';
  jump.disabled=!playing||paused||p.status!=='running';$('reset').disabled=jump.disabled;jump.querySelector('strong').textContent=p.status==='falling'?'RESPAWNING':p.grounded?'JUMP':'AIRBORNE';$('pause').disabled=game.phase==='ready'||game.phase==='ended';
  const bell=assistInteraction(game,p);$('help').disabled=!playing||paused||!bell?.ready;$('help').querySelector('strong').textContent=bell&&!bell.ready?Math.ceil(bell.remaining)+'s':'HELP';$('help').querySelector('small').textContent=bell?'F · HELP BACK':'F · AT FLAGS';
  $('help').setAttribute('aria-label',bell?(bell.ready?'Ring help bell: open previous trial for 2.2 seconds':'Help bell recharging '+Math.ceil(bell.remaining)+' seconds'):'Help bell: reach a checkpoint flag');
  canvas.setAttribute('aria-label','Slime Scramble — third-person chase camera — '+game.phase+(paused?' paused':'')+' — '+(observing?'spectating '+v.target.name:p.status)+' — trial '+Math.min(4,p.checkpoint+1)+' of 4 — checkpoint '+p.checkpoint+' — retries '+p.deaths+' — position '+p.x.toFixed(2)+', '+p.y.toFixed(2)+' — height '+p.z.toFixed(2)+' — jumps '+p.jumpSerial+' — hits '+p.hitSerial+' — respawns '+p.respawnSerial+' — time '+Math.max(0,game.time).toFixed(1)+' — W forward, A/D strafe, S back, Space jump, R respawn at last flag');
}
function frame(now){
  const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
  if(!paused&&!portrait.matches){acc+=dt;while(acc>=1/60){step(game,1/60,{me:input()});cancel=pendingJump=pendingReset=pendingHelp=false;acc-=1/60;}audio.update(game,'me');}else acc=0;
  music.sync(game.phase==='playing'&&!paused&&!portrait.matches&&!document.hidden,game);
  const v=view();renderer.draw(game,'me',now/1000,v.active?v.target.id:null);
  if(game.phase==='ended'&&!shownResults)results();uiTime+=dt;if(uiTime>.06){update();uiTime=0;}requestAnimationFrame(frame);
}
update();requestAnimationFrame(frame);
