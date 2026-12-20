import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {draftPreview,applyDemo} from './model.mjs'
import {worldRules,entries} from './world.mjs'
import {searchable,search} from './directory.mjs'
import {imageChange,imageIds} from './image-uri.mjs'
import {keyFor,projection,outstanding,decorate} from './workspace.mjs'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const data={plan:JSON.parse(read('../config/genesis.dashboard.json')),
  rows:JSON.parse(read('./catalog.json')).map(([collection,id,category,name,zh])=>({collection,id,category,name,zh}))}

test('settings and search cover each rule, type, material and design without duplicate control rows',()=>{
  const scope={s:draftPreview(data)}, settings=entries(scope), all=searchable(scope,settings)
  const actions=all.flatMap(r=>r.actions)
  const ids=act=>actions.filter(a=>a.act===act).map(a=>a.v)
  const world=ids('worldEdit').map(k=>k.split('|')[0])
  assert.deepEqual(world.sort(),worldRules.map(x=>x.id).sort())
  assert.equal(world.length,110)
  assert.equal(search(all,'极限寿命').length,27)
  assert.equal(search(all,'setAnimalTerms').length,11)
  assert.equal(search(all,'活体收购 鸡')[0].actions[0].v,'6-1-5000')
  assert.equal(search(all,'Maximum Lifespan').length,27)
  assert.equal(search(all,'鸡 领养券 极限寿命')[0].actions[0].v.split('|')[0],'maxLifespan-5000')
  for(const x of worldRules)assert.ok(search(all,x.method).some(row=>row.actions.some(a=>a.v.split('|')[0]===x.id)),x.id)
  for(const name of ['price','stock','issue','imageUri','linkedAsset'])assert.equal(new Set(ids(name)).size,95)
  assert.equal(ids('farmEdit').length,27)
  assert.equal(ids('itemEdit').filter(k=>k.startsWith('setMaterialCost|')).length,27)
  assert.equal(ids('spawnRule').length,15)
  assert.equal(ids('petRule').length,15)
  assert.equal(search(all,'喂食槽').length,12)
  assert.equal(search(all,'鸡 喂食槽容量')[0].actions[0].v.split('|')[0],'animalCare-0')
  assert.equal(search(all,'宠物装配上限')[0].actions[0].v,'equipLimit')
  assert.equal(search(all,'修桥')[0].actions[0].v,'repairPrice')
  assert.equal(search(all,'许愿 月度')[0].actions[0].v,'wishLimits')
  assert.deepEqual(search(all,'许愿池')[0].actions.map(a=>a.act),['worldEdit','sendWish','route'])
  assert.equal(search(all,'setImageURI #4000').length,1)
  assert.equal(search(all,'<script>').length,0)
})

test('both Studio display names are searchable without changing the token name',()=>{
  const scope={s:draftPreview(data)}
  const row=scope.s.rows.find(r=>r.key==='3-1-1'),before=row.name
  decorate([row],{get:()=>({revision:2,name:'Trial pet',nameZh:'新宠物'})})
  const index=searchable(scope,entries(scope))
  for(const term of ['Trial pet','新宠物'])
    assert.ok(search(index,term).some(item=>item.actions.some(a=>a.act==='linkedAsset'&&a.v===row.key)))
  assert.equal(row.name,before)
})

test('image override targets existing tokens or registered types, preserving BaseURI and art',()=>{
  const s=draftPreview(data)
  const pet=s.rows.find(r=>r.key==='3-1-3'),seed=s.rows.find(r=>r.key==='4-1-3000')
  assert.deepEqual(imageIds(pet),['1'])
  assert.deepEqual(imageIds(seed),['3000'])
  assert.throws(()=>imageChange(pet,'3','','ipfs://test'))
  for(const url of ['javascript:alert(1)','http://invalid','https://','ipfs://a b','https://q/"','https://q/'+ 'a'.repeat(504)])
    assert.throws(()=>imageChange(pet,'1','',url))
  const base=s.uris.Wildlife='ipfs://metadata/'
  for (const value of ['https://example.org/1.png','ipfs://test/1.png','']){
    const {id,uri}=imageChange(pet,'1',s.imageUris['Wildlife/1']||'',value)
    applyDemo(s,{method:'setImageURI',target:'Genesis',collection:'Wildlife',key:pet.key,args:['collection',id,uri]})
    assert.equal(s.imageUris['Wildlife/1'],value)
    assert.equal(s.uris.Wildlife,base)
    assert.equal(s.history[0].key,pet.key)
  }
})

test('deployment projection contains 95 revisions, avoids sandbox state, flags newer finals',async()=>{
  const plan=structuredClone(data.plan)
  plan.petGrowth[0]=555
  const record=await projection(data,plan,{get:key=>({revision:2,key})},()=> 'digest')
  assert.equal(Object.keys(record.assets).length,95)
  assert.deepEqual(Object.keys(record).sort(),['assets','digest','plan','savedAt','schema'])
  const rows=draftPreview(data).rows
  for(const row of rows)row.studioRev=2
  const bs={read:()=>record}
  assert.equal(outstanding(bs,rows).length,0)
  rows[2].studioRev++
  assert.deepEqual(outstanding(bs,rows).map(keyFor),['GenesisCharacters/1/2'])
  const traits=record.assets['Wildlife/1/1'].attributes
  assert.equal(traits.find(t=>t.trait_type==='Bonus (bps)').value,555)
  assert.ok(traits.some(t=>t.trait_type==='Taming chance (bps)'))
  const window={BS_CATALOG:[{key:'Wildlife/1/1',collection:'Wildlife',generation:1,id:1,revision:1,
    image:'pet.png',metadata:{attributes:traits}}]}
  const document={currentScript:{src:'https://example.org/toolbox/bridge.js',dataset:{tool:'studio',bar:'off'}}}
  runInNewContext(read('../../../tools/toolbox/bridge.js'),{document,window,URL,location:{href:'https://example.org/toolbox/studio/'},
    structuredClone,console:{warn(){}}})
  await window.BS.ready
  assert.deepEqual(JSON.parse(JSON.stringify(window.BS.talent('Wildlife/1/1').list)),[{name:'Growth',bps:555}])
  assert.throws(()=>window.BS.savePlan(record,0))
})
