import {genesisPose} from './genesis-motion.mjs'
// Native plaza cutouts, registered at their feet. The transparent margins
// include painted shadows, so hit testing samples opacity, not the rectangle.
// Source coordinates correspond to toolbox/studio/buildings/scenery-atlas.js.
const atlas={
 oak:[3,3,245,299,115,253],tree:[251,3,212,259,106,214],
 lamp:[466,3,68,139,24,127],board:[3,305,125,118,62,107],
 shrub:[232,305,121,77,62,68],
 bench:[356,305,144,68,72,62],sign:[3,426,80,66,45,64],
 berry:[86,426,70,58,35,49],rock:[159,426,61,45,35,36],
 fence:[223,426,96,41,48,35],flowers:[322,426,27,16,14,10]
}
// Half-width, height above ground and clearance below ground, in world units.
const bounds={
 oak:[65,109,21],pine:[48,123,19],willow:[62,101,21],maple:[63,104,21],
 bush:[19,18,6],rock:[13,12,4],flowers:[14,9,6],grass:[13,18,5],
 mushroom:[12,12,5],stump:[21,11,10],log:[25,19,15],
 hero:[14,31,4],villager:[14,31,4],lamp:[17,43,6],
 sign:[21,32,6],bench:[24,29,13],fence:[16,18,10]
}
// Each ramp is ordered from the violet occlusion between branches to the
// sunlit tips. The same leaf values shade the painted and generated boughs.
const palettes={
 oak:['24233b 143545 15534e 196d53 268354 459b54 7ab747 bbd44c edea8b',
      '25223d 17314c 16495d 16655e 20856a 37a779 63bf86 96d889 d7ed96',
      '30233c 243440 325342 536c37 738f37 9aa82d c6bf32 e7d450 ffe68c'],
 maple:['302239 4e2235 74283d 9d3038 c44132 dc5c32 f48238 ffb849 ffe294',
        '352536 5c3130 84402e a95929 c47721 dc9218 eeaf24 ffd04a ffe997',
        '37213f 5e2b50 84315e ad4170 d35c81 ee7997 f995ae ffbabf ffe6d4'],
 pine:['1a2038 162b40 193f4a 1a504c 236956 2e8061 4f996a 78b96b b5d988',
       '1f203a 1a324d 1f465d 245a70 317183 488d9a 69aeb7 9bcfca d0e6db',
       '25253a 253d48 365449 45684b 607f4e 839e50 a7ba5d cdda76 f6efb0'],
 willow:['22203a 1a3c45 1b5750 206e51 3e8950 65a953 90be4c bfd958 ebef86',
         '191e39 183444 144e52 176263 208772 3da57d 67c784 91db90 d4ef9d',
         '2f2337 483337 5d4f38 7d7134 a19330 bea837 d6c444 e7d975 fff09d']
}
// Brightness markers for the palette pass. The green channel separates
// needles and catkins from wood, moss, mushrooms and the ground shadow.
const leaf=['#0a1614','#0a331c','#105123','#126d24','#328329','#52a02e','#7bb937','#accf46','#dee65f']
const wood=['#271e33','#3e2735','#5c3540','#7b453e','#97583e','#be8152','#e7ae6d']
function variation(seed){
 let state=Math.imul(seed+17,2654435761)>>>0
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
}
function treeShape(c,k,stamp,art,form,seed){
 const random=variation(seed),pick=n=>Math.floor(random()*n),side=pick(2)?1:-1
 const sapling=form===1,old=form===2,conifer=k==='pine'
 const lean=side*(2+pick(5)),wide=.93+random()*.12
 const mark=(x,y,w,h,color)=>{
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)
 }
 // Draw boughs from their far ends to the fork with a dark bark edge,
 // longitudinal grooves, and a narrow highlight on the upper plane.
 function limb(x,y,x1,y1,size,bend){
  const steps=Math.ceil(Math.hypot(x1-x,y1-y))
  for(let pass=0;pass<3;pass++)for(let i=steps;i>=0;i--){
   const t=i/steps,d=Math.max(1,Math.round(size*(1-t*.84)))
   const u=x+(x1-x)*t+Math.sin(t*3.14)*bend,v=y+(y1-y)*t
   if(!pass)mark(u-d,v-d,2*d+1,2*d+1,wood[0])
   if(pass===1)mark(u-d+1,v-d+1,2*d-1,2*d-1,wood[2])
   if(pass===2)mark(u-d*.4,v-d*.6,d,Math.max(1,d-1),wood[i%6?4:3])
  }
 }
 function fern(x,y,amount){
  for(let j=0;j<amount;j++){
   const dx=pick(12)-6,dy=2+pick(6)
   for(let i=0;i<dy;i++){
    const px=x+dx*(i/dy)**1.5
    mark(px-1,y-i,3,2,'#1c3e37')
    mark(px,y-i,2,1,['#427c3d','#7c9f42','#b8ce56'][Math.floor(i*3/dy)])
   }
  }
 }
 // Native roots and fork. Remove the canopy before shaping the branches.
 const thick=(old?1.3:sapling?.73:1)*(conifer?.64:k==='maple'?.8:1)
 const trunk=(conifer?92:104)
 for(const dir of [-1,1]){
  limb(dir*3,-9,dir*(12+pick(10))*thick,1+pick(4),old?5:3,dir*2)
  if(old)limb(dir*5,-16,dir*25,-3,4,dir*4)
 }
 function bark(){
  c.save()
  c.beginPath();c.rect(-46,-35,92,55);c.clip()
  stamp('oak',trunk,0,0,thick)
  c.restore()
  if(!old)return
  mark(-4,-19,6,8,wood[4]);mark(-4,-20,5,8,wood[0])
  mark(-3,-21,3,2,wood[1]);mark(-4,-13,5,1,wood[5])
 }
 // Cut a leafy shoulder from the original canopy, excluding the trunk.
 function crown(x,y,w,h,mirror=false){
  c.save();c.translate(x,y);c.scale(mirror?-w/245:w/245,h/165)
  c.translate(-122,-165)
  c.clip(new Path2D('M0 0H245V166H139L130 157 123 162 113 158 94 159 76 149 62 146 58 157H0Z'))
  c.drawImage(art.scenery,3,3,245,165,0,0,245,165)
  c.restore()
 }
 // Each pine bough is made from many overlapping, drooping sprays. Twigs
 // grow away from a sloping spine. The far boughs are drawn first.
 function pine(){
  limb(0,-21,lean,-118,5,1)
  bark()
  for(let tier=0;tier<9;tier++){
   const q=tier/9,origin=lean*q,base=-37-tier*8.8
   const radius=(41-33*q)*wide,phase=random()*2.4
   const arms=Array.from({length:9},(_,j)=>phase+j*Math.PI*2/9).sort((a,b)=>Math.sin(a)-Math.sin(b))
   for(const a of arms){
    const length=radius*(.77+random()*.29),dx=Math.cos(a)*length
    const front=Math.sin(a),fall=length*(.26+front*.22)+4+pick(4)
    const count=Math.ceil(length*.97),shade=front<-.3?1:dx<0?2:3
    for(let j=0;j<=count;j++){
     const t=j/count,spread=Math.sin(t*2.83)*(.92-.42*q)
     const x=origin+dx*t,y=base+fall*(t*t*.42+t*.58)
     const h=2+Math.floor(spread*8)+pick(4),s=(dx<0?-1:1)
     const light=Math.min(7,shade+2+Math.floor(t*2+q)+pick(2))
     for(let i=0;i<=h;i++){
      const px=x+s*(i*.52+t),py=y+i
      if(i===h)mark(px-1,py,3,2,leaf[0])
      mark(px,py,2,1,leaf[i>h*.72?shade:light-2])
     }
     mark(x,y-1,2,2,leaf[light])
     if(j%3===1){
      mark(x+s,y-2,2,2,leaf[light])
      mark(x+s*2,y-3,1,2,leaf[Math.min(8,light+1)])
     }
    }
   }
  }
  for(let i=0;i<13;i++){
   const x=lean+i%2*(i*.31)-i*.2
   mark(x-1,-121+i,3,4,leaf[1])
   mark(x,-121+i,2,3,leaf[6-i%3])
  }
 }
 function willow(){
  // Curved sprays hanging from separate rear and front branches. Leave the
  // fork open between the curtains so the bark remains visible.
  function curtain(dir,front){
   for(let j=0;j<17;j++){
    const root=(front?12:7)+random()*33
    const len=11+pick(front?30:35)-Math.abs(root-29)*.33
    const curve=random()*5,phase=random()*5
    const tone=front?3+pick(3):1+pick(2)
    for(let i=0;i<len;i++){
     const x=lean+dir*(root+Math.sin(i*.14+phase)*1.25+curve*Math.sin(i/len*3))
     const y=-56+i+Math.abs(root-26)*.25
     const light=tone+(i<len*.46?1:0)
     mark(x-1,y,3,2,leaf[1])
     mark(x,y,1,1,leaf[light])
     if(i%3!==0&&i<len-2){
      const dx=i%2?1:-1
      mark(x+dx,y,1,2,leaf[light+1]);mark(x+2*dx,y+1,1,2,leaf[light])
     }
    }
   }
  }
  for(const dir of [-1,1]){
   curtain(dir,false)
   limb(0,-23,dir*33+lean,-53,6,-dir*6)
  }
  limb(0,-23,lean,-62,6,2)
  bark()
  crown(lean,-39,91*wide,51,side===1)
  for(const dir of [-1,1])curtain(dir,true)
  crown(lean,-48,97*wide,50,side!==1)
  stamp('shrub',24,lean-side*21,-51,1.12)
  stamp('shrub',19,lean+side*21,-45,1.2)
 }
 if(conifer)pine()
 else if(k==='willow')willow()
 else if(k==='maple'){
  for(const dir of [-1,1])limb(0,-22,dir*32+lean,-56,5,dir*4)
  limb(1,-29,lean,-78,6,-lean)
  bark()
  crown(lean,-58,69*wide,44,side<0)
  crown(lean-26,-41+pick(6),57,35,side>0)
  crown(lean+23,-38-pick(7),61,41,side<0)
  crown(lean-5,-52,60,32,true)
  stamp('shrub',19,lean+side*13,-40,1.24)
  for(let i=0;i<13;i++){
   const x=pick(53)-26,y=pick(10)-2
   mark(x,y,3,1,leaf[4+pick(4)]);mark(x+1,y-1,1,1,leaf[6])
  }
 }else{
  for(const dir of [-1,1])limb(0,-27,dir*29+lean,-56,old?8:6,-dir*2)
  limb(0,-22,lean,-62,7,2)
  bark()
  crown(lean,-42,(sapling?82:109)*wide,65,side<0)
  if(!sapling){
   crown(lean-side*29,-36-pick(9),58,41,side>0)
   stamp('shrub',22,lean+side*30,-42-pick(8),1.15)
  }
  if(old)stamp('shrub',21,lean+side*39,-32,1.05)
  stamp('shrub',21,lean+side*7,-61-pick(6),1.24)
 }
 for(const dir of [-1,1]){
  const x=dir*(11+pick(6))*thick
  fern(x,3,4+pick(3))
  if(!sapling&&pick(4))stamp('flowers',4+pick(2),x+dir*4,3)
 }
}
const cache=new WeakMap()
const scale=2
const rgb=hex=>[0,2,4].map(n=>parseInt(hex.slice(n,n+2),16))
function paintPixels(ctx,width,height,o,v){
 const im=ctx.getImageData(0,0,width*scale,height*scale),pixels=im.data
 const buf=new Uint8Array(width*height)
 const palette=palettes[o.kind]?.[v]?.split(' ').map(rgb),tint=o.tint&&rgb(o.tint.slice(1))
 for(let y=0;y<height*scale;y++)for(let x=0;x<width*scale;x++){
  const i=(y*width*scale+x)*4,alpha=pixels[i+3]
  if(!alpha)continue
  // Discard the atlas's soft rectangular shadow. Contact shade is painted
  // below after the silhouette has been registered for picking.
  if(palette&&alpha<135){pixels[i+3]=0;continue}
  let r=pixels[i],g=pixels[i+1],b=pixels[i+2]
  // Apply seasonal ramps only to foliage. Keep the trunk, roots and shadow.
  if(palette&&g>r*.91&&g>b*.82&&g-r+b>10&&alpha>110){
   // Keep a single ramp step across a leaf mass. A bright seam is
   // reserved for the sunward top, leaving dark space below the bough.
   const value=r*.25+g*.65+b*.1
   const n=Math.max(0,Math.min(y<height*.62?7:5,Math.floor((value-2)/30)))
   for(let c=0;c<3;c++)pixels[i+c]=palette[n][c]
  }
  if(tint&&alpha>100){
   const light=(r*.3+g*.5+b*.2)/150
   for(let c=0;c<3;c++)pixels[i+c]=pixels[i+c]*.36+tint[c]*light*.64
  }
  if(alpha>=135)buf[(y>>1)*width+(x>>1)]=1
 }
 if(palette||tint)ctx.putImageData(im,0,0)
 return buf
}
function render(o,r,v,pose,art,source,seed,form){
 const k=o.kind,growth=palettes[k]?[1,.65,1.3][form]*(.94+(seed%5)*.023):1
 const [half,top,base]=bounds[k].map(n=>Math.ceil(n*growth))
 const width=pose?.w??2*half+20,height=pose?.h??top+base+20
 const x=pose?.ax??width/2,y=pose?.ay??top+10,tree=['oak','pine','willow','maple'].includes(k)
 const dest=document.createElement('canvas')
 dest.width=width*scale;dest.height=height*scale
 const c=dest.getContext('2d')
 c.imageSmoothingEnabled=false
 c.scale(scale,scale);c.translate(x,y)
 if(!pose&&r%2)c.scale(-1,1)
 function stamp(name,size,dx=0,dy=0,ratio=1){
  const [sx,sy,w,h,u,a]=atlas[name],s=size/a
  c.drawImage(art.scenery,sx,sy,w,h,dx-u*s*ratio,dy-size,w*s*ratio,h*s)
 }
 function shade(w,h){
  c.fillStyle='#10233745'
  c.beginPath();c.ellipse(0,0,w,h,0,0,Math.PI*2);c.fill()
 }
 if(pose){
  c.drawImage(source,pose.sx,pose.sy,width,height,-x,-y,width,height)
 }else if(tree){
  c.scale(growth,growth)
  treeShape(c,k,stamp,art,form,seed)
 }else if(k==='bush'){
  const variant=variation(seed)
  c.scale(.84+variant()*.33,.78+variant()*.45)
  if(seed%2)c.scale(-1,1)
  shade(12,3)
  stamp(v===1?'berry':'shrub',v===2?14:18)
  if(seed%3===0)stamp('flowers',4,6,0)
 }else if(k==='rock')stamp('rock',12)
 else if(k==='mushroom'){
  shade(8,2)
  c.save();c.scale(.28,.28);c.translate(-36,-46)
  c.clip(new Path2D('M9 21L10 16 17 5 21 4 31 4 35 6 42 18 44 18 50 17 57 19 63 27 63 33 55 37 55 44 51 48 46 48 41 44 41 36 36 34 36 27 32 26 32 34 34 37 31 41 26 44 19 41 16 37 18 34 18 26Z'))
  c.drawImage(source,527,960,68,55,0,0,68,55);c.restore()
 }else if(k==='flowers'){
  shade(8,2)
  stamp('flowers',6,-3,-2)
  stamp('flowers',4,6,2)
 }else if(k==='grass'){
  // Trace individual reeds on the east bank. Preserve the negative spaces
  // between the seed heads, and exclude the water and foreground boulder.
  shade(8,2)
  c.save();c.scale(.205,v===1?.18:.15);c.translate(-55,-106)
  c.clip(new Path2D('M26 100L23 85 15 76 28 81 20 64 14 56 18 53 28 61 37 75 33 51 27 47 26 33 30 22 35 27 40 45 37 49 47 60 52 39 48 35 48 20 54 11 60 19 60 37 56 40 58 62 66 55 63 46 70 29 74 22 78 32 77 47 71 53 70 71 82 62 93 57 85 66 78 83 91 77 93 82 85 94 82 107 68 114 58 111 42 101Z'))
  c.drawImage(source,1300,438,108,124,0,0,108,124);c.restore()
 }else if(k==='lamp')stamp('lamp',43)
 else if(k==='sign'){
  if(v===1&&o.target!=='@plaza')stamp('board',32)
  else{shade(6,1.8);stamp('sign',21)}
 }else if(k==='fence'||k==='bench'){
  c.transform(1,.5,0,1,0,0)
  stamp(k,k==='bench'?18:11)
 }else if(k==='stump'||k==='log'){
  const log=k==='log'
  c.save()
  if(log)c.transform(1,.5,0,1,-14,-10)
  if(log){
   c.fillStyle='#15253847';c.fillRect(0,0,30,3)
   c.translate(0,-4);c.rotate(Math.PI/2)
   c.drawImage(source,99,182,41,62,-5,-29,10,29)
   c.rotate(-Math.PI/2);c.translate(29,0)
  }else{
   c.save();c.beginPath();c.rect(-26,-7,52,21);c.clip();stamp('oak',50);c.restore()
  }
  for(const [radius,color]of [[6,'#352235'],[5,'#875038'],[4,'#edb766'],[3,'#c07942'],[2,'#ebb765'],[1,'#9a5440']]){
   c.fillStyle=color;c.beginPath()
   c.ellipse(0,log?0:-7,log?radius*.65:radius,log?radius:radius*.55,0,0,Math.PI*2)
   c.fill()
  }
  c.restore()
 }
 const buf=paintPixels(c,width,height,pose?{kind:k}:o,v)
 if(tree){
  c.globalCompositeOperation='destination-over'
  shade(form===2?24:19,5)
  c.translate(2,0)
  shade(form===2?30:24,8)
 }
 const long=k==='bench'||k==='log'
 return {dest,width,height,buf,ax:x-(long?(r%2?-8:8):0),ay:y-(tree?16:long?12:8),top,sprite:true,boxes:1}
}

export function estateNature(o,angle=0,time=0,art){
 const actor=o.kind==='hero'||o.kind==='villager'
 if(!art||o.slice&&!actor||!Object.hasOwn(bounds,o.kind))return null
 const id=actor?(o.actor??(o.kind==='hero'?0:1)):null
 const source=actor?art['actor'+id]??(id===0?art.walker:id===1?art.villager:null):
   ['grass','mushroom'].includes(o.kind)?art.plains:art.scenery
 if(!source?.width)return null
 let sprites=cache.get(source)
 if(!sprites){sprites=new Map();cache.set(source,sprites)}
 const r=((o.r||0)+angle)&3,v=(o.v||0)%3
 const pose=actor?genesisPose(id,r,o.moving,time,o.stride):null
 const seed=palettes[o.kind]||o.kind==='bush'?Math.abs(o.id||0)%12:0
 const form=o.form===1||o.form===2?o.form:0
 const key=[o.kind,r,v,pose?.sx,pose?.sy,form,seed,o.tint,o.target==='@plaza'].join('/')
 if(sprites.has(key))return sprites.get(key)
 const model=render(o,r,v,pose,art,source,seed,form)
 if(sprites.size>200)sprites.clear()
 sprites.set(key,model)
 return model
}
