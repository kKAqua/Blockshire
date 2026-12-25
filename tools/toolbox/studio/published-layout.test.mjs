import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const file='BlockShire-Plaza-Layout.json'
const read=name=>readFileSync(new URL('./buildings/'+name,import.meta.url),'utf8')
const published=JSON.parse(read(file))
const scripts=['core','rooms','path','plan','placement','paving','scenery','arrange']
  .map(name=>read(name+'.js')).join('\n')

async function editor(doc=published){
  const controls={},downloads=[],requests=[],writes=[]
  const localStorage={getItem:()=>null,setItem:(...args)=>writes.push(args)}
  const el=id=>controls[id]??={children:[],classList:{toggle(){}},setAttribute(){}}
  const ctx={atob,Blob,localStorage,el,display:{addEventListener(){}},addEventListener(){},
    document:{body:{classList:{remove(){}}},createElement:()=>({getContext:()=>({translate(){},fillRect(){},clearRect(){}})})},
    fetch:async url=>{requests.push(url);return {ok:true,json:async()=>doc}},
    download:(blob,name)=>downloads.push({blob,name}),notify(){},bindPalette(){},finishAngle(){},
    selectMode(){},renderTools(){}}
  el('catalog').querySelector=()=>null
  const api=runInNewContext(scripts+`
    const facades=[...sites],lots=new Map(); let walkLayer
    renderSite=(site,mode,turn)=>({turn,ox:0,oy:0})
    preparePaving()
    ;({initialPlan,loadPublishedPlan,loadPlan,packPlan,checkPlan,bindPlan,planUndo,edit})`,ctx)
  await api.loadPublishedPlan()
  assert.deepEqual(requests,[file+'?v=published2'])
  api.bindPlan()
  return {...api,controls,downloads,writes,plan:()=>structuredClone(api.packPlan()),
    save:doc=>{localStorage.getItem=()=>JSON.stringify(doc)}}
}

test('published preview uses the validated file, preserving even a one-tile local edit',async()=>{
  const e=await editor()
  e.loadPlan()
  assert.deepEqual(e.plan(),published)
  assert.equal(e.checkPlan(),'')
  const draft=structuredClone(e.initialPlan)
  draft.paving=[published.paving.at(-1)]
  e.save(draft)
  e.loadPlan()
  assert.deepEqual(e.plan(),draft)
  e.loadPlan(true)
  assert.deepEqual(e.plan(),published)
  e.loadPlan()
  assert.deepEqual(e.plan(),draft)
  assert.deepEqual(e.writes,[])
})

test('untouched legacy saves follow publication, custom v1 lots still migrate',async()=>{
  const e=await editor()
  const old={version:1,buildings:e.initialPlan.buildings.map(({id,x,y,angle})=>({id,x,y,turn:angle/90}))}
  for(const doc of [old,e.initialPlan]){
    e.save(doc)
    e.loadPlan()
    assert.deepEqual(e.plan(),published)
  }
  old.buildings.find(b=>b.id==='trade').turn=1
  e.save(old)
  e.loadPlan()
  assert.equal(e.plan().buildings.find(b=>b.id==='trade').angle,90)
  assert.equal(e.checkPlan(),'')
  assert.deepEqual(e.writes,[])
})

test('reset restores the published plaza, undo and both JSON exports preserve the current draft',async()=>{
  const e=await editor()
  const draft=structuredClone(published)
  draft.paving=[]
  e.save(draft)
  e.loadPlan()
  e.controls.exportPlan.onclick()
  e.controls.original.onclick()
  assert.deepEqual(e.plan(),published)
  e.planUndo()
  assert.deepEqual(e.plan(),draft)
  e.controls.resetPlan.onclick()
  assert.deepEqual(e.plan(),published)
  e.controls.writePlan.onclick()
  assert.equal(e.downloads.length,2)
  for(const [i,{blob,name}] of e.downloads.entries()){
    assert.equal(name,file)
    assert.equal(blob.type,'application/json')
    assert.deepEqual(JSON.parse(await blob.text()),[draft,published][i])
  }
  assert.deepEqual(e.writes,[])
})

test('a broken draft falls back to publication, an invalid publication to the base scene',async()=>{
  const e=await editor()
  e.save({...published,buildings:[]})
  e.loadPlan()
  assert.deepEqual(e.plan(),published)
  assert(e.edit.warning)
  const broken=structuredClone(published)
  broken.buildings[0].x=0
  const fallback=await editor(broken)
  fallback.loadPlan()
  assert.deepEqual(fallback.plan(),structuredClone(fallback.initialPlan))
  assert(fallback.edit.warning)
})
