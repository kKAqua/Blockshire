import {albumTraits,albumCard} from '../game/album.mjs'
import * as talents from '../../../contracts/ver-004/scripts/talents.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFarmRules,readGearRules,readRecipes,toolGauge} from '../game/balance.mjs'
import {readFileSync} from 'node:fs'
import {cropWater} from '../../../contracts/ver-004/scripts/economy-data.mjs'
const genesis=JSON.parse(readFileSync(new URL('../../../contracts/ver-004/config/genesis.dashboard.json',import.meta.url)))
function farm(){
  const at={blockTag:9},m={revision:0n,water:cropWater.slice(),rate:genesis.thirst.slice(),calls:0,pending:0,error:null}
  const query=fn=>async(...args)=>{
    assert.deepEqual(args.pop(),at)
    m.calls++
    assert.ok(++m.pending<=5)
    await Promise.resolve()
    m.pending--
    return fn(...args)
  }
  const c={
    FarmBalance:{
      cropCare:query(()=>[2500,5000,7500,1]),
      animalCare:query(()=>[9000,18000,m.critical??540000,1296000,48]),
      feederPrice:query(()=>120n),
      actionWear:query(id=>id===7006?4n:1n),
      disposalRule:query(()=>[1500n,1n,300n]),
      troughRule:query(()=>[1036800n,8n]),
      balanceRevision:query(()=>m.revision),
      cropRule:query(i=>{
        if(m.error===i)throw Error('Disconnected')
        return [genesis.crops[i],m.water[i]]
      }),
      breedRule:query(i=>[genesis.breeds[i],m.rate[i],1]),
    },
    TalentLogic:{
      itemRevision:query(()=>m.revision),
      materialCost:query(i=>i===4000n?2n:i===6010n?3n:i===4015n?m.revision:0n),
      effectBps:query(i=>i===7000?m.revision:1000n),
      durability:query(i=>i===7006?50n+m.revision:100n),
      fill:query(i=>i===7002?[100n,3n+m.revision]:[150n,2n])
    }
  }
  return {c,m,at}
}

test('all 16 crop and 11 breed rules are pinned, scoped to the verified deployment and cached by revision',async()=>{
  const {c,m,at}=farm()
  const initial=await readFarmRules(c,at)
  assert.deepEqual(initial.crops.map(t=>t.water),cropWater)
  assert.deepEqual(initial.breeds.map(t=>t.thirst),genesis.thirst)
  assert.ok(initial.breeds.every(t=>t.criticalAfter===540000))
  assert.equal(m.calls,61)
  assert.equal(await readFarmRules(c,at),initial)
  assert.equal(m.calls,62)
  m.revision++
  m.water[1]=2
  m.rate[1]=27
  m.critical=432000
  const changed=await readFarmRules(c,at)
  assert.equal(changed.crops[1].water,2)
  assert.equal(changed.breeds[1].thirst,27)
  assert.equal(changed.breeds[1].criticalAfter,432000)
  assert.equal(initial.crops[1].water,1)
  const other=farm()
  other.m.revision=m.revision
  assert.notEqual(await readFarmRules(other.c,other.at),changed)
  m.revision++
  m.error=5
  await assert.rejects(readFarmRules(c,at),/Disconnected/)
  m.error=null
  assert.equal((await readFarmRules(c,at)).revision,2n)
})

test('zero bonuses, changed durability and newly enabled recipes follow item revision',async()=>{
  const {c,at,m}=farm()
  const before=await readGearRules(c,at)
  assert.equal(before.fertilizerBps,0)
  assert.equal(before.limits[7006],50n)
  assert.equal(before.can.uses,3)
  assert.equal(await readGearRules(c,at),before)
  const recipes=await readRecipes(c,at)
  assert.deepEqual(recipes,[{input:4000n,amount:2n,output:7001n},{input:6010n,amount:3n,output:7000n}])
  assert.equal(await readRecipes(c,at),recipes)
  m.revision++
  assert.equal((await readRecipes(c,at))[1].input,4015n)
  const after=await readGearRules(c,at)
  assert.equal(after.fertilizerBps,1)
  assert.equal(after.limits[7006],51n)
  assert.equal(after.can.uses,4)
  assert.equal(toolGauge({id:7006,wear:90n,limit:51n}).left,1n)
  assert.equal(toolGauge({id:7002,wear:25000n,limit:50n}).left,475000n)
})

test('collection replaces launch timing, prices, costs and water demand at one wallet block',async()=>{
  const {c,at}=farm()
  const rules=await readFarmRules(c,at),gearRules=await readGearRules(c,at)
  const ctx={c,a:{Items:'items',Farm:'farm'},state:{...at,rules,gearRules},formatEther:n=>String(n/10n**18n)}
  c.OfficialStore={quote:(target,id,at)=>{
    assert.equal(at.blockTag,9)
    return ['key',1,{enabled:true,sale:14n*10n**18n,buyback:7n*10n**18n}]
  }}
  rules.crops[0].water=3
  rules.crops[0].baseBlocks=3000
  rules.breeds[0].units=2
  rules.breeds[0].thirst=18
  const get=async(collection,id,traits=[])=>new Map(await albumTraits(albumCard({collection,id,visualTraits:traits}),assert.fail,ctx))
  const seed=await get('Farm',3000,[['Plains duration (blocks)',1],['Base harvest (units)',0]])
  assert.equal(seed.get('Water demand'),'High')
  assert.equal(seed.get('Plains duration (ticks)'),'2400')
  assert.equal(seed.get('Plains watering due (ticks)'),'600')
  assert.equal(seed.has('Plains duration (blocks)'),false)
  assert.equal(seed.get('Base harvest (units)'),'4')
  const hen=await get('Farm',5000,[['Feeder capacity (meals)',144]])
  assert.equal(hen.has('Feeder capacity (meals)'),false)
  assert.equal(hen.get('Base production (units)'),'2')
  assert.equal(hen.get('Plains minimum water'),'97200')
  assert.equal(hen.get('Plains hunger (ticks)'),'9000')
  assert.equal(hen.get('Highlands production stop (ticks)'),'18000')
  assert.equal(hen.get('Coast critical (ticks)'),'540000')
  assert.equal(hen.get('Plains starvation (ticks)'),'1296000')
  assert.equal(hen.get('Feeder capacity per pen (meals)'),'48')
  assert.equal(hen.get('Feeder unlock per pen (SEED)'),'120')
  const fertilizer=await get('Items',7000)
  assert.equal(fertilizer.get('Recipe'),'3 × Farm #6010')
  assert.equal(fertilizer.get('Bonus (bps)'),'0')
  const sickle=await get('Items',7006)
  assert.equal(sickle.get('Durability'),'50')
  assert.equal(sickle.get('Base wear per action'),'4')
  assert.equal(sickle.get('Official sale'),'14 SEED')
})

test('dynamic talent and visitor cards preserve Studio appearance and fail closed on missing data',async()=>{
  const c={
    AttributeRegistry:{talentRevision:()=>6n,profileAt:(cat,generation,id,revision,at)=>{
      assert.equal(at.blockTag,9)
      assert.equal(revision,6n)
      return {bonuses:{growth:200n}}
    }},
    TalentLogic:{specialAt:()=>[0n,0n,0n,50n,0n,0n,0n]},
    Habitat:{petRule:()=>[{crop:3n,units:2n,extra:9n,extraUnits:1n},600n,5500n,0n]}
  }
  const ctx={c,state:{blockTag:9},talents}
  const card=albumCard({collection:'Wildlife',id:2,visualTraits:[['Eye color','Violet']]})
  const traits=new Map(await albumTraits(card,assert.fail,ctx))
  assert.equal(traits.get('Eye color'),'Violet')
  assert.equal(traits.get('Night growth (bps)'),50)
  assert.equal(traits.get('Visitor meal'),'2 × Farm #4003 + 1 × Farm #4009')
  assert.equal(traits.get('Base taming chance'),'55%')
  let failed=false
  c.Habitat.petRule=()=>{throw Error('offline')}
  const unavailable=await albumTraits(card,()=>{failed=true},ctx)
  assert.equal(failed,true)
  assert.deepEqual(unavailable,[['Eye color','Violet']])
})

test('regrowth can change independently from the farm balance revision and belongs only to new crops',async()=>{
  const {readCrop}=await import('../game/balance.mjs')
  const at={blockTag:12}
  let values=[2n,12500n]
  const c={FarmBalance:{
    cropRule:()=>[{baseBlocks:20n,seedCost:5n,buyback:1n,units:2n,plains:10n,coast:11n,highlands:0n},1n],
    cropCare:()=>[2500n,5000n,7500n,0n]},
    FarmRoster:{regrowth:(id,block)=>{assert.equal(id,6);assert.deepEqual(block,at);return values}}}
  const old=await readCrop(c,6,at)
  assert.deepEqual([old.harvestLimit,old.durationBps],[2,12500])
  values=[1n,10000n]
  const next=await readCrop(c,6,at)
  assert.equal(next.harvestLimit,1)
  assert.equal(old.harvestLimit,2)
  for(values of [[0n,10000n],[9n,10000n],[1n,4999n],[2n,20001n]])await assert.rejects(readCrop(c,6,at),/regrowth/)
})
