import {COLORS,PALETTE,tileIndex} from './colorRush.js';
import {sky,sprite,hatImage,fallTrail} from './renderer.js';
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,value,x,y,size,color,align='center')=>{c.textAlign=align;c.fillStyle=color;c.font=`bold ${size}px monospace`;c.fillText(value,Math.round(x),Math.round(y));};
function tile(c,x,y,s,color,matched,occupied,fade=1){
  const p=PALETTE[color];c.save();c.globalAlpha=fade;
  rect(c,x+2,y+5,s-3,s-2,'#42547544');
  rect(c,x+1,y+1,s-2,s-2,p.dark);rect(c,x+3,y+2,s-6,s-7,p.fill);
  rect(c,x+4,y+3,s-8,3,p.light);rect(c,x+4,y+6,3,s-16,p.light+'77');
  rect(c,x+s-6,y+9,2,s-18,p.dark+'66');
  // No unique symbols or labels: nearby shades must be matched by eye.
  if(matched){
    for(const [a,b] of [[4,4],[s-10,4],[4,s-13],[s-10,s-13]])rect(c,x+a,y+b,6,6,'#fff9de');
  }
  if(occupied){rect(c,x+s-13,y+s-17,7,7,'#fff9de');rect(c,x+s-12,y+s-16,5,5,'#4c5d76');}
  c.restore();
}
export class Renderer{
  constructor(canvas){this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.endedClock=null;this.lastGame=null;}
  draw(g,me,clock,preview=false){
    const c=this.c;
    if(this.lastGame!==g){this.lastGame=g;this.endedClock=null;}
    if(g.phase==='ended'&&this.endedClock===null)this.endedClock=clock;
    if(g.phase!=='ended')this.endedClock=null;
    const effectTime=g.time+(this.endedClock!==null?Math.min(1,clock-this.endedClock):0);
    sky(c,clock);
    const mist=c.createLinearGradient(0,330,0,640);mist.addColorStop(0,'#e3d9f400');mist.addColorStop(1,'#b7addc');c.fillStyle=mist;c.fillRect(0,300,960,340);
    // Pixel confetti, kept outside the board so every tile stays readable.
    for(let i=0;i<22;i++){
      const x=(i*139+27)%960,y=100+(i*79)%475;
      if(x>185&&x<775)continue;
      rect(c,x,y+Math.sin(clock*.8+i)*4,5+(i%2)*3,5,PALETTE[(i*7)%PALETTE.length].fill+'bb');
    }
    const s=Math.floor(Math.min(60,420/g.rows,620/g.cols)),zoom=s/60,ox=(960-g.cols*s)/2,oy=160;
    rect(c,ox-10,oy+g.rows*s+11,g.cols*s+20,12,'#6e729535');
    rect(c,ox-8,oy-8,g.cols*s+16,g.rows*s+16,'#7b80a2');
    rect(c,ox-5,oy-5,g.cols*s+10,g.rows*s+10,'#fff9e5');
    rect(c,ox,oy,g.cols*s,g.rows*s,'#566385');
    // Void lights remain well below the tiles, with no fake supporting floor.
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const i=y*g.cols+x,color=g.tiles[i],wrong=g.stage!=='cue'&&color!==g.target;
      const age=Math.max(0,effectTime-(g.dropStartedAt??g.stageStartedAt));
      if(wrong&&age>.48)continue;
      const drop=wrong?age*age*230:0,fade=wrong?Math.max(0,1-age/.48):1;
      const occupied=g.players.some(p=>p.alive&&p.fallAt===null&&tileIndex(g,p.x,p.y)===i);
      tile(c,ox+x*s,oy+y*s+drop,s,color,g.stage!=='cue'&&!wrong,occupied,fade);
    }
    for(const p of [...g.players].sort((a,b)=>a.y-b.y)){
      const idx=g.players.findIndex(q=>q.id===p.id),color=COLORS[p.color??idx%COLORS.length];
      const x=ox+p.x*s,base=oy+p.y*s-4;
      const age=p.fallAt!==null?Math.max(0,effectTime-p.fallAt):0;
      if((!p.alive||p.fallAt!==null)&&age>.7)continue;
      c.save();
      if(p.fallAt!==null){fallTrail(c,x,base,age,color,zoom);c.globalAlpha=Math.max(0,1-age/.7);}
      else{rect(c,x-15*zoom,base+7*zoom,30*zoom,6*zoom,'#2e416247');}
      const y=base+(p.fallAt!==null?age*age*260*zoom:0);
      const walk=p.fallAt!==null?-1:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,x,y,color,1.8*zoom,p.face,walk,false,hatImage(p.hat));
      c.font='bold 10px monospace';
      const label=p.id===me?'YOU':p.name.slice(0,8),width=c.measureText(label).width+16;
      rect(c,x-width/2,y-49*zoom,width,17,p.id===me?'#f2ffdc':'#fffffff0');
      text(c,label,x,y-37*zoom,10,p.id===me?'#375b35':'#53617b');c.restore();
    }
    const target=g.target===null?null:PALETTE[g.target],cue=g.stage==='cue',left=Math.max(0,g.stageEndsAt-g.time);
    rect(c,280,19,400,116,'#6d6b91');rect(c,283,16,394,113,'#fffdf2');
    text(c,g.stage==='recover'?'TAKE A BREATHER':'COLOR RUSH',480,37,13,'#737696');
    if(target){
      rect(c,300,49,59,57,target.dark);rect(c,303,52,53,48,target.fill);
      text(c,target.name,375,77,26,'#3e4d69','left');
      text(c,cue||g.stage==='recover'?left.toFixed(1)+'s':'DROP!',651,77,22,cue?'#3e4d69':'#ae6179','right');
      text(c,cue?'FIND IT. CLAIM IT. STAY ON IT.':g.stage==='drop'?'ONLY MATCHING TILES REMAIN':'BREATHE · NEXT FLOOR + COLOR TOGETHER',512,100,10,'#64768b');
      rect(c,300,114,360,5,'#e5e6eb');rect(c,300,114,360*(cue?left/g.cueTime:1),5,target.fill);
    }else{text(c,'3 SECONDS. ONE TILE. YOURS.',480,80,17,'#53647b');}
    text(c,'ROUND '+String(g.round).padStart(2,'0')+' / '+g.maxRounds+' · '+g.cols+'×'+g.rows,ox+5,147,11,'#56647c','left');
    const roundsLeft=g.shuffleEvery-((g.round-1)%g.shuffleEvery);
    text(c,g.safeCount+' SAFE · SHUFFLE IN '+roundsLeft,ox+g.cols*s-5,147,10,'#56647c','right');
    rect(c,255,607,450,22,'#fffdf1ee');text(c,'MOVE: WASD / ARROWS · ONE SLIME PER TILE',480,622,11,'#53647b');
    if(g.boardVersion>1&&g.time-g.stageStartedAt<.55&&cue){
      rect(c,373,555,214,22,'#fffdf2');text(c,'NEW FLOOR COLORS!',480,570,12,'#74619e');
    }
  }
}
