import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const names=['core','shops','heritage','smithyard','stalls','rooms','inn','workshops','path']
const src=names.map(f=>readFileSync(new URL('./buildings/'+f+'.js',import.meta.url),'utf8')).join('\n')
const {sites,route,door,siteModel,walkable,visibleStep,maidPose,tavernAtlas,roomPlan}=runInNewContext(
  src+'\n;({sites,route,door,siteModel,walkable,visibleStep,maidPose,tavernAtlas,roomPlan})',{atob,Math})
function check(a,b,room=null){
  assert(walkable(...a,room),'unwalkable origin '+a)
  assert(walkable(...b,room),'unwalkable destination '+b)
  let prev=a
  for(const next of route(a,b,room)){
    assert(visibleStep(prev,next,room),'path intersects furniture or scenery')
    assert(walkable(...next,room))
    prev=next
  }
  assert(Math.hypot(prev[0]-b[0],prev[1]-b[1])<.001,'missed destination '+b)
}
test('all ten entrances connect across the bridge',()=>{
  assert.equal(sites.length,10)
  for(const s of sites){
    assert(!walkable(s.x,s.y))
    check([1110,925],door(s))
    for(const other of sites)if(other!==s)check(door(s),door(other))
  }
  assert(!walkable(1156,680))
  assert(!walkable(2250,609))
  assert(walkable(2250,696))
})
test('all five upstairs rooms have beds, stairs and a free landing at every rotation',()=>{
  assert.equal(sites.filter(s=>!s.small).length,5)
  for(const s of sites.filter(s=>!s.small))for(let turn=0;turn<4;turn++){
    for(const mode of ['ground','upper']){
      const r=siteModel(s,mode,turn)
      assert.equal(r.maid,s.id==='tavern'&&mode==='ground')
      assert.equal(r.parts.filter(p=>p.type==='bed').length,+r.upper)
      const entry=r.upper?roomPlan.top:roomPlan.entry
      const service=r.upper?[0,0]:r.maid?[-110,-5]:['tailor','furnisher'].includes(s.id)?[-28,5]:[-4,5]
      const landing=roomPlan.bottom
      check(entry,landing,r);check(landing,entry,r)
      check(entry,service,r);check(service,landing,r);check(landing,service,r)
    }
  }
})
test('every building separates into finite components',()=>{
  for(const s of sites){
    const model=siteModel(s,'exploded',0)
    const layers=new Set()
    for(const [polygon,,,group] of model.faces){
      layers.add(group)
      for(const p of polygon)assert(p.every(Number.isFinite))
    }
    for(const key of s.small?['deck','frame','roof']:['deck','frame','upper','roof'])assert(layers.has(key),s.id+' lacks '+key)
  }
})
test('original nine-frame tavern character and held poses',()=>{
  assert.equal(tavernAtlas().length,243*47*4)
  assert.equal(maidPose(0),0)
  assert.equal(maidPose(80/60),8)
  assert.equal(maidPose(210/60),0)
})
