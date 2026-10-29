import test from 'node:test';
import assert from 'node:assert/strict';
import {INTRO_GAMES,createIntroScene} from '../scripts/introScenes.js';
for(const id of INTRO_GAMES)test('intro footage: '+id+' demonstrates its core mechanic through real engine steps within 5 seconds',()=>{
 const scene=createIntroScene(id);for(let i=0;i<300;i++){scene.step(1/60);assert.ok(scene.caption().length>5);}
 const result=scene.verify();
 for(const [key,value]of Object.entries(result)){
  if(typeof value==='boolean')assert.equal(value,true,id+' / '+key);
  else assert.ok(Number.isFinite(value),id+' / '+key);
 }
 if(id==='coin'){assert.ok(result.banked>0);assert.equal(result.carried,0);}
 if(id==='skywalker')assert.ok(result.collapsed>=8);
 if(id==='laser')assert.ok(result.cleared>=2);
 if(id==='rally')assert.ok(result.distance>300);
});
