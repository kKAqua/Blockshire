import {snapshotContracts} from '../game/snapshot-reads.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFarmRules as direct} from '../game/balance.mjs'
import {readFarmRules,disableRuleBatch} from '../game/rule-batch.mjs'

function fixture(){
  const f={block:101,limit:2,batches:[],singles:0}
  const provider={async send(){assert.fail('unexpected provider method')}}
  function reply({data}){
    const [name,id]=JSON.parse(data)
    return {
      balanceRevision:3n,
      cropRule:[{baseBlocks:100+id,seedCost:2,buyback:3,units:4,plains:8,coast:10,highlands:12},1],
      cropCare:[2500,5000,7500,id],regrowth:[id===6?f.limit:1,12500],
      breedRule:[{cost:2,blocks:500+id,food:3,amount:4,plains:8,coast:10,highlands:12},20,1],
      animalCare:[9000,18000,540000,1296000,48],disposalRule:[1500,1,300],
      troughRule:[1036800,8],actionWear:id===7006?4:1,feederPrice:120
    }[name]
  }
  const encodeFunctionData=(name,args)=>JSON.stringify([name,...args])
  function contract(target,names,runner=provider){
    const c={target,runner,interface:{encodeFunctionData},connect:r=>contract(target,names,r)}
    for(const name of names.split(' '))c[name]=async(...args)=>{
      const {blockTag}=args.pop()
      assert.equal(blockTag,f.block)
      const tx={to:target,data:encodeFunctionData(name,args),blockTag}
      if(runner!==provider)return runner.call(tx)
      f.singles++
      return reply(tx)
    }
    return c
  }
  f.c={FarmBalance:contract('balance','balanceRevision cropRule cropCare breedRule animalCare disposalRule troughRule actionWear feederPrice'),
    FarmRoster:contract('roster','regrowth')}
  f.aggregate=async(runner,calls,block)=>{
    assert.equal(runner,provider)
    assert.equal(block,f.block)
    f.batches.push(calls.length)
    if(f.error)throw f.error
    return calls.map(reply)
  }
  f.read=()=>readFarmRules(f.c,{blockTag:f.block},f.aggregate)
  return f
}

test('77 pinned rule getters match direct reads and pick up independent regrowth changes',async()=>{
  const f=fixture()
  const expected=await direct(f.c,{blockTag:f.block})
  const result=await f.read()
  assert.deepEqual(result,expected)
  assert.equal(f.singles,77)
  assert.deepEqual(f.batches,[36,36,5])
  f.limit=3
  f.block++
  assert.equal((await f.read()).crops[6].harvestLimit,3)
  assert.equal(result.crops[6].harvestLimit,2)
})
test('unsupported wallets stay on direct reads, isolated by provider',async()=>{
  const f=fixture()
  f.error=Object.assign(Error('missing revert data'),{info:{error:{message:'Batched reads unavailable.'}}})
  for(let i=0;i<2;i++)assert.equal((await f.read()).breeds[10].blocks,510)
  assert.equal(f.singles,154)
  assert.deepEqual(f.batches,[36])
  const g=fixture()
  disableRuleBatch(g.c.FarmBalance.runner)
  await g.read()
  assert.deepEqual(g.batches,[])
  assert.equal(g.singles,77)
})
test('no fallback storm on rejection, throttling, malformed data or an invalid rule',async()=>{
  const f=fixture()
  for(const code of [4001,429]){
    f.error=Object.assign(Error('missing revert data'),{info:{error:{code,message:'unsupported'}}})
    await assert.rejects(f.read)
  }
  f.error=Error('Invalid verification response.')
  await assert.rejects(f.read,/verification response/)
  f.error=null
  f.limit=9
  await assert.rejects(f.read,/regrowth/)
  assert.equal(f.singles,0)
})

test('entry reads the pinned world and rules without waiting for the inventory',async()=>{
  const {readFileSync}=await import('node:fs')
  const src=readFileSync(new URL('../game/session.mjs',import.meta.url),'utf8')
  const start=src.indexOf('export async function loadState(')
  assert.ok(start>=0)
  const body=src.slice(start+7,src.indexOf('\n}',start)+2)
  const f=fixture(),at={blockTag:f.block}
  const calendar={dayIndex:10n,dayBlock:131n},tick=9131n
  const journey={draws:[{},{equippedToken:2n},{equipped:1n}],garden:{}}
  const empty=async()=>null
  let resolveBoard,worldRead=false
  const board=new Promise(resolve=>{resolveBoard=resolve})
  const deps={
    readAssets:async()=>({journey}),farmView:c=>c,snapshotContracts,readFarmRules,aggregate:f.aggregate,
    readBoard:async(...args)=>{assert.equal(args.at(-1),at.blockTag);return board},
    readGearRules:empty,validSpeed:Number,check:assert.ok,readRanch:empty,
    hasMail:empty,readMealEffect:empty,readVitals:empty,readBeer:empty
  }
  const load=new Function(...Object.keys(deps),body+'\nreturn loadState')(...Object.values(deps))
  const c={...f.c,Genesis:{active:()=>true},Seed:{balanceOf:empty},RoundPolicy:{paused:()=>false,speed:()=>1n},
    Workshop:{wellPeriod:()=>900n},Items:{balanceOfBatch:empty},Farm:{balanceOfBatch:empty},
    Homestead:{canPlay:()=>true,gameTick:()=>tick,currentWorld:(farm,pinned)=>{
      assert.equal(farm,1n)
      assert.equal(pinned.blockTag,at.blockTag)
      worldRead=true
      return [calendar,1n]
    }}}
  const loading=load(c,{},'A',{},[],undefined,at)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(worldRead,true)
  assert.deepEqual(f.batches,[36,36,5])
  resolveBoard({journey,blockTag:at.blockTag,playing:true,tools:[]})
  const state=await loading
  assert.equal(state.calendar,calendar)
  assert.equal(state.tick,tick)
  assert.equal(state.weather,1)
  assert.equal(state.rules.crops[6].harvestLimit,2)
  assert.ok(Number.isFinite(state.clockReadAt))
})
