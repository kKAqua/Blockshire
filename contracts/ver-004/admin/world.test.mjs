import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {encodeTuning,decodeTuning,worldRules,longestCycle,lifespanTrait,worldFor,worldPage,worldEdit,worldChange,readWorld} from './world.mjs'
import {applyDemo, design, draftPreview, metadata, farmStats, farmRule, farmChange, itemChange, validatePlan, units, gameSeed, seed, checkQuestBudgets, reserveTransfer} from './model.mjs'
import {productPrices,toolPrices} from '../scripts/economy-data.mjs'
import {mechanics} from './presets.mjs'
import {readActivation,usdcTransfers} from './chain.mjs'

const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const fixture=()=>draftPreview({plan:json('../config/genesis.dashboard.json'),
  rows:json('./catalog.json').map(([collection,id,category,name,zh])=>({collection,id,category,name,zh}))})
const context=s=>{
  const join=(...a)=>a.join(' ')
  return {s,live:false,title:join,head:join,tag:join,table:join,tr:join,btn:join,esc:String,
    field:join,sel:join,label:join,notice:join,editor:(title,html,f)=>f,show:()=>null,
    formOp:(target,method,args,title,diff,extra)=>({target,method,args,title,diff,...extra}),
  }
}
function alternatives(x,before) {
  const v=[...before]
  if(x.id==='petTuning'){v[0]--;v[1]++;v[12]=400;v[16]=3;return v}
  if(x.id==='starterGrant') v[0]--
  else if(x.getter==='troughRule') v[0]+=10000
  else v[0]++
  return v
}
test('all visible world and asset controls produce a replay-protected transaction and a consistent sandbox state',()=>{
  const s=fixture(), ctx=context(s)
  const page=worldPage(ctx)+s.rows.map(r=>worldFor(ctx,r)).join('')
  const methods=new Set()
  for(const x of worldRules){
    assert.ok(page.includes(x.id),x.id)
    const values=alternatives(x,s.world[x.id])
    ctx.value=name=>{const k=Number(name.slice(4));return String(values[k]/(x.id!=='petTuning'||k===16?1:k===13||k===14?1000:100))}
    const change=worldEdit(ctx,x.id)()
    const expected=worldChange(s,x.id,values)
    for(const k of ['target','method','args','diff']) assert.deepEqual(change[k],expected[k],x.id+' '+k)
    assert.equal(change.args.at(-1),s[x.revision])
    methods.add(change.method)
    applyDemo(s,change)
    assert.deepEqual(s.world[x.id],values)
    assert.throws(()=>applyDemo(s,change),/版本/)
  }
  assert.equal(methods.size,22)
  assert.equal(s.speed,2)
  assert.match(worldPage(ctx),/次日生效/)
  assert.doesNotMatch(page,/undefined|NaN/)
})
test('all 27 seed and voucher lifespans exceed every regional cycle and round-trip as numeric NFT traits',async()=>{
  const s=fixture(),ctx=context(s)
  const designs=s.rows.filter(r=>[4,6].includes(r.c))
  assert.equal(designs.length,27)
  for (const r of designs) {
    const crop=r.c===4,id=Number(r.id),key='maxLifespan-'+id,i=id%1000
    const rule=farmRule(s,crop,i)
    const floor=longestCycle(rule)
    assert.equal(s.world[key][0],crop?864000:6048000)
    assert.match(worldFor(ctx,r),/极限寿命/)
    for(const v of [0,floor,floor+1.5,31536001])assert.throws(()=>worldChange(s,key,[v]))
    assert.doesNotThrow(()=>worldChange(s,key,[31536000]))
    const change=worldChange(s,key,[floor+1])
    assert.equal(change.target,'RoundPolicy')
    assert.equal(change.method,'setMaxLifespan')
    assert.deepEqual(change.args,[id,floor+1,s.lifespanRevision])
    applyDemo(s,change)
    assert.throws(()=>applyDemo(s,change),/版本/)
    assert.match(mechanics(s,r).facts.find(([k])=>k==='极限寿命')[1],crop?/播种时锁定/:/兑换领养券铸造 NFT/)
    const stale={trait_type:lifespanTrait,value:'stale'}
    const {doc}=await metadata(s,r,{attributes:[stale,stale]})
    assert.deepEqual(doc.attributes.filter(x=>x.trait_type===lifespanTrait),[{trait_type:lifespanTrait,value:floor+1}])
    assert.deepEqual((await metadata(s,r,doc)).diff,[])
    const product=s.rows.find(x=>x.c===r.c+1&&Number(x.id)===id+1000)
    assert.doesNotMatch(worldFor(ctx,product),/maxLifespan-/)
    const output=await metadata(s,product,{attributes:[stale]})
    assert.equal(output.doc.attributes.some(a=>a.trait_type===lifespanTrait),false)
  }
  assert.equal(s.lifespanRevision,'27')
  assert.equal(s.balanceRevision,'0')
  for(const crop of [true,false]) {
    const rule=farmRule(s,crop,0),k=crop?'baseBlocks':'blocks'
    assert.throws(()=>farmChange(s,crop,0,{...rule,[k]:rule[k]+10}),/极限寿命/)
  }
  for (const id of [2999,3016,4000,4999,5011,6000])
    assert.throws(()=>worldChange(s,'maxLifespan-'+id,[900000]),/不支持/)
})

test('reserve transfers preserve fixed supply and cannot use a caller-supplied recipient',()=>{
  const s=fixture(), t=s.totals, a={Seed:'0x'+'12'.repeat(20),BuybackTreasury:'0x'+'24'.repeat(20)}
  assert.equal(t.fixedSupply,seed(160000))
  assert.equal(t.seed,t.fixedSupply)
  assert.equal(BigInt(t.availableReserve)+BigInt(t.reservedRewards), BigInt(t.reserve))
  for (const v of ['0','396','1.5','1.0','-1','1e3',''])
    assert.throws(()=>reserveTransfer(s,a,v))
  const args=reserveTransfer(s,a,395)
  assert.deepEqual(args,[a.Seed,a.BuybackTreasury,seed(395)])
  applyDemo(s,{method:'withdraw',token:'Seed',target:'Treasury',args})
  assert.equal(t.treasury,'0')
  assert.equal(t.reserve,seed(140395))
  assert.equal(t.availableReserve,seed(140359))
  assert.equal(t.seed,t.fixedSupply)
})
test('game payments and quest budgets use whole SEED while balances retain full precision',()=>{
  const s=fixture()
  for (const v of ['-1','.1','1.0','1.000000000000000001','1e2',''])
    assert.throws(()=>gameSeed(s,v))
  assert.equal(gameSeed(s,'100'),'100'+'0'.repeat(18))
  assert.equal(gameSeed(s,'0'),'0')
  assert.doesNotThrow(()=>checkQuestBudgets(s,seed(5000),seed(100)))
  assert.doesNotThrow(()=>checkQuestBudgets(s,0,0))
  for(const [g,w] of [['5001',100],['0.5',0],[0,'0.01'],[5000,101]])
    assert.throws(()=>checkQuestBudgets(s,seed(g),seed(w)))
  delete s.totals.fixedSupply
  assert.equal(units(gameSeed(s,'100.000000000000000001')),'100.000000000000000001')
  assert.throws(()=>reserveTransfer(s,{},1))
  assert.doesNotThrow(()=>checkQuestBudgets(s,seed('7500.5'),seed(101)))
})
test('reward, starter grant, cleanup and fee changes use the fixed release bounds and integer rounding',()=>{
  const s=fixture()
  for(const [k,v] of [['FEE_BPS',[10000]],['starterGrant',[0]],['starterGrant',[1001]],['disposalRule',[500,0,25]]])
    assert.throws(()=>worldChange(s,k,v))
  const fee=worldChange(s,'FEE_BPS',[9999])
  assert.deepEqual(fee.diff.find(row=>row[0]==='最低单价 · SEED'),['最低单价 · SEED',2,10000])
  const starter=worldChange(s,'starterGrant',[1])
  assert.equal(starter.args[0],seed(1))
  const reward=base=>worldChange(s,'questTerms-4000',[1,base]).diff.find(row=>row[0]==='实际奖励 · SEED')
  applyDemo(s,worldChange(s,'questScale',[5000]))
  assert.deepEqual(reward(7),['实际奖励 · SEED',12,3])
  assert.equal(reward(1)[2],1)
  delete s.totals.fixedSupply
  assert.doesNotThrow(()=>worldChange(s,'starterGrant',[1400]))
  assert.doesNotThrow(()=>worldChange(s,'FEE_BPS',[10000]))
  assert.ok(worldChange(s,'questTerms-4000',[1,7]).diff.some(row=>row[0]==='含倍率奖励范围 · SEED'))
})
test('monthly wishes share one rule across all tiers, without changing speed or stock issuance',()=>{
  const s=fixture()
  assert.deepEqual(s.world.wishLimits,[1,13])
  for(const v of [[0,0],[1,-1],[4294967296,0],[1,4294967296],[1.5,0],[1,1.1],[1,13]])
    assert.throws(()=>worldChange(s,'wishLimits',v))
  const op=worldChange(s,'wishLimits',[2,10])
  assert.equal(op.target,'RoundPolicy')
  assert.equal(op.method,'setWishLimits')
  assert.deepEqual(op.args,[2,10,'0'])
  applyDemo(s,op)
  assert.deepEqual(s.world.wishLimits,[2,10])
  assert.equal(s.wishRevision,'1')
  assert.equal(s.speedRevision,'0')
  assert.throws(()=>applyDemo(s,op),/版本/)
  applyDemo(s,worldChange(s,'wishLimits',[4294967295,0]))
  const cottage=s.rows.find(r=>r.key==='1-1-0')
  const add={target:'MintController',method:'mintStock',args:[1,1,0],key:cottage.key}
  for(let i=0;i<3;i++)applyDemo(s,add)
  assert.equal(cottage.issued,'11')
  assert.equal(Object.keys(cottage.inventory).length,5)
  assert.ok(Object.values(cottage.inventory).every(v=>v==='1'))
  assert.equal(cottage.inventory[String(10n<<32n)],'1')
  for(let i=11;i<24;i++)applyDemo(s,add)
  assert.equal(cottage.listed[0],'1')
  assert.throws(()=>applyDemo(s,add),/上限/)
  assert.deepEqual(s.world.wishLimits,[4294967295,0])
})
test('all Genesis designs use the official launch prices and later designs start at 1000 SEED',()=>{
  const s=fixture()
  assert.equal(s.rows.length,95)
  for(const {c,id,key,price} of s.rows){
    const i=Number(id)
    let sale,buyback=1,version='0',enabled=false
    if(c===0)sale=8000
    else if(c===1)sale=[1000,2000,8000][i]
    else if(c===2)sale=1600
    else if(c===3){
      sale=buyback=[100,500,2000,10000,50000][(i-1)%5]
      version='1'
    }else if(c===4)sale=s.plan.crops[i-3000].seedCost
    else if(c===6)sale=s.plan.breeds[i-5000].cost
    else if(c===5||c===7){
      buyback=c===5?s.plan.crops[i-4000].buyback:productPrices[i-6000].buyback
      sale=buyback*2
      enabled=true
      version='1'
    }else if(i===7000||i===7001)sale=i===7000?40:16
    else {sale=toolPrices[i];version='1'}
    assert.deepEqual([Number(units(price.sale)),Number(units(price.buyback)),price.version,price.enabled],
      [sale,buyback,version,enabled],key)
  }
  for(const c of [0,1,2,3,9]){
    const price=design(c,2,19).price
    assert.deepEqual([units(price.sale),units(price.buyback),price.version,price.enabled],['1000','1','0',false])
  }
})
test('bridge and skiff price uses whole SEED and shares the pet revision',()=>{
  const s=fixture()
  assert.deepEqual(s.world.repairPrice,[100])
  for(const v of [0,-1,1.5,100,10000]) assert.throws(()=>worldChange(s,'repairPrice',[v]))
  const stale=worldChange(s,'scoutCooldown',[500])
  for (const v of [1,9999]){
    const op=worldChange(s,'repairPrice',[v])
    assert.equal(op.target,'Habitat')
    assert.equal(op.method,'setRepairPrice')
    assert.deepEqual(op.args,[v,s.petRevision])
    applyDemo(s,op)
    assert.deepEqual(s.world.repairPrice,[v])
    assert.throws(()=>applyDemo(s,op),/版本/)
  }
  assert.throws(()=>applyDemo(s,stale),/版本/)
})
test('wrong owner is read-only while the two roles retain their own controls',()=>{
  const s=fixture(),ctx=context(s)
  ctx.live=true
  s.owners={Genesis:'A',Homestead:'B'}
  for (const account of ['A','B','C']){
    s.account=account
    assert.equal(typeof worldEdit(ctx,'speed')==='function',account==='A')
    assert.equal(typeof worldEdit(ctx,'maxLifespan-3000')==='function',account==='A')
    assert.equal(typeof worldEdit(ctx,'wishLimits')==='function',account==='A')
    assert.equal(typeof worldEdit(ctx,'weights-1-0')==='function',account==='B')
    assert.equal(typeof worldEdit(ctx,'animalCare-0')==='function',account==='B')
    assert.equal(typeof worldEdit(ctx,'repairPrice')==='function',account==='B')
    assert.equal(typeof worldEdit(ctx,'scoutCooldown')==='function',account==='B')
    assert.equal(typeof worldEdit(ctx,'feederPrice')==='function',account==='B')
    assert.equal(typeof worldEdit(ctx,'FEE_BPS')==='function',account==='B')
  }
  assert.throws(()=>worldEdit(ctx,'setArbitraryCall'))
})
test('bad changes fail before generating the approval and cannot invalidate tools or occupied regions',()=>{
  const s=fixture()
  for(const [key,params] of [
    ['scoutCooldown',[0]],['scoutCooldown',[65536]],['scoutCooldown',[1.1]],
    ['speed',[0]],['speed',[101]],['speed',[1.5]],['weights-1-0',[20,10,0]],
    ['weights-1-1',[90,11,0]],['weights-2-3',[20,0,5]],['productionRates-6',[10000,1]],
    ['productionRates-6',[10001,0]],['animalCare-0',[10000,30000]],['cropCare-0',[5000,5000,7500,0]],
    ['cropCare-0',[2500,5000,7500,8]],['troughRule',[900,8]],['disposalRule',[0,12,10]],
    ['expansion-true-0',[450,2]],['actionWear-7002',[101]],['actionWear-7006',[0]],
    ['starterGrant',[1000001]],['encounterRate',[10001]],['questScale',[0]],['FEE_BPS',[0]],['FEE_BPS',[10001]],['questTerms-0',[8,20]],['questTerms-7000',[2,0]],
  ]) assert.throws(()=>worldChange(s,key,params),undefined,key)
  applyDemo(s,worldChange(s,'actionWear-7006',[25]))
  assert.throws(()=>itemChange(s,'setDurability',7006,[24]),/25/)
  applyDemo(s,worldChange(s,'expansion-false-8',[9000,60]))
  assert.throws(()=>itemChange(s,'setDurability',7004,[59]),/60/)
  const chicken=farmRule(s,false,0)
  assert.throws(()=>farmChange(s,false,0,{...chicken,plains:0,coast:0,highlands:0}),/适用地区/)
})
test('care, speed, water and disposal changes propagate to summaries and exported metadata',async()=>{
  const s=fixture(), byId=id=>s.rows.find(r=>Number(r.id)===id)
  const attrs=async id=>Object.fromEntries((await metadata(s,byId(id),{attributes:[]})).doc.attributes.map(a=>[a.trait_type,a.value]))
  for(const [key,args] of [
    ['cropCare-0',[1000,3000,6000,1]],['speed',[5]],['actionWear-7006',[4]],
    ['troughRule',[1200000,9]],['animalCare-0',[15000,20000,25000,30000,11]],['feederPrice',[135]],['disposalRule',[500,17,17]],
  ]) applyDemo(s,worldChange(s,key,args))
  applyDemo(s,worldChange(s,'actionWear-7002',[5]))
  applyDemo(s,worldChange(s,'expansion-false-2',[1500,15]))
  applyDemo(s,worldChange(s,'expansion-true-0',[800,1]))
  applyDemo(s,worldChange(s,'wellRecovery',[2400]))
  assert.equal((await attrs(7002))['Wear per use'],5)
  assert.equal((await attrs(7003))['Well refill period (ticks)'],2400)
  assert.equal((await attrs(7004))['Plot 3'],'1500 SEED, 15 durability')
  assert.equal((await attrs(7005))['Pen 1'],'800 SEED, 1 durability')
  const wheat=await attrs(3000),chicken=await attrs(5000)
  assert.equal(wheat['Plains watering due (ticks)'],180)
  assert.equal(wheat['Plains drought damage (ticks)'],540)
  assert.equal(wheat['Sickle wear per plot'],4)
  assert.equal(wheat['Crop tags'],'Tropical')
  assert.deepEqual(farmStats(true,farmRule(s,true,0),s,0)[0],{duration:'12:00',care:'1:12'})
  assert.equal(chicken['Water capacity'],1200000)
  assert.equal(chicken['Disposal fee (SEED)'],17)
  assert.equal(chicken['Plains hunger (ticks)'],15000)
  assert.equal(chicken['Coast production stop (ticks)'],20000)
  assert.equal(chicken['Highlands critical (ticks)'],25000)
  assert.equal(chicken['Plains starvation (ticks)'],30000)
  assert.equal(chicken['Feeder capacity per pen (meals)'],11)
  assert.equal(chicken['Feeder unlock per pen (SEED)'],135)
  assert.match(JSON.stringify(mechanics(s,byId(5000))),/1 小时 40 分钟/)
  assert.ok(JSON.stringify(mechanics(s,byId(5000))).includes('17 SEED'))
  assert.ok(JSON.stringify(mechanics(s,byId(7006))).includes('4 点耐久'))
})
test('every rule uses the requested snapshot, pricing units and active vs pending weather',async()=>{
  const s=fixture(),at={blockTag:45}
  const calls=[], initial=structuredClone(s.world)
  const pin=(name,output)=>(...args)=>{assert.equal(args.at(-1),at);calls.push(name);return output}
  const c={
    RoundPolicy:{speedRevision:pin('speedRevision',6n),wishRevision:pin('wishRevision',8n),lifespanRevision:pin('lifespanRevision',9n)},
    Marketplace:{feeRevision:pin('feeRevision',2n)},
    Habitat:{},
    FarmBalance:{weatherRevision:pin('weatherRevision',3n)},
    NpcBoard:{questRevision:pin('questRevision',7n)},
  }
  c.Habitat.petOdds=pin('petOdds',BigInt(encodeTuning(initial.petTuning)[0]))
  for (const x of worldRules) {
    c[x.target][x.getter]=(...args)=>{
      const id=[x.getter,...args.slice(0,x.params.length)].join('-')
      if(id==='petTuning')return pin(id,BigInt(encodeTuning(initial[id])[1]))(...args)
      const values=initial[id].map(BigInt)
      if (x.getter==='expansion'||x.getter==='starterGrant') values[0]=777n*10n**18n
      if (x.getter==='weights'&&args.at(-2)===s.day+1) values[0]=28n
      if (x.getter==='cropCare') values[3]=7n
      if (x.getter==='animalCare') values[2]=c.RoundPolicy.maxLifespan?499999n:432000n
      if (x.getter==='repairPrice') values[0]=132n
      if (x.getter==='wishLimits') values.splice(0,2,3n,22n)
      return pin(id,values.length===1?values[0]:values)(...args)
    }
  }
  await readWorld(s,c,at)
  assert.equal(s.world['weights-1-0'][0],28)
  assert.equal(s.activeWeather['weights-1-0'][0],20)
  assert.equal(s.world.starterGrant[0],777)
  assert.deepEqual(s.world.repairPrice,[132])
  assert.equal(s.world['expansion-false-1'][0],777)
  assert.ok(s.plan.cropTags.every(x=>x===7))
  assert.equal(s.weatherRevision,'3')
  assert.equal(s.questRevision,'7')
  assert.equal(s.speedRevision,'6')
  assert.equal(s.feeRevision,'2')
  assert.equal(s.wishRevision,'8')
  assert.equal(s.lifespanRevision,'9')
  assert.equal(s.world['animalCare-0'][2],499999)
  assert.deepEqual(s.world['maxLifespan-5010'],[6048000])
  assert.deepEqual(s.world.wishLimits,[3,22])
  for(const x of worldRules) if(x.id!=='speed') assert.ok(calls.includes(x.id),x.id)
  delete c.RoundPolicy.wishRevision
  delete c.RoundPolicy.wishLimits
  delete c.RoundPolicy.maxLifespan
  delete c.RoundPolicy.lifespanRevision
  await readWorld(s,c,at)
  assert.equal(s.world.wishLimits,undefined)
  assert.equal(s.world['maxLifespan-3000'],undefined)
  assert.equal(s.world['animalCare-0'][2],432000)
  assert.throws(()=>worldEdit(context(s),'maxLifespan-3000'),/不支持/)
  assert.doesNotMatch(worldPage(context(s)),/极限寿命/)
  assert.throws(()=>worldEdit(context(s),'wishLimits'),/不支持/)
  c.FarmBalance.animalCare=()=>{throw Error('missing state')}
  await assert.rejects(readWorld(s,c,at),/missing state/)
})

test('each regional crop period stays at or below one game year in the launch plan and in live edits',()=>{
  const s=fixture()
  const wheat={...farmRule(s,true,0),baseBlocks:270000,plains:10,coast:12,highlands:0}
  assert.doesNotThrow(()=>farmChange(s,true,0,wheat))
  assert.throws(()=>farmChange(s,true,0,{...wheat,baseBlocks:270001}),/324,000/)
  const draft=structuredClone(s.plan)
  Object.assign(draft.crops[0],{baseBlocks:270000,plains:10,coast:12,highlands:0})
  assert.doesNotThrow(()=>validatePlan(draft,s.plan))
  draft.crops[0].baseBlocks++
  assert.throws(()=>validatePlan(draft,s.plan),/324,000/)
})

test('four elapsed thresholds and feeder capacity preserve the production window in both directions',()=>{
  const s=fixture(), key='animalCare-0', chicken=farmRule(s,false,0)
  assert.deepEqual(s.world[key],[9000,18000,540000,1296000,48])
  const summary=worldFor(context(s),s.rows.find(r=>r.key==='6-1-5000'))
  assert.match(summary,/饥饿减产 9,000 刻（约 5 小时）/)
  assert.match(summary,/濒死 540,000 刻（约 12 天 12 小时）/)
  for(let i=0;i<11;i++)assert.deepEqual(s.world['animalCare-'+i],[9000,18000,540000,1296000,48])
  assert.match(summary,/每栏存满需 48 份作物.*3 只同步进食可供 16 轮.*一直未收取.*3 天 8 小时.*一直空闲.*200 天.*极限寿命 140 天.*11 轮，共 33 餐/)
  for(const [capacity,expected] of [[1,/首轮仅够 1 只/],[2,/首轮仅够 2 只/],[4,/可供 1 轮.*下一轮还够 1 只/],[11,/可供 3 轮.*下一轮还够 2 只/],[144,/可供 48 轮/]]){
    const op=worldChange(s,key,[9000,18000,540000,1296000,capacity])
    assert.match(op.diff.find(d=>d[0]==='每栏满槽')[2],expected)
  }
  assert.doesNotMatch(summary,/保活模式|照料模式|Survival/)
  for(const a of [[2250,4000,5000,6000,1],[2251,2251,5000,6000,1],[2251,4000,4000,6000,1],
    [2251,4000,5000,4999,1],[2251,4000,5000,31536001,1],[2251,4000,5000,6000,0],[2251,4000,5000,6000,145]])
    assert.throws(()=>worldChange(s,key,a))
  const op=worldChange(s,key,[2251,4000,5000,31536000,144])
  assert.deepEqual(op.args,[0,2251,4000,5000,31536000,144,'0'])
  applyDemo(s,op)
  assert.throws(()=>farmChange(s,false,0,{...chicken,blocks:2251}),/短于/)
  const good=farmChange(s,false,0,{...chicken,blocks:2251,highlands:0})
  applyDemo(s,good)
  assert.throws(()=>worldChange(s,key,[1801,4000,5000,6000,1]),/最长基础周期/)
  assert.doesNotThrow(()=>worldChange(s,key,[1802,4000,5000,6000,1]))
  const plan=structuredClone(s.plan)
  plan.breeds[0].blocks=11250
  assert.throws(()=>validatePlan(plan,s.plan),/饥饿/)
})

test('feeder unlock price is quoted in whole SEED independently of meal size and shared capacity',()=>{
  const s=fixture()
  assert.deepEqual(s.world.feederPrice,[120])
  for(const value of [0,65536,1.2]) assert.throws(()=>worldChange(s,'feederPrice',[value]))
  for(const value of [1,65535]) {
    const op=worldChange(s,'feederPrice',[value])
    assert.equal(op.target,'FarmBalance')
    assert.equal(op.method,'setFeederPrice')
    assert.deepEqual(op.args,[value,s.balanceRevision])
    applyDemo(s,op)
    assert.deepEqual(s.world.feederPrice,[value])
    assert.deepEqual(s.world['animalCare-0'],[9000,18000,540000,1296000,48])
  }
})

test('equipment limit defaults to three and only accepts one to five slots',()=>{
  const s=fixture()
  assert.deepEqual(s.world.equipLimit,[3])
  for(const n of [0,6,3,1.2])assert.throws(()=>worldChange(s,'equipLimit',[n]))
  const op=worldChange(s,'equipLimit',[5])
  assert.equal(op.method,'setEquipLimit')
  applyDemo(s,op)
  assert.deepEqual(s.world.equipLimit,[5])
})

test('pet odds retain every basis point and enforce distribution and team bounds',async()=>{
  const s=fixture(), v=s.world.petTuning
  const {defaults}=await import('../../../frontend/ver-004/game/pet-profile.mjs')
  assert.deepEqual(v,defaults)
  assert.deepEqual(decodeTuning(...encodeTuning(v)),v)
  for(const i of [0,2,3,5,7,8,10,11,12,13,15,16]){
    const bad=v.slice()
    bad[i]=i===13?550:i===16?6:i>=12?10001:v[i]+1
    assert.throws(()=>worldChange(s,'petTuning',bad))
  }
  const next=v.slice()
  next[12]=0;next[16]=0;next[15]=0
  applyDemo(s,worldChange(s,'petTuning',next))
  assert.deepEqual(s.world.petTuning,next)
})

test('USDC is the sole six-decimal activation quote and withdrawal currency in the dashboard',async()=>{
  const s=fixture(),a={USDC:'0x'+'12'.repeat(20),Treasury:'0x'+'34'.repeat(20)},zero='0x'+'00'.repeat(20)
  assert.deepEqual(s.quotes,{USDC:'1000000'})
  assert.equal(s.totals.USDC,'18')
  assert.equal(worldPage(context(s)).includes('USDT'),false)
  const quote=(token,amount)=>applyDemo(s,{target:'Genesis',method:'setPrice',token,args:[a.USDC,amount]})
  const withdraw=(token,amount)=>applyDemo(s,{target:'Treasury',method:'withdraw',token,args:[a.USDC,zero,amount]})
  for(const old of ['MockUSDC','MockUSDT','USDT']){
    assert.throws(()=>quote(old,'1250000'))
    assert.throws(()=>withdraw(old,'1'))
  }
  assert.throws(()=>quote('USDC','1000000001'))
  assert.throws(()=>withdraw('USDC','18000001'))
  assert.throws(()=>withdraw('USDC','0'))
  quote('USDC','1250001')
  assert.deepEqual(s.quotes,{USDC:'1250001'})
  quote('USDC','0')
  assert.equal(s.quotes.USDC,'0')
  withdraw('USDC','1')
  assert.equal(s.totals.USDC,'17.999999')
  const at={blockTag:42}
  const pin=(v,b)=>{assert.equal(b,at);return v}
  const c={
    Genesis:{
      paymentTokens:(slot,b)=>pin([a.USDC,zero][slot],b),
      quotes:(token,b)=>{assert.equal(token,a.USDC);return pin({price:1000001n},b)},
    },
    USDC:{
      decimals:b=>pin(6n,b),
      balanceOf:(holder,b)=>{assert.equal(holder,a.Treasury);return pin(1234567n,b)},
    },
  }
  assert.deepEqual(await readActivation(c,a,at),{price:'1000001',balance:'1.234567'})
  for(const slots of [[zero,zero],[a.USDC,a.Treasury],[a.Treasury,zero]])
    await assert.rejects(readActivation({...c,Genesis:{...c.Genesis,paymentTokens:i=>slots[i]}},a,at),/激活币种/)
  await assert.rejects(readActivation({...c,USDC:{...c.USDC,decimals:()=>18n}},a,at),/精度/)
})

test('shared USDC history queries only round holders and counts transfers between vaults once',async()=>{
  const a={USDC:'0x'+'11'.repeat(20),Treasury:'0x'+'22'.repeat(20),OfficialStore:'0x'+'33'.repeat(20)}
  const pad=x=>'0x'+x.slice(2).padStart(64,'0')
  const holders=[pad(a.Treasury),pad(a.OfficialStore)]
  const internal={topics:['',...holders]},incoming={topics:['',pad('0x'+'44'.repeat(20)),holders[0]]}
  let calls=0
  const provider={getLogs:({address,fromBlock,toBlock,topics})=>{
    assert.equal(address,a.USDC)
    assert.deepEqual([fromBlock,toBlock],[10,25])
    assert.equal(topics[0],'0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef')
    assert.deepEqual(topics.at(-1),holders)
    calls++
    return topics[1]===null?[incoming,internal]:[internal]
  }}
  assert.deepEqual(await usdcTransfers(provider,a,10,25),[internal,incoming])
  assert.equal(calls,2)
})
