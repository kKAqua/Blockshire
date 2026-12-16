// Fixed room layout in world units. Keep the walls and furniture at the
// perimeter, reserving more width and depth for the walkable centre.
// The same coordinates drive the floor texture, collision mesh and lights.
const rows=[[0,0],[186,155],[397,397],[470,470]]
const cols=[[0,0],[231,194],[435,435],[610,645],[836,836]]
function map(stops,q,back=false){
  const a=back?1:0,b=1-a
  for(let i=1;i<stops.length;i++){
    const l=stops[i-1],r=stops[i]
    if(q<=r[a])return l[b]+(q-l[a])*(r[b]-l[b])/(r[a]-l[a])
  }
  return q
}
const X=x=>Math.round(map(cols,x))
const Y=y=>Math.round(map(rows,y))
const coords=({x,y,...rest})=>({x:X(x),y:Y(y),...rest})
const rect=([x,y,u,v])=>[X(x),Y(y),X(u),Y(v)]

export function arrange(r){
  r.spawn=coords(r.spawn)
  r.lights=r.lights.map(([x,y,r,...args])=>[X(x),Y(y),r,...args])
  // Split edges at layout boundaries to retain clearance around obstacles.
  const poly=[]
  for(let i=0;i<r.walk.length;i++){
    const [x,y]=r.walk[i],[a,b]=r.walk[(i+1)%r.walk.length]
    const stops=[0,...cols.map(([u])=>(u-x)/(a-x)),...rows.map(([v])=>(v-y)/(b-y))]
    for(const f of stops.filter(f=>f>=0&&f<1).sort((a,b)=>a-b)){
      const u=X(x+f*(a-x)),v=Y(y+f*(b-y))
      if(u!==poly.at(-1)?.[0]||v!==poly.at(-1)?.[1])poly.push([u,v])
    }
  }
  r.walk=poly
  for(const path of r.paths){
    path.at=coords(path.at)
    path.landing=coords(path.landing)
    path.rect=rect(path.rect)
    if(path.style==='stair')r.stairs={at:path.at,to:path.to,rect:path.rect}
  }
}

const cache=new Map()
function raster(w,h){
  if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h)
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el
}
// Directly sample each source texel into the double-density display grid.
// One modest luminance detail pass compensates for soft transitions in
// the source paint without blurring pixel edges or changing palette hues.
export function roomSurface(sheet,room,cell){
  const hit=cache.get(room)
  if(hit?.sheet===sheet)return hit.tile
  const [sx,sy,w,h]=cell,width=1672,height=940
  const src=raster(w,h).getContext('2d',{willReadFrequently:true})
  src.imageSmoothingEnabled=false
  src.drawImage(sheet,sx,sy,w,h,0,0,w,h)
  const input=src.getImageData(0,0,w,h).data
  const tile=raster(width,height),c=tile.getContext('2d')
  const patch=c.createImageData(width,height),out=patch.data
  const tone=new Uint8Array(w*h)
  for(let i=0;i<tone.length;i++){
    const k=i*4
    tone[i]=(input[k]*3+input[k+1]*4+input[k+2])>>3
  }
  const detail=new Int8Array(w*h)
  const gap=w>1000?3:2,j=gap*w
  for(let y=gap;y<h-gap;y++)for(let i=y*w+gap;i<(y+1)*w-gap;i++){
    const avg=(tone[i-gap]+tone[i+gap]+tone[i-j]+tone[i+j])/4
    detail[i]=Math.max(-16,Math.min(16,(tone[i]-avg)*.52))
  }
  const xs=Uint16Array.from({length:width},(_,x)=>Math.floor(map(cols,(x+.5)/2,true)*w/836))
  let dst=0
  for(let y=0;y<height;y++){
    const row=w*Math.floor(map(rows,(y+.5)/2,true)*h/470)
    for(let x=0;x<width;x++){
      const i=row+xs[x],k=i*4,d=detail[i]
      out[dst++]=input[k]+d;out[dst++]=input[k+1]+d;out[dst++]=input[k+2]+d;out[dst++]=255
    }
  }
  c.putImageData(patch,0,0)
  if(cache.size>=3)cache.delete(cache.keys().next().value)
  cache.set(room,{sheet,tile})
  return tile
}
