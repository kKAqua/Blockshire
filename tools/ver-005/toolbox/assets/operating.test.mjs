import test from 'node:test'
import assert from 'node:assert/strict'
import {displayTraits,operatingView,release} from './operating.mjs'

const farm=id=>({collection:'Farm',generation:1,id})
const make=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const defaults=()=>({
  release,schema:1,savedAt:0,
  lifespans:Object.fromEntries([...make(16,i=>[3000+i,864000]),...make(11,i=>[5000+i,6048000])]),
  animalCare:make(11,()=>[9000,18000,540000,1296000,48]),feederPrice:80,starterCounts:[6,4,3],
  animalTerms:make(11,()=>({rates:[5000,3500,2000,500],units:1,budget:120})),
  animalCategoryBudget:120,ranchPrices:make(11,i=>45+i),voucherPrices:make(11,i=>40+i)
})
const bridge={
  operatingDefaults:defaults,
  read(topic,key){
    assert.equal(topic,'operating')
    assert.equal(key,'ver-005-dev')
    return this.saved
  }
}
const map=rows=>Object.fromEntries(rows.map(t=>[t.trait_type,t.value]))

test('Genesis hoe shows the eight operating tiers without rewriting archived art metadata',()=>{
  const asset={collection:'Items',generation:1,id:7004}
  const cultivation={price:117,life:110,tiers:Array.from({length:8},(_,i)=>[200+i,5+i])}
  const bs={...bridge,saved:{...defaults(),cultivation}}
  const view=operatingView(bs,asset),f=map(view.rows)
  assert.equal(view.source,'Dashboard 同步')
  assert.equal(f['工坊锄头售价'],'117 SEED')
  assert.equal(f['锄头耐久上限'],'110 点')
  assert.equal(f['地块 1'],'免费')
  assert.equal(f['地块 9'],'207 SEED · 基础耐久消耗 12 点')
  const raw=['Category','Durability','Plot 2','Plot 9'].map(trait_type=>({trait_type}))
  assert.deepEqual(displayTraits(raw,view),[raw[0]])
  assert.equal(raw.length,4)
  assert.equal(operatingView(bs,{...asset,id:7005}),null)
  assert.equal(operatingView(bs,{...asset,generation:2}),null)
  assert.equal(operatingView({...bridge,operatingDefaults:()=>({cultivation})},asset).source,'默认参数')
})

test('only Genesis seeds and vouchers read Ver. 005 operating parameters',()=>{
  for(const id of [2999,3016,4000,4999,5011,6000])assert.equal(operatingView({},farm(id)),null)
  assert.equal(operatingView({},{...farm(5000),generation:2}),null)
  assert.equal(operatingView({},{...farm(5000),collection:'Farms'}),null)
  for(const id of [3000,3015]){
    const view=operatingView(bridge,farm(id))
    assert.equal(view.source,'默认参数')
    assert.equal(map(view.rows)['极限寿命'],'864,000 刻')
    assert.equal(view.buyback,undefined)
  }
  const raw=[{trait_type:'Maximum Lifespan (ticks)'},{trait_type:'Plains watering due (ticks)'}]
  assert.deepEqual(displayTraits(raw,operatingView(bridge,farm(3000))),[raw[1]])
})

test('reads the latest breed terms without mutating the snapshot or Studio metadata',()=>{
  const saved=defaults()
  saved.savedAt=1
  saved.lifespans[5010]=7000000
  saved.animalTerms[10]={rates:[4275,3200,1900,200],units:6,budget:180}
  saved.animalCare[10]=[9200,18300,550000,1400000,27]
  const bs={...bridge,saved}
  const before=JSON.stringify(saved)
  const view=operatingView(bs,farm(5010)),rows=map(view.rows),rates=map(view.buyback)
  assert.equal(view.source,'Dashboard 同步')
  assert.equal(rows['极限寿命'],'7,000,000 刻')
  assert.equal(rows['牧场券价'],'55 SEED')
  assert.equal(rows['商店券标价'],'50 SEED')
  assert.equal(rows['濒死'],'550,000 刻')
  assert.equal(rows['每栏共用容量'],'27 餐')
  assert.equal(rates['健康'],'42.75%')
  assert.equal(rates['每品种日限'],'6 只 · 180 SEED')
  assert.equal(view.paused,false)
  const raw=['Mint route','Maximum Lifespan (ticks)','Care basis','Hunger (ticks)','Coast hunger (ticks)',
    'Plains critical (ticks)','Highlands starvation (ticks)','Feeder capacity per pen (meals)',
    'Feeder unlock per pen (SEED)','Disposal fee (SEED)','Plains duration (blocks)','Feed units'].map(trait_type=>({trait_type}))
  assert.deepEqual(displayTraits(raw,view),raw.slice(-2))
  assert.equal(raw.length,12)
  assert.equal(JSON.stringify(saved),before)
  saved.animalCategoryBudget=0
  assert.equal(operatingView(bs,farm(5000)).paused,true)
  saved.release='ver-003'
  assert.ok(operatingView(bs,farm(5000)).error)
})

test('regrowth terms are per seed and overrule archived clock and harvest metadata',()=>{
  for(let i=0;i<16;i++){
    const view=operatingView(bridge,farm(3000+i))
    assert.equal(map(view.rows)['单次播种最多收获'],[6,12,13].includes(i)?'2 次':'1 次')
  }
  const saved=defaults()
  saved.regrowth=make(16,()=>[1,10000])
  saved.regrowth[0]=[3,13250]
  const view=operatingView({...bridge,saved},farm(3000))
  assert.equal(map(view.rows)['再生周期'],'首茬周期的 132.5%')
  const stale=['Game speed','Harvest limit','Regrowth duration (bps)'].map(trait_type=>({trait_type}))
  assert.deepEqual(displayTraits(stale,view),[])
})

test('bound sowing only appears on the three local seed designs and follows Dashboard allowances',()=>{
  const saved=defaults()
  saved.starterCounts=[0,12,5]
  const bs={...bridge,saved}
  assert.equal(map(operatingView(bs,farm(3000)).rows)['平原起步播种'],'关闭')
  assert.match(map(operatingView(bs,farm(3007)).rows)['海岸起步播种'],/^12 次/)
  assert.match(map(operatingView(bs,farm(3002)).rows)['高地起步播种'],/^5 次/)
  assert.equal(map(operatingView(bs,farm(3005)).rows)['失收补种'],undefined)
  assert.match(map(operatingView(bs,farm(3002)).rows)['失收补种'],/7 天/)
})
