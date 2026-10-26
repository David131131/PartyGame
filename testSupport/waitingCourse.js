import assert from 'node:assert/strict';
import {createLobby,stepPlayer} from '../public/waitingRoom.js';
import {INPUT_DT} from '../public/waitingPrediction.js';
// Play the actual course from its normal host spawn; no state setters/API cheats.
export function courseFrames(player={id:'me',name:'Runner',color:4,hat:17,skin:null,score:0}){
  const g=createLobby([player]),p=g.players[0],frames=[];
  function move(x,y,jump=false){
    for(let i=0;i<600;i++){
      const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
      if(d<1e-7&&(!jump||p.jump<1e-8))return;
      const ratio=Math.min(1,d/(g.speed*INPUT_DT));
      const input={seq:frames.length+1,x:d?dx/d*ratio:0,y:d?dy/d*ratio:0,jump:jump&&i===0};
      frames.push(input);stepPlayer(g,p,INPUT_DT,input);
      assert.equal(p.fallAt,null,'planned route stays on the concourse or lands on a pad');
    }
    assert.fail('course waypoint was not reached');
  }
  move(14.7,7);move(14.7,17.8);move(17.5,17.8);move(17.5,16.4);
  move(18.7,15.3);move(20.3,14.5,true);move(21.7,13.3);move(23.3,11.7,true);
  move(23.3,10.3);move(21.7,9.7,true);move(20.3,9.7);move(18.7,10.3,true);
  assert.equal(p.laps,1);return frames;
}
