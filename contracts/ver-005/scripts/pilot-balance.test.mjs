import test from 'node:test'
import assert from 'node:assert/strict'
import { consume, order, quote, seasonRule, historical as simulate, simulate as current, currentMenu, priorMenu, starterSales, optionalLedger, pickServing, waterToolAfterTap } from './pilot-balance.mjs'
import { beerDefaults, drink, priorVitals } from './pilot-balance-vitals.mjs'
import { beerDefaults as clientBeer, beerId } from '../../../frontend/ver-005/game/beer.mjs'
import { defaultBeer } from '../../../tools/toolbox/vitality-rules.mjs'
import { createMarket, goodsIds, mealQuote, quote as frontendQuote } from '../../../frontend/ver-005/game/monetary.mjs'

test('Genesis 13 paired model shares the 27 opening pools, seasons and fiscal policy with practice mode', () => {
  const market=createMarket(null,0)
  const run=simulate({n:0,days:1})
  assert.equal(run.last.supply,market.supply)
  assert.equal(run.last.liquidity,73000)
  assert.deepEqual(run.last.funds,[market.npc,market.livestock,market.events])
  assert.deepEqual(market.budget,[6000,3000,1000])
  assert.deepEqual(market.shares,[7500,1000,500,500,500])
  assert.deepEqual(market.kitchen,[3,2,1,0])
  assert.deepEqual(market.demandRules,[100,100])
  assert.deepEqual([market.rateBps,market.taxBps,market.dayLimit,market.target],[75,100,1000,13])
  goodsIds.forEach((id,i)=>{
    const p=market.pools[id]
    assert.deepEqual([p.stock,p.reserve*100,p.demand],[run.stock[i],run.initial[i],run.demand[i]])
    assert.deepEqual(market.seasonRules[id],seasonRule(i))
    for (const buy of [false,true]) for (const units of [1,7,31]) {
      const local=quote(run.x[i],run.y[i],units,buy,100)
      const remote=frontendQuote(market,id,buy?'buy':'sell',units,0)
      assert.deepEqual([local.gross,local.tax,local.net],[remote.gross,remote.tax,remote.total].map(n=>Math.round(n*100)))
    }
  })
})

test('All five dynamic menu quotes agree, with cost, markup and half-stock refusal', () => {
  const market=createMarket(null,0)
  const {x,y}=simulate({n:0,days:1})
  const compare=()=>{
    for (let i=0;i<5;i++) {
      const ticket=order(x,y,i)
      const front=mealQuote(market,i,1)
      if (!ticket) { assert.equal(front.price,undefined); continue }
      assert.equal(ticket.bill-ticket.fee,Math.round(front.cost*100))
      assert.equal(ticket.bill,Math.round(front.price*100))
      assert.equal(front.seconds,currentMenu.seconds[i])
    }
  }
  compare()
  x[17]=market.pools[6001].stock=41
  market.pools[6001].reserve=5389.12
  y[17]=538912
  compare()
  assert.ok(order(x,y,4))
  x[17]=market.pools[6001].stock=40
  compare()
  assert.equal(order(x,y,4).bill,3641) // milk is no longer required
  assert.equal(order(x,y,2),null)
  x[0]=market.pools[4000].stock=803
  compare()
  assert.ok(order(x,y,4))
  x[0]=market.pools[4000].stock=802
  compare()
  assert.equal(order(x,y,4),null)
  assert.ok(order(x,y,0))
})

test('No village arrears, no spoilage below floor, both fractional carries expire appropriately', () => {
  assert.deepEqual(consume(0,91,600,10000,300,0,9300),{village:0,spoil:0,carry:0,remainder:0})
  assert.deepEqual(consume(81,91,600,10000,300,0,9300),{village:78,spoil:1,carry:0,remainder:200})
  assert.equal(consume(79,91,600,10000,300,0,9900).remainder,0)
  const winter=consume(10,91,75,12000,300,0,0)
  assert.deepEqual(winter,{village:10,spoil:0,carry:4900000,remainder:0})
  assert.equal(consume(40,91,75,12000,300,winter.carry,0).village,12)
})

test('No sessions imply no grants, sales, new money or consumption, regardless of elapsed time', () => {
  const {last}=simulate({n:0,days:360})
  for (const key of ['tasks','paid','issued','minted','burned','village','spoil','orders','portion','alerts']) assert.equal(last[key],0)
  assert.equal(last.supply,77000)
  assert.equal(last.ref,100)
})

test('Sticky pauses invalidate shadow samples, inventories reconcile, the CPI never alters issuance', () => {
  const a=simulate()
  const b=simulate()
  assert.deepEqual(a,b)
  assert.equal(a.rows[0].issued,0)
  assert.ok(a.rows.slice(0,6).every(r=>r.cpi===null && r.shadow===null))
  assert.equal(a.rows[6].cpi,null)
  assert.equal(a.rows[6].shadow,null)
  // A quiet comparison has seven consecutive valid observations.
  const calm=simulate({days:7,minVolume:1000}).last
  assert.ok(calm.cpi>0 && calm.shadow>0)
  for (let i=1;i<a.rows.length;i++) assert.equal(a.rows[i].quota,a.rows[i-1].nextQuota)
  assert.ok(a.last.alerts>0 && a.last.paused>0 && a.last.orders>0)
  assert.equal(a.last.cpi,null)
  assert.ok(a.rows.every((r,i)=>!i || r.paused>=a.rows[i-1].paused))
  assert.equal(a.last.orders,a.menuCounts.reduce((s,n)=>s+n))
  a.x.forEach((n,i) => {
    assert.equal(n,a.stock[i]+a.flow[i]-a.served[i]-a.kitchen[i]-a.village[i]-a.spoil[i])
    assert.ok(n>0)
  })
})

test('No livestock leaves public kitchen empty and paid dairy dishes unavailable after forty units', () => {
  const r=simulate({noAnimals:true,purchase:1,maxBill:300})
  assert.equal(r.last.portion,0)
  assert.equal(r.last.milk,40)
  assert.equal(r.served[17],40)
  assert.ok(r.last.milkShort>0)
  assert.ok(simulate({purchase:0}).served.every(n=>!n))
})

test('Separate event and animal reserves may run short without spending another account', () => {
  const {rows,last}=simulate({quest:1,events:true,retire:true,deliver:true})
  assert.ok(last.payout && last.events && last.tasks)
  assert.ok(last.eventBlocked>0)
  assert.ok(last.goodsRewards>0 && last.tasks>last.goodsRewards && last.goodsTasks>0)
  assert.ok(last.tasks<=100*90)
  for (const r of rows) {
    assert.equal(Math.round(100*(77000+r.minted-r.burned)),Math.round(100*r.supply))
    assert.equal(Math.round(100*(r.funds.reduce((s,n)=>s+n)+r.liquidity+r.reserve+r.ops+r.market+
      r.receipts+r.cash+r.events)),Math.round(100*r.supply))
  }
})

test('Relocating 880 SEED preserves all opening liquidity and affordable starter harvests', () => {
  const current=simulate({days:1,n:0})
  const prior=simulate({days:1,n:0,berry:-80})
  assert.equal(current.last.liquidity,prior.last.liquidity)
  assert.equal(current.initial[6]-prior.initial[6],88000)
  assert.equal(prior.initial[7]-current.initial[7],88000)
  assert.deepEqual([0,7,2].map(i=>starterSales(i)),[[15.8,14.88,77.3],[24.59,21.37,70.53],[34.43,29.8,78.07]])
})

test('The checked-in Solidity opening arrays match the model and the two new top-up weights', async () => {
  const {readFile}=await import('node:fs/promises')
  const source=async name=>(await readFile(new URL('../src/'+name+'.sol',import.meta.url),'utf8'))
    .replace(/(\d)_(?=\d)/g,'$1').replace(/uint\d+\((\d+)\)/g,'$1').replace(/\s+/g,'')
  const policy=await source('MonetaryPolicy')
  const village=await source('VillageEconomy')
  const r=simulate({n:0,days:1})
  const rows=policy.match(/memoryopenings=([^;]+);/)[1].replaceAll('hex','').replaceAll('"','')
  assert.match(rows,/^[0-9a-f]{216}$/)
  const records=Buffer.from(rows,'hex')
  for (let i=0;i<27;i++) {
    const row=records.readUInt32BE(4*i)
    assert.deepEqual([row>>>20,(row>>>12)&255,row&4095],[r.stock[i],r.prices[i],r.demand[i]])
  }
  assert.ok(village.includes('balances=[140000,40000,20000]'))
  assert.ok(village.includes('weights=[6000,3000,1000]'))
})

test('A pressure run cannot draw more than the daily budget from any account', () => {
  const {rows,last}=simulate({quest:1,deliver:true,retire:true,events:true,days:360})
  let previous={tasks:0,payout:0,events:0}
  for (const r of rows) {
    for (const [key,max] of [['tasks',100],['payout',120],['events',20]]) {
      const delta=Math.round(r[key]*100)-Math.round(previous[key]*100)
      assert.ok(delta>=0 && delta<=max*100,key)
    }
    previous=r
  }
  assert.ok(last.tasks>last.goodsRewards && last.goodsRewards>0)
  assert.equal(rows[89].refused,0)
  // Use a controlled lower replenishment share for the refusal branch, as
  // baselines can finish without running out depending on the trade path.
  const constrained=simulate({quest:1,deliver:true,retire:true,events:true,days:90,shares:[8500,0,500,500,500]})
  assert.ok(constrained.last.refused>0)
  assert.ok(constrained.last.tasks<=1400)
})

test('Separate optional flows conserve money through a wish refund, P2P commissions and the daily close', () => {
  const day30=simulate({days:30})
  assert.equal(Math.max(...day30.users.map(w=>w.cash)),85151)
  const before=simulate({days:60})
  const a=optionalLedger()
  assert.deepEqual(simulate({days:60}),before)
  assert.equal(a.before,Math.round(before.last.cash*100))
  assert.equal(a.before-a.after,a.receipts+a.principal)
  assert.equal(a.receipts+a.carry,a.deferred+a.publicTopup+a.reserveTopup+a.ops+a.burn+a.remainder)
  assert.deepEqual([a.pending,a.settled,a.refunded,a.noStock,a.stockLeft],[4000,3500,500,5,1])
  assert.deepEqual([a.p2p,a.fees,a.principal,a.taxes],[3500,70,5498,56])
  assert.deepEqual([a.pen,a.hammer,a.rename,a.donation,a.receipts],[80000,8000,10000,4000,105626])
  assert.deepEqual(a.feeds,[1399,1836,2319])
  assert.equal(a.publicTopup,0)
  assert.equal(a.deferred,95064)
})

test('Wish stock and the account quota bind before payment', () => {
  const a=optionalLedger({prizes:0})
  assert.equal(a.pending+a.settled+a.refunded+a.p2p+a.fees,0)
  assert.equal(a.noStock,13)
  const b=optionalLedger({prizes:13,timeout:false})
  assert.equal(b.winners,13)
  assert.equal(b.stockLeft+b.noStock+b.refunded,0)
  assert.equal(b.pending,b.settled)
  assert.equal(b.p2p,6500)
  assert.equal(b.fees,130)
  assert.throws(()=>optionalLedger({prizes:14}))
})

import { fresh, exert, recover, restore, sharedWallet, vitalsDefaults } from './pilot-balance-vitals.mjs'
import { newVitals, effort, replenish, vitalityDefaults } from '../../../frontend/ver-005/game/vitality.mjs'
import { defaultVitality } from '../../../tools/toolbox/vitality-rules.mjs'

test('The simulator starts from the same 42 rules as the contract, client and toolbox', async () => {
  const {readFile}=await import('node:fs/promises')
  const src=await readFile(new URL('../src/Vitality.sol',import.meta.url),'utf8')
  const values=src.match(/bytes memory initial =([^;]+);/)[1]
  const encoded=Array.from(values.matchAll(/hex"([0-9a-f]+)"/g),match=>match[1]).join('')
  assert.equal(encoded.length,42*4)
  const buf=Buffer.from(encoded,'hex')
  const defaults=Array.from({length:42},(_,i)=>buf.readUInt16BE(2*i))
  assert.equal(defaults.length,42)
  assert.deepEqual(defaults,vitalsDefaults)
  assert.deepEqual(vitalityDefaults,vitalsDefaults)
  assert.deepEqual(defaultVitality,vitalsDefaults)
})

test('Every action and serving agrees with the player client across all threshold boundaries', () => {
  for (const energy of [0,999,1000,2999,3000,8999,9000,10000]) {
    for (const food of [0,2999,3000,10000]) {
      const initial={stamina:energy,satiety:food}
      const shape=s=>[s.stamina,s.satiety]
      for (const [i,name] of ['plant','water','harvest','feed','trough','unlockPlot','unlockPen'].entries()) {
        const s={...fresh(),...initial}, v={...newVitals(vitalsDefaults,100),...initial}
        if (!exert(s,Math.min(5,i))) {
          assert.ok(i>=5 && energy<1000)
          assert.deepEqual(shape(s),shape(initial))
          assert.throws(()=>effort(v,name,100))
        } else {
          assert.deepEqual(shape(s),shape(effort(v,name,100)))
        }
      }
      for (let i=0;i<9;i++) {
        const s={...fresh(),...initial}, v={...newVitals(vitalsDefaults,100),...initial}
        restore(s,i)
        replenish(v,i,1,100)
        assert.deepEqual(shape(s),shape(v))
      }
    }
  }
})

test('Sleep replaces passive recovery, works at zero satiety, preserves hunger and respects the cap', () => {
  for (const [house,seconds] of [6000,4800,4000].entries()) {
    const s={...fresh(),stamina:0,satiety:0}
    assert.equal(recover(s,86400,false,house),0)
    assert.equal(recover(s,seconds-1,true,house)<10000,true)
    recover(s,2,true,house)
    assert.equal(s.stamina,10000)
    assert.equal(s.satiety,0)
    assert.equal(recover(s,86400,true,house),0)
  }
  const s={...fresh(),stamina:0,satiety:100}
  recover(s,360,false,0)
  assert.equal(s.stamina,50)
  restore(s,1,4)
  recover(s,360,false,0)
  assert.equal(s.stamina,150)
})

test('Food goes to one destination and retail purchases reconcile against both pool and household ledgers', () => {
  const run=simulate({deliver:true})
  const {last}=run
  assert.ok(last.foodSpend>last.foodFees && last.foodFees>0 && last.direct>0)
  assert.ok(last.rawSatisfaction>0 && last.mealSatisfaction>0 && last.sleeping>0)
  assert.equal(last.consumed,last.direct+last.boughtFood)
  assert.equal(last.consumed,last.eaten.reduce((a,b)=>a+b))
  for(let i=0;i<27;i++) {
    assert.equal(run.gathered[i],run.own[i]+run.delivered[i]+run.marketSales[i]+run.unsold[i])
    assert.equal(run.x[i], run.stock[i]+run.marketSales[i]-run.fodder[i]-run.retail[i]-run.kitchen[i]-
      run.served[i]-run.spoil[i]-run.village[i])
  }
  const none=simulate({n:0,days:10}).last
  for(const key of ['foodSpend','direct','boughtFood','labor','sleepers','sleeping','hungry']) assert.equal(none[key],0)
})

test('No sleep or food can defer heavy work, but ordinary work still succeeds without any grant', () => {
  const deprived=simulate({sleep:0,purchase:0,raw:false}).last
  const rested=simulate({sleep:1,purchase:0,raw:false}).last
  assert.equal(deprived.foodSpend+deprived.sleeping+deprived.consumed+deprived.paid,0)
  assert.ok(deprived.exhausted>rested.exhausted && deprived.hindered>0)
  assert.ok(deprived.labor>0 && deprived.watering>0 && deprived.busy>0)
  assert.equal(rested.exhaustedStarts,0)
})

test('One wallet cannot create fresh bars by switching between three full farms', () => {
  const one=sharedWallet(1),three=sharedWallet(3),withMeal=sharedWallet(3,true)
  assert.equal(three.acts,9*6*(4+3+2))
  assert.equal(three.drawn,9*4*36*(4+3+2))
  assert.ok(three.firstExhaustion<one.firstExhaustion)
  assert.ok(three.firstExhaustion<withMeal.firstExhaustion)
  assert.ok(three.tired>withMeal.tired && three.drawn>withMeal.drawn)
  assert.deepEqual(three.minutesToFull,[100,80,67])
  assert.throws(()=>sharedWallet(4))
})

test('Turning off vitality exactly reproduces the legacy 30-day fiscal checkpoint', () => {
  const prior=simulate({days:30,vitality:false}).last
  assert.equal(prior.cash,8298.47)
  assert.equal(prior.consumed+prior.foodSpend+prior.hindered+prior.labor,0)
})

test('Elapsed satiety carries fractions across work, respects sleep and stops at the floor without debt',()=>{
  const split={...fresh(),satiety:6000,stamina:0}
  recover(split,71,false,0)
  assert.deepEqual([split.satiety,split.carry],[6000,3550])
  exert(split,0)
  recover(split,1,false,0)
  assert.deepEqual([split.satiety,split.carry],[5909,0])
  const idle=fresh(), asleep={...fresh(),stamina:0}
  for (const [seconds,left] of [[28800,9600],[57600,8800],[172800,6400],[7*86400+65,2000]]) {
    recover(idle,seconds,false,0)
    recover(asleep,seconds,true,0)
    assert.equal(idle.satiety,left)
    assert.equal(asleep.satiety,left)
  }
  assert.equal(asleep.stamina,10000)
  assert.equal(idle.carry,0)
  exert(idle,1)
  assert.equal(idle.satiety,1964)
  recover(idle,3600*24*720,false,0)
  assert.equal(idle.satiety,1964)
  restore(idle,0)
  recover(idle,71,false,0)
  assert.deepEqual([idle.satiety,idle.carry],[2564,3550])
  restore(idle,3,10)
  assert.deepEqual([idle.satiety,idle.carry],[10000,0])
})

test('Hour rates integrate threshold crossings in real seconds, including a configurable zero floor',()=>{
  for (const rate of [0,25,50,199,3600,10000]) {
    for (const floor of [0,20,30,100]) {
      const r=vitalsDefaults.with(40,rate).with(41,floor)
      for(const [food,elapsed] of [[3000,3600],[3003,8645],[3500,12090],[3,911],[0,420]]) {
        const model={...fresh(r),stamina:0,satiety:food,carry:food>floor*100?221:0}
        let satiety=model.satiety, weighted=0, carry=model.carry
        for(let sec=0;sec<elapsed;sec++) {
          weighted+=satiety===0?r[14]:satiety<100*r[10]?r[13]:10000
          if (satiety>100*floor) {
            carry+=rate
            satiety=Math.max(100*floor,satiety-Math.floor(carry/3600))
            carry=satiety===100*floor?0:carry%3600
          }
        }
        recover(model,elapsed,false,0,r)
        assert.deepEqual([model.satiety,model.carry,model.stamina],[satiety,carry,Math.floor(weighted/(100*r[2]))])
      }
    }
  }
})

test('Turning off hourly decay reproduces prior costs while current results conserve every hundredth of satiety',()=>{
  const legacy=simulate({rules:priorVitals.with(40,0)})
  assert.deepEqual([legacy.last.foodSpend,legacy.last.supply,legacy.last.orders,legacy.last.cash],
    [11110.63,110569.40,298,27109.69])
  assert.equal(legacy.last.passive,0)
  assert.equal(legacy.last.offline,0)
  const {rows,last}=simulate()
  assert.ok(last.passive>last.offline && last.offline>0 && last.manual>0)
  for(const row of rows) {
    const balance=1300+row.rawSatisfaction+row.mealSatisfaction-row.passive-row.manual
    assert.ok(balance>=-1e-6 && balance<=1300+1e-6)
    assert.ok(row.passive<=13*(24*(row.day-1)+4)*0.5+1e-6)
  }
})

test('Brew recipe matches the contract, player and toolbox and is never a commodity pool',async()=>{
  const {readFile}=await import('node:fs/promises')
  const contract=await readFile(new URL('../src/Vitality.sol',import.meta.url),'utf8')
  const terms=contract.match(/beerRules\s*=\s*BeerRules\(([^)]+)\)/)[1].replace(/_/g,'').split(',').map(Number)
  assert.deepEqual(terms,[...beerDefaults,1])
  assert.deepEqual(clientBeer,beerDefaults)
  assert.deepEqual(defaultBeer,beerDefaults)
  assert.equal(beerId,6100)
  assert.ok(!goodsIds.includes(beerId))
  assert.equal(goodsIds.length,27)
})

test('A drink burns one owned unit, clamps both effects and leaves the active meal alone',()=>{
  const w={state:fresh(),beer:2,meal:3}
  assert.equal(drink(w,100),null)
  assert.equal(w.beer,2)
  Object.assign(w.state,{stamina:9990,satiety:8000,fractional:400,carry:450})
  assert.deepEqual(drink(w,100),{stamina:10,satiety:1200})
  assert.equal(w.state.fractional,0)
  assert.equal(w.state.carry,450)
  assert.equal(w.nextDrink,1900)
  assert.equal(drink(w,1899),null)
  assert.equal(w.beer,1)
  assert.deepEqual(drink(w,1900),{stamina:0,satiety:800})
  assert.equal(w.state.carry,0)
  assert.equal(w.beer,0)
  assert.equal(w.meal,3)
  w.state.satiety=0
  assert.equal(drink(w,3700),null)
  assert.equal(drink({...w,beer:1},3700,[3,0,10,0]),null)
})

test('The new decision compares food and beer to the actual menu, not a fixed purchase probability',()=>{
  const {x,y,stock}=simulate({days:1,n:0})
  const o={meals:true,beer:beerDefaults,raw:true,shopFood:true,pantry:55,rules:priorVitals,tripCost:0,
    tax:100,margin:1000,maxBill:100,foodBudget:50}
  const w={meal:-1,state:fresh(),cash:30000}
  const pick=(id=-1,n=0,time=3600)=>pickServing(w,o,x,y,stock,100,time,id,n)
  assert.equal(pick(),undefined)
  w.state.satiety=2000
  assert.equal(pick(1,5).id,0)
  assert.equal(pick(1,5).ticket.bill,442)
  assert.equal(quote(x[1],y[1],5,true,100).net,3069)
  w.meal=0
  assert.equal(pick(0,4).kind,'beer')
  assert.equal(pick(0,4).loss,quote(x[0],y[0],4,false,100).net-quote(x[0],y[0],1,false,100).net)
  w.nextDrink=101
  assert.equal(pick().kind,'shop')
  w.cash=5500
  assert.equal(pick(),undefined)
  assert.equal(pick(1,5).kind,'own')
  w.state.satiety=10000
  w.state.stamina=0
  w.cash=30000
  w.meal=-1
  assert.equal(pick().kind,'meal')
  assert.equal(pick(-1,0,0),undefined)
})

test('Demand-based trials conserve personal wheat, market inventory and every drink',()=>{
  const run=simulate({choice:true,beer:beerDefaults,purchase:0})
  const r=run.last
  assert.ok(r.brewed>0 && r.orders>0 && r.consumed>0)
  assert.equal(r.brewed,r.drunk)
  assert.equal(r.ownWheat+r.boughtWheat,r.brewed*beerDefaults[0])
  assert.ok(r.wheatSpend>0 && r.wheatLoss>0)
  assert.ok(r.gainBeer<=12*r.drunk && r.beerSatisfaction<=12*r.drunk)
  assert.equal(run.gathered[0],run.marketSales[0]+run.unsold[0]+r.ownWheat)
  assert.equal(run.flow[0],run.marketSales[0]-run.fodder[0]-r.boughtWheat)
  for (const row of run.rows) {
    assert.ok(row.orders<=13*row.day)
    const balance=1300+row.rawSatisfaction+row.mealSatisfaction+row.beerSatisfaction-row.passive-row.manual
    assert.ok(balance>=-1e-6 && balance<=1300+1e-6)
  }
  assert.deepEqual(simulate({choice:true,beer:beerDefaults,purchase:1}).last,r)
  assert.equal(simulate({choice:true,meals:false}).last.orders,0)
  assert.equal(simulate({choice:true}).last.brewed,0)
  for (const beer of [[0,8,12,1800],[1,0,0,0],[3,1,0,86401]]) assert.throws(()=>simulate({choice:true,beer}))
})

import {refillBasket} from './pilot-balance.mjs'
import {menuDefaults} from '../../../frontend/ver-005/game/tavern.mjs'

test('Each current dish uses the player recipe, duration, effect and service rate',()=>{
  assert.deepEqual(vitalsDefaults.slice(22,30),[6,0,8,0,6,2,12,5])
  assert.equal(priorVitals[22],5)
  const market=createMarket(null,0)
  const {x,y}=current({days:1,n:0})
  const source=[0,16,17,6]
  for(const [id,[units,buffs,seconds,markup]] of menuDefaults().entries()){
    const ticket=order(x,y,id)
    assert.deepEqual(ticket.items,source.filter((_,j)=>units[j]))
    assert.deepEqual(ticket.units,units.filter(Boolean))
    assert.equal(markup,1000)
    assert.equal(currentMenu.seconds[id],seconds)
    assert.deepEqual(buffs,currentMenu.effects.map((n,k)=>id===4||id===k?n:0))
    assert.equal(ticket.bill,Math.round(mealQuote(market,id,1).price*100))
  }
})

test('A packed cup has no second trip charge. Active meals lock another order until their own expiry',()=>{
  const {x,y,stock}=current({days:1,n:0})
  const options={meals:true,plan:currentMenu,beer:beerDefaults,raw:false,pantry:55,rules:vitalsDefaults,
    tripCost:2,tax:100,margin:1000,maxBill:100,foodBudget:50}
  const w={meal:0,until:3600,state:{...fresh(),satiety:2250},cash:9000,beer:1,cupCost:1216}
  const pick=t=>pickServing(w,options,x,y,stock,t,3600)
  assert.equal(pick(3599).kind,'carry')
  w.nextDrink=3601
  assert.equal(pick(3599),undefined)
  assert.equal(pick(3600).kind,'meal')
  w.state.satiety=10000
  assert.equal(pick(3600),undefined)
})

test('Normal shifts conserve packed beer, raw food, meal stock, satiety and funds in the same ledger',()=>{
  const run=current({days:90})
  assert.ok(run.last.packed && run.last.carried && run.last.orders && run.last.drunk && run.last.consumed)
  assert.ok(run.last.soldByDish.filter(Boolean).length>=3)
  for(const row of run.rows) {
    assert.equal(row.packed-row.carried,row.onHand)
    assert.equal(row.brewed-row.drunk,row.onHand)
    assert.equal(row.ownWheat+row.boughtWheat,3*row.brewed)
    assert.equal(row.orders,row.soldByDish.reduce((s,n)=>s+n))
    assert.ok(row.onHand>=0 && row.onHand<=13)
    assert.equal(Math.round(100*(77000+row.minted-row.burned)),Math.round(100*row.supply))
  }
  assert.equal(current({pack:false,days:7}).last.packed,0)
  assert.equal(current({beer:null,days:7}).last.drunk,0)
  assert.equal(current({meals:false,beer:null,days:7}).last.orders,0)
  assert.deepEqual(current({purchase:1,days:7}).last,current({purchase:0,days:7}).last)
})

test('Full refill after simultaneous harvests compares a single dish, at most one drink and every raw food',()=>{
  const ask=n=>{
    const r=sharedWallet(n,false,vitalsDefaults,1800)
    return {satiety:Math.round(r.satiety*100),stamina:Math.round(r.stamina*100)}
  }
  assert.deepEqual(refillBasket(fresh()),{id:-1,beer:0,raw:[0,0,0,0],bill:0})
  assert.deepEqual(refillBasket(ask(1)),{id:1,beer:0,raw:[1,0,0,0],bill:1713})
  assert.deepEqual(refillBasket(ask(2)),{id:4,beer:0,raw:[0,0,0,0],bill:3641})
  assert.deepEqual(refillBasket(ask(2),{feastUnits:[1,1,1,1]}),{id:1,beer:1,raw:[0,0,3,0],bill:5688})
  assert.equal(refillBasket(ask(2),{canDrink:false}).beer,0)
  assert.equal(refillBasket(ask(2),{canDine:false}).id,-1)
  assert.equal(refillBasket(ask(3)).id,4)
  assert.equal(refillBasket(ask(3),{includeFeast:false}).bill,17274)
})

test('A water tap ends on the current tool, a hoe charge continues on the next one',()=>{
  assert.equal(waterToolAfterTap(0.3,0.95),0)
  assert.equal(waterToolAfterTap(100.3,0.95),100)
  assert.equal(waterToolAfterTap(100,0.95),99.05)
  assert.equal(waterToolAfterTap(4.9999,0.95),4.0499)
  assert.throws(()=>waterToolAfterTap(0,1))
  const trial={days:16,n:1,plotPrices:Array(8).fill(1),noAnimals:true,
    rules:vitalsDefaults.with(11,0)}
  const run=current(trial), w=run.users[0]
  assert.equal(w.fields,9)
  assert.equal(w.tools[2],0) // 200 points in all, even though tier 7 crosses 100.
  assert.equal(w.tools[3],1)
  assert.equal(w.tools[4],(100-(run.last.watering/4)%100)%100)
  const partial=current({...trial,days:w.dates[5]}).users[0]
  assert.equal(partial.fields,7)
  assert.equal(partial.tools[2],95)
})

test('Candidate plot prices, hours, calendar, and menu quantities do not leak into the defaults',()=>{
  const before=current({days:3})
  const explicit=current({days:3,hoursByWallet:Array(13).fill(4),seasonTicks:81000,
    starterBags:[6,4,3],plotPrices:[250,500,1200,1800,2500,3400,4500,6000],
    feastUnits:[3,1,0,1],milkOptional:true,stockBps:100,volumeBps:100,questLimit:78,questWalletLimit:72})
  assert.deepEqual(explicit,before)
  for(const input of [
    {plotPrices:[500]}, {plotPrices:Array(8).fill(0)}, {plotPrices:Array(8).fill(1.25)},
    {plotPrices:Array(8).fill(1000001)}, {plotPrices:Array(8)},
    {hoursByWallet:[2,4]}, {hoursByWallet:Array(13).fill(7)}, {hoursByWallet:Array(13).fill(0)},
    {seasonTicks:0}, {starterBags:[0,1,-2]}, {feastUnits:[0,0,0,0]}, {milkOptional:1},
    {pairedDays:4}, {pairedDays:-1}, {pairedDays:1.1}
  ]) assert.throws(()=>current({days:3,...input}))
  assert.deepEqual(current({days:3}),before)
})

test('A multi-unit feast uses batch quotes, skips absent ingredients and respects each half-stock floor',()=>{
  const {x,y,stock}=current({days:1,n:0})
  const feast=()=>order(x,y,4,1000,stock,[4,2,0,1])
  x[17]=1
  const ticket=feast()
  assert.deepEqual(ticket.items,[0,16,6])
  assert.deepEqual(ticket.units,[4,2,1])
  assert.equal(ticket.bill,5191)
  assert.equal(ticket.costs[0],quote(x[0],y[0],4,true,0).gross)
  x[0]=stock[0]/2+4
  assert.ok(feast())
  x[0]--
  assert.equal(feast(),null)
})

test('Mixed Genesis sessions share one ledger while optional paired trials leave all real balances and statistics untouched',()=>{
  const options={days:36,seasonTicks:302400,starterBags:[9,6,4],milkOptional:true,
    hoursByWallet:[2,2,2,2,2,2,2,4,4,4,4,4,4],plotPrices:[200,200,175,150,150,40,100,50],
    feastUnits:[4,2,0,1],plan:{...currentMenu,seconds:currentMenu.seconds.with(4,10800)}}
  const run=current(options)
  const span=7
  const {delta,...observed}=current({...options,pairedDays:span})
  assert.deepEqual({...observed,delta:[]},run)
  assert.equal(run.delta.length,0)
  const count=run.users.reduce((sum,w)=>sum+w.dates.filter(day=>day && day+span<=options.days).length,0)
  assert.equal(delta.length,count)
  assert.ok(delta.some(d=>d.n===9))
  assert.ok(delta.some(d=>d.h===2))
  assert.ok(delta.some(d=>d.h===4))
  assert.ok(count<run.last.plots-run.users.length)
  for(const d of delta){
    const w=run.users.find(w=>w.id===d.id)
    assert.equal(d.h,w.hours)
    assert.equal(d.day,w.dates[d.n-2])
    assert.equal(d.seq.length,span)
    assert.ok(d.seq.every(Number.isSafeInteger))
    assert.ok(Math.abs(d.seq.at(-1)-(d.a-d.b)*span*100)<=0.50001)
  }
  for(const w of run.users){
    assert.equal(w.hours, options.hoursByWallet[w.k])
    assert.equal(w.dates.filter(Boolean).length,w.fields-1)
    assert.equal(w.tools[3],w.pen?0:1)
  }
  const [bread,egg,dairy,pie,feast]=run.last.soldByDish
  assert.ok(feast>0)
  assert.equal(run.served[0],bread+dairy+pie+4*feast)
  assert.equal(run.served[16],egg+2*feast)
  assert.equal(run.served[17],dairy)
  assert.equal(run.served[6],pie+feast)
  assert.ok(run.last.portion>run.kitchen[17])
  assert.equal(run.kitchen[0],2*run.last.portion)
  assert.equal(run.kitchen[16],run.last.portion)
  assert.deepEqual(run.pools.map(p=>p.id),goodsIds)
  assert.equal(run.pools.filter(p=>p.paused).length,run.last.paused)
  for(const [i,p] of run.pools.entries()){
    assert.equal(p.stock,run.x[i])
    assert.equal(p.reserve,run.y[i]/100)
    assert.equal(p.openingStock,run.stock[i])
    assert.equal(p.openingReserve,run.initial[i]/100)
    for(const key of ['gathered','served','kitchen','spoil','village']) assert.equal(p[key],run[key][i])
  }
})

test('optional demand is a funded scenario only and is never double counted in public use',()=>{
  const opt={days:56,seed:2312,plotPrices:[200,200,175,150,150,40,100,50]}
  const base=current(opt)
  assert.equal(base.last.voluntarySpend,0)
  assert.deepEqual(current({...opt,voluntary:{weeklySpendBps:0,useGoods:true}}),base)
  for(const useGoods of [true,false]){
    const voluntary={buffer:500,weeklySpendBps:3000,useGoods}
    const a=current({...opt,voluntary})
    assert.ok(a.last.voluntarySpend>0)
    assert.equal(a.last.ingredientsPaid>0,useGoods)
    assert.ok(a.last.voluntarySpend>=a.last.ingredientsPaid)
    assert.equal(a.last.festivalUnits>0,useGoods)
    assert.equal(a.last.festivalUnits,a.festival.reduce((x,y)=>x+y,0))
    for(const [i,p] of a.pools.entries()){
      assert.equal(p.stock,p.openingStock+a.flow[i]-p.served-p.kitchen-p.spoil-p.village-p.festival)
      if(![0,1,2,3,4,7,8,16].includes(i))assert.equal(p.festival,0)
    }
    for(const [i,row] of a.rows.entries()){
      if(row.day%7)assert.equal(row.voluntarySpend,a.rows[i-1]?.voluntarySpend??0)
    }
    const {delta,...paired}=current({...opt,voluntary,pairedDays:14})
    assert.ok(delta.length)
    assert.deepEqual({...paired,delta:[]},a)
  }
  for(const voluntary of [{buffer:-1},{weeklySpendBps:10001},{useGoods:1}])
    assert.throws(()=>current({...opt,voluntary}))
})
