// Match the released camera and movement in native Genesis pixels. A board
// can be extended by its author without shrinking the traveller on screen.
import {advancePose,project,unproject} from './renderer.mjs'
import {inside,idx} from './world.mjs'

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function framing(m,w,h){
 const aspect=w/h
 if(m.style==='town'){
  // The published street draws its cast at double pitch.
  const zoom=2*Math.max(w/1672,Math.min(h/941,Math.max(w/564,h/1190)))
  return {zoom:clamp(zoom,1.3,5),x:0,y:18,rate:28}
 }
 if(m.style==='model'){
  if(m.id.startsWith('room-')){
   const pitch=Math.max(2.045*clamp(Math.min(h/720,w/660),.54,2),w/767,h/511)
   const zoom=Math.min(5,3*pitch/2.045)
   return {zoom,x:-.035*w/zoom,y:-.03*h/zoom,rate:9}
  }
  return {zoom:clamp(.77*Math.min(h/178,Math.max(3,w/192)),2.31,5),x:0,y:17,rate:14}
 }
 const width=Math.round(Math.min(710,clamp(515-110*aspect,363,454)*aspect,512*aspect,Math.max(530,333*aspect)))
 const zoom=clamp(w/Math.max(1,width),1.5,5)
 const offset=m.id.endsWith('-2')&&m.id.startsWith('farm-')?.687:
              m.id.endsWith('-1')&&m.id.startsWith('farm-')?.68:aspect<.91?.525:.587
 return {zoom,x:.012*w/zoom,y:(offset-.5)*h/zoom,rate:9.5}
}

// Traverse boundaries between cell centres. If a segment passes exactly
// through a corner, both neighbours must be clear, just as for manual steps.
export function clearLine(a,b,m,pass){
 let x=Math.round(a.x),y=Math.round(a.y)
 const X=Math.round(b.x),Y=Math.round(b.y)
 const free=(i,j)=>inside(m,i,j)&&pass[idx(m,i,j)]
 if(!free(x,y)||!free(X,Y))return false
 const dx=b.x-a.x,dy=b.y-a.y,sx=Math.sign(dx),sy=Math.sign(dy)
 while(x!==X||y!==Y){
  const tx=x===X?Infinity:(x+sx*.5-a.x)/dx
  const ty=y===Y?Infinity:(y+sy*.5-a.y)/dy
  if(Math.abs(tx-ty)<1e-9){
   if(!free(x+sx,y)||!free(x,y+sy))return false
   x+=sx;y+=sy
  }else if(tx<ty)x+=sx
  else y+=sy
  if(!free(x,y))return false
 }
 return true
}
export function shorten(a,path,m,pass){
 const result=[]
 for(let i=0;i<path.length;){
  let j=path.length-1
  while(j>i&&!clearLine(a,path[j],m,pass))j--
  a=path[j];result.push(a);i=j+1
 }
 return result
}
function pace(m,run,interact){
 if(m.style==='town')return (run?232.5:139)*(interact?1.17:1)
 if(m.style==='model')return m.id.startsWith('room-')?(run?134:78):(run?133:86)/.77
 return run?136.4:88
}
// Movement is integrated on the projected ground, before camera zoom.
// Spend unused time on the next leg to avoid a hesitation at every tile.
export function walkFrame(a,m,pass,path,r,input,dt,time){
 const {dx=0,dy=0,run,interact,reduced}=input
 const length=Math.hypot(dx,dy),start=a.stride,street=m.style==='town'
 const pitch=street?11.5:9
 let left=pace(m,run,interact)*dt
 const move=(x,y)=>{
  const prev=a.stride
  advancePose(a,x-a.x,y-a.y,r)
  if(!reduced&&(street||/^(farm|ranch|wild)-/.test(m.id))){
   for(let i=Math.floor(prev/pitch)+1;i*pitch<=a.stride;i++){
    const f=(i*pitch-prev)/(a.stride-prev)
    a.tracks.push({x:a.x+(x-a.x)*f,y:a.y+(y-a.y)*f,time,side:i%2?1:-1})
   }
  }
  a.x=x;a.y=y
 }
 if(length){
  const [u,v]=unproject(dx/length,dy/length,r)
  while(left>1e-6){
   const step=Math.min(1.2,left),x=a.x+step*u,y=a.y+step*v
   if(clearLine(a,{x,y},m,pass))move(x,y)
   else if(u&&clearLine(a,{x,y:a.y},m,pass))move(x,a.y)
   else if(v&&clearLine(a,{x:a.x,y},m,pass))move(a.x,y)
   else break
   left-=step
  }
 }else while(path.length&&left>1e-6){
  const {x,y}=path[0],u=x-a.x,v=y-a.y
  const d=Math.hypot(...project(u,v,r))
  if(d<=left){move(x,y);path.shift();left-=d}
  else{move(a.x+u*left/d,a.y+v*left/d);left=0}
 }
 while(a.tracks.length&&(reduced||time-a.tracks[0].time>(street?400:4000)))a.tracks.shift()
 a.moving=a.stride>start&&!!(length||path.length)
 return a.stride>start
}
