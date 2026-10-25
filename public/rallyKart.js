// A genuine low-poly kart: closed volumes, circular tires and independent wheel
// nodes. Coordinates are forward / right / up, in the racing world's units.
// The Canvas renderer projects the vertices; the same mesh exports as glTF.
const material=(color,unlit=false)=>({color,unlit});
const C={rubber:material('#302c3b'),tread:material('#484350'),rim:material('#a7b8bb'),
  rimLight:material('#e2edef'),rimDark:material('#61727b'),frame:material('#50435f'),
  seat:material('#594b63'),engine:material('#77858c'),steel:material('#bec9ca'),
  cream:material('#fff0bb'),headlight:material('#fff2b3',true),tail:material('#f5798e',true),
  pipe:material('#53636d'),pipeInside:material('#282637'),flame:material('#9d87e8',true),
  cyan:material('#78e3e8',true),white:material('#edffdf',true)};
const mesh=()=>({vertices:[],faces:[]});
const vertex=(m,x,y,z)=>{m.vertices.push([x,y,z]);return m.vertices.length-1;};
const face=(m,ids,paint)=>m.faces.push({ids,paint});
function ring(hx,hy,cut=0){return cut?[
  [-hx+cut,-hy],[hx-cut,-hy],[hx,-hy+cut],[hx,hy-cut],
  [hx-cut,hy],[-hx+cut,hy],[-hx,hy-cut],[-hx,-hy+cut]
]:[[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]];}
function prism(m,x,y,tiers,paint){
  const rows=tiers.map(({hx,hy,z,cut=0})=>ring(hx,hy,cut).map(([a,b])=>vertex(m,x+a,y+b,z)));
  face(m,[...rows[0]].reverse(),paint);
  for(let row=1;row<rows.length;row++)for(let i=0;i<rows[row].length;i++){
    const j=(i+1)%rows[row].length;face(m,[rows[row-1][i],rows[row-1][j],rows[row][j],rows[row][i]],paint);
  }
  face(m,rows.at(-1),paint);
}
function box(m,x,y,z,w,d,h,paint){prism(m,x,y,[{hx:w/2,hy:d/2,z},{hx:w/2,hy:d/2,z:z+h}],paint);}
function wedge(m,x1,x2,hy,bottom,back,front,paint){
  const bottomIds=[[x1,-hy,bottom],[x2,-hy,bottom],[x2,hy,bottom],[x1,hy,bottom]].map(v=>vertex(m,...v));
  const top=[[x1,-hy,back],[x2,-hy,front],[x2,hy,front],[x1,hy,back]].map(v=>vertex(m,...v));
  face(m,[...bottomIds].reverse(),paint);face(m,top,paint);
  for(let i=0;i<4;i++){const j=(i+1)%4;face(m,[bottomIds[i],bottomIds[j],top[j],top[i]],paint);}
}
function cylinderY(m,radius,length,segments,side,cap,center=[0,0,0]){
  const [x,y,z]=center;
  const rows=[-1,1].map(sign=>Array.from({length:segments},(_,i)=>{
    const a=i*Math.PI*2/segments;return vertex(m,x+Math.cos(a)*radius,y+sign*length/2,z+Math.sin(a)*radius);
  }));
  const centers=[vertex(m,x,y-length/2,z),vertex(m,x,y+length/2,z)];
  for(let i=0;i<segments;i++){
    const j=(i+1)%segments;face(m,[rows[0][i],rows[1][i],rows[1][j],rows[0][j]],Array.isArray(side)?side[i%side.length]:side);
    const paint=Array.isArray(cap)?cap[i%cap.length]:cap;
    face(m,[centers[0],rows[0][i],rows[0][j]],paint);face(m,[centers[1],rows[1][j],rows[1][i]],paint);
  }
}
function exhaust(m,y){
  // Cylinder local Y becomes the longitudinal exhaust axis.
  const tube=mesh();cylinderY(tube,4,10,8,C.pipe,C.pipeInside);
  const offset=m.vertices.length;
  for(const [x,v,z] of tube.vertices)vertex(m,-38+v,y+x,18+z);
  for(const f of tube.faces)face(m,f.ids.map(i=>i+offset).reverse(),f.paint);
  box(m,-34,y,15,5,12,3,C.steel);
}
function flame(y){
  const m=mesh();
  for(const [radius,end,paint] of [[5.2,-38,C.flame],[3.7,-29,C.cyan],[2,-18,C.white]]){
    const ids=Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return vertex(m,0,y+Math.cos(a)*radius,Math.sin(a)*radius);});
    const tip=vertex(m,end,y,0);face(m,ids,paint);
    for(let i=0;i<6;i++)face(m,[ids[(i+1)%6],ids[i],tip],paint);
  }
  return m;
}
export function createKartModel(color='#b4df77'){
  const body=material(color),parts=[],add=(name,geometry,position=[0,0,0],extra={})=>parts.push({name,...geometry,position,...extra});
  const chassis=mesh();
  prism(chassis,0,0,[{hx:27,hy:17,z:8,cut:5},{hx:33,hy:21,z:17,cut:5},{hx:29,hy:18,z:25,cut:5}],body);
  box(chassis,0,0,6,58,30,5,C.frame);
  box(chassis,0,-21,13,39,6,11,body);box(chassis,0,21,13,39,6,11,body);
  box(chassis,0,-24.1,18,25,.8,3,C.cream);box(chassis,0,24.1,18,25,.8,3,C.cream);
  wedge(chassis,5,33,16,20,31,24,body);
  wedge(chassis,5.2,32.8,3.5,23.9,31.3,24.3,C.cream);
  box(chassis,36,0,11,6,43,7,C.frame);box(chassis,38.8,0,14,1.5,32,4,C.steel);
  for(const y of [-12,12])box(chassis,35.7,y,21,2.5,7,4,C.headlight);
  box(chassis,-34,0,10,7,43,8,C.frame);
  for(const y of [-16,16])box(chassis,-37.8,y,16,1.5,6,3,C.tail);
  add('Painted chassis and sloping nose',chassis);
  const cockpit=mesh();
  box(cockpit,-6,0,25,23,25,4,C.seat);box(cockpit,-17,0,28,4,25,15,C.seat);
  for(const y of [-13,13])box(cockpit,-6,y,27,25,3,7,body);
  box(cockpit,8,0,27,3,4,13,C.steel);
  box(cockpit,9,0,38,3,16,2,C.frame);
  // Rear engine ribs remain visible from the chase camera.
  box(cockpit,-25,0,23,11,22,9,C.engine);
  for(let i=0;i<4;i++)box(cockpit,-29+i*2.5,0,32,1.2,23,2,C.steel);
  exhaust(cockpit,-14);exhaust(cockpit,14);add('Cockpit engine and dual exhaust',cockpit);
  const wing=mesh();
  for(const y of [-16,16])box(wing,-30,y,22,3,3,14,C.frame);
  prism(wing,-32,0,[{hx:6,hy:28,z:35,cut:2},{hx:6,hy:28,z:40,cut:2}],body);
  box(wing,-32,0,40.1,9,9,.8,C.cream);
  for(const y of [-28,28])box(wing,-32,y,35,15,2,10,C.frame);
  add('Raised rear wing',wing);
  for(const x of [-22,22])for(const y of [-25,25]){
    const wheel=mesh();
    cylinderY(wheel,11,9,12,[C.rubber,C.tread],C.rubber);
    cylinderY(wheel,7,9.6,10,C.rimDark,[C.rimLight,C.rimDark,C.rim]);
    cylinderY(wheel,2.5,10,8,C.rim,C.steel);
    add((x>0?'Front':'Rear')+' '+(y<0?'left':'right')+' wheel',wheel,[x,y,11],{wheel:true,front:x>0});
  }
  add('Nitro flame left',flame(0),[-43,-14,18],{flame:true});
  add('Nitro flame right',flame(0),[-43,14,18],{flame:true});
  return {name:'Slime Rally low-poly kart',parts,scale:.95,driver:[-4,0,36]};
}
export function kartVertex(part,v,pose,options={},modelScale=.95){
  let [x,y,z]=v;
  if(part.wheel){
    const spin=options.spin||0,c=Math.cos(spin),s=Math.sin(spin),tx=x*c+z*s;
    z=-x*s+z*c;x=tx;
    if(part.front){const angle=options.steer||0,c=Math.cos(angle),s=Math.sin(angle),tx=x*c-y*s;y=x*s+y*c;x=tx;}
  }
  if(part.flame)x*=options.flameScale||1;
  const [ox,oy,oz]=part.position;x=(x+ox)*modelScale;y=(y+oy)*modelScale;z=(z+oz)*modelScale;
  const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  return {x:pose.x+x*c-y*s,y:pose.y+x*s+y*c,z};
}
export function faceNormal(a,b,c){
  const u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[c.x-a.x,c.y-a.y,c.z-a.z];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n)||1;
  return n.map(value=>value/length);
}
function shaded(paint,normal){
  if(paint.unlit)return paint.color;
  const light=.56+.44*Math.max(0,normal[0]*-.35+normal[1]*-.45+normal[2]*.82);
  return '#'+paint.color.slice(1).match(/../g).map(hex=>Math.round(parseInt(hex,16)*light).toString(16).padStart(2,'0')).join('');
}
export function kartPolygons(model,pose,view,options={}){
  const polygons=[];
  for(const part of model.parts){
    if(part.flame&&!options.boost)continue;
    const vertices=part.vertices.map(v=>kartVertex(part,v,pose,options,model.scale));
    for(const face of part.faces){
      let points=face.ids.map(i=>vertices[i]);
      const normal=faceNormal(...points),center=points.reduce((sum,p)=>({x:sum.x+p.x/points.length,y:sum.y+p.y/points.length,z:sum.z+p.z/points.length}),{x:0,y:0,z:0});
      if(normal[0]*(view.x-center.x)+normal[1]*(view.y-center.y)+normal[2]*(view.height-center.z)<=0)continue;
      let projected=points.map(p=>({side:(p.x-view.x)*view.rx+(p.y-view.y)*view.ry,depth:(p.x-view.x)*view.fx+(p.y-view.y)*view.fy,z:p.z}));
      // Clip faces crossing the near plane before dividing by depth.
      const clipped=[];
      for(let i=0;i<projected.length;i++){
        const a=projected[i],b=projected[(i+1)%projected.length],aIn=a.depth>=view.near,bIn=b.depth>=view.near;
        if(aIn)clipped.push(a);
        if(aIn!==bIn){const t=(view.near-a.depth)/(b.depth-a.depth);clipped.push({depth:view.near,side:a.side+(b.side-a.side)*t,z:a.z+(b.z-a.z)*t});}
      }
      if(clipped.length<3)continue;
      polygons.push({points:clipped.map(p=>({x:view.w/2+p.side*view.focal/p.depth,y:view.horizon+(view.height-p.z)*view.focal/p.depth})),
        depth:clipped.reduce((sum,p)=>sum+p.depth/clipped.length,0),color:shaded(face.paint,normal),part:part.name});
    }
  }
  return polygons.sort((a,b)=>b.depth-a.depth);
}
