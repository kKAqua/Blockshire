import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import {releaseTag} from '../scripts/deploy-core.mjs'
import {draftPreview} from './model.mjs'
import {worldChange,applyWorld} from './world.mjs'
import {operatingSnapshot,operatingDiff,restoreOperating,publishOperating,checkOperating} from './workspace.mjs'

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const data={plan:JSON.parse(read('../config/genesis.dashboard.json')),
  rows:JSON.parse(read('./catalog.json')).map(([collection,id,category,name,zh])=>({collection,id,category,name,zh}))}

// Exercise the same bridge as Dashboard, Editor and Studio with a shared
// in-memory record store. No browser storage or wallet account is required.
async function open(tool,rows){
  const indexedDB={open(){
    const op={result:{transaction(){
      const tx={abort(){tx.onabort()},objectStore:()=>({
        getAll:()=>({result:[...rows.values()]}),
        get(id){
          const req={result:rows.get(id)}
          queueMicrotask(()=>req.onsuccess())
          return req
        },
        put:row=>rows.set(row.id,row)
      })}
      queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete()))
      return tx
    }}}
    queueMicrotask(()=>op.onsuccess())
    return op
  }}
  const window={BS_CATALOG:[]}
  const document={addEventListener(){},currentScript:{src:'https://example.org/toolbox/bridge.js',
    dataset:{tool,round:releaseTag,bar:'off'}}}
  runInNewContext(read('../../../tools/ver-005/toolbox/bridge.js'),{window,document,indexedDB,structuredClone,
    URL,location:{href:'https://example.org/'},addEventListener(){},console})
  await window.BS.ready
  return window.BS
}

test('all 16 crop windows round-trip through the local toolbox and only affect sandbox rules',async()=>{
  const rows=new Map(),admin=await open('admin',rows),s=draftPreview(data)
  const original=operatingSnapshot(s)
  assert.deepEqual(structuredClone(admin.operatingDefaults().cropCare),original.cropCare)
  const rules=Array.from({length:16},(_,i)=>[1000+i,3500+i,8000+i,(7-i%8)])
  rules.forEach((rule,i)=>applyWorld(s,worldChange(s,'cropCare-'+i,rule)))
  const record=operatingSnapshot(s)
  assert.deepEqual(record.cropCare,rules)
  const changes=operatingDiff(original,record)
  assert.equal(changes.length,16)
  assert.match(changes[15][0],/#3015 .*补水间隔/)
  await publishOperating(admin,s,record,0)
  await assert.rejects(publishOperating(admin,s,record,0),/重新预览/)
  for(const tool of ['studio','editor']){
    const client=await open(tool,rows)
    const copy=client.read('operating',releaseTag)
    assert.deepEqual(copy.cropCare,rules)
    assert.throws(()=>client.saveOperating(copy,1))
    const dest=draftPreview(data),next=restoreOperating(dest,copy)
    assert.equal(next.balanceRevision,'1')
    assert.equal(restoreOperating(next,copy).balanceRevision,'1')
    assert.deepEqual(next.plan.cropTags,rules.map(r=>r[3]))
    assert.deepEqual(operatingDiff(operatingSnapshot(next),record),[])
    assert.deepEqual(operatingSnapshot(dest).cropCare,original.cropCare)
    copy.cropCare[0][0]=5
    assert.equal(next.world['cropCare-0'][0],1000)
    assert.equal(client.read('operating',releaseTag).cropCare[0][0],1000)
  }
})

test('legacy snapshots keep local watering rules and invalid values never partially restore',async()=>{
  const rows=new Map(),admin=await open('admin',rows),s=draftPreview(data)
  const legacy=operatingSnapshot(s)
  delete legacy.cropCare
  await admin.saveOperating(legacy,0)
  applyWorld(s,worldChange(s,'cropCare-0',[1,2,10000,7]))
  const original=structuredClone(s),record=operatingSnapshot(s)
  assert.deepEqual(restoreOperating(s,admin.read('operating',releaseTag)),original)
  assert.throws(()=>restoreOperating({...s,account:'wallet'},record),/断开钱包/)
  const bad=[[0,2,3,0],[1,1,3,0],[1,2,2,0],[1,2,10001,0],[1,2,3,8],[1,2,3,-1],
    [1.5,2,3,0],[1,'2',3,0],[1,2,3],[1,2,3,0,0],null]
  for(const cropCare of [null,record.cropCare.slice(1),Array(16),...bad.map(row=>record.cropCare.with(15,row))]){
    const invalid={...record,cropCare}
    assert.throws(()=>checkOperating(invalid))
    assert.throws(()=>admin.saveOperating(invalid,1))
    assert.throws(()=>restoreOperating(s,invalid))
  }
  assert.deepEqual(s,original)
  assert.equal(admin.version('operating',releaseTag),1)
})

import {previewTicket,syncOperating} from './workspace.mjs'
import {operatingView} from '../../../tools/ver-005/toolbox/assets/operating.mjs'
import {createPractice,act,advance,watchPracticeRules,careTime} from '../../../frontend/ver-005/game/practice.mjs'
import {drawPracticeWater} from '../../../frontend/ver-005/game/practice-water.mjs'
import {productionDefaults,previewRates,readDroughtRate} from '../../../frontend/ver-005/game/production-rules.mjs'

test('Dashboard, Editor and Studio share a queued drought change without touching wallet settlement',async()=>{
  const rows=new Map(),admin=await open('admin',rows),s=draftPreview(data)
  const ticket=previewTicket(admin,s)
  applyWorld(s,worldChange(s,'productionRates-6',[6000,0]))
  assert.equal(await syncOperating(admin,s,ticket),true)
  const studio=await open('studio',rows)
  const view=operatingView(studio,{collection:'Farm',generation:1,id:3000})
  const traits=Object.fromEntries(view.rows.map(r=>[r.trait_type,r.value]))
  assert.equal(traits['缺水后保留 · 当前日'],'75%')
  assert.equal(traits['缺水后保留 · 下一日'],'60%')
  const runtime=createPractice(),editor=await open('editor',rows)
  const detach=watchPracticeRules(runtime,editor,()=>{})
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(previewRates(runtime,899)[6],[7500,0])
  assert.deepEqual(previewRates(runtime,900)[6],[6000,0])
  for(const a of ['claim','fillCan','plant'])act(runtime,a)
  const p=runtime.plots[0],lines=[]
  advance(runtime,900)
  assert.equal(p.damaged,true)
  drawPracticeWater({s:runtime,p,spec:{water:1},care:careTime(p),line:text=>lines.push(text),
    timeline:{},selected:false})
  assert.match(lines.join(' '),/−40%/)
  act(runtime,'water')
  advance(runtime,p.ready-runtime.tick)
  assert.equal(p.mature,true)
  assert.equal(p.units,2)
  detach()
  const prior=studio.read('operating',releaseTag),dest=draftPreview(data)
  const restored=restoreOperating(dest,prior)
  assert.deepEqual(operatingDiff(operatingSnapshot(restored),prior),[])
  assert.equal(previewTicket(admin,dest),null)
  assert.equal(previewTicket(admin,{...s,block:123}),null)
  const next=previewTicket(admin,s)
  await admin.saveOperating(prior,1)
  applyWorld(s,worldChange(s,'productionRates-6',[9000,0]))
  await assert.rejects(syncOperating(admin,s,next),/重新预览/)
  assert.deepEqual(admin.read('operating',releaseTag).production.next[6],[6000,0])
})

test('production checks reject malformed rates and preserve legacy snapshots',async()=>{
  const admin=await open('admin',new Map()),s=draftPreview(data),snap=operatingSnapshot(s)
  const legacy=structuredClone(snap)
  delete legacy.production
  assert.deepEqual(restoreOperating(s,legacy),s)
  const {production}=snap
  for(const change of [{day:-1},{elapsed:900},{revision:'1.5'},{block:'123'},
    {current:production.current.slice(1)},{next:production.next.with(6,[6000,1])},
    {next:production.next.with(6,[10001,0])},{next:production.next.with(0,['10000',0])}]){
    const bad={...snap,production:{...production,...change}}
    assert.throws(()=>restoreOperating(s,bad))
    assert.throws(()=>admin.saveOperating(bad,0))
  }
  const encoded=BigInt(read('../src/WeatherRules.sol').match(/uint256\((0x[0-9a-f]+)\) >>/)[1])
  for(const [i,row] of productionDefaults.entries()){
    const pair=Number((encoded>>BigInt(i*32))&0xffffffffn)
    assert.deepEqual(row,[pair&65535,pair>>>16])
  }
})

test('wallet drought lookup uses maturity day at the very same block tag',async()=>{
  const at={blockTag:16000},calls=[]
  const c={Homestead:{epochBlock:async opts=>{assert.equal(opts,at);return 12000n}},
    FarmBalance:{productionRates:async(...args)=>{calls.push(args);return [4321n,0n]}}}
  for(const [finish,day] of [[12899n,0n],[12900n,1n],[17300n,5n]]){
    assert.deepEqual(await readDroughtRate(c,at,finish),{block:16000,day,retained:4321})
    assert.deepEqual(calls.at(-1),[6,day,at])
  }
  assert.equal(await readDroughtRate(c,{},12899n),null)
  assert.equal(await readDroughtRate(c,at,11999n),null)
  assert.equal(calls.length,3)
})

test('a crop update applies to new planting only, including later harvests of a prior planting',async()=>{
  const rows=new Map(),admin=await open('admin',rows),s=draftPreview(data)
  const runtime=createPractice(),old=runtime.plots[0]
  runtime.regrowth=[2,10000]
  for(const a of ['claim','fillCan','plant'])act(runtime,a)
  const ticket=previewTicket(admin,s)
  Object.assign(s.plan.crops[0],{baseBlocks:2700,units:9,seedCost:18})
  s.cropWater[0]=3
  assert.equal(await syncOperating(admin,s,ticket),true)
  const reader=await open('editor',rows)
  const detach=watchPracticeRules(runtime,reader,()=>{})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(runtime.crops.length,16)
  assert.equal(runtime.crops[0].cost,18)
  act(runtime,'water')
  assert.equal(runtime.can,2)
  act(runtime,'rain')
  advance(runtime,old.ready-runtime.tick)
  act(runtime,'harvest')
  assert.deepEqual([old.baseUnits,old.waterCost,old.duration],[4,1,1800])
  advance(runtime,old.ready-runtime.tick)
  act(runtime,'harvest')
  act(runtime,'plant')
  assert.deepEqual([old.baseUnits,old.waterCost,old.duration],[9,3,2160])
  detach()
  const saved=reader.read('operating',releaseTag)
  const dest=draftPreview(data)
  assert.deepEqual(restoreOperating(dest,saved).plan.crops,s.plan.crops)
  assert.equal(dest.plan.crops[0].units,4)
  saved.cropRules[0].water=4
  assert.throws(()=>restoreOperating(dest,saved))
  assert.throws(()=>admin.saveOperating(saved,1))
})

// The vitality draft uses the same three-tool bridge as the crop windows.
// This exercises the assembled bridge rather than the form validator alone.
test('Dashboard routine drafts update Editor and Studio without changing older economy records',async()=>{
  const {defaultPlan}=await import('../../../frontend/ver-005/game/monetary.mjs')
  const {defaultVitality}=await import('../../../tools/ver-005/toolbox/vitality-rules.mjs')
  const {newVitals,projected,refreshVitals,routine}=await import('../../../frontend/ver-005/game/vitality.mjs')
  const old={topic:'economy',id:'economy:ver-005',key:'',seq:9,value:{...defaultPlan(),pools:{},vitality:defaultVitality.slice(0,42)}}
  const rows=new Map([[old.id,structuredClone(old)]])
  const admin=await open('admin',rows)
  assert.equal(admin.read('economy'),null)
  const vitality=defaultVitality.with(43,1).with(44,4).with(45,1250).with(46,73).with(47,120)
  const plan={...defaultPlan(),pools:{},vitality}
  assert.throws(()=>admin.saveEconomy(old.value,0))
  for(const [index,bad] of [[42,0],[43,366],[44,0],[45,10001],[46,101],[47,0]])
    assert.throws(()=>admin.saveEconomy({...plan,vitality:vitality.with(index,bad)},0))
  await admin.saveEconomy(plan,0)
  await assert.rejects(admin.saveEconomy(plan,0),{status:409})
  for(const tool of ['editor','studio']){
    const client=await open(tool,rows),settings=client.read('economy').vitality
    assert.deepEqual(settings,vitality)
    assert.throws(()=>client.saveEconomy(plan,1))
    const player={...newVitals(defaultVitality,0),fresh:false}
    refreshVitals(player,settings,1800)
    assert.equal(routine(player).mealDue,true)
    assert.equal(routine(player).restLeft,5400)
    const sleeping={...player,sleeping:true,houseDesign:0}
    assert.equal(projected(sleeping,1919).restAwake,1800)
    assert.equal(projected(sleeping,1920).restAwake,0)
    assert.equal(projected(sleeping,1800+3600).satiety,8750)
    assert.equal(projected(sleeping,1800+86400).satiety,7300)
  }
  assert.deepEqual(rows.get(old.id),old)
})
