import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const js=['core','rooms','path','placement','plan','arrange']
  .map(name=>readFileSync(new URL('./buildings/'+name+'.js',import.meta.url),'utf8')).join('\n')
function scene(){
  return runInNewContext(js+'\n;({sites,street,door,projectModel,cameraTurn,walkable,visibleStep,route,'+
    'navigationMasks,placementIssue,layoutIssue,packPlan,parsePlan,parseShare,shareURL})',{atob,location:{origin:'https://example.org',pathname:'/buildings/'}})
}

test('all ten entrances and footprints match the renderer through four quarter turns',()=>{
  const {sites,street,projectModel,cameraTurn}=scene()
  assert.equal(sites.length,10)
  for(const s of sites)for(s.turn=0;s.turn<4;s.turn++){
    const {V}=projectModel({faces:[],lights:[]},{
      w:1,h:1,ox:s.x,oy:s.y,s:s.scale,flip:s.flip,turn:cameraTurn(s)
    })
    for(const [x,z] of [[s.dx,s.dz],[s.a,s.b],[-s.a,s.b]]){
      const [u,v]=street(s,x,z),[a,b]=V([x,0,z])
      assert(Math.hypot(u-a,v-b)<1e-7,s.id+' turn '+s.turn)
    }
  }
})

test('rotating a rectangular stall also turns its solid sides and open approach',()=>{
  const {sites,street,walkable,visibleStep,door,navigationMasks}=scene()
  const s=sites.find(s=>s.id==='trade')
  Object.assign(s,{x:810,y:890})
  for(s.turn=0;s.turn<4;s.turn++){
    navigationMasks.delete(sites)
    const point=(x,z)=>street(s,x,z)
    assert(!walkable(...point(44,0)))
    assert(walkable(...point(0,44)))
    assert(!visibleStep(point(44,-42),point(44,42)))
    assert(visibleStep(point(-58,44),point(58,44)))
    assert.deepEqual(door(s),point(s.dx,s.dz))
  }
})

test('overlaps, water, the bridge, the fountain and the farm exit reject a drop',()=>{
  const {sites,placementIssue}=scene()
  const s=sites.find(s=>s.id==='trade')
  for(const [x,y] of [[429,288],[2300,475],[2250,696],[1156,680],[1120,1500]]){
    Object.assign(s,{x,y})
    assert(placementIssue(s),'unexpectedly accepted '+[x,y])
  }
})

test('moving a stall preserves a path from the plaza to every door',()=>{
  const {sites,layoutIssue,route,door,walkable,visibleStep,navigationMasks}=scene()
  assert.equal(layoutIssue(),'')
  const s=sites.find(s=>s.id==='trade'),origin=[s.x,s.y]
  Object.assign(s,{x:810,y:890,turn:1})
  navigationMasks.delete(sites)
  assert.equal(layoutIssue(),'')
  assert(walkable(...origin))
  for(const site of sites){
    const end=door(site)
    let p=[1110,925]
    for(const q of route(p,end)){
      assert(walkable(...q)&&visibleStep(p,q),site.id+' blocked')
      p=q
    }
    assert.deepEqual(p,end,site.id+' unreachable')
  }
})

test('layout JSON restores positions and turns by id and rejects malformed plans',()=>{
  const {sites,packPlan,parsePlan}=scene()
  Object.assign(sites.find(s=>s.id==='trade'),{x:810,y:890,turn:1})
  const plan=packPlan(),rows=plan.buildings
  assert.equal(plan.version,1)
  const saved=JSON.parse(JSON.stringify(plan))
  saved.buildings.reverse()
  Object.assign(saved.buildings[0],{scale:12,name:'untrusted'})
  assert.deepEqual(parsePlan(saved),rows)
  assert.throws(()=>parsePlan({...plan,version:2}))
  assert.throws(()=>parsePlan({...plan,buildings:rows.slice(1)}))
  for(const change of [{id:'unknown'},{id:rows[1].id},{x:NaN},{y:'890'},{turn:4},{turn:.5}]){
    const buildings=[{...rows[0],...change},...rows.slice(1)]
    assert.throws(()=>parsePlan({...plan,buildings}))
  }
})

test('shared links preserve all orientations without applying untrusted settings',()=>{
  const {sites,packPlan,parsePlan,parseShare,shareURL}=scene()
  sites.forEach((s,index)=>s.turn=index%4)
  const fragment=shareURL().split('#layout/')[1]
  assert.deepEqual(parsePlan(parseShare(fragment)),packPlan().buildings)
  assert.throws(()=>parseShare('trade.810.890.4'))
  assert.throws(()=>parsePlan(parseShare('trade.810.890.1')))
  assert.throws(()=>parseShare('a'.repeat(800)))
})
