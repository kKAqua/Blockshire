// Studio navigation shares projectModel's isometric floor transform. World
// coordinates exclude the extra tree border baked around the ground texture.
function street(site,x,z){
  const d=site.scale*Math.SQRT1_2,sign=site.flip?-1:1
  // A mirrored shop needs the inverse model rotation for a clockwise map turn.
  const u=sign*(x-z)*d,v=(x+z)*d
  switch((site.turn||0)&3){
    case 1:return [site.x-v,site.y+u*.5]
    case 2:return [site.x-u,site.y-v*.5]
    case 3:return [site.x+v,site.y-u*.5]
    default:return [site.x+u,site.y+v*.5]
  }
}
function lotHalfWidth(s){return ((s.turn&1)?s.b:s.a)+5}
function lotHalfDepth(s){return ((s.turn&1)?s.a:s.b)+5}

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
  [1589,1091,37,21],[1486,1295,35,24]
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

function walkable(x,y,room=null){
  if(!Number.isFinite(x)||!Number.isFinite(y))return false
  if(room){
    if(Math.abs(x)>60||Math.abs(y)>41||x>=41&&y<11)return false
    if(room.maid&&Math.abs(x+52)<6&&Math.abs(y+6)<6)return false
    for(const p of room.parts){
      if(p.hidden||p.type==='wall'||p.type==='rug'||p.type==='shelf'||p.type==='accent')continue
      if(Math.abs(x-p.x)<p.w/2+3&&Math.abs(y-p.z)<p.d/2+3)return false
    }
    return true
  }
  if(x>=2010&&x<=2495){
    const top=725-29*Math.sin(Math.PI*(x-2010)/485)
    return Math.abs(y-top)<=24
  }
  if(!inBank(x,y,x<2010?townBank:riverBank))return false
  for(const [u,v,w,h] of townObstacles)if(((x-u)/w)**2+((y-v)/h)**2<=1)return false
  for(const s of sites){
    // Undo mirroring, then rotate back into the individual lot's x,z frame.
    const dx=(x-s.x)*(s.flip?-1:1),dy=(y-s.y)*2,d=s.scale*Math.SQRT2
    if(Math.abs(dy+dx)<lotHalfWidth(s)*d&&Math.abs(dy-dx)<lotHalfDepth(s)*d)return false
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
  const pitch=room?1:10,cols=room?123:325,rows=room?85:162
  const ax=room?-61:0,ay=room?-42:0,n=cols*rows
  const point=i=>[ax+(i%cols)*pitch,ay+Math.floor(i/cols)*pitch]
  const mask=new Uint8Array(n)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    if(!room&&(j<24||i>201&&(j<46||j>84)))continue
    mask[i+j*cols]=+walkable(ax+i*pitch,ay+j*pitch,room)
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
    if(cutsBox(x-71,y+29,dx,dy,30,40))return false
    if(room.maid&&cutsBox(x+52,y+6,dx,dy,6,6))return false
    for(const p of room.parts){
      if(p.hidden||p.type==='wall'||p.type==='rug'||p.type==='shelf'||p.type==='accent')continue
      if(cutsBox(x-p.x,y-p.z,dx,dy,p.w/2+3,p.d/2+3))return false
    }
    return true
  }
  for(const s of sites){
    const u=(x-s.x)*(s.flip?-1:1),v=(y-s.y)*2,t=dx*(s.flip?-1:1),d=s.scale*Math.SQRT2
    if(cutsBox(v+u,v-u,dy*2+t,dy*2-t,lotHalfWidth(s)*d,lotHalfDepth(s)*d))return false
  }
  for(const [u,v,w,h] of townObstacles){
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
