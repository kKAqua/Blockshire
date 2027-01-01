import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseEther} from 'ethers'
import {demoFiscal,policyArgs,paymentArgs,readFiscal,poolPrices,poolDepth,kitchenArgs} from './fiscal.mjs'
const seed=x=>parseEther(String(x))
const addr='0x'+'44'.repeat(20)
test('all 27 opening pools reconcile, with distinct buy and sell totals after tax',()=>{
  const fiscal=demoFiscal(),row={collection:'Farm',g:1,id:4000}
  assert.deepEqual(fiscal.kitchen,[3,2,1,0])
  assert.deepEqual(fiscal.demandRules,[100,100])
  assert.equal(Object.keys(fiscal.pools).length,27)
  assert.equal(fiscal.liquidity,String(seed(73000)))
  const preview=poolPrices({fiscal},row)
  assert.equal(preview.stock,1600)
  assert.equal(preview.sell,'3.95')
  assert.equal(preview.buy,'4.06')
  assert.equal(poolPrices({fiscal},{...row,g:2}),null)
  assert.equal(poolPrices({fiscal},{...row,id:3000}),null)
  for(const p of Object.values(fiscal.pools))
    assert.deepEqual(poolDepth(p),{stock:'100%',reserve:'100%',status:'无缺口',shallow:false,surplus:false,deficit:false})
})
test('pool depth separates pause, trading reserves and surplus, even at the strict 10% boundary',()=>{
  const p={x:2000,y:6400,stock:2100,reserve:640,paused:false}
  assert.deepEqual(poolDepth(p),{stock:'105%',reserve:'10%',status:'未暂停',shallow:false,surplus:true,deficit:true})
  assert.equal(poolDepth({...p,stock:200}).shallow,false)
  assert.equal(poolDepth({...p,stock:199}).status,'深度不足')
  const thin=poolDepth({...p,reserve:639.99,paused:true})
  assert.equal(thin.reserve,'9.99%')
  assert.equal(thin.shallow,true)
  assert.equal(thin.status,'已暂停')
  assert.equal(poolDepth({...p,stock:2000,reserve:1500}).surplus,false)
  assert.equal(poolDepth({...p,y:0}).reserve,'—')
})
test('refill controls, payments and trades are traceable to the correct commodity',()=>{
  const abi=new Interface([
    'event RefillControl(uint256 indexed id,uint16 demand,bool paused)',
    'event Filled(address indexed trader,uint256 indexed id,bool buy,uint256 units,uint256 grossWei,uint256 taxWei)',
    'event LiquidityAdded(uint256 indexed id,uint256 cents)',
  ])
  const s={rows:[],history:[],race:[]}
  const log=(kind,...args)=>({address:addr,...abi.encodeEventLog(kind,args)})
  indexEvents(s,[log('Filled',addr,4000,false,9,seed(33),seed(0.33)),log('RefillControl',4000,600,true),
    log('LiquidityAdded',6000,503)],{MonetaryPolicy:{interface:abi}},{MonetaryPolicy:addr})
  assert.deepEqual(s.history.map(x=>x.poolId),['6000','4000','4000'])
  assert.match(s.history[0].label,/5\.03 SEED/)
  assert.match(s.history[1].label,/暂停补池/)
})
test('treasury requests are cent exact, purpose tagged and bounded by the displayed account',()=>{
  const [to,value,purpose]=paymentArgs(addr,'0.01','运营',seed(500))
  assert.equal(to,addr)
  assert.equal(value,String(seed(0.01)))
  assert.equal(purpose.length,66)
  assert.equal(paymentArgs(null,'300.00','增补商品池',seed(300)).length,2)
  for(const amount of ['0','-1','0.009','1e2','500.01'])
    assert.throws(()=>paymentArgs(addr,amount,'运营',seed(500)))
  for(const reason of ['','  ','长'.repeat(11)])assert.throws(()=>paymentArgs(addr,'10',reason,seed(500)))
  const values={taxBps:'100',rateBps:'75',dayLimit:'1000',target:'13',share0:'7500',share1:'1000',share2:'500',share3:'500',share4:'500'}
  assert.deepEqual(policyArgs(values),[100,75,1000,13,[7500,1000,500,500,500]])
  for(const change of [{target:0},{share2:501},{taxBps:10000},{rateBps:-1},{dayLimit:240001},{share3:'0.1'}])
    assert.throws(()=>policyArgs({...values,...change}))
})
test('chain snapshot reconciles SEED against pool inventory at one pinned block and rejects a broken ledger',async()=>{
  const at={blockTag:31},market=demoFiscal()
  const pin=value=>(...args)=>{assert.equal(args.at(-1),at);return typeof value==='function'?value(args[0]):value}
  const a={MonetaryPolicy:addr,BuybackTreasury:'pool'}
  const c={Seed:{MAX_SUPPLY:pin(seed(240000)),availableReserve:pin(seed(1964)),reservePool:pin('pool'),monetary:pin(addr),balanceOf:pin(seed(77000))},
    NpcBoard:{reservedRewards:pin(seed(36))},MonetaryPolicy:{
      npc:pin(200000n),liquidity:pin(7300000n),ops:pin(50000n),market:pin(0n),strategy:pin(150000n),
      lastDay:pin(101n),pendingReserve:pin([0n,0n,'']),owner:pin(addr),unallocated:pin(0n),activityBps:pin(0n),
      kitchen:pin([5n,3n,2n,1n]),lastMealDay:pin(100n),lastMeals:pin(2n),
      lastSlot:pin(405n),dailyBudget:pin(100n),issuedToday:pin(9n),
      taxBps:pin(100n),rateBps:pin(75n),dayLimit:pin(1000n),target:addr,getFunction(k){return k==='target'?pin(13n):this[k]},shares:pin(i=>BigInt(market.shares[i])),
      pools:pin(i=>[BigInt(market.pools[i].stock),BigInt(market.pools[i].reserve*100)]),
      terms:pin(i=>[1500n,800000n,BigInt(market.pools[i].demand),0n,i===4000]),
    }}
  const totals={seed:String(seed(77000)),reserve:String(seed(121))}
  const snapshot=await readFiscal(c,a,at,totals,101)
  assert.equal(snapshot.liquidity,String(seed(73000)))
  assert.deepEqual([snapshot.nextSlot,snapshot.budget,snapshot.issued],[406*21600,100,9])
  assert.deepEqual(snapshot.shares,market.shares)
  assert.deepEqual(poolDepth(snapshot.pools[4000]),{stock:'106.66%',reserve:'80%',status:'已暂停',shallow:false,surplus:true,deficit:true})
  assert.deepEqual(snapshot.kitchen,[5,3,2,1])
  assert.deepEqual([snapshot.lastMealDay,snapshot.lastMeals],[100,2])
  assert.equal(totals.receipts,String(seed(121)))
  assert.equal(totals.reserve,String(seed(2000)))
  assert.equal(totals.availableReserve,String(seed(1964)))
  c.MonetaryPolicy.liquidity=pin(7299999n)
  await assert.rejects(readFiscal(c,a,at,totals,101),/商品池明细/)
  c.Seed.availableReserve=pin(seed(2000))
  await assert.rejects(readFiscal(c,a,at,totals,101),/任务预留/)
})

test('kitchen limits accept a complete recipe and a pause, reject partial, fractional or excessive terms',()=>{
  assert.deepEqual(kitchenArgs(['0','100','1','3']),[0,100,1,3])
  assert.deepEqual(kitchenArgs([1000n,2n,1n,1n]),[1000,2,1,1])
  assert.deepEqual(kitchenArgs(['3','2','1','0']),[3,2,1,0])
  for(const invalid of [[3,2,1],[3,2,1,''],[1001,2,1,1],[3,2,101,1],[3,2,0,1],[3,2,1,-1],['-1',2,1,1],[3,1.5,1,1]])
    assert.throws(()=>kitchenArgs(invalid))
})

import {mealArgs,seasonArgs,weightsArgs,coverage,villageReport,villageAbi} from './fiscal.mjs'
import {salesWindow,indexEvents} from './chain.mjs'
import {Interface} from 'ethers'
test('menu, budget and seasonal editors enforce bounds before ABI encoding without losing uint64 revisions',()=>{
  const v=new Interface(villageAbi),revision=String(2n**63n+1n)
  const meal=[1,0,1,0,0,0,400,0,21600,1000]
  const changes=[
    ['setMeal',mealArgs(2,meal,revision)],
    ['setWeights',weightsArgs([6000,3000,1000],revision)],
    ['setSeasonRule',seasonArgs(4006,[8000,12500,13000,10000,500],revision)],
  ]
  for(const [name,args] of changes)
    assert.equal(v.decodeFunctionData(name,v.encodeFunctionData(name,args)).at(-1),BigInt(revision))
  for(const [i,value] of [[0,21],[1,-1],[2,'1e1'],[3,0.5],[4,5001],[5,5001],[6,1001],[7,3001],[8,59],[8,86401],[9,5001]]){
    const invalid=[...meal]; invalid[i]=value
    assert.throws(()=>mealArgs(2,invalid,revision))
  }
  assert.throws(()=>mealArgs(0,[0,0,0,0,...meal.slice(4)],revision))
  assert.throws(()=>weightsArgs([6000,3000,999],revision))
  for(const value of [7999,13001,''])assert.throws(()=>seasonArgs(4000,[value,9000,9000,9000,0],revision))
  assert.throws(()=>seasonArgs(4000,[9000,9000,9000,9000,501],revision))
})
test('last 7 calendar-equivalent days use actual official sales with a half-open window and no speculative listings',async()=>{
  const block={getBlock:async n=>({timestamp:n*86400})}
  const sales=[10,9,7,4,3,3,1].map(n=>({block:n,sale:{key:'wheat',units:'3'}}))
  const {sold,days}=await salesWindow(block,sales,0,10*86400)
  assert.deepEqual({sold,days},{sold:{wheat:'12'},days:7})
  assert.deepEqual(await salesWindow(block,[],10,10*86400),{sold:{},days:1})
  const make=(key,id,n,held)=>({key,id,collection:'Farm',g:1,inventory:{[id]:held},listed:{[id]:n}})
  const rows=[make('wheat',3000,10,18),make('crop',4000,0,30),make('voucher',5000,0,33)]
  const r=coverage(rows,sold,days)
  assert.equal(r.length,2)
  assert.deepEqual(r.map(x=>[x.days,x.low,x.next]),[['5.8',true,18n],['—',true,0n]])
  assert.equal(coverage(rows,{wheat:10},7).find(x=>x.r.key==='wheat').next,10n)
  assert.equal(coverage(rows,{wheat:2},1)[0].next,18n)
  assert.throws(()=>coverage([make('bad',3000,3,2)],{},7))
})
test('village dashboard isolates 3 accounts, protects promises, computes realized profit, suppresses incomplete CPI',async()=>{
  const at={blockTag:11}
  const view=x=>(...args)=>{assert.equal(args.at(-1),at);return x}
  const c={budgets:view([[140000n,40000n,20000n],[6000n,3000n,1000n],7n]),season:view(2n),
    observe:view([10100n,6n,100n]),mealsSold:view(4n),salesCents:view(2241n),costCents:view(2000n),
    meal:view([[1n,0n,0n,0n],[2500n,0n,0n,0n],21600n,1000n,8n]),quoteMeal:view([seed(4.01),seed(4.42)])}
  const v=await villageReport(c,at,200000n,seed(1400))
  assert.deepEqual(v.balances,[1400,400,200].map(x=>String(seed(x))))
  assert.equal(v.profit,String(seed(2.41)))
  assert.equal(v.cpi,null)
  assert.equal(v.menu.length,5)
  assert.equal(v.menu[0].quote[1],String(seed(4.42)))
  await assert.rejects(villageReport(c,at,200000n,seed(1400.01)))
  await assert.rejects(villageReport(c,at,199999n,0n))
  c.observe=view([10100n,7n,100n])
  c.quoteMeal=()=>{throw Object.assign(Error(),{code:'CALL_EXCEPTION'})}
  const next=await villageReport(c,at,200000n,0n)
  assert.deepEqual(next.cpi,{index:'10100',shadow:'100'})
  assert.equal(next.menu[0].quote,null)
  c.quoteMeal=()=>{throw Error('offline')}
  await assert.rejects(villageReport(c,at,200000n,0n),/offline/)
})

import {vitalityArgs,readVitality} from './fiscal.mjs'
import {
  defaultVitality,checkedVitality,parseVitality,displayRule,foodIds,formGroups,fullMinutes,nutrition,satietyPreview,vitalitySummary,awakeAfter,staminaPreview,routinePreview
} from '../../../tools/ver-005/toolbox/vitality-rules.mjs'
import {
  vitalityDefaults as practiceDefaults,validVitality as practiceCheck,foodIds as practiceFoods,newVitals,projected
} from '../../../frontend/ver-005/game/vitality.mjs'

test('all 48 vitality controls round-trip through the Dashboard, wallet ABI and Editor',()=>{
  const abi=new Interface(villageAbi)
  const values=defaultVitality.map(BigInt),revision=2n**63n+1n
  assert.deepEqual(defaultVitality,practiceDefaults)
  assert.deepEqual(foodIds,practiceFoods)
  assert.deepEqual([0,1,2].map(i=>fullMinutes(defaultVitality,i)),[20,16,14])
  assert.equal(nutrition(defaultVitality,0),'饱腹 +6 · 体力 +0')
  assert.equal(nutrition(defaultVitality,8),'饱腹 +100 · 体力 +20')
  const names=new Set()
  formGroups((i,label)=>{names.add(label)},()=>{})
  assert.equal(names.size,48)
  assert.throws(()=>vitalityArgs(values.slice(0,42),revision))
  assert.deepEqual(defaultVitality.slice(40),[2000,20,1800,3,3,500,60,60])
  const custom=['3600','2','5','7.25','25','180']
  const tuned=parseVitality(i=>custom[i-42]??displayRule(defaultVitality[i],i))
  assert.deepEqual(tuned.slice(42),[3600,2,5,725,25,180])
  assert.match(routinePreview(tuned,true),/Eat every 120 min .*180 s every 300 min/)
  assert.match(satietyPreview(tuned),/睡眠时每小时下降 1.45 点，最低 25 点/)
  const data=abi.encodeFunctionData('setVitalityRules',vitalityArgs(values,revision))
  const [decoded,rev]=abi.decodeFunctionData('setVitalityRules',data)
  assert.deepEqual(Array.from(decoded),values)
  assert.equal(rev,revision)
  assert.throws(()=>vitalityArgs(values,2n**64n))
  assert.throws(()=>checkedVitality(values.slice(0,-1)))
  assert.deepEqual(parseVitality(i=>displayRule(defaultVitality[i],i)),defaultVitality)
  const next=parseVitality(i=>({11:'1.75',16:'0.07',21:'84.99',40:'0.51',41:'17'})[i]??displayRule(defaultVitality[i],i))
  assert.deepEqual([next[11],next[16],next[21],next[40],next[41]],[175,7,8499,51,17])
  for(const [index,value] of [[12,'2e2'],[16,'0.001'],[0,'90.1'],[7,'-1'],[1,''],[40,'0.001'],[40,'100.01'],[41,'1.1'],[41,'101']])
    assert.throws(()=>parseVitality(i=>i===index?value:displayRule(defaultVitality[i],i)))
  for(let i=0;i<48;i++)for(const val of [-1,0,1,10,20,50,100,101,300,365,366,1000,1001,10000,10001,20000,50000,86400,86401]){
    const candidate=[...defaultVitality]
    candidate[i]=val
    if(practiceCheck(candidate))assert.deepEqual(checkedVitality(candidate),candidate)
    else assert.throws(()=>checkedVitality(candidate))
  }
})
test('the offline example uses real hours, whole floor points and exact hundredths',()=>{
  const rules=defaultVitality.with(40,51).with(41,20)
  assert.match(vitalitySummary(rules),/8 小时后剩 95.92 点，24 小时后剩 87.76 点/)
  assert.match(vitalitySummary(rules.with(40,10000)),/8 小时后剩 20 点，24 小时后剩 20 点/)
  assert.match(satietyPreview(rules.with(40,0),true),/Awake no passive loss .*Asleep no passive loss/)
  assert.match(satietyPreview(rules.with(41,100)),/清醒时无自然消耗，睡眠时每小时下降 0.0255 点/)
  assert.match(satietyPreview(rules,true),/0.51.*20/)
  assert.doesNotMatch(vitalitySummary(rules.with(40,0)),/小时后剩/)
})
test('awake previews agree with the Editor through hunger and empty satiety',()=>{
  assert.match(vitalitySummary(defaultVitality),/清醒 30 分钟.*体力剩 80 点/)
  assert.match(vitalitySummary(defaultVitality),/清醒 8 小时后剩 20 点.*一直睡眠，8 小时后剩 92 点，24 小时后剩 76 点/)
  assert.match(routinePreview(defaultVitality),/清醒 3 天（90 分钟）.*3 天（90 分钟）需连续睡满 60 秒/)
  assert.match(staminaPreview(defaultVitality,true),/−1 stamina every 90 real seconds/)
  const fast=defaultVitality.with(1,30).with(40,10000).with(41,0).with(46,30)
  const timed=defaultVitality.with(40,0).with(42,360)
  for(const rules of [defaultVitality,timed,fast,fast.with(2,315).with(13,25201).with(14,50000)]){
    const v={...newVitals(rules,0),fresh:false}
    assert.deepEqual(checkedVitality(rules),rules)
    for(const t of [0,1,2,90,1079,1080,1081,1800,5399,5400,5401,86400])
      assert.equal(awakeAfter(rules,t),projected(v,t).stamina/100)
  }
  assert.throws(()=>checkedVitality(defaultVitality.with(13,9999)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,12000)))
  assert.throws(()=>checkedVitality(defaultVitality.with(14,50001)))
})
test('vitality snapshots require a Ver. 005 Village at the pinned block',async()=>{
  const at={blockTag:91},rev=2n**63n+1n
  const v={staminaVersion:pin=>{assert.equal(pin,at);return 5n},vitalityRules:pin=>{assert.equal(pin,at);return [defaultVitality.map(BigInt),rev]},
    foodConsumed:(id,pin)=>{assert.equal(pin,at);return BigInt(id)+1n}}
  assert.deepEqual(await readVitality(v,at),{values:defaultVitality,revision:String(rev),consumed:['4002','4005','4007','6002']})
  assert.equal(await readVitality({},at),null)
  assert.equal(await readVitality({...v,staminaVersion:undefined},at),null)
  assert.equal(await readVitality({...v,staminaVersion:()=>4n},at),null)
  await assert.rejects(readVitality({...v,staminaVersion:()=>{throw Error('offline')}},at),/offline/)
  for(const e of [{code:'BAD_DATA',value:'0x'},{code:'CALL_EXCEPTION',data:'0x'}]){
    const old={...v,staminaVersion(){throw Object.assign(Error('legacy'),e)}}
    assert.equal(await readVitality(old,at),null)
  }
  await assert.rejects(readVitality({...v,vitalityRules:()=>{throw Error('offline')}},at),/offline/)
  await assert.rejects(readVitality({...v,vitalityRules:()=>[Array(48).fill(0n),rev]},at))
  await assert.rejects(readVitality({...v,vitalityRules:()=>[defaultVitality.slice(0,42),rev]},at))
})

import {beerArgs,readBeer} from './fiscal.mjs'
import {defaultBeer,checkedBeer,beerSummary} from '../../../tools/ver-005/toolbox/vitality-rules.mjs'
test('brewery configuration is independent of meals and validates all four limits and the version',()=>{
  const abi=new Interface(villageAbi),revision=2n**64n-1n
  assert.deepEqual(defaultBeer,[3,12,12,1800])
  assert.match(beerSummary(defaultBeer),/3 份小麦.*饱腹 \+12.*体力 \+12.*30 分钟/)
  const values=['100','0','1000','86400']
  const args=beerArgs(values,revision)
  const encoded=abi.encodeFunctionData('setBeerRules',args)
  assert.deepEqual(Array.from(abi.decodeFunctionData('setBeerRules',encoded)),[100n,0n,1000n,86400n,revision])
  assert.equal(abi.getEvent('Brewed').format('sighash'),'Brewed(address,uint256,uint256)')
  assert.equal(abi.getEvent('BeerDrunk').format('sighash'),'BeerDrunk(address,uint256)')
  assert.deepEqual(checkedBeer([1,1,0,0]),[1,1,0,0])
  for(const bad of [[0,1,1,1],[101,0,1,1],[1,0,0,0],[1,-1,1,1],[3,0,1001,60],[2,7,8,86401],['2e0',10,11,0],[1,2,3],null])
    assert.throws(()=>beerArgs(bad,1))
  assert.throws(()=>beerArgs(defaultBeer,2n**64n))
})
test('brewery reads rules and actual production and consumption at one block, handles legacy rounds',async()=>{
  const at={blockTag:100},pin=value=>p=>{assert.equal(p,at);return value}
  const v={beerRules:pin([3n,12n,12n,1800n,4n]),brewed:pin(123456789000000001n),drunk:pin(5n)}
  assert.deepEqual(await readBeer(v,at),{values:[3,12,12,1800],revision:'4',brewed:'123456789000000001',drunk:'5'})
  assert.equal(await readBeer({},at),null)
  assert.equal(await readBeer({beerRules(){throw Object.assign(Error(),{code:'CALL_EXCEPTION',data:'0x'})}},at),null)
  await assert.rejects(readBeer({...v,brewed:pin(2n)},at),/饮用/)
  await assert.rejects(readBeer({...v,beerRules(){throw Error('offline')}},at),/offline/)
})

import {demandArgs,readDemand,demandForecast} from './fiscal.mjs'
test('inventory and two-way rules preserve the version and distinguish a missing legacy getter from a broken RPC',async()=>{
  const abi=new Interface(villageAbi),rev=(1n<<64n)-1n,at={blockTag:923}
  const args=demandArgs(['5000','1000'],rev)
  const decoded=abi.decodeFunctionData('setDemandRules',abi.encodeFunctionData('setDemandRules',args))
  assert.deepEqual(Array.from(decoded),[5000n,1000n,rev])
  assert.deepEqual(await readDemand({demandRules(p){assert.equal(p,at);return decoded}},at),
    {values:[5000,1000],revision:String(rev)})
  assert.equal(await readDemand({},at),null)
  for(const e of [{code:'CALL_EXCEPTION',data:'0x'},{code:'BAD_DATA',value:'0x'}])
    assert.equal(await readDemand({demandRules(){throw e}},at),null)
  await assert.rejects(readDemand({demandRules(){throw Error('offline')}},at),/offline/)
  await assert.rejects(readDemand({demandRules(){return [1,1]}},at))
  for(const v of [null,[],[1],[1,2,3],[5001,0],[1,1001],[1,-1],['1e1',1],[0.5,100],[[],0],['',0]])
    assert.throws(()=>demandArgs(v,1))
  for(const r of [0,1n<<64n,-1])assert.throws(()=>demandArgs([0,0],r))
})
test('the same demand preview handles exact boundaries, acute imbalances and irreversible alerts',()=>{
  const test=(id,stock,buys,sells,values=[100,100],x=1600)=>demandForecast(id,{x,stock,buys,sells},values)
  const high=test(4000,1616,8,8)
  assert.equal(high.trigger,1616n)
  assert.equal(high.minimum,16n)
  assert.equal(high.hold,true)
  assert.equal(high.alert,true)
  assert.equal(test(4000,1615,8,7).alert,false)
  assert.equal(test(4000,1615,8,7).hold,false)
  assert.equal(test(4000,1700,6,14).alert,false)
  assert.equal(test(4000,1700,7,13).alert,true)
  assert.equal(test(4000,1700,1,1,[0,0]).alert,true)
  assert.equal(test(4000,1700,1,1,[0,0]).hold,false)
  for(const id of [4000,4001,4002,4004,6000,6001]){
    const p=test(id,446,1,2,[100,100],441)
    assert.equal(p.hold,true)
    assert.equal(p.trigger,446n)
    assert.equal(p.minimum,5n)
  }
  for(const id of [0,7000,7001,4006,6002])assert.equal(test(id,1800,100,0).hold,false)
  assert.equal(test(4000,1700,2n**63n,2n**63n).total,2n**64n)
})

import {deliveryThreshold,refillReview} from '../../../frontend/ver-005/game/monetary.mjs'
test('all 27 pool previews match the client at exact, rounded and disabled thresholds',()=>{
  for(const [id,p] of Object.entries(demoFiscal().pools)){
    for(const [buffer,volume] of [[0,0],[1,1],[100,100],[4999,999],[5000,1000]]){
      const limit=deliveryThreshold(id,p.x,buffer)
      for(const [bought,sold] of [[0,0],[1,1],[3,7],[4,6],[50,50],[1600,1600]]){
        const state=demandForecast(id,{...p,buys:bought,sells:sold},[buffer,volume])
        assert.equal(state.trigger,limit)
        assert.equal(state.alert,refillReview({...p,bought,sold},volume))
      }
    }
  }
})
