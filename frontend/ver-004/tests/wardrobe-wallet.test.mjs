import test from 'node:test'
import assert from 'node:assert/strict'
import {bindWardrobe,readWardrobe,clothing,wardrobePlan} from '../game/wardrobe-wallet.mjs'
import {validPlan,verifyTargets} from '../game/actions.mjs'
import {initialLook} from '../game/wardrobe-art.mjs'

const addresses={Genesis:'game',GenesisCharacters:'actors',Wardrobe:'room'}
const at={blockTag:25}
test('only published wardrobe code with matching character, pool and game can be used',async()=>{
  for(const bad of ['code','game','characters','pool',null]){
    const a={Genesis:'game',GenesisCharacters:'actors'}
    const c={GenesisCharacters:{wardrobe:()=>a.room??'room'},Genesis:{wishingPool:()=>'pool'}}
    const provider={getCode:(address,block)=>{assert.equal(block,25);return bad==='code'?'bad':'good'}}
    function Contract(address){
      return address==='pool'?{wardrobe:()=>bad==='pool'?'foreign':'room'}:
        {game:()=>bad==='game'?'foreign':'game',characters:()=>bad==='characters'?'foreign':'actors'}
    }
    const result=bindWardrobe({a,c,provider},{codeHash:'good'},Contract,v=>v,at)
    if(bad){
      await assert.rejects(result,/verified/)
      assert(!a.Wardrobe&&!c.Wardrobe)
    }else{
      assert.deepEqual(await result,{address:'room',codeHash:'good'})
      assert.equal(a.Wardrobe,'room')
    }
  }
})
test('later IDs use their permanent race and all balances and looks share a block',async()=>{
  const pinned=(result)=>(...args)=>{assert.deepEqual(args.at(-1),at);return result}
  const c={GenesisCharacters:{identity:pinned([2n,5n])},Wardrobe:{
    balanceOfBatch:(owners,ids,block)=>{
      assert.equal(owners.length,16)
      assert(owners.every(o=>o==='player'))
      assert.deepEqual(ids,clothing)
      assert.deepEqual(block,at)
      return ids.map(id=>BigInt(id===8))
    },
    look:pinned([8n,0n,3n,0x713c64n,6n,true,false]),issued:pinned(true),revision:pinned(17n)
  }}
  const journey={draws:[{held:[93n],equipped:93n}],characterNames:{93:'Anna'}}
  const gear=await readWardrobe(c,'player',journey,at)
  assert.equal(gear.selected,93n)
  assert.equal(gear.inventory[8],1n)
  assert.equal(gear.inventory[101],0n)
  assert.deepEqual(gear.characters,[{id:93n,name:'Anna',hero:5,revision:17n,issued:true,...initialLook(5)}])
})
test('saving is one typed request without approvals, race, bonuses or an arbitrary target',async()=>{
  const actor={id:7n,revision:3n}
  const {steps}=wardrobePlan(actor,{...initialLook(7),race:2,talents:99})
  const [save]=steps
  assert.deepEqual(save.args,[7n,[9,0,10,0xd96771,4,true,false],3n])
  assert(validPlan(addresses,steps))
  assert(validPlan(addresses,wardrobePlan(actor).steps))
  assert(!validPlan(addresses,[save,save]))
  assert(!validPlan({...addresses,Wardrobe:null},steps))
  for(const method of ['setApprovalForAll','mint','transition','transferFrom'])assert(!validPlan(addresses,[{...save,method}]))
  for(const [key,value] of [[0,12],[1,6],[2,0],[3,0x1000000],[4,9],[5,1],[6,true],[7,'race']]){
    const invalid=structuredClone(save)
    invalid.args[1][key]=value
    assert(!validPlan(addresses,[invalid]))
  }
  const m={addresses,codeHashes:addresses,wardrobe:{address:'room',codeHash:'room'}}
  for(const bad of Object.values(addresses)){
    const provider={getBlockNumber:()=>25,getCode:k=>k===bad?'changed':k}
    await assert.rejects(verifyTargets(addresses,m,steps,provider,x=>x),/changed/)
  }
})
