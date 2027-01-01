import {funded,balanced} from './helpers/equipped.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {act,createPractice} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'
import {practiceRelease} from '../game/practice-release.mjs'

const example=()=>({id:1,category:1,currency:'SEED',price:'100',supply:3,sold:0,pending:0,open:true,
  weights:['0','1','1'],available:[16,8,2]})
function setup(value,random=()=>0.99){
  const s=funded()
  const f=practiceFarms(s,{query:new URLSearchParams('farms=0,1&owned=0,1,2&houses=0,1,2')})
  const r=practiceRelease(s,f,{bridge:{read:()=>value},random})
  return {s,f,r,set:next=>{value=next;r.sync()}}
}

test('release opens once per attached house, mailbox read state and notices follow that specific house',()=>{
  const {f,r,set}=setup(null)
  assert.equal(r.previewRelease(),null)
  assert.equal(r.unread(),false)
  set(example())
  assert.equal(r.unread(),true)
  assert.equal(r.previewMail()[0].id,1n)
  assert.equal(r.unread(),false)
  f.select(1)
  assert.equal(r.unread(),true)
  f.equip(2,2)
  f.select(2)
  assert.equal(r.unread(),false)
  set({...example(),sold:3,open:false})
  f.select(0)
  assert.equal(r.unread(),false)
  set({...example(),id:2,category:2,available:[9,8,9]})
  assert.equal(r.unread(),true)
  assert.deepEqual(r.previewMail().map(b=>b.id),[2n,1n])
  f.select(2)
  assert.deepEqual(r.previewMail().map(b=>b.id),[2n])
})

test('paid practice draws deliver to bag, respect category supply, reject repeated quotes and leave equipment alone',()=>{
  const {s,f,r}=setup(example())
  const before=f.roster().bindings,q=r.previewRelease()
  const first=r.buyPreview(q)
  assert.deepEqual([first.tokenId,first.design],[3n,2n])
  assert.throws(()=>r.buyPreview(q),/changed/)
  r.buyPreview(r.previewRelease())
  const final=r.buyPreview(r.previewRelease())
  assert.deepEqual([final.tokenId,final.design],[5n,1n])
  assert.equal(r.previewRelease().open,false)
  assert.throws(()=>r.buyPreview(r.previewRelease()))
  assert.equal(s.seed,700)
  assert.equal(s.drawReceipts.seed,300)
  balanced(s)
  assert.deepEqual(f.roster().bindings,before)
  assert.equal(f.inventory(1).length,6)
  assert.throws(()=>f.grantHouse(2),/supply/)
})

test('test USDC uses six decimals, new terms invalidate prior quotes and balances never leak across currencies',()=>{
  const {s,r,set}=setup(example())
  const old=r.previewRelease()
  set({...example(),id:2,currency:'USDC',price:'0.125001'})
  assert.throws(()=>r.buyPreview(old),/changed/)
  const q=r.previewRelease()
  assert.equal(q.price,125001n)
  r.buyPreview(q)
  assert.equal(r.previewRelease().balance,q.balance-q.price)
  assert.equal(s.drawReceipts.usdc,125001)
  assert.equal(s.seed,1000)
  set({...example(),id:3,currency:'USDC',price:'1000'})
  assert.throws(()=>r.buyPreview(r.previewRelease()),/balance/)
  assert.equal(s.seed,1000)
})

test('closed, invalid and stale batches do not create a paid draw action',()=>{
  for(const patch of [{id:-1},{category:0},{supply:27},{weights:['0','0','0']},{currency:'ETH'},{price:'0.5'},{available:[25,0,0]}]){
    const {r}=setup({...example(),...patch})
    assert.equal(r.previewRelease(),null)
  }
  const {r,s}=setup({...example(),open:false})
  assert.throws(()=>r.buyPreview(r.previewRelease()))
  assert.equal(s.seed,1000)
})

test('simulated release proceeds remain separate from free buyback reserves',()=>{
  const {s,r}=setup(example())
  s.market.npc=1
  s.wheat=1
  r.buyPreview(r.previewRelease())
  assert.equal(s.market.unallocated,100)
  assert.equal(s.market.npc,1)
  act(s,'sellWheat')
  assert.equal(s.wheat,0)
  assert.equal(s.drawReceipts.seed,100)
})

test('direct founder allocation can leave more than 26 designs for a later release',()=>{
  const {r}=setup({...example(),supply:27,weights:['1','1','1'],available:[20,9,2]})
  assert.equal(r.previewRelease().supply,27)
})

test('activated practice wallets without a character can draw with their own funds',()=>{
  const s=createPractice(true,{character:null})
  const f=practiceFarms(s,{hero:null})
  const batch={...example(),currency:'USDC',price:'1'}
  const r=practiceRelease(s,f,{bridge:{read:()=>batch}})
  assert.equal(f.playable,false)
  assert.equal(s.seed,0)
  assert.equal(r.buyPreview(r.previewRelease()).state,4)
  assert.equal(f.inventory(1).length,2)
  assert.equal(s.usedCharacters.size,0)
  assert.equal(s.seed,0)
  f.setCharacter(3)
  assert.equal(s.seed,0)
  s.seed=10
  f.setCharacter(null)
  Object.assign(batch,{id:2,currency:'SEED',price:'10'})
  r.sync()
  assert.equal(r.buyPreview(r.previewRelease()).state,4)
  assert.equal(s.seed,0)
})

test('the character-free Editor link uses a spendable USDC example unless Dashboard sets its own terms',()=>{
  const s=createPractice(true,{character:null})
  const f=practiceFarms(s,{hero:null})
  const query=new URLSearchParams('plaza=1&draw=farm&character=none')
  const r=practiceRelease(s,f,{query})
  assert.equal(r.previewRelease().currency,'USDC')
  assert.equal(r.buyPreview(r.previewRelease()).category,2)
  assert.equal(s.seed,0)
  const published=practiceRelease(s,f,{query,bridge:{read:()=>example()}})
  assert.equal(published.previewRelease().currency,'Seed')
  assert.throws(()=>published.buyPreview(published.previewRelease()),/Insufficient/)
})
