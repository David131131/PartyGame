// Jelly Gardens: a clockwise circuit with an overtaking straight, a double
// hairpin and an S section. Arc length is shared by physics, AI and minimap.
export const TRACK={name:'Jelly Gardens',width:4000,height:2900,roadWidth:300,startWidth:480,
  gridColumns:4,gridSpacing:92,gridRowSpacing:120,
  // The final bend ends well before the grid, so both rows sit on a straight.
  points:[[1250,2440],[1900,2440],[2940,2440],[3470,2160],[3540,1650],
    [3130,1390],[2700,1510],[2390,1320],[2420,980],[3020,830],
    [3280,510],[2830,310],[2060,380],[1690,770],[1300,640],
    [870,400],[410,690],[450,1320],[990,1470],[1450,1370],
    [1740,1690],[1450,1990],[830,1900],[440,2130],[430,2250],
    [520,2440],[850,2440]]};
const wrap=(n,m)=>((n%m)+m)%m;
const spline=(a,b,c,d,t)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
const samples=[];
for(let i=0;i<TRACK.points.length;i++)for(let j=0;j<24;j++){
  const p=[-1,0,1,2].map(k=>TRACK.points[wrap(i+k,TRACK.points.length)]),t=j/24;
  samples.push({x:spline(p[0][0],p[1][0],p[2][0],p[3][0],t),y:spline(p[0][1],p[1][1],p[2][1],p[3][1],t)});
}
let length=0;
for(let i=0;i<samples.length;i++){
  const a=samples[i],b=samples[(i+1)%samples.length];
  a.s=length;a.length=Math.hypot(b.x-a.x,b.y-a.y);a.tx=(b.x-a.x)/a.length;a.ty=(b.y-a.y)/a.length;
  length+=a.length;
}
TRACK.samples=samples;TRACK.length=length;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// The start straight stays broad past the entire grid, then gently merges
// before the first bend. Rendering, terrain and fences all share this width.
export function roadWidthAt(s){
  const d=wrap(s+1000,length)-1000;
  const wide=d< -450?smooth((d+950)/500):d<=800?1:1-smooth((d-800)/1000);
  return TRACK.roadWidth+(TRACK.startWidth-TRACK.roadWidth)*wide;
}
export function gridSlot(index,count){
  const row=Math.floor(index/TRACK.gridColumns),columns=Math.min(TRACK.gridColumns,count-row*TRACK.gridColumns);
  const distance=-110-row*TRACK.gridRowSpacing,lane=(index%TRACK.gridColumns-(columns-1)/2)*TRACK.gridSpacing;
  const at=pointAt(distance);
  return {...at,x:at.x-at.ty*lane,y:at.y+at.tx*lane,distance,lane,row};
}
export function pointAt(s){
  s=wrap(s,length);
  let lo=0,hi=samples.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(samples[mid].s<=s)lo=mid;else hi=mid-1;}
  const p=samples[lo],d=s-p.s;
  return {x:p.x+p.tx*d,y:p.y+p.ty*d,tx:p.tx,ty:p.ty,angle:Math.atan2(p.ty,p.tx),s,width:roadWidthAt(s)};
}
export function nearestRoad(x,y){
  let best=null,distance=Infinity;
  for(const a of samples){
    const along=Math.max(0,Math.min(a.length,(x-a.x)*a.tx+(y-a.y)*a.ty));
    const px=a.x+along*a.tx,py=a.y+along*a.ty,d2=(x-px)**2+(y-py)**2;
    if(d2<distance){distance=d2;best={x:px,y:py,s:wrap(a.s+along,length),tx:a.tx,ty:a.ty};}
  }
  return {...best,distance:Math.sqrt(distance),width:roadWidthAt(best.s)};
}
export function arcDelta(a,b){let d=b-a;if(d>length/2)d-=length;if(d< -length/2)d+=length;return d;}

// One physical stripe for the starting grid, both lap crossings and the finish.
// A lap must cross its paved span in the race direction, not just accumulate s.
export const START_FINISH=Object.freeze({...pointAt(0),depth:48});
function crossLine(before,after,line,margin=0){
  const a=(before.x-line.x)*line.tx+(before.y-line.y)*line.ty;
  const b=(after.x-line.x)*line.tx+(after.y-line.y)*line.ty;
  if(a>0||b<=0||b-a<=1e-8)return null;
  const fraction=-a/(b-a),x=before.x+(after.x-before.x)*fraction,y=before.y+(after.y-before.y)*fraction;
  const lateral=-(x-line.x)*line.ty+(y-line.y)*line.tx;
  return Math.abs(lateral)<=line.width/2+margin?fraction:null;
}
export function crossStartFinish(before,after){return crossLine(before,after,START_FINISH);}
// Intermediate gates span the road and its drivable shoulder. They are earned
// in order by physically crossing, independent of cumulative distance estimates.
export function crossCheckpoint(before,after,index,gates=16){
  return crossLine(before,after,pointAt(index*length/gates),80);
}

// Tire stacks are solid, placed just outside selected bends. The remaining
// grass shoulders can be cut at a speed cost; sequential gates prevent skips.
TRACK.bumpers=[.245,.255,.355,.365,.46,.47,.57,.58,.72,.73,.83,.84].map((f,i)=>{
  const p=pointAt(length*f),side=i%4<2?1:-1,offset=p.width/2+27;
  return {x:p.x-p.ty*offset*side,y:p.y+p.tx*offset*side,radius:25};
});
