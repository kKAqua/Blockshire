import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cropWater} from '../../../contracts/ver-004/scripts/economy-data.mjs'
import {act,advance,createPractice,planting,practiceSeedItems,tradeProduce} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'
import {practiceDiscards,discardPractice,deliverPracticePrize,practiceInventory} from '../game/discard-practice.mjs'
import {balanced} from './helpers/equipped.mjs'

const {crops}=JSON.parse(readFileSync(new URL('../../../contracts/ver-004/config/genesis.dashboard.json',import.meta.url)))
const climates=['plains','coast','highlands']
function player(options={}){
  const s=createPractice(true,{crops,cropWater,...options})
  s.seed=1000
  s.market.strategy-=s.seed
  return s
}

test('the cart follows all 16 release rules, one seed per order, and never plants on purchase',()=>{
  for(const [region,climate] of climates.entries()){
    const s=player()
    practiceFarms(s,{region})
    const entries=practiceSeedItems(s,[{collection:'Farm',id:'3002',image:'potato.png',name:'Potato Seeds'}])
    assert.equal(entries.length,16)
    assert.equal(entries[2].image,'potato.png')
    const started=structuredClone(s.starters)
    for(const [crop,item] of entries.entries()){
      const rule=crops[crop],before=s.seed
      assert.equal(item.id,3000+crop)
      assert.equal(item.cost,rule.seedCost)
      assert.equal(planting(s,crop).duration,Math.ceil(rule.baseBlocks*rule[climate]/10))
      assert.equal(planting(s,crop).water,cropWater[crop])
      assert.equal(item.enabled,!!rule[climate])
      if(item.enabled){
        act(s,'buySeed',item.id,1)
        assert.equal(s.seed,before-item.cost)
        assert.equal(practiceSeedItems(s)[crop].owned,1)
      }else{
        assert.throws(()=>act(s,'buySeed',item.id,1),/climate/)
        assert.throws(()=>act(s,'plant',0,crop),/climate/)
        assert.equal(s.seed,before)
        assert.equal(s.seeds[crop],0)
      }
    }
    assert.deepEqual(s.starters,started)
    assert(s.plots.every(p=>!p.used))
    balanced(s)
  }
})

test('planting spends free rights first, then a bag seed, then one paid seed',()=>{
  const s=player({starterCounts:[1,1,1]})
  act(s,'buySeed',3000,1)
  act(s,'claim')
  act(s,'rain')
  const after=s.seed
  for(const [stock,paid] of [[1,0],[0,0],[0,1]]){
    act(s,'plant')
    assert.equal(planting(s).free,0)
    assert.equal(s.seeds[0],stock)
    assert.equal(s.seed,after-paid*crops[0].seedCost)
    assert.throws(()=>act(s,'plant'),/occupied/)
    assert.equal(s.seeds[0],stock)
    advance(s,s.plots[0].duration)
    act(s,'harvest')
    balanced(s)
  }
})

test('a purchased seed follows the player between farms and honours growth bonuses and sale pools',()=>{
  const s=player()
  const farms=practiceFarms(s,{query:new URLSearchParams('farms=0,1,2'),
    defaults:collection=>collection==='Farms'?[{name:'Growth',bps:1000}]:[]})
  farms.select(1)
  act(s,'buySeed',3010,1)
  farms.select(2)
  assert.throws(()=>act(s,'plant',0,10),/climate/)
  assert.equal(s.seeds[10],1)
  farms.select(1)
  act(s,'claim')
  act(s,'rain')
  const before=s.seed
  act(s,'plant',0,10)
  assert.equal(s.seed,before)
  assert.equal(s.seeds[10],0)
  assert.equal(s.plots[0].ready,Math.ceil(s.plots[0].duration*10000/11000))
  advance(s,s.plots[0].ready)
  act(s,'harvest')
  assert.equal(s.coconut,Math.round(crops[10].units*1.2))
  tradeProduce(s,'coconut','sell')
  assert.equal(s.coconut,0)
  assert(s.seed>before)
  balanced(s)
})

test('bad orders preserve funds, and only loose seed NFTs can return to the wishing pool',()=>{
  const s=player()
  for(const [id,n] of [[2999,1],[3016,1],[3000,0],[3000,2],[3000,-1],[3000,.5]]){
    assert.throws(()=>act(s,'buySeed',id,n))
  }
  assert.throws(()=>act(createPractice(),'buySeed',3000,1),/SEED/)
  assert.equal(s.seed,1000)
  act(s,'buySeed',3003,1)
  const row=practiceDiscards(s).find(r=>r.id===3003)
  assert.equal(row.available,1n)
  const {value}=discardPractice(s,[{...row,amount:1n}])
  assert.equal(value,BigInt(crops[3].seedCost))
  assert.equal(s.seeds[3],0)
  deliverPracticePrize(s,practiceInventory(s).find(r=>r.id===3003))
  assert.equal(s.seeds[3],1)
  act(s,'plant',0,3)
  assert(!practiceDiscards(s).some(r=>r.id===3003))
  balanced(s)
})
