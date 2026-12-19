import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clockFrame,clockLabels,readClock} from '../game/clock.mjs'
import {planField} from '../game/field.mjs'
import {readInteraction} from '../game/world/index.mjs'

function context(){
  const account='player'
  const bed={crop:0n,plantedAt:55n,hydratedAt:55n,clock:{duration:79200n},
    watered:false,dead:false,weatherDead:false,fertilized:false}
  const view={...bed,crop:0,used:true,mature:false}
  const garden={plots:[view],capacity:43200n}
  const inventory={can:1n,water:3n,well:43200n,fertilizer:1n}
  const c={
    Homestead:{inspect:async()=>[bed,false]},
    Items:{balanceOf:async(_,id)=>id===7002?inventory.can:inventory.fertilizer},
    Workshop:{usesLeft:async()=>inventory.water,wellLevel:async()=>inventory.well},
  }
  const state={playing:true,account,journey:{garden},items:[1n]}
  const genesis={can:{costBps:1000,uses:3}}
  const ctx={account,state,c,genesis,rows:[],section:'plot',detail:{site:'farm',plot:0}}
  return {ctx,bed,inventory}
}
const water=ctx=>planField(ctx,'water',{plot:0})
const fill=ctx=>planField(ctx,'fill',{id:7002})

test('watering requires ownership and a charge, regardless of cached or leftover water',async()=>{
  const {ctx,inventory}=context()
  inventory.can=0n
  await assert.rejects(water(ctx),/Workshop/)
  inventory.can=1n
  inventory.water=0n
  await assert.rejects(water(ctx),/empty.*well/)
  inventory.water=1n
  inventory.well=0n
  const plan=await water(ctx)
  assert.deepEqual(plan.steps,[{target:'Homestead',method:'water',args:[0]}])
  await plan.validate()
  inventory.can=0n
  await assert.rejects(plan.validate(),/Workshop/)
})
test('a different plot, location or plant invalidates watering',async()=>{
  const {ctx,bed}=context()
  const plan=await water(ctx)
  ctx.detail.site='market'
  await assert.rejects(water(ctx),/Visit the plot/)
  ctx.detail={site:'farm',plot:1}
  await assert.rejects(water(ctx),/Visit the plot/)
  ctx.detail.plot=0
  bed.plantedAt++
  await assert.rejects(plan.validate(),/field changed/)
})
test('only the farm well can fill an empty can, with enough water',async()=>{
  const {ctx,inventory}=context()
  await assert.rejects(fill(ctx),/farm well/)
  ctx.section='well'
  await assert.rejects(water(ctx),/Visit the plot/)
  await assert.rejects(fill(ctx),/already has water/)
  inventory.water=0n
  inventory.well=4319n
  await assert.rejects(fill(ctx),/refill/)
  inventory.well=4320n
  assert.deepEqual((await fill(ctx)).steps,[{target:'Workshop',method:'drawWater',args:[7002]}])
  inventory.can=0n
  await assert.rejects(fill(ctx),/workshop/)
  ctx.detail.site='market'
  await assert.rejects(fill(ctx),/farm well/)
})
test('fertilizer is selected from inventory and can only be applied once per crop',async()=>{
  const {ctx,bed}=context()
  const use=()=>planField(ctx,'fertilize',{plot:0})
  await assert.rejects(use(),/bag/)
  ctx.section='fertilizer'
  assert.deepEqual((await use()).steps,[{target:'Homestead',method:'fertilize',args:[0]}])
  bed.fertilized=true
  await assert.rejects(use(),/fertilizer supply/)
})
test('no well or tool-claim shortcuts in the plot, journal, bag or map',()=>{
  for(const name of ['field','errands','panels']){
    const source=readFileSync(new URL('../game/'+name+'.mjs',import.meta.url),'utf8')
    assert.doesNotMatch(source,/open\(['"](?:well|workshop)['"]|Fill can & water/)
  }
  assert.equal(readInteraction({action:'workshop'}),undefined)
  assert.deepEqual(readInteraction({action:'npc',detail:{npcId:2,site:'market'}}),['npc',{npcId:2}])
})
test('day progress wraps at dawn independently of Base height and preserves the epoch',()=>{
  const s={tick:50000n,calendar:{dayIndex:3n,dayBlock:899n}}
  const frame=clockFrame(s,1234567,{dayIndex:4n,dayBlock:0n},1n)
  assert.equal(frame.tick,50001n)
  assert.deepEqual(clockLabels(frame),{day:'Day ticks 0 / 900',chain:'Base #1,234,567'})
  assert.equal(clockFrame(s,1234568,{dayIndex:5n,dayBlock:450n},0n).tick,51351n)
})
test('clock reads pin the equipped farm to each new block, ignoring duplicate or older heads',async()=>{
  let height=24
  const state={blockTag:24,tick:6000n,calendar:{dayIndex:0n,dayBlock:30n},journey:{draws:[{},{},{equipped:8n}]}}
  const session={provider:{send:async()=> '0x'+height.toString(16)},c:{Homestead:{
    currentWorld:async(farm,at)=>{
      assert.equal(farm,8n)
      assert.deepEqual(at,{blockTag:25})
      return [{dayIndex:0n,dayBlock:33n},1n]
    }
  }}}
  assert.equal(await readClock(session,state),null)
  height++
  state.live=await readClock(session,state)
  assert.equal(state.live.tick,6003n)
  assert.equal(state.live.weather,1)
  height--
  assert.equal(await readClock(session,state),null)
})
