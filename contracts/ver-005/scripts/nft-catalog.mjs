// Verify the shared Ver. 003 display catalog against this isolated Ver. 004 round.
// Inputs from the art repository provide only names and image paths.
import {scoutTraits,cropName} from '../../../frontend/ver-005/game/scout-rules.mjs'
import { assetPath } from '../../../scripts/asset-paths-v3.mjs'
import {allFields,effectIds,withTalents,flatten,specialNames,tagNames,conditions as talentConditions} from './talents.mjs'
import assert from 'node:assert/strict'
import {Contract} from 'ethers'
import { automaticFeeding, deceasedAnimal, worldDefaults, lifespanTrait, voucherRoute, legacyAnimalRoute, voucherTraits } from '../admin/world.mjs'
import { disposalQuote, releaseTag } from './deploy-core.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const artRevision = 'ca273b212751c7f9ff7480c5053c60289d517b92'
const toolArtRevision = 'ab5614007a5a2907323d21f1ac1d6a26bd86a4f5'
const candidate = 'work/ver-003/gameplay'
const tools = {
  7001:{name:'Feed', nameZh:'饲料', path:'qa-002/nft/icons/7001.png'},
  7002:{name:'Watering Can', nameZh:'水壶', path:'game-v1/items/tools/watering-can.png'},
  7003:{name:'Bucket', nameZh:'水桶', path:'qa-002/nft/icons/7003.png'},
  7004:{name:'Hoe', nameZh:'锄头', path:'ver-003/nft/icons/7004.svg'},
  7005:{name:'Hammer', nameZh:'锤子', path:'ver-003/nft/icons/7005.svg'},
  7006:{name:'Sickle', nameZh:'镰刀', path:'ver-003/nft/icons/7006.svg'}
}
const routes = ['Seed shop','Harvest',legacyAnimalRoute,'Collect','Craft','Tool claim','Later item']
const categories = ['Character','House','Farm','Pet','Seed','Crop','Livestock','Product','Fertilizer','Item','Feed','Watering can','Bucket','Hoe','Hammer','Sickle']
const effects = ['None','Growth','First watering','Fertilizing','Coastal growth','Taming','Pet amplifier','Fertilizer credit','Feed credit',...specialNames]
const conditions = [
  'No active bonus',
  'Added to crop growth rate while equipped',
  'Relative increase to the first watering credit while equipped',
  'Relative increase to the fertilizer credit while equipped',
  'Added to crop growth rate while equipped on a Coast farm',
  'Relative increase to taming chance at feeding while equipped',
  'Relative increase to the sum of held pet bonuses while equipped',
  'Base progress credit once per planting',
  'Reduction of production duration once at feeding, in addition to base food'
]
const climates = ['Plains','Coast','Highlands']
const range = n => Array.from({length:n},(_,i)=>i)
const padded = id => id.toString(16).padStart(64,'0')
const json = path => JSON.parse(readFileSync(path,'utf8'))
const bytes = v => JSON.stringify(v,null,2)+'\n'

const careBasis = 'Game ticks since adoption or last meal, independent of climate and production boosts'
const stages = ['hunger','production stop','critical','starvation']
// Keep the original art and the earlier metadata immutable. RC4's offline
// snapshot reads the same defaults as the sandbox. The catalog integration
// compares these attributes with independently queried contract values below.
export function lifespanSnapshot(doc,id,plan) {
  const value=worldDefaults(plan).world['maxLifespan-'+id]?.[0]
  assert.ok(Number.isSafeInteger(value),'Unknown seed or adoption voucher '+id)
  return {...doc,attributes:[...doc.attributes.filter(a=>a.trait_type!==lifespanTrait),{trait_type:lifespanTrait,value}]}
}

export function livestockSnapshot(doc,id,plan,includeLifespan=true) {
  const {world}=worldDefaults(plan)
  const rule=world['animalCare-'+(id-5000)]
  assert.equal(rule?.length,5)
  // Pre-lifespan RC4 used a 24-hour idle interval at 10×. Live exports read
  // the active breed rule directly and keep any operator override.
  if (!includeLifespan) rule[2]=432000
  const climatesSeen=new Set()
  const traits=voucherTraits(rule,plan.thirst[id-5000])
  const attributes=[]
  const add=(trait_type,value)=>attributes.push({trait_type,value})
  for(const item of doc.attributes) {
    const key=item.trait_type
    if (key===lifespanTrait||traits.some(([name])=>key===name)) continue
    if (key==='Dead animals' && includeLifespan) { add(key,deceasedAnimal); continue }
    if (key==='Mint route') { add(key,includeLifespan?voucherRoute:legacyAnimalRoute); continue }
    if(['Automatic feeding','Feeder capacity (meals)','Feeder capacity per pen (meals)','Feeder unlock per pen (SEED)'].includes(key)) continue
    if(key==='Care basis') {
      add(key,careBasis)
      add('Automatic feeding',automaticFeeding)
      add('Feeder capacity per pen (meals)',rule[4])
      add('Feeder unlock per pen (SEED)',world.feederPrice[0])
    } else if(!/ (?:hunger|production stop|critical|starvation) \(ticks\)$/.test(key)) {
      attributes.push(item)
      const region=climates.find(n=>key===n+' duration (blocks)')
      if(region) {
        climatesSeen.add(region)
        stages.forEach((stage,i)=>add(region+' '+stage+' (ticks)',item.value==='Unavailable'?'Unavailable':rule[i]))
      }
    }
  }
  assert.equal(climatesSeen.size,3)
  assert.ok(attributes.some(a=>a.trait_type==='Care basis'))
  if (includeLifespan) for(const [key,value] of traits) add(key,value)
  const snapshot={...doc,attributes}
  return includeLifespan?lifespanSnapshot(snapshot,id,plan):snapshot
}

export async function catalog(c,addresses,artDir,out) {
  const records = []
  const {Genesis:game,Homestead:home,Wildlife:wild} = c
  const roster = new Contract(await home.farmRoster(),['function regrowth(uint8) view returns(uint8,uint16)'],home.runner)
  const characterLedger = new Contract(await game.paidDraw(),[
    'function everEquipped(uint256) view returns(bool)', 'function characterName(uint256) view returns(string)'
  ],home.runner)
  const speed = await c.RoundPolicy.speed()
  const types = {
    GenesisCharacters:range(13), Houses:range(3), Farms:range(3),
    Farm:[...range(16).flatMap(i=>[3000+i,4000+i]),...range(11).flatMap(i=>[5000+i,6000+i])].sort((a,b)=>a-b),
    Items:[7000,7001,7002,7003,7004,7005,7006],
    Wildlife:range(15).map(i=>i+1)
  }
  for (const [collection,ids] of Object.entries(types)) {
    for (const id of ids) {
      const pet = collection==='Wildlife'
      const property = collection==='Houses'||collection==='Farms'
      const standard = pet || property || collection==='GenesisCharacters' ? 'ERC-721' : 'ERC-1155'
      const attributes = []
      const add = (trait_type,value) => {
        assert.notEqual(value,undefined,trait_type)
        attributes.push({trait_type,value:typeof value==='bigint' ? Number(value) : value})
      }
      let category,variant,gen,climate,effect,bonus,bonuses,lifespan
      const resources = []
      let character
      const tier = (id-1)%5+1
      if (pet) {
        // These are species, never hypothetical ERC-721 IDs.
        category = 'Pet'
        variant = id
        gen = await wild.generation()
        climate = 0
        bonus = await c.AttributeRegistry.petBonus(gen,id)
        effect = bonus ? 1 : 0
        const latest=2n**64n-1n
        bonuses = {...(await c.AttributeRegistry.profileAt(3,gen,id,latest)).bonuses.toObject(),
          ...flatten(await c.TalentLogic.specialAt(3,gen,id,latest)),
          plainsGrowth:Number(await c.Habitat.terrain(gen,id,latest,1)),highlandGrowth:Number(await c.Habitat.terrain(gen,id,latest,3))}
      } else if (property) {
        // Templates are available before mint. No fictitious token or owner
        // is needed to read the design and talent rules from the registry.
        const code = collection==='Houses' ? 1 : 2
        const [,generation,region] = await home.propertyInfo(code,id)
        const profile = await c.AttributeRegistry.profile(code,generation,id)
        const special = await c.TalentLogic.specialAt(code,generation,id,2n**64n-1n)
        ;[category,variant,gen,climate]=[categories[code],id,generation,Number(region)]
        bonuses={...profile.bonuses.toObject(),...flatten(special)}
        const primary=allFields.findIndex(k=>Number(bonuses[k]))
        effect=effectIds[primary]??0
        bonus=bonuses[allFields[primary]]??0
        assert.equal(await c[collection].supportsInterface('0x80ac58cd'),true)
        assert.equal(await c[collection].supportsInterface('0xd9b67a26'),false)
      } else {
        const t = await game.assetTraits(addresses[collection],id)
        assert.deepEqual(t.toArray(true),(await c[collection].traits(id)).toArray(true))
        category = categories[Number(t.category)]
        variant = Number(t.variant)
        gen = t.generation
        climate = Number(t.climate)
        effect = Number(t.effect)
        bonus = t.bonusBps
        if(Number(t.category)<=2) bonuses={...t.bonuses.toObject(),...flatten(t.special)}
        const uri = await c[collection][standard==='ERC-721'?'tokenURI':'uri'](id)
        assert.ok(uri.startsWith('data:application/json;base64,'))
        const doc = JSON.parse(Buffer.from(uri.split(',')[1],'base64'))
        const value = k => doc.attributes.find(a=>a.trait_type===k)?.value
        if (category==='Character') {
          const used=await characterLedger.everEquipped(id)
          const custom=await characterLedger.characterName(id)
          assert.equal(value('Ever Equipped'),used ? 'Yes':'No')
          assert.equal(value('Renamed'),custom ? 'Yes':'No')
          assert.equal(value('Name Status'),custom ? 'Named':'Unnamed')
          assert.equal(value('Renames Remaining'),custom ? 0:1)
          assert.equal(value('Character Name'),doc.name)
          if (custom) assert.equal(doc.name,custom)
          character=doc.attributes.filter(a=>['Ever Equipped','Character Name','Renamed','Name Status','Renames Remaining'].includes(a.trait_type))
        }
        for (const [name,field] of [['Water capacity','waterCapacity'],['Water per block','waterPerBlock'],
          ['Well cost (bps)','wellCostBps'],['Uses per fill','usesPerFill']]) {
          assert.equal(value(name) ?? 0,Number(t[field]))
          if(t[field]) resources.push([name,t[field]])
        }
        if(c.RoundPolicy.maxLifespan && (category==='Seed'||category==='Livestock'))
          lifespan=Number(await c.RoundPolicy.maxLifespan(id))
        assert.equal(value(lifespanTrait),lifespan)
        if (category==='Seed') {
          const [limit,bps] = await roster.regrowth(variant)
          assert.equal(value('Harvest limit'), Number(limit))
          assert.equal(value('Regrowth duration (bps)'), Number(bps))
        }
        if (id>=7002 && id<=7006) assert.equal(value('Durability'),Number(await c.TalentLogic.durability(id)))
        assert.equal(value('Generation'),t.generationLabel)
        assert.equal(value('Generation ID'),Number(gen))
        if (standard==='ERC-721') {
          assert.equal(value('Token ID'),String(id))
          assert.equal(value('Design ID'),undefined)
        } else assert.equal(value('Design ID'),String(t.typeId))
        const [number,label] = await game.generationOf(addresses[collection],id)
        assert.equal(number,gen)
        assert.equal(label,t.generationLabel)
        assert.equal(t.typeId,BigInt(id))
        assert.equal(value('Effect') ?? 'None',effects[effect])
        assert.equal(value('Bonus (bps)') ?? 0,Number(bonus))
      }
      assert.equal(gen,1n)
      add('Generation',await game.generationLabel(gen))
      add('Generation ID',gen)
      add('Design ID',String(id))
      add('Category',category)
      add('Variant',String(variant))
      if(category==='Seed'||category==='Crop') add('Crop tags',tagNames(Number((await c.FarmBalance.cropCare(variant))[3]))||'None')
      add('Standard',standard)
      if(property) {
        const [s] = await c.AttributeRegistry.genesisAvailability(collection==='Houses'?1:2)
        add('Supply cap',s.limits[id])
      }
      for(const [name,n] of resources) add(name,n)
      if(collection==='Farm'||collection==='Items') {
        const route=Number(await c[collection].mintRoute(id))
        add('Mint route',lifespan!=null&&route===2?voucherRoute:routes[route])
        if (id===7000 || id===7001) {
          const ingredients=[]
          const base=id===7000 ? 6000 : 4000
          for (const input of range(id===7000 ? 11 : 16)) {
            if (!(await c.TalentLogic.materialCost(base+input))) continue
            const [output,units] = await c.Workshop.recipe(base+input)
            assert.equal(output, BigInt(id))
            ingredients.push(units+' x Farm #'+(base+input))
          }
          add('Recipe',ingredients.join(' or ') || 'Disabled')
        }
      }
      if (category==='Character') add('Race',await home.raceName(variant))
      if (climate) add('Climate',climates[climate-1])
      if (pet) {

        add('Origin',climates[Math.floor((id-1)/5)])
        add('Rarity',['Common','Rare','Epic','Legendary','Mythic'][tier-1])
        // Read the linked habitat. Do not publish local Editor overrides or a player's live timers.
        const [rule,terms]=await Promise.all([c.Habitat.spawnRule(id),c.Habitat.petRule(id)])
        for (const [key,value] of Object.entries(scoutTraits(rule))) add(key,value)
        add('Visit ticks',terms.window)
        add('Taming bps',terms.chance)
        const meal=terms.food
        add('Meal',meal.units+' × '+cropName(meal.crop)+(meal.extraUnits?' + '+meal.extraUnits+' × '+cropName(meal.extra):''))
      }
      add('Effect',effects[effect])
      add('Bonus (bps)',bonus)
      add('Condition',pet ? 'Added to crop growth rate while held' : id===7002 ? 'Fill at well before watering plots' :
        id===7003 ? 'Fill at well before topping up one pen' :
        id===7004 ? 'Expand one plot with SEED and hoe durability' :
        id===7005 ? 'Unlock one 3-slot pen with SEED and hammer durability' :
        id===7006 ? 'Harvest mature crops or clear dead crops' : effect>=9?talentConditions[effect-3]:conditions[effect])
      if (id>=7002 && id<=7006) {
        add('Durability',await c.TalentLogic.durability(id))
        add('At zero durability','Burned')
        add('Free claims per wallet',1)
        if (id===7004 || id===7005) {
          const pen=id===7005
          for (let i=pen?0:1;i<(pen?3:9);i++) {
            const [price,wear]=await c.FarmBalance.expansion(pen,i)
            add((pen?'Pen ':'Plot ')+(i+1),price/10n**18n+' SEED, '+wear+' durability')
          }
        }
        if (id===7002 || id===7003) {
          add('Wear per use',await c.FarmBalance.actionWear(id))
          add('Well refill period (ticks)',await c.FarmBalance.wellRecovery())
        }
        if (id===7006) {
          const wear=await c.FarmBalance.actionWear(id)
          add('Wear per harvested plot',wear)
          add('Clear dead crops','Sickle required')
          add('Wear per cleared plot',wear)
          add('Dead crop yield (units)',0)
        }
      }
      if (category==='Seed' || category==='Livestock') {
        const seed = category==='Seed'
        const care=seed ? await c.FarmBalance.cropCare(variant) : await c.FarmBalance.animalCare(variant)
        const elapsed=(ticks,bps)=>(ticks*bps+9999n)/10000n
        const spec = seed ? await home.crops(variant) : await wild.breeds(variant)
        if(seed) {
          const [limit,bps]=await roster.regrowth(variant)
          add('Harvest limit',limit)
          add('Regrowth duration (bps)',bps)
        }
        add('Time unit','Game tick (900 per day)')
        add('Game speed',speed)
        add('Rain and thunderstorms',seed ? 'Automatic watering' : 'Automatic trough refill')
        add('Base duration (blocks)',seed ? spec.baseBlocks : spec.blocks)
        if (seed) {
          add('Base harvest (units)',spec.units)
          add('Water per plot',(await c.FarmBalance.cropRule(variant)).water)
          add('Water capacity basis','Base duration before climate adjustment')
        } else {
          add('Base production (units)',(await c.FarmBalance.breedRule(variant)).units)
          add('Feed item ID',4000+Number(spec.food))
          add('Feed units',spec.amount)
          add('Care basis',careBasis)
          add('Automatic feeding',automaticFeeding)
          add('Feeder capacity per pen (meals)',care[4])
          add('Feeder unlock per pen (SEED)',await c.FarmBalance.feederPrice())
        }
        for (const [i,region] of climates.entries()) {
          const factor = spec[region.toLowerCase()]
          const blocks = factor===0n ? 'Unavailable' : seed ? await home.duration(variant,i+1) : await wild.cycle(variant,i+1)
          add(region+' duration (blocks)',blocks)
          if (!seed) {
            stages.forEach((stage,j)=>add(region+' '+stage+' (ticks)',factor===0n ? 'Unavailable' : care[j]))
          } else {
            const unavailable = factor === 0n
            const due = unavailable ? 'Unavailable' : await home.waterInterval(variant,i+1)
            if (!unavailable) assert.equal(due,elapsed(blocks,care[0]))
            add(region+' watering due (ticks)',due)
            add(region+' drought damage (ticks)',unavailable ? 'Unavailable' : elapsed(blocks,care[1]))
            add(region+' withering (ticks)',unavailable ? 'Unavailable' : elapsed(blocks,care[2]))
          }
        }
        if (seed) {
          add('Harvest and cleanup tool','Sickle #7006')
          add('Sickle wear per plot',await c.FarmBalance.actionWear(7006))
          add('Dead crop yield (units)',0)
        } else {
          const fee = await wild.disposalFee(variant)
          assert.equal(fee, disposalQuote(spec.cost,await c.FarmBalance.disposalRule()))
          add('Dead animals',deceasedAnimal)
          add('Disposal fee (SEED)',fee / 10n**18n)
        }
        if(lifespan!=null) {
          if (!seed) {
            const water=resources.find(([key])=>key==='Water per block')[1]
            for (const [key,value] of voucherTraits(care,water)) add(key,value)
          }
          add(lifespanTrait,lifespan)
        }
      }
      if(character) attributes.push(...character)
      const file = pet ? gen+'/'+id : collection==='GenesisCharacters' ? String(id) : padded(id)
      records.push({collection,id,category,standard,attributes,bonuses,path:'metadata/'+collection+'/'+file+'.json'})
    }
  }
  assert.equal(new Set(records.map(r=>r.path)).size,95)
  if (!artDir) {
    assert.ok(!out,'Set BLOCKSHIRE_ART to repo from contracts/ver-004')
    return records
  }
  const local = (...parts) => artDir === 'repo' ? join('../..',assetPath(parts.join('/'))) : join(artDir,...parts)
  const art = json(local('qa-002/manifest.json'))
  const legacy = json(local('game-v1/manifest.json'))
  const images = {...legacy.runtime,...legacy.extras}
  const studio = json(local('qa-002/nft/index.json'))
  const files = new Map()
  const basePlan=json('config/genesis.dashboard.json')
  const animals=new Map(records.filter(r=>r.category==='Livestock').map(r=>[r.path,r.id]))
  const seeds=new Map(records.filter(r=>r.category==='Seed').map(r=>[r.path,r.id]))
  assert.equal(seeds.size,16)
  assert.equal(animals.size,11)
  const index = {round:out?'Ver. 004':'Ver. 003',release:out?releaseTag:'ver-003-rc5',generation:1,artRevision,toolArtRevision,entries:[]}
  for (const {collection,id,category,standard,attributes,bonuses,path} of records) {
    const kind = {GenesisCharacters:'character',Houses:'house',Farms:'farm',Wildlife:'pet',Farm:'item',Items:'item'}[collection]
    if(kind==='character'){
      const entry=studio.entries.find(e=>e.collection===collection && e.tokenId===id)
      assert.equal(entry.path,path)
      const doc=json(local('qa-002/nft',path))
      for(const a of attributes.slice(0,7)) {
        assert.equal(doc.attributes.find(item=>item.trait_type===a.trait_type)?.value,a.value,path+' '+a.trait_type)
      }
      const identity=attributes.slice(-5)
      const named=identity.find(a=>a.trait_type==='Character Name').value
      if(identity.find(a=>a.trait_type==='Renamed').value==='No')assert.equal(doc.name,named)
      const display=withTalents(doc,bonuses)
      display.name=named
      display.attributes.push(...identity)
      files.set(path,bytes(display))
      index.entries.push(entry)
      continue
    }
    const artId = id + (kind==='house' ? 1000 : kind==='farm' ? 2000 : 0)
    const extra = collection==='Items' && tools[id]
    const entry = extra || legacy.nft.entries.find(e=>e.kind===kind && e.id===artId)
    assert.ok(entry,collection+' '+id)
    const {name,nameZh} = entry
    const imagePath = extra ? extra.path : (kind==='item'||kind==='pet') ? 'game-v1/'+images[entry.image].path
      : 'qa-002/'+art[kind+'s'].find(e=>e.id===artId).portrait
    assert.match(imagePath,/^[a-z0-9_/-]+\.(webp|png|svg)$/i)
    const localIcon = id>=7004 && id<=7006
    const image = 'https://raw.githubusercontent.com/kKAqua/Blockshire/' + (localIcon
      ? candidate+'/'+assetPath(imagePath) : (extra?toolArtRevision:artRevision)+'/art/'+imagePath)
    if(kind==='pet')attributes.unshift({trait_type:'Species',value:name})
    const description = kind==='pet'?name+' is a companion in BlockShire.':name===nameZh ? 'BlockShire · Genesis · '+name : 'BlockShire · '+name+' · '+nameZh
    const doc={name,description,image,attributes}
    files.set(path,bytes(bonuses ? withTalents(doc,bonuses,kind==='pet') : doc))
    index.entries.push({collection,standard,...(kind==='pet'?{species:id}:{tokenId:id}),category,name,nameZh,path,imagePath,...(extra ? {artRevision:localIcon ? candidate : toolArtRevision} : {})})
  }
  // Preserve the 95-entry legacy comparison. RC4 exports also include
  // the independent beverage, using the exact Farm token URI filename.
  if(out && c.Farm.interface.hasFunction('issueBeer')) {
    const path='metadata/Farm/'+padded(6100)+'.json'
    const imagePath='items/6100.svg'
    const base=new URL('../../../nft/ver-004/',import.meta.url)
    const doc=JSON.parse(readFileSync(new URL(path,base),'utf8'))
    const t=await game.assetTraits(addresses.Farm,6100)
    assert.equal(t.typeId,6100n)
    assert.equal(t.variant,100n)
    assert.equal(Number(t.category),7)
    assert.equal(doc.name,'Wheat Beer')
    files.set(path,bytes(doc))
    files.set(imagePath,readFileSync(new URL(imagePath,base)))
    index.entries.push({collection:'Farm',standard:'ERC-1155',tokenId:6100,category:'Product',
      name:doc.name,nameZh:'小麦啤酒',path,imagePath})
  }
  index.characterArtRevision=studio.characterArtRevision
  files.set('index.json',bytes(index))
  if (out) mkdirSync(out)
  for (const [rel,data] of files) {
    if (out) {
      mkdirSync(dirname(join(out,rel)),{recursive:true})
      writeFileSync(join(out,rel),data,{flag:'wx'})
    } else {
      const original=json(local('ver-003/nft',rel))
      // Preserve Ver. 003 art and all unchanged attributes. The current
      // properties are unique, and crop clocks use the deployment speed.
      if (rel==='index.json') {
        for(const entry of original.entries) if(['Houses','Farms'].includes(entry.collection)) entry.standard='ERC-721'
      } else if (/^metadata\/GenesisCharacters\//.test(rel)) {
        // No characters have been equipped yet in the initial release fixture.
        original.attributes.push(
          {trait_type:'Ever Equipped',value:'No'}, {trait_type:'Character Name',value:original.name},
          {trait_type:'Renamed',value:'No'}, {trait_type:'Name Status',value:'Unnamed'}, {trait_type:'Renames Remaining',value:1})
      } else if (/^metadata\/(Houses|Farms)\//.test(rel)) {
        const attrs=original.attributes
        const standard=attrs.findIndex(a=>a.trait_type==='Standard')
        attrs[standard].value='ERC-721'
        const design=Number(attrs.find(a=>a.trait_type==='Design ID').value)
        const cap=rel.includes('/Farms/') ? 13 : [24,12,3][design]
        attrs.splice(standard+1,0,{trait_type:'Supply cap',value:cap})
      }
      if (animals.has(rel)||seeds.has(rel)) {
        original.attributes.find(a=>a.trait_type==='Game speed').value=Number(speed)
        if(seeds.has(rel)){
          const repeat=[3006,3012,3013].includes(seeds.get(rel))
          const i=original.attributes.findIndex(a=>a.trait_type==='Time unit')
          original.attributes.splice(i,0,{trait_type:'Harvest limit',value:repeat?2:1},
            {trait_type:'Regrowth duration (bps)',value:repeat?12500:10000})
        }
      }
      const expected=animals.has(rel)?livestockSnapshot(original,animals.get(rel),basePlan,Boolean(c.RoundPolicy.maxLifespan))
        :seeds.has(rel)&&c.RoundPolicy.maxLifespan?lifespanSnapshot(original,seeds.get(rel),basePlan):original
      assert.deepEqual(expected,JSON.parse(data),rel)
    }
  }
}
