import {PALETTE} from './colorbox.js';
export class Renderer{
 constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');}
 render(g,draftCode=null){
  const scale=Math.max(2,Math.min(3,Math.ceil(window.devicePixelRatio||1)));
  if(this.canvas.width!==960*scale||this.canvas.height!==640*scale){this.canvas.width=960*scale;this.canvas.height=640*scale;}
  const c=this.c;c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=true;c.clearRect(0,0,960,640);c.fillStyle='#b3e1f4';c.fillRect(0,0,960,640);
  c.fillStyle='#a6d7eb';for(let x=24;x<960;x+=48)for(let y=24;y<640;y+=48){c.beginPath();c.arc(x,y,1.4,0,Math.PI*2);c.fill();}
  c.textAlign='left';c.fillStyle='#7963ac';c.font='700 10px "Space Mono",monospace';c.fillText('PARTYGAME  /  SHARED DEDUCTION',64,36);
  c.fillStyle='#203d49';c.font='700 32px "Trebuchet MS",ui-rounded,system-ui,sans-serif';c.fillText('BLIND BOX CODEBREAKER',64,76);
  c.fillStyle='#46616e';c.font='12px "Space Mono",monospace';const setter=g.players[g.setter]?.name||'The setter';
  const status=g.phase==='setup'?'CODE '+(g.settersCompleted+1)+' OF '+g.players.length+'  ·  '+setter+' is setting the secret code':g.phase==='guess'?'CODE '+(g.settersCompleted+1)+' OF '+g.players.length+'  ·  GUESS '+g.round+'/8  ·  '+(g.players[g.currentGuesser]?.name||'Guessers')+' to guess':g.phase==='ended'?g.message:'Get ready';
  c.fillText(status,66,103);
  const secret=g.code||draftCode,show=Boolean(g.code),hasDraft=Array.isArray(draftCode),secretX=312,secretY=124;
  c.fillStyle='#ffffff';c.strokeStyle='#c3dce7';c.lineWidth=2;c.beginPath();c.roundRect(secretX,secretY,336,112,8);c.fill();c.stroke();
  c.fillStyle='#2c7a51';c.textAlign='center';c.font='700 11px "Space Mono",monospace';c.fillText(show?'SECRET CODE':hasDraft?'YOUR SECRET CODE':'SECRET CODE  /  HIDDEN',480,secretY+24);
  for(let i=0;i<4;i++){
   const x=secretX+72+i*64,color=secret?.[i];c.fillStyle=Number.isInteger(color)?PALETTE[color]:'#c5d5dc';c.beginPath();c.arc(x,secretY+56,18,0,Math.PI*2);c.fill();c.strokeStyle='#ffffff';c.lineWidth=2;c.stroke();
   c.fillStyle='#46616e';c.font='9px "Space Mono",monospace';c.fillText('KEY '+(i+1),x,secretY+91);
  }
  c.textAlign='left';c.fillStyle='#7963ac';c.font='700 11px "Space Mono",monospace';c.fillText('PUBLIC GUESS HISTORY',66,277);
  const visibleCodeRound=(g.phase==='transition'||g.phase==='ended')?g.settersCompleted:g.settersCompleted+1,rows=(g.history||[]).filter(row=>row.codeRound===visibleCodeRound).slice(-6),rowY=296,rowGap=42;
  rows.forEach((row,index)=>{const y=rowY+index*rowGap;c.fillStyle='#f9fdff';c.strokeStyle='#c3dce7';c.lineWidth=1;c.beginPath();c.roundRect(60,y,840,36,5);c.fill();c.stroke();c.fillStyle='#203d49';c.font='12px "Trebuchet MS",ui-rounded,system-ui,sans-serif';c.textAlign='left';c.fillText('#'+row.round+'.'+row.turn+'  '+row.playerName,76,y+23);row.guess.forEach((n,i)=>{c.fillStyle=PALETTE[n];c.beginPath();c.arc(410+i*31,y+18,10,0,Math.PI*2);c.fill();c.strokeStyle='#ffffff';c.lineWidth=1;c.stroke();});c.textAlign='right';c.fillStyle='#2c7a51';c.font='700 11px "Space Mono",monospace';c.fillText('Correct: '+row.correct,878,y+23);});
  c.textAlign='left';c.fillStyle='#46616e';c.font='700 10px "Space Mono",monospace';c.fillText('SCOREBOARD',66,578);
  const cols=Math.min(4,g.players.length),cell=840/cols;
  g.players.forEach((p,i)=>{const x=66+(i%cols)*cell,y=602+Math.floor(i/cols)*20;c.font='12px "Trebuchet MS",ui-rounded,system-ui,sans-serif';c.fillStyle='#203d49';c.fillText(p.name.slice(0,15)+'  ·  '+p.score+' pts',x,y);});
 }
}
