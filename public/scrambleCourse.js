// World axes: X forward along the course, Y right, Z up. All trap phases are shared.
const deck=(id,x,y,w,h,stage,kind='stone',extra={})=>({id,x,y,w,h,stage,kind,...extra});
export const STAGES=['PRECISION HOPS','HAMMER ALLEY','CLOCKWORK CROSSING','FINAL GAUNTLET'];
export const CHECKPOINTS=[
  {x:3,y:9,deck:'start',name:'START'},
  {x:34.2,y:9,deck:'flag1',name:'HAMMER ALLEY'},
  {x:75.8,y:9,deck:'flag2',name:'CLOCKWORK CROSSING'},
  {x:115,y:9,deck:'flag3',name:'FINAL GAUNTLET'},
  {x:158,y:9,deck:'finish',name:'FINISH'}
];
export const DECKS=[
  deck('start',0,5.8,8,6.4,0),
  deck('jump1',10.1,7.6,3.2,3.2,0,'belt',{beltX:.85,beltY:0}),deck('jump2',15.7,6.4,3,3,0),
  deck('jump3',21.1,8.1,3,3,0,'belt',{beltX:0,beltY:-.7}),deck('jump4',26.4,7.4,3.2,3.2,0),
  deck('flag1',31.8,6.5,5.6,5,0),
  deck('bridge1',37.4,7.9,4.8,2.2,1),deck('island1',42.2,7.2,3,3.6,1),
  deck('bridge2',45.2,8.1,7,1.8,1),deck('island2',52.2,7.2,3.2,3.6,1),
  deck('bridge3',55.4,8,7.4,2,1),deck('island3',62.8,7.2,3.2,3.6,1),
  deck('bridge4',66,8.15,7,1.7,1),deck('flag2',73,6.5,5.6,5,1),
  deck('lift1',80.7,7.5,3,3,2,'moving',{axis:'x',amplitude:.55,period:4.8,phase:0}),
  deck('lift2',85.9,7.5,3,3,2,'moving',{axis:'y',amplitude:1.2,period:5.2,phase:1.2}),
  deck('lift3',91.2,7.6,3,2.8,2,'moving',{axis:'x',amplitude:.55,period:4,phase:1.4}),
  deck('dock',96.4,7.3,3.2,3.4,2),
  deck('belt1',99.6,7.75,4.8,2.5,2,'belt',{beltX:0,beltY:2}),
  deck('belt2',104.4,7.75,4.8,2.5,2,'belt',{beltX:-1.8,beltY:0}),
  deck('punchHall',109.2,7.7,3,2.6,2),deck('flag3',112.2,6.5,5.6,5,2),
  deck('spinnerDeck',117.8,7.2,6.2,3.6,3),
  deck('flip1',126.2,7.65,2.7,2.7,3,'flip',{period:5.4,phase:0}),
  deck('flip2',131.2,6.6,2.7,2.7,3,'flip',{period:5.4,phase:1.7}),
  deck('flip3',136.2,8.15,2.7,2.7,3,'flip',{period:5.4,phase:3.4}),
  deck('flip4',141.2,7.65,2.7,2.7,3,'flip',{period:5.4,phase:.8}),
  deck('finalBridge',146,8.05,8,1.9,3),deck('finish',154,6.5,8,5,3)
];
export const HAZARDS=[
  {id:'spikes1',kind:'spikes',x:17.2,y:7.9,length:2.6,period:3.5,phase:.5,stage:0},
  {id:'spikes2',kind:'spikes',x:28,y:9,length:2.8,period:3.7,phase:1.9,stage:0},
  {id:'hammer1',kind:'hammer',x:40,y:9,amplitude:3.2,period:3.6,phase:0,stage:1},
  {id:'hammer2',kind:'hammer',x:48,y:9,amplitude:3.2,period:3.3,phase:1.5,stage:1},
  {id:'hammer3',kind:'hammer',x:50.8,y:9,amplitude:3.2,period:3.3,phase:4.6,stage:1},
  {id:'slider1',kind:'slider',x:57.6,y:6.2,length:2.1,side:1,period:3.2,phase:.3,stage:1},
  {id:'punch2',kind:'punch',x:60.8,y:10.65,side:-1,period:3.2,phase:1.9,stage:1},
  {id:'hammer4',kind:'hammer',x:68,y:9,amplitude:3.3,period:3.4,phase:.8,stage:1},
  {id:'hammer5',kind:'hammer',x:70.8,y:9,amplitude:3.3,period:3.4,phase:3.2,stage:1},
  {id:'spikes3',kind:'spikes',x:97.9,y:9,length:2.9,period:3.5,phase:1.7,stage:2},
  {id:'punch3',kind:'punch',x:102.1,y:7.15,side:1,period:3.3,phase:.5,stage:2},
  {id:'roller1',kind:'roller',x:107,y:9,length:2.3,period:3.3,phase:2.1,stage:2},
  {id:'sweeper1',kind:'sweeper',x:110.7,y:9,length:1.5,period:4.1,phase:1,stage:2},
  {id:'sweeper2',kind:'sweeper',x:121,y:9,length:1.9,period:3.8,phase:0,stage:3},
  {id:'spikes4',kind:'spikes',x:132.55,y:7.95,length:2.3,period:3.6,phase:.9,stage:3},
  {id:'crusher1',kind:'crusher',x:148.4,y:9,length:1.9,period:3.1,phase:.4,stage:3},
  {id:'hammer7',kind:'hammer',x:151.3,y:9,amplitude:3.3,period:3.1,phase:3,stage:3}
];
// Optional bells help runners in the trial just completed; no gate requires a partner.
export const ASSIST_SWITCHES=[
  {id:'bell1',checkpoint:1,x:35.3,y:10.2,stage:0,targets:['spikes2']},
  {id:'bell2',checkpoint:2,x:76.7,y:10.2,stage:1,targets:['hammer4','hammer5']},
  {id:'bell3',checkpoint:3,x:115.9,y:10.2,stage:2,targets:['roller1','sweeper1']}
].map(s=>({...s,duration:2.2,recovery:.35,cooldown:10,radius:1.65}));
const mod=(v,n)=>((v%n)+n)%n;
export function deckAt(spec,time=0){
  const pose={...spec};
  if(spec.kind==='moving')pose[spec.axis]+=Math.sin(time*Math.PI*2/spec.period+spec.phase)*spec.amplitude;
  if(spec.kind==='flip'){
    const age=mod(time+spec.phase,spec.period);pose.mode=age<3.5?'solid':age<4.2?'warning':'open';
    pose.openIn=age<4.2?4.2-age:0;
  }
  return pose;
}
export const contains=(r,x,y,margin=0)=>Boolean(r)&&x>=r.x-margin&&x<=r.x+r.w+margin&&y>=r.y-margin&&y<=r.y+r.h+margin;
export function floorAt(x,y,time=0){
  for(let i=DECKS.length-1;i>=0;i--){const d=deckAt(DECKS[i],time);if(d.mode!=='open'&&contains(d,x,y))return d;}
  return null;
}
function hazardPose(h,time){
  if(h.kind==='hammer'){
    const angle=time*Math.PI*2/h.period+h.phase;
    return {...h,y:h.y+Math.sin(angle)*h.amplitude,vy:Math.cos(angle)*h.amplitude*Math.PI*2/h.period,radius:.72};
  }
  if(h.kind==='sweeper')return {...h,angle:time*Math.PI*2/h.period+h.phase};
  if(h.kind==='roller')return {...h,x:h.x+Math.sin(time*Math.PI*2/h.period+h.phase)*.45,z:.43,angle:time*7+h.phase};
  const age=mod(time+h.phase,h.period);
  // Wider rows get a longer warning and a shorter raised interval than the old single patch.
  if(h.kind==='spikes')return {...h,mode:age<.85?'warning':age<1.55?'active':'rest',extension:age<.85?0:age<1?(age-.85)/.15:age<1.4?1:age<1.55?(1.55-age)/.15:0,radius:.3};
  if(h.kind==='crusher'){
    const extension=age<.85?0:age<1.05?(age-.85)/.2:age<1.3?1:age<1.55?(1.55-age)/.25:0;
    return {...h,extension,bottom:3.05-extension*2.9,mode:age<.85?'warning':age<1.55?'active':'rest'};
  }
  const extension=age<.65?0:age<.82?(age-.65)/.17:age<1.1?1:age<1.4?1-(age-1.1)/.3:0;
  if(h.kind==='slider')return {...h,y:h.y+h.side*extension*2.8,extension,mode:age<.65?'warning':age<1.4?'active':'rest',radius:.22};
  return {...h,y:h.y+h.side*extension*2.8,extension,mode:age<.65?'warning':age<1.4?'active':'rest',radius:.62};
}
export function hazardAt(h,time,assists=null){
  const pose=hazardPose(h,time),bell=ASSIST_SWITCHES.find(s=>s.targets.includes(h.id)),state=bell&&assists?.find(s=>s.id===bell.id);
  if(!state||time>=state.until+bell.recovery||time<state.pressedAt)return pose;
  const recovering=time>=state.until;
  const safe={...pose,harmless:true,assisted:!recovering,recovering,mode:recovering?'warning':'safe',extension:0};
  if(h.kind==='hammer')safe.y=h.y-h.amplitude;
  if(h.kind==='punch'||h.kind==='slider')safe.y=h.y;
  if(h.kind==='roller'||h.kind==='sweeper')safe.z=2.65;
  if(h.kind==='crusher')safe.bottom=3.05;
  return safe;
}
// Centers and short bridge staging points; bots still move/jump through real physics.
export const WAYPOINTS=[
  [6.8,9],'jump1','jump2','jump3','jump4',[34.8,9],
  [38,9],[43.5,9],[53.6,9],[64.3,9],[76.4,9],[78,9],
  'lift1','lift2','lift3','dock',[100.2,9],[104.7,9],[109.8,9],[115.7,9],
  [118.6,9],[123.4,9],'flip1','flip2','flip3','flip4',[146.8,9],[155.8,9],[159.5,9]
];
export function waypointAt(index,time){
  const point=WAYPOINTS[Math.min(index,WAYPOINTS.length-1)];
  if(Array.isArray(point))return {x:point[0],y:point[1]};
  const d=deckAt(DECKS.find(d=>d.id===point),time);return {x:d.x+d.w/2,y:d.y+d.h/2};
}
