import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createPlayer,step,TRACK} from '../public/rally.js';
import {spectatorView} from '../public/rallySpectator.js';

function race(){
  const g=createGame(['me','mochi','nova','pixel'].map((id,i)=>createPlayer(id,id,false,i)));
  g.phase='playing';g.time=80;
  for(const [i,p] of g.players.entries())p.progress=TRACK.length*(1.8-i*.1);
  return g;
}
test('Spectating starts only after the local driver crosses, without changing the race',()=>{
  const g=race();g.players[1].finishTime=79;g.firstFinishAt=79;
  assert.equal(spectatorView(g,'me','mochi').active,false);
  g.players[0].finishTime=80;
  const snapshot=JSON.stringify(g),view=spectatorView(g,'me');
  assert.equal(view.active,true);assert.equal(view.target.id,'nova');
  assert.deepEqual(view.candidates.map(p=>p.id),['nova','pixel']);
  assert.equal(JSON.stringify(g),snapshot);
});
test('Previous and next camera controls wrap through racing opponents and preserve manual selection',()=>{
  const g=race();g.players[0].finishTime=80;
  assert.equal(spectatorView(g,'me','mochi',1).target.id,'nova');
  assert.equal(spectatorView(g,'me','pixel',1).target.id,'mochi');
  assert.equal(spectatorView(g,'me','mochi',-1).target.id,'pixel');
  g.players[3].progress=TRACK.length*1.95;
  assert.equal(spectatorView(g,'me','nova').target.id,'nova','a change of rank does not steal the camera');
  g.players[2].alive=false;
  assert.deepEqual(spectatorView(g,'me','nova').candidates.map(p=>p.id),['pixel','mochi']);
  assert.equal(spectatorView(g,'me','nova').target.id,'pixel','retired drivers are skipped');
});
test('A watched driver crossing hands the camera to someone still racing, with a safe all-finished fallback',()=>{
  const g=race();g.players[0].finishTime=80;g.players[1].finishTime=80.2;
  assert.equal(spectatorView(g,'me','mochi').target.id,'nova');
  g.players[2].finishTime=80.4;
  let view=spectatorView(g,'me','nova');assert.equal(view.target.id,'pixel');assert.equal(view.candidates.length,1);
  g.players[3].finishTime=80.6;
  view=spectatorView(g,'me','pixel');assert.equal(view.active,true);assert.equal(view.target.id,'pixel');
  assert.equal(spectatorView(g,'me','pixel',1).target.id,'mochi');
  const solo=createGame([createPlayer('me','Solo')]);solo.phase='playing';solo.players[0].finishTime=1;
  assert.equal(spectatorView(solo,'me').target.id,'me');
});
test('Results and a new race leave spectator mode and restore the local camera',()=>{
  const g=race();g.players[0].finishTime=80;g.firstFinishAt=80;g.time=89.99;
  assert.equal(spectatorView(g,'me','pixel').active,true);step(g,.1);
  assert.equal(g.phase,'ended');assert.equal(spectatorView(g,'me','pixel').active,false);
  assert.equal(spectatorView(g,'me','pixel').target.id,'me');
  const next=createGame(g.players.map(p=>createPlayer(p.id,p.name)));
  assert.equal(spectatorView(next,'me','pixel').active,false);assert.equal(spectatorView(next,'me','pixel').target.id,'me');
});
