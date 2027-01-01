import {foliage} from './estate-sprites.mjs'
import {rand} from './world.mjs'
// Keep the original forest, stream and dock outside the buildable clearing.
// Remove the fixed steps and trail from the shared underpainting once, so
// moving a cottage or erasing a path never exposes a second copy.
let clearing,fringe
function meadow(source){
 const c=document.createElement('canvas')
 c.width=1536;c.height=1024
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(source,0,0)
 const pixels=ctx.getImageData(0,0,c.width,c.height),data=pixels.data
 const mirror=(i,n)=>Math.abs(i%(2*n)-n)
 function turf(x,y,a){
  if(a<=0)return
  const i=(x+1536*y)*4
  const j=(680+mirror(x+142,355)+1536*(233+mirror(y,350)))*4
  a=Math.min(1,a)
  for(let k=0;k<3;k++)data[i+k]+=a*(data[j+k]-data[i+k])
 }
 // Rows give the extent of the baked path, with a feathered grass margin.
 const trail=[[398,474,547],[449,408,610],[500,422,625],[547,450,605],
   [587,396,576],[630,389,606],[669,486,755],[714,577,790],
   [763,554,784],[810,540,702],[842,553,752],[879,591,767],[903,696,750]]
 for(let n=1;n<trail.length;n++){
  const [y0,l0,r0]=trail[n-1],[y1,l1,r1]=trail[n]
  for(let y=y0;y<y1;y++){
   const f=(y-y0)/(y1-y0),l=l0+f*(l1-l0),r=r0+f*(r1-r0)
   for(let x=Math.ceil(l);x<r;x++)turf(x,y,Math.min(x-l,r-x,y-398,903-y)/22)
  }
 }
 // Ease the meadow into the tips of the grid, keeping the bank and forest
 // away from walkable cells even when the camera turns.
 for(let y=350;y<674;y++){
  const d=660-1.77*Math.abs(y-512)+10*Math.sin(y*.09)+8*Math.sin(y*.2)
  for(let x=Math.ceil(748-d);x<748+d;x++){
   const edge=Math.abs(x-748)
   if(edge>522)turf(x,y,Math.min(d-edge,edge-522)/28)
  }
 }
 ctx.putImageData(pixels,0,0)
 return c
}

// At a trail exit, connect the final editable cell to the painted trail
// beyond the boundary. Erasing that cell removes the extension as well.
function trailEnd(g,source,left,top,w,h){
 g.save()
 g.translate(left,top);g.scale(w/1536,h/1024)
 g.beginPath()
 g.moveTo(748,811)
 for(const [u,v] of [[735,814],[726,829],[693,847],[677,849],[665,866],[647,875],[656,892],[674,907],[798,922],[791,893],[766,873],[751,863],[765,837],[760,824]])g.lineTo(u,v)
 g.closePath();g.clip()
 g.drawImage(source,0,0)
 g.fillStyle='#dd985f';g.fillRect(635,805,175,68)
 g.translate(689,0);g.scale(-1,1);g.drawImage(source,671,880,87,61,-83,813,111,70)
 g.restore()
}
// Extend the woods on tall displays with overlapping oak crowns. Reserve a
// gap at the south trail. No inverted trees, fences or reflected characters.
function canopy(source){
 const c=document.createElement('canvas')
 c.width=2048;c.height=1864
 const ctx=c.getContext('2d')
 ctx.translate(256,420)
 ctx.fillStyle='#0b292a'
 ctx.fillRect(-256,-420,c.width,c.height)
 for(let y=-475;y<1400;y+=93){
  for(let x=-250;x<1950;x+=195){
   if(y>0&&y<930&&x>0&&x<1490)continue
   foliage(ctx,source,x+rand(x,y,1)*92,y+rand(x,y,2)*25,
    (.94+rand(x,y,3)*.4)*(rand(x,y,4)<.5?1:-1))
  }
 }
 const shade=ctx.createLinearGradient(0,-420,0,1444)
 for(const [f,a] of [[0,1],[.1,.89],[.23,.2],[.77,.2],[.9,.86],[1,1]])
  shade.addColorStop(f,'rgba(11,41,42,'+a+')')
 ctx.fillStyle=shade;ctx.fillRect(-256,-420,c.width,c.height)
 ctx.drawImage(clearing,0,0)
 foliage(ctx,source,710,1003,-1.14)
 for(let i=0;i<10;i++){
   const x=i*170+rand(i,1)*60
   foliage(ctx,source,x,-165+rand(i,2)*32,i%2?.87:-.93)
   if(Math.abs(x-718)>138)foliage(ctx,source,x+12,966+rand(i,3)*40,i%2?1:-1)
 }
 return c
}
export function drawEstate(g,source,n,x,y,z,exit){
 clearing??=meadow(source)
 const w=n*39*z,h=w*2/3,left=x-w*748/1536,top=y-h/2
 const {width,height}=g.canvas
 if(left>0||top>0||left+w<width||top+h<height){
  fringe??=canopy(source)
  g.fillStyle='#0b292a';g.fillRect(0,0,width,height)
  g.drawImage(fringe,left-256*w/1536,top-420*h/1024,fringe.width*w/1536,fringe.height*h/1024)
 }else g.drawImage(clearing,left,top,w,h)
 if(exit)trailEnd(g,source,left,top,w,h)
}
