import test from 'node:test';
import assert from 'node:assert/strict';
import {FRAMES,frameIndex,keyBackground,drawSpinningCoin} from '../public/coinSprite.js';

test('coin sprite: all six supplied poses loop with stable height and center, independently of simulation',()=>{
  const images=FRAMES.map((_,i)=>({pose:i})),calls=[],c={drawImage:(...args)=>calls.push(args)};
  for(let i=0;i<12;i++)drawSpinningCoin(c,100,120,2,(i+.01)/10,0,images);
  assert.deepEqual(calls.map(c=>c[0].pose),[0,1,2,3,4,5,0,1,2,3,4,5]);
  assert.ok(calls.every(([,x,y,w,h])=>Math.abs(x+w/2-100)<=.5&&y+h/2===120&&h===32));
  assert.ok(calls[0][3]>calls[2][3]&&calls[2][3]>calls[3][3]);assert.notEqual(frameIndex(0,0),frameIndex(0,1));
});
test('coin sprite: exterior white is transparent while enclosed white highlights and gold stay intact',()=>{
  const width=7,height=7,data=new Uint8ClampedArray(width*height*4).fill(255);
  for(let y=1;y<6;y++)for(let x=1;x<6;x++){const i=(y*width+x)*4;data[i]=200;data[i+1]=140;data[i+2]=10;}
  const star=(3*width+3)*4;data[star]=data[star+1]=data[star+2]=255;
  keyBackground({data,width,height});
  assert.equal(data[3],0);assert.equal(data[(width*6+6)*4+3],0);assert.equal(data[star+3],255);assert.equal(data[(width+1)*4+3],255);
});
