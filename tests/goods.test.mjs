import assert from 'node:assert/strict'
import {test} from 'node:test'
import {blockAt,normalizePlayer,exchange,quote,craft,spend,claim,allItems,catalog,keyOf} from '../web/src/goods.mjs'
import {deliver,board} from '../web/src/requests.mjs'

function start(options={}){
  const s={bag:{wheat:4,egg:2,milk:1,fertilizer:1},coins:320,pet:4,...options}
  normalizePlayer(s,0)
  return s
}
function submit(s,slot,block=900,day=0){
  return deliver(s,block,day,slot,id=>s.bag[keyOf[id]],(id,n)=>spend(s,keyOf[id],n))
}
test('preview has distinct Farm and Items IDs, re-entry never duplicates first mint records',()=>{
  const s=start()
  normalizePlayer(s,2000)
  assert.equal(s.tavern.designs.length,58)
  assert.equal(new Set(allItems.map(k=>catalog[k].id)).size,58)
  assert.equal(allItems.every(k=>keyOf[catalog[k].id]===k),true)
  assert.equal(blockAt(s,1799999),1799)
  assert.equal(blockAt(s,1800000),1800)
})
test('day one crosses shops and crafting without spending the buyback pool',()=>{
  const s=start()
  assert.deepEqual(board(s,900).requests.map(r=>[r.id,r.units,r.reward]),[[7000,1,16.15],[6007,1,32.22],[3012,3,4.99]])
  s.shop.reserve=0
  submit(s,0)
  assert.equal(s.coins,336.15)
  assert.equal(s.bag.fertilizer,0)
  assert.equal(s.shop.reserve,0)
  assert.throws(()=>submit(s,0))
  assert.throws(()=>submit(s,1))
  assert.equal(exchange(s,'buffalo-milk',false,1,920),-25)
  submit(s,1,921)
  assert.equal(exchange(s,'seed-blueberry',false,3,923),-36)
  submit(s,2,925)
  assert.equal(s.tavern.mintedCents,5336)
  assert.equal(s.shop.reserve,25)
  assert.equal(s.coins,312.36)
  assert.equal(craft(s,2,926),true)
  assert.equal(s.bag.fertilizer,1)
  assert.throws(()=>submit(s,0,1800))
  assert.equal(board(s,1800).requests.filter(r=>r.done).length,0)
})
test('counter sales and crafting invalidate old orders, tool claims survive losing the item',()=>{
  const s=start()
  const order={key:'wheat',seller:'me',left:2}
  s.market={orders:[order]}
  assert.equal(craft(s,0,900),true)
  assert.equal(order.moved,true)
  assert.equal(s.bag.feed,1)
  assert.equal(exchange(s,'wheat',true,3,905),false)
  assert.equal(exchange(s,'wheat',true,2,906),4)
  assert.equal(s.bag.wheat,0)
  assert.equal(s.shop.reserve,39996)
  assert.equal(claim(s,'bucket',907),true)
  spend(s,'bucket',1)
  assert.equal(claim(s,'bucket',908),false)
})
test('official sale uses finite stock, UTC limits and reserve, no new issuance',()=>{
  const s=start({coins:5000})
  const before=structuredClone(s.tavern)
  s.bag.pumpkin=101
  assert.equal(quote(s,'pumpkin',true,0).max,41)
  assert.equal(exchange(s,'pumpkin',true,41,901,0),4920)
  assert.equal(exchange(s,'pumpkin',true,1,902,0),false)
  assert.equal(exchange(s,'pumpkin',true,1,903,86400000),120)
  const n=s.shop.stock.pumpkin
  assert.equal(exchange(s,'pumpkin',false,n+1,904),false)
  assert.equal(exchange(s,'pumpkin',false,n,906),-141*n)
  assert.equal(s.shop.stock.pumpkin,0)
  assert.deepEqual(s.tavern,before)
})
test('only one equipped pet follows, even after restoring a stale selection',()=>{
  assert.equal(start({equipped:[0,11]}).pet,0)
  assert.equal(start({equipped:[]}).pet,-1)
  assert.equal(start({equipped:[1,1]}).pet,-1)
  assert.equal(start({equipped:[11,4,2]}).pet,4)
})
