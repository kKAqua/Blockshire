import {clamp,contains,dist,names,riverGate} from './geometry.mjs'

// Ground-level outlines follow the post feet, not the overhanging fence caps.
// All three paintings use the same site plan. Each threshold faces the path.
const paddocks=[
  {bounds:[[467,71],[604,145],[466,226],[318,149]],at:{x:431,y:224},center:[459,149],gate:[440,202]},
  {bounds:[[182,267],[321,351],[190,425],[68,340]],at:{x:272,y:393},center:[196,343],gate:[260,372]},
  {bounds:[[532,267],[641,342],[514,425],[390,351]],at:{x:434,y:393},center:[516,343],gate:[445,372]}
]
const stock=[
  [['cow','Cow','Milk'],['sheep','Sheep','Wool'],['chicken','Chicken','Egg']],
  [['buffalo','Water Buffalo','Buffalo Milk'],['duck','Duck','Duck Egg'],['peacock','Peacock','Plume']],
  [['yak','Yak','Yak Milk'],['alpaca','Alpaca','Alpaca Fleece'],['reindeer','Reindeer','Antler']]
]
export const ranches=['Windmill Ranch','Palm Breeze Ranch','Snowpine Ranch'].map((name,r)=>({
  name,file:'ranch-'+['windmill','palm','snowpine'][r]+'.webp',
  start:{x:357,y:296},
  exit:{kind:'farm',at:{x:358,y:485},destination:'Return to '+names[r]},
  pens:paddocks.map((pad,i)=>{
    const [species,label,product]=stock[r][i]
    return {...pad,kind:'pen',pen:i,species,label,product,destination:'Visit '+label}
  })
}))

// Only crossing the gap between the posts changes scenes. The visible open
// gate and winding trail above it also accept taps from across the farm.
export function backGate(s){
  return {kind:'ranch',destination:ranches[s.region].name,...riverGate}
}
export function onTrail(s,p){
  if(s.indoor||s.ranch||s.house<0)return false
  return contains(riverGate.neck,p.x,p.y)&&p.y<=131+.42*(p.x-riverGate.at.x)
}
const trailHit=[[554,96],[591,80],[584,64],[601,43],[600,24],[625,24],[631,51],
  [614,66],[630,88],[611,112],[611,142],[591,143],[579,155],[553,151],[566,128],[554,124]]
export function gateHit(s,p){
  return !s.indoor&&!s.ranch&&s.house>=0&&contains(trailHit,p.x,p.y)
}

// The outside edge includes the headland and the end of the southern lane.
// Leave space above the gate for boots without letting the actor enter a pen.
const verge=[[154,257],[198,232],[308,221],[313,151],[371,115],[466,65],[536,81],
  [609,135],[649,156],[645,205],[634,241],[604,272],[619,300],[644,339],
  [620,373],[539,402],[501,417],[457,439],[398,449],[377,482],[375,510],
  [342,510],[339,465],[309,441],[283,420],[228,411],[194,425],[151,400],
  [98,382],[74,334],[100,293],[153,265]]
const waterside=[[530,183],[621,122],[657,159],[653,209],[661,252],[629,275],[620,303],[589,293]]
const shore=[[530,183],[614,134],[664,146],[668,196],[657,231],[667,261],[644,277],[618,288],[594,287]]
export function ranchWalkable(region){
  const coast=region===1?shore:waterside
  return (x,y)=>(contains(verge,x,y)||contains(coast,x,y))&&
    !paddocks.some(p=>contains(p.bounds,x,y))
}
export function atRanchExit(s,p){
  return p.y>=465&&p.x>=337&&p.x<=382
}
export function pickRanch(s,p){
  const spec=ranches[s.region]
  if(p.y>452&&Math.abs(p.x-spec.exit.at.x)<36)return spec.exit
  return spec.pens.find(pen=>contains(pen.bounds,p.x,p.y)||contains(pen.bounds,p.x,p.y+19)||
    Math.hypot(pen.gate[0]-p.x,pen.gate[1]-p.y)<24)
}
export function nearestPen(s){
  const spec=ranches[s.region]
  if(dist(spec.exit.at,s.actor)<21)return spec.exit
  return spec.pens.find(p=>dist(p.at,s.actor)<32)
}

// Give the player an establishing view of the barn and all three paddocks.
// The camera follows down the lane towards the farm when the player turns back.
export function ranchFrame(s,aspect,prev,dt){
  const width=Math.min(768,Math.round(512*aspect),Math.round(Math.max(390,Math.min(420*aspect,732))/s.zoom))
  const height=Math.min(512,Math.round(width/aspect))
  const {x,y}=s.actor
  const follow=(old,target,limit)=>{
    const value=clamp(target,0,limit)
    return old==null?value:old+(value-old)*(1-Math.exp(-dt*10))
  }
  const bias=clamp((y-295)/141,0,1)
  return {x:follow(prev?.x,x-width*.49,768-width),
    y:follow(prev?.y,y-height*(.73-.24*bias),512-height),w:width,h:height}
}
