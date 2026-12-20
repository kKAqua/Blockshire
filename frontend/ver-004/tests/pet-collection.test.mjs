import {test} from 'node:test'
import assert from 'node:assert/strict'
import {albumCard,albumTraits} from '../game/album.mjs'
import {scoutHours,scoutTraits} from '../game/scout-rules.mjs'

const policy={enabled:true,harvests:700n,kinds:5n,phases:3n,clearPhases:12n,seasons:15n,
  weather:15n,matureCrop:15n,weight:3n,maxFeeds:3n}
const card=albumCard({collection:'Wildlife',id:5,visualTraits:[['Tint','Gold'],['Game time','Stale']]})
const context=()=>{
  const calls=[]
  const read=(kind,value)=>(species,{blockTag})=>{calls.push([kind,species,blockTag]);return value}
  return {calls,state:{blockTag:171,speed:10},talents:{flatten:()=>({}),bonusFields:[],withTalents:item=>item},
    c:{AttributeRegistry:{talentRevision:()=>2n,profileAt:()=>({bonuses:{}})},
      TalentLogic:{specialAt:()=>[]},FarmBalance:{encounterRate:({blockTag})=>{assert.equal(blockTag,171);return 2000n}},
      Habitat:{spawnRule:read('spawn',policy),scoutCooldown:({blockTag})=>{assert.equal(blockTag,171);return 375n},
        petRule:read('visit',[
        {crop:15n,units:25n,extra:14n,extraUnits:5n},300n,1000n,0n])}}}
}

test('Collection and Dashboard agree on overnight, split and rainy game times',()=>{
  assert.equal(scoutHours(0),'None')
  assert.equal(scoutHours(4095n),'All day')
  assert.equal(scoutHours(2049),'04:00–08:00')
  assert.equal(scoutHours(5),'06:00–08:00 / 10:00–12:00')
  assert.equal(scoutHours(512),'00:00–02:00')
  assert.throws(()=>scoutHours(4096))
  const a=scoutTraits({...policy,seasons:9,weather:3,matureCrop:255,enabled:false})
  assert.equal(a.Seasons,'Spring / Winter')
  assert.equal(a.Weather,'Clear / Rain')
  assert.equal(a['Mature crop'],'None')
  assert.equal(a['Scout enabled'],'No')
  assert.match(a['After-rain bonus hours'],/^10:00–14:00/)
  assert.equal(scoutTraits({...policy,matureCrop:0})['Mature crop'],'Wheat')
})

test('locked pet uses its species and a single block for read-only rules and visit terms',async()=>{
  const ctx=context()
  const rules=new Map(await albumTraits(card,assert.fail,ctx))
  assert.deepEqual(ctx.calls,[['visit',5,171],['spawn',5,171]])
  assert.equal(rules.get('Rule source'),'On-chain · block 171')
  assert.equal(rules.get('Required harvests'),700)
  assert.equal(rules.get('Live crop types'),5)
  assert.equal(rules.get('Scout hours'),'06:00–10:00')
  assert.equal(rules.get('Mature crop'),'Clover')
  assert.equal(rules.get('Visitor meal'),'25 × Clover + 5 × Frost Flower')
  assert.equal(rules.get('Visit duration'),'60s at 10×')
  assert.equal(rules.get('Scout cooldown'),'375 ticks · 75s at 10×')
  assert.equal(rules.get('Base taming chance'),'10%')
  assert.equal(rules.get('Max feed attempts'),3)
  assert.equal(rules.get('Encounter weight'),3)
  assert.equal(rules.get('Tint'),'Gold')
  assert.ok(!rules.has('Game time'))
  ctx.state.speed=5
  assert.equal(new Map(await albumTraits(card,assert.fail,ctx)).get('Visit duration'),'120s at 5×')
})

test('failed reads cannot substitute a draft or a launch rule on a wallet card',async()=>{
  const ctx=context()
  ctx.editorMode=true
  ctx.c.Habitat.spawnRule=()=>{throw Error('offline')}
  let errors=0
  assert.deepEqual(await albumTraits(card,()=>errors++,ctx),[['Tint','Gold']])
  assert.equal(errors,1)
})
