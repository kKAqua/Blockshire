// Native surfaces are in 2:1 world units. The editor and the preview share
// the same colour ramps, shadow anchors and texel size, including on rotation.
function marketPigment(source,leaves=false){
 const w=source.width,h=source.height
 const sample=makeCanvas(Math.ceil(w/2),Math.ceil(h/2))
 const g=sample.getContext('2d')
 g.drawImage(source,0,0,sample.width,sample.height)
 let frame
 try{frame=g.getImageData(0,0,sample.width,sample.height)}catch{return source}
 const p=frame.data,step=leaves?9:6
 const round=n=>Math.round(n/step)*step
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const r=p[i],v=p[i+1],b=p[i+2],y=(r+v*2+b)/4
  if(v>r*.91&&v>b*.92){
   // Cool, deep leaf shadows and lighter yellow-green edges.
   p[i]=round(.83*r+.08*y+8)
   p[i+1]=round(.85*v+.07*y+8)
   p[i+2]=round(.83*b+.09*y+14)
  }else if(r>v&&v>b){
   p[i]=round(.86*r+.08*y+5)
   p[i+1]=round(.83*v+.1*y+6)
   p[i+2]=round(.82*b+.1*y+11)
  }else{
   p[i]=round(.82*r+.12*y+9)
   p[i+1]=round(.86*v+.1*y+5)
   p[i+2]=round(.85*b+.09*y+12)
  }
 }
 g.putImageData(frame,0,0)
 const target=makeCanvas(w,h),c=target.getContext('2d')
 c.imageSmoothingEnabled=false
 c.drawImage(sample,0,0,w,h)
 return target
}
function marketShade(c,o){
 if(!['tree','oak','shrub','berry','lamp','board','bench','sign','fence'].includes(o.kind))return
 const {canvas,ox,oy}=featureArt(o)
 const shadows=marketShade.images??=new WeakMap()
 if(!shadows.has(canvas)){
  const im=makeCanvas(canvas.width,canvas.height),g=im.getContext('2d')
  g.drawImage(canvas,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#281c3c';g.fillRect(0,0,im.width,im.height)
  shadows.set(canvas,im)
 }
 c.save()
 c.globalAlpha=.23;c.translate(o.x,o.y);c.transform(1,0,-.36,-.22,0,0)
 c.drawImage(shadows.get(canvas),-ox,-oy)
 c.restore()
}
function lanternPool(c,x,y,scale=1){
 c.save()
 c.translate(x,y);c.scale(scale,scale*.49)
 const light=c.createRadialGradient(0,0,0,0,0,126)
 light.addColorStop(0,'#ffba5268');light.addColorStop(.56,'#f4874529');light.addColorStop(1,'#ff804600')
 c.fillStyle=light;c.fillRect(-126,-126,252,252)
 c.restore()
}

// These irregular grass borders are anchored to their objects. They are
// cached in local coordinates so moving or removing the object leaves no
// baked greenery behind. The terrain and occluder masks stay independent.
function marketVerge(c,s){
 const kind=s.kind
 const scale={pool:1.27,oak:.42,tree:.36,bench:.37,board:.31,shrub:.22,berry:.18}[kind]
 if(!scale)return
 const cache=marketVerge.cache??=new Map()
 if(!cache.has(kind)){
  const rx=Math.round(158*scale),ry=Math.round(83*scale),w=rx*2+24,h=ry*2+18
  const patch=makeCanvas(w,h),g=patch.getContext('2d')
  let seed=93+kind.length*154
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const field=new Float32Array(w*h),phase=kind.length+.38
  const shade=['#919d49','#9da94e','#a1ae51','#a6af54','#9fa954']
  const body=g.createImageData(w,h),px=new Uint32Array(body.data.buffer)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i-w/2)/rx,y=(j-h/2)/ry,k=j*w+i
   const d=Math.hypot(x,y),a=Math.atan2(y,x)
   const shore=.928+.039*Math.sin(7*a+phase)+.023*Math.cos(14*a)+.016*Math.sin(i*.44+j*.22)+.013*Math.sin(j*.76)+random()*.029
   field[k]=shore-d
   if(d>shore+.014)continue
   const tone=Math.round(Math.cos(i*.079+j*.12)*2+Math.sin(j*.08)*3+random()*4)
   px[k]=d>shore?0xb5447292:d>shore-.018?0xff47888f+tone*0x010101:0xff51a99d+tone*0x010101
  }
  g.putImageData(body,0,0)
  for(let j=2;j<h-2;j++)for(let i=2;i<w-2;i++){
   const t=field[j*w+i]
   if(t<-.022||random()>.043)continue
   g.fillStyle=shade[Math.floor(random()*5)]
   g.fillRect(i,j,1+Math.floor(random()*4),1)
   if(t<.16&&random()>.64){
    g.fillStyle='#738445';g.fillRect(i,j,3,1);g.fillRect(i+1,j-2,1,2)
    g.fillStyle='#ced06a';g.fillRect(i+2,j-1,1,1)
   }
  }
  cache.set(kind,patch)
 }
 const patch=cache.get(kind)
 c.drawImage(patch,s.x-patch.width,s.y-patch.height,patch.width*2,patch.height*2)
}
