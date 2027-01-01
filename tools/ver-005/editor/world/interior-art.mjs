import {shopHosts,interiorModels,interiorTerrain,pigment,rugs,trim} from './interior-models.mjs'

// Three rotated directions per sheet. Each cell of the normal view is
// stored separately by the same bake, so no extra sprite copies are needed.
const frames=[
  [196,208,0],
  [100,166,208],
  [100,100,374],
  [324,140,474],
  [260,184,614],
  [100,122,798],
  [196,166,920],
  [164,152,1086],
  [68,54,0],
  [324,162,54],
  [68,70,216],
  [68,74,286],
  [68,68,360],
  [68,56,428],
  [100,106,484],
  [68,90,590],
  [228,250,0],
  [132,214,250],
  [164,146,464],
  [132,224,610],
  [132,132,834],
  [68,54,966],
  [68,106,1020],
  [164,144,1126],
  [356,178,0],
  [132,92,178],
  [100,82,270],
  [68,112,352],
  [100,144,464],
  [68,106,608],
  [100,96,714],
  [132,104,810],
  [228,214,0],
  [196,170,214],
  [228,204,384],
  [132,184,588],
  [132,176,772],
  [196,184,948],
  [132,136,1132],
  [196,174,1268],
  [324,140,0],
  [420,182,140],
  [324,160,322],
  [68,94,482],
  [100,118,576],
  [68,96,694],
  [100,74,790],
  [132,144,864],
  [68,78,0],
  [132,114,78],
  [196,150,192],
  [132,94,342],
  [68,54,436],
  [68,56,490],
  [68,70,546],
  [68,54,616],
  [68,64,0],
  [68,62,64],
  [68,50,126],
  [68,74,176],
  [164,140,250],
  [196,156,390],
  [68,54,546],
  [68,64,600]
]
const source={},sprites=new Map()
const paths=[...frames.map((_,i)=>1001+i),...Array.from({length:8},(_,i)=>'iso-'+i)]
const path=file=>new URL('../../ver-005/play/furniture-items/'+file+'.png',import.meta.url).href
let pending
export function loadInterior(){
 return pending??=Promise.allSettled(paths.map(async file=>{
  const image=new Image()
  image.src=globalThis.blockshireFurniture?.[file]||path(file)
  await image.decode()
  source[file]=image
 }))
}
export async function packInterior(){
 const result={}
 await Promise.all(paths.map(async file=>{
  const req=await fetch(path(file))
  if(!req.ok)throw Error('无法打包家具素材 · '+file)
  const blob=await req.blob()
  result[file]=await new Promise((resolve,reject)=>{
   const f=new FileReader()
   f.onerror=()=>reject(f.error)
   f.onload=()=>resolve(f.result)
   f.readAsDataURL(blob)
  })
 }))
 return result
}
function buffer(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
export function interiorSprite(o,angle=0){
 if(!o.slice&&Object.hasOwn(shopHosts,o.kind))return roomActor(o,angle)
 if(o.slice||!o.kind.startsWith('ft'))return null
 const i=Number(o.kind.slice(2))-1,r=((o.r+angle)%4+4)%4
 const frame=frames[i],asset=source[r?'iso-'+(i>>3):1001+i]
 if(!frame||!asset)return null
 const key=[i,r,o.v,o.tint].join('/')
 if(sprites.has(key))return sprites.get(key)
 const [w,h,row]=frame,width=w/2,height=h/2
 const dest=buffer(w,h),g=dest.getContext('2d')
 g.drawImage(asset,r?(r-1)*w:0,r?row:0,w,h,0,0,w,h)
 const pixels=g.getImageData(0,0,w,h),data=pixels.data
 const buf=new Uint8Array(width*height),tint=o.tint&&parseInt(o.tint.slice(1),16)
 const tones=new Map()
 for(let j=0;j<data.length;j+=4){
  if(!data[j+3])continue
  const index=(data[j]<<16)|(data[j+1]<<8)|data[j+2]
  if(!tones.has(index)){
   const rgb=pigment(data[j],data[j+1],data[j+2],o.v)
   if(o.tint){
    const l=(rgb[0]*.3+rgb[1]*.5+rgb[2]*.2)/150
    for(let k=0;k<3;k++)rgb[k]=rgb[k]*.36+((tint>>(16-8*k))&255)*l*.64
   }
   tones.set(index,rgb)
  }
  const c=tones.get(index)
  data[j]=c[0];data[j+1]=c[1];data[j+2]=c[2]
  if(data[j+3]>80)buf[((j/4%w)>>1)+Math.floor(j/(8*w))*width]=1
 }
 g.putImageData(pixels,0,0)
 const spec=interiorModels[o.kind],a=r%2?spec.d:spec.w,b=r%2?spec.w:spec.d
 const ax=width/2-(a-b)*8,ay=height-(a+b)*8
 // Anchor a stepped contact patch to the support plane, even on a rug.
 // This is painted behind the piece after sampling the click mask.
 if(!rugs.includes(o.kind)&&!trim.includes(o.kind)){
  g.globalCompositeOperation='destination-over'
  for(let y=0;y<8*(a+b);y++){
   const left=Math.max(-2*y,2*y-b*32),right=Math.min(2*y,a*32-2*y)
   if(right-left<=8)continue
   g.fillStyle=y<(a+b)*4?'#25193637':'#25193658'
   g.fillRect((ax+left+3)*2,(ay+y+1)*2,(right-left-6)*2,2)
  }
 }
 const result={dest,width,height,ax,ay,top:ay,buf,sprite:true}
 if(sprites.size>=260)sprites.delete(sprites.keys().next().value)
 sprites.set(key,result)
 return result
}

const wood={
 J:['#64404a','#7e524c','#89594e','#936553','#ab7560'],
 K:['#78504b','#a76c52','#ad7458','#b77c59','#d19268'],
 L:['#41394f','#5e5266','#645669','#6c596e','#8e7280']
}
// All diamonds meet at integral pixel pairs. Offset planks and shallow
// nicks keep the seams staggered across tile boundaries.
export function interiorTile(g,type,n){
 if(!Object.hasOwn(interiorTerrain,type))return false
 const dot=(x,y,w,c)=>{g.fillStyle=c;g.fillRect(x,y,w,1)}
 const p=wood[type]
 if(p){
  for(let y=0;y<16;y++)for(let x=0;x<32;x+=2){
   const a=(x>>1)+y,b=y-(x>>1)+16,j=b%8
   const row=b>>3,run=(a+row*8)%16
   let k=j===0?0:1+((row+n)%3)
   if(j===1&&run>1&&run<13)k=4
   if(run===0&&n%3===1)k=0
   if(j===4&&run>4&&run<10&&n%2===0)k=1
   if(j===5&&run>6&&run<10&&n%5===0)k=3
   dot(x,y,2,p[k])
  }
 }else if(type==='M'){
  const s=['#493a4e','#625367','#705d6b','#7c646c','#947775']
  for(let y=0;y<16;y++)for(let x=0;x<32;x+=2){
   const a=(x>>1)+y,b=y-(x>>1)+16
   const u=(a+((b>>3)%2)*8)%16,v=b%8
   dot(x,y,2,s[!v||!u||v===7&&u===15?0:v===1&&u>2&&u<13?4:1+(n+(b>>3)+(a>>4))%3])
  }
 }else{
  const s=type==='N'?['#712f47','#91394b','#a74851','#bf6256']:['#393552','#464069','#554d7e','#6c5d8a']
  for(let y=0;y<16;y++)for(let x=0;x<32;x+=2){
   const a=Math.abs(x-16)/2,b=Math.abs(y-8)
   dot(x,y,2,s[a+b<=2?3:a+b===4?0:Math.abs(a-b)===2?2:1])
  }
 }
 return true
}

const edges=[[-1,-1],[1,-1],[-1,1],[1,1]]
const braid={N:['#462037','#d39961','#8a3946'],O:['#24213f','#c39761','#564471']}
export function runnerEdges(t,around){
 return around.map(other=>Object.hasOwn(braid,t)&&other!==t)
}
// A carpet is painted tile by tile. The binding follows only the resulting
// outer contour, including cutouts and the turn at each stair landing.
function bind(g,x,y,t,around){
 const visible=runnerEdges(t,around)
 for(const [edge,[side,dy]] of edges.entries()){
  if(!visible[edge])continue
  for(let i=0;i<8;i++){
   const u=x+(side>0?2*i:-2*i-2),v=y+(dy>0?7-i:i-8)
   for(let j=0;j<3;j++){
    if(j>2*(7-i))continue
    g.fillStyle=braid[t][j===1&&i===4?0:j]
    g.fillRect(u,v-j*dy,2,1)
   }
  }
 }
}

// Build the rim from the current floor mask, including internal voids and
// rotated views. Removing a tile or cutting out a landing updates the beam.
export function interiorFloor(map,r,tile,project){
 if(map.style!=='model'||!map.tiles.some(t=>Object.hasOwn(interiorTerrain,t)))return null
 const n=map.n,canvas=buffer(n*32+40,n*16+40),g=canvas.getContext('2d')
 const cx=canvas.width/2,cy=canvas.height/2,placed=new Map()
 const key=(x,y)=>x+y*canvas.width
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const t=map.tiles[i+n*j]
  if(t==='v')continue
  const [u,v]=project(i+.5-n/2,j+.5-n/2,r)
  const x=cx+u,y=cy+v
  placed.set(key(x,y),{x,y,t,seed:((i*31+j*59+i*j*7)>>>0)%16})
 }
 const courses=[['#231c30','#40263a','#593348','#7b4849','#ab6d4b'],['#19182b','#342437','#433043','#653747','#905249']]
 for(const {x,y,t,seed} of [...placed.values()].sort((a,b)=>a.y-b.y)){
  g.drawImage(tile(t,seed),x-16,y-8)
  for(const side of [-1,1]){
   if(placed.has(key(x+side*16,y+8)))continue
   const p=courses[side===1?1:0]
   for(let i=0;i<8;i++){
    const left=x+side*2*i+(side===1?0:-2),top=y+8-i
    const bar=(z,h,col)=>{g.fillStyle=p[col];g.fillRect(left,top+z,2,h)}
    bar(0,13,0);bar(0,2,4);bar(2,1,3);bar(4,6,2);bar(10,2,1)
    if((i+seed)%4===0)bar(5,1,3)
    if(i===7)bar(4,7,1)
    if(i===6)bar(6,1,4)
   }
  }
 }
 for(const {x,y,t} of placed.values()){
  if(Object.hasOwn(braid,t))bind(g,x,y,t,edges.map(([i,j])=>placed.get(key(x+i*16,y+j*8))?.t))
 }
 // Feather gently toward the unlit perimeter. Stay inside the walk mask.
 g.globalCompositeOperation='source-atop'
 const glow=g.createRadialGradient(cx,cy,20,cx,cy,n*14)
 glow.addColorStop(0,'rgba(38,20,55,0)')
 glow.addColorStop(.52,'rgba(35,18,47,.07)')
 glow.addColorStop(1,'rgba(22,16,49,.42)')
 g.fillStyle=glow;g.fillRect(0,0,canvas.width,canvas.height)
 return canvas
}

/* studio staff */
const reducedMotion=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")
function roomActor(o,angle){
 const r=(o.r+angle)&3,host=shopHosts[o.kind],maid=host==='tavern'
 if(typeof clerkPixels!=='function')return null
 const pose=reducedMotion?.matches?0:maidPose(performance.now()/1000+o.id*.13)
 const key=[o.kind,r,o.v,o.tint,pose].join('/')
 if(sprites.has(key))return sprites.get(key)
 const width=maid?27:32,height=maid?47:42,ax=maid?12:16,ay=(maid?38:40)-8
 const dest=buffer(width,height),g=dest.getContext('2d')
 const sheet=buffer(maid?243:32,height)
 const c=sheet.getContext('2d'),pixels=c.createImageData(sheet.width,height)
 pixels.data.set(maid?tavernAtlas():clerkPixels(host)[pose])
 c.putImageData(pixels,0,0)
 if(r&1){g.translate(width,0);g.scale(-1,1)}
 g.drawImage(sheet,maid?pose*width:0,0,width,height,0,0,width,height)
 const image=g.getImageData(0,0,width,height),rgba=image.data
 const buf=new Uint8Array(width*height),tint=o.tint&&parseInt(o.tint.slice(1),16)
 for(let i=0;i<rgba.length;i+=4){
  if(rgba[i+3]<60)continue
  buf[i/4]=1
  if(!o.v&&!o.tint)continue
  const rgb=pigment(rgba[i],rgba[i+1],rgba[i+2],o.v)
  const l=(rgb[0]*.3+rgb[1]*.5+rgb[2]*.2)/150
  for(let k=0;k<3;k++)rgba[i+k]=o.tint?rgb[k]*.36+((tint>>(16-8*k))&255)*l*.64:rgb[k]
 }
 g.putImageData(image,0,0)
 const result={dest,width,height,ax:maid&&r%2?width-ax:ax,ay,top:ay,buf,sprite:true}
 if(sprites.size>=260)sprites.delete(sprites.keys().next().value)
 sprites.set(key,result)
 return result
}
