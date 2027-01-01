import {items,terrain,rand,size,R,idx,grid} from './world.mjs'
const cache=new Map()
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const color=s=>parseInt(s.slice(1),16)
const pixel=(col,k=1)=>0xff000000|Math.min(255,(col>>16)*k)|Math.min(255,((col>>8)&255)*k)<<8|Math.min(255,(col&255)*k)<<16
// Rasterise the three camera-facing faces of each cuboid into a local
// orthographic depth buffer. Rotations change geometry before projection.
export function model(o,angle=0,frame=0){
 const k=o.kind,t=items[k],r=R(o.r+angle),seed=(o.id||0)%4+18,key=[k,r,seed,o.v,o.slice,o.tint,frame].join('/')
 if(cache.has(key))return cache.get(key)
 const boxes=[]
 let top=0
 const W=t.w*16,D=t.d*16
 t.make((x,y,z,w,d,h,c)=>{
  if(o.slice)h=Math.min(h,o.slice-z)
  if(h<=0||d<=0||w<=0)return
  if(r===1)[x,y,w,d]=[D-y-d,x,d,w]
  if(r===2)[x,y]=[W-x-w,D-y-d]
  if(r===3)[x,y,w,d]=[y,W-x-w,d,w]
  top=Math.max(top,z+h)
  boxes.push([x,y,z,w,d,h,color(c)])
 },o.v,seed,frame)
 const width=W+D+34,height=Math.max(1,top+(W+D)/2+32),ax=(r%2?W:D)+17,ay=top+16
 const dest=canvas(width,height),ctx=dest.getContext('2d'),im=ctx.createImageData(width,height)
 const buf=new Uint32Array(im.data.buffer),depth=new Int16Array(buf.length).fill(-32768)
 const tint=o.tint?color(o.tint):0
 function put(x,y,z,c){
  const i=(ay+((x+y)>>1)-z)*width+ax+x-y,dep=x+y+z
  if(dep>=depth[i]){depth[i]=dep;buf[i]=c}
 }
 for(let [x,y,z,w,d,h,c] of boxes){
  if(o.tint){
   const lum=((c>>16)*.3+((c>>8)&255)*.5+(c&255)*.2)/150
   const ch=n=>Math.min(255,(((c>>n)&255)*.36+((tint>>n)&255)*lum*.64))|0
   c=ch(16)<<16|ch(8)<<8|ch(0)
  }
  const light=pixel(c,1.06),left=pixel(c,.91),right=pixel(c,.73)
  for(let u=x;u<x+w;u++)for(let v=y;v<y+d;v++)put(u,v,z+h,light)
  for(let a=z;a<z+h;a++){
   for(let u=x;u<x+w;u++)put(u,y+d,a+1,left)
   for(let v=y;v<y+d;v++)put(x+w,v,a+1,right)
  }
 }
 const ink=pixel(0x31283b)
 for(let i=width;i<buf.length-width;i++){
  const d=depth[i],b=depth[i-width],a=depth[i-1],c=depth[i+1],e=depth[i+width]
  if(d===-32768){if(Math.max(a,b,c,e)>d)buf[i]=ink}
  else if(Math.max(a,b,c,e)>d+13){const p=buf[i];buf[i]=0xff000000|((p&0xfefefe)>>>1)+((p&0xfcfcfc)>>>2)+0x060409}
 }
 ctx.putImageData(im,0,0)
 const res={dest,ax,ay,buf,top,boxes:boxes.length,width,height}
 if(cache.size>480)cache.clear()
 cache.set(key,res);return res
}
export function thumb(c,o,angle=0){
 const s=model(o,angle),g=c.getContext('2d')
 g.clearRect(0,0,c.width,c.height)
 g.imageSmoothingEnabled=false
 const w=s.width-20,h=s.height-20,f=Math.min((c.width-4)/w,(c.height-5)/h,4)
 g.drawImage(s.dest,10,10,w,h,Math.round((c.width-w*f)/2),Math.round((c.height-h*f)/2),Math.round(w*f),Math.round(h*f))
 return s
}
export function rotate(x,y,r){
 return [[x,y],[-y,x],[-x,-y],[y,-x]][R(r)]
}
export function project(x,y,r){const [u,v]=rotate(x,y,r);return [(u-v)*16,(u+v)*8]}
export function unproject(x,y,r){return rotate(x/32+y/16,y/16-x/32,-r)}
export function diamond(g,x,y,w=1,d=1){
 g.beginPath();g.moveTo(x,y);g.lineTo(x+16*w,y+8*w);g.lineTo(x+16*(w-d),y+8*(w+d));g.lineTo(x-16*d,y+8*d);g.closePath()
}
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h)}
const tileCache=new Map()
export function tile(type,n){
 const key=type+n;if(tileCache.has(key))return tileCache.get(key)
 const c=canvas(32,16),g=c.getContext('2d')
 const [_,base]=terrain[type]
 const rng=i=>rand(i,n,12)
 const dot=(x,y,w,h,c)=>rect(g,x,y,w,h,c)
 g.fillStyle=base;g.fillRect(0,0,32,16)
 if(type==='s'||type==='f'){
  for(let a=-16;a<32;a+=8)for(let b=-16;b<32;b+=8){
   const r=rng(a+b*31),s=type==='s'
   const x=16+a-b,y=(a+b)/2
   for(let j=0;j<8;j++){
    const len=j<4?2+j*4:14-(j-4)*4
    dot(x-len/2,y+j,len,1,s?'#877770':'#3e3447')
    if(j<7)dot(x-len/2+1,y+j,len-1,1,s?(r>.68?'#ae9e86':r>.35?'#b5a38c':'#bcac90'):(r>.55?'#594c60':'#53475a'))
   }
   dot(x-3,y+1,5,1,s?'#c9b999':'#67566d')
  }
 }else if(type==='b'||type==='r'){
  for(let i=-32;i<32;i+=4)for(let j=0;j<16;j++){
    if(type==='b'){dot(2*j+i*2,j,2,1,'#68414a');dot(2*j+i*2+2,j,2,1,'#b57b4e')}
    else if(i%8===0)dot(2*j+i*2,j,2,1,'#ac5451')
  }
 }else if(type!=='v'){
  const pal={g:['#8da35b','#748c4c','#a4aa58','#899e4f'],m:['#658349','#668249','#4e7047','#728849'],p:['#c19b70','#aa805e','#c5a073','#b78e62'],a:['#e6c988','#c79f69'],w:['#346886','#39849a','#56a7ad','#427f97']}[type]
  for(let i=0;i<29;i++)dot(rng(i*4)*33-2,rng(i*4+1)*16,2+Math.floor(rng(i*4+2)*5),type==='w'?1:i<18?2:1,pal[Math.floor(rng(i*4+3)*pal.length)])
  if(type==='w'&&rng(900)>.57)dot(8,8,7,1,'#98dee0')
  if('mg'.includes(type)&&rng(88)>.4){
   const x=8+Math.floor(rng(89)*15),y=4+Math.floor(rng(90)*8)
   dot(x,y,4,1,'#436843');dot(x+2,y-2,1,2,'#aec764');dot(x,y-1,1,1,'#b4be66')
  }
 }
 for(let y=0;y<16;y++){const a=Math.abs(15-2*y)-1;g.clearRect(0,y,a,1);g.clearRect(32-a,y,a,1)}
 tileCache.set(key,c);return c
}
export function ground(map,r,lines,collision){
 const n=map.n,raw=canvas(n*32+40,n*16+40),g=raw.getContext('2d'),cx=raw.width/2,cy=raw.height/2
 const pass=collision&&grid(map)
 for(let x=0;x<n;x++)for(let y=0;y<n;y++){
  const t=map.tiles[idx(map,x,y)], [u,v]=project(x+.5-n/2,y+.5-n/2,r),i=cx+u,j=cy+v
  if(t==='v'&&!lines)continue
  g.drawImage(tile(t,Math.floor(rand(x,y,19)*16)),i-16,j-8)
  if(pass&&!pass[idx(map,x,y)]){diamond(g,i,j-8);g.fillStyle='#ff506163';g.fill()}
  if(lines){diamond(g,i,j-8);g.strokeStyle='#efffff35';g.lineWidth=.65;g.stroke()}
 }
 return raw
}
export function compose(g,m,cam,list,player,selected,hover,time,playing){
 const {r,cx,cy,zoom:z}=cam,n=m.n,ww=g.canvas.width,hh=g.canvas.height
 const pos=(x,y)=>{const [u,v]=project(x-cx,y-cy,r);return [Math.round(ww/2+u*z),Math.round(hh/2+v*z)]}
 const entries=[],lights=[]
 const pad=175*z
 const loc=(o)=>{
   const [w,d]=size(o),[X,Y]=pos(o.x+w/2,o.y+d/2),a=r%2?d:w,b=r%2?w:d
   return {X,Y,a,b,tx:X-(a-b)*16*z,ty:Y-(a+b)*8*z}
 }
 g.imageSmoothingEnabled=false
 g.fillStyle='#191924';g.fillRect(0,0,ww,hh)
 const [x,y]=pos(n/2,n/2),bg=cam.bg
 g.drawImage(bg,x-bg.width*z/2,y-bg.height*z/2,bg.width*z,bg.height*z)
 for(let o of list){
  if(o.kind==='hero'&&player)o=player
  const l=loc(o),{X,Y,a,b}=l
  if(X < -pad||X>ww+pad||Y< -pad||Y>hh+pad)continue
  const walk=player===o&&o.moving
  const s=model(o,r,walk?1+Math.floor(time/140)%2:0)
  const px=Math.round(l.tx-s.ax*z),py=Math.round(l.ty-(s.ay+o.h)*z)
  entries.push({o,...l,s,px,py,depth:Y+(a+b-2)*2*z})
  if(['lamp','campfire','inn','forge','fountain','cottage','tower'].includes(o.kind))lights.push([X,Y-(o.h+s.top*.45)*z,o.kind])
  g.fillStyle='#23183648';g.beginPath();g.ellipse(X+z*3,Y+z*2,Math.max(5,(a+b)*6)*z,Math.max(2,(a+b)*2.7)*z,0,0,Math.PI*2);g.fill()
 }
 entries.sort((a,b)=>a.depth-b.depth||a.o.h-b.o.h)
 function mark(o,stroke,fill){
   const {tx,ty,a,b}=loc(o);g.save();g.translate(tx,ty);g.scale(z,z);diamond(g,0,0,a,b);g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.8/z;g.stroke();g.restore()
 }
 const focus=entries.find(e=>e.o.id===selected)
 if(focus&&!playing)mark(focus.o,'#67ffd3','#56f3c03b')
 const hp=player?loc(player):null
 for(const {o,s,px,py,X,Y} of entries){
  if(playing&&player!==o&&Y>hp.Y&&Math.abs(X-hp.X)<s.width*z*.4&&py<hp.Y&&s.top>28)g.globalAlpha=.43
  if(selected===o.id&&!playing){
   g.shadowColor='#82ffda';g.shadowBlur=5
  }
  g.drawImage(s.dest,px,py,s.width*z,s.height*z)
  g.shadowBlur=0;g.globalAlpha=1
 }
 if(m.light!=='day'){
  g.fillStyle=m.light==='dusk'?'#63354f52':'#1514418a';g.fillRect(0,0,ww,hh)
 }
 g.globalCompositeOperation='screen'
 for(const [X,Y,kind] of lights){
   const warm=kind!=='fountain',b=warm?'255,134,41':'49,190,255'
   const rad=z*(kind==='lamp'?27:37)*(1+Math.sin(time*.004+X)*.04)
   const f=g.createRadialGradient(X,Y,0,X,Y,rad)
   f.addColorStop(0,'rgba('+b+','+(m.light==='day'?.21:.65)+')');f.addColorStop(.53,'rgba('+b+','+(m.light==='day'?.06:.24)+')');f.addColorStop(1,'rgba('+b+',0)')
   g.fillStyle=f;g.fillRect(X-rad,Y-rad,rad*2,rad*2)
 }
 g.globalCompositeOperation='source-over'
 if(focus&&!playing){
   const {X,Y,a,b}=focus
   g.fillStyle='#73ffd4'
   for(const [u,v] of [[0,0],[a*16,a*8],[-b*16,b*8],[(a-b)*16,(a+b)*8]])g.fillRect(focus.tx+u*z-3,focus.ty+v*z-3,6,6)
 }
 if(hover&&!playing){
  const {o,ok,draw}=hover;mark(o,ok?'#a5ffdf':'#ff647f',ok?'#5af5c64d':'#ed395968')
  if(draw){const {tx,ty}=loc(o),s=model(o,r);g.globalAlpha=.72;g.drawImage(s.dest,tx-s.ax*z,ty-(s.ay+o.h)*z,s.width*z,s.height*z);g.globalAlpha=1}
 }
 if(playing&&player.goal){const p=player.goal;mark({...p,kind:'hero',r:0},'#fbce6c','#ffbd5c46')}
 return (x,y)=>{
   for(let i=entries.length-1;i>=0;i--){
    const {o,s,px,py}=entries[i],u=Math.floor((x-px)/z),v=Math.floor((y-py)/z)
    if(u>=0&&u<s.width&&v>=0&&v<s.height&&s.buf[u+v*s.width])return o
   }
 }
}
