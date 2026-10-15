import {createGame,createPlayer,step,COLORS,RULES} from './engine.js';
import {Renderer} from './renderer.js';
const $=id=>document.getElementById(id),canvas=$('game'),renderer=new Renderer(canvas);
// Keep touch controls immediately below the arena, before the lobby on narrow screens.
document.querySelector('.arena-panel').after(document.querySelector('.touch-controls'));
let mode='preview',game,room=null,connection=null,keys=new Set(),last=performance.now(),acc=0,sendBusy=false,jumpQueued=false,lastPhase='',lastAlive=4,sound=false,audio;
const previewPlayers=()=>[createPlayer('me',$('nickname').value||'Player 1'),...['Mochi','Nova','Pixel'].map((n,i)=>createPlayer('bot'+i,n,true))];
function resetPreview(){game=createGame(previewPlayers());game.phase='preview';game.time=0;mode='preview';lastPhase='';$('setup').hidden=false;$('practice-ui').hidden=true;$('room-ui').hidden=true;$('end-screen').hidden=true;$('session-title').textContent='准备好起跳了吗？';$('session-subtitle').textContent='先和 3 位练习机器人来一局。';$('mode-label').textContent='浮空花园';$('phase-label').textContent='等待出发';$('message').textContent='';}
resetPreview();
function beep(hz=440,duration=.07){if(!sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),gain=audio.createGain();o.type='square';o.frequency.value=hz;gain.gain.setValueAtTime(.025,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent='音效 '+(sound?'ON':'OFF');$('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');beep();};
function focusArena(){keys.clear();jumpQueued=false;canvas.focus({preventScroll:true});}
function practice(){mode='practice';game=createGame(previewPlayers());lastPhase='';$('setup').hidden=true;$('room-ui').hidden=true;$('practice-ui').hidden=false;$('end-screen').hidden=true;$('session-title').textContent='练习场已就绪';$('session-subtitle').textContent='你 + 3 位机器人 · 120 秒生存赛';$('message').textContent='';$('mode-label').textContent='单人练习';focusArena();beep(660);}
$('practice').onclick=practice;$('quit-practice').onclick=()=>{resetPreview();focusArena();};
async function request(action,data={}){const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,token:room?.token})});let result;try{result=await res.json();}catch{throw new Error('服务器连接失败。');}if(!res.ok)throw new Error(result.error||'请求失败');return result;}
function showMessage(text){$('message').textContent=text;}
async function enterRoom(action){
  if(action==='join'&&!/^[A-F0-9]{6}$/i.test($('room-code').value.trim()))return showMessage('请输入 6 位房间码。');
  $('create').disabled=$('join').disabled=true;
  try{
    const result=await request(action,{name:$('nickname').value,code:$('room-code').value.trim()});room=result;mode='online';game=null;lastPhase='';
    $('setup').hidden=true;$('practice-ui').hidden=true;$('room-ui').hidden=false;$('end-screen').hidden=true;$('room-number').textContent=room.code;$('session-title').textContent='好友集合中';$('session-subtitle').textContent='在同一服务器打开游戏，输入房间码。';$('mode-label').textContent='多人房间';showMessage('');
    connection=new EventSource('/events?token='+room.token);
    connection.onmessage=e=>{const data=JSON.parse(e.data);Object.assign(room,data);game=data.game;showMessage('');$('start').disabled=room.host!==room.id||room.players.length<2||(game&&game.phase!=='ended');$('start').textContent=room.host!==room.id?'等待房主开始':game&&game.phase!=='ended'?'对局进行中':room.players.length<2?'等待至少 2 位玩家':'开始对局 ↗';if(game&&game.phase==='countdown'){$('end-screen').hidden=true;$('session-title').textContent='SkyWalker 对决';}};
    connection.onerror=()=>showMessage('连接中断，正在重连…');focusArena();
  }catch(e){showMessage(e.message);}finally{$('create').disabled=$('join').disabled=false;}
}
$('create').onclick=()=>enterRoom('create');$('join').onclick=()=>enterRoom('join');
$('start').onclick=async()=>{try{await request('start');focusArena();}catch(e){showMessage(e.message);}};
async function leaveRoom(){connection?.close();connection=null;try{await request('leave');}catch{}room=null;resetPreview();}
$('leave').onclick=leaveRoom;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room.code);showMessage('房间码已复制。');}catch{showMessage('房间码：'+room.code);}};
$('again').onclick=async()=>{if(mode==='practice')practice();else if(room?.host===room?.id){try{await request('start');$('end-screen').hidden=true;focusArena();}catch(e){showMessage(e.message);}}};
$('back').onclick=()=>{if(mode==='online')leaveRoom();else resetPreview();};
$('nickname').oninput=()=>{if(mode==='preview')game.players[0].name=$('nickname').value||'Player 1';};
function clearInput(){keys.clear();jumpQueued=false;}
const playKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;if(playKeys.includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
for(const button of document.querySelectorAll('[data-dir]')){const key={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'}[button.dataset.dir];button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);});for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>keys.delete(key));}
$('touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpQueued=true;});
function input(){return {x:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),y:Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),jump:jumpQueued};}
setInterval(async()=>{if(mode!=='online'||!room||sendBusy)return;sendBusy=true;const data=input();jumpQueued=false;try{await request('input',data);}catch(e){showMessage(e.message);if(e.message.includes('过期')){connection?.close();connection=null;room=null;resetPreview();showMessage(e.message);}}finally{sendBusy=false;}},50);
window.addEventListener('pagehide',()=>{if(room)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token:room.token})],{type:'application/json'}));});
function updateUI(g){
  const active=mode==='practice'||(mode==='online'&&game),playing=active&&g.phase==='playing',me=mode==='online'?room.id:'me',self=g.players.find(p=>p.id===me),alive=g.players.filter(p=>p.alive).length;
  const remaining=Math.max(0,Math.ceil(g.duration-Math.max(0,g.time)));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('alive').textContent=String(alive).padStart(2,'0')+' / '+g.players.length+' ALIVE';
  $('phase-label').textContent=active?{countdown:'准备起跑',playing:'对局进行中',ended:'本轮结束'}[g.phase]:'等待出发';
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
      $('result-title').textContent=draw?'本轮平局':win?'你是最后的 Walker！':'下次再跳远一点';
      $('result-detail').textContent=draw?'无人独占天空，再来一局决胜负。':'本轮获胜：'+(g.players.find(p=>p.id===g.winners[0])?.name||'')+' · 生存 '+Math.max(0,Math.floor(g.time))+' 秒';
      $('again').disabled=mode==='online'&&room.host!==room.id;$('again').textContent=$('again').disabled?'等待房主下一局':'再来一局 ↗';$('back').textContent=mode==='online'?'离开房间':'返回准备区';beep(win?1047:220,.25);
    }lastPhase=g.phase;
  }
  if(alive<lastAlive)beep(150,.12);lastAlive=alive;
}
let uiClock=0;
function frame(now){
  const dt=Math.min((now-last)/1000,.1);last=now;
  if(mode==='practice'){acc+=dt;while(acc>=1/60){const i=input();step(game,1/60,{me:i});if(game.phase==='playing')jumpQueued=false;acc-=1/60;}}
  let display=game;if(!display){display=createGame(room.players);display.phase='preview';display.time=0;}
  renderer.draw(display,mode==='online'?room.id:'me',now/1000,mode==='preview'||!game,mode==='online');
  uiClock+=dt;if(uiClock>.08){updateUI(display);uiClock=0;}requestAnimationFrame(frame);
}requestAnimationFrame(frame);
