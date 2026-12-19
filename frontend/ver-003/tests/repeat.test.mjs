import test from 'node:test'
import assert from 'node:assert/strict'
import {repeatOperation} from '../game/repeat.mjs'
import {playerAction} from '../game/actions.mjs'
import {view,revealKey} from '../game/draw/pools.mjs'

const wallet=()=>({active:true,mint:false,journey:{adminSupply:[11n,8n,5n],
  draws:[0,1,2].map(pool=>({pool,state:4,request:BigInt(pool+1),tokenId:0n,held:[0n],equipped:0n}))}})
test('only a confirmed owner snapshot can offer another draw from remaining supply',()=>{
  for(const pool of [0,1,2]){
    const s=wallet(),op=repeatOperation(s,pool)
    assert.equal(op.action,'repeat')
    assert.equal(op.remaining,s.journey.adminSupply[pool])
    assert.equal(op.request,s.journey.draws[pool].request)
    assert.match(op.summary,/shared supply/)
    assert.equal(repeatOperation({...s,mint:true},pool),undefined)
    assert.equal(repeatOperation({...s,active:false},pool),undefined)
    for(const state of [0,1,2,3]){
      s.journey.draws[pool].state=state
      assert.equal(repeatOperation(s,pool),undefined)
    }
    s.journey.draws[pool].state=4
    s.journey.adminSupply[pool]=0n
    assert.equal(repeatOperation(s,pool),undefined)
    delete s.journey.adminSupply
    assert.equal(repeatOperation(s,pool),undefined)
  }
})
test('only the three explicit Genesis pools are valid for a repeat action',()=>{
  const allowed=(...args)=>playerAction({},{target:'Genesis',method:'requestAdminDraw',args})
  for(const id of [0,1,2])assert.ok(allowed(id))
  for(const args of [[],[3],[1,2],['2'],[-1]])assert.equal(allowed(...args),false)
  assert.equal(playerAction({},{target:'Homestead',method:'requestAdminDraw',args:[0]}),false)
})
test('another copy of the equipped design still has its own reveal',()=>{
  const e=wallet().journey.draws[1], next={...e,request:41n}
  assert.notEqual(revealKey('player',e),revealKey('player',next))
  assert.ok(view(next,false,false,true).canOpen)
  assert.equal(view(next,true,false,true).status,'Equipped')
})
