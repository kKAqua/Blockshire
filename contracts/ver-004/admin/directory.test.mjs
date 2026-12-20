import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {draftPreview,applyDemo} from './model.mjs'
import {worldRules,entries} from './world.mjs'
import {searchable,search} from './directory.mjs'
import {imageChange,imageIds} from './image-uri.mjs'
import {keyFor,projection,outstanding,decorate,operatingSnapshot,checkOperating,restoreOperating,publishOperating,operatingDiff} from './workspace.mjs'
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
  assert.deepEqual(ids('quote'),['USDC'])
  assert.equal(search(all,'USDC 激活')[0].actions[0].v,'USDC')
  assert.equal(search(all,'USDT').length,0)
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

test('operating snapshot is explicit, versioned independently, and does not copy usage, identities or Genesis changes',async()=>{
  const source=draftPreview(data),sandbox=draftPreview(data)
  const live=structuredClone(source)
  live.account='wallet'
  live.block=23
  live.world['maxLifespan-3000']=[540000]
  live.world['maxLifespan-5010']=[4000000]
  live.world['animalCare-10']=[12500,20000,600000,1300000,75]
  live.world.feederPrice=[77]
  Object.assign(live.animalTerms[10],{rates:[5900,3100,1900,0],budget:271,units:17,used:'8',spent:'30',version:'100'})
  live.budgets[6]='2450000000000000000000'
  live.plan.breeds[10].cost=355
  live.rows.find(r=>r.key==='6-1-5010').price.sale='416000000000000000000'
  const record=operatingSnapshot(live)
  assert.equal(Object.keys(record.lifespans).length,27)
  assert.equal(record.animalTerms.length,11)
  assert.deepEqual(record.animalTerms[10],{rates:[5900,3100,1900,0],budget:271,units:17})
  assert.equal(record.ranchPrices[10],355)
  assert.equal(record.voucherPrices[10],416)
  assert.equal(record.animalCategoryBudget,2450)
  assert.doesNotMatch(JSON.stringify(record),/wallet|account|used|spent|version|assets|address|inventory|plan/)
  assert.throws(()=>restoreOperating(live,record),/断开钱包/)
  const original=structuredClone(sandbox),next=restoreOperating(sandbox,record)
  assert.deepEqual(original,sandbox)
  assert.deepEqual(operatingDiff(operatingSnapshot(next),record),[])
  assert.deepEqual(next.animalTerms[10],{...record.animalTerms[10],used:'0',spent:'0',version:'1'})
  assert.equal(next.rows.find(r=>r.key==='6-1-5010').price.enabled,false)
  assert.equal(next.lifespanRevision,'1')
  assert.equal(next.balanceRevision,'1')
  assert.deepEqual(next.npcs,sandbox.npcs)
  assert.deepEqual(next.totals,sandbox.totals)
  assert.deepEqual(next.plan.crops,sandbox.plan.crops)
  const writes=[]
  const bs={writable:true,version:(topic,key)=>{assert.equal(topic,'operating');assert.equal(key,'ver-004-rc4');return 4},
    savePlan:()=>assert.fail('must not write Genesis'),saveOperating:async(value,version)=>writes.push({value,version})}
  await assert.rejects(publishOperating(bs,live,record,3),/重新预览/)
  await assert.rejects(publishOperating({...bs,writable:false},live,record,4),/不可写/)
  await assert.rejects(publishOperating(bs,sandbox,record,4),/已变化/)
  await publishOperating(bs,live,record,4)
  assert.deepEqual(writes,[{value:record,version:4}])
  live.animalTerms[10].budget=3
  assert.equal(writes[0].value.animalTerms[10].budget,271)
})

test('invalid operating data never partially restores settings or relaxes local production and buyback constraints',()=>{
  const s=draftPreview(data), original=structuredClone(s),record=operatingSnapshot(s)
  for(const change of [
    a=>{a.release='ver-003-rc5'},a=>{a.schema=2},a=>{a.savedAt=0},a=>{a.wallet='extra'},
    a=>delete a.lifespans[3005],a=>{a.lifespans[3000]=1},a=>{a.lifespans[5004]=31536001},
    a=>a.animalCare.pop(),a=>{a.animalCare[0][0]=100},a=>{a.animalCare[10][2]=0},
    a=>{a.animalCare[5][4]=145},a=>{a.animalTerms[5].units=65536},a=>{a.animalTerms[3].budget='200'},
    a=>{a.animalTerms[5].rates[1]=5100},a=>{a.animalTerms[3].spent=1},a=>{a.feederPrice=0},
    a=>{a.voucherPrices[0]=1.5},a=>{a.ranchPrices[9]=4},a=>{a.animalCategoryBudget=2**53},
  ]) {
    const bad=structuredClone(record)
    change(bad)
    assert.throws(()=>restoreOperating(s,bad))
    assert.deepEqual(s,original)
  }
  const last=s.rows.find(x=>x.key==='6-1-5010')
  last.price.buyback='5000000000000000000'
  record.voucherPrices[10]=1
  assert.throws(()=>restoreOperating(s,record),/回购价/)
  for(const amount of ['1000000000000000001',String((2n**53n)*10n**18n)]) {
    s.budgets[6]=amount
    assert.throws(()=>operatingSnapshot(s),/精确/)
  }
  assert.throws(()=>checkOperating(null))
})
