import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {act,advance,createPractice,createShopExample,createFeederExample,rules} from '../game/practice.mjs'
import {cropPrices,productPrices,toolPrices,disposalFee} from '../../../contracts/ver-004/scripts/economy-data.mjs'

function blocked(s,...args){
  const before=JSON.stringify(s)
  assert.throws(()=>act(s,...args))
  assert.equal(JSON.stringify(s),before)
}
function farmer(){
  const s=createPractice()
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
  assert.doesNotMatch(module,/\b(?:import|window|document|fetch|localStorage|sessionStorage|ethereum|XMLHttpRequest|indexedDB)\b/)
  assert.deepEqual(rules.toolCost,Object.values(toolPrices))
  assert.equal(rules.wheatPrice,cropPrices[0].buyback)
  assert.equal(rules.wheatSale,cropPrices[0].sale)
  assert.equal(rules.eggSale,productPrices[0].sale)
  assert.equal(rules.eggPrice,productPrices[0].buyback)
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
  assert.deepEqual(s,{seed:108,wheat:0,eggs:2,stock:{wheat:2,eggs:0}})
  blocked(s,'sellWheat')
  act(s,'sellEggs')
  assert.deepEqual(s,{seed:128,wheat:0,eggs:0,stock:{wheat:2,eggs:2}})
  act(s,'buyWheat')
  act(s,'buyEgg')
  assert.deepEqual(s,{seed:100,wheat:1,eggs:1,stock:{wheat:1,eggs:1}})
  act(s,'buyEgg')
  blocked(s,'buyEgg')
  s.seed=7
  blocked(s,'buyWheat')
  assert.equal(JSON.stringify(farm),baseline)
  assert.deepEqual(createShopExample(),{seed:100,wheat:2,eggs:2,stock:{wheat:0,eggs:0}})
})

test('sequential unlocks pay exactly once, require tools and spend hammer on each pen',()=>{
  const s=createPractice()
  blocked(s,'unlockPlot',1)
  act(s,'claim')
  blocked(s,'unlockPlot',2)
  act(s,'unlockPlot',1)
  act(s,'unlockPen',0)
  assert.equal(s.seed,100)
  assert.deepEqual(s.tools,[100,100,95,0,100])
  blocked(s,'unlockPlot',1)
  blocked(s,'unlockPlot',2)
  blocked(s,'unlockPen',1)
  blocked(s,'unlockPen',2)
  s.seed=1280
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
  assert.equal(s.seed,1011)
  assert.deepEqual(s.stock,{wheat:4,eggs:0})
  act(s,'buyWheat')
  assert.equal(s.seed,1003)
  assert.equal(s.wheat,1)
  assert.equal(s.stock.wheat,3)
})

test('drought damage persists and clearing a dead crop needs one point of sickle wear',()=>{
  const s=createPractice()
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
  blocked(s,'remove')
  blocked(s,'clear')
  blocked(s,'collect')
  advance(s,1800)
  assert.equal(s.pens[0].level,rules.capacity-16*1800)
  act(s,'collect')
  assert.equal(s.eggs,1)
  blocked(s,'collect')
  blocked(s,'feed')
  act(s,'remove')
  assert.equal(s.chickens,1)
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

test('separate feeder lesson demonstrates the four unprotected deadlines at 10×',()=>{
  const s=createFeederExample(),a=s.pens[0].animals[0]
  assert.equal(s.seed,560)
  assert.equal(s.wheat,12)
  for(const [time,stage] of [[1800,0],[9000,1],[18000,2],[432000,3],[1296000,4]]){
    advance(s,time-s.tick-1)
    assert.equal(a.stage,Math.max(0,stage-1))
    advance(s,1)
    assert.equal(a.stage,stage)
    assert.equal(a.dead,stage===4)
    assert.equal(a.units,stage?0:1)
  }
  blocked(s,'feed')
  assert.equal(createPractice().seed,1000)
})

test('120 SEED opens a feeder once for all three spots and no other pen',()=>{
  const s=createFeederExample()
  blocked(s,'deposit')
  blocked(s,'unlockFeeder',1)
  s.seed=119
  blocked(s,'unlockFeeder')
  s.seed=120
  act(s,'unlockFeeder')
  assert.equal(s.seed,0)
  blocked(s,'unlockFeeder')
  blocked(s,'deposit',0,0,13)
  blocked(s,'deposit',0,0,0)
  blocked(s,'deposit',0,2)
  act(s,'deposit',0,0,2)
  act(s,'deposit',0,1,3,false)
  blocked(s,'deposit',0,1,1,true)
  assert.equal(s.wheat,7)
  act(s,'withdraw',0,1)
  assert.equal(s.wheat,10)
  advance(s,1800)
  for(const j of [0,1]){act(s,'collect',0,j);act(s,'remove',0,j)}
  assert.equal(s.wheat,12)
  act(s,'move')
  assert.ok(s.pens[0].feeder)
  assert.equal(s.pens[0].animals[0].meals,0)
})

test('survival feeds at critical without recovering a lost egg, and each chicken has separate stock',()=>{
  const s=createFeederExample()
  const [a,b]=s.pens[0].animals
  act(s,'unlockFeeder')
  advance(s,rules.stop)
  blocked(s,'deposit',0,0,1,false)
  act(s,'deposit',0,0,1,true)
  advance(s,rules.critical-rules.stop)
  assert.deepEqual([a.stage,a.meals,a.units,a.lastFed],[0,0,0,rules.critical])
  assert.equal(b.stage,3)
  blocked(s,'deposit',0,1)
  advance(s,rules.death-rules.critical)
  assert.ok(!a.dead&&b.dead)
  act(s,'collect')
  assert.equal(s.eggs,0)
  act(s,'rain')
  act(s,'feed')
  assert.equal(a.stage,0)
})

test('care protects one pending egg over 24h and never creates more produce',()=>{
  const s=createFeederExample(),a=s.pens[0].animals[0]
  s.wheat=50
  act(s,'unlockFeeder')
  act(s,'deposit',0,0,48,false)
  blocked(s,'deposit',0,0,1,false)
  advance(s,rules.critical-1)
  assert.equal(a.meals,1)
  advance(s,1)
  assert.deepEqual([a.meals,a.units,a.stage],[0,1,0])
  act(s,'collect')
  blocked(s,'collect')
  assert.equal(s.eggs,1)
  advance(s,rules.hunger)
  assert.equal(a.stage,1)
  assert.equal(a.ready,0)
})
