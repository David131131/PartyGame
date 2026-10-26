export const PALETTE=['#ef4444','#2563eb','#facc15','#22c55e','#f97316','#a855f7'];
export const COLOR_NAMES=['RED','BLUE','YELLOW','GREEN','ORANGE','PURPLE'];
const CODE_LENGTH=4,MAX_ROUNDS=8,TRANSITION_SECONDS=3;
const validCode=code=>Array.isArray(code)&&code.length===CODE_LENGTH&&code.every(n=>Number.isInteger(n)&&n>=0&&n<PALETTE.length)&&new Set(code).size===CODE_LENGTH;
export function createPlayer(id,name,bot=false,color=0,hat=0){return{id,name,bot,color,hat,score:0};}
export function createGame(players,setter=0){
 return{players:players.map(p=>({...p,score:p.score||0})),phase:'countdown',time:-3,duration:600,round:1,rounds:0,turn:0,turnWait:0,phaseTime:0,setter:setter%players.length,settersCompleted:0,transitionLeft:0,roundNotice:null,code:null,history:[],currentGuesser:null,winner:null,winners:[],previousGuesser:null,message:'Get ready to set the code.'};
}
export function viewFor(g,id){const setterView=g.players[g.setter]?.id===id||g.phase==='ended';return{...g,code:setterView?g.code:null};}
function feedback(code,guess){const correct=guess.reduce((n,color,i)=>n+(color===code[i]?1:0),0);return{correct};}
function guessForBot(g){const codeRound=g.settersCompleted+1,candidates=[];for(let a=0;a<PALETTE.length;a++)for(let b=0;b<PALETTE.length;b++)for(let c=0;c<PALETTE.length;c++)for(let d=0;d<PALETTE.length;d++){const code=[a,b,c,d];if(new Set(code).size<CODE_LENGTH)continue;if(g.history.filter(row=>row.codeRound===codeRound).every(row=>feedback(code,row.guess).correct===row.correct))candidates.push(code);}return candidates[Math.floor(Math.random()*candidates.length)]||[0,1,2,3];}
function finish(g,winners,reason){g.phase='ended';g.winners=winners;g.winner=winners.length===1?winners[0]:null;g.message=reason;g.code=[...g.code];g.roundNotice=null;}
function startNextCode(g,result){
 const previousSetter=g.players[g.setter].name;
 g.settersCompleted++;
 const isFinal=g.settersCompleted>=g.players.length;
 const nextSetter=(g.setter+1)%g.players.length,nextSetterName=isFinal?'—':g.players[nextSetter].name;
 g.roundNotice={kind:result.kind,codeRound:g.settersCompleted,total:g.players.length,setterName:previousSetter,solverName:result.solverName||null,nextSetterName,points:5};
 g.phase='transition';g.transitionLeft=TRANSITION_SECONDS;
 if(!isFinal){g.setter=nextSetter;g.code=null;g.round=1;g.turn=0;g.turnWait=0;g.previousGuesser=null;g.currentGuesser=null;}
 g.message=result.kind==='cracked'?previousSetter+'’s code was cracked. Next setter: '+nextSetterName+'.':previousSetter+' kept the code secret for eight guesses. Next setter: '+nextSetterName+'.';
}
function startGuessing(g,code){g.code=[...code];g.phase='guess';g.round=1;g.turn=0;g.turnWait=0;g.currentGuesser=(g.setter+1)%g.players.length;g.message='Code '+(g.settersCompleted+1)+' of '+g.players.length+' is ready. '+g.players[g.currentGuesser].name+' guesses first.';}
export function step(g,dt,inputs={}){
 if(g.phase==='ended')return;
 g.time+=dt;
 if(g.phase==='countdown'){if(g.time>=0){g.phase='setup';g.message=g.players[g.setter].name+' is setting code 1 of '+g.players.length+'.';}return;}
 if(g.phase==='transition'){
  g.transitionLeft-=dt;
  if(g.transitionLeft<=0){
   if(g.settersCompleted>=g.players.length){
    const top=Math.max(...g.players.map(p=>p.score)),leaders=g.players.filter(p=>p.score===top),names=leaders.map(p=>p.name).join(' & ');
    finish(g,leaders.map(p=>p.id),leaders.length===1?'Everyone has set a code. '+names+' wins with '+top+' points.':'Everyone has set a code. The game is tied at '+top+' points between '+names+'.');
   }else{g.phase='setup';g.roundNotice=null;g.message=g.players[g.setter].name+' is setting code '+(g.settersCompleted+1)+' of '+g.players.length+'.';}
  }
  return;
 }
 const setter=g.players[g.setter];
 if(g.phase==='setup'){
  const setup=inputs[setter?.id]?.colorSetup;
  if(setter?.bot&&!g.code){const code=[...Array(PALETTE.length).keys()].sort(()=>Math.random()-.5).slice(0,CODE_LENGTH);startGuessing(g,code);return;}
  if(setup&&validCode(setup.code))startGuessing(g,setup.code);
  return;
 }
 if(g.phase!=='guess')return;
 g.turnWait+=dt;
 const guesser=g.players[g.currentGuesser];
 let guess=inputs[guesser?.id]?.colorGuess;
 if(guesser?.bot){if(g.turnWait<1.2)return;if(guess===undefined)guess=guessForBot(g);}
 if(!validCode(guess))return;
 const {correct}=feedback(g.code,guess),codeRound=g.settersCompleted+1;
 g.history.push({codeRound,round:codeRound,turn:g.round,playerId:guesser.id,playerName:guesser.name,guess:[...guess],correct});
 const previousGuesser=g.previousGuesser;g.previousGuesser=guesser.id;g.turn++;setter.score+=1;
 if(correct===CODE_LENGTH){
  guesser.score+=5;const previous=g.players.find(p=>p.id===previousGuesser);if(previous&&previous.id!==setter.id)previous.score+=1;
  startNextCode(g,{kind:'cracked',solverName:guesser.name});return;
 }
 if(g.round>=MAX_ROUNDS){setter.score+=5;startNextCode(g,{kind:'survived'});return;}
 g.round++;g.turnWait=0;
 do{g.currentGuesser=(g.currentGuesser+1)%g.players.length;}while(g.currentGuesser===g.setter);
 g.message=g.players[g.currentGuesser].name+' is next to guess.';
}
