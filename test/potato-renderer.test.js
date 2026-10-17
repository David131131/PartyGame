import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer} from '../public/potato.js';
import {Renderer} from '../public/potatoRenderer.js';
import {cameraFor} from '../public/renderer.js';

test('hot potato: teleports snap network interpolation and the follow camera without mutating snapshots',()=>{
  const noop=()=>{},c={save:noop,restore:noop,translate:noop,scale:noop,fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,closePath:noop,fill:noop,fillText:noop,measureText:text=>({width:text.length*6}),createLinearGradient:()=>({addColorStop:noop}),globalAlpha:1};
  const renderer=new Renderer({getContext:()=>c}),g=createGame([createPlayer('me','Me'),createPlayer('other','Other')]);
  g.phase='playing';g.time=1;
  renderer.draw(g,'me',1,false,true);
  const p=g.players[0],exit=g.map.tunnels[1];p.x=exit.x+.5;p.y=exit.y+.5;p.teleportedAt=2;g.time=2;
  const before=JSON.stringify(g);renderer.draw(g,'me',2,false,true);
  assert.equal(renderer.positions.get('me').x,p.x);assert.equal(renderer.positions.get('me').y,p.y);
  const target=cameraFor(g,'me',76,960,640,64);
  assert.equal(renderer.camX,target.x);assert.equal(renderer.camY,target.y);
  assert.equal(JSON.stringify(g),before);
});
