import {COLORS} from './sumo.js';
import {sky,sprite,hatImage} from './renderer.js';
import {drawPartyPanel,partyFont} from './partyUI.js';
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,t,x,y,size=16,color='#664176',align='center')=>{c.fillStyle=color;c.font=partyFont(size,size>=22);c.textAlign=align;c.fillText(t,Math.round(x),Math.round(y));};
// Small rectangular scanlines give the ring a deliberately stepped silhouette.
function diskPath(c,x,y,r){
  c.beginPath();if(r<=0)return;
  const step=4;
  for(let row=-Math.ceil(r/step)*step;row<r;row+=step){
    const half=Math.floor(Math.sqrt(Math.max(0,r*r-(row+step/2)**2))/step)*step;
    if(half)c.rect(Math.round(x-half),Math.round(y+row),half*2,step);
  }
}
function disk(c,x,y,r,color){diskPath(c,x,y,r);c.fillStyle=color;c.fill();}
function arrow(c,x,y,angle,length,color){
  c.save();c.translate(x,y);c.rotate(angle);
  rect(c,0,-2,length,4,color);rect(c,length-8,-6,4,12,color);rect(c,length-4,-4,4,8,color);rect(c,length,-2,4,4,color);c.restore();
}
// Work in world units so following has the same feel at every viewport/FPS.
// Dead bodies never pull the camera into the void; spectating follows a survivor.
export function sumoCameraFor(g,me,w,h,followId=null,previous=null,dt=0){
  const target=g.players.find(p=>p.id===followId&&p.alive)||g.players.find(p=>p.id===me&&p.alive)||g.players.find(p=>p.alive)||{x:0,y:0};
  const scale=Math.min(h*(h<390?.37:.39),w*.3)/g.startRadius*1.6;
  const reset=!previous||previous.width!==w||previous.height!==h;
  const blend=reset?1:1-Math.exp(-12*Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0)));
  const x=reset?target.x:previous.x+(target.x-previous.x)*blend;
  const y=reset?target.y:previous.y+(target.y-previous.y)*blend;
  return {x,y,scale,cx:w*.5-x*scale,cy:h*.56-y*scale,width:w,height:h};
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.lastGame=null;this.endedAt=null;this.camera=null;this.lastClock=null;}
  draw(g,me,clock,followId=null){
    const w=Math.max(640,Math.round(this.canvas.clientWidth||1280)),h=Math.max(250,Math.round(this.canvas.clientHeight||560));
    if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
    const c=this.c,small=h<390,self=g.players.find(p=>p.id===me)||g.players[0];
    const key=g.networkRoundKey||g;
    if(this.lastGame!==key){this.lastGame=key;this.endedAt=null;this.camera=null;}
    if(g.phase==='ended'&&this.endedAt===null)this.endedAt=clock;
    const animationTime=g.time+(this.endedAt===null?0:Math.min(1.2,clock-this.endedAt));
    c.imageSmoothingEnabled=false;c.save();c.scale(w/960,h/640);sky(c,clock);c.restore();
    this.camera=sumoCameraFor(g,me,w,h,followId,this.camera,this.lastClock===null?0:clock-this.lastClock);this.lastClock=clock;
    const {scale,cx,cy}=this.camera,r=Math.max(1,g.radius*scale);
    const shock=self.alive?Math.max(0,1-(g.time-self.hitAt)/.2)*self.hitStrength:0;
    c.save();c.translate(Math.round(Math.sin(clock*103)*shock*5),Math.round(Math.cos(clock*119)*shock*4));
    // A lilac/cream floating stone deck; no dirt skirt and no safety wall.
    disk(c,cx+9,cy+28,r+12,'#655b8c22');disk(c,cx,cy+18,r+9,'#74517e');
    disk(c,cx,cy+11,r+12,'#a888ae');disk(c,cx,cy+6,r+11,'#efcf88');
    disk(c,cx,cy,r+10,'#664075');disk(c,cx,cy,r+6,'#fff4cf');disk(c,cx,cy,r+2,'#c6a761');
    disk(c,cx,cy,r,'#dce8bb');
    c.save();diskPath(c,cx,cy,r);c.clip();
    const tile=scale*1.1;
    for(let y=-g.startRadius-1,row=0;y<g.startRadius+1;y+=1.1,row++)for(let x=-g.startRadius-1,col=0;x<g.startRadius+1;x+=1.1,col++){
      const px=cx+x*scale,py=cy+y*scale;
      rect(c,px,py,tile-1,tile-1,(row+col)%2?'#dfebc2':'#cbdcad');
      rect(c,px+3,py+3,Math.max(2,tile-7),2,'#f7f6d64f');
    }
    const center=Math.min(r-8,scale*2.1);
    if(center>8){
      disk(c,cx,cy,center+5,'#9fbc89');disk(c,cx,cy,center+2,'#f9edc8');disk(c,cx,cy,center-2,'#b4d099');
      text(c,'✦',cx,cy+9,Math.max(22,scale*1.5),'#d3e2ae');
      rect(c,cx-scale*.8,cy-2,scale*.55,4,'#fff1d4');rect(c,cx+scale*.25,cy-2,scale*.55,4,'#fff1d4');
    }
    // Boundary accents flash before the shrinking edge reaches you.
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,x=cx+Math.cos(a)*(r-5),y=cy+Math.sin(a)*(r-5);
      rect(c,x-2,y-2,4,4,g.time>12&&Math.floor(clock*4)%2?'#edb68a':'#fff8dd');
    }
    c.restore();
    // Detached edge chips emphasize the gradual loss of floor.
    if(g.phase==='playing'&&g.time>12)for(let i=0;i<12;i++){
      const a=i*2.4+Math.floor(g.time/2)*.3,age=(clock*.7+i*.17)%1,d=r+10+age*15;
      rect(c,cx+Math.cos(a)*d,cy+Math.sin(a)*d+age*age*25,5,4,age<.55?'#e9d8ae':'#b89cba55');
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4-Math.PI/8,d=g.startRadius*scale+32;
      const x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d;
      rect(c,x-2,y-27,4,28,'#886e8c');rect(c,x,y-29,18,12,i%2?'#c3a4dd':'#f4becb');
      rect(c,x+3,y-26,10,3,'#fff0ca');rect(c,x-6,y+1,12,4,'#dbc5a2');
    }
    const wind=g.wind;
    if(wind.phase==='gust')for(let i=0;i<18;i++){
      const x=((i*97+clock*wind.x*85)%w+w)%w,y=((i*53+clock*wind.y*85)%h+h)%h;
      arrow(c,x,y,Math.atan2(wind.y,wind.x),13+i%3*4,'#fffdf0a0');
    }
    // Aim guide is tied to actual facing, including up/down, never auto-aimed.
    for(const p of g.players)if(p.alive&&p.charging){
      const power=p.charge/g.chargeMax,x=cx+p.x*scale,y=cy+p.y*scale;
      const a=Math.atan2(p.facingY,p.facingX),length=scale*(.9+2.1*power),color=power>.75?'#d9994d':'#ab7aba';
      for(let d=scale*.7;d<length;d+=9)rect(c,x+Math.cos(a)*d-2,y+Math.sin(a)*d-2,4,4,color);
      arrow(c,x+p.facingX*length,y+p.facingY*length,a,8,color);
    }
    for(const e of g.events){
      if(e.type!=='hit')continue;const age=animationTime-e.time;if(age<0||age>.4)continue;
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4,d=10+age*90;
        rect(c,cx+e.x*scale+Math.cos(a)*d,cy+e.y*scale+Math.sin(a)*d,5*(1-age/.5),5*(1-age/.5),k%2?'#fff9dc':'#efaa72');
      }
    }
    const list=[...g.players].sort((a,b)=>a.y-b.y);
    for(const p of list){
      const index=g.players.indexOf(p),color=COLORS[p.color??index%8],age=p.alive?0:Math.max(0,animationTime-p.fallAt);
      if(!p.alive&&age>1.1)continue;
      let x=cx+(p.alive?p.x:p.fallX+p.fallVX*age*.28)*scale,y=cy+(p.alive?p.y:p.fallY+p.fallVY*age*.28)*scale;
      if(!p.alive)y+=age*age*150;
      const s=Math.max(small?1.05:1.3,g.bodyRadius*scale/8.8)*1.18*(p.alive?1:Math.max(.15,1-age*.72));
      c.save();c.globalAlpha=p.alive?1:Math.max(0,1-age);
      if(p.alive){
        rect(c,x-11*s,y+3*s,22*s,5*s,'#68846b42');
        if(p.id===me||p.id===followId){
          const d=14*s;
          rect(c,x-d,y+8*s,d*2,3,p.id===me?'#fff9d4':'#f7d27e');
          rect(c,x-d-3,y+4*s,3,5,p.id===me?'#fff9d4':'#f7d27e');rect(c,x+d,y+4*s,3,5,'#fff9d4');
        }
      }
      const power=p.charge/g.chargeMax,hitAge=g.time-p.hitAt,squash=p.charging?1+power*.25:hitAge<.16?1.3:1;
      if(p.dashLeft>0){
        for(let k=3;k>=1;k--){c.globalAlpha=.12*(4-k);sprite(c,x-p.dashX*k*s*7,y-p.dashY*k*s*7,color,s,p.face,-1);}
        c.globalAlpha=1;
      }
      c.translate(x,y);c.scale(squash,1/squash);
      sprite(c,0,0,color,s,p.face,p.charging||hitAge<.16?1:p.dashLeft>0?-1:Math.hypot(p.vx,p.vy)>.3?Math.floor(clock*10)%2:0,false,hatImage(p.hat),p.skin,clock);
      c.restore();
      if(!p.alive)continue;
      // Floating nameplates leave accessories clear above the body.
      const crowded=g.players.some(q=>q!==p&&q.alive&&Math.hypot(p.x-q.x,p.y-q.y)<2.4);
      const label=p.id===me?'YOU':crowded?p.name.slice(0,2).toUpperCase():p.name.slice(0,7),nameW=Math.max(28,label.length*6+12);
      if(!small||!crowded||p.id===me||p.id===followId){
        drawPartyPanel(c,x-nameW/2,y+14*s,nameW,small?20:24,'panel',6);text(c,label,x,y+14*s+(small?14:17),small?11:13,p.id===me?'#5d7c3a':'#775681');
      }
      if(p.charging){
        rect(c,x-18*s,y-28*s,36*s,6,'#74547e');rect(c,x-17*s,y-27*s,34*s*power,4,power>.75?'#ffe49a':'#c6e887');
        if(power>.8)text(c,'!',x+23*s,y-18*s,20,'#c97b46');
      }else if(hitAge<.55){text(c,'#',x+19*s,y-15*s,small?17:23,'#d47d91');}
      else if(p.id===me&&p.dashLeft<=0){
        const length=7*s;arrow(c,x+p.facingX*17*s,y+p.facingY*17*s,Math.atan2(p.facingY,p.facingX),length,'#fff9df');
      }
    }
    c.restore();
    // Corner panels and countdown stay fixed while the world follows the slime.
    const rosterW=small?122:164,rowH=small?22:32,px=12,py=14;
    drawPartyPanel(c,px,py,rosterW,35+g.players.length*rowH,'panel',12);
    text(c,'IN THE RING',px+rosterW/2,py+24,small?13:17);
    for(const [i,p] of g.players.entries()){
      const y=py+45+i*rowH;c.globalAlpha=p.alive?1:.35;
      sprite(c,px+18,y+2,COLORS[p.color??i%8],small?.65:.9,p.face,0,false,hatImage(p.hat),p.skin,clock);
      text(c,p.id===me?'YOU':p.name.slice(0,7),px+35,y+3,small?11:13,'#694a78','left');
      text(c,p.alive?String(p.knockouts):'OUT',px+rosterW-15,y+3,small?10:12,p.alive?'#718448':'#9b7e91','right');c.globalAlpha=1;
    }
    const wx=w-(small?144:206),ww=small?132:194;
    drawPartyPanel(c,wx,14,ww,small?64:84,'panel',12);
    const label=wind.phase==='warning'?'WIND IN '+wind.remaining.toFixed(1)+'s':wind.phase==='gust'?'GUST!':'RING REMAINING';
    text(c,label,wx+ww/2,small?37:43,small?14:19,wind.phase==='calm'?'#765687':'#bb728c');
    if(wind.phase!=='calm')arrow(c,wx+ww*.34,small?57:70,Math.atan2(wind.y,wind.x),24,'#9a80bd');
    else text(c,Math.round(g.radius/g.startRadius*100)+'%',wx+ww/2,small?59:73,small?17:23,'#76954b');
    const hint=!self.alive?'YOU FELL · WATCH THE SURVIVORS':self.charging?'HOLD TO CHARGE · RELEASE TO RAM!':self.dashLeft>0?'JELLY CANNONBALL!':self.slipLeft>.2?(g.time-self.hitAt<.6?'KNOCKED BACK! HOLD YOUR GROUND':'SLIDING! WATCH THE EDGE'):g.time<12?'HOLD SHIFT · AIM WITH WASD · RELEASE!':'THE RING IS SHRINKING';
    const hintW=Math.min(w*.5,410);drawPartyPanel(c,w/2-hintW/2,h-39,hintW,30,'panel',9);text(c,hint,w/2,h-19,small?11:14,'#775981');
    if(g.phase==='countdown'){
      c.font=partyFont(small?70:110,true);c.textAlign='center';c.lineWidth=7;c.strokeStyle='#fff5d8';
      const n=String(Math.max(1,Math.ceil(-g.time)));c.strokeText(n,w*.5,h*.5+20);c.fillStyle='#805195';c.fillText(n,w*.5,h*.5+20);
    }else if(g.phase==='playing'&&g.time<.7){text(c,'SUMO!',w*.5,h*.5-24,small?48:74,'#805195');}
  }
}
