// Golden Gardens: a raised mint, hedge routes and one public exchange.
import {COLORS} from './coin.js';
import {elevationAt} from './coinMap.js';
import {cameraFor,sprite,hatImage} from './renderer.js';
import {drawSpinningCoin as disc} from './coinSprite.js';
import {dropNear,CARD_NAMES,activeNotice} from './coinEvents.js';
import {drawPartyPanel} from './partyUI.js';
const RISE=.48,COIN_SCALE=1.2,P={ink:'#494d43',cream:'#fff1cc',gold:'#eebc4e',teal:'#4d9694'};
const hitAge=(g,p)=>p?.hitAt==null?Infinity:g.time-p.hitAt;
function rect(c,x,y,w,h,color){if(w<=0||h<=0)return;c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function text(c,value,x,y,size=12,color=P.ink,align='center'){c.font=c.partyUI?`${size>=14?'400':'900'} ${Math.round(size)}px ${size>=14?'PartyDisplay':'PartyBody'},sans-serif`:`bold ${Math.round(size)}px monospace`;c.textAlign=align;c.fillStyle=c.partyUI&&color===P.ink?'#4c295c':color;c.fillText(value,Math.round(x),Math.round(y));}
function floor(c,g,x,y,s,tx,ty){
  const kind=g.map.surfaces[ty][tx],even=(tx+ty)%2===0,seed=(tx*31+ty*47)%23;
  const base=kind==='mosaic'?(even?'#6ca9a1':'#609c98'):kind==='garden'?(even?'#a7be80':'#9db577'):kind==='orchard'?(even?'#bdd19e':'#b3c794'):kind==='ruins'?(even?'#c2b5aa':'#afa69f'):kind==='rim'?'#979c79':even?'#e9d9b5':'#dfcda8';
  rect(c,x,y,s,s,kind==='garden'?'#8ca76b':kind==='mosaic'?'#467f81':'#b8a780');rect(c,x+1,y+1,s-2,s-2,base);
  if(kind==='garden'){
    for(let i=0;i<4;i++){const px=x+((seed*7+i*13)%31+3)*s/38,py=y+((seed*11+i*7)%31+3)*s/38;rect(c,px,py,s*.1,s*.035,i%2?'#c1d594':'#89a86b');}
    if(seed===2){rect(c,x+s*.45,y+s*.41,s*.08,s*.08,'#fff0b2');rect(c,x+s*.56,y+s*.5,s*.07,s*.07,'#eec7a3');}
  }else if(kind==='mosaic'){
    rect(c,x+2,y+2,s-4,2,'#94c8b5');rect(c,x+s*.42,y+s*.42,s*.16,s*.16,'#d9d399');
  }else if(kind==='ruins'){
    rect(c,x+2,y+2,s-4,2,'#e1d8cc');rect(c,x+s*.3,y+s*.3,2,s*.4,'#8d8582');rect(c,x+s*.3,y+s*.7,s*.3,2,'#8d8582');
  }else if(kind==='orchard'){
    rect(c,x+2,y+2,s-4,2,'#d9e4b9');if(seed%3===0){rect(c,x+s*.3,y+s*.4,s*.22,2,'#8fac7c');rect(c,x+s*.5,y+s*.6,s*.14,2,'#8fac7c');}
  }else if(kind==='depot'){
    rect(c,x+2,y+2,s-4,s-4,even?'#e5e0bf':'#d6d5b4');rect(c,x+3,y+3,s-6,3,'#f9f3d5');
    if((tx+ty)%3===0)rect(c,x+s*.43,y+s*.43,s*.14,s*.14,'#8aaf9c');
  }else{rect(c,x+2,y+2,s-4,2,'#f7e8c8');if(seed<9)rect(c,x+s*.2,y+s*.7,s*.22,2,'#c4b18e');}
}
function steps(c,g,ox,oy,s){
  for(const stair of g.map.stairs){
    const x=ox+stair.x*s,y=oy+stair.y*s,vertical=stair.dir==='north'||stair.dir==='south',reverse=stair.dir==='south'||stair.dir==='east';
    for(let i=0;i<8;i++){
      const a=i/8,level=reverse?1-(i+.5)/8:(i+.5)/8,z=level*s*RISE;
      rect(c,x+(vertical?1:a*s),y+(vertical?a*s:0)-z,vertical?s-2:s/8+1,vertical?s/8+s*RISE/8+1:s,'#ac9a74');
      rect(c,x+(vertical?2:a*s+1),y+(vertical?a*s:0)-z,vertical?s-4:s/8-1,vertical?Math.max(2,s/8-1):s-2,i%2?'#f0dbac':'#e6cc98');
    }
  }
}
function obstacle(c,g,o,ox,oy,s){
  const z=elevationAt(g,o.x+.5,o.y+.5)*s*RISE,x=ox+o.x*s,y=oy+o.y*s-z,w=o.w*s,h=o.h*s;
  const rise=s*(o.kind==='hedge'?.68:o.kind==='pillar'?1.3:o.kind==='rail'?.26:.55),bottom=y+h;
  rect(c,x+6,bottom-3,w+8,10,'#4f624137');
  if(o.kind==='hedge'){
    rect(c,x+3,y+h*.17-rise,w-6,h*.83+rise,'#3f704f');rect(c,x+5,y+h*.1-rise,w-10,h*.77,'#7da35d');
    rect(c,x+7,y+h*.1-rise,w-14,4,'#b6ce83');rect(c,x+4,bottom-12,w-8,10,'#527c50');
    for(let i=0;i<o.w*o.h*5;i++)rect(c,x+(i*23%(Math.max(1,w-16)))+8,y+h*.17-rise+(i*17%Math.max(1,h*.59)),s*.16,s*.08,i%2?'#93b66b':'#658f56');
  }else if(o.kind==='crate'){
    rect(c,x+5,y+8-rise,w-10,h-10+rise,'#825c40');rect(c,x+8,y+10-rise,w-16,h-15,'#d6ad6b');
    rect(c,x+8,bottom-rise,w-16,rise-4,'#b18450');rect(c,x+12,y+12-rise,w-24,4,'#f1d096');
    for(let j=1;j<4;j++)rect(c,x+10,y+8-rise+j*h*.19,w-20,2,'#a67a4d');
    for(let j=0;j<6;j++)rect(c,x+12+j*(w-30)/6,bottom-rise+6+j*(rise-13)/6,s*.12,3,'#efd199');
  }else{
    const rail=o.kind==='rail',pillar=o.kind==='pillar';
    rect(c,x+3,y+10-rise,w-6,h-10+rise,'#938970');rect(c,x+5,y+8-rise,w-10,h-13,'#e5d3a9');
    rect(c,x+5,y+9-rise,w-10,4,'#fff1cb');rect(c,x+5,bottom-rise,w-10,rise-3,'#b7a27c');
    for(let row=0;row<3;row++)rect(c,x+6,bottom-rise+row*rise/3,w-12,2,'#917f61');
    if(pillar){rect(c,x-1,y+3-rise,w+2,8,'#b29865');rect(c,x-3,y-rise,w+6,5,'#f5dfa2');rect(c,x+w*.4,y+16-rise,w*.2,h*.3,'#e0bb60');}
    if(rail){rect(c,x+2,y+6-rise,w-4,5,'#f7e0a1');rect(c,x+w*.4,y-rise,w*.2,8,'#d9bd7e');}
  }
}
function fountain(c,g,ox,oy,s,clock){
  const x=ox+g.vault.x*s,y=oy+g.vault.y*s-s*RISE,u=s/38;
  rect(c,x-54*u,y-37*u,108*u,80*u,'#9e997a');rect(c,x-50*u,y-42*u,100*u,80*u,'#eeddb2');
  rect(c,x-44*u,y-36*u,88*u,68*u,'#527f82');rect(c,x-40*u,y-32*u,80*u,60*u,'#79b9b0');
  rect(c,x-34*u,y-26*u,68*u,48*u,'#a2d0bb');
  for(let i=0;i<7;i++)rect(c,x+Math.sin(clock*.9+i*1.8)*26*u,y+(i*7-22)*u,(7+i%3)*u,u,'#e7f5cb99');
  rect(c,x-21*u,y-13*u,42*u,30*u,'#a17c49');rect(c,x-18*u,y-18*u,36*u,29*u,'#d9b66c');rect(c,x-19*u,y-19*u,38*u,5*u,'#fff0b9');
  rect(c,x-7*u,y-47*u,14*u,30*u,'#bb9656');rect(c,x-12*u,y-49*u,24*u,6*u,'#f3d17f');rect(c,x-4*u,y-45*u,4*u,25*u,'#edcf8a');
  disc(c,x,y-65*u+Math.sin(clock*2)*2*u,1.8*u*COIN_SCALE,clock*.35);
  // A short pulse only at each authoritative five-second eruption.
  const pulse=g.time-(g.nextSpawnAt-g.spawnInterval);
  for(let i=0;pulse>=0&&pulse<.75&&i<5;i++){
    const t=(pulse+i*.07)/1.1,side=i%2?1:-1;
    rect(c,x+side*t*35*u,y-45*u-Math.sin(t*Math.PI)*30*u,3*u,4*u,i%2?'#fff1ac':'#eec75c');
  }
  text(c,'COIN FOUNTAIN',x,y+50*u,Math.max(9,7*u),'#375f60');
}
function exchange(c,g,ox,oy,s,clock){
  const x=ox+g.bank.x*s,y=oy+g.bank.y*s-elevationAt(g,g.bank.x,g.bank.y)*s*RISE,w=s*2.7,h=s*1.65,u=s/38;
  // The dotted circle marks the actual dwell radius, beyond the deposit mat.
  for(let i=0;i<40;i++){const a=i*Math.PI/20,r=g.bankRange*s;rect(c,x+Math.cos(a)*r-u,y+Math.sin(a)*r-u,2*u,2*u,'#c49b4e');}
  rect(c,x-w/2,y-h/2,w,h,'#7e683c');rect(c,x-w/2+3,y-h/2+3,w-6,h-6,'#f4cd67');
  rect(c,x-w/2+8,y-h/2+8,w-16,h-16,'#f9e6a5');
  for(const sign of [-1,1]){rect(c,x+sign*w*.38-2*u,y-h*.34,4*u,h*.68,'#c49b4e');rect(c,x+sign*w*.38-4*u,y-h*.34,8*u,3*u,'#fff3c5');}
  rect(c,x-13*u,y-8*u,26*u,14*u,'#9c7a40');rect(c,x-10*u,y-6*u,20*u,4*u,'#4c5141');
  rect(c,x-w*.65,y-h*.72,w*1.3,14*u,'#4a6150');text(c,'SHARED DEPOT',x,y-h*.49,Math.max(12,8*u),'#fff7d6');
  text(c,'STAY 1.5s TO BANK',x,y+h*.37,Math.max(12,7*u),'#705635');
  for(const p of g.players){
    const age=p.bankedAt===null?Infinity:g.time-p.bankedAt;if(age<0||age>.8)continue;
    c.save();c.globalAlpha=1-age/.8;for(let i=0;i<8;i++){const angle=i*Math.PI/4,r=(.6+age)*s;rect(c,x+Math.cos(angle)*r,y+Math.sin(angle)*r,3*u,3*u,i%2?'#fff4bc':P.gold);}text(c,`+${p.lastDeposit} BANKED${p.lastMultiplier===2?' · x2!':''}`,x,y-h*.7-age*25,14,'#fff3b5');c.restore();
  }
}
function supply(c,g,d,ox,oy,s,u){
  const opened=d.openedBy!==null,openAge=opened?g.time-d.openedAt:0;
  if(opened&&openAge>1)return;
  const fall=Math.max(0,Math.min(1,(d.landAt-g.time)/g.dropFallDuration)),x=ox+d.x*s,ground=oy+d.y*s-elevationAt(g,d.x,d.y)*s*RISE,y=ground-fall*3.8*s;
  rect(c,x-10*u,ground+5*u,20*u,3*u,'#5d58433d');
  if(x<-70||x>1030||y<-260||y>720)return;
  c.save();if(opened)c.globalAlpha=1-openAge;
  if(fall>0){
    rect(c,x-24*u,y-62*u,48*u,8*u,'#e97d5d');rect(c,x-30*u,y-54*u,60*u,13*u,'#ffdf9b');
    rect(c,x-27*u,y-41*u,54*u,5*u,'#e97d5d');rect(c,x-3*u,y-60*u,6*u,23*u,'#fff5d2');
    for(const side of [-1,1])for(let i=0;i<10;i++)rect(c,x+side*(24-i*1.7)*u,y+(-36+i*2.7)*u,u,4*u,'#645747');
  }
  rect(c,x-14*u,y-14*u,28*u,27*u,'#635544');rect(c,x-12*u,y-12*u,24*u,23*u,'#d5a664');
  rect(c,x-12*u,y-12*u,24*u,5*u,'#ffe0a1');rect(c,x-3*u,y-12*u,6*u,23*u,'#81ad95');
  rect(c,x-8*u,y-6*u,16*u,13*u,'#f7edc4');text(c,opened?'!':'?',x,y+4*u,11*u,'#886243');
  if(opened){text(c,CARD_NAMES[d.card],x,y-28*u-openAge*20,8*u,'#fff4ca');}
  else{rect(c,x-27*u,y+18*u,54*u,12*u,'#5c6150');text(c,fall>0?'INCOMING':'HOLD 3s',x,y+27*u,8*u,'#fff2c4');}
  c.restore();
}
function drawCoin(c,g,coin,ox,oy,s,zoom,clock){
  const age=g.time-coin.bornAt,burst=coin.kind==='spill'&&Number.isFinite(coin.fromX)&&age>=0&&age<g.burstDuration;
  const airborne=coin.kind==='mint'&&g.time<coin.pickupAt,from=burst?{x:coin.fromX,y:coin.fromY}:g.vault;
  let wx=coin.x,wy=coin.y,z=elevationAt(g,coin.x,coin.y)*RISE;
  if(airborne||burst){
    const t=Math.max(0,Math.min(1,age/(burst?g.burstDuration:coin.pickupAt-coin.bornAt))),distance=Math.hypot(coin.x-from.x,coin.y-from.y);
    wx=from.x+(coin.x-from.x)*t;wy=from.y+(coin.y-from.y)*t;
    z=elevationAt(g,from.x,from.y)*RISE*(1-t)+z*t+(burst?.65:.95)*(1-t)+Math.sin(t*Math.PI)*(burst?.75:2+distance*.07);
  }
  const x=ox+wx*s,y=oy+wy*s-z*s;if(x<-30||x>990||y<-40||y>670)return;
  if(!airborne){const sx=ox+coin.x*s,sy=oy+coin.y*s-elevationAt(g,coin.x,coin.y)*s*RISE;rect(c,sx-6*zoom,sy+6*zoom,12*zoom,2*zoom,'#625a3933');}
  else for(let i=1;i<4;i++)rect(c,x-i*2*zoom,y+i*3*zoom,(4-i)*zoom,zoom,i%2?'#ffe18377':'#fff3bf88');
  disc(c,x,y,(airborne?1.05:1)*zoom*COIN_SCALE,clock,coin.id);
  if(coin.id%3===0)rect(c,x+9*zoom,y-9*zoom,2*zoom,2*zoom,'#fff9cb');
}
function impact(c,g,p,ox,oy,s,u){
  const age=hitAge(g,p);if(age<0||age>.45)return;
  const x=ox+p.hitX*s,y=oy+p.hitY*s-elevationAt(g,p.hitX,p.hitY)*s*RISE-15*u;
  c.save();c.globalAlpha=1-age/.45;
  for(let i=0;i<10;i++){
    const angle=i*Math.PI/5+p.hitSerial*.7,r=(5+age*95)*u;
    rect(c,x+Math.cos(angle)*r,y+Math.sin(angle)*r,Math.max(1,4-age*7)*u,2*u,i%2?'#fff4b7':'#e9ae3e');
  }
  if(age<.12){rect(c,x-11*u,y-2*u,22*u,4*u,'#fff8db');rect(c,x-2*u,y-11*u,4*u,22*u,'#fff8db');}
  c.restore();
}
function angry(c,x,y,u,age){
  const bob=Math.sin(age*10)*u;y+=bob;
  rect(c,x-10*u,y-10*u,20*u,18*u,'#79534c');rect(c,x-8*u,y-8*u,16*u,14*u,'#ffe9c8');
  rect(c,x-8*u,y+7*u,4*u,3*u,'#79534c');
  rect(c,x-5*u,y-4*u,3*u,u,'#bb5344');rect(c,x-4*u,y-3*u,3*u,u,'#bb5344');
  rect(c,x+2*u,y-4*u,3*u,u,'#bb5344');rect(c,x+u,y-3*u,3*u,u,'#bb5344');
  rect(c,x-4*u,y-u,2*u,2*u,'#67433e');rect(c,x+2*u,y-u,2*u,2*u,'#67433e');
  rect(c,x-2*u,y+3*u,4*u,u,'#bb5344');rect(c,x-u,y+2*u,2*u,u,'#bb5344');
  rect(c,x+6*u,y-9*u,u,4*u,'#c8584b');rect(c,x+4*u,y-7*u,5*u,u,'#c8584b');
}
function drawPlayer(c,g,p,pos,ox,oy,s,zoom,clock,me,preview){
  const x=ox+pos.x*s,y=oy+pos.y*s-elevationAt(g,pos.x,pos.y)*s*RISE,color=COLORS[p.color??g.players.indexOf(p)%COLORS.length],u=zoom;
  rect(c,x-14*u,y+5*u,28*u,7*u,'#425b433f');
  if(p.dashLeft>0)for(let i=3;i>0;i--){c.save();c.globalAlpha=(4-i)*.13;sprite(c,x-p.dashX*i*15*u,y-p.dashY*i*15*u,color,2*u,p.face,0,true,null,p.skin,clock);c.restore();}
  const walk=!preview&&Math.abs(p.dx)+Math.abs(p.dy)>.1?Math.floor(clock*12)%2:0;
  sprite(c,x,y,p.alive?color:'#a4aaa5',2*u,p.face,walk,false,hatImage(p.hat),p.skin,clock);
  const label=p.id===me?'YOU':p.name.slice(0,12),width=label.length*6*u+12*u;
  rect(c,x-width/2,y-48*u,width,15*u,p.id===me?'#eff9df':'#fffaeced');text(c,label,x,y-37*u,10*u,p.id===me?'#3c6436':P.ink);
  if(p.carried>0){
    const top=y-64*u;
    if(c.partyUI){drawPartyPanel(c,x-27*u,top-13*u,54*u,25*u,'panel',7*u);rect(c,x-3*u,top+10*u,6*u,3*u,'#6e3876');rect(c,x-u,top+13*u,2*u,2*u,'#6e3876');}
    else{rect(c,x-24*u,top-9*u,48*u,18*u,'#6e583d');rect(c,x-22*u,top-7*u,44*u,14*u,'#ffe6a1');}
    // A front-facing copy of the supplied coin stays legible beside the count.
    disc(c,x-13*u,top,.65*u,0);text(c,'× '+p.carried,x-3*u,top+4*u,10*u,P.ink,'left');
  }
  if(p.id===me){rect(c,x-3*u,y-28*u,6*u,3*u,'#e0ffa3');rect(c,x-u,y-25*u,2*u,2*u,'#e0ffa3');}
  if(p.bankProgress>0){rect(c,x-23*u,y+18*u,46*u,5*u,'#4a6150');rect(c,x-22*u,y+19*u,44*u*Math.min(1,p.bankProgress/g.bankDuration),3*u,'#f4cc67');}
  if(p.openProgress>0){rect(c,x-23*u,y+18*u,46*u,5*u,'#6b546e');rect(c,x-22*u,y+19*u,44*u*Math.min(1,p.openProgress/g.dropOpenDuration),3*u,'#e7ae75');}
  if(p.doubleBank){rect(c,x-35*u,y-25*u,16*u,12*u,'#735786');text(c,'x2',x-27*u,y-16*u,9*u,'#fff2bf');}
  if(p.wipeCharges>0){rect(c,x+20*u,y-25*u,19*u,12*u,'#a65240');text(c,'!'+p.wipeCharges,x+29*u,y-16*u,8*u,'#fff2bf');}
  if(p.lightUntil>g.time){rect(c,x+2*u,y-40*u,26*u,12*u,'#4f9ec4');text(c,'LIGHT',x+15*u,y-31*u,8*u,'#eafcff');}
  const frozen=Math.max(0,p.frozenUntil-g.time);
  if(frozen>0){
    for(let i=-3;i<=3;i++){rect(c,x+i*5*u-2*u,y-8*u,5*u,5*u,'#486b88');rect(c,x+i*5*u-u,y-7*u,3*u,2*u,'#d1edf1');}
    rect(c,x-25*u,y+25*u,50*u,13*u,'#486b88');text(c,'BOUND '+frozen.toFixed(1)+'s',x,y+34*u,8*u,'#e7f8f5');
  }
  const age=hitAge(g,p);
  if(age>=0&&age<1.1){angry(c,x+35*u,y-41*u,u,age);c.save();c.globalAlpha=Math.min(1,(1.1-age)*3);
    text(c,p.hitWasOpening?'OPEN INTERRUPTED':p.hitWasBanking?'BANK INTERRUPTED':p.hitLost?'-'+p.hitLost+' COINS':'BONK!',x,y+35*u,8*u,'#ad4b3d');c.restore();}
}
function minimap(c,g,me){
  const x=766,y=16,w=178,h=146;
  if(c.partyUI)drawPartyPanel(c,x,y,w,h,'panel',14);else{rect(c,x,y,w,h,P.ink);rect(c,x+3,y+3,w-6,h-6,'#f6e8c4');}
  text(c,'GOLDEN GARDENS',x+w/2,y+15,10);const scale=Math.min((w-18)/g.cols,(h-32)/g.rows),ox=x+(w-g.cols*scale)/2,oy=y+24;
  for(let ty=0;ty<g.rows;ty++)for(let tx=0;tx<g.cols;tx++)rect(c,ox+tx*scale,oy+ty*scale,scale,scale,g.map.walls[ty][tx]?'#6b8061':g.map.heights[ty][tx]?'#86b7a7':g.map.surfaces[ty][tx]==='orchard'?'#b9ce9a':g.map.surfaces[ty][tx]==='ruins'?'#aaa0a4':'#d8d8a6');
  const d=g.map.depot;rect(c,ox+d.x0*scale,oy+d.y0*scale,(d.x1-d.x0+1)*scale,(d.y1-d.y0+1)*scale,'#87b09b');
  for(let i=0;i<g.coins.length;i+=3){const coin=g.coins[i];rect(c,ox+coin.x*scale,oy+coin.y*scale,2,2,'#c68e30');}
  rect(c,ox+g.bank.x*scale-3,oy+g.bank.y*scale-3,7,7,'#634f37');rect(c,ox+g.bank.x*scale-2,oy+g.bank.y*scale-2,5,5,'#fff6bc');
  for(const d of g.airdrops)if(!d.openedBy){const px=ox+d.x*scale,py=oy+d.y*scale;rect(c,px-4,py-4,8,8,Math.floor(g.time*3)%2?'#ef8860':'#fff3c2');rect(c,px-2,py-2,4,4,'#7e5578');}
  for(const p of g.players){const px=ox+p.x*scale,py=oy+p.y*scale;if(p.id===me)rect(c,px-3,py-3,7,7,'#ffffff');rect(c,px-2,py-2,5,5,COLORS[p.color??0]);}
}
export class Renderer{
  constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d');this.c.imageSmoothingEnabled=false;this.positions=new Map();this.previousPhase='';this.camX=this.camY=null;this.lastClock=0;this.partyUI=false;}
  draw(g,me,clock,preview=false,online=false,followId=null){
    const c=this.c,dt=Math.min(.1,Math.max(0,clock-(this.lastClock||clock)));this.lastClock=clock;c.partyUI=this.partyUI&&!preview;
    if(g.phase!==this.previousPhase&&g.phase==='countdown'){this.positions.clear();this.camX=this.camY=null;}this.previousPhase=g.phase;
    const zoom=preview?Math.min(1,548/(g.rows*38),860/(g.cols*38)):2,s=38*zoom;
    c.clearRect(0,0,960,640);rect(c,0,0,960,640,'#bfd1a9');for(let i=0;i<12;i++)rect(c,(i*137)%960,(i*83)%640,54,14,i%2?'#aec69a':'#c9d8b6');
    let ox,oy;
    if(preview){ox=(960-g.cols*s)/2;oy=(640-g.rows*s)/2;this.camX=this.camY=null;}
    else{const target=cameraFor(g,me,s,960,640,64,followId);if(this.camX===null){this.camX=target.x;this.camY=target.y;}const k=Math.min(1,dt*6);this.camX+=(target.x-this.camX)*k;this.camY+=(target.y-this.camY)*k;ox=-this.camX;oy=-this.camY;}
    const victim=g.players.find(p=>p.id===me),age=hitAge(g,victim),shaking=!preview&&age>=0&&age<.32;
    c.save();if(shaking){const strength=7*(1-age/.32);c.translate(Math.sin(age*125+1)*strength,Math.cos(age*151+2)*strength);}
    const t=g.map.terrace;
    // One continuous front face makes the mint visibly raised above the gardens.
    rect(c,ox+t.x0*s,oy+(t.y1+1)*s-s*RISE,(t.x1-t.x0+1)*s,s*RISE,'#a8926c');
    rect(c,ox+t.x0*s,oy+(t.y1+1)*s-4,(t.x1-t.x0+1)*s,4,'#7c785b');
    for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){
      const px=ox+x*s,py=oy+y*s-g.map.heights[y][x]*s*RISE;if(px+s<0||py+s<0||px>960||py>640)continue;
      if(g.map.surfaces[y][x]!=='stairs')floor(c,g,px,py,s,x,y);
    }
    steps(c,g,ox,oy,s);
    for(const sign of [{x:7,y:g.rows-8.3,name:'GARDEN LOOP',color:'#647e50'},{x:g.cols-6.5,y:5.8,name:'RUINS CUT',color:'#82747b'},{x:g.cols/2-4,y:g.rows-5,name:'SOUTH ROAD',color:'#a38654'}]){
      const x=ox+sign.x*s,y=oy+sign.y*s,w=sign.name.length*5*zoom+12*zoom;
      rect(c,x-w/2,y-8*zoom,w,15*zoom,sign.color);text(c,sign.name,x,y+3*zoom,8*zoom,'#fff4d4');
    }
    for(const spawn of g.spawns){
      const x=ox+spawn.x*s,y=oy+spawn.y*s,color=COLORS[spawn.color%COLORS.length];
      rect(c,x-13*zoom,y+10*zoom,26*zoom,2*zoom,color);rect(c,x-13*zoom,y+8*zoom,2*zoom,5*zoom,color);rect(c,x+11*zoom,y+8*zoom,2*zoom,5*zoom,color);
      rect(c,x+14*zoom,y-13*zoom,2*zoom,25*zoom,'#7b7354');rect(c,x+16*zoom,y-12*zoom,10*zoom,7*zoom,color);
    }
    const d=g.map.depot;rect(c,ox+d.x0*s,oy+d.y0*s,(d.x1-d.x0+1)*s,5*zoom,'#719c87');
    text(c,'COMMON START',ox+(d.x0+d.x1+1)*s/2,oy+(d.y0+.6)*s,Math.max(8,10*zoom),'#466957');
    exchange(c,g,ox,oy,s,clock);
    const queue=[],flying=[];queue.push({depth:g.vault.y+1.3,draw:()=>fountain(c,g,ox,oy,s,clock)});
    const falling=[];for(const d of g.airdrops){if(g.time<d.landAt)falling.push(d);else queue.push({depth:d.y+.1,draw:()=>supply(c,g,d,ox,oy,s,zoom)});}
    for(const coin of g.coins){if((coin.kind==='mint'&&g.time<coin.pickupAt)||(coin.kind==='spill'&&g.time-coin.bornAt<g.burstDuration))flying.push(coin);else queue.push({depth:coin.y,draw:()=>drawCoin(c,g,coin,ox,oy,s,zoom,clock)});}
    const focus=g.players.find(p=>p.id===(followId||me));
    for(const o of g.map.obstacles){
      if(o.kind==='fountain')continue;
      const px=ox+o.x*s,py=oy+o.y*s;if(px+o.w*s<0||py+o.h*s<0||px>960||py-s*2>640)continue;
      const occludes=focus&&focus.x>o.x-.2&&focus.x<o.x+o.w+.2&&focus.y>o.y-.8&&focus.y<o.y+o.h;
      queue.push({depth:o.y+o.h-.1,draw:()=>{c.save();if(occludes)c.globalAlpha=.55;obstacle(c,g,o,ox,oy,s);c.restore();}});
    }
    for(const p of g.players){const old=this.positions.get(p.id)||p,blend=online&&!g.networkView ? .4 : 1,pos={x:old.x+(p.x-old.x)*blend,y:old.y+(p.y-old.y)*blend};this.positions.set(p.id,pos);queue.push({depth:pos.y,draw:()=>drawPlayer(c,g,p,pos,ox,oy,s,zoom,clock,me,preview)});}
    queue.sort((a,b)=>a.depth-b.depth);for(const item of queue)item.draw();for(const coin of flying)drawCoin(c,g,coin,ox,oy,s,zoom,clock);
    for(const d of falling)supply(c,g,d,ox,oy,s,zoom);for(const p of g.players)impact(c,g,p,ox,oy,s,zoom);c.restore();
    if(preview){rect(c,270,12,420,34,P.ink);rect(c,273,15,414,28,P.cream);text(c,'COIN DASH · GOLDEN GARDENS',480,34,14);return;}
    const self=g.players.find(p=>p.id===me);
    if(c.partyUI)drawPartyPanel(c,278,8,434,50,'panel',12);else{rect(c,285,12,420,41,P.ink);rect(c,288,15,414,35,P.cream);}
    text(c,`FIRST TO ${g.targetBank}  ·  SHOWER ${Math.max(0,g.nextSpawnAt-Math.max(0,g.time)).toFixed(1)}s`,495,30,13);
    text(c,`NEXT AIRDROP ${Math.max(0,g.nextDropAt-Math.max(0,g.time)).toFixed(0)}s  ·  ${g.coins.length} COINS`,495,44,10);minimap(c,g,me);
    const notice=activeNotice(g);
    if(notice){const warning=notice.kind==='airdrop';
      if(c.partyUI)drawPartyPanel(c,255,64,482,53,'panel',12);else{rect(c,255,66,482,48,warning?'#a05240':'#70547d');rect(c,258,69,476,42,warning?'#ffe6aa':'#f3e4c9');}
      const detail=warning?'ONE CARD · HOLD 3s TO OPEN · HITS RESET':notice.card==='double'?'NEXT COMPLETED BANK EARNS DOUBLE':notice.card==='wipe'?'NEXT 3 HITS DROP ALL CARRIED COINS':notice.card==='light'?'10s WITHOUT THE HEAVY-LOAD SLOWDOWN':'LEADING RIVAL CANNOT MOVE FOR 5s';
      text(c,notice.text,496,86,13,warning?'#9b4938':'#70547d');text(c,detail,496,103,10,warning?'#976343':'#70547d');}
    if(self){
      const cooldown=Math.max(0,self.dashReadyAt-Math.max(0,g.time)),ready=cooldown<=0;
      if(c.partyUI)drawPartyPanel(c,245,575,470,55,'panel',14);else{rect(c,250,580,460,47,P.ink);rect(c,253,583,454,41,P.cream);}text(c,`CARRY ${self.carried}/${g.carryCap}   ·   BANKED ${self.banked}`,480,600,18);
      text(c,`SHIFT ${ready?'DASH READY':cooldown.toFixed(1)+'s'}  ·  ${self.carried>g.heavyThreshold?'HEAVY LOAD · SLOW':'RETURN TO THE DEPOT'}`,480,617,11,self.carried>g.heavyThreshold?'#b05c3e':ready?'#426e47':'#887050');
      const frozen=Math.max(0,self.frozenUntil-g.time),light=Math.max(0,self.lightUntil-g.time),badges=[self.doubleBank?'NEXT BANK x2':'',self.wipeCharges?'WIPE HITS '+self.wipeCharges:'',frozen>0?'BOUND '+frozen.toFixed(1)+'s':'',light>0?'LIGHT '+light.toFixed(1)+'s':''].filter(Boolean);
      if(badges.length){rect(c,290,484,380,27,frozen>0?'#486b88':'#70547d');text(c,badges.join(' · '),480,502,12,'#fff4d4');}
      const near=dropNear(g,self);
      if(near){const progress=Math.min(1,self.openProgress/g.dropOpenDuration);
        if(c.partyUI)drawPartyPanel(c,327,519,306,55,'panel',12);else{rect(c,330,522,300,49,'#70547d');rect(c,333,525,294,43,P.cream);}
        text(c,`OPENING ${self.openProgress.toFixed(1)} / ${g.dropOpenDuration.toFixed(1)}s`,480,541,14);rect(c,341,548,278,8,'#c8b9ac');rect(c,341,548,278*progress,8,'#c48a6b');text(c,'STAY CLOSE · HITS RESET',480,566,9,'#9e5845');
      }else if(self.bankProgress>0){const progress=Math.min(1,self.bankProgress/g.bankDuration);
        if(c.partyUI)drawPartyPanel(c,327,519,306,55,'panel',12);else{rect(c,330,522,300,49,P.ink);rect(c,333,525,294,43,P.cream);}
        text(c,`BANKING ${self.bankProgress.toFixed(1)} / ${g.bankDuration.toFixed(1)}s`,480,541,14);
        rect(c,341,548,278,8,'#c8c9a4');rect(c,341,548,278*progress,8,'#6d9d7c');text(c,'STAY INSIDE · HITS RESET',480,566,9,'#9e5845');
      }else if(hitAge(g,self)>=0&&hitAge(g,self)<1.1&&self.hitWasBanking){rect(c,330,539,300,29,'#975649');text(c,'BANK INTERRUPTED · TRY AGAIN',480,559,13,'#fff4d4');}
      const bx=ox+g.bank.x*s,by=oy+g.bank.y*s-elevationAt(g,g.bank.x,g.bank.y)*s*RISE;
      if(bx<70||bx>900||by<50||by>550){let x=Math.max(65,Math.min(895,bx)),y=Math.max(70,Math.min(545,by));if(x<200&&y<180)y=195;if(x>750&&y<175)y=190;
        if(c.partyUI)drawPartyPanel(c,x-55,y-16,110,32,'panel',9);else{rect(c,x-52,y-13,104,26,P.ink);rect(c,x-49,y-10,98,20,P.gold);}text(c,'DEPOT · BANK',x,y+4,11);}
      const drop=g.airdrops.filter(d=>!d.openedBy).sort((a,b)=>Math.hypot(a.x-self.x,a.y-self.y)-Math.hypot(b.x-self.x,b.y-self.y))[0];
      if(drop){const dx=ox+drop.x*s,dy=oy+drop.y*s;if(dx<60||dx>900||dy<80||dy>510){const x=Math.max(75,Math.min(875,dx)),y=Math.max(205,Math.min(455,dy));
        if(c.partyUI)drawPartyPanel(c,x-52,y-16,104,32,'panel',9);else{rect(c,x-49,y-13,98,26,'#70547d');rect(c,x-46,y-10,92,20,'#ffe6aa');}text(c,'AIR SUPPLY',x,y+4,11,'#8e5246');}}
    }
  }
}
