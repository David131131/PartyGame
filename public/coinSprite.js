// The supplied sheet is sampled directly; no redrawing of the star artwork.
export const FRAMES=Object.freeze([[38,450,330,350],[418,450,270,350],[756,450,168,350],[1018,450,80,350],[1186,450,272,350],[1504,450,330,350]].map(Object.freeze));
export const frameIndex=(clock,seed=0)=>((Math.floor(clock*10+seed*1.37)%6)+6)%6;
let frames=null,loading=false;

// Key only white connected to a frame's exterior, retaining white star highlights.
export function keyBackground({data,width,height}){
  const visited=new Uint8Array(width*height),queue=new Int32Array(width*height);let head=0,tail=0;
  const visit=p=>{if(visited[p])return;visited[p]=1;const i=p*4,r=data[i],g=data[i+1],b=data[i+2];
    if(Math.min(r,g,b)<225||Math.max(r,g,b)-Math.min(r,g,b)>30)return;queue[tail++]=p;data[i+3]=0;};
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(head<tail){const p=queue[head++],x=p%width;if(x)visit(p-1);if(x<width-1)visit(p+1);if(p>=width)visit(p-width);if(p<width*(height-1))visit(p+width);}
}
function loadFrames(){
  if(!loading&&typeof Image!=='undefined'&&typeof document!=='undefined'){
    loading=true;const source=new Image();source.onload=()=>{
      frames=FRAMES.map(([x,y,w,h])=>{
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const c=canvas.getContext('2d');c.drawImage(source,x,y,w,h,0,0,w,h);
        const pixels=c.getImageData(0,0,w,h);keyBackground(pixels);c.putImageData(pixels,0,0);return canvas;
      });
    };source.src='/coin-spin.png';
  }
  return frames;
}
export function drawSpinningCoin(c,x,y,u,clock,seed=0,images=loadFrames()){
  if(!images)return;
  const index=frameIndex(clock,seed),frame=images[index],h=16*u,w=h*FRAMES[index][2]/FRAMES[index][3];
  c.drawImage(frame,Math.round(x-w/2),Math.round(y-h/2),Math.max(1,Math.round(w)),Math.round(h));
}
