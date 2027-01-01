import {homesteadModels,herds,crops,fauna} from './homestead-models.mjs'
import {art} from './estate-art.mjs'
import {estateSprite} from './estate-sprites.mjs'
import {drawCrop,drawProp} from '../../../../frontend/ver-005/game/world/farm-paint.mjs'

export function homesteadTile(g,type,rng){
 if(!'nic'.includes(type))return false
 const soil=type==='c',ice=type==='i'
 for(let i=0;i<32;i++)for(let j=0;j<16;j++){
  const ridge=(i-2*j+40)%8
  g.fillStyle=soil?['#663133','#793c35','#9c5236','#a55c3c','#b36d42','#c98651','#ad5e3d','#7d4239'][ridge]:ice?'#94bed5':'#dbe5ee'
  g.fillRect(i,j,1,1)
 }
 for(let i=0;i<16;i++){
  g.fillStyle=i%2?'#efffff45':soil?'#53253455':'#6f97bc28'
  g.fillRect(Math.floor(rng(i)*32),Math.floor(rng(i+23)*16),soil?1:2+Math.floor(rng(i+56)*4),1)
 }
 return true
}
// Trace components in their own source coordinates. Only the selected region
// enters the sprite, never an extra meadow or a second copy of a footpath.
const cutouts={
 cabana:['shore',209,205,1,
  'M124 154L134 140 151 113 174 104 207 97 207 80 222 76 244 70 254 77 256 96 265 101 286 117 299 134 301 149 290 155 310 164 307 198 268 216 234 226 229 230 196 236 169 233 143 235 126 228 126 209 138 200 138 168 128 168Z'],
 lodge:['frost',212,207,1,
  'M123 154L145 123 157 113 176 106 191 101 192 66 207 61 225 66 225 80 246 76 257 80 272 103 298 124 303 138 291 150 289 156 310 162 307 197 278 211 232 229 204 238 173 235 159 230 141 235 125 228 125 209 138 204 138 168 128 169Z'],
 snowpine:['frost',40,397,.84,
  'M23 265L29 258 39 245 61 260 70 265 89 291 104 306 97 317 90 315 107 330 100 345 87 342 72 367 54 361 53 386 65 397 52 397 46 402 38 398 28 401 22 396 27 389 30 365 12 371 1 363Z'],
 palm:['shore',25,429,.83,
  'M18 429Q31 398 40 368Q19 379 10 392Q2 363 37 351Q18 342 0 361Q6 335 41 344Q22 332 0 333Q9 312 41 332Q30 310 12 305Q34 294 48 329Q40 310 33 300Q48 295 55 323Q81 290 111 311Q80 309 60 335Q93 315 117 352Q86 331 62 349Q100 341 103 383Q80 355 65 358Q85 373 78 399Q72 375 56 365Q42 405 34 434Z']
}
function canopy(g,k,v){
 const [key,x,y,z,outline]=cutouts[k],tree=k==='palm'||k==='snowpine'
 const factor=z*(tree?[1,.75,1.21][v]:1)
 g.scale(factor,factor)
 if(k==='snowpine'){
  // Rebuild the leftmost 40 pixels clipped by the original frame.
  g.save();g.scale(-1,1);g.translate(-x,-y);g.clip(new Path2D(outline));g.drawImage(art[key],0,0);g.restore()
 }
 g.translate(-x,-y)
 g.clip(new Path2D(outline))
 g.drawImage(art[key],0,0)
}

// Small isometric elements are drawn on a fixed pixel grid with one shared
// projection. The grid origin stays at the feet for all camera rotations.
function paintDetails(g,k,v){
 const ink='#392638',wood='#814338',warm='#b96c3e',gold='#f1b459',light='#ffdf90'
 const face=['#4ea38a','#805bad','#5981bb'][v],glint=['#bdf76e','#fcabfc','#95f5ff'][v]
 function shape(fill,p,edge=ink,w=1){
  g.beginPath()
  for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath()
  g.fillStyle=fill;g.fill()
  if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}
 }
 function line(col,x,y,u,f,w=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,f);g.lineWidth=w;g.strokeStyle=col;g.stroke()
 }
 function sparkle(x,y){
  line('#fff8d6',x-2,y,x+2,y)
  line('#fff8d6',x,y-2,x,y+2)
 }
 if(k==='reef'||k==='waystone'){
  const crystal=(x,y,w,h)=>{
   shape(face,[x-w,y-2,x-w,y-h+5,x,y-h,x+w,y-h+4,x+w,y-3,x,y+1])
   shape('#24244b73',[x,y+1,x,y-h+8,x+w,y-h+4,x+w,y-3],null)
   shape(glint,[x-w,y-h+5,x,y-h,x+w,y-h+4,x,y-h+8],null)
   line('#ffffff9e',x-w+1,y-h+6,x-w+1,y-5)
   line('#fffaca',x,y-h+8,x,y-h+12)
   sparkle(x-1,y-h+3)
  }
  if(k==='reef'){
   crystal(-5,-3,4,16);crystal(2,-3,5,23);crystal(9,-1,3,12);crystal(-2,2,4,10)
  }else{
   for(let i=0;i<3;i++){
    const x=14-i*2,y=-3*i
    shape(i%2?'#6d6c81':'#8c919c',[-x,y,0,y-6,x,y,x,y+2,0,y+7,-x,y+2])
    line('#c3cec7',-x,y,0,y+5)
   }
   crystal(0,-8,8,40)
   shape(ink,[0,-37,6,-30,0,-23,-6,-30],glint,2)
   shape(light,[0,-34,3,-30,0,-26,-3,-30],null)
   line(glint,0,-21,0,-13,2)
  }
 }else if(k==='feeder'||k==='waterer'){
  shape(wood,[-22,-7,-13,-12,22,4,22,12,13,16,-22,0])
  shape(warm,[-22,-7,13,9,13,15,-22,0])
  shape(gold,[-22,-7,-13,-12,22,4,13,9])
  shape(k==='feeder'?'#a26432':'#337e9d',[-19,-7,-13,-10,19,4,13,7])
  for(let i=0;i<15;i++){
   const x=i*2-14,y=i-8
   line(k==='feeder'?(i%3?gold:light):'#8ce4d4',x,y,x+3,y+(k==='waterer'?0:i%3-1))
  }
  for(const x of [-19,-7,8])line(ink,x,x*.45+3,x,x*.45+9,2)
 }else if(k==='skiff'){
  shape('#463042',[-41,-14,-26,-20,36,5,41,15,29,21,-37,-5])
  shape(wood,[-41,-14,22,12,41,12,31,22,10,21,-37,-3])
  line(gold,-41,-14,22,12,3)
  line(warm,-36,-9,18,15,2)
  line(gold,22,12,40,11,2)
  for(const x of [-32,-22,-12,14])line(warm,x,x*.4-1,x+12,x*.4-8,3)
  line(ink,0,0,0,-65,4)
  line(warm,-1,-1,-1,-64,2)
  line(ink,-30,-16,0,-59)
  shape(glint,[0,-64,18,-60,12,-58,17,-55,1,-58])
  shape('#f2dcab',[2,-54,32,-4,3,-13,7,-31])
  shape(face,[3,-47,10,-40,16,-31,6,-35],null)
  shape(face,[6,-28,19,-23,23,-17,4,-21],null)
  line('#fff4cb',5,-49,29,-8,2)
  line('#f5d997',-30,-15,0,-58)
 }
}
function spire(g,v,seed){
 const [edge,shadow,face,rim]=[
  ['#182b4b','#2e508b','#2ba2a9','#93efdf'],
  ['#24193d','#452f68','#8050a7','#edbafa'],
  ['#1e1e53','#313374','#6359c8','#a5cbf8']
 ][v]
 function poly(c,...points){
  g.beginPath()
  for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
  g.closePath();g.fillStyle=c;g.fill()
 }
 for(const [a,b,h,lean] of [[-12,-4,54,-14],[11,-6,35,19],[0,0,75,3],[15,3,24,9],[-9,4,29,-5]]){
  const factor=(13+((seed+h)%5))*.061
  g.save();g.translate(a,b);g.transform(1,0,-lean/h,factor,0,0)
  poly(edge,-10,2,-10,-h+14,1,-h,11,-h+11,11,-1,0,6)
  poly(shadow,-9,1,-9,-h+15,0,-h+20,10,-h+12,10,-2,0,4)
  poly(face,-9,1,-9,-h+15,0,-h+20,0,4)
  poly(rim,-9,-h+14,0,-h+2,10,-h+11,0,-h+20)
  poly(face,0,-h+2,10,-h+11,0,-h+20)
  poly('#ffffff96',-7,-h+17,-4,-h+18,-6,-12)
  poly(rim,0,-h+20,2,-h+21,1,-3)
  poly('#ffffff88',-9,-h+14,1,-h+2,-3,-h+10)
  g.restore()
 }
}
function barn(g,v){
 // Separate beams, roof planes and sails keep the barn legible when zoomed.
 const ink='#352535',beam='#5e3230',cedar='#a95a38',gold='#f2a251',lit='#ffdb7c'
 const roof=[['#354862','#506989','#6f87a2'],['#b45934','#df893d','#f5b652'],['#96accc','#ccdeee','#fcfbf3']][v]
 const polygon=(p,c,stroke=ink,w=2)=>{
  g.beginPath()
  for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath();g.fillStyle=c;g.fill()
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
 }
 const line=(x,y,u,z,c,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,z);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
 polygon([-74,-68,-2,-98,63,-55,63,-8,-5,28,-74,-3],beam)
 polygon([-5,-33,30,-97,63,-59,63,-8,-5,28],cedar)
 for(let i=0;i<7;i++){
  line(-74,-49+7*i,-5,-17+7*i,i%2?cedar:'#864037',5)
  line(-4,-21+i*7,61,-55+i*7,'#803833',1.5)
 }
 for(const x of [-72,-49,-25,-4])line(x,-39+(x+4)*.47,x,23+(x+4)*.47,ink,5)
 for(const x of [-61,-37]){
  const y=-20+(x+4)*.47
  polygon([x-7,y-3,x+7,y+3,x+7,y+20,x-7,y+14],lit,ink,3)
  line(x,y,x,y+16,beam,2);line(x-7,y+6,x+7,y+12,beam,2)
 }
 polygon([6,-17,49,-39,49,-4,6,19],'#843130',ink,4)
 for(let j=0;j<2;j++){
  const x=6+21*j,y=-17-11*j
  line(x+2,y+2,x+19,y+24,gold,3);line(x+19,y-8,x+2,y+31,gold,3)
  line(x,y,x,y+34,beam,3)
 }
 polygon([6,20,49,-3,57,0,14,24],'#96847b')
 polygon([14,24,57,0,57,4,14,28],beam)
 polygon([-84,-62,-46,-121,32,-92,-6,-27],roof[0],ink,4)
 for(let i=0;i<8;i++){
  const x=-46-i*4.75,y=-121+i*7.3
  polygon([x,y,x+78,y+30+i*.55,x+74,y+39+i*.55,x-5,y+8],roof[(i===7?0:1)],roof[0],1.5)
  line(x-4,y+7,x+73,y+37+i*.55,roof[2],1.4)
  for(let j=i%2?8:0;j<74;j+=15)line(x+j,y+j*.41,x+j-4,y+j*.41+6,roof[0],1.4)
 }
 for(const c of [ink,beam,gold]){
  const s=c===ink?9:c===beam?6:1
  line(-9,-27,32,-91,c,s);line(32,-91,73,-56,c,s);line(-84,-61,-9,-27,c,s)
 }
 polygon([16,-46,41,-59,41,-43,16,-31],lit,ink,3)
 line(28,-52,28,-37,beam,3);line(16,-39,41,-52,beam,2)
 if(v===0){
  g.save();g.translate(-28,-86)
  for(let j=0;j<4;j++){
   g.rotate(Math.PI/2)
   line(0,0,21,36,ink,4);line(0,0,21,36,gold,2)
   polygon([7,13,20,36,11,42,-2,19],'#dfc899',beam,1.6)
   line(8,26,16,22,beam,1);line(12,32,20,28,beam,1)
  }
  g.fillStyle=ink;g.fillRect(-5,-5,10,10)
  g.fillStyle=gold;g.fillRect(-3,-3,6,6)
  g.restore()
 }
}
const cache=new Map()
const sizes={
 mailbox:[14,36,6],scarecrow:[19,47,6],snowman:[25,54,6],
 barn:[90,142,33],skiff:[47,72,26],palm:[96,158,14],snowpine:[73,159,14],
 cabana:[109,142,37],lodge:[109,152,38],feeder:[24,15,18],waterer:[24,15,18],
 spire:[50,91,14],reef:[17,34,9],waystone:[17,55,12]
}
export function homesteadSprite(o,angle=0,frame=0){
 const k=o.kind
 if(!Object.hasOwn(homesteadModels,k)||o.slice)return null
 if(k==='villa'||k==='treehouse')return estateSprite({...o,kind:k==='villa'?'inn':'shop'},angle,art)
 const r=(o.r+angle)&3,v=o.v||0,flip=r%2,crop=crops.includes(k),herd=herds.includes(k),pet=fauna.includes(k)
 const seed=k==='spire'?(o.id||0)%5:0
 const key=[k,r,v,o.tint,seed].join('/')
 if(cache.has(key))return cache.get(key)
 const source=herd?art[k]:pet?art[k+['front','side','back','side'][r]]:cutouts[k]?art[cutouts[k][0]]:null
 if((herd||pet||cutouts[k])&&!source?.width)return null
 const [x,y,foot]=sizes[k]||(crop?[11,26,4]:[24,41,6])
 const dest=document.createElement('canvas'),width=dest.width=x*2,height=dest.height=y+foot
 const g=dest.getContext('2d',{willReadFrequently:true})
 g.save();g.translate(x,y)
 if(pet?r===3:flip)g.scale(-1,1)
 if(crop){
  // Each plant owns one cell. Keep the native field renderer available
  // for source-only tools that have not staged the single-stem export.
  if(drawCrop.single)drawCrop.single(g,k,3-v)
  else{
   g.beginPath();g.rect(-9,-25,15,28);g.clip()
   drawCrop(g,17,0,k,3-v)
  }
 }else if(herd||pet){
  const w=herd?(['chicken','duck','bee'].includes(k)?25:37):fauna.indexOf(k)%5===4?42:31
  g.imageSmoothingEnabled=false
  g.drawImage(source,-Math.round(w/2),-w+(pet?3:k==='bee'?-2:Math.round(w*.17)),w,w)
 }else if(cutouts[k])canopy(g,k,v)
 else if(k==='barn')barn(g,v)
 else if(k==='spire')spire(g,v,seed)
 else if(['mailbox','scarecrow','snowman'].includes(k))drawProp(g,k,0,0,v,frame)
 else paintDetails(g,k,v)
 g.restore()
 const im=g.getImageData(0,0,width,height),data=im.data,buf=new Uint8Array(width*height)
 const tint=o.tint&&[1,3,5].map(i=>parseInt(o.tint.slice(i,i+2),16))
 const tone=(pet||herd||['cabana','lodge','mailbox','snowman','scarecrow'].includes(k))&&v
 for(let i=0;i<buf.length;i++){
  const j=i*4
  if(data[j+3]<64){data[j+3]=0;continue}
  buf[i]=1
  if(data[j+3]>160)data[j+3]=255
  if(tone===1){data[j]+=12;data[j+1]+=6;data[j+2]-=12}
  if(tone===2){data[j]-=9;data[j+1]+=5;data[j+2]+=18}
  if(tint){
   const l=.3*data[j]+.5*data[j+1]+.2*data[j+2]
   for(let u=0;u<3;u++)data[j+u]=data[j+u]*.42+l*tint[u]/240
  }
 }
 g.putImageData(im,0,0)
 // The contact shadow is painted after sampling the hit mask.
 g.globalCompositeOperation='destination-over'
 const {w,d}=homesteadModels[k],ax=x-(flip?d-w:w-d)*8,ay=y-(w+d)*4
 const length=(w+d)*(crop?3.4:herd||pet?4.6:6.8)
 g.fillStyle='#27193245'
 g.beginPath();g.ellipse(x,y+1,length,length*.34,0,0,Math.PI*2);g.fill()
 const sprite={dest,width,height,ax,ay,top:y,buf,sprite:true}
 if(cache.size>=260)cache.delete(cache.keys().next().value)
 cache.set(key,sprite)
 return sprite
}
