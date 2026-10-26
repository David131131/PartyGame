import {COLORS} from './engine.js';
import {sprite,hatImage} from './renderer.js';
import {COURSE,WALLS} from './waitingRoom.js';
import {drawPartyPanel,partyFont} from './partyUI.js';
const S=30,OX=30,OY=4;
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
const text=(c,t,x,y,size=12,color='#355451',align='center')=>{c.fillStyle=color;c.font=partyFont(size,size>=14);c.textAlign=align;c.fillText(t,Math.round(x),Math.round(y));};
function sign(c,t,x,y,w,color='#fff9dc',ink='#355451'){
  drawPartyPanel(c,x,y-2,w,30,'panel',8);text(c,t,x+w/2,y+17,11,ink);
}
function post(c,x,y){rect(c,x-4,y-15,8,22,'#537b78');rect(c,x-5,y-20,10,8,'#f6cd79');rect(c,x-7,y+5,14,4,'#355d5b');}
function bench(c,x,y,w){
  rect(c,x+4,y+17,w-8,5,'#6f8f7f33');rect(c,x+6,y+7,6,12,'#547670');rect(c,x+w-12,y+7,6,12,'#547670');
  rect(c,x,y-7,w,10,'#4b7b6c');rect(c,x+3,y-5,w-6,3,'#8eb397');rect(c,x-2,y+4,w+4,7,'#c4aa79');rect(c,x,y+4,w,2,'#f6dfa7');
}
function plant(c,x,y){
  rect(c,x-12,y-10,24,18,'#c18d6c');rect(c,x-14,y-13,28,7,'#e2b58c');
  rect(c,x-3,y-39,6,27,'#759865');rect(c,x-17,y-34,16,9,'#8bb37a');rect(c,x+1,y-42,16,9,'#6e9e70');rect(c,x-12,y-44,15,10,'#a6c98a');
}
function arrow(c,x,y,color='#d4aa6d'){
  rect(c,x-2,y-8,4,15,color);rect(c,x-6,y-3,12,4,color);rect(c,x-10,y+1,20,4,color);
}
export class Renderer{
  constructor(canvas){this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.lastClock=null;}
  draw(g,me,clock,host){
    const c=this.c,dt=this.lastClock===null?0:Math.min(.1,Math.max(0,clock-this.lastClock));this.lastClock=clock;
    const bg=c.createLinearGradient(0,0,0,640);bg.addColorStop(0,'#d5eee5');bg.addColorStop(1,'#c3e0d6');c.fillStyle=bg;c.fillRect(0,0,960,640);
    // A warm, tiled transit concourse, framed by garden strips.
    for(let i=0;i<16;i++){const x=14+i*63;rect(c,x,34+(i%2)*13,5,5,'#f5e8ba');rect(c,x+25,611-(i%3)*9,4,4,'#9dc1a5');}
    rect(c,OX+30,OY+3*S+9,28*S,16*S+8,'#54786a33');
    rect(c,OX+30,OY+3*S,28*S,16*S,'#658c7e');
    rect(c,OX+34,OY+3*S+4,28*S-8,16*S-8,'#f2e9cf');
    for(let y=3;y<19;y++)for(let x=1;x<29;x++){
      const px=OX+x*S,py=OY+y*S;
      rect(c,px+2,py+2,S-3,S-3,(x+y)%2?'#eee4c9':'#f7eed8');
      rect(c,px+3,py+3,S-5,1,'#fff8e5');
    }
    // Station roof and ticket counter: this reads as a gathering place, not an arena.
    rect(c,61,36,838,58,'#749b8e');rect(c,66,31,828,58,'#fff5da');
    rect(c,66,31,828,7,'#b4c7a6');rect(c,77,41,6,37,'#d0bb86');rect(c,877,41,6,37,'#d0bb86');
    text(c,'PARTY TERMINAL',480,61,25,'#345e55');text(c,'MEET HERE. PLAY TOGETHER.',480,79,10,'#7e8f74');
    for(let x=96;x<880;x+=26)rect(c,x,96,13,6,(x/26|0)%2?'#81a59a':'#e5bc82');
    rect(c,91,112,362,32,'#58887a');rect(c,96,107,352,32,'#81b0a0');
    text(c,'01  /  FRIENDS ONLY',112,128,14,'#fffae8','left');
    rect(c,338,112,102,22,'#e8f1da');text(c,'CHECK IN',389,128,11,'#426e5d');
    bench(c,OX+5*S,OY+5.5*S,3*S);bench(c,OX+10*S,OY+5.5*S,3*S);
    bench(c,OX+25.5*S,OY+5.5*S,2.4*S);
    plant(c,88,198);plant(c,469,184);plant(c,874,199);
    // Departure board and gate. Its lamp is decorative: the host controls boarding.
    rect(c,559,114,208,75,'#75968b');rect(c,563,109,200,75,'#315c57');
    text(c,'DEPARTURES',578,128,10,'#b4d1bb','left');text(c,'YOUR PARTY',578,151,16,'#fff4cb','left');
    const pulse=Math.floor(clock)%2?'#d6e99e':'#afcc88';rect(c,579,164,6,6,pulse);text(c,'WAITING FOR THE HOST',595,171,9,'#b9d6c3','left');
    // Left: a genuine serpentine queue with brass posts and mint belts.
    sign(c,'QUEUE THIS WAY',121,225,258);
    for(const wall of WALLS.slice(0,5)){
      const x=OX+wall.x*S,y=OY+wall.y*S,w=wall.w*S,h=wall.h*S;
      rect(c,x,y-13,Math.max(w,4),Math.max(h,4),'#719b88');
      if(w>h){rect(c,x,y-13,w,2,'#a9c5a5');for(let k=0;k<=3;k++)post(c,x+w*k/3,y);}
      else{post(c,x,y);post(c,x,y+h);}
    }
    for(const [x,y] of [[13,10],[4,12],[13,14]])arrow(c,OX+x*S,OY+y*S);
    sign(c,'HANG OUT · NO ELIMINATIONS',108,494,310,'#fff8dd','#647b64');
    for(let i=0;i<4;i++){
      const x=147+i*70;rect(c,x,543,40,19,'#dfd1b1');text(c,String(i+1).padStart(2,'0'),x+20,557,11,'#9b8c68');
    }
    // Right: a small hopping course over a harmless cloud pool.
    rect(c,OX+15.5*S,OY+7.5*S,12.5*S,9.5*S,'#89b5b3');
    rect(c,OX+15.5*S+4,OY+7.5*S+4,12.5*S-8,9.5*S-8,'#b9dbd6');
    for(let i=0;i<8;i++){
      const x=514+(i*59)%330,y=263+(i*41)%227;
      rect(c,x+Math.sin(clock*.7+i)*4,y,25,3,'#e8f4e5');rect(c,x+7,y-3,12,3,'#e8f4e5');
    }
    sign(c,'HOP WHILE YOU WAIT',540,202,255,'#e4edd3');
    const self=g.players.find(p=>p.id===me);
    COURSE.forEach((r,i)=>{
      const x=OX+r.x*S,y=OY+r.y*S,w=r.w*S,h=r.h*S,passed=(self?.checkpoint??0)>i;
      rect(c,x+3,y+8,w,h,'#739a8d55');rect(c,x,y+4,w,h,'#6e8f7c');rect(c,x,y,w,h-3,passed?'#cee0a6':'#f2cf8f');
      rect(c,x+3,y+3,w-6,5,passed?'#e9f0c9':'#fff0c9');rect(c,x+4,y+11,w-8,h-19,passed?'#b8ce8c':'#e5b977');
      text(c,String(i+1).padStart(2,'0'),x+w/2,y+h/2+5,16,'#806d48');
      if(i===4){rect(c,x+11,y-26,4,27,'#648a73');rect(c,x+15,y-26,26,15,'#da9291');text(c,'★',x+28,y-14,11,'#fff0d4');}
    });
    text(c,'START ↑',OX+17.5*S,OY+18.3*S,11,'#688a70');
    const reward=g.rainbowWinner?(g.rainbowWinner===me?'YOU UNLOCKED THE RAINBOW!':'RAINBOW: '+g.rainbowWinnerName.slice(0,16)):'FIRST FINISHER WINS RAINBOW SKIN';
    sign(c,reward,509,563,340,g.rainbowWinner?'#f4e7f5':'#f8f4df',g.rainbowWinner?'#8d64a2':'#668377');
    // Smooth remote movement, but snap on joins and respawns instead of sliding through the map.
    const ids=new Set(g.players.map(p=>p.id));for(const id of this.positions.keys())if(!ids.has(id))this.positions.delete(id);
    for(const p of [...g.players].sort((a,b)=>a.y-b.y)){
      const prev=this.positions.get(p.id),snap=p.id===me||!prev||Math.hypot(prev.x-p.x,prev.y-p.y)>2;
      const k=snap?1:Math.min(1,dt*16),pos={x:prev?prev.x+(p.x-prev.x)*k:p.x,y:prev?prev.y+(p.y-prev.y)*k:p.y};this.positions.set(p.id,pos);
      const x=OX+pos.x*S,y=OY+pos.y*S;
      const age=p.fallAt===null?0:Math.max(0,(p.simTime??g.time)-p.fallAt);
      const jump=p.jump>0?Math.sin((1-p.jump/g.jumpDuration)*Math.PI)*32:0;
      rect(c,x-18,y+9,36,6,'#4c77663a');
      c.save();if(p.fallAt!==null)c.globalAlpha=Math.max(0,1-age/g.fallTime);
      const py=y-jump+age*age*180;
      sprite(c,x,py,COLORS[p.color??0],2.3,p.face,p.jump>0?-1:Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*9)%2:0,false,hatImage(p.hat),p.skin,clock);
      const label=(p.id===host?'♛ ':'')+(p.id===me?'YOU':p.name.slice(0,10)),width=Math.max(35,label.length*6+12);
      rect(c,x-width/2,py-63,width,17,p.id===me?'#f4ffda':'#fffef0');text(c,label,x,py-51,10,'#456950');c.restore();
    }
    drawPartyPanel(c,210,607,540,31,'panel',8);
    text(c,'PRACTICE LOOP  '+(self?.checkpoint??0)+'/5  ·  LAPS '+(self?.laps??0)+'  ·  '+(g.rainbowWinner?'RAINBOW CLAIMED':'ONE RAINBOW TO WIN'),480,628,11,'#66816a');
  }
}
