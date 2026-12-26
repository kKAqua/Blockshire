import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {buildRiverStreet} from '../../../scripts/river-street.mjs'
import {bindRiverMarket} from '../game/world/river-market.mjs'
import {streetCanopies} from '../game/world/street-scene.mjs'

const read=file=>readFileSync(new URL('../../../tools/toolbox/studio/buildings/'+file,import.meta.url))
const plan=JSON.parse(read('BlockShire-Plaza-Layout.json'))

test('release contains the published layout, ground and atlas in the sandbox without Studio storage',()=>{
  const files={}
  buildRiverStreet((key,content)=>files[key]=content)
  const bundle=files['world/river-street.js']
  assert(bundle.includes(JSON.stringify(plan)))
  assert(!bundle.includes('localStorage'))
  assert(bundle.includes(read('scenery.webp').toString('base64')))
  assert(bundle.includes(streetCanopies.toString()))
  for(const file of ['ground.webp','rail.png'])assert.deepEqual(files['world/'+file],read(file))
  assert.match(files['world/scene.html'],/data-street="river-street\.js\?v=[a-f0-9]{16}"/)
  assert.match(files['world/index.mjs'],/scene\.html\?v=[a-f0-9]{16}/)
})

test('market oaks change once per atlas orientation while evergreens, shrubs, berries and furniture stay unchanged',()=>{
  let season=1
  const calls=[],world={season:()=>season,foliage(source,kind,season){
    calls.push([source,kind,season])
    return source+'-'+season
  }}
  const atlas=runInNewContext(read('scenery-atlas.js')+'\nsceneryAtlas')
  assert.ok(plan.scenery.some(s=>s.kind==='tree'))
  assert.ok(plan.scenery.some(s=>s.kind==='oak'))
  assert.notDeepEqual(atlas.tree.slice(0,4),atlas.oak.slice(0,4))
  const art=s=>s.kind==='oak'||s.kind==='tree'?s.kind+s.face:s.kind||s.id
  const oakArt=[...new Set(plan.scenery.filter(s=>s.kind==='oak').map(art))]
  const layers=[...plan.scenery,...plan.buildings,{kind:'bush',x:275,y:345}]
    .map(s=>({s,lot:{canvas:art(s),left:s.x,top:s.y}}))
  const original=structuredClone(layers)
  const display=streetCanopies('ground',layers,true,world)
  assert.equal(display(),'ground')
  assert.equal(calls.length,0)
  for(season of [0,2,3]){
    calls.length=0
    for(let frame=0;frame<30;frame++)assert.equal(display(),'ground-'+season)
    const expected=[['ground','plaza',season],...oakArt.map(source=>[source,'tree',season])]
    for(const {s,lot} of layers){
      assert.equal(lot.canvas,s.kind==='oak'?art(s)+'-'+season:art(s))
    }
    assert.deepEqual(calls,expected)
  }
  season=1
  assert.equal(display(),'ground')
  assert.deepEqual(layers,original)
  season=3
  calls.length=0
  const fallback=streetCanopies('display-only',layers,false,world)
  assert.equal(fallback(),'display-only')
  assert.deepEqual(calls,oakArt.map(source=>[source,'tree',season]))
})

test('services, keyboard and deep links follow the actual site transforms across both banks',()=>{
  const src=['rooms','path','plan','placement','paving','scenery'].map(file=>read(file+'.js')).join('\n')
  const map=runInNewContext(src+`
    parsePlan(plan).forEach((item,i)=>Object.assign(sites[i],item))
    scenery.splice(0,scenery.length,...readScenery(plan.scenery))
    applyPaving(plan.paving)
    syncObstacles()
    ;({sites,scenery,door,can:walkable,route,clear:(x,y,u,v)=>walkable(u,v)&&visibleStep([x,y],[u,v]),
       nearest:(x,y)=>walkable(x,y)?[x,y]:route(plazaEntry,[x,y]).at(-1),
       pick:(x,y)=>[...sites,...scenery].find(s=>s.x===x&&s.y===y)})`,{plan,atob})
  const m=bindRiverMarket(map)
  const spawn=[1110,925]
  function check(path){
    const at=m.route(spawn,path).at(-1)
    assert(at&&Math.hypot(at[0]-path[0],at[1]-path[1])<.01,'unreachable '+path)
  }
  for(const s of m.sites){
    const [x,y]=m.door(s)
    check([x,y])
    assert(!m.can(s.x,s.y))
    if(s.id==='shed')continue
    const id=m.target(s.x,s.y,[])
    assert.deepEqual(m.spots[id].slice(0,2),[x,y])
    assert.equal(m.closest({x,y}),id)
    assert(!m.nearBin({x,y})&&!m.nextTo({x,y}))
  }
  for(const [entry,id] of Object.entries({workshop:'forge',counter:'smith',stalls:'seeds',news:'news',
    tailor:'tailor',furnisher:'furnisher',trade:'trade',camp:'camp',fishery:'fishery'})){
    const [x,y]=m.arrival(entry)
    check([x,y])
    assert.equal(m.closest({x,y}),id)
  }
  for(const entry of ['east','west','north','south','benches','bridge','riverfront','woodpath'])check(m.arrival(entry))
  // Taps on the timber door and the open lane have the same visible approach.
  const north=m.arrival('north')
  assert.deepEqual([...north],[1352,345])
  for(const [x,y] of [[1430,330],[1352,345],[1370,360]]){
    assert.equal(m.target(x,y,[]),'home')
    assert.deepEqual([...m.gate(x,y)],[...north])
  }
  for(const from of [m.arrival('benches'),...m.sites.map(s=>m.door(s)),[1630,620]]){
    assert.deepEqual([...m.route(from,north).at(-1)],[...north])
  }
  const atGate={x:north[0],y:north[1]}
  assert.equal(m.closest(atGate),'home')
  assert.equal(m.farmFacing(atGate),'back')
  assert(!m.crossedNorth(atGate))
  assert(m.crossedNorth({x:1352,y:337}))
  assert(!m.crossedNorth({x:1430,y:318}))
  assert(!m.northLane({x:1376,y:337}))
  assert.notEqual(m.closest({x:1430,y:330}),'home')
  assert.equal(m.farmFacing({x:1120,y:1490}),'front')
  assert.equal(m.farmFacing(m.objects.home),'left')
  for(const [kind,id] of Object.entries({pool:'wish',board:'news',sign:'home',bin:'discard'})){
    const {x,y}=m.scenery.find(s=>s.kind===kind)
    assert.equal(m.target(x,y,[]),id)
  }
  assert(m.nearBin(m.objects.discard))
  assert(!m.nearBin({x:1510,y:854}))
  const locals=['seeds','trade','camp'].map(id=>[id,{size:68}])
  m.setHosts(locals,()=>true)
  for(const [id,{x,y}] of locals){
    assert(m.can(x,y))
    assert.equal(m.target(x,y,locals),id)
  }
})

test('only explicit editor previews can read local placement, without copying unrelated data',async t=>{
  const {previewPlaza}=await import('../game/world/index.mjs')
  const location={pathname:'/Blockshire/ver-004/play/',search:'?previewLayout=1'}
  let raw=JSON.stringify({...plan,unrelated:123}),reads=0
  for(const [key,value] of Object.entries({location,localStorage:{getItem(k){
    reads++
    assert.equal(k,'blockshire.studio.plaza.004.1')
    return raw
  }}})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]})
    Object.defineProperty(globalThis,key,{value,configurable:true})
  }
  assert.equal(previewPlaza(),undefined)
  location.pathname+='editor.html'
  location.search='?plaza=1'
  assert.equal(previewPlaza(),undefined)
  assert.equal(reads,0)
  location.search+='&previewLayout=1'
  assert.deepEqual(previewPlaza(),plan)
  for(raw of [null,'not json',' '.repeat(120001),JSON.stringify({...plan,version:1}),JSON.stringify({...plan,buildings:[]})]){
    assert.deepEqual(previewPlaza(),{})
  }
})
