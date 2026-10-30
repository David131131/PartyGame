/* The clips are recorded from the production engines by scripts/introCapture.js. */
export const INTRO_DURATION=5000;
export const GAME_INTROS={
  skywalker:{name:'SKYWALKER',goal:'Keep moving. Keep your sky.',bullets:['WASD / stick: move · SPACE: jump.','Tiles vanish 1 second after you touch them.','Stay on solid ground. The last slime wins.']},
  potato:{name:'HOT POTATO',goal:'Pass the bomb. Beat the clock.',bullets:['Move beside a slime and press E to pass.','SHIFT: 2 dashes per bomb · F: bomb-only tunnels.','Passes lock for 1.5s. Holding it at zero means out.']},
  colorrush:{name:'COLOR RUSH',goal:'Find the color. Claim your tile.',bullets:['Reach the called color within 3 seconds.','Wrong tiles fall. One slime per tile — no sharing.','More colors, fewer safe tiles. Survive 15 rounds.']},
  coin:{name:'COIN DASH',goal:'Collect. Return. Cash in.',bullets:['Collect coins; heavier pockets slow you down.','Return to the shared BANK and stay for 1.5s.','SHIFT: ram rivals. Hits spill coins and stop deposits.','Bank 80 first, or lead after 5 minutes.']},
  laser:{name:'LASER HOP',goal:'Read the rhythm. Time your leap.',bullets:['SPACE / JUMP: leap over the pink lasers.','Random singles and doubles — one well-timed hop clears a pair.','Stay in your lane. Waves get faster; the last slime wins.']},
  rally:{name:'SLIME RALLY',goal:'Drift the bend. Boost the straight.',bullets:['Auto accelerate · A/D / stick: steer.','Hold SHIFT to drift; release for a mini turbo.','SPACE: nitro · S: brake · R: recover.','Race 2 laps. First finish starts a 10s final sprint.']},
  sumo:{name:'SLIME SUMO',goal:'Big charge. Bigger bonk.',bullets:['WASD / stick: move and face your target.','Hold SHIFT to charge, release to ram forward.','A missed charge leaves you sliding. Watch the edge!','The ring shrinks. Last slime standing wins.']},
  scramble:{name:'SLIME SCRAMBLE',goal:'Jump the traps. Save your progress.',bullets:['W / stick up: forward · A/D: strafe · SPACE: jump.','Reach flags to save. Falls return to your last flag.','F: help at a bell · R: retry your saved flag.','First finish starts 20 seconds until results.']}
};
export function introMedia(id){return GAME_INTROS[id]?{src:`/intro/${id}-v1.mp4`,poster:`/intro/${id}-v1.webp`}:null;}
export function introRemaining({mode,phase,intros,holdUntil=0,now=0}){
  return phase==='countdown'&&(mode==='practice'||mode==='online'&&intros)?Math.max(0,Math.min(INTRO_DURATION,holdUntil-now)):0;
}
const warmed=new Map();
export function preloadGameIntros(ids){
  for(const id of new Set(ids)){
    const media=introMedia(id);if(!media||warmed.has(id))continue;
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=media.src;v.load();warmed.set(id,v);
  }
}
export function releaseIntroPreloads(){for(const v of warmed.values()){v.pause();v.removeAttribute('src');v.load();}warmed.clear();}
const markup=`<section class="intro-card" aria-labelledby="intro-game">
  <div class="intro-heading"><span class="intro-kicker">HOW TO PLAY</span><span class="intro-ready" data-intro-time>GET READY</span></div>
  <div class="intro-columns"><div class="intro-rules"><h2 id="intro-game" data-intro-title></h2><p class="intro-goal" data-intro-goal></p><ul id="intro-text" data-intro-rules></ul></div>
  <figure class="intro-demo"><div class="intro-film"><video data-intro-video muted autoplay loop playsinline preload="auto" disablepictureinpicture controlslist="nodownload noremoteplayback" aria-label="Gameplay demonstration"></video><button class="intro-play" data-intro-play type="button" hidden>▶ PLAY VIDEO</button></div><figcaption><span class="intro-live-dot" aria-hidden="true"></span>5s GAMEPLAY<span>SAME GAME. REAL PLAY.</span></figcaption></figure></div>
  <div class="intro-progress" aria-hidden="true"><i data-intro-progress></i></div>
  <div class="intro-confirm-row" data-intro-footer hidden><div><strong data-intro-status role="status"></strong><span data-intro-help></span></div><button class="intro-confirm" data-intro-confirm type="button" hidden>READY ↗</button></div>
  <div class="intro-roster" data-intro-roster aria-label="Introduction readiness" hidden></div><p class="intro-error" data-intro-error role="alert" hidden></p>
</section>`;
/* Gated intros keep looping until the server releases the whole room. Legacy
   timed previews remain available for the local footage inspection tool. */
export function createGameIntro(root,{clock=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout,doc=root.ownerDocument}={}){
  root.innerHTML=markup;
  const find=name=>root.querySelector(`[data-intro-${name}]`),video=find('video'),play=find('play'),confirm=find('confirm');
  let activeKey=null,activeId=null,deadline=0,timer=0,destroyed=false,gate=null,remoteLeft=0,watched=0,lastTick=clock(),pending=false,submitted=false,error='',rosterSignature='';
  function hide(){cancel(timer);timer=0;activeKey=null;activeId=null;root.hidden=true;video.pause();play.hidden=true;gate=null;}
  function watchTick(){const now=clock();if(gate&&!doc.hidden&&!video.paused&&video.readyState>=2)watched+=Math.max(0,Math.min(500,now-lastTick));lastTick=now;}
  function watchLeft(){return Math.max(remoteLeft,INTRO_DURATION-watched,0);}
  function seek(){if(gate)return;const elapsed=Math.max(0,(INTRO_DURATION-(deadline-clock()))/1000);if(Number.isFinite(video.duration)&&video.duration>0)video.currentTime=elapsed%video.duration;}
  function resume(){
    if(root.hidden||doc.hidden||destroyed)return;
    if(!gate&&deadline<=clock()){hide();return;}
    seek();video.muted=true;const key=activeKey,attempt=video.play();
    attempt?.then(()=>{if(key===activeKey)play.hidden=true;},()=>{if(key===activeKey&&!root.hidden)play.hidden=false;});
  }
  function renderGate(){
    if(!gate)return;
    const left=watchLeft(),readyIds=gate.readyIds||[],players=gate.players||[],selfReady=submitted||readyIds.includes(gate.selfId),count=players.filter(p=>readyIds.includes(p.id)).length;
    find('footer').hidden=false;find('time').textContent=left>0?'WATCH '+Math.ceil(left/1000)+'s':'GET READY';
    find('status').textContent=left>0?'WATCH THE GAMEPLAY FIRST':count+' / '+players.length+' READY';
    find('help').textContent=left>0?'READY unlocks after 5 seconds of gameplay.':selfReady?'You’re ready. Waiting for the other players…':'Press READY when you understand the game.';
    confirm.hidden=left>0;confirm.disabled=left>0||pending||selfReady;confirm.textContent=pending?'SENDING…':selfReady?'✓ READY':'READY ↗';
    find('progress').style.width=(Math.max(0,1-left/INTRO_DURATION)*100)+'%';
    find('error').hidden=!error;find('error').textContent=error;
    const signature=players.map(p=>p.id+':'+p.name+':'+readyIds.includes(p.id)).join('|');
    find('roster').hidden=players.length<2;
    if(signature!==rosterSignature){rosterSignature=signature;find('roster').replaceChildren(...players.map(p=>{const chip=doc.createElement('span'),ready=readyIds.includes(p.id);chip.className=ready?'is-ready':'';chip.textContent=(ready?'✓ ':'○ ')+p.name;return chip;}));}
  }
  async function ready(){
    watchTick();if(!gate||watchLeft()>0||pending||submitted||gate.readyIds?.includes(gate.selfId))return;
    const key=activeKey,callback=gate.onReady;pending=true;error='';renderGate();
    try{await callback?.();if(key===activeKey){submitted=true;pending=false;renderGate();}}
    catch(e){if(key===activeKey){pending=false;error=e.message||'Could not get ready. Please try again.';renderGate();}}
  }
  video.addEventListener('loadedmetadata',seek);play.addEventListener('click',resume);confirm.addEventListener('click',ready);
  function visibility(){lastTick=clock();if(doc.hidden)video.pause();else resume();}
  doc.addEventListener('visibilitychange',visibility);
  function sync(id,remaining,key=id,readiness=null){
    const info=GAME_INTROS[id];
    if(destroyed||!info||!readiness&&remaining<=0){if(activeKey!==null)hide();return;}
    const fresh=activeKey!==key||activeId!==id||root.hidden;
    if(!fresh)watchTick();gate=readiness;remoteLeft=Math.max(0,remaining);cancel(timer);timer=0;
    if(!gate){deadline=clock()+Math.min(INTRO_DURATION,remaining);timer=schedule(hide,Math.max(0,deadline-clock()));find('time').textContent='STARTING IN '+Math.ceil(remaining/1000)+'s';find('progress').style.width=(remaining/INTRO_DURATION*100)+'%';}
    if(fresh){
      video.pause();activeKey=key;activeId=id;root.hidden=false;root.classList.remove('out');watched=0;lastTick=clock();pending=false;submitted=false;error='';rosterSignature='';
      find('title').textContent=info.name;find('goal').textContent=info.goal;
      find('rules').replaceChildren(...info.bullets.map(text=>{const li=doc.createElement('li');li.textContent=text;return li;}));
      const media=introMedia(id);video.poster=media.poster;video.setAttribute('aria-label',info.name+' — 5 second gameplay demonstration');
      if(video.getAttribute('src')!==media.src){video.src=media.src;video.load();}else if(gate)video.currentTime=0;else seek();
      resume();
    }
    find('footer').hidden=find('roster').hidden=find('error').hidden=!gate;
    if(gate)renderGate();
  }
  hide();
  return {sync,hide,get active(){return activeKey!==null;},get readyAllowed(){return !!gate&&watchLeft()<=0;},destroy(){hide();destroyed=true;doc.removeEventListener('visibilitychange',visibility);video.removeEventListener('loadedmetadata',seek);play.removeEventListener('click',resume);confirm.removeEventListener('click',ready);video.removeAttribute('src');video.load();}};
}
