import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createKartModel,faceNormal} from '../public/rallyKart.js';
import {COLORS} from '../public/engine.js';

const model=createKartModel(COLORS[0]),chunks=[],materials=[],materialIds=new Map();let bytes=0;
const gltf={asset:{version:'2.0',generator:'PartyGame procedural kart model'},scene:0,
  scenes:[{nodes:[0]}],nodes:[{name:model.name,scale:[.025,.025,.025],children:[]}],meshes:[],materials,
  buffers:[{byteLength:0}],bufferViews:[],accessors:[]};
function paintId(paint){
  const key=paint.color+paint.unlit;if(materialIds.has(key))return materialIds.get(key);
  const rgb=paint.color.slice(1).match(/../g).map(hex=>parseInt(hex,16)/255),id=materials.length;
  materials.push({name:paint.color,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:0,roughnessFactor:.82},...(paint.unlit?{emissiveFactor:rgb.map(v=>v*.35)}:{})});
  materialIds.set(key,id);return id;
}
function attribute(values,bounds=false){
  const array=new Float32Array(values),buffer=Buffer.from(array.buffer),view=gltf.bufferViews.length;
  gltf.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:buffer.length,target:34962});chunks.push(buffer);bytes+=buffer.length;
  const accessor={bufferView:view,componentType:5126,count:array.length/3,type:'VEC3'};
  if(bounds){accessor.min=[Infinity,Infinity,Infinity];accessor.max=[-Infinity,-Infinity,-Infinity];
    array.forEach((n,i)=>{const axis=i%3;accessor.min[axis]=Math.min(accessor.min[axis],n);accessor.max[axis]=Math.max(accessor.max[axis],n);});}
  gltf.accessors.push(accessor);return gltf.accessors.length-1;
}
// Convert the racing mesh's forward/right/up to glTF's right-handed Y-up.
const convert=([x,y,z],scale=1)=>[x*scale,z*scale,-y*scale];
for(const part of model.parts.filter(p=>!p.flame)){
  const groups=new Map();
  for(const face of part.faces){
    const id=paintId(face.paint);if(!groups.has(id))groups.set(id,{positions:[],normals:[]});
    const group=groups.get(id),normal=convert(faceNormal(...face.ids.slice(0,3).map(i=>{const [x,y,z]=part.vertices[i];return {x,y,z};})));
    for(let i=1;i<face.ids.length-1;i++)for(const index of [face.ids[0],face.ids[i],face.ids[i+1]]){
      group.positions.push(...convert(part.vertices[index],model.scale));group.normals.push(...normal);
    }
  }
  const primitives=[...groups].map(([material,g])=>({attributes:{POSITION:attribute(g.positions,true),NORMAL:attribute(g.normals)},material,mode:4}));
  const mesh=gltf.meshes.length;gltf.meshes.push({name:part.name,primitives});
  gltf.nodes[0].children.push(gltf.nodes.length);gltf.nodes.push({name:part.name,mesh,translation:convert(part.position,model.scale)});
}
gltf.buffers[0].byteLength=bytes;
const json=Buffer.from(JSON.stringify(gltf)),jsonPadding=Buffer.alloc((4-json.length%4)%4,32),jsonChunk=Buffer.concat([json,jsonPadding]);
const bin=Buffer.concat(chunks),binPadding=Buffer.alloc((4-bin.length%4)%4),binChunk=Buffer.concat([bin,binPadding]);
const header=Buffer.alloc(12),jsonHeader=Buffer.alloc(8),binHeader=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+jsonChunk.length+8+binChunk.length,8);
jsonHeader.writeUInt32LE(jsonChunk.length);jsonHeader.writeUInt32LE(0x4e4f534a,4);binHeader.writeUInt32LE(binChunk.length);binHeader.writeUInt32LE(0x004e4942,4);
const target=new URL('../Models/slime-rally-kart.glb',import.meta.url);await mkdir(new URL('../Models/',import.meta.url),{recursive:true});
await writeFile(target,Buffer.concat([header,jsonHeader,jsonChunk,binHeader,binChunk]));
console.log(JSON.stringify({path:fileURLToPath(target),parts:gltf.meshes.length,bytes:header.readUInt32LE(8)}));
