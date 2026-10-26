// Coin Dash's garden districts, raised mint, collision and four-way navigation.
export function buildMap(cols,rows){
  const cx=Math.floor(cols/2),cy=Math.floor(rows/2),walls=Array.from({length:rows},()=>Array(cols).fill(false));
  const heights=Array.from({length:rows},()=>Array(cols).fill(0)),surfaces=Array.from({length:rows},()=>Array(cols).fill('garden'));
  const terrace={x0:cx-4,y0:cy-4,x1:cx+4,y1:cy+4},depot={x0:1,y0:rows-8,x1:8,y1:rows-2},obstacles=[],stairs=[];
  const add=(x,y,w,h,kind)=>{for(let ty=y;ty<y+h;ty++)for(let tx=x;tx<x+w;tx++)walls[ty][tx]=true;obstacles.push({x,y,w,h,kind});};
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const rim=x===0||y===0||x===cols-1||y===rows-1;
    if(rim){walls[y][x]=true;surfaces[y][x]='rim';continue;}
    if(Math.abs(x-cx)<=1||Math.abs(y-cy)<=1||(x>=3&&x<=cx+8&&Math.abs(y-(rows-5))<=1)||(x>=8&&x<=10&&y>=cy&&y<=rows-5)||(x>=cx&&x<=cols-5&&y>=4&&y<=6))surfaces[y][x]='path';
    if(x>=depot.x0&&x<=depot.x1&&y>=depot.y0&&y<=depot.y1)surfaces[y][x]='depot';
    if(x>=terrace.x0&&x<=terrace.x1&&y>=terrace.y0&&y<=terrace.y1){
      heights[y][x]=1;surfaces[y][x]='mosaic';
      if(x===terrace.x0||x===terrace.x1||y===terrace.y0||y===terrace.y1){
        const vertical=(y===terrace.y0||y===terrace.y1)&&Math.abs(x-cx)<=1,horizontal=(x===terrace.x0||x===terrace.x1)&&Math.abs(y-cy)<=1;
        if(vertical||horizontal){const dir=y===terrace.y0?'north':y===terrace.y1?'south':x===terrace.x0?'west':'east';stairs.push({x,y,dir});surfaces[y][x]='stairs';}
        else add(x,y,1,1,'rail');
      }
    }
  }
  // Distinct districts instead of mirrored quadrants: west orchard, east ruins,
  // southern return road and a clear common depot in the southwest.
  add(4,4,6,1,'hedge');add(4,5,1,4,'hedge');add(9,7,1,3,'hedge');
  add(6,7,1,1,'crate');add(3,cy+1,3,1,'hedge');add(cx-5,3,1,1,'pillar');
  add(cols-10,3,5,1,'wall');add(cols-8,7,1,4,'wall');add(cols-5,8,1,1,'crate');
  add(cols-11,6,1,1,'pillar');add(cols-6,cy-2,1,7,'wall');add(cols-9,cy-4,1,5,'wall');add(cols-8,cy+1,1,2,'crate');
  add(cols-10,cy+5,3,1,'hedge');add(cols-5,rows-5,3,1,'hedge');
  add(cx-4,rows-3,2,1,'wall');add(cols-11,rows-3,1,1,'crate');add(cols-4,cy-1,1,1,'pillar');
  add(cx-1,cy-1,3,3,'fountain');
  // A broad orchard circuit, a one-tile ruin choke and a direct southern road.
  // The west hedge belt keeps these approaches physically distinct.
  add(5,cy+3,2,1,'hedge');add(9,cy+3,2,1,'hedge');
  const routes=[
    {id:'garden',name:'GARDEN LOOP',width:3,surface:'orchard',points:[[4,rows-5],[7,rows-5],[7,cy],[3,cy],[3,2],[cx,2],[cx,cy-5]]},
    {id:'ruins',name:'RUINS CUT',width:1,surface:'ruins',points:[[cx,5],[cols-7,5],[cols-7,rows-5],[cx+5,rows-5]]},
    {id:'south',name:'SOUTH ROAD',width:3,surface:'path',points:[[cx,cy+5],[cx,rows-5],[4,rows-5]]}
  ];
  for(const route of routes)for(let i=1;i<route.points.length;i++){
    const [ax,ay]=route.points[i-1],[bx,by]=route.points[i],half=Math.floor(route.width/2);
    for(let y=Math.min(ay,by)-half;y<=Math.max(ay,by)+half;y++)for(let x=Math.min(ax,bx)-half;x<=Math.max(ax,bx)+half;x++){
      if(x>0&&y>0&&x<cols-1&&y<rows-1&&!walls[y][x]&&surfaces[y][x]!=='depot'&&!heights[y][x])surfaces[y][x]=route.surface;
    }
  }
  return {theme:'golden-gardens',walls,heights,surfaces,terrace,depot,obstacles,stairs,routes};
}
export function movementSpeed(g,carried){
  return carried<=g.heavyThreshold?g.speed-g.lightPenalty*carried:Math.max(g.minSpeed,g.heavySpeed-g.weightPenalty*(carried-g.heavyThreshold));
}
export function walkableAt(g,x,y,radius=g.radius){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  for(const dy of [-radius,radius])for(const dx of [-radius,radius]){
    const tx=Math.floor(x+dx),ty=Math.floor(y+dy);
    if(tx<0||ty<0||tx>=g.cols||ty>=g.rows||g.map.walls[ty][tx])return false;
  }
  return true;
}
export function moveBody(g,p,dx,dy,straight=false){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.12)),vx=dx/steps,vy=dy/steps;let blocked=false;
  for(let i=0;i<steps;i++){
    if(straight){if(!walkableAt(g,p.x+vx,p.y+vy)){blocked=true;break;}p.x+=vx;p.y+=vy;}
    else{if(walkableAt(g,p.x+vx,p.y))p.x+=vx;else if(vx)blocked=true;if(walkableAt(g,p.x,p.y+vy))p.y+=vy;else if(vy)blocked=true;}
  }
  return blocked;
}
export function elevationAt(g,x,y){
  const tx=Math.floor(x),ty=Math.floor(y);if(tx<0||ty<0||tx>=g.cols||ty>=g.rows)return 0;
  const stair=g.map.stairs.find(s=>s.x===tx&&s.y===ty);
  if(stair){if(stair.dir==='north')return y-ty;if(stair.dir==='south')return 1-(y-ty);if(stair.dir==='west')return x-tx;return 1-(x-tx);}
  return g.map.heights[ty][tx];
}
export function lineClear(g,a,b){
  const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.18));
  for(let i=0;i<=steps;i++)if(!walkableAt(g,a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps))return false;
  return true;
}
export function pathTo(g,p,x,y){
  const sx=Math.floor(p.x),sy=Math.floor(p.y),tx=Math.floor(x),ty=Math.floor(y);
  if(!walkableAt(g,sx+.5,sy+.5)||!walkableAt(g,tx+.5,ty+.5))return [];
  const start=sy*g.cols+sx,goal=ty*g.cols+tx,previous=new Int32Array(g.cols*g.rows).fill(-1),queue=[start];previous[start]=start;
  for(let head=0;head<queue.length;head++){
    const at=queue[head];if(at===goal)break;const ax=at%g.cols,ay=Math.floor(at/g.cols);
    for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]]){
      const nx=ax+dx,ny=ay+dy,next=ny*g.cols+nx;
      if(nx<1||ny<1||nx>=g.cols-1||ny>=g.rows-1||previous[next]!==-1||g.map.walls[ny][nx])continue;
      previous[next]=at;queue.push(next);
    }
  }
  if(previous[goal]===-1)return [];
  const path=[goal];while(path.at(-1)!==start)path.push(previous[path.at(-1)]);return path.reverse();
}
const siteCache=new WeakMap();
const dropCache=new WeakMap();
export function airdropSites(g){
  if(dropCache.has(g))return dropCache.get(g);const sites=[];
  for(let y=2;y<g.rows-2;y++)for(let x=2;x<g.cols-2;x++){
    const radius=Math.max(Math.abs(x+.5-g.vault.x)/(g.cols/2-1),Math.abs(y+.5-g.vault.y)/(g.rows/2-1));
    if(radius<.72||(x+.5<g.cols/2&&y+.5>=g.rows/2)||Math.hypot(x+.5-g.bank.x,y+.5-g.bank.y)<9||!walkableAt(g,x+.5,y+.5))continue;
    sites.push({x:x+.5,y:y+.5,sector:y<g.rows*.25?'NORTH':x>g.cols*.75?'EAST':y>g.rows*.75?'SOUTH EAST':'NORTH WEST'});
  }
  dropCache.set(g,sites);return sites;
}
export function coinSites(g){
  if(siteCache.has(g))return siteCache.get(g);const zones=[[],[],[]];
  for(let y=1;y<g.rows-1;y++)for(let x=1;x<g.cols-1;x++){
    if(!walkableAt(g,x+.5,y+.5)||Math.hypot(x+.5-g.bank.x,y+.5-g.bank.y)<g.bankClearance+.3)continue;
    if(g.spawns.some(p=>Math.hypot(p.x-x-.5,p.y-y-.5)<1.3))continue;
    const radius=Math.max(Math.abs(x+.5-g.vault.x)/(g.cols/2-1),Math.abs(y+.5-g.vault.y)/(g.rows/2-1));
    zones[radius<.43?0:radius<.75?1:2].push(y*g.cols+x);
  }
  siteCache.set(g,zones);return zones;
}
