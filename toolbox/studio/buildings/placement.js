// The wooded verges can hold foundations even where they are too narrow to
// walk. The eastern bank is separate, so no lot can straddle the bridge.
const plazaLots=[
  [[125,139],[657,139],[818,248],[1324,248],[1626,170],[1915,200],[1994,400],
   [1994,827],[1922,948],[2002,1084],[1988,1196],[1903,1320],[1665,1373],
   [1254,1438],[960,1422],[740,1375],[460,1200],[235,1141],[118,984],
   [118,823],[281,740],[228,615],[119,542]],
  [[2512,536],[2625,426],[2853,413],[2984,493],[3120,697],[3088,792],
   [2853,810],[2512,770]]
]
const plazaEntry=[1110,925]

// Convert the four projected corners into orthogonal ground coordinates.
// Quarter turns and mirrored storefronts still give axis-aligned intervals.
function lotFootprint(s){
  const a=s.a,b=s.b
  const corners=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>street(s,x,z))
  const u=corners.map(([x,y])=>2*y+x),v=corners.map(([x,y])=>2*y-x)
  return {corners,u0:Math.min(...u),u1:Math.max(...u),v0:Math.min(...v),v1:Math.max(...v)}
}
function lotTouches(corners,[x,y,w,h]){
  if(inBank(x,y,corners))return true
  // In normalized obstacle space the fixture is a circle of radius 1.
  return corners.some(([a,b],i)=>{
    const [c,d]=corners[(i+1)%4]
    const u=(a-x)/w,v=(b-y)/h,du=(c-a)/w,dv=(d-b)/h
    const t=Math.max(0,Math.min(1,-(u*du+v*dv)/(du*du+dv*dv)))
    return (u+t*du)**2+(v+t*dv)**2<=1
  })
}
function placementIssue(s,all=sites){
  if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||![0,1,2,3].includes(s.turn??0))return '位置或朝向无效'
  const p=lotFootprint(s),bank=plazaLots[s.x>2250?1:0]
  if(!p.corners.every(([x,y])=>inBank(x,y,bank)))return '请将整栋建筑放在岸上，避开森林和石桥'
  const names=['许愿池','回收箱','路灯','公告牌','长椅']
  for(let i=0;i<names.length;i++)if(lotTouches(p.corners,townObstacles[i]))return '请避开'+names[i]
  if(lotTouches(p.corners,[...plazaEntry,25,14]))return '请留出广场落脚点'
  for(const other of all){
    if(s.id===other.id)continue
    const q=lotFootprint(other)
    // Leave a little clearance for the actors' feet at shared lot edges.
    const gap=5*Math.SQRT2*(s.scale+other.scale)
    if(Math.max(p.u0-q.u1,q.u0-p.u1,p.v0-q.v1,q.v0-p.v1)<gap)return '离'+other.name+'太近，请留出间距'
  }
  return ''
}

// The first tile beside a door may be in a pocket between the wall
// and the woods. Use the nearest *reachable* landing on this version of
// the path grid. Dropping the grid also drops its cached door positions.
const lotLandings=new WeakMap()
function reachableDoor(site,at){
  const grid=navigationMask(null)
  if(!lotLandings.has(grid))lotLandings.set(grid,new Map())
  const cache=lotLandings.get(grid)
  if(cache.has(site))return cache.get(site)
  const end=route(plazaEntry,at).at(-1)||plazaEntry
  // Match the original landing search radius, never snap across the river.
  const close=Math.hypot(end[0]-at[0],end[1]-at[1])<=144
  const sameBank=site.x<2010?end[0]<2010:end[0]>2495
  const result=close&&sameBank?end:null
  cache.set(site,result)
  return result
}

// Do the more expensive connectivity pass only after accepting the draft
// into the live site list. route() can snap inaccessible targets to a bank,
// so a nonempty path alone does not mean a player reached the entrance.
function layoutIssue(all=sites){
  for(const s of all){
    const error=placementIssue(s,all)
    if(error)return s.name+' · '+error
  }
  // A woodland edge can move the stopping point; a second storefront
  // covering the actual doorstep cannot be fixed by moving that point.
  for(const s of all){
    const [x,y]=street(s,s.dx,s.dz)
    const blocked=all.some(o=>o.id!==s.id&&lotTouches(lotFootprint(o).corners,[x,y,10,6]))
    if(blocked||townObstacles.some(([u,v,w,h])=>((x-u)/w)**2+((y-v)/h)**2<=1))
      return s.name+'的入口被挡住了，请留出门前空地'
  }
  if(all!==sites)return ''
  navigationMasks.delete(sites)
  function reaches(point){
    if(!walkable(...point))return false
    const last=route(plazaEntry,point).at(-1)||plazaEntry
    return Math.hypot(last[0]-point[0],last[1]-point[1])<1
  }
  if(!reaches([1120,1500]))return '请留出通往农场的南侧道路'
  if(!reaches([2500,725]))return '石桥两端需要留出通道'
  for(const s of all){
    const at=street(s,s.dx,s.dz)
    const landing=reachableDoor(s,at)
    if(!landing||!reaches(landing))return s.name+'的入口无法抵达，请调整位置或朝向'
  }
  return ''
}
