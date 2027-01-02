import {section} from './roofs.mjs'
import {flueOffset} from './cottage.mjs'
const roofShape=section('cabin')
// Local axes in harbor.mjs: the sill covers [0,64] × [0,96]. The two
// gables face ±Y, the roof ridge runs parallel to Y and the main door
// faces +X. All dimensions below are in the existing models' world units.
// Keep the timber shell, rafters and tile sheets at the same scale. Resize
// the assembled building through the kit, never a single roof half.
const zero = [0,0,0]
// Preserve placement datums from previously saved layouts.
const roof = a => 101-Math.round(Math.abs(a)*1.5-Math.min(4,Math.abs(a)))
const tileZ = x => roof(x<32 ? 31-x : x-32)
const home = '林间小屋'

// The two recipes share the same construction joints. The original
// arrangement also preserves instance order, group names and seed values.
function assemble(kit,layout){
 const {front,deep,entrance,flueX,flueY,flueBase,flueScale,vines,shedX}=layout
 const attach=(id,kind,parent,socket,position,child=zero,opts={})=>{
  kit.pin(parent,socket,position)
  kit.attach(id,'h_'+kind,parent,socket,child,{group:home,...opts})
 }
 const mate=(id,parent,socket,point,opts)=>attach(id,id,parent,socket,point,point,opts)
 // Keep the same mortise pattern across stone, timber and panel modules.
 const cuts={seed:layout.original?0:front?1:entrance}
 kit.part('sill','h_sill',zero,{group:home,...cuts})
 // The planking overlaps the 13-unit stone sill by 2. The projecting
 // corner posts reach the ground. Rear casements sit between posts.
 mate('body','sill','wallSeat',[2,2,11],cuts)
 mate('frame','sill','cornerFoot',[3,3,0],cuts)
 mate('panes','body','westWindow',[0,49,22])
 // Datum at the centre of the ridge beam. Both tile heels sit on
 // the deck, at opposite sides of the ridge.
 const H=roofShape.height
 mate('rafters','frame','ridge',[32,48,H(0)-5.4])
 mate('eastTiles','rafters','eastBed',[33,48,H(1)])
 mate('westTiles','rafters','westBed',[31,48,H(1)])
 if(layout.moss!==null)
  mate('moss','eastTiles','ridgeMoss',[32,21,H(0)-roofShape.drop(-27,0)],{seed:layout.moss})
 // A gable entrance needs extra clearance for the porch beneath the ring.
 attach('southRound','round','frame','southGable',[32,96,front?62:55])
 attach('northRound','round','frame','northGable',[32,0,55],zero,{turn:2})
 const turn=front?1:0
 const [x,y]=front?[32,96]:[64,entrance]
 attach('door','door','frame','threshold',[x,y,0],zero,{turn})
 kit.pin('door','approach',[12,0,0])
 if(deep){
  // The jetty canopy runs from y=-47 to +1. Centre it on the entrance.
  // Its two cross beams span x=0…29 at local height 3. Each post bears
  // under a beam with its 17.8-unit cap exactly at world height 36.
  attach('porch','jettyAwning','frame','porchLedger',[x,y,33],[0,-23,0],{turn})
  for(const [id,u] of [['leftPost',-43],['rightPost',-3]])
   attach(id,'yardPost','porch',id,[25,u,3],[0,0,17.8],{scale:[.78,.78,36/17.8]})
  attach('porchLamp','lantern','porch','lampHook',[24,-36,4],[0,0,14],{scale:[.72,.72,.72]})
 }else{
  // h_awning and h_door both measure upward from the threshold.
  attach('awning','awning','frame','doorLintel',[x,y,36],[0,0,36],{turn})
 }
 // A scaled chimney seats inside the west slope. Only the vertical axis
 // changes. Smoke follows the actual shaft, including its cap height.
 attach('flue','flue','westTiles','flueSeat',[flueX,flueY,flueBase],zero,{scale:[1,1,flueScale]})
 attach('smoke','smoke','flue','outlet',[...flueOffset,layout.outlet],[...flueOffset,0])
 for(const [i,[vx,vy,vz,seed]] of vines.entries()){
  const id='vine'+i
  attach(id,'vine',vx<32?'westTiles':'eastTiles',id,[vx,vy,vz],zero,{seed})
 }
 if(shedX!==null){
  // The shed opens toward +X. Its +Y roof edge is 24 from its origin.
  attach('shed','shed','sill','woodStore',[shedX,layout.shedGap,0],[0,24,0],
   {group:layout.original?'柴棚':home})
 }
 if(!layout.original){
  // The spare face receives a window instead of a second entrance.
  if(front)attach('eastPanes','panes','body','eastWindow',[64,47,22],[0,49,22],{turn:2})
  else attach('shutters','warehouseWindow','body','lowerGable',[32,96,15],zero,{scale:[1,1,.76]})
 }
}

// The original 005 cabin block, from h_sill through h_shed. The smoke inlet
// intentionally sits 0.28 below the cap, matching the old packed layout.
export function cabinHouse(kit){
 assemble(kit,{
  original:true,front:false,deep:false,entrance:50,moss:0,
  flueX:20,flueY:30,flueBase:84,flueScale:.87,outlet:38/.87,
  vines:[[42,102,3],[39,102,11],[18,102,1],[30,-6,5]]
   .map(([x,y,s])=>[x,y,roof(x-32),s]),
  shedX:37,shedGap:0
 })
}

// A deterministic free-standing house assembled from the same catalogue.
// Choose either the long wall or gable as the entrance. Vary the porch,
// flue, weathering and wood store independently, retaining structural fits.
export function buildHouse(kit,seed=0){
 const n=Number(seed)>>>0
 // Spread neighbouring editor seeds before the first placement choice.
 let state=Math.imul(n^0x3485c19b,0x9e3779b1)>>>0
 state^=state>>>16
 const choose=limit=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*limit)}
 const front=!!(n&1),deep=!(n&2)
 const flueX=17+choose(6),flueY=24+choose(49)
 // The low edge of the 14-unit shaft penetrates the roof by two units.
 const flueBase=tileZ(flueX-7)-2
 const vines=[]
 for(const [x,y] of [[10+choose(6),101.5],[49+choose(6),101.5],[21+choose(23),-5.5]])
  if(choose(4))vines.push([x,y,tileZ(x),choose(13)])
 assemble(kit,{
  front,deep,entrance:deep?51:48+choose(6),
  flueX,flueY,flueBase,flueScale:.97+choose(14)/100,outlet:44,
  moss:choose(4)?choose(10000):null,vines,
  shedX:choose(3)?9+choose(29):null,shedGap:-3
 })
}
