import {homesteadModels,herds,crops,fauna} from './homestead-models.mjs'
import {fieldParts} from './river-models.mjs'
import {art} from './estate-art.mjs'
import {estateSprite} from './estate-sprites.mjs'
import {drawCrop,drawProp} from '../../../../frontend/ver-005/game/world/farm-paint.mjs'

// Furrows repeat in isometric screen space over adjoining 32 × 16 plots.
// A seed changes only the soil crumbs and never the phase across a joint.
const soil=['#583442','#703e3a','#884a3c','#9b5940','#b5714d','#cb8959']
const ridge=[1,1,2,3,4,4,4,5,4,3,2,1,1,2,3,3]
export function homesteadTile(g,type,rng){
 if(!'nic'.includes(type))return false
 const plot=type==='c',ice=type==='i'
 if(plot){
  for(let j=0;j<16;j++)for(let i=0;i<32;i++){
   g.fillStyle=soil[ridge[(i-2*j+32)%16]]
   g.fillRect(i,j,1,1)
  }
  for(let i=0;i<8;i++){
   const x=Math.floor(rng(i)*29),y=Math.floor(rng(i+16)*14)
   g.fillStyle=soil[0];g.fillRect(x,y+1,2,1)
   g.fillStyle=soil[3+i%3];g.fillRect(x+1,y,2,1)
  }
 }else{
  g.fillStyle=ice?'#96bdd7':'#d8e6f3';g.fillRect(0,0,32,16)
  for(let i=0;i<4;i++){
   const x=Math.floor(rng(i)*25),y=Math.floor(rng(i+23)*14)
   g.fillStyle=ice?'#b8dfea':'#e7f3ff'
   g.fillRect(x,y,5,1);g.fillRect(x+2,y+1,3,1)
  }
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
 g.save()
 g.translate(-x,-y)
 g.clip(new Path2D(outline))
 g.drawImage(art[key],0,0)
 g.restore()
 if(tree){
  // Attach the roots to the same origin as the canopy at all three ages.
  const {shape,line}=pen(g)
  if(k==='palm'){
   shape('#956039',[-6,-6,-2,-8,8,-6,13,2,6,1,2,4,-3,1,-10,2],'#58394a')
   line('#c69557',-2,-6,-7,0,2);line('#704037',4,-5,7,0,2)
   line('#59333e',4,-6,2,3)
  }else{
   shape('#becfe2',[-14,2,-8,-3,-6,-1,0,-3,4,0,10,-2,14,2,5,5,-6,4],'#726880')
   line('#f8fbfd',-11,1,-6,0,2);line('#edf6ff',2,2,9,1,2)
  }
 }
}

// Small isometric elements are drawn on a fixed pixel grid with one shared
// projection. The grid origin stays at the feet for all camera rotations.
// Pixel-centre scan conversion. Disabling image smoothing alone does not
// prevent canvas antialiasing of vector strokes on small timber and masonry.
function offset(o,id){
 const [x,h,z]=o.partOffsets?.[id]||[0,0,0]
 return [x-z,Math.round((x+z)/2)-h]
}
function pen(g,o={}){
 // All strokes in one part use the same local origin, dye and visibility.
 // Switch back to the undyed base with part() before painting supports.
 let dx=0,dy=0,dye
 function part(id){
  const [x,y]=offset(o,id)
  g.translate(x-dx,y-dy);dx=x;dy=y
  g.globalAlpha=o.hiddenParts?.includes(id)?0:1
  const value=o.partTints?.[id]
  dye=value&&[1,3,5].map(i=>parseInt(value.slice(i,i+2),16))
 }
 function color(col){
  if(!dye)return col
  const rgb=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16))
  const light=.3*rgb[0]+.5*rgb[1]+.2*rgb[2]
  return 'rgb('+rgb.map((v,i)=>Math.round(.42*v+light*dye[i]/240)).join(',')+')'
 }
 function line(col,x,y,u,v,w=1){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
  const width=Math.round(w),d=(width-1)/2
  g.fillStyle=color(col)
  for(let i=0;i<=n;i++)g.fillRect(Math.round(x+(u-x)*i/n-d),Math.round(y+(v-y)*i/n-d),width,width)
 }
 function shape(fill,p,edge='#392638',w=1){
  const ys=p.filter((_,i)=>i%2),end=Math.max(...ys)
  g.fillStyle=color(fill)
  for(let y=Math.floor(Math.min(...ys));y<end;y++){
   const edges=[]
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const a=p[i+1],b=p[j+1]
    if((a<=y+.5)!==(b<=y+.5))edges.push(Math.round(p[i]+(p[j]-p[i])*(y+.5-a)/(b-a)))
   }
   edges.sort((a,b)=>a-b)
   for(let i=0;i<edges.length;i+=2)g.fillRect(edges[i],y,edges[i+1]-edges[i],1)
  }
  if(edge)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)line(edge,p[j],p[j+1],p[i],p[i+1],w)
 }
 return {shape,line,part,color}
}
function paintDetails(g,k,v,o){
 const ink='#392638',wood='#714036',warm='#a75d40',gold='#d79551',light='#ffdf90'
 const face=['#4ea38a','#805bad','#5981bb'][v],glint=['#bdf76e','#fcabfc','#95f5ff'][v]
 const {shape,line,part}=pen(g,o)
 function sparkle(x,y){
  line('#fff8d6',x-2,y,x+2,y)
  line('#fff8d6',x,y-2,x,y+2)
 }
 if(k==='reef'||k==='waystone'){
  const crystal=(x,y,w,h)=>{
   shape(face,[x-w,y-2,x-w,y-h+5,x,y-h,x+w,y-h+4,x+w,y-3,x,y+1])
   shape(['#265869','#4f336d','#38508b'][v],[x,y+1,x,y-h+8,x+w,y-h+4,x+w,y-3],null)
   shape(['#327c74','#684190','#4068a1'][v],[x-w,y-3,x-w,y-9,x,y-13,x,y+1],null)
   shape(glint,[x-w,y-h+5,x,y-h,x+w,y-h+4,x,y-h+8],null)
   line(glint,x-w+1,y-h+6,x-w+1,y-5)
   line('#fffaca',x,y-h+8,x,y-h+12)
   sparkle(x-1,y-h+3)
  }
  shape('#4b435b',[-15,1,-5,-5,11,-4,15,1,6,6,-6,6])
  shape('#776986',[-12,0,-5,-4,11,-3,13,0,5,3,-6,3],null)
  if(k==='reef'){
   part('left');crystal(-5,-3,4,16)
   part('center');crystal(2,-3,5,23)
   part('right');crystal(9,-1,3,12)
   part('front');crystal(-2,2,4,10)
  }else{
   for(let i=0;i<3;i++){
    const x=14-i*2,y=-3*i
    shape(i%2?'#6d6c81':'#8c919c',[-x,y,0,y-6,x,y,x,y+2,0,y+7,-x,y+2])
    line('#c3cec7',-x,y,0,y+5)
   }
   part('gem');crystal(0,-8,8,40)
   part('rune');shape(ink,[0,-37,6,-30,0,-23,-6,-30],glint,2)
   shape(light,[0,-34,3,-30,0,-26,-3,-30],null)
   line(glint,0,-21,0,-13,2)
   part('band');shape('#63566c',[-9,-14,0,-9,9,-14,10,-9,0,-4,-10,-9])
   line('#b59a78',-8,-12,0,-8,2)
   shape(light,[-2,-10,0,-11,2,-10,0,-7])
   for(const x of [-11,11])line('#55495e',x,-5,x,-2,2)
  }
 }else if(k==='feeder'||k==='waterer'){
  shape(wood,[-22,-7,-13,-12,22,4,22,12,13,16,-22,0])
  shape(warm,[-22,-7,13,9,13,15,-22,0])
  shape(gold,[-22,-7,-13,-12,22,4,13,9])
  shape('#462939',[-19,-7,-13,-10,19,4,13,7])
  part(k==='feeder'?'feed':'water')
  shape(k==='feeder'?'#a26432':'#337e9d',[-19,-7,-13,-10,19,4,13,7])
  if(k==='feeder'){
   for(const [x,y] of [[-12,-8],[-5,-5],[1,-2],[8,1],[14,4]]){
    shape('#b57a44',[x-4,y+1,x-1,y-4,x+2,y-3,x+4,y+2,x,y+3],'#774336')
    line('#ebbf6a',x-2,y-1,x+1,y-3,2);line('#ffe093',x-2,y+1,x-1,y)
   }
  }else{
   for(const [x,y] of [[-16,-7],[-6,-4],[6,2]]){
    line('#76c8cf',x,y,x+5,y+2,2);line('#c6efda',x+3,y,x+6,y+1)
   }
  }
  part()
  line('#d98f57',-21,-6,12,10,2);line('#824635',-19,-3,11,11)
  line(ink,13,10,21,6)
  part('braces');for(const x of [-19,-7,10]){
   const y=Math.round(x*.45+3)
   line(ink,x,y,x,y+6,3);line('#66505a',x,y,x,y+5,1)
   line('#dbc092',x,y+1,x,y+1)
  }
 }else if(k==='skiff'){
  shape('#463042',[-41,-14,-26,-20,36,5,41,15,29,21,-37,-5])
  shape(wood,[-41,-14,22,12,41,12,31,22,10,21,-37,-3])
  line(gold,-41,-14,22,12,3)
  line(warm,-36,-9,18,15,2)
  line(gold,22,12,40,11,2)
  part('seats');for(const x of [-32,-22,-12,14])line(warm,x,x*.4-1,x+12,x*.4-8,3)
  part('mast');line(ink,0,0,0,-65,4)
  line(warm,-1,-1,-1,-64,2)
  part('rig');line(ink,-30,-16,0,-59)
  part('flag');shape(glint,[0,-64,18,-60,12,-58,17,-55,1,-58])
  part('sail');shape('#f2dcab',[2,-54,32,-4,3,-13,7,-31])
  shape(face,[3,-47,10,-40,16,-31,6,-35],null)
  shape(face,[6,-28,19,-23,23,-17,4,-21],null)
  line('#fff4cb',5,-49,29,-8,2)
  part('rig');line('#f5d997',-30,-15,0,-58)
 }
}
function spire(g,v,seed,o){
 const [edge,shadow,face,rim]=[
  ['#182b4b','#2e508b','#2ba2a9','#93efdf'],
  ['#24193d','#452f68','#8050a7','#edbafa'],
  ['#1e1e53','#313374','#6359c8','#a5cbf8']
 ][v]
 const {shape,part}=pen(g,o)
 shape('#34253f',[-23,0,-15,-7,14,-8,23,0,13,6,-11,6])
 shape(shadow,[-19,0,-10,-5,9,-4,17,0,5,4,-10,4],null)
 for(const [key,a,b,h,lean] of [['left',-12,-4,54,-14],['right',11,-6,35,19],['core',0,0,75,3],['east',15,3,24,9],['west',-9,4,29,-5]]){
  part(key)
  const factor=(13+((seed+h)%5))*.061
  function poly(c,...p){
   for(let i=0;i<p.length;i+=2){
    p[i]=Math.round(a+p[i]-p[i+1]*lean/h)
    p[i+1]=Math.round(b+p[i+1]*factor)
   }
   shape(c,p,null)
  }
  poly(edge,-10,2,-10,-h+14,1,-h,11,-h+11,11,-1,0,6)
  poly(shadow,-9,1,-9,-h+15,0,-h+20,10,-h+12,10,-2,0,4)
  poly(face,-9,1,-9,-h+15,0,-h+20,0,4)
  poly(rim,-9,-h+14,0,-h+2,10,-h+11,0,-h+20)
  poly(face,0,-h+2,10,-h+11,0,-h+20)
  poly(rim,-7,-h+17,-5,-h+18,-6,-12)
  poly(rim,0,-h+20,2,-h+21,1,-3)
  poly('#f9f5fb',-9,-h+14,1,-h+2,-3,-h+10)
 }
}
function barn(g,v,o){
 // Separate beams, roof planes and sails keep the barn legible when zoomed.
 const ink='#352535',beam='#5e3230',cedar='#a95a38',gold='#f2a251',lit='#ffdb7c'
 const roof=[['#354862','#506989','#6f87a2'],['#b45934','#df893d','#f5b652'],['#96accc','#ccdeee','#fcfbf3']][v]
 const brush=pen(g,o),{part}=brush
 const polygon=(p,c,stroke=ink,w=2)=>brush.shape(c,p,stroke,w)
 const line=(x,y,u,z,c,w=1)=>brush.line(c,x,y,u,z,w)
 polygon([-74,-68,-2,-98,63,-55,63,-8,-5,28,-74,-3],beam)
 polygon([-5,-33,30,-97,63,-59,63,-8,-5,28],cedar)
 for(let i=0;i<7;i++){
  line(-74,-49+7*i,-5,-17+7*i,i%2?cedar:'#864037',5)
  line(-4,-21+i*7,61,-55+i*7,'#803833',1.5)
 }
 // Load-bearing sill with a stone footing. The threshold meets the same
 // two-to-one slope as the ground rather than floating over the doorway.
 polygon([-74,-10,-5,22,63,-13,63,-6,-5,29,-74,-3],'#5f4854')
 for(let i=0;i<6;i++){
  const u=-73+11*i,y=-9+5*i
  line(u,y,u+8,y+4,i%2?'#9d7c6d':'#876261',3)
  line(60-11*i,-11+5*i,53-11*i,-7+5*i,'#786067',3)
 }
 for(const x of [-72,-49,-25,-4]){
  const y=Math.round((x+4)*.47)
  line(x,-39+y,x,21+y,ink,5)
  line(x,-36+y,x,19+y,'#794139',3)
  line(x-1,-34+y,x-1,15+y,'#bb7352')
  line(x-2,12+y,x+2,14+y,ink,2)
 }
 part('windows')
 for(const x of [-61,-37]){
  const y=-20+(x+4)*.47
  polygon([x-7,y-3,x+7,y+3,x+7,y+20,x-7,y+14],lit,ink,3)
  line(x,y,x,y+16,beam,2);line(x-7,y+6,x+7,y+12,beam,2)
  line(x-8,y+15,x+8,y+22,ink,4);line(x-8,y+14,x+8,y+21,'#c78553',2)
  line(x-8,y-5,x+8,y+2,ink,3)
 }
 part('door')
 polygon([6,-17,49,-39,49,-4,6,19],'#843130',ink,4)
 for(let j=0;j<2;j++){
  const x=6+21*j,y=-17-11*j
  for(let i=4;i<20;i+=5)line(x+i,y-i*.5,x+i,y+31-i*.5,'#682f34')
  line(x+2,y+2,x+19,y+24,ink,4);line(x+19,y-8,x+2,y+31,ink,4)
  line(x+2,y+2,x+19,y+24,gold,2);line(x+19,y-8,x+2,y+31,gold,2)
  line(x,y,x,y+34,beam,3)
 }
 line(4,-18,50,-42,ink,5);line(4,-19,50,-43,'#bd764a',2)
 for(const x of [6,45]){
  const y=-16-(x-6)*.5
  for(const h of [5,26]){
   line(x,y+h,x+(x===6?5:-5),y+h+(x===6?-2:2),ink,2)
   line(x,y+h,x,y+h,'#ecbd74')
  }
 }
 line(25,-10,25,-7,ink,2);line(29,-12,29,-9,ink,2)
 part('step')
 polygon([6,20,49,-3,57,0,14,24],'#96847b')
 polygon([14,24,57,0,57,4,14,28],beam)
 part('roof')
 polygon([-84,-62,-46,-121,32,-92,-6,-27],roof[0],ink,4)
 for(let i=0;i<8;i++){
  const x=-46-i*4.75,y=-121+i*7.3
  polygon([x,y,x+78,y+30+i*.55,x+74,y+39+i*.55,x-5,y+8],roof[(i===7?0:1)],roof[0],1.5)
  for(let j=0;j<78;){
   const end=Math.min(78,j+(j===0&&i%2?7:15)),a=x+j,b=x+end
   const v0=y+j*(30+i*.55)/78,v1=y+end*(30+i*.55)/78
   const paint=(i+j)%5===1?roof[2]:roof[1]
   polygon([a,v0,b,v1,b-3,v1+6,b-6,v1+7,a-4,v0+7,a-5,v0+5],paint,roof[0],1)
   if((i+j)%3&&end-j>7)line(a-3,v0+6,b-8,v1+5,roof[2])
   j=end
  }
 }
 line(-47,-122,32,-92,ink,6);line(-47,-122,32,-92,beam,4);line(-47,-124,32,-94,'#b16b45',2)
 for(const c of [ink,beam,gold]){
  const s=c===ink?9:c===beam?6:1
  line(-9,-27,32,-91,c,s);line(32,-91,73,-56,c,s);line(-84,-61,-9,-27,c,s)
 }
 part('loft')
 polygon([16,-46,41,-59,41,-43,16,-31],lit,ink,3)
 line(28,-52,28,-37,beam,3);line(16,-39,41,-52,beam,2)
 line(14,-31,43,-46,ink,4);line(14,-32,43,-47,gold,1)
 part('lanterns')
 for(const x of [4,56]){
  const y=-29-(x-5)*.5
  line(x,y,x,y+9,ink,2);polygon([x-3,y+8,x+3,y+8,x+3,y+16,x-3,y+16],gold,ink,1)
  line(x-1,y+10,x-1,y+13,lit,2)
 }
 part('roof')
 if(v===2)for(const [x,y] of [[-72,-58],[-46,-46],[-28,-38]]){
  polygon([x-5,y-4,x,y-6,x+8,y-1,x+9,y+4,x+4,y+6,x,y+3,x-6,y+1],roof[2],roof[1],1)
 }
 // The lintel and hanging loft hook distinguish the gable from the roof.
 part('hook')
 line(32,-79,32,-65,ink,3);line(32,-78,32,-67,'#b87148')
 line(24,-65,37,-72,beam,3)
 polygon([28,-70,32,-77,36,-73,32,-66],'#5a3940',ink,1)
 line(30,-70,33,-72,'#baa264',2)
 part('vane')
 if(v===0){
  g.save();g.translate(-28,-86)
  for(let j=0;j<4;j++){
   g.rotate(Math.PI/2)
   line(0,0,21,36,ink,4);line(0,0,21,36,gold,2)
   polygon([7,13,20,36,11,42,-2,19],'#dfc899',beam,1.6)
   line(8,26,16,22,beam,1);line(12,32,20,28,beam,1)
  }
  g.fillStyle=brush.color(ink);g.fillRect(-5,-5,10,10)
  g.fillStyle=brush.color(gold);g.fillRect(-3,-3,6,6)
  g.restore()
 }else{
  line(-22,-112,-22,-135,ink,3);line(-22,-114,-22,-134,gold)
  line(-34,-130,-7,-130,ink,3);line(-33,-130,-8,-130,gold)
  polygon([-8,-135,0,-130,-8,-125],lit,ink,1)
  polygon([-26,-130,-37,-135,-34,-130,-37,-125],v===1?'#46a495':'#d96453',ink,1)
 }
}
const cache=new Map()
const sizes={
 mailbox:[14,36,6],scarecrow:[19,47,6],snowman:[25,54,6],
 barn:[90,142,33],skiff:[47,72,26],palm:[96,158,14],snowpine:[73,159,14],
 cabana:[109,142,37],lodge:[109,152,38],feeder:[26,17,22],waterer:[26,17,22],
 spire:[50,93,14],reef:[17,34,9],waystone:[17,55,12]
}
export function homesteadSprite(o,angle=0,frame=0){
 const k=o.kind
 if(!Object.hasOwn(homesteadModels,k)||o.slice)return null
 if(k==='villa'||k==='treehouse')return estateSprite({...o,kind:k==='villa'?'inn':'shop'},angle,art)
 const r=(o.r+angle)&3,v=o.v||0,flip=r%2,crop=crops.includes(k),herd=herds.includes(k),pet=fauna.includes(k)
 const seed=k==='spire'?(o.id||0)%5:0
 const parts=fieldParts[k]
 const signature=parts?JSON.stringify([o.hiddenParts,o.partTints,o.partOffsets]):''
 const key=[k,r,v,o.tint,seed,signature].join('/')
 if(cache.has(key))return cache.get(key)
 const source=herd?art[k]:pet?art[k+['front','side','back','side'][r]]:cutouts[k]?art[cutouts[k][0]]:null
 if((herd||pet||cutouts[k])&&!source?.width)return null
 const [half,top,base]=sizes[k]||(crop?[11,26,4]:[24,41,6])
 // A shift of 24 along both ground axes projects to at most 48 pixels.
 const pad=parts&&o.partOffsets?48:0,x=half+pad,y=top+pad,foot=base+pad
 const dest=document.createElement('canvas'),width=dest.width=x*2,height=dest.height=y+foot
 const g=dest.getContext('2d',{willReadFrequently:true})
 g.imageSmoothingEnabled=false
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
 else if(k==='barn')barn(g,v,o)
 else if(k==='spire')spire(g,v,seed,o)
 else if(['mailbox','scarecrow','snowman'].includes(k))drawProp(g,k,0,0,v,frame)
 else paintDetails(g,k,v,o)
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
 const sprite={dest,width,height,ax,ay,top,buf,sprite:true}
 if(k==='barn'||k==='waystone'){
  sprite.lights=[]
  const lamp=(id,u,v,type='lamp')=>{
   if(o.hiddenParts?.includes(id))return
   const [dx,dy]=offset(o,id)
   sprite.lights.push([(u+dx)*(flip?-1:1),v+dy,type])
  }
  if(k==='barn'){
   lamp('windows',-61,-38);lamp('windows',-37,-27);lamp('loft',28,-45)
   lamp('lanterns',4,-17);lamp('lanterns',56,-43)
  }else lamp('gem',0,-26,'waystone')
 }
 if(cache.size>=260)cache.delete(cache.keys().next().value)
 cache.set(key,sprite)
 return sprite
}
