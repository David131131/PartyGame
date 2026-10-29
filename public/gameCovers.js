// Hand-built cover icons, painted on a small pixel grid with the game's real slimes.
import {COLORS} from './engine.js';
import {PALETTE} from './colorRush.js';
import {sprite} from './renderer.js';

const W=180,H=100,INK='#413749';
const THEMES={
  skywalker:{bg:'#c2e4ed',fleck:'#d7eff3'},
  potato:{bg:'#efd3b2',fleck:'#f7dfbd'},
  colorrush:{bg:'#d8d1ed',fleck:'#e6dff3'},
  coin:{bg:'#c5dfcb',fleck:'#d9ead5'},
  laser:{bg:'#d5e8ce',fleck:'#e8f3df'},
  rally:{bg:'#bfe0ec',fleck:'#d8eef4'},
  sumo:{bg:'#d1e7ec',fleck:'#e8f6f0'},
  scramble:{bg:'#cee6ed',fleck:'#e9f5eb'}
};
const cache=new Map();
const r=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
function cloud(c,x,y){r(c,x,y,28,5,'#eff8f4');r(c,x+5,y-4,16,5,'#eff8f4');}
function glint(c,x,y,color='#fff2b1'){r(c,x-1,y-4,2,9,color);r(c,x-4,y-1,9,2,color);}
function shadow(c,x,y,w=26){r(c,x-w/2,y,w,3,'#52635d35');r(c,x-w/2+4,y+3,w-8,2,'#52635d22');}
function tile(c,x,y,w,h,fill,light,side){
  r(c,x,y+3,w,h,side);r(c,x,y,w,h-2,fill);
  r(c,x+1,y+1,w-2,2,light);r(c,x+w-2,y+3,1,h-5,side);
}
function grass(c,x,y,seed){
  tile(c,x,y,18,12,seed%2?'#93bd62':'#a4c971','#c8e69a','#527e4e');
  r(c,x+3+(seed%3),y+5,3,1,'#c1db8b');r(c,x+11,y+7,2,2,'#79a355');
}
function coin(c,x,y){
  r(c,x-4,y-7,8,14,'#87522e');r(c,x-6,y-5,12,10,'#87522e');
  r(c,x-3,y-6,6,12,'#f8c845');r(c,x-5,y-4,10,8,'#f8c845');
  r(c,x+3,y-3,2,8,'#d89128');r(c,x-3,y-5,5,2,'#fff394');
  r(c,x,y-2,1,5,'#c48725');r(c,x-2,y,5,1,'#c48725');
  r(c,x-1,y+1,1,1,'#c48725');r(c,x+1,y+1,1,1,'#c48725');
  r(c,x-3,y-2,1,1,'#fffbe1');
}
function bomb(c,x,y){
  r(c,x-6,y-10,12,20,INK);r(c,x-9,y-7,18,14,INK);
  r(c,x-7,y-6,13,12,'#383a4f');r(c,x-5,y-6,4,4,'#a3a8ba');
  r(c,x-2,y-14,5,5,'#a68a63');r(c,x,y-19,2,6,'#695160');
  r(c,x+1,y-22,4,4,'#ffc653');r(c,x+5,y-25,2,3,'#fff3a6');
  r(c,x+6,y-20,4,2,'#ea8156');r(c,x-4,y-25,2,3,'#ea8156');
}
function crate(c,x,y){
  r(c,x,y+3,17,18,'#805b48');r(c,x+1,y,15,17,'#c29967');
  r(c,x+3,y+2,11,2,'#efd19b');r(c,x+3,y+7,11,1,'#916c4d');
  for(let i=0;i<4;i++)r(c,x+3+i*3,y+10+i,3,2,'#efd19b');
}
function skywalker(c){
  cloud(c,19,25);cloud(c,137,47);r(c,25,62,2,2,'#eff8f4');
  // A thin floating lawn: the spent tiles have no grass or brown soil underneath.
  const holes=new Set([0,4,12,17]);
  for(let row=0;row<3;row++)for(let col=0;col<6;col++){
    const i=row*6+col,x=36+col*18,y=52+row*12;
    if(holes.has(i))continue;
    if(i===7)tile(c,x,y,18,12,'#edb74e','#ffe68e','#9f703f');
    else if(i===6||i===13)tile(c,x,y,18,12,'#e9826a','#ffb298','#a85459');
    else grass(c,x,y,i);
  }
  shadow(c,91,65,32);sprite(c,91,49,COLORS[0],2,1,-1);
  shadow(c,125,78,17);sprite(c,125,72,COLORS[1],1,-1,0);
  // A block falling away, with two small pieces trailing toward the void.
  tile(c,38,88,16,7,'#e9826a','#ffb298','#a85459');r(c,59,89,3,3,'#e9826a');
  r(c,73,87,2,3,'#edb74e');glint(c,117,20,'#f6f8d4');
}
function potato(c){
  for(let row=0;row<3;row++)for(let col=0;col<6;col++){
    const x=35+col*18,y=52+row*12;
    tile(c,x,y,18,12,(row+col)%2?'#e9c59b':'#f1d5aa','#fae5bc','#bc9678');
  }
  // The courtyard's raised teal plaza and its continuous stair front.
  r(c,68,52,55,23,'#397781');r(c,70,49,51,20,'#62aaa1');
  for(let i=0;i<3;i++){r(c,83,69+i*4,24,3,'#d8b382');r(c,83,69+i*4,24,1,'#f8dfb0');}
  crate(c,129,63);crate(c,38,40);
  tile(c,112,78,19,12,'#efca65','#fff0a3','#a57e45');
  for(let i=0;i<3;i++){r(c,117+i,81+i,2,2,'#9b783c');r(c,117+i,85-i,2,2,'#9b783c');}
  shadow(c,91,61,31);sprite(c,91,56,COLORS[6],2,1,1);bomb(c,116,29);
  sprite(c,55,75,COLORS[4],1,1,0);
  r(c,53,57,11,2,'#fff0c9');r(c,47,63,12,2,'#fff0c9');r(c,62,50,6,2,'#fff0c9');
}
function colorrush(c){
  const order=[9,12,6,0,15,3,0,3,12,3,6,15,9,0,3,12,3,6,15,3,9,12,3,6];
  const holes=new Set([0,5,18,23]);
  r(c,45,49,92,44,'#9285ad');
  for(let row=0;row<4;row++)for(let col=0;col<6;col++){
    const i=row*6+col,p=PALETTE[order[i]],x=46+col*15,y=48+row*11;
    if(holes.has(i)){r(c,x+1,y+1,13,9,'#aaa0ca');continue;}
    tile(c,x,y,15,11,p.fill,p.light,p.dark);
  }
  // The large orange callout is a color cue, never words or a second game title.
  r(c,72,5,38,23,'#785385');r(c,69,8,44,17,'#785385');
  r(c,72,8,38,16,'#fff7df');r(c,82,10,18,12,PALETTE[3].dark);
  r(c,83,11,16,9,PALETTE[3].fill);r(c,86,27,9,2,'#785385');r(c,89,29,3,2,'#785385');
  shadow(c,98,67,29);sprite(c,98,59,COLORS[3],2,-1,0);
  sprite(c,65,78,COLORS[4],1,1,0);
  const p=PALETTE[12];tile(c,138,88,13,8,p.fill,p.light,p.dark);
  r(c,142,80,2,3,'#b6a0d8');glint(c,46,25,'#f6f0db');
}
function coindash(c){
  for(let row=0;row<3;row++)for(let col=0;col<6;col++){
    tile(c,36+col*18,53+row*12,18,12,(row+col)%2?'#6fa69a':'#80b7a2','#a7d1b0','#4c817e');
  }
  r(c,36,85,108,5,'#e4d2a3');r(c,36,85,108,2,'#f9e9bd');
  // The actual mint's stepped pool, pedestal and gold spout, reduced to bold blocks.
  r(c,90,52,38,20,'#527e7d');r(c,93,49,32,18,'#f2dba1');
  r(c,96,52,26,11,'#70b9ad');r(c,99,54,20,7,'#add8bf');
  r(c,105,37,8,19,'#b78d4e');r(c,102,36,14,4,'#f3cf79');
  r(c,107,40,2,12,'#fce1a2');
  shadow(c,73,73,31);sprite(c,73,67,COLORS[0],2,1,0);
  sprite(c,132,77,COLORS[1],1,-1,1);
  for(const [x,y] of [[91,23],[112,15],[133,31],[48,76],[103,82]])coin(c,x,y);
  r(c,124,15,2,2,'#f8e6ab');r(c,126,20,2,2,'#f8e6ab');
  // One shared depot, represented by a single gold deposit slot.
  r(c,112,87,27,9,'#a48654');r(c,114,84,23,10,'#f5db98');
  r(c,118,87,15,3,'#71614e');r(c,117,84,17,2,'#fff0bd');glint(c,55,26);
}
function laserhop(c){
  for(let row=0;row<3;row++)for(let col=0;col<6;col++)tile(c,36+col*18,53+row*12,18,12,(row+col)%2?'#c4d9ac':'#dfebc6','#f1f5da','#9ab296');
  for(const x of [100,138]){
    r(c,x-3,38,7,52,'#ed75ac55');r(c,x-1,38,3,52,'#df3e87');r(c,x,38,1,52,'#fff9dd');
    r(c,x-5,34,10,5,'#6d4b7c');r(c,x-5,89,10,5,'#6d4b7c');r(c,x-2,35,4,2,'#f4bbd4');
  }
  shadow(c,85,72,27);sprite(c,85,44,COLORS[0],2,1,-1);
  shadow(c,56,85,18);sprite(c,56,78,COLORS[1],1,1,1);
  glint(c,121,24,'#fff0b5');r(c,109,61,3,3,'#ffd77b');r(c,131,76,2,3,'#ffd77b');
}
function rally(c){
  // Jelly Gardens straight: grass, a wide road with a checkered line, a kart
  // with its slime driver and a couple of roadside trees.
  r(c,0,66,180,34,'#9ec77f');
  r(c,0,78,180,3,'#8ab56e');
  r(c,20,96,36,10,'#c9a17a');r(c,24,96,14,10,'#5d4a63');
  r(c,34,74,190,40,'#c9b8a3');r(c,34,80,190,4,'#e5d6bd');
  for(let col=0;col<10;col++)r(c,92+col*8,86,8,6,col%2?'#5d4a63':'#fff6da');
  for(let col=0;col<10;col++)r(c,92+col*8,92,8,6,col%2?'#fff6da':'#5d4a63');
  // kart body in slime purple with a driver
  r(c,52,58,52,22,'#6d4b7c');r(c,58,62,40,14,'#8f679e');r(c,62,66,30,8,'#b98cc8');
  r(c,52,74,10,10,'#3f3546');r(c,92,74,10,10,'#3f3546');r(c,55,77,4,4,'#c9c0cf');r(c,95,77,4,4,'#c9c0cf');
  r(c,86,50,16,10,'#8a6a58');r(c,88,52,12,6,'#e2c6a2');
  shadow(c,78,84,34);sprite(c,78,44,COLORS[0],1.7,1,-1);
  // trees + a flag on the right
  r(c,150,60,6,22,'#8a6a58');r(c,138,36,30,26,'#5f8f5b');r(c,142,30,20,22,'#7fb56f');r(c,146,34,10,8,'#b6d992');
  r(c,128,50,2,34,'#8a7a8e');r(c,128,50,20,12,'#f2b8c8');r(c,130,52,16,4,'#fff3da');
  glint(c,60,30,'#fff2b1');
}
function sumo(c){
  cloud(c,10,26);cloud(c,139,31);
  r(c,34,61,112,24,'#765083');r(c,25,52,130,22,'#aa88b1');
  r(c,22,48,136,20,'#f5dfa8');r(c,30,39,120,23,'#fff1c9');r(c,37,34,106,32,'#8fba81');
  for(let row=0;row<3;row++)for(let col=0;col<7;col++)r(c,39+col*14,37+row*8,13,7,(row+col)%2?'#d8e9b9':'#bdd6a2');
  r(c,70,40,38,17,'#eef0c3');r(c,75,43,28,11,'#a9cc91');
  shadow(c,74,57,26);sprite(c,74,56,COLORS[0],1.8,1,1);
  shadow(c,115,57,25);sprite(c,115,50,COLORS[3],1.5,-1,-1);
  for(let i=0;i<3;i++)r(c,89+i*5,41-i*4,3,4,'#fff4b9');
  sprite(c,155,84,COLORS[1],1.1,-1,-1);
  r(c,147,87,4,5,'#fff4d9');r(c,155,93,3,4,'#fff4d9');
  glint(c,98,31,'#ffe39d');glint(c,123,27,'#fcefc7');
}
function scramble(c){
  cloud(c,8,25);cloud(c,134,28);
  tile(c,15,72,39,15,'#c5dfa3','#f7efc8','#8c719f');
  tile(c,66,59,37,14,'#d7c8e5','#f7efc8','#8c719f');
  tile(c,115,64,50,16,'#f2d4a7','#fff1d0','#8c719f');
  r(c,130,29,3,35,'#785a8b');r(c,133,30,20,11,'#a4d398');r(c,136,33,13,3,'#edf3c9');
  r(c,83,5,3,33,'#775784');r(c,76,33,17,18,'#76547e');r(c,78,34,13,13,'#efa3bd');r(c,80,36,9,3,'#ffe2d8');
  r(c,58,77,3,4,'#f6edcb');r(c,59,86,2,3,'#f6edcb');
  shadow(c,49,72,24);sprite(c,51,48,COLORS[0],1.6,1,-1);
  shadow(c,145,64,22);sprite(c,145,55,COLORS[1],1.2,1,1);
  glint(c,109,24);r(c,105,81,3,3,'#f5e2aa');
}
const SCENES={skywalker,potato,colorrush,coin:coindash,laser:laserhop,rally,sumo,scramble};
function iconFor(id){
  if(cache.has(id))return cache.get(id);
  const image=document.createElement('canvas');image.width=W;image.height=H;
  const c=image.getContext('2d');c.imageSmoothingEnabled=false;SCENES[id](c);
  cache.set(id,image);return image;
}
export function drawGameCover(canvas,id){
  const box=canvas.parentElement,cssW=box.clientWidth,cssH=box.clientHeight;
  if(cssW<=0||cssH<=0)return;
  // Fit the complete emblem, even when the shelf is a very short phone row.
  const width=180,height=Math.max(1,Math.round(width*cssH/cssW));
  if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
  const c=canvas.getContext('2d'),theme=THEMES[id];c.imageSmoothingEnabled=false;
  r(c,0,0,width,height,theme.bg);
  for(let i=0;i<15;i++)r(c,(i*37+19)%width,(i*23+9)%height,i%3===0?5:2,2,theme.fleck);
  const scale=Math.min(width/W,height/H),w=Math.round(W*scale),h=Math.round(H*scale);
  c.drawImage(iconFor(id),Math.round((width-w)/2),Math.round((height-h)/2),w,h);
}
export function mountGameCovers(entries){
  const covers=entries.map(([id,canvasId])=>({id,canvas:document.getElementById(canvasId)})).filter(item=>item.canvas);
  const paint=()=>covers.forEach(({id,canvas})=>drawGameCover(canvas,id));
  const observer=new ResizeObserver(paint);covers.forEach(({canvas})=>observer.observe(canvas.parentElement));paint();
  return()=>observer.disconnect();
}
