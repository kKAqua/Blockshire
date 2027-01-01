import test from 'node:test'
import assert from 'node:assert/strict'
import {validPlan} from '../game/actions.mjs'
import {pack,unpack,basics,bedroom,objects} from '../game/furniture.mjs'
import {arrangePlan} from '../game/interior.mjs'

const accepts=(props,house=0)=>validPlan({Furniture:'room'},
  arrangePlan({token:BigInt(house+15),version:1n},props).steps,undefined,{[house+15]:BigInt(house)})

test('wallet validation agrees with both placement encodings for every 10-bit column',()=>{
  for(let column=0;column<1024;column++){
    const word=(0x40000003|(column<<8)|(511<<18))>>>0
    const legal=column<768||column>=800&&column<=991
    assert.equal(accepts([word]),legal)
    assert.equal(accepts([BigInt(word)]),legal)
    assert.equal(objects([word],0).length,Number(legal))
    const anchor=unpack(word)
    if(column<768){
      assert.equal(anchor.x,column)
      assert.equal(anchor.y,511)
      assert.equal(anchor.turn,undefined)
      assert.equal(anchor.flip,true)
    }else if(legal){
      assert.equal(anchor.x,(column-800)*4)
      assert.equal(anchor.y,510)
      assert.equal(anchor.turn,3)
    }
  }
})

test('all four facings survive packing and wallet review beside legacy pieces',()=>{
  const legacy=pack({id:1,x:767,y:511,room:0,bound:true})
  const wardrobe=pack({id:2,x:764,y:510,room:0,bound:true,turn:3})
  const set=[legacy,wardrobe]
  for(let turn=0;turn<4;turn++){
    const anchor={id:3,x:turn*4,y:190,room:0,turn,bound:false}
    const word=pack(anchor)
    assert.deepEqual(unpack(word),{...anchor,bound:true,flip:!!(turn&1)})
    assert.equal(word>>>26&1,turn>>1)
    assert.equal(word>>>30&1,turn&1)
    set.push(word)
  }
  assert(accepts(set))
  assert(accepts([...set,pack({id:1,x:0,y:0,room:0,bound:true,turn:3})]))
  for(const house of [0,1,2]){
    assert(accepts(basics(house),house))
    for(const turn of [0,1,2,3]){
      const prop={id:2,x:764,y:510,bound:true,turn}
      assert(accepts([pack({...prop,room:bedroom(house)})],house))
      assert(!accepts([pack({...prop,room:[1,3,5][house]})],house))
    }
  }
})
