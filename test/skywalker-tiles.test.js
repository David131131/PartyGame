import test from 'node:test';
import assert from 'node:assert/strict';
import {drawTile} from '../public/renderer.js';

function drawing(left,{clock=0,seed=19,size=38,alpha=1,duration=1}={}){
  const rects=[],stack=[];
  const c={globalAlpha:alpha,fillStyle:null,
    save(){stack.push([this.globalAlpha,this.fillStyle]);},
    restore(){[this.globalAlpha,this.fillStyle]=stack.pop();},
    fillRect(x,y,w,h){
      const fill=typeof this.fillStyle==='object'?{axis:this.fillStyle.axis,stops:this.fillStyle.stops}:this.fillStyle;
      rects.push({x,y,w,h,fill,alpha:Number(this.globalAlpha.toFixed(12))});
    },
    createLinearGradient(...axis){return {axis,stops:[],addColorStop(at,color){this.stops.push([at,color]);}};}
  };
  drawTile(c,0,0,size,left,clock,true,seed,duration);
  return {rects,alpha:c.globalAlpha};
}
const surface=d=>d.rects[1].fill.stops[0][1];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

test('SkyWalker tiles: surface warms continuously through gold and red without clock-based flashing',()=>{
  const green=rgb(surface(drawing(1))),gold=rgb(surface(drawing(.68))),red=rgb(surface(drawing(0)));
  assert.ok(green[1]>green[0]&&gold[0]>green[0]&&gold[1]>red[1]&&red[0]>red[1]);
  for(const left of [1,.68,.5,.32,0]){
    const before=rgb(surface(drawing(left+.00001))),after=rgb(surface(drawing(left-.00001)));
    assert.ok(before.every((v,i)=>Math.abs(v-after[i])<=1),`continuous color around ${left}s`);
  }
  assert.deepEqual(drawing(.2,{clock:0}),drawing(.2,{clock:100.1}),'the last red frames do not blink');
});

test('SkyWalker tiles: rooted voxel turf scales with the camera and is absent on warning blocks',()=>{
  const normal=drawing(Infinity),later=drawing(Infinity,{clock:500});
  assert.deepEqual(normal,later);
  assert.notDeepEqual(normal.rects,drawing(Infinity,{seed:4097}).rects);
  assert.ok(new Set(normal.rects.map(r=>r.fill).filter(fill=>typeof fill==='string')).size>=6,'turf has a varied pixel palette');
  for(const left of [.999,.8,.68,.5,.2,0,-.225]){
    assert.deepEqual(drawing(left,{seed:19}),drawing(left,{seed:4097}),'warning and falling blocks never contain tile-specific turf');
  }
  for(const size of [38,76]){
    const {rects}=drawing(Infinity,{size});
    assert.ok(rects.every(r=>r.w>0&&r.h>0&&r.x>=0&&r.y>=0&&r.x+r.w<=size&&r.y+r.h<=size));
    if(size===76)rects.forEach((r,i)=>{
      for(const key of ['x','y','w','h'])assert.ok(Math.abs(r[key]/2-normal.rects[i][key])<=1,'texture scales with integer pixel rounding');
    });
  }
});

test('SkyWalker tiles: expiry starts the existing short fall/fade and preserves caller opacity',()=>{
  const solid=drawing(.001,{alpha:.4}),fall=drawing(-.225,{alpha:.4}),gone=drawing(-.45,{alpha:.4});
  assert.equal(solid.rects[0].alpha,.4);
  assert.equal(fall.rects[0].alpha,.2);assert.ok(fall.rects[0].y>solid.rects[0].y);
  assert.equal(gone.rects.length,0);
  for(const result of [solid,fall,gone])assert.equal(result.alpha,.4,'no opacity leaks into other tiles or players');
});

test('SkyWalker tiles: the outer-ring warning uses its full three seconds with the same material progression',()=>{
  for(const progress of [0,.2,.32,.6,.9,1]){
    assert.deepEqual(drawing(1-progress).rects,drawing((1-progress)*3,{duration:3}).rects);
  }
});
