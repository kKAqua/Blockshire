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

function lotFootprint(s){
  const a=s.a,b=s.b
  const corners=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>street(s,x,z))
  return {corners}
}
// Separating axes in actual ground space, including the same five-unit
// walking clearance on each side as the route planner. With two independent
// bearings the four normals can all differ.
function lotsOverlap(a,b){
  const f=lotFrame(a),g=lotFrame(b)
  const x=b.x-a.x,y=(b.y-a.y)*2
  const aw=(a.a+5)*a.scale,ah=(a.b+5)*a.scale,bw=(b.a+5)*b.scale,bh=(b.b+5)*b.scale
  const c=Math.abs(f.xx*g.xx+f.xy*g.xy),d=Math.abs(f.xx*g.zx+f.xy*g.zy)
  return Math.abs(x*f.xx+y*f.xy)<aw+c*bw+d*bh-1e-8&&
    Math.abs(x*f.zx+y*f.zy)<ah+d*bw+c*bh-1e-8&&
    Math.abs(x*g.xx+y*g.xy)<bw+c*aw+d*ah-1e-8&&
    Math.abs(x*g.zx+y*g.zy)<bh+d*aw+c*ah-1e-8
}
function onBank(s,corners,bank){
  if(!corners.every(([x,y])=>inBank(x,y,bank)))return false
  // The tree line and riverbank are concave. Four corners on land still
  // permit a long edge of the foundation to cut across an inlet.
  const f=lotFrame(s)
  for(let i=0,j=bank.length-1;i<bank.length;j=i++){
    const u=bank[j][0]-s.x,v=2*(bank[j][1]-s.y)
    const dx=bank[i][0]-bank[j][0],dy=2*(bank[i][1]-bank[j][1])
    if(cutsBox(u*f.xx+v*f.xy,u*f.zx+v*f.zy,dx*f.xx+dy*f.xy,dx*f.zx+dy*f.zy,
      s.a*s.scale,s.b*s.scale))return false
  }
  return true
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
  const turn=s.turn??0
  if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isFinite(turn)||turn<0||turn>=4)return '位置或朝向无效'
  const p=lotFootprint(s),bank=plazaLots[s.x>2250?1:0]
  if(!onBank(s,p.corners,bank))return '请将整栋建筑放在岸上，避开森林和石桥'
  const names=['许愿池','回收箱','路灯','公告牌','长椅','苔石','灌木']
  for(let i=0;i<townObstacles.length;i++){
    const o=townObstacles[i]
    if(lotTouches(p.corners,o))return '请避开'+(o[4]||names[i]||'景物')
  }
  if(lotTouches(p.corners,[...plazaEntry,25,14]))return '请留出广场落脚点'
  for(const other of all){
    if(s.id===other.id)continue
    if(lotsOverlap(s,other))return '离'+other.name+'太近，请留出间距'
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
