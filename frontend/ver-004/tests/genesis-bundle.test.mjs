import test from 'node:test'
import assert from 'node:assert/strict'
import {playerAction} from '../game/actions.mjs'
import {view,starterFor,revealKey} from '../game/draw/pools.mjs'
import {unopenedBundle} from '../game/draw/index.mjs'

const entries=()=>[0,1,2].map(pool=>({pool,state:1,held:[],request:0n}))
const select=draws=>starterFor(draws.map(e=>({e,v:view(e,false)})))
test('only available, unowned collections enter the wallet review',()=>{
  const list=entries()
  assert.equal(select(list).mask,7)
  list[1].state=0
  assert.equal(select(list).mask,5)
  list[0].held.push(0n)
  assert.equal(select(list).mask,4)
  list[2].state=0
  assert.equal(select(list),null)
  const permits=(...args)=>playerAction({},{target:'Genesis',method:'drawGenesisBundle',args})
  for(let i=1;i<=7;i++)assert.ok(permits(i))
  for(const invalid of [-1,0,8,255,1.5,'7',null])assert.ok(!permits(invalid))
  assert.ok(!permits(7,0))
})
test('auto-equipment hides minted IDs until the matching wallet, deployment and request reveal them',()=>{
  const e={...entries()[1],state:4,held:[0n],tokenId:0n,equipped:0n,request:2n,bundled:true,genesis:'0xab'}
  assert.equal(view(e,false).canOpen,true)
  assert.equal(view(e,true).featured,0n)
  assert.equal(view({...e,bundled:false},false).featured,0n)
  assert.equal(unopenedBundle('Alice',[e]),true)
  assert.equal(unopenedBundle('Alice',[{...e,held:[]}]),false)
  assert.notEqual(revealKey('Alice',e),revealKey('Alice',{...e,genesis:'0xcd'}))
})
