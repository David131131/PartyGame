import {COLORS,jumpHeight} from './laser.js';
import {sky,sprite,hatImage} from './renderer.js';
import {drawPartyPanel,partyFont} from './partyUI.js';
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,value,x,y,size,color='#654274',align='center')=>{c.fillStyle=color;c.font=partyFont(size,size>=23);c.textAlign=align;c.fillText(value,Math.round(x),Math.round(y));};
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.lastGame=null;this.endedAt=null;}
  draw(g,me,clock){
    const c=this.c,compact=(this.canvas.clientWidth||960)<660;
    if((g.networkRoundKey??g)!==this.lastGame){this.lastGame=g.networkRoundKey??g;this.endedAt=null;}
    if(g.phase==='ended'&&this.endedAt===null)this.endedAt=clock;
    const t=g.time+(this.endedAt===null?0:Math.min(1,clock-this.endedAt));
    const x0=compact?56:240,y0=224,w=compact?832:648,h=340,s=w/g.cols;
    const self=g.players.find(p=>p.id===me),wave=Math.max(1,g.wave),speed=g.speed/g.startSpeed;
    sky(c,clock);
    // A mint arcade deck, with a clear full-height sweep and no hidden approach.
    rect(c,x0-14,y0-16,w+28,h+46,'#674675');
    rect(c,x0-10,y0-12,w+20,h+32,'#fff6d8');
    rect(c,x0-5,y0-7,w+10,h+22,'#a9c9b8');
    rect(c,x0,y0,w,h,'#e1edcf');
    c.save();c.beginPath();c.rect(x0,y0,w,h);c.clip();
    for(let col=0;col<g.cols;col++)for(let row=0;row<g.rows;row++){
      rect(c,x0+col*s+1,y0+row*h/g.rows+1,s-2,h/g.rows-2,(col+row)%2?'#d7e5c4':'#e8efd8');
      rect(c,x0+col*s+5,y0+row*h/g.rows+5,5,2,'#f6f9e8');
    }
    const column=x0+g.spawnX*s;
    rect(c,column-34,y0,68,h,'#bcdbad');
    for(let y=y0+9;y<y0+h;y+=20)rect(c,column+40,y,3,10,'#9dbb8d');
    g.players.forEach((p,i)=>{
      const y=y0+(i+.5)*h/g.players.length;
      rect(c,column-27,y-17,54,34,p.id===me?'#fff8dc':'#cee2bf');
      rect(c,column-24,y+13,48,4,p.id===me?'#c4a86b':'#9db78e');
      for(let x=column+88;x<x0+w-26;x+=62){
        rect(c,x,y-3,14,3,'#b6c9a3');rect(c,x-5,y,14,3,'#b6c9a3');rect(c,x,y+3,14,3,'#b6c9a3');
      }
    });
    for(const beam of g.lasers){
      const x=x0+beam.x*s;
      rect(c,x-15,y0,30,h,'#f05eaa20');rect(c,x-8,y0,16,h,'#f05eaa44');
      rect(c,x-4,y0,8,h,'#e93f83');rect(c,x-1,y0,3,h,'#fff9df');
      for(let i=0;i<9;i++){
        const y=y0+((i*57+clock*190)%h);
        rect(c,x-10-i%3*3,y,5,3,'#ffe69b');rect(c,x+7+i%3*3,y+14,3,3,'#f77dad');
      }
    }
    c.restore();
    // The moving top/bottom nodes connect the beam visually to the deck.
    for(const beam of g.lasers){
      const x=x0+beam.x*s;if(x<x0||x>x0+w)continue;
      for(const y of [y0-15,y0+h+2]){
        rect(c,x-12,y,24,14,'#674675');rect(c,x-8,y+3,16,6,'#f3adcb');rect(c,x-4,y+3,8,4,'#fff8dc');
      }
    }
    [...g.players].sort((a,b)=>a.y-b.y).forEach(p=>{
      const i=g.players.indexOf(p),x=x0+p.x*s,y=y0+p.y*h/g.rows,scale=Math.min(2.4,h/g.players.length/36);
      const age=p.alive?0:Math.max(0,t-p.eliminatedAt),height=jumpHeight(p,Math.min(t,g.time))*30;
      if(p.alive){rect(c,x-21,y+8,42,7,'#547b7150');}
      c.save();
      if(!p.alive)c.globalAlpha=.28;
      const walk=p.jump>0?-1:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
      sprite(c,x,y-7-height-(p.alive?0:Math.min(22,age*24)),COLORS[p.color??i%8],scale,p.face,walk,!p.alive,hatImage(p.hat),p.skin,clock);
      c.restore();
      // Names sit to the right of each lane so a tall 8-slime column stays readable.
      const label=p.id===me?'YOU':p.name.slice(0,9),lx=x+52;
      drawPartyPanel(c,lx-6,y-2,Math.max(74,label.length*9+18),22,'panel',6);
      text(c,label,lx+2,y+13,13,p.id===me?'#59804a':'#7c6386','left');
      if(!p.alive){
        text(c,'OUT',x+70,y+5,18,'#be6589');
        if(age<.6)for(let k=0;k<9;k++){
          const a=k*Math.PI*2/9,r=18+age*90;
          rect(c,x+Math.cos(a)*r,y-14+Math.sin(a)*r,5,5,k%2?'#ffda79':'#f074a5');
        }
      }else if(height>12){
        rect(c,x-16,y+4,7,3,'#fff8dc');rect(c,x+9,y+4,7,3,'#fff8dc');
      }
    });
    // Right rail warns before each new laser. It never blocks the approaching beam.
    const charging=g.lasers.find(b=>(b.moveAt??0)>g.time),warning=Boolean(charging)||g.phase==='countdown'||g.nextLaserAt-g.time<.7;
    for(let i=0;i<5;i++)rect(c,x0+w+8,y0+20+i*74,7,18,warning&&Math.floor(clock*8)%2?'#ed739e':'#a58bb5');
    if(charging){
      rect(c,x0+w-5,y0,5,h,'#efba69');
      drawPartyPanel(c,x0+w-152,y0-59,152,28,'panel',8);
      text(c,(charging.burstSize===2?'DOUBLE IN ':'BEAM IN ')+(charging.moveAt-g.time).toFixed(1)+'s',x0+w-76,y0-40,14,'#a75c75');
    }
    drawPartyPanel(c,292,18,392,100,'panel',14);
    text(c,'LASER HOP',488,51,32);
    text(c,'WAVE '+String(wave).padStart(2,'0')+'     SPEED '+speed.toFixed(2)+'×',488,80,20,'#89628d');
    text(c,'RANDOM RHYTHM · WATCH FOR DOUBLES',488,104,15,'#6c8162');
    drawPartyPanel(c,compact?130:280,597,compact?700:530,34,'panel',9);
    const status=!self?.alive?'YOU ARE OUT · WATCH THE LAST SLIMES':self.jump>0?'AIRBORNE · CLEARING THE BEAM':'STAND YOUR LANE · SPACE / JUMP: HOP';
    text(c,status,compact?480:545,620,15,'#6b557d');
    text(c,'SHARED START',x0+70,y0-26,16,'#677855');
    text(c,'← LASERS',x0+w-45,y0-26,16,'#b25383');
  }
}
