import {arrange} from './layout.mjs'
// 836 x 470 game coordinates. Floor areas and stair landings follow the
// furniture of each room, including the open side of the cutaway wall.
const room=(name,floor,sheet,index,x,y,lights,walk,stairs=null)=>({
  name,floor,sheet,index,spawn:{x,y},lights,walk,stairs
})
export const homes=[
  [room('Hearth Room',1,'hearth',0,441,330,
    [[140,106,47],[401,9,72],[756,180,111,'fire'],[290,171,33,'wax'],[166,282,26,'wax'],[741,280,27,'wax']],
    [[218,296],[256,261],[341,247],[351,224],[418,197],[530,176],[666,184],[735,222],[788,242],[787,260],[717,250],[618,277],[626,380],[541,423],[465,435],[385,435],[187,405],[242,366]])],
  [room('Grand Hall',1,'manor',0,430,312,
    [[144,212,114,'fire'],[113,80,46],[498,16,52],[128,320,34,'wax'],[174,100,22,'wax']],
    [[103,298],[292,225],[369,183],[488,183],[586,213],[607,245],[726,308],[769,336],[686,409],[508,445],[368,442],[202,435],[230,364]],
    {rect:[618,43,820,288],at:{x:663,y:284},to:2}),
    room('Harvest Kitchen',1,'manor',1,448,311,
    [[742,171,110,'fire'],[358,118,37,'wax'],[105,95,41],[487,18,58],[145,198,28,'wax']],
    [[236,218],[319,195],[558,197],[620,212],[769,265],[756,316],[698,369],[701,422],[545,444],[340,442],[217,415],[221,312]]),
    room('Canopy Suite',2,'manor',2,442,321,
    [[35,169,50],[710,64,53],[712,128,30,'wax'],[134,347,37,'wax'],[805,175,25,'wax']],
    [[298,235],[376,193],[524,189],[616,222],[683,244],[685,318],[717,338],[658,420],[529,439],[364,438],[222,428],[180,360],[284,273]])],
  [room('Root Hall',1,'manor',3,430,350,
    [[101,89,46],[202,109,38,'blue'],[283,163,58],[611,108,47],[128,323,35,'wax'],[740,240,34,'wax']],
    [[87,292],[210,258],[378,244],[542,240],[614,275],[627,306],[728,356],[662,409],[566,435],[300,438],[231,417],[193,379],[170,344],[105,340]],
    {rect:[640,44,820,333],at:{x:666,y:348},to:1}),
    room('Alchemy Study',2,'boughs',0,451,347,
    [[740,201,110,'fire'],[493,61,35,'blue'],[90,101,51],[272,244,33,'wax'],[127,311,32,'wax'],[227,276,40]],
    [[209,371],[315,311],[316,268],[448,218],[473,205],[567,230],[640,249],[760,272],[744,324],[680,405],[590,439],[274,439],[220,419]],
    {rect:[478,18,625,218],at:{x:525,y:229},to:3}),
    room('Garden Loft',2,'boughs',1,440,319,
    [[85,103,56],[493,5,52],[98,209,31,'wax'],[728,98,37,'blue']],
    [[165,322],[223,287],[301,222],[485,215],[557,235],[704,280],[695,340],[614,436],[281,437],[220,404],[166,409]]),
    room('Bough Bedroom',3,'boughs',2,441,346,
    [[84,99,55],[736,60,42,'blue'],[316,99,26,'wax'],[690,137,31,'wax'],[122,318,34,'wax']],
    [[138,325],[185,256],[288,261],[415,193],[535,216],[682,267],[719,296],[683,412],[610,434],[245,434],[165,401]]),
    room('Observatory',3,'boughs',3,452,335,
    [[82,96,44],[752,81,47,'blue'],[90,255,30,'wax'],[241,178,36,'wax'],[757,236,34,'wax'],[567,44,65,'moon']],
    [[112,372],[259,266],[356,207],[513,201],[570,224],[575,248],[675,260],[737,315],[684,403],[585,434],[281,439],[137,400]])]
]
export function roomFor(s){return homes[s.house]?.[s.room??0]||homes[s.house]?.[0]}
export function address(r){return r.floor+'F · '+r.name}
// Each path has an actual threshold, its clickable artwork and a safe spot
// just inside the room for an actor arriving from the opposite direction.
// The original room positions remain the spawn points for direct previews.
function opening(style,to,x,y,rect,landingX,landingY,face){
  return {style,to,at:{x,y},rect,landing:{x:landingX,y:landingY,face}}
}
const front=to=>opening('front',to,435,446,[379,404,492,470],435,371,'back')
const side=(to,x)=>opening('side',to,x,437,[x-50,389,x+50,470],x,365,'back')
const curtain=opening('curtain',2,139,279,[94,124,184,305],222,303,'right')
const doors=[
  [[front(-1)]],
  [[front(-1),side(1,622)],[front(0)],[front(0)]],
  [[front(-1),curtain],[front(0),side(2,584)],[front(0),side(1,308)],
    [front(1),side(4,584)],[front(3)]]
]
for(const [house,list] of homes.entries())for(const [index,r] of list.entries()){
  const paths=doors[house][index]
  if(r.stairs){
    const {to,rect,at:{x,y}}=r.stairs
    paths.push(opening('stair',to,x,y,rect,x-48,y+44,'front'))
  }
  for(const path of paths){
    path.destination=path.to<0?'Farm':address(list[path.to])
    path.kind=path.to<0?'exit':path.style==='stair'?'stairs':'passage'
  }
  r.paths=paths
  arrange(r)
  // The front and side landings extend several steps beyond the floor polygon.
  r.thresholds=paths.filter(p=>p.style==='front'||p.style==='side')
}
export function downstairs(s){
  const r=roomFor(s)
  if(!r||r.floor===1)return -1
  return homes[s.house].findIndex(q=>q.floor===r.floor-1)
}
export function insideStairs(s,x,y){
  const stair=roomFor(s)?.stairs
  if(!stair)return false
  const [l,t,r,b]=stair.rect
  return x>=l&&x<=r&&y>=t&&y<=b
}
// Both 2 x 2 sheets have a one-pixel central seam. Never sample neighbouring rooms.
export function roomCell(room){
  return room.sheet==='hearth'?[0,0,1671,941]:[room.index%2*836+2,Math.floor(room.index/2)*471+2,832,465]
}
