import {COLORS} from './engine.js';
const stars=Array.from({length:92},(_,i)=>({x:(i*137+43)%960,y:(i*i*71+19)%640,s:i%9===0?3:1}));
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function cloud(c,x,y,s,alpha){c.save();c.globalAlpha=alpha;const col='#7181ad';rect(c,x,y,74*s,12*s,col);rect(c,x+12*s,y-12*s,48*s,12*s,col);rect(c,x+25*s,y-22*s,23*s,10*s,col);rect(c,x-13*s,y+12*s,107*s,12*s,col);c.restore();}
export function sprite(c,x,y,color,scale=3,face=1,walk=0,ghost=false){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);c.globalAlpha=ghost?.3:1;
  rect(c,-5,-12,10,1,'#101a2f');rect(c,-6,-11,12,11,'#101a2f');
  rect(c,-5,-11,10,9,color);rect(c,-4,-12,8,1,color);rect(c,-5,-10,2,5,'#ffffff44');rect(c,3,-9,2,7,'#00000022');
  rect(c,-4,-8,8,4,'#28334a');rect(c,face===1?-1:-3,-7,2,2,'#f7f8ee');rect(c,face===1?3:1,-7,1,2,'#f7f8ee');
  rect(c,-4,-2,8,4,color);rect(c,-6,-1,2,3,color);rect(c,4,-1,2,3,color);rect(c,-2,-1,4,1,'#ffffff44');
  rect(c,-4,2+walk,3,3,'#28334a');rect(c,1,2-walk,3,3,'#28334a');rect(c,-4,4+walk,3,1,color);rect(c,1,4-walk,3,1,color);c.restore();
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.previousPhase='';}
  draw(g,me,clock,preview=false,online=false){
    const c=this.c;c.clearRect(0,0,960,640);
    const bg=c.createLinearGradient(0,0,0,640);bg.addColorStop(0,'#151c32');bg.addColorStop(.6,'#263050');bg.addColorStop(1,'#34365a');c.fillStyle=bg;c.fillRect(0,0,960,640);
    for(const s of stars){c.globalAlpha=.25+.35*(Math.sin(clock*.6+s.x)+1)/2;rect(c,s.x,s.y,s.s,s.s,'#c9ceee');if(s.s===3){rect(c,s.x-3,s.y+1,9,1,'#a9b9e0');rect(c,s.x+1,s.y-3,1,9,'#a9b9e0');}}c.globalAlpha=1;
    // Square moon and deliberately stepped silhouettes keep all art pixel-native.
    rect(c,835,45,32,32,'#bdc8db');rect(c,843,40,17,42,'#bdc8db');rect(c,851,45,17,31,'#25304a');
    cloud(c,32+Math.sin(clock*.08)*15,150,1.6,.13);cloud(c,789+Math.sin(clock*.1)*14,285,1.3,.14);cloud(c,49,505,1.8,.12);cloud(c,760,560,2,.1);
    const size=38,ox=(960-g.cols*size)/2,oy=(640-g.rows*size)/2-3;
    // Floating platform underside.
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const i=y*g.cols+x,expiry=g.tiles[i],age=expiry===null?-1:g.time-expiry;
      if(age>=.45)continue;
      const fall=age>=0?age*age*210:0;c.globalAlpha=age>=0?Math.max(0,1-age/.45):1;
      const px=ox+x*size,py=oy+y*size+fall;
      rect(c,px,py+size-2,size-1,12,'#283e51');rect(c,px+2,py+size,size-5,7,'#345064');
    }c.globalAlpha=1;
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const i=y*g.cols+x,expiry=g.tiles[i],left=expiry===null?Infinity:expiry-g.time;
      if(left<=-.45)continue;
      const falling=left<=0,drop=falling?left*left*210:0;const px=ox+x*size,py=oy+y*size+drop;
      c.globalAlpha=falling?Math.max(0,1+left/.45):1;
      const warning=left<3,crack=left<=1;
      const checker=(x+y)%2===0;
      let color=checker?'#7f9993':'#738d8b',light=checker?'#a5b7a0':'#94aaa0',inside=checker?'#8fa59a':'#829a94';
      if(warning){color=crack?'#d09365':'#ad9b78';light=crack?'#f4c080':'#d3ba89';inside=crack?'#dba570':'#b8aa85';}
      if(left<.32){color='#d47e65';light='#ffc18a';inside='#e99a75';}
      rect(c,px,py,size-1,size-1,'#273b49');rect(c,px+1,py+1,size-3,size-4,color);rect(c,px+2,py+1,size-5,2,light);rect(c,px+2,py+3,2,size-8,light);rect(c,px+6,py+7,size-13,size-16,inside);rect(c,px+6,py+size-5,size-9,2,'#00000017');
      const seed=(x*31+y*47)%11;if(!warning&&seed<3){rect(c,px+12,py+13,3,2,'#bed2aa66');rect(c,px+24,py+24,2,3,'#405a5b33');}
      if(crack){const dark='#71534d';rect(c,px+18,py+4,3,9,dark);rect(c,px+14,py+12,6,3,dark);rect(c,px+13,py+14,3,8,dark);rect(c,px+8,py+21,8,3,dark);if(left<.6){rect(c,px+16,py+20,8,3,dark);rect(c,px+22,py+20,3,10,dark);}}
    }c.globalAlpha=1;
    if(g.phase!==this.previousPhase){if(g.phase==='countdown')this.positions.clear();this.previousPhase=g.phase;}
    [...g.players].sort((a,b)=>a.y-b.y).forEach(p=>{
      const idx=g.players.findIndex(q=>q.id===p.id),color=COLORS[idx%8];
      let pos=this.positions.get(p.id)||{x:p.x,y:p.y};const blend=online?.4:1;pos={x:pos.x+(p.x-pos.x)*blend,y:pos.y+(p.y-pos.y)*blend};this.positions.set(p.id,pos);
      const px=ox+pos.x*size,base=oy+pos.y*size;let py=base;
      if(!p.alive){const age=g.time-(p.eliminatedAt??g.time);if(age>.6)return;py+=age*age*240;c.globalAlpha=Math.max(0,1-age/.6);}
      const jumpHeight=p.jump>0?Math.sin(p.jump/g.jumpDuration*Math.PI)*32:0;
      if(p.alive){c.fillStyle='#18283e66';c.fillRect(Math.round(px-14),Math.round(base+5),28,7);}
      py-=jumpHeight;
      const walk=preview?0:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,px,py,color,2, p.face,walk);
      c.globalAlpha=p.alive?1:c.globalAlpha;c.font='bold 10px monospace';c.textAlign='center';
      const text=p.id===me?'YOU':p.bot?p.name:p.name.slice(0,12);const width=c.measureText(text).width+12;
      c.fillStyle='#111b31cc';c.fillRect(Math.round(px-width/2),Math.round(py-48),width,15);c.fillStyle=p.id===me?'#d0ff95':'#e7e7f5';c.fillText(text,Math.round(px),Math.round(py-37));
      if(p.id===me){rect(c,px-3,py-28,6,3,'#d0ff95');rect(c,px-1,py-25,2,2,'#d0ff95');}c.globalAlpha=1;
    });
    if(preview){c.textAlign='center';c.fillStyle='#17203bda';c.fillRect(330,578,300,28);c.fillStyle='#c8d1ea';c.font='10px monospace';c.fillText('READY WHEN YOU ARE.  MAKE YOUR MOVE.',480,596);}
    if(g.time>=45&&g.phase==='playing'){c.fillStyle='#ffcc91';c.font='11px monospace';c.textAlign='center';c.fillText('⚠ OUTER TILES ARE COLLAPSING',480,32);}
  }
}
