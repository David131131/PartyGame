import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createKartModel,kartPolygons,kartVertex,faceNormal} from '../public/rallyKart.js';
import {perspectiveView,projectPoint} from '../public/rallyRenderer.js';
const model=createKartModel('#b4df77');

test('Kart consists of seven closed solid parts and four independent volumetric wheels',()=>{
  const solids=model.parts.filter(p=>!p.flame);assert.equal(solids.length,7);assert.equal(solids.filter(p=>p.wheel).length,4);
  for(const part of solids){
    for(let axis=0;axis<3;axis++){const values=part.vertices.map(v=>v[axis]);assert.ok(Math.max(...values)-Math.min(...values)>1,part.name+' has volume on each axis');}
    const edges=new Map();
    for(const face of part.faces){
      assert.ok(Math.hypot(...faceNormal(...face.ids.slice(0,3).map(i=>{const [x,y,z]=part.vertices[i];return {x,y,z};})))>.99,part.name+' has no zero-area faces');
      for(let i=0;i<face.ids.length;i++){
        const a=face.ids[i],b=face.ids[(i+1)%face.ids.length];assert.ok(a!==b&&a>=0&&b<part.vertices.length);
        const key=[a,b].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)||0)+1);
      }
    }
    assert.ok([...edges.values()].every(count=>count===2),part.name+' is watertight');
  }
});
test('Wheel spin changes tire geometry while steering affects only front wheels',()=>{
  const pose={x:0,y:0,angle:0},front=model.parts.find(p=>p.wheel&&p.front),rear=model.parts.find(p=>p.wheel&&!p.front),body=model.parts[0],v=[5,3,4];
  assert.notDeepEqual(kartVertex(front,v,pose,{spin:1}),kartVertex(front,v,pose,{}));
  assert.notDeepEqual(kartVertex(front,v,pose,{steer:.4}),kartVertex(front,v,pose,{}));
  assert.deepEqual(kartVertex(rear,v,pose,{steer:.4}),kartVertex(rear,v,pose,{}));
  assert.deepEqual(kartVertex(body,v,pose,{spin:1,steer:.4}),kartVertex(body,v,pose,{}));
});
test('Three-dimensional kart faces remain finite from front, sides, rear and across the near plane',()=>{
  const pose={x:1000,y:1000,angle:0};
  for(const angle of [0,.8,Math.PI/2,Math.PI,-2]){
    const view=perspectiveView({...pose,angle},1280,630),faces=kartPolygons(model,pose,view,{spin:.3,steer:.2});
    assert.ok(faces.length>60);assert.ok(new Set(faces.map(f=>f.color)).size>6);
    assert.ok(faces.every(f=>f.points.length>=3&&f.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
    assert.ok(faces.some(f=>f.part.includes('wheel')));assert.ok(faces.some(f=>f.part.includes('chassis')));
  }
  const view=perspectiveView({...pose,angle:0},1280,630),close={...pose,x:view.x+view.near+5};
  assert.ok(kartPolygons(model,close,view).every(f=>f.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
  assert.equal(kartPolygons(model,{...pose,x:view.x-100},view).length,0);
});
test('Raised model vertices project above the contact point while keeping identical ground alignment',()=>{
  const view=perspectiveView({x:1000,y:1000,angle:.7},1280,630),ground=projectPoint(view,1000,1000),top=projectPoint(view,1000,1000,40);
  assert.equal(ground.x,top.x);assert.equal(ground.scale,top.scale);assert.ok(Math.abs(ground.y-top.y-40*ground.scale)<1e-8);
});
test('Nitro exhaust adds actual tapered flame geometry only while boosting',()=>{
  const pose={x:1000,y:1000,angle:0},view=perspectiveView(pose,1280,630);
  assert.equal(kartPolygons(model,pose,view).filter(f=>f.part.includes('Nitro')).length,0);
  assert.ok(kartPolygons(model,pose,view,{boost:true}).some(f=>f.part.includes('Nitro')));
});
test('Editable GLB has valid chunk bounds, seven mesh nodes and separate animated-wheel geometry',async()=>{
  const data=await readFile(new URL('../Models/slime-rally-kart.glb',import.meta.url));
  assert.equal(data.toString('ascii',0,4),'glTF');assert.equal(data.readUInt32LE(4),2);assert.equal(data.readUInt32LE(8),data.length);
  const jsonLength=data.readUInt32LE(12),gltf=JSON.parse(data.toString('utf8',20,20+jsonLength)),binAt=20+jsonLength;
  assert.equal(data.readUInt32LE(binAt+4),0x004e4942);assert.equal(gltf.meshes.length,7);
  assert.equal(gltf.nodes.filter(n=>n.name.includes('wheel')).length,4);assert.equal(gltf.asset.version,'2.0');
  assert.ok(gltf.bufferViews.every(v=>v.byteOffset%4===0&&v.byteOffset+v.byteLength<=gltf.buffers[0].byteLength));
  assert.equal(binAt+8+data.readUInt32LE(binAt),data.length);
  for(const mesh of gltf.meshes)for(const primitive of mesh.primitives){
    const a=gltf.accessors[primitive.attributes.POSITION],n=gltf.accessors[primitive.attributes.NORMAL];assert.equal(a.count,n.count);assert.equal(a.count%3,0);assert.ok(a.min.every((min,i)=>min<a.max[i]));
  }
});
