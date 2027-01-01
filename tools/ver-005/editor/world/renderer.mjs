import {interiorSprite,interiorTile,interiorFloor} from './interior-art.mjs'
import {interiorDepth,interiorLights} from './interior-models.mjs'
import {homesteadSprite,homesteadTile} from './homestead-art.mjs'
import {riverSprite} from './river-art.mjs'
import {streetSprite} from './estate-street.mjs'
import {art} from './estate-art.mjs'
import {drawEstate} from './estate-frame.mjs'
import {estateSprite} from './estate-sprites.mjs'
import {estateNature} from './estate-nature.mjs'
import {drawTracks} from './genesis-motion.mjs'
import {estateGround,lawn} from './estate-ground.mjs'
import {items,terrain,rand,size,R,idx,grid,estate} from './world.mjs'
const cache=new Map()
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const color=s=>parseInt(s.slice(1),16)
const pixel=(col,k=1)=>0xff000000|Math.min(255,(col>>16)*k)|Math.min(255,((col>>8)&255)*k)<<8|Math.min(255,(col&255)*k)<<16
// Rasterise the three camera-facing faces of each cuboid into a local
// orthographic depth buffer. Rotations change geometry before projection.
export function model(o,angle=0,frame=0){
 const mesh=riverSprite(o,angle,frame)
 if(mesh)return mesh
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
// The street shares a pixel pitch and a subdued palette. Leave the farm's
// source pixels intact and use the original silhouette for picking.
const villageArt=new WeakMap(),shadows=new WeakMap()
function streetPalette(s){
 if(villageArt.has(s))return villageArt.get(s)
 const dest=canvas(s.width,s.height),g=dest.getContext('2d')
 g.imageSmoothingEnabled=false
 g.drawImage(s.dest,0,0,s.width,s.height)
 const im=g.getImageData(0,0,s.width,s.height),p=im.data
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue
  const l=p[i]*.25+p[i+1]*.55+p[i+2]*.2
  const shade=(c,base)=>Math.min(255,Math.round((c*.79+l*.11+base)/7)*7)
  p[i]=shade(p[i],11);p[i+1]=shade(p[i+1],7);p[i+2]=shade(p[i+2],15)
 }
 g.putImageData(im,0,0)
 const result={...s,dest}
 villageArt.set(s,result)
 return result
}
function castShadow(g,s,x,y,px,py,z,light){
 if(!shadows.has(s)){
  const mask=canvas(s.width,s.height),p=mask.getContext('2d')
  p.drawImage(s.dest,0,0,s.width,s.height)
  p.globalCompositeOperation='source-in'
  p.fillStyle='#281e39';p.fillRect(0,0,s.width,s.height)
  shadows.set(s,mask)
 }
 g.save()
 g.globalAlpha=light==='night'?.14:light==='dusk'?.27:.2
 g.translate(x,y)
 g.transform(z,0,(light==='dawn'?.73:light==='dusk'?-.63:-.36)*z,-.24*z,0,0)
 g.drawImage(shadows.get(s),(px-x)/z,(py-y)/z)
 g.restore()
}
const windows={
 cottage:[[-55,-24],[3,-4],[65,-19]],inn:[[-69,-42],[30,-54],[63,-9]],
 shop:[[-46,-12],[-15,-61],[15,-49],[42,-13]],forge:[[38,-26]],
 lamp:[[9,-30]],tower:[[0,-111],[0,-36]]
}
Object.assign(windows,{cabana:windows.cottage,lodge:windows.cottage,villa:windows.inn,treehouse:windows.shop})
let pendingActor
function missingActor(){
 if(pendingActor)return pendingActor
 const dest=canvas(16,18),g=dest.getContext('2d')
 g.fillStyle='#271d30';g.fillRect(1,1,14,15)
 g.fillStyle='#ffe9b6';g.fillRect(7,4,2,6);g.fillRect(7,12,2,2)
 return pendingActor={dest,width:16,height:18,ax:8,ay:9,buf:new Uint8Array(288).fill(1),top:17,sprite:true}
}
function visual(o,r,time,outdoor,town=false){
 if(o.kind==='hero'||o.kind==='villager'){
  // Never pass a character through a building cutaway, street recolour
  // or substitute humanoid mesh. Keep existing drafts unmodified.
  return estateNature(o,r,time,art)||missingActor()
 }
 if(!o.slice){
  const custom=interiorSprite(o,r,0)||homesteadSprite(o,r,0)
  if(custom)return custom
 }
 if(outdoor&&art.plains&&!o.slice){
  const s=estateSprite(o,r,art)||estateNature(o,r,0,art)||streetSprite(o,r,art)
  if(s)return town?streetPalette(s):s
 }
 return model(o,r)
}
export function thumb(c,o,angle=0,outdoor=false,town=false,time=0){
 const s=visual(o,angle,time,outdoor,town),g=c.getContext('2d')
 g.clearRect(0,0,c.width,c.height)
 g.imageSmoothingEnabled=false
 if(o.kind==='hero'||o.kind==='villager'){
  const f=Math.max(1,Math.min(4,Math.floor(c.width/40),Math.floor(c.height/60)))
  g.drawImage(s.dest,Math.round(c.width/2-s.ax*f),c.height-(s.ay+11)*f,s.width*f,s.height*f)
  return s
 }
 const pad=s.dest.width===s.width&&!s.sprite?10:0,w=s.width-2*pad,h=s.height-2*pad,f=Math.min((c.width-4)/w,(c.height-5)/h,4)
 g.drawImage(s.dest,pad,pad,s.dest.width-pad*2,s.dest.height-pad*2,Math.round((c.width-w*f)/2),Math.round((c.height-h*f)/2),Math.round(w*f),Math.round(h*f))
 return s
}
export function rotate(x,y,r){
 return [[x,y],[-y,x],[-x,-y],[y,-x]][R(r)]
}
export function project(x,y,r){const [u,v]=rotate(x,y,r);return [(u-v)*16,(u+v)*8]}
export function unproject(x,y,r){return rotate(x/32+y/16,y/16-x/32,-r)}
// Use actual displacement after collision resolution, on the camera's screen
// axes. Store the facing in map space so rotating the camera also turns it.
export function advancePose(player,dx,dy,r=0){
 const [x,y]=project(dx,dy,r),distance=Math.hypot(x,y)
 if(!distance)return
 const face=Math.abs(x)>Math.abs(y)?(x<0?1:3):(y<0?2:0)
 player.r=R(face-r)
 player.stride=(player.stride||0)+distance
}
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
 if(interiorTile(g,type,n)||homesteadTile(g,type,rng)){/* collection tile */}
 else if(type==='s'||type==='f'){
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
 const base=estate(map)&&art.plains?estateGround(map,r,art.plains,tile):interiorFloor(map,r,tile,project)
 if(base&&!lines&&!collision)return base
 const scale=base?.resolution||1,n=map.n,raw=canvas((n*32+40)*scale,(n*16+40)*scale)
 const g=raw.getContext('2d'),cx=n*16+20,cy=n*8+20
 if(base){raw.resolution=scale;g.drawImage(base,0,0);g.scale(scale,scale)}
 const pass=collision&&grid(map)
 for(let x=0;x<n;x++)for(let y=0;y<n;y++){
  const t=map.tiles[idx(map,x,y)], [u,v]=project(x+.5-n/2,y+.5-n/2,r),i=cx+u,j=cy+v
  if(!base&&t==='v'&&!lines)continue
  if(!base)g.drawImage(tile(t,Math.floor(rand(x,y,19)*16)),i-16,j-8)
  if(pass&&!pass[idx(map,x,y)]){diamond(g,i,j-8);g.fillStyle='#ff506163';g.fill()}
  if(lines){diamond(g,i,j-8);g.strokeStyle='#efffff35';g.lineWidth=.65;g.stroke()}
 }
 return raw
}
export function compose(g,m,cam,list,player,selected,hover,time,playing){
 const {r,cx,cy,zoom:z}=cam,n=m.n,ww=g.canvas.width,hh=g.canvas.height
 const pos=(x,y)=>{const [u,v]=project(x-cx,y-cy,r);return [Math.round(ww/2+u*z),Math.round(hh/2+v*z)]}
 const entries=[],lights=[]
 const pad=310*z
 const loc=(o)=>{
   const [w,d]=size(o),[X,Y]=pos(o.x+w/2,o.y+d/2),a=r%2?d:w,b=r%2?w:d
   return {X,Y,a,b,tx:X-(a-b)*8*z,ty:Y-(a+b)*4*z}
 }
 g.imageSmoothingEnabled=false
 const [x,y]=pos(n/2,n/2),bg=cam.bg,scale=z/(bg.resolution||1)
 const outdoor=estate(m)&&art.plains,town=m.style==='town'
 if(outdoor&&['meadow','town'].includes(m.style))lawn(g,m,x,y,z)
 else if(outdoor){
  const exit=[n*n-1,n*(n-1),0,n-1][R(r)]
  drawEstate(g,art.plains,n,x,y,z,m.tiles[exit]==='p')
 }
 else{g.fillStyle='#191924';g.fillRect(0,0,ww,hh)}
 g.drawImage(bg,x-bg.width*scale/2,y-bg.height*scale/2,bg.width*scale,bg.height*scale)
 if(playing&&player?.tracks?.length)drawTracks(g,m,player.tracks,pos,z,time)
 for(let o of list){
  if(o.kind==='hero'&&player)o=player
  const l=loc(o),{X,Y,a,b}=l
  if(X < -pad||X>ww+pad||Y< -pad||Y>hh+pad)continue
  const s=visual(o,r,playing?time:0,outdoor,town)
  const px=Math.round(l.tx-s.ax*z),py=Math.round(l.ty-(s.ay+o.h)*z)
  entries.push({o,...l,s,px,py,depth:Y+((a+b-2)*2+interiorDepth(o))*z})
  const glow=o.glow??1
  if(s.lights){
   for(const [dx,dy,type] of s.lights)lights.push([X+dx*z,Y+(dy-o.h)*z,type,glow,o.v])
  }else if(outdoor&&s.sprite&&windows[o.kind]){
   const mirror=(r+o.r)%2?-1:1
   for(const [dx,dy] of windows[o.kind])lights.push([X+dx*z*mirror,Y-(o.h-dy)*z,'lamp',glow])
   if(m.light!=='day')lights.push([X,Y+(8-o.h)*z,'pool',glow])
  }else if(['lamp','campfire','inn','forge','fountain','cottage','tower','shop','waystone',...interiorLights].includes(o.kind))lights.push([X,Y-(o.h+s.top*.45)*z,o.kind,glow,o.v])
  if(o.h>0&&o.kind.startsWith('ft'))continue
  if(outdoor&&s.sprite&&s.top>36&&o.kind!=='field'&&(town||m.style==='meadow'))castShadow(g,s,X,Y,px,py,z,m.light)
  if(outdoor&&s.sprite&&o.h===0&&!['hero','villager'].includes(o.kind))continue
  if(o.kind==='hero'||o.kind==='villager'){
   g.fillStyle='#22172d4d';g.beginPath();g.ellipse(X,Y,11*z,3.3*z,0,0,Math.PI*2);g.fill()
  }else{
   g.fillStyle=outdoor?'#28332959':'#23183648';g.beginPath();g.ellipse(X+z,Y+z,Math.max(5,(a+b)*5)*z,Math.max(2,(a+b)*2)*z,0,0,Math.PI*2);g.fill()
  }
 }
 entries.sort((a,b)=>a.depth-b.depth||a.o.h-b.o.h)
 function mark(o,stroke,fill){
   const {tx,ty,a,b}=loc(o);g.save();g.translate(tx,ty);g.scale(z,z);diamond(g,0,0,a,b);g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.8/z;g.stroke();g.restore()
 }
 const focus=entries.find(e=>e.o.id===selected)
 if(focus&&!playing)mark(focus.o,'#67ffd3','#56f3c03b')
 const hp=player?loc(player):null
 for(const {o,s,px,py,X,Y} of entries){
  if(playing&&player!==o&&Y>hp.Y&&s.top>28){
   const u=Math.floor((hp.X-px)/z),v=Math.floor((hp.Y-py)/z)-15
   if(u>=0&&v>=0&&u<s.width&&v<s.height&&s.buf[u+s.width*v])g.globalAlpha=.43
  }
  if(selected===o.id&&!playing){
   g.shadowColor='#82ffda';g.shadowBlur=5
  }
  g.drawImage(s.dest,px,py,s.width*z,s.height*z)
  if(playing&&s.animate)s.animate(g,px,py,z,time)
  if(playing&&o.kind==='cottage'&&s.sprite){
   // Wisps drift away from the chimney. Use small discrete pixel clusters.
   const side=(o.r+r)%2?-1:1,opacity=g.globalAlpha
   g.fillStyle='#fcf4e1'
   for(let i=0;i<5;i++){
    const t=(time/2950+i/5)%1,sz=z*(3+Math.floor(t*3))
    const dx=X+(-3*side+Math.sin(t*8)*3+t*11)*z,dy=Y-(o.h+149+t*33)*z
    g.globalAlpha=opacity*(1-t)*.48
    g.fillRect(Math.round(dx),Math.round(dy),sz,sz)
    g.fillRect(Math.round(dx-2*z),Math.round(dy+z),2*z,sz-2*z)
   }
  }
  g.shadowBlur=0;g.globalAlpha=1
 }
 if(m.light!=='day'){
  g.fillStyle=m.light==='dawn'?'#f4bb922e':m.light==='dusk'?'#8c35474b':'#11114789';g.fillRect(0,0,ww,hh)
 }
 g.globalCompositeOperation='screen'
 for(const [X,Y,kind,glow,variant] of lights){
   if(!glow)continue
   const warm=kind!=='fountain',b=kind==='waystone'?['204,247,86','193,107,255','66,225,255'][variant]:warm?'255,134,41':'49,190,255'
   const pool=kind==='pool',rad=z*(pool?58:kind==='lamp'?24:37)*(.65+.35*glow)*(1+Math.sin(time*.004+X)*.04)
   const f=g.createRadialGradient(X,Y,0,X,Y,rad)
   f.addColorStop(0,'rgba('+b+','+(pool?.21:m.light==='day'?.16:.77)+')');f.addColorStop(.53,'rgba('+b+','+(pool?.09:m.light==='day'?.04:.2)+')');f.addColorStop(1,'rgba('+b+',0)')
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
  if(draw){const {tx,ty}=loc(o),s=visual(o,r,0,outdoor,town);g.globalAlpha=.72;g.drawImage(s.dest,tx-s.ax*z,ty-(s.ay+o.h)*z,s.width*z,s.height*z);g.globalAlpha=1}
 }
 if(playing&&player.goal){const p=player.goal;mark({...p,kind:'hero',r:0},'#fbce6c','#ffbd5c46')}
 return (x,y)=>{
   for(let i=entries.length-1;i>=0;i--){
    const {o,s,px,py}=entries[i],u=Math.floor((x-px)/z),v=Math.floor((y-py)/z)
    if(!(playing&&o.kind==='hero')&&u>=0&&u<s.width&&v>=0&&v<s.height&&s.buf[u+v*s.width])return o
   }
 }
}
