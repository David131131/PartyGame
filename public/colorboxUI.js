export function createColorboxUI({root,palette,onSubmit}){
 let code=[null,null,null,null],guess=[null,null,null,null],activeSlot=0,paletteOpen=false,lastSignature='',state=null;
 const reset=()=>{code=[null,null,null,null];guess=[null,null,null,null];activeSlot=0;paletteOpen=false;lastSignature='';};
 const draft=()=>state?.g.phase==='setup'?code:guess;
 function chooseColor(color){
  if(!state?.editable)return;const values=draft();
  if(values.some((value,index)=>value===color&&index!==activeSlot))return;
  values[activeSlot]=color;activeSlot=(activeSlot+1)%4;paletteOpen=false;lastSignature='';render(state.g,state.gameId,state.me);
 }
 function canConfirm(){if(!state?.editable)return false;const values=draft();return values.every(Number.isInteger)&&new Set(values).size===4;}
 function confirm(){if(!canConfirm())return false;const phase=state.g.phase;onSubmit(phase==="setup"?{colorSetup:{code:[...code]}}:{colorGuess:[...guess]});if(phase==="guess"){guess=[null,null,null,null];activeSlot=0;}paletteOpen=false;lastSignature="";return true;}
 function selectSlot(pos){if(!state?.editable||!Number.isInteger(pos)||pos<0||pos>3)return false;activeSlot=pos;paletteOpen=true;lastSignature="";render(state.g,state.gameId,state.me);return true;}
 function render(g,gameId,me){
  root.hidden=gameId!=='colorbox';if(root.hidden){state=null;return;}
  if(!['setup','guess','ended'].includes(g.phase)){
   root.innerHTML='<div class="cb-head"><span class="cb-kicker">CODEBREAKER</span><span class="cb-phase">GET READY</span></div><p class="cb-copy">One setter hides a four-color code. Guessers share every clue.</p>';
   state={g,gameId,me,editable:false};lastSignature='';return;
  }
  const setter=g.players[g.setter],isSetter=setter?.id===me,isGuesser=g.players[g.currentGuesser]?.id===me;
  const editable=(g.phase==='setup'&&isSetter)||(g.phase==='guess'&&isGuesser),showOwnCode=g.phase==='guess'&&isSetter,values=g.phase==='setup'?code:(g.phase==='ended'||showOwnCode)?(g.code||[]):guess;
  const title=g.phase==='ended'?g.message:g.phase==='setup'?(isSetter?'Set the secret code':'Waiting for '+(setter?.name||'the setter')):showOwnCode?'Your secret code is set':(isGuesser?'Your turn to guess':(g.players[g.currentGuesser]?.name||'A player')+' is guessing');
  state={g,gameId,me,editable};
  const signature=[g.phase,g.round,g.turn,g.currentGuesser,g.history?.length,values.join(','),activeSlot,paletteOpen,title].join('|');
  if(signature===lastSignature)return;lastSignature=signature;
  root.innerHTML='<div class="cb-head"><span class="cb-kicker">CODEBREAKER</span><span class="cb-phase"></span></div><strong class="cb-title"></strong><p class="cb-copy"></p><span class="cb-step">STEP 1 · SELECT A SLOT</span><div class="cb-slots"></div><button class="cb-clear" type="button">CLEAR SELECTED SLOT</button><div class="cb-shortcuts"></div><div class="cb-confirm-hint"></div><div class="guess-history"><b>PUBLIC GUESS HISTORY</b><div class="guess-history-list"></div></div><div class="cb-picker" hidden><button class="cb-backdrop" type="button" aria-label="Close color palette"></button><section class="cb-palette-card" role="dialog" aria-modal="true" aria-label="Choose a color"><div class="cb-palette-head"><strong>STEP 2 · CHOOSE A COLOR</strong><button class="cb-close" type="button" aria-label="Close color palette">×</button></div><div class="color-picker"></div><div class="cb-color-keys"><span><kbd>R</kbd> RED</span><span><kbd>B</kbd> BLUE</span><span><kbd>Y</kbd> YELLOW</span><span><kbd>G</kbd> GREEN</span><span><kbd>O</kbd> ORANGE</span><span><kbd>P</kbd> PURPLE</span></div><p>Click any color to place it in the selected slot.</p></section></div>';
  root.querySelector('.cb-phase').textContent=g.phase==='setup'?'CODE '+(g.settersCompleted+1)+' / '+g.players.length+' · SETUP':g.phase==='guess'?'CODE '+(g.settersCompleted+1)+' / '+g.players.length+' · GUESS '+g.round+'/8':'GAME COMPLETE';
  root.querySelector('.cb-title').textContent=title;
  root.querySelector('.cb-copy').textContent=editable?(g.phase==='setup'?'Select each slot and choose a unique color.':'Select each slot and choose a unique color for your guess.'):showOwnCode?'Your private secret remains visible while the other players guess. You do not guess your own code.':'Watch the shared deductions and clues.';
  const slots=root.querySelector('.cb-slots');
  for(let pos=0;pos<4;pos++){
   const b=document.createElement('button');b.type='button';b.className='code-slot'+(activeSlot===pos&&editable?' active-slot':'');b.disabled=!editable;b.setAttribute('aria-label','Slot '+(pos+1)+(Number.isInteger(values[pos])?' selected':' empty'));
   const disc=document.createElement('span');disc.className='slot-disc';disc.style.setProperty('--slot-color',Number.isInteger(values[pos])?palette[values[pos]]:'#aaa6b7');disc.textContent=String(pos+1);b.append(disc);
   const label=document.createElement('small');label.textContent='KEY '+(pos+1);b.append(label);b.title='Select slot '+(pos+1)+' · Shortcut '+(pos+1);
   b.onclick=()=>selectSlot(pos);slots.append(b);
  }
  const step=root.querySelector('.cb-step');step.hidden=!editable;step.textContent=g.phase==='setup'?'STEP 1 · SELECT A SECRET-CODE SLOT':'STEP 1 · SELECT A GUESS SLOT';
  const clear=root.querySelector('.cb-clear');clear.hidden=!editable;clear.onclick=()=>{values[activeSlot]=null;paletteOpen=true;lastSignature='';render(g,gameId,me);};
  const picker=root.querySelector('.cb-picker');picker.hidden=!paletteOpen||!editable;
  const colors=root.querySelector('.color-picker');
  if(paletteOpen&&editable)for(let color=0;color<palette.length;color++){
   const b=document.createElement('button');b.type='button';b.className='palette-choice';b.style.setProperty('--choice-color',palette[color]);b.title=['Red','Blue','Yellow','Green','Orange','Purple'][color];b.setAttribute('aria-label',b.title);b.disabled=values.some((value,index)=>value===color&&index!==activeSlot);b.onclick=()=>chooseColor(color);colors.append(b);
  }
  const close=()=>{paletteOpen=false;lastSignature='';render(g,gameId,me);};
  picker.querySelector('.cb-backdrop').onclick=close;picker.querySelector('.cb-close').onclick=close;
  const shortcuts=root.querySelector('.cb-shortcuts');shortcuts.textContent=editable?'SHORTCUTS  1–4 SELECT SLOT · R / B / Y / G / O / P PICK COLOR · ENTER SUBMIT · ESC CLOSE':showOwnCode?'SETTER VIEW · THE OTHER PLAYERS GUESS THIS CODE.':'Use each public Correct count to reason together.';
  const complete=editable&&values.every(Number.isInteger)&&new Set(values).size===4;
  const confirmHint=root.querySelector('.cb-confirm-hint');confirmHint.textContent=!editable?(g.phase==='ended'?'ROUND COMPLETE':'WAIT FOR YOUR TURN'):complete?'READY · USE CONFIRM BUTTON':'SELECT FOUR UNIQUE COLORS TO ENABLE CONFIRM';

  const history=root.querySelector('.guess-history-list');
  const visibleCodeRound=(g.phase==='transition'||g.phase==='ended')?g.settersCompleted:g.settersCompleted+1;
  for(const row of(g.history||[]).filter(row=>row.codeRound===visibleCodeRound).slice().reverse()){
   const item=document.createElement('div');item.className='guess-history-row';const label=document.createElement('span');label.className='guess-player';label.textContent='#'+row.round+'.'+row.turn+' · '+row.playerName;
   const beads=document.createElement('span');beads.className='guess-beads';row.guess.forEach(n=>{const bead=document.createElement('i');bead.style.setProperty('--bead',palette[n]);bead.title=['Red','Blue','Yellow','Green','Orange','Purple'][n];beads.append(bead);});
   const result=document.createElement('b');result.textContent='Correct: '+row.correct;item.append(label,beads,result);history.append(item);
  }
  if(g.phase==='ended'){root.querySelector('.cb-copy').textContent='The secret code is revealed above. Review every public clue and the final scores.';clear.hidden=true;slots.classList.add('revealed');}
 }
 window.addEventListener('keydown',e=>{
  if(root.hidden||!state?.editable||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
  const digit=(e.code.match(/^Digit([1-4])$/)?.[1]||(/^[1-4]$/.test(e.key)?e.key:null)),key=e.key.toLowerCase();
  if(e.key==='Escape'&&paletteOpen){paletteOpen=false;lastSignature='';render(state.g,state.gameId,state.me);e.preventDefault();e.stopImmediatePropagation();return;}
  if(digit){activeSlot=Number(digit)-1;paletteOpen=true;lastSignature='';render(state.g,state.gameId,state.me);e.preventDefault();e.stopImmediatePropagation();return;}
  const color={r:0,b:1,y:2,g:3,o:4,p:5}[key];
  if(color!==undefined){chooseColor(color);e.preventDefault();e.stopImmediatePropagation();return;}
  if(e.key==='Enter'&&canConfirm()){confirm();e.preventDefault();e.stopImmediatePropagation();}
 },true);
 return{render,reset,selectSlot,confirm,canConfirm,getDraft:()=>state?.g.phase==='setup'&&state.editable?code.slice():null};
}
