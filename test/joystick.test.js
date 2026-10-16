import test from 'node:test';
import assert from 'node:assert/strict';
import {stickDirection,createJoystick} from '../public/joystick.js';
import {createGame,createPlayer,step} from '../public/engine.js';

test('joystick dead zone stops drift; every angle and drag distance moves at keyboard speed',()=>{
  for(const [x,y] of [[0,0],[6,8],[12,0]])assert.deepEqual(stickDirection(x,y),{x:0,y:0});
  function distance(input){
    const game=createGame([createPlayer('a','A'),createPlayer('b','B')]);game.time=0;
    const player=game.players[0],{x,y}=player;
    step(game,.05,{a:input});
    return Math.hypot(player.x-x,player.y-y);
  }
  const keyboard=distance({x:1,y:0});
  assert.ok(Math.abs(distance({x:1,y:1})-keyboard)<1e-9);
  for(const radius of [12.01,20,40,200])for(let angle=0;angle<360;angle+=15){
    const radians=angle*Math.PI/180;
    const direction=stickDirection(Math.cos(radians)*radius,Math.sin(radians)*radius);
    assert.ok(Math.abs(distance(direction)-keyboard)<1e-9,`radius ${radius}, angle ${angle}`);
  }
});

function fixture(){
  const element=new EventTarget(),properties=new Map(),captures=new Set();
  element.style={setProperty:(key,value)=>properties.set(key,value)};
  element.classList={toggle(){},remove(){}};
  element.getBoundingClientRect=()=>({left:0,top:0,width:132,height:132});
  element.setPointerCapture=id=>captures.add(id);
  element.hasPointerCapture=id=>captures.has(id);
  element.releasePointerCapture=id=>captures.delete(id);
  const stick=createJoystick(element);
  const send=(type,values={})=>element.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:1,button:0,clientX:100,clientY:66,...values}));
  return {stick,send,properties,captures};
}
test('one finger owns the stick, while another finger may press jump without cancelling movement',()=>{
  const {stick,send}=fixture();
  send('pointerdown',{isPrimary:false}); // Jump may have been touched first.
  assert.deepEqual(stick.read(),{x:1,y:0});
  send('pointerdown',{pointerId:2,clientX:10});send('pointermove',{pointerId:2,clientX:10});send('pointerup',{pointerId:2});
  assert.deepEqual(stick.read(),{x:1,y:0});
  send('pointermove',{clientX:66,clientY:66});
  assert.deepEqual(stick.read(),{x:0,y:0});
});
test('release, cancellation, lost capture and lifecycle reset all stop movement and recenter',()=>{
  for(const reason of ['pointerup','pointercancel','lostpointercapture','reset']){
    const {stick,send,properties,captures}=fixture();send('pointerdown');
    if(reason==='reset')stick.reset();else send(reason);
    assert.deepEqual(stick.read(),{x:0,y:0});assert.equal(captures.size,0);
    assert.equal(properties.get('--stick-x'),'0px');assert.equal(properties.get('--stick-y'),'0px');
    send('pointermove');assert.deepEqual(stick.read(),{x:0,y:0});
    send('pointerdown');assert.deepEqual(stick.read(),{x:1,y:0});
  }
});
test('dragging beyond the pad clamps its visual thumb without losing direction or increasing speed',()=>{
  const {stick,send,properties}=fixture();send('pointerdown');send('pointermove',{clientX:1000,clientY:1000});
  const direction=stick.read();assert.ok(Math.abs(Math.hypot(direction.x,direction.y)-1)<1e-9);
  const travel=Math.hypot(parseFloat(properties.get('--stick-x')),parseFloat(properties.get('--stick-y')));
  assert.ok(Math.abs(travel-132*.29)<1e-9);
});
