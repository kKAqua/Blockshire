import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createPlazaStorage} from './plaza-storage.mjs'
import {previewPlaza} from '../../../../frontend/ver-005/game/world/index.mjs'
import {bindRiverMarket} from '../../../../frontend/ver-005/game/world/river-market.mjs'

const read=name=>readFileSync(new URL('../../../toolbox/studio/buildings/'+name,import.meta.url),'utf8')
const published=JSON.parse(read('BlockShire-Plaza-Layout.json'))
const studio=['rooms','path','plan','placement','paving','scenery','palette','arrange']
  .map(name=>read(name+'.js')).join('\n')

// Exercise the real editing, import, collision and routing code without
// drawing thumbnails or updating DOM controls. Every load is a fresh realm.
function open(plan){
  return runInNewContext(studio+`
    const facades=[...sites],clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
    let walkLayer
    ensureLot=updatePlanPanel=()=>{}
    installPlan(plan)
    ;({sites,scenery,door,can:walkable,route,plazaEntry,
      clear:(x,y,u,v)=>walkable(u,v)&&visibleStep([x,y],[u,v]),
      nearest:(x,y)=>walkable(x,y)?[x,y]:route(plazaEntry,[x,y]).at(-1),
      pick:(x,y)=>[...sites,...scenery].find(s=>s.x===x&&s.y===y),
      shiftLot,strokePaving,checkPlan,importPlan,
      save:()=>JSON.stringify(packPlan()),
      shared:()=>JSON.stringify(parseShare(shareURL().split('#layout/')[1]))})
  `,{plan:structuredClone(plan),atob,location:{origin:'https://example.test',pathname:'/Blockshire/editor/005/'}})
}

function verifyMarket(map){
  const market=bindRiverMarket(map)
  const services={tavern:'inn',forge:'forge',fishery:'fishery',tailor:'tailor',furnisher:'furnisher',
    produce:'seeds',trade:'trade',camp:'camp',smithyard:'smith'}
  function reachable(destination){
    const end=market.route(map.plazaEntry,destination).at(-1)
    assert.ok(end&&Math.hypot(end[0]-destination[0],end[1]-destination[1])<.01,'blocked '+destination)
  }
  for(const site of market.sites){
    const [x,y]=market.door(site)
    reachable([x,y])
    assert.ok(!market.can(site.x,site.y),site.id)
    if(site.id==='shed')continue
    assert.equal(market.target(site.x,site.y,[]),services[site.id])
    assert.equal(market.closest({x,y}),services[site.id])
  }
  for(const [kind,id] of Object.entries({pool:'wish',board:'news',bin:'discard',sign:'home'})){
    const {x,y}=market.scenery.find(s=>s.kind===kind)
    assert.equal(market.target(x,y,[]),id)
  }
  for(const entry of ['north','south','bridge','east','west','news','workshop'])reachable(market.arrival(entry))
  return market
}

test('River Market round trips every published building, feature and road edit through files and links',()=>{
  const map=open(published)
  // Paving is a delta from the surveyed roads, not a count of visible slabs.
  assert.deepEqual([published.buildings.length,published.scenery.length,published.paving.length],[10,78,843])
  assert.equal(map.checkPlan(),'')
  assert.deepEqual(JSON.parse(map.save()),published)
  assert.deepEqual(JSON.parse(map.shared()),published)
  verifyMarket(map)
})

test('005 saves and previews an edited copy without touching the 004 draft',async t=>{
  const key='blockshire.studio.plaza.004.1',original=JSON.stringify(published)
  const data=new Map([[key,original]])
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const location={pathname:'/Blockshire/editor/005/play/editor.html',search:'?plaza=1&previewLayout=1'}
  for(const [name,value] of Object.entries({location,localStorage})){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name)
    t.after(()=>{
      if(descriptor)Object.defineProperty(globalThis,name,descriptor)
      else delete globalThis[name]
    })
    Object.defineProperty(globalThis,name,{configurable:true,value})
  }
  const storage=createPlazaStorage(localStorage)
  assert.equal(storage.read(),null)
  const map=open(storage.legacy())
  const forge=map.sites.find(s=>s.id==='forge'),board=map.scenery.find(s=>s.kind==='board')
  const [oldX,oldY]=map.door(forge)
  map.shiftLot(forge,forge.x+8,forge.y,false)
  map.shiftLot(board,board.x-8,board.y,false)
  const stone=[22*37+18,19*19] // staggered row 19, column 22
  assert.equal(map.strokePaving(stone,stone,18,'erase'),true)
  assert.equal(map.checkPlan(),'')
  const expected=structuredClone(published)
  expected.buildings.find(s=>s.id==='forge').x+=8
  expected.scenery.find(s=>s.kind==='board').x-=8
  expected.paving=expected.paving.filter(id=>id!==1922)
  const saved=JSON.parse(map.save())
  assert.deepEqual(saved,expected)
  await storage.saveLocked(saved)
  assert.equal(data.get(key),original)
  assert.equal(storage.backup('004'),original)
  assert.deepEqual(createPlazaStorage(localStorage).read(),expected)
  const preview=previewPlaza()
  assert.deepEqual(preview,expected)
  const restored=open(preview)
  assert.deepEqual(JSON.parse(restored.shared()),expected)
  const market=verifyMarket(restored)
  assert.deepEqual(market.spots.forge.slice(0,2),[oldX+8,oldY])
  assert.equal(market.objects.news.x,board.x)
  assert.equal(restored.strokePaving(stone,stone,18,'pave'),true)
  assert.deepEqual(JSON.parse(restored.save()).paving,published.paving)
})

test('legacy quarter turns and unordered building rows migrate to degrees by site ID',()=>{
  const buildings=published.buildings.map(({id,x,y,angle})=>({id,x,y,turn:angle/90})).reverse()
  const map=open({version:1,buildings})
  assert.equal(map.checkPlan(),'')
  const migrated=JSON.parse(map.save())
  assert.equal(migrated.version,2)
  assert.deepEqual(migrated.buildings,published.buildings)
  assert.deepEqual(JSON.parse(open(migrated).save()),migrated)
})

test('invalid imports roll back the active draft, including collisions and navigation',()=>{
  const map=open(published)
  const forge=map.sites.find(s=>s.id==='forge')
  map.shiftLot(forge,forge.x+8,forge.y,false)
  const before=map.save()
  function reject(change,reason){
    const plan=structuredClone(published)
    change(plan)
    assert.throws(()=>map.importPlan(plan),reason)
    assert.equal(map.save(),before)
  }
  reject(p=>{
    const {x,y}=p.buildings.find(s=>s.id==='tavern')
    Object.assign(p.buildings.find(s=>s.id==='forge'),{x,y})
  },/太近/)
  reject(p=>p.buildings[1].id=p.buildings[0].id,/布局格式错误/)
  reject(p=>p.scenery=p.scenery.filter(s=>s.kind!=='board'),/布局格式错误/)
  reject(p=>Object.assign(p.scenery.find(s=>s.kind==='board'),{x:1110,y:925}),/广场落脚点/)
  reject(p=>p.paving.push(p.paving[0]),/石板路数据无效/)
  assert.equal(map.checkPlan(),'')
  verifyMarket(map)
})
