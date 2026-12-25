// Studio navigation shares projectModel's isometric floor transform. World
// coordinates exclude the extra tree border baked around the ground texture.
// Undo vertical foreshortening (Y × 2) and each lot's planar basis becomes
// orthonormal. Its transpose serves both point and segment collision tests.
// Keep this tiny basis between draws and the thousands of walk-grid samples.
const lotFrames=new WeakMap()
function lotFrame(s){
  const turn=s.turn??0,sign=s.flip?-1:1
  const current=lotFrames.get(s)
  if(current&&current.turn===turn&&current.sign===sign)return current
  const angle=(45+90*sign*turn)*Math.PI/180,c=Math.cos(angle),d=Math.sin(angle)
  const frame={turn,sign,xx:sign*c,xy:d,zx:-sign*d,zy:c}
  lotFrames.set(s,frame)
  return frame
}
function street(s,x,z){
  const f=lotFrame(s)
  return [s.x+(x*f.xx+z*f.zx)*s.scale,s.y+(x*f.xy+z*f.zy)*s.scale*.5]
}

// The two walkable banks meet only at the bridge. Points are in world pixels.
const townBank=[
  [2010,501],[2010,815],[1934,942],[2024,1115],[1943,1221],[1892,1305],
  [1665,1373],[1426,1410],[1254,1438],[1178,1557],[1088,1563],
  [960,1422],[771,1359],[579,1276],[463,1173],[287,1141],[255,1013],
  [283,917],[393,802],[342,658],[258,604],[139,549],[186,260],
  [626,255],[831,331],[1261,343],[1549,289],[1884,247],[1976,420]
]
const riverBank=[
  [2495,663],[2554,559],[2637,493],[2797,465],[2942,506],[3030,646],
  [3090,739],[3201,827],[3107,834],[2959,762],[2758,795],[2646,807],[2495,771]
]
const townObstacles=[
  [1156,680,239,131], // fountain rim, lamps and curb
  [1512,849,47,28],[1553,834,25,24], // bin and lamppost
  [466,578,86,40],[1035,312,228,38], // notice board and benches
  [1589,1091,37,21],[1486,1312,22,11] // mossy rock and the bush's root
]
function inBank(x,y,bank){
  let inside=false
  for(let i=0,j=bank.length-1;i<bank.length;j=i++){
    const from=bank[i],to=bank[j]
    if((from[1]>y)!==(to[1]>y)&&
      x<(to[0]-from[0])*(y-from[1])/(to[1]-from[1])+from[0])inside=!inside
  }
  return inside
}

// All indoor movement, line tests and the raster mask share these open
// rectangles. The stair landing remains walkable up to its topmost edge.
const indoorSolids=new WeakMap()
function roomSolids(room){
  if(indoorSolids.has(room))return indoorSolids.get(room)
  const {stairX,stairZ}=roomPlan
  const list=[[stairX+53,stairZ-17.5,13,28.5]]
  if(room.host)list.push([...room.host.pos,6,6])
  for(const p of room.parts){
    if(p.hidden||p.type==='wall'||p.type==='rug'||p.type==='shelf'||p.type==='accent')continue
    list.push([p.x,p.z,p.w/2+3,p.d/2+3])
  }
  indoorSolids.set(room,list)
  return list
}
function walkable(x,y,room=null){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false
  if(room){
    if(Math.abs(x)>roomPlan.limitX||Math.abs(y)>roomPlan.limitZ)return false
    for(const [u,v,w,h] of roomSolids(room))if(Math.abs(x-u)<w&&Math.abs(y-v)<h)return false
    return true
  }
  if(x>=2010&&x<=2495){
    const top=725-29*Math.sin(Math.PI*(x-2010)/485)
    return Math.abs(y-top)<=24
  }
  if(!inBank(x,y,x<2010?townBank:riverBank))return false
  for(const o of townObstacles){
    const dx=x-o[0],dy=y-o[1]
    if(Math.abs(dx)<=o[2]&&Math.abs(dy)<=o[3]&&(dx/o[2])**2+(dy/o[3])**2<=1)return false
  }
  for(const s of sites){
    const dx=x-s.x,dy=(y-s.y)*2
    if(Math.abs(dx)+Math.abs(dy)>(s.a+s.b+10)*s.scale*Math.SQRT2)continue
    const f=lotFrame(s)
    if(Math.abs(dx*f.xx+dy*f.xy)<(s.a+5)*s.scale&&
       Math.abs(dx*f.zx+dy*f.zy)<(s.b+5)*s.scale)return false
  }
  return true
}

function door(site){
  const at=street(site,site.dx,site.dz)
  if(typeof reachableDoor==='function'){
    const p=reachableDoor(site,at)
    if(p)return p
  }
  if(walkable(...at))return at
  // Object dimensions may change. Prefer a new landing on the same frontage.
  for(let r=2;r<=144;r+=2)for(let i=0;i<32;i++){
    const angle=i*Math.PI/16,point=[at[0]+Math.sin(angle)*r,at[1]+Math.cos(angle)*r]
    if(walkable(...point))return point
  }
  return at
}

// The mask belongs to this room instance, including its particular layout.
// Keep the street cache separate from the short-lived render results.
const navigationMasks=new WeakMap()
function navigationMask(room){
  const key=room||sites
  if(navigationMasks.has(key))return navigationMasks.get(key)
  const pitch=room?1:10,cols=room?2*roomPlan.limitX+3:325,rows=room?2*roomPlan.limitZ+3:162
  const ax=room?-roomPlan.limitX-1:0,ay=room?-roomPlan.limitZ-1:0,n=cols*rows
  const point=i=>[ax+(i%cols)*pitch,ay+Math.floor(i/cols)*pitch]
  const mask=new Uint8Array(n)
  if(room){
    // Rasterize one rectangle at a time instead of checking every piece of
    // furniture against every cell on the large room's navigation grid.
    for(let j=1;j<rows-1;j++)mask.fill(1,j*cols+1,(j+1)*cols-1)
    for(const [x,z,w,h] of roomSolids(room)){
      const first=Math.max(1,Math.floor(x-w)-ax+1),last=Math.min(cols-1,Math.ceil(x+w)-ax)
      if(first>=last)continue
      const low=Math.max(1,Math.floor(z-h)-ay+1),high=Math.min(rows-1,Math.ceil(z+h)-ay)
      for(let j=low;j<high;j++)mask.fill(0,j*cols+first,j*cols+last)
    }
  }else for(let j=24;j<rows;j++)for(let i=0;i<cols;i++){
    if(i>201&&(j<46||j>84))continue
    mask[i+j*cols]=+walkable(ax+i*pitch,ay+j*pitch)
  }
  // The unwalkable outer ring prevents edges from wrapping into another row.
  const edges=new Uint8Array(n)
  for(let k=cols+1;k<n-cols-1;k++)if(mask[k]&&
    !(mask[k-1]&&mask[k+1]&&mask[k-cols]&&mask[k+cols]&&mask[k-cols-1]&&
      mask[k-cols+1]&&mask[k+cols-1]&&mask[k+cols+1]))edges[k]=1
  const grid={cols,pitch,edges,mask,point,ax,ay,from:new Int32Array(n),queue:new Int32Array(n),
    checked:new Uint8Array(n),blocked:new Uint8Array(n)}
  navigationMasks.set(key,grid)
  return grid
}

// Exact segment tests keep a diagonal from slipping across a corner between
// samples. Open intervals let a route run parallel to an obstacle boundary.
function cutsBox(x,y,dx,dy,w,h){
  if((!dx&&Math.abs(x)>=w)||(!dy&&Math.abs(y)>=h))return false
  let lo=0,hi=1
  if(dx){
    const a=(-w-x)/dx,b=(w-x)/dx
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  }
  if(dy){
    const a=(-h-y)/dy,b=(h-y)/dy
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  }
  return lo<hi
}
function visibleStep(a,b,room){
  const x=a[0],y=a[1],dx=b[0]-x,dy=b[1]-y
  if(room){
    for(const [u,v,w,h] of roomSolids(room))if(cutsBox(x-u,y-v,dx,dy,w,h))return false
    return true
  }
  for(const s of sites){
    const u=x-s.x,v=(y-s.y)*2,f=lotFrame(s)
    if(cutsBox(u*f.xx+v*f.xy,u*f.zx+v*f.zy,
      dx*f.xx+2*dy*f.xy,dx*f.zx+2*dy*f.zy,(s.a+5)*s.scale,(s.b+5)*s.scale))return false
  }
  const minX=Math.min(x,b[0]),maxX=Math.max(x,b[0]),minY=Math.min(y,b[1]),maxY=Math.max(y,b[1])
  for(const o of townObstacles){
    const u=o[0],v=o[1],w=o[2],h=o[3]
    if(u+w<minX||u-w>maxX||v+h<minY||v-h>maxY)continue
    const i=(x-u)/w,j=(y-v)/h,l=dx/w,m=dy/h
    const t=Math.min(1,Math.max(0,-(i*l+j*m)/(l*l+m*m||1)))
    if((i+l*t)**2+(j+m*t)**2<=1)return false
  }
  // Restrict the crossing to the crest between the two handrails.
  if(Math.max(x,b[0])>=2010&&Math.min(x,b[0])<=2495){
    const left=Math.max(2010,Math.min(x,b[0])),right=Math.min(2495,Math.max(x,b[0]))
    const onBridge=u=>Math.abs(y+dy*(u-x)/(dx||1)-725+29*Math.sin(Math.PI*(u-2010)/485))<=24
    if(!onBridge(left)||!onBridge(right))return false
    const slope=-dy*485/(dx*29*Math.PI)
    if(Math.abs(slope)<1){
      const u=2010+485*Math.acos(slope)/Math.PI
      if(u>left&&u<right&&!onBridge(u))return false
    }
  }
  // Each coastline is a piecewise linear polygon. Its final vertical edge
  // joins the bridge and is governed by the check above.
  for(const bank of [townBank,riverBank]){
    if(bank===townBank&&Math.min(x,b[0])>=2010||bank===riverBank&&Math.max(x,b[0])<=2495)continue
    for(let j=0;j<bank.length;j++){
      const [u,v]=bank[j],[r,s]=bank[(j+1)%bank.length]
      if(u===r&&(u===2010||u===2495))continue
      const det=dx*(s-v)-dy*(r-u)
      if(!det)continue
      const t=((u-x)*(s-v)-(v-y)*(r-u))/det,q=((u-x)*dy-(v-y)*dx)/det
      if(t>0&&t<1&&q>=0&&q<=1)return false
    }
  }
  return true
}
function route(start,end,room=null){
  if(!start||!end||!walkable(...start,room)||!Number.isFinite(end[0])||!Number.isFinite(end[1]))return []
  if(start[0]===end[0]&&start[1]===end[1])return []
  const clear=(a,b)=>visibleStep(a,b,room)
  const exact=walkable(...end,room)
  if(exact&&clear(start,end))return [end]
  const {cols,pitch,edges,mask,point,ax,ay,from,queue,checked,blocked}=navigationMask(room)
  const ox=Math.round((start[0]-ax)/pitch),oy=Math.round((start[1]-ay)/pitch)
  let origin=-1,bestDistance=Infinity
  for(let y=oy-2;y<=oy+2;y++)for(let x=ox-2;x<=ox+2;x++){
    const k=x+y*cols
    if(!mask[k])continue
    const p=point(k),score=(p[0]-start[0])**2+(p[1]-start[1])**2
    if(score<bestDistance&&clear(start,p)){origin=k;bestDistance=score}
  }
  if(origin<0)return []
  from.fill(-1)
  queue[0]=origin
  from[origin]=origin
  let nearest=origin,last=1
  bestDistance=Infinity
  const steps=[-1,1,-cols,cols,-cols-1,-cols+1,cols-1,cols+1]
  for(let i=0;i<last;i++){
    const k=queue[i],p=point(k)
    const score=(p[0]-end[0])**2+(p[1]-end[1])**2
    if(score<bestDistance){
      bestDistance=score
      nearest=k
      if(exact&&score<=pitch*pitch*.5&&clear(p,end))break
    }
    for(let index=0;index<8;index++){
      const step=steps[index]
      const j=k+step
      if(!mask[j]||from[j]!==-1)continue
      if(step!==1&&step!==-1&&step!==cols&&step!==-cols){
        const dy=step>0?cols:-cols
        if(!mask[k+dy]||!mask[j-dy])continue
      }
      if(edges[k]||edges[j]){
        const bit=1<<index
        if(!(checked[k]&bit)){
          const reverse=1<<(index<4?(index^1):11-index)
          checked[k]|=bit;checked[j]|=reverse
          if(!clear(p,point(j))){blocked[k]|=bit;blocked[j]|=reverse}
        }
        if(blocked[k]&bit)continue
      }
      from[j]=k
      queue[last++]=j
    }
  }
  // Prefer the exact click. A click on water or a solid fixture ends at the
  // closest reachable grid point. Skip intermediate points with clear sight.
  const back=[]
  if(exact&&clear(point(nearest),end))back.push(end)
  for(let k=nearest;;k=from[k]){
    back.push(point(k))
    if(k===origin)break
  }
  const path=[]
  let here=start
  for(let i=back.length-1;i>=0;){
    while(i>0&&clear(here,back[i-1]))i--
    const next=back[i--]
    if(next[0]===here[0]&&next[1]===here[1])continue
    if(!clear(here,next))return path
    path.push(next);here=next
  }
  return path
}
