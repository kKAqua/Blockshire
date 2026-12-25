import {funded,balanced} from './helpers/equipped.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {act,advance,createPractice,createShopExample,createFeederExample,rules,feedSchedule,canEat,listChicken,chickenQuote,tradeChicken,animalBudget,animalQuote,sellChicken,watchPracticeRules} from '../game/practice.mjs'
import {cropPrices,productPrices,toolPrices,disposalFee,animalLimits} from '../../../contracts/ver-004/scripts/economy-data.mjs'

function blocked(s,...args){
  const before=JSON.stringify(s)
  assert.throws(()=>act(s,...args))
  assert.equal(JSON.stringify(s),before)
}
function farmer(){
  const s=funded()
  act(s,'claim')
  return s
}
function ranch(){
  const s=farmer()
  act(s,'unlockPen')
  act(s,'buyChicken')
  act(s,'move')
  return s
}

test('practice uses starter costs and cannot access a wallet, network or saved data',()=>{
  const module=readFileSync(new URL('../game/practice.mjs',import.meta.url),'utf8')
  assert.doesNotMatch(module,/\b(?:window|document|fetch|localStorage|sessionStorage|ethereum|XMLHttpRequest|indexedDB)\b/)
  assert.deepEqual(rules.toolCost,Object.values(toolPrices))
  assert.deepEqual(rules.livestock,animalLimits)
  assert.equal(createPractice().market.pools[4000].y,1600*cropPrices[0].buyback)
  assert.equal(createPractice().market.pools[6000].y,441*productPrices[0].buyback)
  assert.equal(rules.clearFee,disposalFee(rules.chickenCost))
  const a=createPractice(),b=createPractice()
  act(a,'claim')
  blocked(a,'claim')
  assert.equal(b.claimed,false)
  blocked(b,'fillCan')
  assert.deepEqual(b.tools,[0,0,0,0,0])
})

test('the separate shop example has no effect on the farm and preserves units during resale',()=>{
  const s=createShopExample(),farm=createPractice()
  const baseline=JSON.stringify(farm)
  blocked(s,'buyEgg')
  blocked(s,'buyWheat')
  act(s,'sellWheat')
  assert.equal(s.market.pools[4000].stock,1602)
  assert.equal(s.seed,7.91)
  blocked(s,'sellWheat')
  act(s,'sellEggs')
  act(s,'buyEgg')
  act(s,'buyWheat')
  assert.equal(s.wheat,1)
  assert.equal(s.eggs,1)
  assert.equal(s.market.pools[4000].stock,1601)
  assert.equal(s.market.pools[6000].stock,442)
  balanced(s)
  assert.equal(JSON.stringify(farm),baseline)
  assert.equal(createShopExample().seed,0)
})

test('sequential unlocks pay exactly once, require tools and spend hammer on each pen',()=>{
  const s=funded()
  blocked(s,'unlockPlot',1)
  act(s,'claim')
  blocked(s,'unlockPlot',2)
  act(s,'unlockPlot',1)
  act(s,'unlockPen',0)
  assert.equal(s.seed,630)
  assert.deepEqual(s.tools,[100,100,95,0,100])
  blocked(s,'unlockPlot',1)
  act(s,'unlockPlot',2)
  assert.equal(s.seed,130)
  assert.equal(s.tools[2],85)
  blocked(s,'unlockPlot',3)
  blocked(s,'unlockPen',1)
  blocked(s,'unlockPen',2)
  s.seed=880
  act(s,'buyTool',3)
  act(s,'unlockPen',1)
  assert.equal(s.seed,0)
  assert.equal(s.tools[3],0)
})

test('only the first manual water boosts growth, topping up charges the remaining volume',()=>{
  const s=farmer(),p=s.plots[0]
  act(s,'plant')
  blocked(s,'water')
  act(s,'fillCan')
  act(s,'water')
  assert.equal(p.percent,10)
  blocked(s,'water')
  const prior=s.water
  act(s,'fillCan')
  assert.equal(s.water,prior-36)
  advance(s,rules.reminder)
  assert.equal(p.watered,false)
  act(s,'water')
  assert.equal(p.ready,1620)
  advance(s,450)
  act(s,'water')
  advance(s,720)
  assert.equal(p.mature,true)
  advance(s,6000)
  act(s,'harvest')
  assert.equal(s.wheat,4)
  assert.equal(s.tools[4],99)
  assert.equal(p.used,false)
  act(s,'sell')
  assert.equal(s.seed,1015.8)
  assert.equal(s.market.pools[4000].stock,1604)
  act(s,'buyWheat')
  assert.equal(s.seed,1011.77)
  assert.equal(s.wheat,1)
  assert.equal(s.market.pools[4000].stock,1603)
})

test('drought damage persists and clearing a dead crop needs one point of sickle wear',()=>{
  const s=funded()
  act(s,'plant')
  advance(s,900)
  assert.equal(s.plots[0].damaged,true)
  advance(s,450)
  assert.equal(s.plots[0].dead,true)
  act(s,'rain')
  blocked(s,'harvest')
  act(s,'claim')
  act(s,'harvest')
  assert.equal(s.wheat,0)
  assert.equal(s.tools[4],99)
  act(s,'rain')
  act(s,'plant')
  advance(s,900)
  act(s,'fillCan')
  act(s,'water')
  advance(s,720)
  act(s,'harvest')
  assert.equal(s.wheat,3)
})

test('rain tops up existing and newly opened pens, never spends tools or first watering credit',()=>{
  const s=farmer()
  act(s,'plant')
  act(s,'rain')
  act(s,'unlockPen')
  act(s,'fillCan')
  act(s,'fillBucket')
  blocked(s,'water')
  blocked(s,'trough')
  advance(s,1200)
  assert.equal(s.pens[0].level,rules.capacity)
  assert.equal(s.plots[0].boosted,false)
  assert.equal(s.plots[0].damaged,false)
  act(s,'rain')
  act(s,'water')
  advance(s,420)
  assert.equal(s.plots[0].mature,true)
  assert.equal(s.tools[0],99)
  assert.equal(s.tools[1],100)
})

test('feeding requires enough water and one wheat, collect once, hatch no automatic eggs',()=>{
  const s=ranch()
  s.wheat=1
  blocked(s,'feed')
  act(s,'fillBucket')
  act(s,'trough')
  act(s,'feed')
  assert.equal(s.wheat,0)
  blocked(s,'feed')
  blocked(s,'clear')
  blocked(s,'collect')
  advance(s,1800)
  assert.equal(s.pens[0].level,rules.capacity-16*1800)
  act(s,'collect')
  assert.equal(s.eggs,1)
  blocked(s,'collect')
  blocked(s,'feed')
  act(s,'remove')
  assert.equal(s.chickens,0)
  assert.equal(s.loose.length,1)
  assert.equal(s.pens[0].count,0)
})

test('even an uncollected egg expires at death, a dead animal stops drinking and blocks the spot',()=>{
  const s=ranch(),pen=s.pens[0],first=pen.animals[0]
  s.wheat=1
  act(s,'fillBucket')
  act(s,'trough')
  act(s,'feed')
  advance(s,rules.hunger)
  assert.ok(first.hungry&&first.resolved)
  advance(s,rules.death-rules.hunger-1800)
  for(let i=0;i<2;i++){act(s,'buyChicken');act(s,'move')}
  advance(s,1800)
  assert.ok(first.dead&&!first.resolved)
  assert.equal(pen.count,3)
  blocked(s,'collect')
  blocked(s,'move')
  act(s,'fillBucket')
  act(s,'trough')
  const level=pen.level
  advance(s,10)
  assert.equal(pen.level,level-16*2*10)
  s.seed=1
  blocked(s,'clear')
  s.seed=2
  act(s,'clear')
  assert.equal(s.seed,0)
  assert.equal(pen.count,2)
  assert.equal(pen.animals[0].occupied,false)
})

test('large training skips and single ticks give the same drought, death, evaporation and recharge',()=>{
  const s=ranch(),other=ranch()
  for(const state of [s,other]){
    act(state,'plant')
    act(state,'fillBucket')
    act(state,'trough')
  }
  advance(s,7000)
  for(let tick=0;tick<7000;tick++)advance(other,1)
  assert.deepEqual(s,other)
  assert.equal(s.pens[0].level,rules.capacity-16*7000)
})

test('separate feeder lesson demonstrates the four unprotected deadlines at 1×',()=>{
  const s=createFeederExample(),a=s.pens[0].animals[0]
  assert.equal(s.seed,80)
  assert.equal(s.wheat,12)
  for(const [time,stage] of [[1800,0],[9000,1],[18000,2],[540000,3],[1296000,4]]){
    advance(s,time-s.tick-1)
    assert.equal(a.stage,Math.max(0,stage-1))
    advance(s,1)
    assert.equal(a.stage,stage)
    assert.equal(a.dead,stage===4)
    assert.equal(a.units,stage?0:1)
  }
  blocked(s,'feed')
  assert.equal(createPractice().seed,0)
})

function lesson(lifespan){
  const s=createFeederExample(lifespan)
  act(s,'unlockFeeder')
  return s
}
const collectAll=s=>{for(const j of [0,1,2])act(s,'collect',0,j)}
const values=(s,key)=>s.pens[0].animals.map(a=>a[key])

test('80 SEED opens one shared 48-meal feeder. Other pens stay locked',()=>{
  const s=createFeederExample(),p=s.pens[0]
  blocked(s,'deposit')
  blocked(s,'unlockFeeder',1)
  s.seed=79
  blocked(s,'unlockFeeder')
  s.seed=80
  act(s,'unlockFeeder')
  assert.equal(s.seed,0)
  blocked(s,'unlockFeeder')
  for(const n of [13,0,-1,1.5])blocked(s,'deposit',0,n)
  blocked(s,'deposit',1,1)
  assert.ok(p.animals.every(a=>!('meals' in a)))
  s.wheat=50
  act(s,'deposit',0,47)
  blocked(s,'deposit',0,2)
  act(s,'deposit',0,1)
  blocked(s,'deposit',0,1)
  assert.equal(p.meals,48)
  assert.equal(s.wheat,2)
  act(s,'withdraw')
  assert.equal(s.wheat,50)
  assert.equal(p.meals,0)
  blocked(s,'withdraw')
})

test('three chickens share six meals in 10 hours, then none at 10d and three at 12.5d after collection',()=>{
  const s=lesson(),p=s.pens[0]
  assert.equal(s.seed,0)
  act(s,'deposit',0,6)
  const preview=feedSchedule(p,s.tick)
  assert.deepEqual(preview.next,[9000,9000,9000])
  assert.deepEqual(preview.lastFed,[18000,18000,18000])
  assert.equal(p.meals,6)
  advance(s,rules.hunger-1)
  assert.equal(p.meals,6)
  advance(s,1)
  assert.equal(p.meals,3)
  advance(s,rules.hunger)
  assert.equal(p.meals,0)
  assert.deepEqual(values(s,'units'),[1,1,1])
  collectAll(s)
  assert.equal(s.eggs,3)
  blocked(s,'collect')
  act(s,'deposit',0,6)
  advance(s,432000) // Ten days at 1×, still 60 hours before an idle meal.
  assert.equal(p.meals,6)
  assert.deepEqual(values(s,'stage'),[2,2,2])
  assert.deepEqual(feedSchedule(p,s.tick).next,[558000,558000,558000])
  advance(s,108000-1)
  assert.equal(p.meals,6)
  advance(s,1)
  assert.equal(p.meals,3)
  assert.deepEqual(values(s,'stage'),[0,0,0])
  assert.deepEqual(values(s,'ready'),[0,0,0])
  assert.equal(s.eggs,3)
  act(s,'withdraw')
  assert.equal(s.wheat,3)
  assert.equal(p.level,0)
  blocked(s,'feed')
})

test('only shortages at a tie rotate priority and a refill never pays for a missed meal',()=>{
  const s=lesson(),p=s.pens[0]
  act(s,'rain')
  s.wheat=60
  for(const start of [0,1,2]){
    act(s,'deposit',0,4)
    advance(s,rules.hunger)
    assert.equal(p.cursor,start)
    assert.equal(p.meals,1)
    assert.deepEqual(feedSchedule(p,s.tick).next,p.animals.map((a,j)=>j===start?s.tick+rules.hunger:0))
    advance(s,rules.hunger)
    const expected=p.animals.map((a,j)=>j===start?s.tick:s.tick-rules.hunger)
    assert.deepEqual(values(s,'lastFed'),expected)
    assert.equal(p.cursor,(start+1)%3)
    act(s,'deposit',0,1)
    advance(s,1)
    assert.deepEqual(values(s,'lastFed'),expected)
    assert.equal(p.meals,1)
    act(s,'withdraw')
    collectAll(s)
    for(const j of [0,1,2])act(s,'feed',0,j)
  }
  assert.equal(s.eggs,3)
  assert.equal(s.wheat,39)
})

test('two meals at a three-way tie give the last unserved spot the next turn',()=>{
  const s=lesson(),p=s.pens[0]
  act(s,'deposit',0,2)
  advance(s,rules.hunger)
  assert.equal(p.cursor,2)
  assert.deepEqual(values(s,'lastFed'),[9000,9000,0])
  collectAll(s)
  for(const j of [0,1,2])act(s,'feed',0,j)
  act(s,'deposit',0,2)
  advance(s,rules.hunger)
  assert.equal(p.cursor,1)
  assert.deepEqual(values(s,'lastFed'),[18000,9000,18000])
})

test('earliest meal wins even when the later spot is first in rotation',()=>{
  const s=lesson(),p=s.pens[0]
  advance(s,rules.period)
  collectAll(s)
  act(s,'feed',0,2)
  advance(s,200)
  act(s,'feed',0,0)
  act(s,'deposit',0,1)
  assert.deepEqual(feedSchedule(p,s.tick).next,[0,0,10800])
  advance(s,rules.hunger)
  assert.equal(p.cursor,0)
  assert.deepEqual(values(s,'lastFed'),[2000,0,10800])
  assert.deepEqual(values(s,'stage'),[1,1,0])
  act(s,'deposit',0,1)
  advance(s,rules.hunger-200)
  assert.deepEqual(values(s,'lastFed'),[2000,0,19800])
  assert.equal(p.meals,0)
})

test('collection preserves the last meal, a new cycle uses bag food, single exits preserve the shared balance',()=>{
  const s=lesson(),p=s.pens[0]
  act(s,'deposit',0,8)
  advance(s,rules.hunger+123)
  collectAll(s)
  assert.equal(p.meals,5)
  act(s,'remove',0,1)
  assert.equal(p.meals,5)
  assert.equal(s.wheat,4)
  advance(s,rules.critical-124)
  assert.equal(p.meals,5)
  advance(s,1)
  assert.equal(p.meals,3)
  act(s,'rain')
  advance(s,456)
  act(s,'feed',0,2)
  assert.equal(p.meals,3)
  assert.equal(s.wheat,3)
  advance(s,rules.hunger)
  assert.equal(p.meals,2)
  act(s,'collect',0,2)
  act(s,'remove',0,2)
  assert.equal(p.meals,2)
  act(s,'remove',0,0)
  assert.equal(p.meals,0)
  assert.equal(s.wheat,5)
  blocked(s,'deposit')
  act(s,'restable',0,s.loose[0].serial)
  assert.ok(p.feeder)
  assert.equal(p.cursor,0)
})

test('dead and overdue animals cannot consume food or refund food meant for their pen mates',()=>{
  const s=lesson(),p=s.pens[0]
  advance(s,rules.hunger)
  blocked(s,'deposit')
  act(s,'collect',0,0)
  act(s,'deposit',0,6)
  advance(s,rules.death-rules.hunger)
  assert.deepEqual(values(s,'dead'),[false,true,true])
  assert.equal(p.meals,4)
  s.seed=2*rules.clearFee
  act(s,'clear',0,1)
  act(s,'clear',0,2)
  assert.equal(p.meals,4)
  assert.equal(s.wheat,6)
  act(s,'remove',0,0)
  assert.equal(s.wheat,10)
  assert.equal(p.meals,0)
  act(s,'restable',0,s.loose[0].serial)
  advance(s,rules.critical)
  assert.equal(canEat(p.animals[0]),false)
  blocked(s,'deposit')
  act(s,'rain')
  act(s,'feed')
  assert.equal(canEat(p.animals[0]),true)
})

test('a full feeder covers 16 meals per animal when the configured lifespan allows it',()=>{
  for(const idle of [false,true]){
    const s=lesson(17*rules.critical),p=s.pens[0]
    s.wheat=48
    act(s,'deposit',0,48)
    advance(s,rules.period)
    if(idle)collectAll(s)
    const end=16*(idle?rules.critical:rules.hunger)
    advance(s,end-s.tick-1)
    assert.equal(p.meals,3)
    advance(s,1)
    assert.equal(p.meals,0)
    assert.deepEqual(values(s,'lastFed'),[end,end,end])
    assert.deepEqual(values(s,'stage'),[0,0,0])
    if(!idle)collectAll(s)
    assert.equal(s.eggs,3)
    blocked(s,'collect')
  }
})

test('one long absence and repeated short skips produce identical shared balances and animal outcomes',()=>{
  const s=lesson(),other=lesson()
  for(const state of [s,other]){
    act(state,'deposit',0,11)
    advance(state,rules.period)
    act(state,'collect',0,1)
  }
  const end=rules.death+rules.critical
  advance(s,end-s.tick)
  while(other.tick<end)advance(other,Math.min(3113,end-other.tick))
  assert.deepEqual(s,other)
})

test('planting locks the lifetime and ripe wheat eventually dies even under rain',()=>{
  const s=farmer(),p=s.plots[0]
  s.lifespans[3000]=rules.period
  blocked(s,'plant')
  s.lifespans[3000]=rules.period+10
  act(s,'rain')
  act(s,'plant')
  s.lifespans[3000]=rules.cropLife
  advance(s,rules.period+9)
  assert.ok(p.mature&&p.units>0)
  advance(s,1)
  assert.ok(p.dead&&!p.mature)
  act(s,'harvest')
  assert.equal(s.wheat,0)
  act(s,'plant')
  assert.equal(p.expiresAt-s.tick,rules.cropLife)
  advance(s,rules.period)
  act(s,'harvest')
  const stock=s.wheat
  advance(s,rules.cropLife)
  assert.ok(stock>0&&s.wheat===stock)
})

test('lifespan takes precedence over meals at both the default cutoff and an exact tie',()=>{
  for(const lifespan of [rules.animalLife,12*rules.critical]){
    const s=lesson(lifespan),p=s.pens[0]
    s.wheat=48
    act(s,'rain')
    act(s,'deposit',0,48)
    advance(s,rules.period)
    collectAll(s)
    advance(s,lifespan-s.tick-1)
    assert.ok(p.animals.every(a=>!a.dead&&a.stage===2))
    assert.equal(p.meals,15) // Eleven complete meals per chicken at 30h intervals.
    advance(s,1)
    assert.ok(p.animals.every(a=>a.dead&&a.expiresAt===s.tick))
    assert.equal(p.meals,15)
    assert.equal(p.level,rules.capacity)
    blocked(s,'feed')
  }
})

test('unused vouchers do not age and moving out never resets age or hunger',()=>{
  const s=farmer()
  act(s,'buyChicken')
  advance(s,rules.animalLife)
  act(s,'unlockPen')
  s.lifespans[5000]=rules.hunger+12
  act(s,'move')
  const a=s.pens[0].animals[0]
  assert.equal(a.born,s.tick)
  s.lifespans[5000]=rules.animalLife
  act(s,'remove')
  advance(s,rules.hunger)
  act(s,'restable',0,a.serial)
  assert.equal(a.stage,1)
  assert.equal(a.lastFed,a.born)
  act(s,'rain')
  s.wheat=1
  act(s,'feed')
  advance(s,12)
  assert.ok(a.dead)
  blocked(s,'collect')
})

test('a listed chicken can be fed in place and only the seller collects the outstanding egg',()=>{
  const s=ranch(),p=s.pens[0],a=p.animals[0]
  act(s,'invite')
  act(s,'rain')
  s.wheat=5
  act(s,'unlockFeeder')
  act(s,'deposit',0,3)
  advance(s,rules.hunger)
  act(s,'feed')
  listChicken(s,a.serial,51,302400)
  assert.equal(chickenQuote(s,a.serial).price,51)
  blocked(s,'remove')
  advance(s,rules.period)
  act(s,'collect')
  assert.equal(s.eggs,1)
  const quote=chickenQuote(s,a.serial)
  assert.equal(quote.fee,1.02)
  act(s,'feed')
  assert.throws(()=>tradeChicken(s,quote))
  advance(s,rules.period)
  const cash=s.seed
  tradeChicken(s,chickenQuote(s,a.serial))
  assert.equal(s.eggs,2)
  assert.equal(a.ready,0)
  assert.equal(s.seed,cash+49.98)
  assert.equal(s.wheat,3)
  assert.equal(p.count,0)
  assert.equal(p.meals,0)
  assert.equal(s.neighbor.loose.at(-1),a)
  balanced(s)
  assert.throws(()=>tradeChicken(s,quote))
})

test('out-of-pen offers keep aging, receive no care, expire and reject stale quotes',()=>{
  const s=ranch(),p=s.pens[0],a=p.animals[0]
  act(s,'invite')
  for(const cost of [0,1.1,-1,NaN,240001])assert.throws(()=>listChicken(s,a.serial,cost,1800,true))
  assert.equal(p.count,1)
  listChicken(s,a.serial,45,43200,true)
  assert.equal(p.count,0)
  const first=chickenQuote(s,a.serial)
  advance(s,151)
  assert.throws(()=>tradeChicken(s,first))
  act(s,'rain')
  blocked(s,'feed')
  blocked(s,'restable',0,a.serial)
  advance(s,rules.hunger-s.tick)
  assert.equal(a.stage,1)
  assert.throws(()=>tradeChicken(s,first))
  advance(s,43200*rules.ticksPerBlock-s.tick)
  assert.equal(a.sale,undefined)
  act(s,'restable',0,a.serial)
  listChicken(s,a.serial,45,302400,true)
  const next=chickenQuote(s,a.serial)
  act(s,'cancelAnimal',a.serial)
  listChicken(s,a.serial,45,302400)
  assert.throws(()=>tradeChicken(s,next))
  advance(s,rules.death-s.tick)
  assert.ok(a.dead)
  assert.equal(a.sale,undefined)
  listChicken(s,a.serial,45,302400)
  blocked(s,'disposeAnimal',a.serial)
  act(s,'cancelAnimal',a.serial)
  blocked(s,'restable',0,a.serial)
  act(s,'disposeAnimal',a.serial)
  assert.equal(s.loose.length,0)
})

test('living and deceased animals retain identity, death needs consent and cleanup remains separate',()=>{
  for(const dead of [false,true]){
    const s=farmer()
    if(dead)s.lifespans[5000]=rules.hunger
    act(s,'invite')
    blocked(s,'invite')
    const a=s.neighbor.loose[0],first=chickenQuote(s,a.serial,true)
    advance(s,dead?rules.hunger:123)
    if(dead)assert.throws(()=>tradeChicken(s,first,true))
    const quote=chickenQuote(s,a.serial,true)
    const before=s.market.unallocated
    if(dead)assert.throws(()=>tradeChicken(s,quote))
    tradeChicken(s,quote,dead)
    assert.equal(s.seed,1000-45)
    assert.equal(s.loose.length,1)
    assert.equal(s.loose[0],a)
    assert.equal(s.market.unallocated,before+0.9)
    if(dead){
      act(s,'disposeAnimal',a.serial)
      assert.equal(s.loose.length,0)
      assert.equal(s.seed,1000-45-2)
    }
    assert.equal(s.neighbor.loose.length,0)
    balanced(s)
    if(!dead){
      act(s,'unlockPen')
      act(s,'restable',0,a.serial)
      assert.equal(s.pens[0].animals[0],a)
      assert.equal(a.born,0)
    }
  }
})


test('Tavern uses the least of the three prices and rounds only the final whole SEED amount',()=>{
  const s=farmer()
  act(s,'unlockPen')
  act(s,'buyChicken')
  s.chickenCost=43
  act(s,'move')
  s.chickenCost=50
  s.officialChickenPrice=53
  advance(s,1)
  // Rounding 43 × 50% before applying the age fraction would give 20.
  const q=animalQuote(s,1)
  assert.equal(q.base,43)
  assert.equal(q.payout,21)
  s.chickenCost=40
  assert.equal(animalQuote(s,1).payout,19)
  s.officialChickenPrice=33
  assert.equal(animalQuote(s,1).payout,16)
  const before=JSON.stringify(s)
  assert.throws(()=>sellChicken(s,q))
  assert.equal(JSON.stringify(s),before)
  s.officialChickenPrice=2
  assert.equal(animalQuote(s,1).reason,4)
  const short=farmer()
  short.lifespans[5000]=2000
  act(short,'unlockPen')
  act(short,'buyChicken')
  act(short,'move')
  advance(short,1999)
  assert.equal(animalQuote(short,1).reason,4)
  advance(short,1)
  assert.equal(animalQuote(short,1).reason,1)
})

test('buyback consumes the chicken and voucher, releases the last pen meal balance and pays from treasury',()=>{
  const s=ranch(),pen=s.pens[0]
  act(s,'buyChicken')
  act(s,'move')
  act(s,'buyChicken') // Keep one unused voucher.
  act(s,'unlockFeeder')
  s.wheat=4
  act(s,'deposit',0,4)
  const cash=s.seed,treasury=s.market.livestock
  const first=animalQuote(s,1)
  assert.equal(first.refund,0)
  sellChicken(s,first)
  assert.equal(pen.count,1)
  assert.equal(pen.meals,4)
  assert.equal(pen.animals[0].occupied,false)
  assert.throws(()=>sellChicken(s,first))
  const last=animalQuote(s,2,first.day+1)
  assert.equal(last.refund,4)
  sellChicken(s,last,first.day+1)
  assert.equal(pen.count,0)
  assert.equal(pen.meals,0)
  assert.equal(s.wheat,4)
  assert.equal(s.chickens,1)
  assert.equal(s.market.pools[6000].stock,441)
  assert.equal(s.seed,cash+44)
  assert.equal(s.market.livestock,treasury-44)
  balanced(s)
  assert.equal(animalQuote(s,2).reason,1)
})

test('the shop rejects listings, active or uncollected cycles, dead or unowned animals and insufficient funds',()=>{
  const s=ranch()
  const reject=reason=>{
    const q=animalQuote(s,1)
    assert.equal(q.reason,reason)
    if(reason<=3)assert.equal(q.payout,0)
    const before=JSON.stringify(s)
    assert.throws(()=>sellChicken(s,q))
    assert.equal(JSON.stringify(s),before)
  }
  act(s,'invite')
  assert.equal(animalQuote(s,2).reason,1)
  listChicken(s,1,45,1800)
  reject(2)
  act(s,'cancelAnimal',1)
  s.wheat=1
  act(s,'rain')
  act(s,'feed')
  reject(3)
  advance(s,rules.period)
  reject(3)
  act(s,'collect')
  s.market.livestock=21
  reject(6)
  s.market.livestock=22
  assert.equal(animalQuote(s,1).reason,0)
  advance(s,rules.death)
  reject(1)
})

test('bag and market transfers preserve adoption price, hunger history and lifetime for the Tavern',()=>{
  const s=farmer()
  act(s,'invite')
  s.chickenCost=s.officialChickenPrice=80
  advance(s,rules.hunger)
  tradeChicken(s,chickenQuote(s,1,true))
  const q=animalQuote(s,1)
  assert.equal(q.base,45)
  assert.equal(q.grade,1)
  assert.equal(q.bps,3500)
  assert.equal(q.left,rules.animalLife-rules.hunger)
  assert.equal(q.payout,15)
  advance(s,rules.stop-rules.hunger)
  assert.throws(()=>sellChicken(s,q))
  const next=animalQuote(s,1)
  assert.equal(next.grade,2)
  assert.equal(next.bps,2000)
  assert.equal(next.payout,8)
  sellChicken(s,next)
  assert.equal(s.loose.length,0)
  balanced(s)
})

test('feeding cannot erase a poor buyback grade and only healthy productive collections restore one step',()=>{
  const s=ranch()
  act(s,'rain')
  s.wheat=4
  advance(s,rules.critical)
  const q=animalQuote(s,1)
  assert.equal(q.grade,3)
  assert.equal(q.bps,500)
  assert.equal(q.payout,2)
  act(s,'feed')
  assert.equal(s.pens[0].animals[0].stage,0)
  assert.equal(animalQuote(s,1).grade,3)
  advance(s,rules.hunger)
  act(s,'collect')
  assert.equal(s.eggs,0)
  assert.equal(animalQuote(s,1).grade,3)
  for(const grade of [2,1,0]){
    act(s,'feed')
    advance(s,rules.period)
    assert.equal(animalQuote(s,1).grade,grade+1)
    act(s,'collect')
    assert.equal(animalQuote(s,1).grade,grade)
  }
  assert.equal(s.eggs,3)
})

test('timely production meals protect grade but idle automatic meals remember the prior production stop',()=>{
  const a=lesson(),b=lesson()
  for(const state of [a,b]){
    act(state,'deposit',0,6)
    advance(state,rules.hunger)
    collectAll(state)
    assert.equal(animalQuote(state,1).grade,0)
  }
  advance(a,rules.critical)
  advance(b,rules.critical-1)
  advance(b,1)
  assert.deepEqual(a,b)
  assert.equal(a.pens[0].animals[0].stage,0)
  assert.equal(animalQuote(a,1).grade,2)
})

test('UTC day controls the one chicken per breed and 120 SEED shared buyback limits',()=>{
  const s=ranch()
  const day=20000
  const adopt=()=>{act(s,'buyChicken');act(s,'move')}
  assert.deepEqual(animalBudget(s,day),{day,units:1,budget:120,dailyCategoryBudget:120})
  sellChicken(s,animalQuote(s,1,day),day)
  adopt()
  assert.deepEqual(animalBudget(s,day),{day,units:0,budget:98,dailyCategoryBudget:98})
  assert.equal(animalQuote(s,2,day).reason,5)
  advance(s,432000)
  assert.equal(animalQuote(s,2,day).reason,5)
  const q=animalQuote(s,2,day+1)
  assert.equal(q.reason,0)
  assert.throws(()=>sellChicken(s,q,day+2))
  s.animalSales={day:day+1,units:0,spent:0,categorySpent:0}
  for(const [field,cap] of [['spent',120],['categorySpent',120]]){
    s.animalSales[field]=cap-q.payout+1
    assert.equal(animalQuote(s,2,day+1).reason,5)
    assert.throws(()=>sellChicken(s,q,day+1))
    s.animalSales[field]--
    assert.equal(animalQuote(s,2,day+1).reason,0)
  }
  sellChicken(s,q,day+1)
  assert.deepEqual(animalBudget(s,day+1),{day:day+1,units:0,budget:0,dailyCategoryBudget:0})
  assert.deepEqual(animalBudget(s,day+2),{day:day+2,units:1,budget:120,dailyCategoryBudget:120})
})


function operatingDraft(){
  const lifespans={}
  for(let i=0;i<16;i++)lifespans[3000+i]=12345
  for(let i=0;i<11;i++)lifespans[5000+i]=2000000
  return {
    schema:1,release:'ver-004-rc4',savedAt:1750000000000,lifespans,
    animalCare:Array.from({length:11},()=>[3600,7200,9000,15000,5]),
    animalTerms:Array.from({length:11},()=>({rates:[6000,4000,3000,0],units:3,budget:80})),
    animalCategoryBudget:100,ranchPrices:Array(11).fill(90),voucherPrices:Array(11).fill(40),
    feederPrice:99
  }
}
async function preview(s,draft=operatingDraft()){
  let handler,reads=0,updates=0
  const bs={
    ready:Promise.resolve(),
    read(topic,key){
      assert.equal(topic,'operating')
      assert.equal(key,'ver-004-rc4')
      reads++
      return draft
    },
    on(fn){handler=fn;return ()=>{handler=null}}
  }
  const stop=watchPracticeRules(s,bs,()=>updates++)
  await bs.ready
  assert.equal(reads,1)
  return {stop,get updates(){return updates},get active(){return !!handler},
    publish(value,topic='operating',key='ver-004-rc4'){
      draft=value
      handler?.({topic,key})
    }}
}

test('Editor previews the published operating record, ignoring unrelated assets, stale snapshots and missing bridges',async()=>{
  const s=ranch(),regular=ranch(),record=operatingDraft()
  const untouched=JSON.stringify(regular)
  const trial=await preview(s,record)
  assert.equal(s.operatingAt,record.savedAt)
  assert.equal(s.chickenCost,90)
  assert.equal(s.clearFee,4)
  assert.equal(s.officialChickenPrice,40)
  assert.equal(animalQuote(s,1).payout,24)
  assert.equal(s.pens[0].animals[0].adoptionCost,45)
  assert.equal(s.seed,regular.seed)
  assert.equal(s.market.unallocated,regular.market.unallocated)
  assert.equal(trial.updates,1)
  trial.publish(null,'admin')
  trial.publish(null,'operating','ver-003')
  trial.publish(record)
  assert.equal(trial.updates,1)
  record.animalTerms[0].rates[0]=9000
  record.lifespans[3000]=9999
  assert.equal(animalQuote(s,1).payout,24)
  assert.equal(s.lifespans[3000],12345)
  trial.stop()
  assert.equal(trial.active,false)
  trial.publish(record)
  assert.equal(animalQuote(s,1).payout,24)
  watchPracticeRules(regular,null,()=>assert.fail())()
  assert.equal(JSON.stringify(regular),untouched)
})

test('Editor supports all nine plots, a separate replacement purchase, FIFO wear and legacy snapshots',async()=>{
  const s=funded(),record=operatingDraft()
  record.cultivation={tiers:Array.from({length:8},(_,i)=>[10+i,10]),life:55,price:37}
  const trial=await preview(s,record)
  act(s,'claim')
  assert.equal(s.tools[2],55)
  for(let i=1;i<=5;i++)act(s,'unlockPlot',i)
  assert.equal(s.tools[2],5)
  blocked(s,'unlockPlot',6)
  assert.equal(s.seed,940)
  act(s,'buyTool',2)
  assert.equal(s.seed,903)
  assert.equal(s.tools[2],60)
  for(let i=6;i<=8;i++)act(s,'unlockPlot',i)
  assert.equal(s.tools[2],30)
  assert.equal(s.seed,855)
  assert.equal(s.plots.filter(p=>!p.locked).length,9)
  blocked(s,'unlockPlot',9)
  trial.publish(operatingDraft())
  assert.equal(s.tools[2],75)
  assert.equal(s.cultivation.tiers[5][0],rules.plotCost[6])
  assert.equal(s.plots.filter(p=>!p.locked).length,9)
  balanced(s)
})

test('Editor keeps actual wear through a cap cut and restore, including worn hoes in the treasury',async()=>{
  const {discardPractice,practiceDiscards,deliverPracticePrize,practiceInventory}=await import('../game/discard-practice.mjs')
  const s=farmer(),record=operatingDraft()
  record.cultivation={tiers:Array.from({length:8},()=>[5,15]),life:100,price:15}
  const trial=await preview(s,record)
  for(let i=1;i<=5;i++)act(s,'unlockPlot',i)
  assert.equal(s.tools[2],25)
  record.cultivation.life=55
  trial.publish(record)
  assert.equal(s.tools[2],1)
  const hoe=practiceDiscards(s).find(item=>item.id===7004)
  discardPractice(s,[{...hoe,amount:1n}])
  record.cultivation.life=100
  trial.publish(record)
  const prize=practiceInventory(s).find(item=>item.id===7004)
  assert.equal(prize.price,15)
  deliverPracticePrize(s,prize)
  assert.equal(s.tools[2],25)
  record.cultivation.life=55
  trial.publish(record)
  act(s,'buyTool',2)
  act(s,'unlockPlot',6)
  assert.equal(s.tools[2],41)
  balanced(s)
})

test('published lifetimes apply to new wheat and chicks, and a pen schedule is locked until its last occupant leaves',async()=>{
  const s=ranch(),pen=s.pens[0],old=pen.animals[0]
  act(s,'rain')
  act(s,'plant')
  const cash=s.seed
  const trial=await preview(s)
  assert.equal(old.expiresAt,rules.animalLife)
  assert.equal(s.plots[0].expiresAt,rules.cropLife)
  advance(s,rules.period)
  act(s,'harvest')
  act(s,'plant')
  assert.equal(s.plots[0].expiresAt,s.tick+12345)
  act(s,'buyChicken')
  act(s,'move')
  const young=pen.animals[1]
  assert.equal(young.adoptionCost,90)
  assert.equal(young.expiresAt,s.tick+2000000)
  assert.equal(young.care.hunger,rules.hunger)
  act(s,'unlockFeeder')
  assert.equal(s.seed,cash-90-99)
  act(s,'remove')
  act(s,'remove',0,1)
  act(s,'restable',0,young.serial)
  assert.equal(young.care.hunger,3600)
  assert.equal(young.care.death,15000)
  assert.equal(young.expiresAt,s.tick+2000000)
  s.wheat=6
  blocked(s,'deposit',0,6)
  act(s,'deposit',0,5)
  trial.publish(null)
  assert.equal(s.chickenCost,45)
  assert.equal(s.lifespans[3000],rules.cropLife)
  assert.equal(s.plots[0].expiresAt,rules.period+12345)
  assert.equal(young.care.critical,9000)
  advance(s,9000)
  assert.equal(pen.meals,4)
  assert.equal(young.lastFed,s.tick)
  assert.equal(young.careGrade,2)
  assert.equal(young.stage,0)
  trial.stop()
})

test('daily usage survives changes to published caps and a stale confirmation cannot pay out',async()=>{
  const s=ranch(),trial=await preview(s),day=23456
  sellChicken(s,animalQuote(s,1,day),day)
  act(s,'buyChicken')
  act(s,'move')
  assert.deepEqual(animalBudget(s,day),{day,units:2,budget:56,dailyCategoryBudget:76})
  const before=animalQuote(s,2,day),tight=operatingDraft()
  tight.animalTerms[0].units=0
  tight.animalTerms[0].budget=3
  tight.animalCategoryBudget=0
  trial.publish(tight)
  assert.deepEqual(animalBudget(s,day),{day,units:0,budget:0,dailyCategoryBudget:0})
  assert.equal(animalQuote(s,2,day).reason,5)
  assert.throws(()=>sellChicken(s,before,day))
  trial.publish(operatingDraft())
  assert.throws(()=>sellChicken(s,before,day))
  assert.deepEqual(animalBudget(s,day),{day,units:2,budget:56,dailyCategoryBudget:76})
  trial.publish(null)
  assert.deepEqual(animalBudget(s,day),{day,units:0,budget:96,dailyCategoryBudget:96})
  assert.deepEqual(animalBudget(s,day+1),{day:day+1,...rules.livestock})
  trial.stop()
})

test('incompatible or corrupt Editor data falls back to all defaults and exiting before readiness attaches no listener',async()=>{
  const s=ranch(),trial=await preview(s)
  for(const change of [
    r=>r.schema=2,r=>r.release='ver-003',r=>r.lifespans[3000]=1800,
    r=>r.animalCare[0][0]=rules.period,r=>r.animalCare[0][1]=3600,r=>r.animalCare[0][4]=145,
    r=>r.animalTerms[0].rates[0]=4000,r=>r.animalTerms[0].rates[3]=-1,r=>r.animalTerms[0].budget=2**32,
    r=>r.animalTerms[0].units=1.1,r=>r.voucherPrices[0]=NaN,r=>r.ranchPrices[0]=4,
    r=>r.animalCategoryBudget=Number.MAX_SAFE_INTEGER+1,r=>r.feederPrice=0
  ]){
    trial.publish(operatingDraft())
    const invalid=operatingDraft()
    change(invalid)
    trial.publish(invalid)
    assert.equal(s.operatingAt,0)
    assert.equal(s.chickenCost,rules.chickenCost)
    assert.equal(s.lifespans[3000],rules.cropLife)
    assert.equal(s.feederPrice,rules.feederPrice)
    assert.deepEqual(s.livestock,rules.livestock)
  }
  trial.stop()
  const bs={ready:Promise.resolve(),read:()=>assert.fail(),on:()=>assert.fail()}
  watchPracticeRules(s,bs,()=>assert.fail())()
  await bs.ready
})

test('regrowth is locked at sowing and shares the original expiry with no carried watering credit',async()=>{
  const s=farmer(),draft=operatingDraft()
  draft.regrowth=Array.from({length:16},()=>[2,12500])
  const trial=await preview(s,draft)
  act(s,'plant')
  act(s,'fillCan')
  act(s,'water')
  act(s,'rain')
  const p=s.plots[0],expires=p.expiresAt
  trial.publish(null)
  advance(s,p.ready)
  act(s,'harvest')
  assert.equal(p.harvestsLeft,1)
  assert.equal(p.ready,s.tick+2250)
  assert.equal(p.boosted,false)
  assert.equal(p.expiresAt,expires)
  advance(s,2250)
  act(s,'harvest')
  assert.equal(p.used,false)
  assert.equal(s.wheat,10)
  act(s,'plant')
  assert.equal(p.harvestsLeft,1)
  trial.stop()
})

test('an early manual withdrawal cancels pending production but preserves its prior hunger clock',()=>{
  const s=ranch()
  act(s,'rain')
  s.wheat=1
  act(s,'feed')
  advance(s,200)
  act(s,'remove')
  advance(s,rules.period)
  assert.equal(s.eggs,0)
  assert.equal(s.loose[0].ready,0)
  assert.equal(s.loose[0].lastFed,0)
})
