import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'

const plans = ['../game/', '../ver-004/play/'].map(prefix=>new URL(prefix+'room-plans.mjs',import.meta.url)).find(existsSync)
const engine = ['../engine/', '../../ver-002/engine/'].map(prefix=>new URL(prefix+'src/estate/',import.meta.url)).find(existsSync)
const {ROOM_PLANS, PORTALS} = await import(plans.href)
const {objects,basics,footprint} = await import(new URL('furniture.mjs',plans))
const {homes} = await import(new URL('rooms.mjs',engine))
const {roomLeft,roomUnit} = await import(new URL('layout.mjs',engine))
const {routePlanner,walkable} = await import(new URL('geometry.mjs',engine))

const pixel = ([x,y])=>[roomLeft+x*roomUnit,y*roomUnit]
const editorPoint = ({x,y})=>[Math.round((x-roomLeft)/roomUnit),Math.round(y/roomUnit)]

for(const furnished of [false,true])test((furnished?'Starter':'Empty')+' layout keeps every exit reachable from all landings',()=>{
  const sheets=homes.flat().map(room=>room.sheet).sort()
  assert.equal(sheets.length,9)
  assert.deepEqual(Object.keys(ROOM_PLANS).sort(),sheets)
  assert.deepEqual(Object.keys(PORTALS).sort(),sheets)

  homes.forEach((rooms,house)=>rooms.forEach((r,room)=>{
    const {sheet,spawn,paths,walk,block}=r
    const plan=ROOM_PLANS[sheet]
    const anchors=[spawn,...paths.flatMap(p=>[p.at,p.landing])]
    assert.deepEqual(PORTALS[sheet],anchors.map(editorPoint),sheet)
    try{
      r.walk=plan.walk.map(pixel)
      const items=furnished?objects(basics(house),house).filter(p=>p.room===room):[]
      r.block=[...plan.block,...items.map(footprint).filter(Boolean)].map(poly=>poly.map(pixel))
      const state={house,room,indoor:true}
      const valid=walkable(state),route=routePlanner(state,valid)
      for(const p of anchors)assert.ok(valid(p.x,p.y),sheet+' blocked at '+editorPoint(p))
      for(const from of [spawn,...paths.map(p=>p.landing)])for(const {at} of paths){
        const waypoints=route(from,at)
        assert.deepEqual(waypoints.at(-1),at,sheet+' unreachable from '+editorPoint(from)+' to '+editorPoint(at))
      }
    }finally{
      r.walk=walk
      r.block=block
    }
  }))
})
