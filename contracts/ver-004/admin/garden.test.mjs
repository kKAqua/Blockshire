import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gardenView, prepareGarden, readGarden} from './garden.mjs'

const config = JSON.parse(readFileSync(new URL('../config/genesis.dashboard.json', import.meta.url)))
const addresses = {Homestead:'home'}
const account = 'player'
const at = {blockTag:123}
const draws = [{},{},{equipped:23n}]
const cost = BigInt(config.crops[0].seedCost) * 10n**18n
const rows = [{collection:'Farm',id:4000,name:'Wheat & grain',image:'wheat.png'}]
const growing = {clock:{duration:100n,progress:425000n},crop:0n,plantedAt:40n,
  watered:true,waterCost:1n,hydratedAt:45n,dead:false,weatherDead:false}
const empty = {...growing,clock:{duration:0n,progress:0n},plantedAt:0n,hydratedAt:0n,watered:false}

function fixture() {
  const data = {revision:1n,sickleCost:1n,uses:0n,sickles:1n,wear:0n,plots:9n,pens:0n,weather:0n,bed:empty,mature:false,climate:1n,approved:0n,stock:Array(32).fill(0n),
    level:100n,capacity:100n,price:BigInt(config.crops[0].seedCost)}
  const inspected = []
  const contracts = {
    Homestead:{
      currentWorld:farm=>{assert.equal(farm,23n);return [{},data.weather]},
      inspect:(who,i,block)=>{
        assert.equal(who,account)
        if (block) inspected.push([i,block])
        return i===8 ? [data.bed,data.mature] : [empty,false]
      },
      propertyInfo:(...args)=>{
        assert.deepEqual(args,[2,23n,at])
        return {climate:data.climate}
      },
    },
    FarmBalance:{
      balanceRevision:()=>data.revision,
      actionWear:(id,tag)=>{assert.equal(tag,at);return id===7006?data.sickleCost:2n},
      cropRule:(i,tag)=>{
        if (tag) assert.equal(tag,at)
        return [{...config.crops[i],seedCost:i===0?data.price:BigInt(config.crops[i].seedCost)},1n]
      },
    },
    Farm:{balanceOfBatch:(owners,ids,block)=>{
      assert.equal(block,at)
      assert.deepEqual(owners,Array(32).fill(account))
      assert.deepEqual(ids,Array.from({length:32},(_,i)=>(i<16?3000:4000)+i%16))
      return data.stock
    }},
    Items:{balanceOf:(who,id)=>{assert.deepEqual([who,id],[account,7006]);return data.sickles}},
    Seed:{allowance:(who,spender,block)=>{
      assert.deepEqual([who,spender],[account,addresses.Homestead])
      if (block) assert.equal(block,at)
      return data.approved
    }},
    Workshop:{
      usesLeft:()=>data.uses,
      wear:(who,id)=>{assert.deepEqual([who,id],[account,7006]);return data.wear},
      unlockedPlots:()=>data.plots,unlockedPens:()=>data.pens,
      wellLevel:(...args)=>{assert.deepEqual(args,[account,at]);return data.level},
      WELL_CAPACITY:block=>{assert.equal(block,at);return data.capacity},
    },
    TalentLogic:{itemRevision:()=>1n,fill:(...args)=>{assert.deepEqual(args,[7002,at]);return [2500n,3n]}},
  }
  const read = ()=>readGarden(contracts,addresses,account,at,draws)
  const prepare = entry=>prepareGarden(entry,contracts,addresses,account)
  async function render(overrides={},crop=0) {
    const state = {journey:{garden:await read()},balance:cost,trade:false,
      tools:[{id:7002,held:1n,uses:0n},{id:7006,held:data.sickles,wear:data.wear,max:100n}],...overrides}
    data.uses=state.tools[0].uses
    const ops = [], selection = {plot:8,crop}
    const html = gardenView(state,config,rows,ops,selection)
    return {html,selection,op:key=>ops.find(o=>o.action===key)}
  }
  return {data,inspected,read,prepare,render,contracts}
}

test('the standalone board offers direct planting without an allowance and rechecks the character before signing',async()=>{
  const {contracts}=fixture()
  const player='0x'+'11'.repeat(20)
  const who='0x'+'22'.repeat(20)
  const key=1n<<32n
  const worn={character:0n,hasCharacter:true,hasFarm:true,hasHouse:true}
  contracts.Homestead.equipped=()=>worn
  const inspect=contracts.Homestead.inspect
  contracts.Homestead.inspect=(_,i,block)=>inspect(account,i,block)
  contracts.Farm.balanceOfBatch=()=>Array(32).fill(0n)
  contracts.Seed.allowance=()=>0n
  contracts.Workshop.wellLevel=()=>100n
  contracts.FarmBalance.starterCounts=()=>[6n,4n,3n]
  contracts.PaidDraw={starterPlanting:()=>[player,0n,0n,0n,false],starterRecovery:()=>[0n,0n,false,false]}
  const get=owner=>readGarden(contracts,addresses,owner,at,[{equipped:0n},{},{equipped:23n,equippedToken:key}])
  const garden=await get(player),ops=[]
  assert.equal(garden.free[0],6)
  assert.equal((await get(who)).free[0],0)
  const state={journey:{garden},balance:0n,tools:[{id:7002,uses:0n}]}
  assert.match(gardenView(state,config,rows,ops,{plot:0,crop:0}),/Plant for free/)
  assert.equal(ops.some(op=>op.action==='seedApproval'),false)
  const entry=ops.find(op=>op.action==='plantSeed')
  const prepare=()=>prepareGarden(entry,contracts,addresses,player)
  assert.deepEqual(await prepare(),{target:'Homestead',method:'plant',args:[0,0]})
  contracts.PaidDraw.starterPlanting=()=>[player,key,0n,5n,true]
  await assert.rejects(prepare,/Starter planting changed/)
  worn.character=1n
  await assert.rejects(prepare,/equipped character/)
})

test('garden pins all nine plots and both inventory ranges, mapping progress, climate and water cost', async()=>{
  const {data,read,inspected,render} = fixture()
  data.bed = growing
  const g = await read()
  assert.deepEqual(inspected,Array.from({length:9},(_,i)=>[i,at]))
  assert.equal(g.plots[0].used,false)
  assert.equal(g.plots[8].percent,42)
  assert.equal(g.climate,'plains')
  assert.equal(g.fillCost,25n)
  data.climate = 2n
  assert.equal((await read()).climate,'coast')
  data.climate = 3n
  data.bed = empty
  const {html,selection} = await render({},7)
  assert.match(html,/highlands/)
  assert.equal(html.match(/data-plot=/g).length,9)
  assert.doesNotMatch(html,/<option value="7"/)
  assert.equal(selection.crop,0)
  assert.match(html,/Wheat &amp; grain/)
})

test('approve the exact seed price, buy one seed and plant it on the selected plot', async()=>{
  const {data,render,prepare} = fixture()
  const initial = await render()
  assert.equal(initial.op('plantSeed'),undefined)
  const approval = initial.op('seedApproval')
  assert.deepEqual(await prepare(approval),{target:'Seed',method:'approve',args:['home',cost]})
  data.approved = cost
  await assert.rejects(prepare(approval),/already approved/)
  const buy = (await render()).op('buySeed')
  assert.deepEqual(await prepare(buy),{target:'Homestead',method:'buyAtPrice',args:[3000,1,cost]})
  data.approved = 0n
  await assert.rejects(prepare(buy),/Approve the exact cost/)
  data.price++
  await assert.rejects(prepare(approval),/price changed/)
  data.stock[0] = 1n
  const plant = (await render()).op('plantSeed')
  assert.deepEqual(await prepare(plant),{target:'Homestead',method:'plant',args:[8,0]})
  data.bed = growing
  await assert.rejects(prepare(plant),/plot changed/)
})

test('water requires a filled can and the same live crop and hydration snapshot', async()=>{
  const {data,render,prepare} = fixture()
  data.bed = growing
  const dry = await render()
  assert.equal(dry.op('waterCrop'),undefined)
  assert.deepEqual(await prepare(dry.op('refill')),{target:'Workshop',method:'drawWater',args:[7002]})
  const filled = await render({tools:[{id:7002,held:1n,uses:3n}]})
  assert.equal(filled.op('refill'),undefined)
  const water = filled.op('waterCrop')
  assert.deepEqual(await prepare(water),{target:'Homestead',method:'water',args:[8]})
  for (const patch of [{hydratedAt:46n},{plantedAt:41n},{crop:1n},{dead:true}]) {
    data.bed = {...growing,...patch}
    await assert.rejects(prepare(water),/plot changed/)
  }
  data.bed = growing
  data.mature = true
  await assert.rejects(prepare(water),/plot changed/)
})

test('live price changes and high-water beds use separate rule snapshots and proportional top-ups', async()=>{
  const {data,render,prepare}=fixture()
  const old=(await render()).op('seedApproval')
  data.price+=2n
  data.revision++
  await assert.rejects(prepare(old),/rules/)
  assert.match((await render()).html,/1 seed costs 7 SEED/)
  data.bed={...growing,waterCost:3n}
  data.level=9n
  const two={tools:[{id:7002,held:1n,uses:2n}]}
  const partial=await render(two)
  assert.equal(partial.op('waterCrop'),undefined)
  const refill=partial.op('refill')
  assert.match(refill.summary,/Use 9 well units/)
  assert.equal((await prepare(refill)).method,'drawWater')
  data.uses=1n
  await assert.rejects(prepare(refill),/can level changed/)
  data.level=8n
  assert.equal((await render(two)).op('refill'),undefined)
  const full=await render({tools:[{id:7002,held:1n,uses:3n}]})
  const water=full.op('waterCrop')
  assert.match(water.summary,/Uses 3/)
  assert.equal((await prepare(water)).method,'water')
  data.uses=2n
  await assert.rejects(prepare(water),/Top up/)
})

test('harvest checks maturity, weather loss and the 4000-series inventory before settlement', async()=>{
  const {data,render,prepare} = fixture()
  data.bed = growing
  data.stock[16] = 5n
  data.mature = true
  const {html,op} = await render()
  assert.match(html,/5 harvested/)
  const harvest = op('harvestCrop')
  const call = {target:'Homestead',method:'harvest',args:[8]}
  assert.deepEqual(await prepare(harvest),call)
  data.bed = {...growing,weatherDead:true}
  await assert.rejects(prepare(harvest),/plot changed/)
  const lost = (await render()).op('harvestCrop')
  assert.equal(lost.heading,'Clear plot')
  assert.deepEqual(await prepare(lost),call)
  data.mature = false
  data.bed = growing
  await assert.rejects(prepare(harvest),/plot changed/)
  data.bed = {...growing,dead:true}
  assert.deepEqual(await prepare((await render()).op('harvestCrop')),call)
})

test('paused shop, insufficient SEED, absent can and depleted well disable the relevant actions', async()=>{
  const {data,render} = fixture()
  assert.equal((await render({trade:true})).op('seedApproval'),undefined)
  assert.equal((await render({balance:cost-1n})).op('seedApproval'),undefined)
  assert.equal((await render({tools:[{id:7002,held:0n,uses:0n}]})).op('refill'),undefined)
  data.level = 24n
  assert.equal((await render()).op('refill'),undefined)
  data.level = 25n
  assert.ok((await render()).op('refill'))
})

test('invalid plot, crop, missing farm or impossible well state fails closed', async()=>{
  const {data,read,prepare} = fixture()
  for (const [plot,crop] of [[-1,0],[9,0],[0,-1],[0,16],[0,1.5]]) {
    await assert.rejects(prepare({action:'plantSeed',plot,crop}),/Invalid field selection/)
  }
  data.climate = 0n
  await assert.rejects(read(),/Unknown field conditions/)
  data.climate = 1n
  data.capacity = 0n
  await assert.rejects(read(),/Unknown field conditions/)
  assert.equal(gardenView({}), '')
})

test('only unlocked beds are read and locked beds cannot request planting',async()=>{
  const {data,inspected,read,render,prepare}=fixture()
  data.plots=1n
  const garden=await read()
  assert.deepEqual(inspected,[[0,at]])
  assert.equal(garden.unlockedPlots,1)
  assert.equal(garden.unlockedPens,0)
  assert.equal(garden.plots.filter(b=>b.locked).length,8)
  const {html,op}=await render()
  assert.match(html,/unlock plot 2/)
  assert.equal(op('plantSeed'),undefined)
  await assert.rejects(prepare({action:'plantSeed',plot:8,crop:0}),/locked/)
  data.pens=4n
  await assert.rejects(read(),/expansion/)
})

test('automatic watering suppresses manual care, including a storm starting after review',async()=>{
  const {data,render,prepare}=fixture()
  data.bed=growing
  const tools=[{id:7002,held:1n,uses:3n}]
  const op=(await render({tools})).op('waterCrop')
  for(const weather of [1n,2n]){
    data.weather=weather
    assert.equal((await render({tools,weather})).op('waterCrop'),undefined)
    await assert.rejects(prepare(op),/Rain/)
  }
})

test('sickle is required for both harvests and lost crops, including the final point',async()=>{
  const {data,render,prepare}=fixture()
  data.bed=growing
  data.mature=true
  data.wear=99n
  const last=(await render()).op('harvestCrop')
  assert.match(last.summary,/breaks one sickle/)
  assert.equal((await prepare(last)).method,'harvest')
  data.wear=0n
  await assert.rejects(prepare(last),/sickle changed/)
  data.sickles=0n
  await assert.rejects(prepare(last),/Workshop/)
  const blocked=await render()
  assert.match(blocked.html,/buy a replacement/)
  assert.equal(blocked.op('harvestCrop'),undefined)
  data.bed={...growing,weatherDead:true}
  assert.equal((await render()).op('harvestCrop'),undefined)
  data.sickles=1n
  const cleanup=(await render()).op('harvestCrop')
  assert.match(cleanup.summary,/No produce.*Uses 1 sickle/)
  assert.equal((await prepare(cleanup)).method,'harvest')
  data.sickles=0n
  await assert.rejects(prepare(cleanup),/Workshop/)
})

test('sickle charge and wear preview change without substituting a stale tool quote',async()=>{
  const {data,render,prepare}=fixture()
  data.bed=growing
  data.mature=true
  data.wear=99n
  const first=(await render()).op('harvestCrop')
  data.sickleCost=5n
  data.revision++
  await assert.rejects(prepare(first),/farm rules/)
  assert.equal((await render()).op('harvestCrop'),undefined)
  data.sickles=2n
  assert.match((await render()).op('harvestCrop').summary,/Uses 5 sickle durability/)
})
