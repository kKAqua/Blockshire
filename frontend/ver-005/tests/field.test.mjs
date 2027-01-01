import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clockFrame,clockLabels,readClock} from '../game/clock.mjs'
import {planField,fillQuote,cropCare,cycleCareEnabled,renderField} from '../game/field.mjs'
import {readInteraction} from '../game/world/index.mjs'

const defaults={intervalBps:2500,damageBps:5000,deathBps:7500,tags:1}
function context(){
  const account='player'
  const bed={...defaults,crop:0n,plantedAt:55n,hydratedAt:55n,clock:{duration:79200n},
    waterCost:1n,watered:false,dead:false,weatherDead:false,fertilized:false}
  const view={...bed,crop:0,used:true,mature:false}
  const garden={wellPeriod:10800n,unlockedPlots:1,plots:[view],capacity:43200n}
  const inventory={can:1n,water:3n,well:43200n,fertilizer:1n}
  const c={
    FarmBalance:{actionWear:()=>1n},
    Homestead:{inspect:async()=>[bed,false],currentWorld:async()=>[{},inventory.weather??0n]},
    Items:{balanceOf:async(_,id)=>id===7002?inventory.can:inventory.fertilizer},
    Workshop:{usesLeft:async()=>inventory.water,wellLevel:async()=>inventory.well},
  }
  const state={speed:10,playing:true,account,journey:{garden,draws:[{},{},{equipped:0n}]},weather:0,items:[1n]}
  const genesis={can:{costBps:1000,uses:3}}
  state.rules={wear:{7002:1n,7006:1n}}
  state.gearRules={can:genesis.can,limits:{7006:100n},wateringBps:1000,fertilizerBps:1500}
  c.TalentLogic={fill:()=>[BigInt(genesis.can.costBps),3n],effectBps:id=>id===7002?1000n:1500n,durability:()=>100n}
  const ctx={account,state,c,genesis,rows:[],heldItem:()=>7002,section:'plot',detail:{site:'farm',plot:0}}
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
  await assert.rejects(use(),/hotbar/)
  ctx.section='fertilizer'
  ctx.heldItem=()=>7000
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
  const state={speed:10,rules:{revision:1n},gearRules:{revision:1n},blockTag:24,tick:6000n,calendar:{dayIndex:0n,dayBlock:30n},journey:{draws:[{},{},{equipped:8n}]}}
  const session={provider:{send:async()=> '0x'+height.toString(16)},c:{RoundPolicy:{speed:()=>10n},FarmBalance:{balanceRevision:()=>1n},TalentLogic:{itemRevision:()=>1n},Homestead:{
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

test('cycle watering uses the planted duration and rounds the three deadlines separately',()=>{
  assert.deepEqual(cropCare(79200n,defaults),{reminder:19800n,damage:39600n,death:59400n})
  assert.deepEqual(cropCare(79201n,defaults),{reminder:19801n,damage:39601n,death:59401n})
  assert.deepEqual(cropCare(79202n,defaults),{reminder:19801n,damage:39601n,death:59402n})
  assert.deepEqual(cropCare(79203n,defaults),{reminder:19801n,damage:39602n,death:59403n})
  assert.throws(()=>cropCare(0n))
})

function plotUI(t,cycle=true){
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const make=tag=>({tag,children:[],setAttribute(){},append(el){this.children.push(el)},
    contains(el){return this===el||this.children.some(x=>x.contains(el))},replaceChildren(){this.children=[]},
    all(){return [this,...this.children.flatMap(x=>x.all())]}})
  globalThis.document={createElement:make}
  const host=make('main'),{ctx,bed}=context()
  const garden=ctx.state.journey.garden
  garden.climate='plains'
  garden.stock=[1n]
  ctx.state.rules={...ctx.state.rules,crops:[{...defaults,baseBlocks:99000,seedCost:5,units:3,plains:8,highlands:15,water:2}]}
  const calls=[],reads=[]
  let onClock,refreshed=false
  ctx.onClock=fn=>{onClock=fn}
  ctx.refresh=async()=>{refreshed=true}
  ctx.c.TalentLogic={...ctx.c.TalentLogic,ratesForTags:async()=>[10000n,10000n]}
  ctx.c.Homestead={
    interface:{hasFunction:s=>s===(cycle?'waterInterval(uint8,uint8)':'waterInterval(uint8)')},
    currentWorld:async()=>[{},0n],epochBlock:async()=>0n,
    waterInterval:async(...args)=>{calls.push(args);return cycle?19800n:129600n},
    inspect:async(_,plot,at={blockTag:0})=>{
      reads.push(at.blockTag)
      const elapsed=BigInt(at.blockTag)
      const clock={...bed.clock,progress:elapsed*10000n,lastBlock:bed.plantedAt+elapsed}
      const gap=clock.lastBlock-bed.hydratedAt
      return [{...bed,clock,droughtDamaged:bed.droughtDamaged||cycle&&gap>=39600n,dead:cycle&&gap>=59400n},false]
    },
  }
  const show=async(elapsed=0)=>{
    const frame={weather:ctx.state.weather,blockTag:elapsed,tick:bed.plantedAt+BigInt(elapsed)}
    ctx.state.live=frame
    if(onClock)onClock(frame)
    else renderField(host,ctx)
    await new Promise(resolve=>setImmediate(resolve))
    return host.all().map(x=>x.textContent).join(' ')
  }
  return {host,ctx,bed,garden,show,calls,reads,updated:()=>refreshed,
    water:()=>host.all().find(x=>x.tag==='button'&&/^(Water|Rain|Fully watered|Checking moisture)/.test(x.textContent))}
}

test('old ABI keeps existing water timers, disconnected guide never advertises new rules',async t=>{
  const {show,calls,ctx,garden}=plotUI(t,false)
  assert.equal(cycleCareEnabled(),false)
  assert.equal(cycleCareEnabled(ctx.c),false)
  garden.plots[0].used=false
  ctx.heldItem=()=>3000
  assert.doesNotMatch(await show(),/Water every/)
  ctx.heldItem=()=>7002
  garden.plots[0].used=true
  assert.match(await show(),/Enough moisture until estimated maturity/)
  assert.deepEqual(calls,[[0,{blockTag:0}]])
})

test('sowing shows the local climate schedule, not the raw seed duration',async t=>{
  const {garden,show,ctx}=plotUI(t)
  ctx.heldItem=()=>3000
  garden.plots[0].used=false
  assert.match(await show(),/Medium demand .*2 water units per plot.*Water every 1h 6m.*2h 12m.*3h 18m/)
  garden.climate='highlands'
  assert.match(await show(),/Water every 2h 3m 45s.*4h 7m 30s.*6h 11m 15s/)
})

test('a skipped tick across a threshold still inspects the plot and confirms crop loss',async t=>{
  const {show,calls,reads,updated,water,bed,garden}=plotUI(t)
  bed.watered=garden.plots[0].watered=true
  assert.match(await show(),/Water in 1h 6m.*Yield loss in 2h 12m/)
  assert.deepEqual(calls,[],'Do not read the current catalog for a planted crop')
  assert.match(await show(19799),/Water in 1s/)
  assert.match(await show(19801),/Water now/)
  assert.match(await show(39599),/Yield loss in 1s/)
  assert.match(await show(39600),/Drought damage recorded.*Crop loss in 1h 6m/)
  assert.equal(water().disabled,false)
  assert.match(await show(59399),/Crop loss in 1s/)
  await show(59401)
  assert.equal(water().disabled,true)
  assert.equal(updated(),true)
  assert.deepEqual(reads,[0,19799,19801,39599,39600,59399,59401])
})

test('irrigation resets the effective gap without removing the permanent penalty',async t=>{
  const {show,bed,garden}=plotUI(t)
  bed.watered=garden.plots[0].watered=true
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+40000n
  bed.droughtDamaged=true
  assert.match(await show(40000),/Drought damage recorded.*Enough moisture until estimated maturity/)
})

test('rain and thunder water for free and prevent hand watering during wallet review',async()=>{
  const {ctx,inventory}=context()
  const dry=await water(ctx)
  for(const weather of [1n,2n]){
    inventory.weather=weather
    await assert.rejects(dry.validate(),/Rain/)
  }
  inventory.weather=3n
  await dry.validate()
  ctx.state.journey.garden.plots[0].locked=true
  await assert.rejects(water(ctx),/Unlock/)
  await assert.rejects(planField(ctx,'plant',{plot:0,crop:0}),/Unlock/)
})
test('during a storm field controls show automatic moisture and preserve the first manual boost',async t=>{
  const {ctx,show}=plotUI(t)
  ctx.state.weather=2
  const text=await show()
  assert.match(text,/Rain keeps the soil moist/)
  assert.match(text,/first manual \+10% base boost/)
  assert.doesNotMatch(text,/Water plot|Get a watering can/)
})

function readyCrop(ui,{wear=2n,held=1n,claimed=true,weatherDead=false,dead=false,units=4n}={}){
  const {ctx,bed}=ui,plot=ctx.state.journey.garden.plots[0]
  const tool={id:7006,held,wear,claimed,price:20n*10n**18n}
  const inventory={held,wear,units,reads:[]}
  ctx.heldItem=()=>7006
  ctx.state.tools=[tool]
  ctx.rows=[{id:7006,collection:'Items',name:'Sickle',image:'/icons/7006.svg'}]
  Object.assign(bed,{dead,weatherDead})
  bed.clock.progress=bed.clock.duration*10000n
  Object.assign(plot,{mature:!dead,dead:dead||weatherDead})
  ctx.c.Homestead.inspect=async()=>[bed,!dead]
  ctx.c.Homestead.cropOutcome=async()=>({resolved:true,dead:dead||weatherDead,units:inventory.units})
  ctx.c.Items.balanceOf=async(who,id,at)=>{
    assert.equal(who,ctx.account)
    assert.equal(id,7006)
    inventory.reads.push(['balance',at])
    return inventory.held
  }
  ctx.c.Workshop.wear=async(who,id,at)=>{
    assert.equal(who,ctx.account)
    assert.equal(id,7006)
    inventory.reads.push(['wear',at])
    return inventory.wear
  }
  return inventory
}
const harvest=ctx=>planField(ctx,'harvest',{plot:0})

test('a ripe crop still expires at its planted deadline even after the catalog changes',async t=>{
  const ui=plotUI(t)
  readyCrop(ui)
  ui.ctx.c.RoundPolicy={maxLifespan:()=>assert.fail('Use the planted deadline')}
  ui.ctx.c.Homestead.cropExpiresAt=(who,plot,at)=>{
    assert.equal(who,ui.ctx.account)
    assert.equal(plot,0)
    assert.equal(at.blockTag,80000)
    return ui.bed.plantedAt+81000n
  }
  assert.match(await ui.show(80000),/Max lifespan · 4h 30m · 3m 20s left, even after maturity/)
  assert.ok(ui.host.all().some(b=>b.textContent==='Harvest'))
  assert.match(await ui.show(81001),/Expired/)
  assert.ok(!ui.host.all().some(b=>b.textContent==='Harvest'))
  assert.equal(ui.updated(),true)
})

test('a living crop requires one sickle point per plot, regardless of yield, and never auto-buys',async()=>{
  for(const units of [0n,1n,8n]){
    const ui=context(),inventory=readyCrop(ui,{units,wear:25n})
    const plan=await harvest(ui.ctx)
    assert.deepEqual(plan.steps,[{target:'Homestead',method:'harvest',args:[0]}])
    assert.match(plan.summary,/Uses 1 sickle durability · 75 \/ 100 → 74 \/ 100/)
    await plan.validate()
    inventory.wear=26n
    await assert.rejects(plan.validate(),/changed/)
    inventory.held=0n
    await assert.rejects(plan.validate(),/Workshop.*20 SEED/)
    await assert.rejects(harvest(ui.ctx),/Workshop.*20 SEED/)
  }
})

test('a free sickle is offered at the Workshop, never from the field',async t=>{
  const ui=plotUI(t)
  readyCrop(ui,{held:0n,claimed:false})
  const text=await ui.show(100)
  assert.match(text,/Sickle needed.*Workshop.*claim your free sickle/)
  assert.equal(ui.host.all().find(b=>b.textContent==='Harvest').disabled,true)
  assert.ok(!ui.host.all().some(b=>b.tag==='button'&&/Claim|Buy/.test(b.textContent)))
  await assert.rejects(harvest(ui.ctx),/free sickle/)
})

test('the harvest panel and wallet review both warn about a sickle breaking',async t=>{
  const ui=plotUI(t)
  const inventory=readyCrop(ui,{wear:99n})
  const text=await ui.show(115)
  assert.match(text,/Sickle · 1 \/ 100 durability.*breaks one sickle/)
  assert.ok(ui.host.all().some(b=>b.src==='/icons/7006.svg'))
  assert.deepEqual(inventory.reads,[['balance',{blockTag:115}],['wear',{blockTag:115}]])
  const plan=await harvest(ui.ctx)
  assert.match(plan.summary,/breaks one sickle/)
  const harvestButton=ui.host.all().find(b=>b.textContent==='Harvest')
  assert.equal(harvestButton.disabled,false)
  inventory.held=0n
  let opened=false
  ui.ctx.send=()=>{opened=true}
  await harvestButton.onclick({currentTarget:harvestButton})
  assert.equal(opened,false)
  assert.equal(harvestButton.disabled,true)
  assert.match(ui.host.all().map(b=>b.textContent).join(' '),/Workshop.*20 SEED/)
})

for(const loss of ['dead','weatherDead']){
  test(loss+' cleanup consumes the last sickle point and never returns produce',async t=>{
    const ui=plotUI(t)
    const inventory=readyCrop(ui,{[loss]:true,wear:99n,units:0n})
    const text=await ui.show(120)
    assert.match(text,/No produce.*1 \/ 100 durability.*breaks one sickle/)
    assert.equal(ui.host.all().find(b=>b.textContent==='Clear plot').disabled,false)
    const plan=await harvest(ui.ctx)
    assert.match(plan.summary,/No produce.*breaks one sickle/)
    assert.deepEqual(plan.steps,[{target:'Homestead',method:'harvest',args:[0]}])
    await plan.validate()
    inventory.held=0n
    await assert.rejects(plan.validate(),/Workshop/)
  })
  test(loss+' cleanup is blocked without a sickle',async t=>{
    const ui=plotUI(t)
    readyCrop(ui,{[loss]:true,held:0n,units:0n})
    assert.match(await ui.show(121),/Sickle needed.*Workshop.*20 SEED/)
    assert.equal(ui.host.all().find(b=>b.textContent==='Clear plot').disabled,true)
    await assert.rejects(harvest(ui.ctx),/Workshop/)
  })
}

test('partially full cans only pay for missing water, rounded up, with the same rule for buckets',async()=>{
  const {ctx,inventory}=context()
  ctx.section='well'
  ctx.state.journey.garden.capacity=10800n
  ctx.genesis.can.costBps=100
  for(const [left,cost] of [[0n,108n],[1n,72n],[2n,36n]]) {
    inventory.water=left
    inventory.well=cost-1n
    await assert.rejects(fill(ctx),/refill/)
    inventory.well=cost
    const tx=await fill(ctx)
    assert.ok(tx.summary.includes('Draw '+cost+' from the well'))
    await tx.validate()
    inventory.water=0n
    inventory.well=108n
    if(left)await assert.rejects(tx.validate(),/changed/)
  }
  inventory.water=3n
  await assert.rejects(fill(ctx),/already/)
  assert.equal(fillQuote(10000n,{uses:3,costBps:100},7002,1n).cost,67n)
  assert.equal(fillQuote(10800n,{uses:2,costBps:150},7003,1n).cost,81n)
  assert.equal(fillQuote(10800n,{uses:2,costBps:150},7003,3n).blocked,true)
})

test('a high demand plot retains its water cost when the seed catalog changes',async t=>{
  const {ctx,bed,show,water:button}=plotUI(t)
  bed.waterCost=3n
  ctx.state.rules.crops[0].water=1
  const plan=await water(ctx)
  assert.match(plan.summary,/Use 3 water units/)
  ctx.c.Workshop.usesLeft=async()=>2n
  await assert.rejects(plan.validate(),/Top up/)
  assert.match(await show(),/High demand .*3 water units per plot.*Only 2 water units left.*Top up/)
  assert.equal(button(),undefined)
  ctx.c.Workshop.usesLeft=async()=>3n
  assert.match(await show(200),/Can 3 \/ 3/)
  assert.equal(button().disabled,false)
})

test('a plot cannot buy a missing seed or plant another seed during review',async()=>{
  const {ctx,bed}=context(),g=ctx.state.journey.garden
  const spec={baseBlocks:2250,seedCost:5,buyback:4,units:4,plains:8,coast:10,highlands:15,water:1}
  ctx.state.rules={crops:[spec]}
  g.climate='plains'
  g.plots[0].used=false
  bed.clock.duration=0n
  g.stock=[0n]
  let demand=1
  ctx.c.FarmBalance={cropCare:async()=>[2500,5000,7500,1],cropRule:async()=>[spec,demand]}
  ctx.c.Farm={balanceOf:async()=>g.stock[0]}
  const plant=()=>planField(ctx,'plant',{plot:0,crop:0})
  await assert.rejects(plant(),/hotbar/)
  ctx.heldItem=()=>3000
  await assert.rejects(plant(),/Out of seeds/)
  g.stock=[1n]
  const plan=await plant()
  assert.deepEqual(plan.steps,[{target:'Homestead',method:'plant',args:[0,0]}])
  await plan.validate()
  demand=2
  await assert.rejects(plan.validate(),/rules changed/)
  demand=1
  ctx.heldItem=()=>3001
  await assert.rejects(plan.validate(),/hotbar/i)
  await assert.rejects(plant(),/hotbar/)
  ctx.heldItem=()=>3000
  const pending=plan.validate()
  ctx.heldItem=()=>null
  await assert.rejects(pending,/hotbar/i)
})

test('well shows live recharge, prorated top-ups and preserved water after a capacity cut',async t=>{
  const ui=plotUI(t),{ctx,garden,host}=ui
  ctx.section='well'
  garden.level=30n
  garden.capacity=10800n
  ctx.state.tick=10n
  ctx.state.gearRules={can:{uses:3,costBps:100},bucket:{uses:2,costBps:150}}
  ctx.state.tools=[{id:7002,held:1n,wear:10000n,limit:75n,uses:2n},
    {id:7003,held:1n,wear:0n,limit:80n,uses:3n}]
  let advance
  ctx.onClock=fn=>{advance=fn}
  renderField(host,ctx)
  const text=()=>host.all().map(n=>n.textContent).join(' ')
  const topUp=()=>host.all().find(n=>n.textContent==='Top up')
  assert.match(text(),/Ready in about 2s/)
  assert.match(text(),/Stored water above the new capacity stays available/)
  assert.equal(topUp().disabled,true)
  advance({tick:16n})
  assert.match(text(),/Uses 36 well water/)
  assert.equal(topUp().disabled,false)
})

test('a sickle still has one final point if the new life cap falls below old wear',async t=>{
  const ui=plotUI(t)
  readyCrop(ui,{wear:80n})
  ui.ctx.state.gearRules.limits[7006]=50n
  ui.ctx.c.TalentLogic.durability=()=>50n
  assert.match(await ui.show(115),/1 \/ 50 durability.*breaks one sickle/)
  const quote=await harvest(ui.ctx)
  ui.ctx.c.TalentLogic.durability=()=>90n
  await assert.rejects(quote.validate(),/refresh/)
})

test('a planted crop keeps its own percentages and tags at a new live speed',async t=>{
  const ui=plotUI(t)
  ui.bed.watered=ui.garden.plots[0].watered=true
  ui.ctx.state.speed=5
  Object.assign(ui.bed,{intervalBps:1000,damageBps:4000,deathBps:8100,tags:4n})
  ui.ctx.c.TalentLogic.ratesForTags=(_,mask)=>{
    assert.equal(mask,4n)
    return [10000n,10000n]
  }
  assert.match(await ui.show(),/Water in 52m 48s.*Yield loss in 3h 31m 12s/)
  assert.deepEqual(cropCare(901n,ui.bed),{reminder:91n,damage:361n,death:730n})
})

test('successive worn sickles can pay a multi-point harvest and changed wear invalidates review',async()=>{
  const ui=context(),inventory=readyCrop(ui,{wear:99n,held:2n})
  ui.ctx.state.rules.wear[7006]=4n
  let cost=4n
  ui.ctx.c.FarmBalance.actionWear=()=>cost
  ui.ctx.c.Items.toolWear=(_,id,index)=>{
    assert.equal(id,7006)
    assert.equal(index,1)
    return 96n
  }
  const tx=await harvest(ui.ctx)
  assert.match(tx.summary,/4 durability across 2 sickles.*5 → 1/)
  inventory.held=1n
  await assert.rejects(tx.validate(),/Need 4 sickle durability/)
  inventory.held=2n
  cost=2n
  await assert.rejects(tx.validate(),/Tool wear changed/)
})

test('a slower well uses the recovery period captured at the previous draw',async t=>{
  const {ctx,garden,host}=plotUI(t)
  ctx.section='well'
  Object.assign(garden,{level:30n,capacity:10800n,wellPeriod:21600n})
  ctx.state.tick=10n
  ctx.state.speed=2
  ctx.state.gearRules={can:{uses:3,costBps:100},bucket:{uses:2,costBps:150}}
  ctx.state.tools=[{id:7002,held:1n,wear:0n,limit:75n,uses:2n},{id:7003,held:0n,uses:0n}]
  let advance
  ctx.onClock=fn=>{advance=fn}
  renderField(host,ctx)
  assert.match(host.all().map(n=>n.textContent).join(' '),/Ready in about 12s/)
  const btn=host.all().find(n=>n.textContent==='Top up')
  advance({tick:21n})
  assert.equal(btn.disabled,true)
  advance({tick:22n})
  assert.equal(btn.disabled,false)
})

test('empty plots require a selected seed, even for free starters, and cannot switch seeds in the panel',async t=>{
  const {ctx,garden,show,host}=plotUI(t)
  const [base]=ctx.state.rules.crops
  ctx.state.rules.crops.push({...base,seedCost:14,water:3},{...base,plains:0})
  const j=ctx.state.journey
  j.draws[0].equipped=0n
  j.starters={0:{eligible:true,assigned:false}}
  j.starterCounts=[6,4,3]
  ctx.state.farmRoster={active:0}
  garden.plots[0].used=false
  garden.stock=[0n,0n,1n]
  ctx.send=()=>assert.fail('changing selection must not sign')
  for(const id of [null,7000,7002,7004,7006]){
    ctx.heldItem=()=>id
    const text=await show()
    assert.match(text,/Select seeds in your hotbar/)
    assert.doesNotMatch(text,/Plant for free|Buy & plant|Plant from bag/)
    assert.ok(!host.all().some(n=>n.tag==='select'||n.className==='seed-tray'))
  }
  ctx.heldItem=()=>3000
  assert.match(await show(),/Plant for free/)
  ctx.heldItem=()=>3001
  assert.match(await show(),/Out of seeds/)
  garden.stock[1]=1n
  assert.match(await show(),/High demand .*3 water units per plot.*Plant from bag/)
  ctx.heldItem=()=>3002
  assert.match(await show(),/different climate/)
})

test('soil timeline keeps confirmed damage visible through irrigation and rain',async t=>{
  const {ctx,host,show,bed,garden}=plotUI(t)
  bed.watered=garden.plots[0].watered=true
  const timeline=()=>host.all().find(n=>n.className==='soil-timeline')
  const read=()=>timeline().children.map(cell=>cell.children[1].textContent)
  await show()
  assert.deepEqual(read(),['1h 6m','2h 12m','3h 18m'])
  await show(19800)
  assert.deepEqual(read(),['Now','1h 6m','2h 12m'])
  await show(39600)
  assert.deepEqual(read(),['Now','Applied','1h 6m'])
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+65000n
  bed.droughtDamaged=true
  await show(65000)
  assert.deepEqual(read(),['Safe','Applied','Safe'])
  ctx.state.weather=1
  assert.match(await show(65100),/Full · Rain.*Drought damage recorded/)
  assert.equal(timeline().hidden,false)
  assert.deepEqual(read(),['Safe','Applied','Safe'])
  assert.ok(!host.all().some(n=>n.tag==='button'&&/Water plot|Rain · Watered/.test(n.textContent)))
})

for(const weather of [1,2]){
  test('rain and thunder keep the plot hydrated with no can selected · '+weather,async t=>{
    const {host,show,ctx,bed,garden,water}=plotUI(t)
    ctx.heldItem=()=>null
    ctx.detail.fieldTab='info'
    const facts=()=>host.all().find(x=>x.className==='field-facts')
    const cells=()=>facts().all().find(x=>x.className==='soil-timeline')
    const values=()=>cells().children.map(cell=>cell.children[1].textContent)
    await show(20000)
    assert.equal(values()[0],'Now')
    ctx.state.weather=weather
    await show(20010)
    assert.match(facts().all().map(x=>x.textContent).join(' '),/Full · Rain.*rain stops now/)
    assert.equal(cells().hidden,false)
    assert.deepEqual(values(),['1h 6m','2h 12m','Safe'])
    await show(20100)
    assert.deepEqual(values(),['1h 6m','2h 12m','Safe'])
    assert.equal(water(),undefined)
    bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+20100n
    ctx.state.weather=3 // Snow is dry.
    await show(20105)
    assert.deepEqual(values(),['1h 5m 59s','2h 11m 59s','Safe'])
    assert.equal(ctx.detail.fieldTab,'info')
  })
}

test('a failed plot read clears stale moisture estimates and retries',async t=>{
  const {ctx,show,host}=plotUI(t)
  const inspect=ctx.c.Homestead.inspect
  const line=()=>host.all().find(n=>n.className==='soil-timeline')
  await show()
  ctx.c.Homestead.inspect=async()=>{throw Error('offline')}
  assert.match(await show(200),/Soil moisture unavailable/)
  assert.equal(line().hidden,true)
  ctx.c.Homestead.inspect=inspect
  await show(205)
  assert.equal(line().hidden,false)
})

test('ripe and lost crops stop water timers and retain known damage',async t=>{
  for(const dead of [false,true]){
    const ui=plotUI(t)
    readyCrop(ui,{dead})
    ui.bed.droughtDamaged=true
    ui.ctx.state.weather=1
    ui.ctx.heldItem=()=>null
    await ui.show(80000)
    const facts=ui.host.all().find(x=>x.className==='field-facts').all()
    assert.ok(facts.find(x=>x.className==='soil-timeline').hidden)
    assert.match(facts.map(x=>x.textContent).join(' '),dead?/Crop lost.*Drought damage recorded/:/Mature · No watering needed.*Drought damage recorded/)
  }
})

for(const id of [null,7003,3000]){
  test('plot stays inspectable, with no watering interaction, when holding '+id,async t=>{
    const {ctx,show,water:control}=plotUI(t)
    ctx.heldItem=()=>id
    const text=await show(20500)
    assert.match(text,/growth ticks.*Low soil moisture/)
    assert.doesNotMatch(text,/Water plot|Water now|Water in|Water due|water units|Base wear|first watering/i)
    assert.equal(control(),undefined)
    await assert.rejects(water(ctx),/hotbar/)
  })
}

test('a selected can is required on click and again before wallet execution',async t=>{
  const {ctx,show,water:control}=plotUI(t)
  let selection=7002
  ctx.heldItem=()=>selection
  let sent
  ctx.send=plan=>{sent=plan}
  assert.match(await show(),/Water plot/)
  const b=control()
  await b.onclick({currentTarget:b})
  assert.deepEqual(sent.steps,[{target:'Homestead',method:'water',args:[0]}])
  await sent.validate()
  selection=7004
  await assert.rejects(sent.validate(),/hotbar/i)
  sent=null
  await b.onclick({currentTarget:b})
  assert.equal(sent,null)
})

test('a selected empty can shows a refill instruction but no action, rain prevents manual watering',async t=>{
  const {ctx,show,water:control}=plotUI(t)
  ctx.heldItem=()=>7002
  ctx.c.Workshop.usesLeft=async()=>0n
  assert.match(await show(),/empty.*well/i)
  assert.equal(control(),undefined)
  ctx.c.Workshop.usesLeft=async()=>3n
  assert.match(await show(160),/Water plot/)
  ctx.state.weather=1
  assert.match(await show(170),/Rain keeps the soil moist/)
  assert.equal(control(),undefined)
})

test('a selected fertilizer applies only to the inspected plot',async t=>{
  const {ctx,show,host}=plotUI(t)
  let hand=7000,plan
  ctx.heldItem=()=>hand
  ctx.send=p=>{plan=p}
  assert.doesNotMatch(await show(),/Water plot/)
  const b=host.all().find(n=>n.textContent==='Fertilize')
  await b.onclick({currentTarget:b})
  assert.deepEqual(plan.steps,[{target:'Homestead',method:'fertilize',args:[0]}])
  hand=7002
  await assert.rejects(plan.validate(),/hotbar/i)
})

test('harvesting requires the selected sickle even when one is in the bag',async t=>{
  const ui=plotUI(t)
  readyCrop(ui)
  ui.ctx.heldItem=()=>7002
  assert.match(await ui.show(100),/Select the sickle/)
  assert.ok(!ui.host.all().some(n=>n.textContent==='Harvest'))
  await assert.rejects(harvest(ui.ctx),/sickle in the hotbar/)
  ui.ctx.heldItem=()=>7006
  await (await harvest(ui.ctx)).validate()
})

test('a selected seed targets that crop exclusively',async t=>{
  const {ctx,show,host,garden}=plotUI(t)
  garden.plots[0].used=false
  garden.stock=[5n,1n]
  ctx.state.rules.crops.push({...ctx.state.rules.crops[0]})
  ctx.heldItem=()=>3001
  const text=await show()
  assert.match(text,/Item #3001.*Plant from bag/)
  assert.doesNotMatch(text,/Item #3000|Buy & plant/)
  assert.ok(!host.all().some(n=>n.tag==='select'))
})

test('a missing hotbar cannot authorize a watering request',async t=>{
  const {ctx,show,water:control}=plotUI(t)
  delete ctx.heldItem
  await show()
  assert.equal(control(),undefined)
  await assert.rejects(water(ctx),/hotbar/)
})

test('the well offers a single refill only for the vessel selected through wallet review',async t=>{
  const {ctx,garden,host}=plotUI(t)
  ctx.section='well'
  garden.level=garden.capacity
  ctx.state.tick=10n
  ctx.state.gearRules.bucket={uses:1,costBps:150}
  ctx.state.tools=[7002,7003].map(id=>({id,held:1n,wear:0n,limit:100n,uses:0n}))
  ctx.rows=ctx.state.tools.map(({id})=>({id,collection:'Items',name:id===7002?'Watering Can':'Bucket'}))
  ctx.c.TalentLogic.fill=id=>id===7002?[1000n,3n]:[150n,1n]
  ctx.c.Workshop.usesLeft=()=>0n
  const sent=[]
  ctx.send=plan=>sent.push(plan)
  const buttons=()=>host.all().filter(n=>n.textContent==='Draw water')
  const draw=id=>planField(ctx,'fill',{id})
  for(const hand of [null,7000,7004,3000]){
    ctx.heldItem=()=>hand
    renderField(host,ctx)
    assert.equal(buttons().length,0)
    await assert.rejects(draw(7002),/hotbar/)
    await assert.rejects(draw(7003),/hotbar/)
  }
  for(const id of [7002,7003]){
    const other=id===7002?7003:7002
    ctx.heldItem=()=>id
    renderField(host,ctx)
    assert.equal(buttons().length,1)
    await assert.rejects(draw(other),/hotbar/)
    const control=buttons()[0]
    await control.onclick({currentTarget:control})
    const plan=sent.at(-1)
    assert.deepEqual(plan.steps,[{target:'Workshop',method:'drawWater',args:[id]}])
    await plan.validate()
    ctx.heldItem=()=>other
    await assert.rejects(plan.validate(),/hotbar/i)
    const before=sent.length
    await control.onclick({currentTarget:control})
    assert.equal(sent.length,before)
  }
})

test('sickle selection is checked again before both harvest and cleanup',async t=>{
  for(const dead of [false,true]){
    const ui=plotUI(t)
    readyCrop(ui,{dead})
    const plan=await harvest(ui.ctx)
    ui.ctx.heldItem=()=>7004
    await assert.rejects(plan.validate(),/hotbar/i)
    await ui.show()
    assert.ok(!ui.host.all().some(b=>['Harvest','Clear plot'].includes(b.textContent)))
  }
})

test('first watering is available immediately, then the countdown locks both click and wallet',async t=>{
  const {ctx,bed,garden,show,water:button}=plotUI(t)
  assert.match(await show(),/First watering available now/)
  assert.equal(button().disabled,false)
  bed.watered=garden.plots[0].watered=true
  await show(200)
  assert.equal(button().textContent,'Watered · 1h 5m 20s')
  assert.equal(button().disabled,true)
  assert.equal(button().onclick(),undefined)
  let tick=19799n
  ctx.c.Homestead.inspect=async()=>[{...bed,clock:{...bed.clock,lastBlock:bed.plantedAt+tick,progress:tick*10000n}},false]
  await assert.rejects(water(ctx),/Water again in 1s/)
  await show(Number(tick))
  assert.equal(button().textContent,'Watered · 1s')
  assert.equal(button().disabled,true)
  tick++
  await show(Number(tick))
  assert.equal(button().textContent,'Water plot')
  assert.equal(button().disabled,false)
  const plan=await water(ctx)
  assert.equal(plan.steps[0].method,'water')
  // Faster growth during review can put maturity ahead of the hazard.
  ctx.c.TalentLogic.ratesForTags=async()=>[31000n,31000n]
  await assert.rejects(plan.validate(),/No more water needed/)
})

test('the last useful watering hides charges and prevents a further wallet prompt',async t=>{
  const {ctx,bed,garden,show,water:button}=plotUI(t)
  bed.watered=garden.plots[0].watered=true
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+39601n
  const inspect=ctx.c.Homestead.inspect
  ctx.c.Homestead.inspect=(who,plot,at)=>inspect(who,plot,at||{blockTag:59401})
  assert.match(await show(59401),/Enough moisture until estimated maturity/)
  assert.equal(button().disabled,true)
  assert.equal(button().textContent,'Fully watered')
  await assert.rejects(water(ctx),/No more water needed/)
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+39600n
  await show(59600)
  assert.equal(button().disabled,false,'loss on the maturity tick still counts')
  assert.equal((await water(ctx)).steps[0].method,'water')
})

test('after yield damage, only a remaining wither risk reopens watering',async t=>{
  const {bed,garden,show,water:button}=plotUI(t)
  bed.watered=garden.plots[0].watered=true
  await show(39600)
  assert.equal(button().textContent,'Water now')
  assert.equal(button().disabled,false)
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+39601n
  bed.droughtDamaged=true
  assert.match(await show(60000),/Drought damage recorded/)
  assert.equal(button().textContent,'Fully watered')
  assert.equal(button().disabled,true)
})

test('1× wheat from the plot report shows the exact remaining cooldown',async t=>{
  const {ctx,bed,garden,show,water:button}=plotUI(t)
  ctx.state.speed=1
  bed.watered=garden.plots[0].watered=true
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+279n
  bed.clock.duration=1800n
  const inspect=ctx.c.Homestead.inspect
  ctx.c.Homestead.inspect=async(...args)=>{
    const [record]=await inspect(...args)
    record.clock.progress=757n*10000n
    return [record,false]
  }
  const text=await show(568)
  assert.match(text,/Matures in ~34m 46s/)
  assert.match(text,/Water in 5m 22s.*Yield loss in 20m 22s/)
  assert.equal(button().textContent,'Watered · 5m 22s')
  assert.equal(button().disabled,true)
})

test('wallet shows a pinned estimate, then the damage rate at actual maturity even on a late visit',async t=>{
  const growing=plotUI(t),calls=[]
  const productionRates=async(...args)=>{calls.push(args);return [6750n,0n]}
  growing.ctx.c.FarmBalance.productionRates=productionRates
  assert.match(await growing.show(39600),/Estimated Yield modifier −32.5% · Day 89 · Block #39600/)
  assert.deepEqual(calls,[[6,88n,{blockTag:39600}]])
  const ready=plotUI(t)
  readyCrop(ready)
  Object.assign(ready.bed,{droughtDamaged:true,matureAt:71234n})
  ready.ctx.c.FarmBalance.productionRates=productionRates
  assert.match(await ready.show(80000),/Yield modifier −32.5% · Day 80 · Block #80000/)
  assert.deepEqual(calls[1],[6,79n,{blockTag:80000}])
})

test('a failed yield quote never disables watering or substitutes a default penalty',async t=>{
  const ui=plotUI(t)
  ui.ctx.c.FarmBalance.productionRates=async()=>{throw Error('not available')}
  const text=await ui.show(39600)
  assert.match(text,/depends on the day of maturity/)
  assert.doesNotMatch(text,/−25%/)
  assert.ok(ui.water()&&!ui.water().disabled)
})
