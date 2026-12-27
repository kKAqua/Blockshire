import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {defaultVitality} from '../../../tools/toolbox/vitality-rules.mjs'
import {defaultPlan} from '../../../frontend/ver-004/game/monetary.mjs'
import {readPoolReservations} from './chain.mjs'
import {draftPreview,applyDemo,holders,custody,withdrawalArgs,seed} from './model.mjs'
import {batchArgs,drawPrice,previewBatch,weightsFor,eligibleSupply,propertyToken,readDraw} from './draw.mjs'
import {worldRules,entries} from './world.mjs'
import {searchable,search} from './directory.mjs'
import {imageChange,imageIds} from './image-uri.mjs'
import {farmLimits,farmSite,mapCatalog} from './farm-roster.mjs'
import {farmPoint} from '../../../frontend/ver-004/game/atlas.mjs'
import {keyFor,projection,outstanding,decorate,operatingSnapshot,ninePlotPreview,checkOperating,restoreOperating,publishOperating,operatingDiff} from './workspace.mjs'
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
  for(const query of ['人物 体力','睡眠','饱腹','stamina','自然消耗下限','离线 饱腹','satiety decay','setVitalityRules'])
    assert.equal(search(all,query)[0].actions[0].act,'vitality')
  for(const query of ['小麦 啤酒','setBeerRules','#6100','wheat beer'])assert.equal(search(all,query)[0].actions[0].act,'beer')
  for(const query of ['付费菜单','牛奶面包','盛宴','setMeal'])assert.equal(search(all,query)[0].actions[0].act,'menuPreview')
  for(const query of ['村庄订单','库存缓冲','setDemandRules'])assert.equal(search(all,query)[0].actions[0].act,'demandPreview')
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
  assert.equal(search(all,'农场装配 同款')[0].actions[0].act,'farmLimits')
  assert.equal(search(all,'火山 地标')[0].actions[0].act,'farmMap')
  assert.equal(search(all,'修桥')[0].actions[0].v,'repairPrice')
  assert.equal(search(all,'许愿 月度')[0].actions[0].v,'wishLimits')
  assert.deepEqual(search(all,'许愿池')[0].actions.map(a=>a.act),['worldEdit','sendWish','route'])
  assert.equal(search(all,'setImageURI #4000').length,1)
  assert.equal(search(all,'<script>').length,0)
})

test('farm roster caps never modify issuance or climate. Later farm IDs keep their own labels and map positions',()=>{
  const s=draftPreview(data),editions=structuredClone(s.editions)
  const limits=(...args)=>applyDemo(s,{target:'FarmRoster',method:'setLimits',args})
  for(const args of [[0,1],[9,1],[2,3],[3,0],[3.2,1],['2x',1]])assert.throws(()=>limits(...args))
  assert.deepEqual(farmLimits(8n,8n),[8,8])
  limits(4,1)
  const a=mapCatalog(s,null,farmPoint)
  assert.deepEqual([a.limit,a.perType,a.types.length],[4,1,3])
  assert.deepEqual(s.editions,editions)
  assert.throws(()=>farmSite(0,'New',0,400,100))
  assert.throws(()=>farmSite(3,'',0,400,100))
  assert.throws(()=>farmSite(3,'New',1,400,999))
  a.types.push(farmSite(3,'Volcano',1,1080,244))
  s.rows.push({c:2,id:'3',g:2,name:'Farm #3',climate:3})
  assert.deepEqual(mapCatalog(s,a,farmPoint).types.at(-1),{...a.types.at(-1),region:2})
  assert.equal(a.types.at(-1).region,1)
})

test('only Dashboard can publish map and loadout rules. Editor and Studio share a copy without inventory or wallet data', async()=>{
  const rows=new Map()
  const indexedDB={open(){
    const request={result:{transaction(){
      const tx={abort(){tx.onabort()},objectStore(){return {
        getAll:()=>({result:[...rows.values()]}),
        get(id){
          const result={result:rows.get(id)}
          queueMicrotask(()=>result.onsuccess())
          return result
        },
        put(row){rows.set(row.id,row)}
      }}}
      queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete()))
      return tx
    }}}
    queueMicrotask(()=>request.onsuccess())
    return request
  }}
  const load=async(tool,legacy='false')=>{
    const window={BS_CATALOG:[]},document={addEventListener(){},currentScript:{
      src:'https://example.org/toolbox/bridge.js',dataset:{round:'ver-004-rc4',tool,bar:'off',legacy}}}
    runInNewContext(read('../../../tools/toolbox/bridge.js'),{document,window,URL,location:{href:'https://example.org/'},
      indexedDB,structuredClone,addEventListener(){},console})
    await window.BS.ready
    return window.BS
  }
  const admin=await load('admin'),v=mapCatalog(draftPreview(data),null,farmPoint)
  v.types.push(farmSite(3,'Volcano',0,1080,244))
  assert.throws(()=>admin.saveFarms({...v,owned:[3]},0))
  assert.throws(()=>admin.saveFarms({...v,perType:4},0))
  assert.throws(()=>admin.saveFarms({...v,types:[...v.types,v.types.at(-1)]},0))
  const s=draftPreview(data)
  const args=batchArgs(s,{Seed:'demo'},1,'SEED','100','1',[1,2,3])
  applyDemo(s,{target:'PaidDraw',method:'openBatch',args,currency:'SEED'})
  const batch=previewBatch(s)
  for(const patch of [{supply:999},{price:'1.1'},{pending:1},{token:'foreign'},{weights:['0','0','0']}])
    assert.throws(()=>admin.saveDraw({...batch,...patch},0))
  await admin.saveFarms(v,0)
  await admin.saveDraw(batch,0)
  await assert.rejects(admin.saveDraw(batch,0),{status:409})
  await assert.rejects(admin.saveFarms(v,0),{status:409})
  for(const tool of ['studio','editor']){
    const bs=await load(tool)
    assert.deepEqual(bs.read('farms'),v)
    assert.throws(()=>bs.saveFarms(v,1))
    assert.throws(()=>bs.saveDraw(batch,1))
    assert.deepEqual(bs.read('draw'),batch)
    bs.read('farms').types[0].name='edited'
    assert.deepEqual(bs.read('farms'),v)
  }
  assert.equal((await load('admin','true')).read('farms'),null)
  assert.deepEqual([...rows.keys()],['farms','draw'])
  const operating=operatingSnapshot(s)
  assert.deepEqual(structuredClone(admin.operatingDefaults().cultivation),operating.cultivation)
  assert.deepEqual(operating.cultivation.tiers.map(([cost])=>cost),[250,500,1200,1800,2500,3400,4500,6000])
  assert.deepEqual([s.questBudget.globalLimit,s.questBudget.walletLimit],[seed(78),seed(72)])
  assert.equal(Object.hasOwn(operating,'questBudget'),false)
  const original={...s.questBudget}
  Object.assign(s.questBudget,{globalLimit:seed(65),walletLimit:seed(36),walletSpent:seed(20),walletReserved:seed(14)})
  assert.deepEqual(operatingSnapshot(s,operating.savedAt),operating,'wallet limits and rewards must stay out of the shared snapshot')
  Object.assign(s.questBudget,original)
  const legacy=structuredClone(operating)
  delete legacy.cultivation
  await admin.saveOperating(legacy,0)
  operating.cultivation.tiers[5]=[40,30]
  await admin.saveOperating(operating,1)
  for(const tool of ['studio','editor']){
    const bs=await load(tool)
    assert.deepEqual(bs.read('operating',operating.release).cultivation,operating.cultivation)
    assert.throws(()=>bs.saveOperating(operating,2))
  }
  operating.cultivation.life=20
  assert.throws(()=>admin.saveOperating(operating,2))
  // Preserve legacy economic plans and never synchronize a wallet's vitals.
  const plan={...defaultPlan(),pools:{},demandRules:[0,0],kitchen:[3,2,1,1]}
  delete plan.beer
  delete plan.vitality
  await admin.saveEconomy(plan,0)
  const previous=(await load('editor')).read('economy')
  assert.equal(previous.vitality,undefined)
  assert.deepEqual(previous.kitchen,[3,2,1,1])
  assert.deepEqual(previous.demandRules,[0,0])
  assert.equal((await load('admin','true')).get('Farm/1/6100'),undefined)
  const next={...plan,vitality:[...defaultVitality],beer:[4,10,20,600],kitchen:[3,2,1,0],demandRules:[100,100]}
  for(const terms of [null,[1],[5001,0],[100,1001],[-1,0],[0,1.2],[0,0,0],['1',0]])
    assert.throws(()=>admin.saveEconomy({...next,demandRules:terms},1))
  assert.throws(()=>admin.saveEconomy({...next,kitchen:[3,2,0,1]},1))
  for(const beer of [[0,9,9,1],[2,0,0,100],[101,5,6,0],[3,7,8,86401],[3,7,8,'10'],[3,12,12,1800,1]])
    assert.throws(()=>admin.saveEconomy({...next,beer},1))
  assert.throws(()=>admin.saveEconomy({...next,pools:{'Farm/1/6100':{stock:5,reserve:5}}},1))
  const meta=JSON.parse(read('../../../nft/ver-004/metadata/Farm/'+(6100).toString(16).padStart(64,'0')+'.json'))
  const beer=admin.get('Farm/1/6100')
  assert.deepEqual(beer.metadata,meta)
  assert.equal(beer.standard,'ERC-1155')
  assert.equal(new URL(beer.image).pathname,'/ver-004/ops/art/ver-004/nft/items/6100.svg')
  assert.equal(new URL(admin.link('admin',beer.key)).hash,'#treasury')
  for(const dest of ['admin','editor'])assert.equal(new URL(admin.link(dest,beer.key)).searchParams.get('beer'),'1')
  next.vitality[21]=6725
  next.vitality[40]=99
  next.vitality[41]=15
  const stored=rows.get('economy')
  // An old Dashboard saved forty slots. Migrate on read without modifying the
  // stored proposal or replacing a concurrently saved revision.
  const old=next.vitality.slice(0,40)
  stored.value.vitality=old
  for(const tool of ['admin','studio','assets','editor']){
    const bs=await load(tool)
    assert.deepEqual(bs.read('economy').vitality,[...old,...defaultVitality.slice(40)])
    assert.equal(bs.version('economy'),1)
    assert.equal(stored.value.vitality.length,40)
  }
  const small=old.with(1,10).with(10,5)
  stored.value.vitality=small
  assert.deepEqual((await load('editor')).read('economy').vitality,[...small,defaultVitality[40],10])
  assert.throws(()=>admin.saveEconomy({...next,vitality:old},1))
  stored.value.vitality=old.with(9,0)
  assert.equal((await load('studio')).read('economy'),null)
  delete stored.value.vitality
  for(const [i,n] of [[0,0],[2,-1],[6,60000],[8,91],[9,0],[10,101],[14,8888],[15,0.1],[21,20001],[22,1001],[39,'5'],[40,10001],[40,'0'],[41,101],[41,1.5]]){
    const bad=[...next.vitality]
    bad[i]=n
    assert.throws(()=>admin.saveEconomy({...next,vitality:bad},1))
  }
  assert.throws(()=>admin.saveEconomy({...next,sleeping:true},1))
  assert.throws(()=>admin.saveEconomy({...next,vitality:next.vitality.slice(1)},1))
  await admin.saveEconomy(next,1)
  await assert.rejects(admin.saveEconomy(next,1),{status:409})
  for(const tool of ['studio','assets','editor']){
    const bs=await load(tool)
    assert.deepEqual(bs.read('economy').demandRules,next.demandRules)
    assert.deepEqual(bs.read('economy').beer,next.beer)
    assert.deepEqual(bs.read('economy').vitality,next.vitality)
    assert.throws(()=>bs.saveEconomy(next,2))
    bs.read('economy').vitality[0]=50
    assert.equal(bs.read('economy').vitality[0],defaultVitality[0])
  }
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

test('only the toolbox Dashboard substitutes the three matching local farm covers',()=>{
  for(const id of [0,1,2]){
    const image='./ops/art/qa-002/estate/200'+id+'.webp'
    const cover=new URL('../../editor/art/estate/farm-004-'+id+'.webp',import.meta.url).href
    const show=(studio,overrides={})=>{
      const row={collection:'Farms',id,g:1,image,...overrides}
      decorate([row],{get:()=>({image:studio,revision:1})})
      return row.image
    }
    assert.equal(show(cover),cover)
    assert.equal(show('https://example.org/editor/art/estate/farm-004-'+id+'.webp'),image)
    assert.equal(show(cover+'?anything'),image)
    assert.equal(show(cover,{g:2}),image)
    assert.equal(show(cover,{collection:'Houses'}),image)
    assert.equal(show(cover,{image:'custom.webp'}),'custom.webp')
    const custom='data:image/webp;base64,AAAA'
    assert.equal(show(custom),custom)
    assert.equal(show(cover,{image:custom}),custom)
  }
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
  live.world.starterCounts=[0,12,7]
  live.world['expansion-false-6']=[40,110]
  live.durability[7004]=120
  live.rows.find(r=>r.key==='13-1-7004').price.sale=seed(117)
  live.renameFee=0
  Object.assign(live.animalTerms[10],{rates:[5900,3100,1900,0],budget:271,units:17,used:'8',spent:'30',version:'100'})
  live.budgets[6]='2450000000000000000000'
  live.plan.breeds[10].cost=355
  live.rows.find(r=>r.key==='6-1-5010').price.sale='416000000000000000000'
  const record=operatingSnapshot(live)
  assert.equal(Object.keys(record.lifespans).length,27)
  assert.equal(record.animalTerms.length,11)
  assert.deepEqual(record.animalTerms[10],{rates:[5900,3100,1900,0],budget:271,units:17})
  assert.equal(record.ranchPrices[10],355)
  assert.deepEqual(record.starterCounts,[0,12,7])
  assert.equal(record.renameFee,0)
  for(const v of [-1,10001,1.5])assert.throws(()=>checkOperating({...record,renameFee:v}))
  assert.throws(()=>checkOperating({...record,starterGrant:500}))
  for(const v of [[-1,4,3],[6,4,13],[6,4.5,3],[6,4]])assert.throws(()=>checkOperating({...record,starterCounts:v}))
  assert.equal(record.voucherPrices[10],416)
  assert.equal(record.animalCategoryBudget,2450)
  assert.doesNotMatch(JSON.stringify(record),/wallet|account|used|spent|version|assets|address|inventory|plan/)
  assert.throws(()=>restoreOperating(live,record),/断开钱包/)
  const original=structuredClone(sandbox),next=restoreOperating(sandbox,record)
  assert.deepEqual(original,sandbox)
  assert.deepEqual(next.world.starterCounts,[0,12,7])
  assert.deepEqual(next.world['expansion-false-6'],[40,110])
  assert.equal(next.durability[7004],120)
  assert.equal(next.itemRevision,'1')
  assert.equal(next.rows.find(r=>r.key==='13-1-7004').price.sale,seed(117))
  const legacy=structuredClone(record)
  delete legacy.cultivation
  const old=restoreOperating(sandbox,legacy)
  assert.deepEqual(operatingSnapshot(old).cultivation,operatingSnapshot(sandbox).cultivation)
  assert.equal(next.renameFee,0)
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
    a=>a.cultivation.tiers.pop(),a=>{a.cultivation.tiers[1][1]=101},a=>{a.cultivation.tiers[5][0]=0},
    a=>{a.cultivation.price=-1},a=>{a.cultivation.life=54},a=>{a.cultivation.tiers[7][1]=3.5},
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

test('hosted sales require assigned founders, protect remaining free rights and disallow batch overlap',async()=>{
  const s=draftPreview(data),a={Seed:'seed',USDC:'usdc'},w=[1,0,1]
  const args=(n=2)=>batchArgs(s,a,1,'USDC','2.000001',n,w)
  assert.equal(drawPrice('SEED','160000'),seed(160000))
  assert.equal(drawPrice('USDC','0.000001'),'1')
  for(const price of ['0','1.1','160001','-1'])assert.throws(()=>drawPrice('SEED',price))
  for(const price of ['0','1.0000001','1000.000001','1e-6'])assert.throws(()=>drawPrice('USDC',price))
  for(const weights of [w,[0,0,0],[1,1,1n<<64n]])assert.throws(()=>weightsFor(1,weights,true))
  assert.equal(eligibleSupply(s,1,w),18)
  ;[s.assigned,s.starterLeft[0]]=[12,0]
  assert.throws(()=>args(),/13/)
  s.assigned=13
  s.drawPending={1:1}
  assert.throws(()=>args(),/结算/)
  s.drawPending[1]=0
  s.starterLeft[1]=10
  assert.throws(()=>args(17))
  assert.deepEqual(args(16),[1,'usdc','2000001',16,['1','0','1']])
  applyDemo(s,{target:'PaidDraw',method:'openBatch',args:args(),currency:'USDC'})
  assert.throws(()=>args(),/结算/)
  assert.throws(()=>applyDemo(s,{method:'mintStock',key:'1-1-0',args:[1,1,0]}),/批次/)
  applyDemo(s,{target:'PaidDraw',method:'closeBatch',args:[1]})
  s.batch.pending=1
  assert.throws(()=>args(),/结算/)
  const pin={blockTag:42},read=v=>(...args)=>{assert.equal(args.at(-1),pin);return v}
  const live={}
  await readDraw(live,{
    Genesis:{assigned:read(12n),administrativeFounders:read(1n)},
    PaidDraw:{currentBatch:read(2n),starterLeft:read(0n),starterWeights:read([1n,1n,1n]),
      batch:read([2n,a.USDC,123456n,2n,1n,1n,false,[1n,2n,0n]])}
  },a,pin)
  assert.equal(live.assigned,13)
  assert.deepEqual(live.batch,{id:2,category:2,currency:'USDC',price:'0.123456',supply:2,sold:1,pending:1,open:false,weights:['1','2','0']})
})

test('each custody source enforces units and keeps the token ledger intact across withdrawals',()=>{
  const s=draftPreview(data)
  const a=Object.fromEntries([...holders(s),'Seed','USDC','Houses','Farm','Animals'].map((key,i)=>[key,'0x'+String(i+1).padStart(40,'0')]))
  const to='0x'+'9'.repeat(40)
  const take=(h,token,id,n,recipient=to)=>{
    const item=custody(s,h).find(e=>e.token===token&&e.id===id)
    const {args}=withdrawalArgs(s,a,h,item,recipient,n)
    applyDemo(s,{target:h,method:item.method,args,token,outgoing:true})
    return args
  }
  for(const n of ['1.2','0','139965'])assert.throws(()=>take('BuybackTreasury','Seed',undefined,n))
  assert.throws(()=>take('Treasury','Seed',undefined,'1',a.Treasury))
  assert.throws(()=>take('BuybackTreasury','Seed',undefined,'1'))
  assert.equal(s.totals.availableReserve,seed(1964))
  assert.equal(s.totals.reserve,seed(2000))
  take('Treasury','USDC',undefined,'0.000001')
  assert.equal(s.totals.USDC,'12.999999')
  assert.throws(()=>take('CharacterVault','Seed',undefined,'1'))
  assert.equal(s.vaultBalances.CharacterVault,'0')
  const house=s.rows.find(r=>r.key==='1-1-0'),issued=house.issued
  assert.throws(()=>take('OfficialStore','Houses','0',2))
  assert.deepEqual(take('OfficialStore','Houses','0',1),[a.Houses,to,'0'])
  assert.equal(house.listed[0],'0')
  assert.equal(house.inventory[propertyToken(0,1)],'1')
  assert.equal(house.issued,issued)
  take('OfficialStore','Farm','4000',4)
  assert.equal(s.rows.find(r=>r.key==='5-1-4000').listed[4000],'1')
  s.livestock={Treasury:{'456':'1'}}
  take('Treasury','Animals','456',1)
  assert.ok(!custody(s,'Treasury').some(e=>e.token==='Animals'))
})

test('a linked wishing pool excludes only pending refunds and assigned prizes at the snapshot block',async()=>{
  const s=draftPreview(data)
  const wheat=s.rows.find(r=>r.key==='5-1-4000')
  s.custodyExtra.WishingPool.Seed=seed(20)
  wheat.vaults.WishingPool={4000:'4'}
  const at={blockTag:123}, a={Farm:'token'}
  const pool={escrowedSeed:async b=>{assert.equal(b,at);return BigInt(seed(16))},
    assigned:async(token,id,b)=>{assert.deepEqual([token,id,b],[a.Farm,'4000',at]);return 3n}}
  await readPoolReservations(s,pool,a,at)
  const [funds,usdc,nft]=custody(s,'WishingPool')
  assert.equal(funds.available,seed(4))
  assert.equal(usdc.available,'0')
  assert.equal(nft.available,'1')
  await assert.rejects(readPoolReservations(s,{...pool,assigned:async()=>5n},a,at),/库存/)
  await assert.rejects(readPoolReservations(s,{...pool,escrowedSeed:async()=>BigInt(seed(21))},a,at),/余额/)
  s.wishingPool=false
  assert.ok(!holders(s).includes('WishingPool'))
  assert.throws(()=>custody(s,'WishingPool'),/地址/)
})

test('nine-plot preview requires a sandbox and never writes a launch plan',()=>{
  const s=draftPreview(data),before=structuredClone(s)
  const v=ninePlotPreview(s)
  assert.deepEqual(s,before)
  assert.deepEqual(v.cultivation.tiers.map(x=>x[0]),[200,200,175,150,150,20,100,50])
  assert.equal(v.cultivation.price,60)
  assert.equal(v.cultivation.tiers.reduce((n,[fee])=>n+fee,0),1045)
  assert.deepEqual(v.starterCounts,[9,6,4])
  const updated=restoreOperating(s,v)
  assert.deepEqual(operatingSnapshot(updated).cultivation,v.cultivation)
  assert.deepEqual(updated.plan,s.plan)
  assert.deepEqual(s,before)
  assert.throws(()=>ninePlotPreview({...s,block:234,account:'user'}))
})
