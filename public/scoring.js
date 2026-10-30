// One placement policy for solo and authoritative multiplayer. Ties share only
// the points of the positions they occupy; earlier eliminations keep their rank.
export const POINTS={2:[10,5],3:[10,7,4],4:[10,8,6,4],5:[10,8,6,4,2],6:[10,8,6,5,3,2],7:[10,8,6,5,3,2,1],8:[10,8,6,5,4,3,2,1]};
export function compareNumber(a,b){return a===b||Math.abs(a-b)<1e-7?0:a<b?-1:1;}
export const compareSurvival=(a,b)=>Number(b.alive)-Number(a.alive)||compareNumber(b.eliminatedAt??-Infinity,a.eliminatedAt??-Infinity);
export const compareScore=(a,b)=>compareNumber(b.score||0,a.score||0);
export function ranking(players,compare){
  const order=[...players].sort((a,b)=>compare(a,b)||String(a.id).localeCompare(String(b.id))),result=[];
  for(let pos=0;pos<order.length;){
    let end=pos+1;while(end<order.length&&compare(order[pos],order[end])===0)end++;
    for(let i=pos;i<end;i++)result.push({player:order[i],place:pos+1,tied:end-pos>1,tieSize:end-pos});
    pos=end;
  }
  return result;
}
export function resetResults(g){
  g.pointsAwarded=false;
  for(const p of g.players){p.place=null;p.roundPoints=0;p.tied=false;p.tieSize=1;p.connected=true;}
  return g;
}
export function recordDeparture(g,id){
  const p=g.players.find(p=>p.id===id);if(!p)return;
  p.connected=false;
  if(g.phase==='ended'||!p.alive)return;
  p.alive=false;p.eliminatedAt=p.eliminatedAt??p.fallAt??g.time;p.dx=p.dy=0;
}
export function settlePlacements(g,compare){
  const list=ranking(g.players,compare);
  if(g.pointsAwarded)return list;
  const points=POINTS[g.players.length]||[10];
  for(const {player,place,tied,tieSize} of list){
    const value=points.slice(place-1,place-1+tieSize).reduce((n,v)=>n+v,0)/tieSize;
    Object.assign(player,{place,tied,tieSize,roundPoints:value,score:(player.score||0)+value});
  }
  g.pointsAwarded=true;return list;
}
export function awardSurvival(g){
  const list=settlePlacements(g,compareSurvival),top=list.filter(r=>r.place===1);
  // A unique last fall wins by survival order. An exact final double/multi fall
  // remains a draw, with shared first-place points rather than a roster winner.
  g.winners=top.length===1||top.some(r=>r.player.alive)?top.filter(r=>r.player.connected!==false).map(r=>r.player.id):[];
  return list;
}
export const formatPoints=value=>Number(value||0).toFixed(2).replace(/\.?0+$/,'');
export const placeLabel=(place,tied=false)=>(tied?'=':'')+String(place);
