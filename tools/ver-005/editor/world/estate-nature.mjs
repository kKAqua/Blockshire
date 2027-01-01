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
 oak:[44,82,16],pine:[34,89,14],willow:[47,75,17],maple:[42,73,15],
 bush:[19,18,6],rock:[13,12,4],flowers:[14,9,6],grass:[13,18,5],
 mushroom:[12,12,5],stump:[21,11,10],log:[25,19,15],
 hero:[14,31,4],villager:[14,31,4],lamp:[17,43,6],
 sign:[21,32,6],bench:[24,29,13],fence:[16,18,10]
}
const palettes={
 maple:[['301932','802139','bc3635','e56129','ffab3d','ffea7a'],
        ['442131','934025','cf631a','ef951e','ffcb36','fff697'],
        ['432044','932e59','cb4776','ec7197','ffa8b6','ffe8da']],
 pine:[['0f192c','123849','125457','197460','469957','9bc86a'],
       ['121a31','173454','235874','39868c','6cbdaf','c0e0c3'],
       ['142033','24504e','3d7061','719d6a','b2c971','f5e991']],
 willow:[['0e2333','154a46','197557','47934c','9abe4c','deeb65'],
         ['101f3a','12494f','16756e','289e7a','61cd8f','cfee86'],
         ['281f36','554632','73712b','a19430','d3be3e','fff073']]
}
const cache=new WeakMap()
const scale=2
const rgb=hex=>[0,2,4].map(n=>parseInt(hex.slice(n,n+2),16))
function paintPixels(ctx,width,height,o,v){
 const im=ctx.getImageData(0,0,width*scale,height*scale),pixels=im.data
 const buf=new Uint8Array(width*height)
 const palette=palettes[o.kind]?.[v]?.map(rgb),tint=o.tint&&rgb(o.tint.slice(1))
 for(let y=0;y<height*scale;y++)for(let x=0;x<width*scale;x++){
  const i=(y*width*scale+x)*4,alpha=pixels[i+3]
  if(!alpha)continue
  let r=pixels[i],g=pixels[i+1],b=pixels[i+2]
  // Apply seasonal ramps only to foliage. Keep the trunk, roots and shadow.
  if(palette&&y<(height-29)*scale&&g>r*.9&&g>b*.82&&g-r+b>10&&alpha>110){
   const a=Math.min(4.99,Math.max(0,(r*.25+g*.65+b*.1-17)/41))
   const n=Math.floor(a),t=a-n
   for(let c=0;c<3;c++)pixels[i+c]=palette[n][c]*(1-t)+palette[n+1][c]*t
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
function render(o,r,v,frame,art,source){
 const k=o.kind,[half,top,base]=bounds[k]
 const width=2*half+20,height=top+base+20
 const x=width/2,y=top+10,tree=['oak','pine','willow','maple'].includes(k)
 const dest=document.createElement('canvas')
 dest.width=width*scale;dest.height=height*scale
 const c=dest.getContext('2d')
 c.imageSmoothingEnabled=false
 c.scale(scale,scale);c.translate(x,y)
 const actor=k==='hero'||k==='villager'
 if(!actor&&r%2)c.scale(-1,1)
 function stamp(name,size,dx=0,dy=0,ratio=1){
  const [sx,sy,w,h,u,a]=atlas[name],s=size/a
  c.drawImage(art.scenery,sx,sy,w,h,dx-u*s*ratio,dy-size,w*s*ratio,h*s)
 }
 function shade(w,h){
  c.fillStyle='#10233745'
  c.beginPath();c.ellipse(0,0,w,h,0,0,Math.PI*2);c.fill()
 }
 function trunk(){
  // Keep the painted roots, cutting off the broad-leaf canopy.
  c.save();c.beginPath();c.rect(-32,-22,64,36);c.clip()
  stamp('oak',59)
  c.restore()
 }
 if(actor){
  const step=frame?(frame%2?2:6):0
  c.drawImage(source,step*32,r*42,32,42,-14,-35,28,37)
 }else if(k==='oak'||k==='maple'){
  stamp('oak',top,0,0,k==='maple'?1.07:v===1?.94:1)
  if(v===2)stamp('shrub',16,-18,-40)
 }else if(k==='pine'){
  trunk()
  // Four receding tiers using the same sunlit leaves as the estate bushes.
  for(const [w,h,dy]of [[63,35,-16],[51,32,-32],[38,29,-47],[23,28,-61]]){
   c.save();if(dy===-32||dy===-61)c.scale(-1,1)
   stamp('shrub',h,0,dy,w/h*68/121)
   c.restore()
  }
 }else if(k==='willow'){
  for(const [dx,dy,w]of [[-32,-26,.17],[-27,-15,.16],[-22,-25,.24],[-16,-20,.17],
                          [13,-27,.17],[19,-18,.18],[25,-23,.21],[30,-30,.17],[34,-24,.18]]){
   stamp('shrub',dy>-23?28:23,dx,dy,w)
  }
  stamp('tree',72)
  stamp('shrub',22,18,-45)
  stamp('shrub',15,-24,-35)
 }else if(k==='bush'){
  shade(12,3)
  stamp(v===1?'berry':'shrub',v===2?14:18)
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
 const buf=paintPixels(c,width,height,o,v)
 const long=k==='bench'||k==='log'
 return {dest,width,height,buf,ax:x-(long?(r%2?-8:8):0),ay:y-(tree?16:long?12:8),top,sprite:true,boxes:1}
}

export function estateNature(o,angle=0,frame=0,art){
 if(!art||o.slice||!Object.hasOwn(bounds,o.kind))return null
 const source=o.kind==='hero'?art.walker:o.kind==='villager'?art.villager:
   ['grass','mushroom'].includes(o.kind)?art.plains:art.scenery
 if(!source?.width)return null
 let sprites=cache.get(source)
 if(!sprites){sprites=new Map();cache.set(source,sprites)}
 const r=((o.r||0)+angle)&3,v=(o.v||0)%3
 const key=[o.kind,r,v,frame,o.tint,o.target==='@plaza'].join('/')
 if(sprites.has(key))return sprites.get(key)
 const model=render(o,r,v,frame,art,source)
 if(sprites.size>200)sprites.clear()
 sprites.set(key,model)
 return model
}
