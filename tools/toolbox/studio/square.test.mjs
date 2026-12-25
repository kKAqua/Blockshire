import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const js=['core','rooms','path','plan','placement','paving','scenery','arrange']
  .map(name=>readFileSync(new URL('./buildings/'+name+'.js',import.meta.url),'utf8')).join('\n')
function editor(){
  const context={Math,atob,location:{origin:'https://example.org',pathname:'/studio/buildings/'},
    document:{createElement:()=>({getContext:()=>({translate(){},fillRect(){},clearRect(){}})})}}
  return runInNewContext(js+`
    const facades=[...sites];let walkLayer
    preparePaving()
    ;({sites,scenery,street,placementIssue,townObstacles,sceneryIssue,featureIssue,packPlan,installPlan,
       shareURL,parseShare,checkPlan,feature,walkable,syncObstacles,strokePaving,snapFeature,initialPlan})`,context)
}

test('the starting square accommodates all bearings including their door approaches',()=>{
  const e=editor()
  assert.equal(e.checkPlan(),'')
  for(const s of e.sites){
    for(let angle=0;angle<360;angle++){
      s.turn=angle/90
      assert.equal(e.placementIssue(s),'',s.id+' '+angle)
      const [a,b]=e.street(s,s.dx,s.dz)
      for(const [x,y,w,h] of e.townObstacles)assert(Math.hypot((x-a)/(w+4),(y-b)/(h+2))>=1)
    }
    s.turn=0
  }
})

test('a single shared layout carries the degrees, a moved fountain, extra tree and paving',()=>{
  const e=editor()
  e.sites.find(s=>s.id==='trade').turn=37/90
  const pool=e.scenery.find(s=>s.kind==='pool')
  pool.x=1023;pool.y=637
  e.scenery.push(e.feature('oak',659,722))
  e.syncObstacles()
  assert(e.strokePaving([820,865],[1400,938],45,'pave'))
  assert.equal(e.checkPlan(),'')
  const expected=e.packPlan(),hash=e.shareURL().split('#layout/')[1]
  assert.equal(expected.version,2)
  assert(expected.paving.length>0)
  assert(!e.walkable(659,722))
  assert(e.walkable(1350,680))
  e.installPlan(e.initialPlan)
  assert(e.walkable(659,722))
  assert(!e.walkable(1350,680))
  e.installPlan(e.parseShare(hash))
  assert.deepEqual(e.packPlan(),expected)
  assert.equal(e.checkPlan(),'')
})

test('old quarter turns migrate and impossible plans never replace the current board',()=>{
  const e=editor(),old={version:1,buildings:e.sites.map(({x,y,id})=>({id,x,y,turn:1}))}
  e.installPlan(old)
  const expected=e.packPlan()
  assert(expected.buildings.every(s=>s.angle===90))
  assert.equal(e.checkPlan(),'')
  for(const patch of [doc=>doc.scenery.shift(),doc=>doc.scenery.push(doc.scenery[0]),
      doc=>doc.scenery[2].kind='unknown',doc=>doc.scenery[8].x=Infinity,
      doc=>doc.buildings[1].angle=360,doc=>doc.buildings[0].angle=.5,doc=>doc.paving=[-1]]){
    const doc=structuredClone(expected)
    patch(doc)
    assert.throws(()=>e.installPlan(doc))
    assert.deepEqual(e.packPlan(),expected)
  }
  assert(e.featureIssue(e.feature('tree',2300,550)))
  assert(e.featureIssue(e.feature('bench',1110,925)))
  assert(e.featureIssue(e.feature('lamp',1156,680)))
  assert(e.featureIssue(e.feature('tree',429,288)))
  assert.deepEqual(Array.from(e.snapFeature(e.feature('fence',0,0),1281,267)),[1283,266])
})
