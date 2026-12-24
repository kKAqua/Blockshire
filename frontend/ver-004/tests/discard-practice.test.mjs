import {funded,balanced} from './helpers/equipped.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {act,createPractice,practiceTools} from '../game/practice.mjs'
import {practiceDiscards,discardPractice} from '../game/discard-practice.mjs'
import {practiceWish,practiceQuote,wishRewards} from '../game/plaza-wish.mjs'

const unit=10n**18n
const pick=(s,id,amount=1n)=>({...practiceDiscards(s).find(row=>row.id===id),amount})
function win(s,id){
  s.tick+=27001
  let index=0n
  for(const row of practiceQuote(s,1).entries){
    if(row.id===id)return practiceWish(s,1,index)
    index+=row.weight
  }
  assert.fail('Missing prize '+id)
}

test('a practice batch returns only loose holdings to unlisted treasury inventory without SEED or wish quota changes',()=>{
  const s=funded(true)
  assert.deepEqual(practiceDiscards(s),[])
  act(s,'claim')
  act(s,'unlockPen')
  act(s,'buyChicken')
  act(s,'move')
  act(s,'buyChicken')
  act(s,'unlockFeeder')
  for(let n=0;n<4;n++)act(s,'buyWheat')
  act(s,'deposit',0,1)
  act(s,'buyEgg')
  const before=practiceQuote(s,1)
  assert.equal(pick(s,4000).available,3n)
  assert.equal(pick(s,5000).available,1n)
  const listed=structuredClone(s.market.pools)
  const result=discardPractice(s,[pick(s,4000,2n),pick(s,6000),pick(s,5000),pick(s,7006)])
  assert.deepEqual(result,{count:5n,value:101n})
  assert.equal(s.wheat,1)
  assert.equal(s.eggs,0)
  assert.equal(s.chickens,0)
  assert.equal(s.pens[0].count,1)
  assert.equal(s.pens[0].meals,1)
  assert.equal(s.tools[4],0)
  const after=practiceQuote(s,1)
  assert.equal(after.value,before.value+101n*unit)
  assert.equal(after.count,before.count+5n)
  for(const key of ['reserve','wallet','playerUsed','globalUsed'])assert.equal(after[key],before[key])
  assert.deepEqual(s.market.pools,listed)
  assert.equal(win(s,4000).id,4000)
  assert.deepEqual(s.market.pools,listed)
  assert.equal(win(s,5000).id,5000)
  assert.equal(s.chickens,1)
  assert.equal(win(s,7006).collection,'Items')
  assert.equal(s.tools[4],100)
  assert.deepEqual(wishRewards(s),[])
  assert.equal(practiceQuote(createPractice(true),1).count,32n)
})

test('zero, negative, imprecise, duplicate, protected, unavailable and stale entries reject the entire selection',()=>{
  const s=funded(true)
  act(s,'claim')
  act(s,'buyWheat')
  const first=pick(s,7003),wheat=pick(s,4000)
  const before=practiceQuote(s,1)
  assert.throws(()=>discardPractice(s,[]))
  for(const invalid of [first,...[0n,-1n,1.5,2n,2n**255n].map(amount=>({...wheat,amount})),
    ...['GenesisCharacters','Houses','Farms','Items','Wildlife'].map(collection=>({...wheat,collection})),
    {...wheat,tokenId:5000n},{...wheat,available:11n},null]){
    assert.throws(()=>discardPractice(s,[first,invalid]))
    assert.equal(s.wheat,1)
    assert.equal(s.tools[1],100)
    assert.deepEqual(practiceQuote(s,1),before)
  }
  act(s,'buyWheat')
  assert.throws(()=>discardPractice(s,[first,wheat]),/changed/)
  assert.equal(s.wheat,2)
  assert.equal(s.tools[1],100)
})

test('tool wear follows each unit in FIFO order while water charges expire on discard',()=>{
  const s=funded(true)
  act(s,'claim')
  act(s,'fillCan')
  act(s,'plant')
  act(s,'water')
  act(s,'unlockPlot',1)
  act(s,'buyTool',2)
  assert.deepEqual(practiceTools(s,2),[95,100])
  discardPractice(s,[pick(s,7002),pick(s,7004)])
  assert.equal(s.can,0)
  assert.deepEqual(practiceTools(s,2),[100])
  win(s,7002)
  assert.equal(s.tools[0],99.05)
  assert.equal(s.can,0)
  win(s,7004)
  assert.deepEqual(practiceTools(s,2),[100,95])
  discardPractice(s,[pick(s,7004,2n)])
  assert.equal(s.tools[2],0)
  win(s,7004)
  assert.equal(s.tools[2],100)
  win(s,7004)
  assert.deepEqual(practiceTools(s,2),[100,95])
  assert.throws(()=>act(s,'claim'))
})

test('a returned wish reward is counted once and can be drawn again',()=>{
  const s=funded(true)
  win(s,6010)
  assert.deepEqual(wishRewards(s),[{id:6010,count:1}])
  discardPractice(s,[pick(s,6010)])
  assert.deepEqual(wishRewards(s),[])
  assert.equal(practiceQuote(s,1).count,32n)
  assert.equal(practiceQuote(s,1).value,742n*unit)
  assert.equal(practiceQuote(s,1).playerUsed,1n)
  win(s,6010)
  assert.deepEqual(wishRewards(s),[{id:6010,count:1}])
})
