// Shared party skin. Asset preparation runs once, outside every game loop.
const assets={
  panel:{url:'/ui/party-panel.png',crop:[150,104,1256,822],slice:[110,140,110,140]},
  button:{url:'/ui/party-button.png',crop:[36,152,1704,590],slice:[120,210,120,210]}
};
let started=false;
export function preparePartyUI(){
  if(started||typeof Image==='undefined'||typeof document==='undefined')return;
  started=true;
  for(const [kind,asset] of Object.entries(assets)){
    const source=new Image();source.onload=()=>{
      const [x,y,w,h]=asset.crop,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const c=canvas.getContext('2d');c.drawImage(source,x,y,w,h,0,0,w,h);
      if(kind==='button'){
        // The cutout's center has alpha: backing only its interior keeps the face solid.
        c.globalCompositeOperation='destination-over';c.fillStyle='#b2dc6d';c.fillRect(210,96,1280,368);
      }
      asset.image=canvas;
      document.documentElement.style.setProperty('--party-'+kind+'-image',`url("${canvas.toDataURL()}")`);
    };
    source.src=asset.url;
  }
}
export function drawPartyPanel(c,x,y,w,h,kind='panel',edge=14){
  preparePartyUI();const asset=assets[kind],image=asset.image;
  if(!image){
    // Crisp fallback while the local texture is loading.
    c.fillStyle='#50305f';c.fillRect(x+4,y+4,w-4,h-2);c.fillRect(x,y+4,w,h-8);
    c.fillStyle=kind==='button'?'#b2dc6d':'#fffbef';c.fillRect(x+4,y+5,w-8,h-12);return;
  }
  const [top,right,bottom,left]=asset.slice,dx=Math.min(edge,w/3),dy=Math.min(edge,h/3);
  const sx=[0,left,image.width-right,image.width],sy=[0,top,image.height-bottom,image.height];
  const tx=[x,x+dx,x+w-dx,x+w],ty=[y,y+dy,y+h-dy,y+h];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    c.drawImage(image,sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],tx[col],ty[row],tx[col+1]-tx[col],ty[row+1]-ty[row]);
  }
}

export const partyFont=(size,heading=false)=>`${heading?'400':'900'} ${Math.round(size)}px ${heading?'PartyDisplay':'PartyBody'},sans-serif`;
