import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clockFrame,clockLabels,readClock} from '../game/clock.mjs'
import {planField,cropCare,cycleCareEnabled,renderField} from '../game/field.mjs'
import {readInteraction} from '../game/world/index.mjs'

function context(){
  const account='player'
  const bed={crop:0n,plantedAt:55n,hydratedAt:55n,clock:{duration:79200n},
    watered:false,dead:false,weatherDead:false,fertilized:false}
  const view={...bed,crop:0,used:true,mature:false}
  const garden={unlockedPlots:1,plots:[view],capacity:43200n}
  const inventory={can:1n,water:3n,well:43200n,fertilizer:1n}
  const c={
    Homestead:{inspect:async()=>[bed,false],currentWorld:async()=>[{},inventory.weather??0n]},
    Items:{balanceOf:async(_,id)=>id===7002?inventory.can:inventory.fertilizer},
    Workshop:{usesLeft:async()=>inventory.water,wellLevel:async()=>inventory.well},
  }
  const state={playing:true,account,journey:{garden,draws:[{},{},{equipped:0n}]},weather:0,items:[1n]}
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

test('cycle watering uses the planted duration and rounds the three deadlines separately',()=>{
  assert.deepEqual(cropCare(79200n),{reminder:19800n,damage:39600n,death:59400n})
  assert.deepEqual(cropCare(79201n),{reminder:19801n,damage:39601n,death:59401n})
  assert.deepEqual(cropCare(79202n),{reminder:19801n,damage:39601n,death:59402n})
  assert.deepEqual(cropCare(79203n),{reminder:19801n,damage:39602n,death:59403n})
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
  ctx.genesis.crops=[{baseBlocks:99000,seedCost:5,units:3,plains:8,highlands:15}]
  const calls=[],reads=[]
  let onClock,refreshed=false
  ctx.onClock=fn=>{onClock=fn}
  ctx.refresh=async()=>{refreshed=true}
  ctx.c.TalentLogic={ratesAt:async()=>[10000n,10000n]}
  ctx.c.Homestead={
    interface:{hasFunction:s=>s===(cycle?'waterInterval(uint8,uint8)':'waterInterval(uint8)')},
    epochBlock:async()=>0n,
    waterInterval:async(...args)=>{calls.push(args);return cycle?19800n:129600n},
    inspect:async(_,plot,at)=>{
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
    water:()=>host.all().find(x=>x.textContent==='Water plot')}
}

test('old ABI keeps existing water timers, disconnected guide never advertises new rules',async t=>{
  const {show,calls,ctx,garden}=plotUI(t,false)
  assert.equal(cycleCareEnabled(),false)
  assert.equal(cycleCareEnabled(ctx.c),false)
  garden.plots[0].used=false
  assert.doesNotMatch(await show(),/Water every/)
  garden.plots[0].used=true
  assert.match(await show(),/Enough moisture until estimated maturity/)
  assert.deepEqual(calls,[[0,{blockTag:0}]])
})

test('sowing shows the local climate schedule, not the raw seed duration',async t=>{
  const {garden,show}=plotUI(t)
  garden.plots[0].used=false
  assert.match(await show(),/Water every 1h 6m.*2h 12m.*3h 18m/)
  garden.climate='highlands'
  assert.match(await show(),/Water every 2h 3m 45s.*4h 7m 30s.*6h 11m 15s/)
})

test('a skipped tick across a threshold still inspects the plot and confirms crop loss',async t=>{
  const {show,calls,reads,updated,water}=plotUI(t)
  assert.match(await show(),/Water in 1h 6m.*Yield loss in 2h 12m/)
  assert.deepEqual(calls,[[0,1,{blockTag:0}]])
  assert.match(await show(19799),/Water in 1s/)
  assert.match(await show(19801),/Water now/)
  assert.match(await show(39599),/Yield loss in 1s/)
  assert.match(await show(39600),/permanently reduced.*25%.*Crop loss in 1h 6m/)
  assert.equal(water().disabled,false)
  assert.match(await show(59399),/Crop loss in 1s/)
  await show(59401)
  assert.equal(water().disabled,true)
  assert.equal(updated(),true)
  assert.deepEqual(reads,[0,19799,19801,39599,39600,59399,59401])
})

test('irrigation resets the effective gap without removing the permanent penalty',async t=>{
  const {show,bed,garden}=plotUI(t)
  bed.hydratedAt=garden.plots[0].hydratedAt=bed.plantedAt+40000n
  bed.droughtDamaged=true
  assert.match(await show(40000),/permanently reduced.*Enough moisture until estimated maturity/)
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
