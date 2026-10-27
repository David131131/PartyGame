import {standings} from './rally.js';

// Spectating changes only the local camera. Finished cars cannot accept input
// or collide; the race continues independently until the finish deadline.
export function spectatorView(game,me,current=null,direction=0){
  const self=game.players.find(p=>p.id===me)||game.players[0];
  const active=game.phase==='playing'&&self.finishTime!==null;
  if(!active)return {active:false,target:self,candidates:[]};
  const others=standings(game).filter(p=>p.id!==self.id&&p.alive),racing=others.filter(p=>p.finishTime===null);
  // When everybody has crossed, keep a valid camera while the timer runs out.
  const candidates=racing.length?racing:others.length?others:[self];
  const selected=candidates.findIndex(p=>p.id===current),index=selected<0?0:selected;
  const next=((index+Math.sign(direction))%candidates.length+candidates.length)%candidates.length;
  return {active:true,target:candidates[next],candidates};
}
