// Recompute the Ver. 004 default economy using Node only. No RPC, wallet or signing.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { cropPrices, productPrices, toolPrices, sickle, limits, animalLimits, disposalFee, cropWater } from './economy-data.mjs'

const text = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const json = file => JSON.parse(text(file))
const config = json('config/genesis.dashboard.json')
const example = json('config/genesis.example.json')
const catalog = json('admin/catalog.json').filter(([collection]) => collection === 'Farm')
const names = new Map(catalog.map(([, id,, name]) => [id, name]))
const zh = new Map(catalog.map(([, id,,, name]) => [id, name]))
const day = 900
const minutes = 30
const well = 10800
const trough = 1036800
import {createMarket,goodsIds,trade,mealQuote} from '../../../frontend/ver-005/game/monetary.mjs'
const launch=createMarket(null,0)
const initial=launch.supply
import {releaseDefaults} from './pilot-balance.mjs'
const plots=releaseDefaults.plotPrices
const wear=[5,10,15,20,25,30,40,55]
const pens=[120,800,2000]
const climates = ['plains', 'coast', 'highlands']
const sum = values => values.reduce((a, b) => a + b, 0)
const fmt = value => Number(value.toFixed(2)).toString()
const span = values => fmt(Math.min(...values)) + '–' + fmt(Math.max(...values))
const duration = (spec, zone) => Math.ceil((spec.blocks ?? spec.baseBlocks) * spec[zone] / 10)
const days = (spec, zone) => duration(spec, zone) / day
const { crops, breeds, thirst, can, bucket } = config
const cost = tool => well * tool.costBps / 10000
const taps = 4
const perCharge = cost(can) / can.uses
const evaporation = 8
const toolLife = 100
const cropTicks = (spec, zone) => Math.ceil(duration(spec, zone) * (10000 - config.wateringBps) / 10000)
const clock = ticks => {
  const seconds = Math.round(ticks * minutes * 60 / day)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
// Round up so a player matching the displayed percentage has enough water to feed.
const threshold = water => Math.ceil(water * 10000 / trough) / 100 + '%'
const wateringWear = taps * toolPrices[7002] / 100
// Every resolved plot consumes one point, even for a dead crop with no yield.
const sickleWear = toolPrices[sickle.id] / sickle.durability
const fees = breeds.map(b => disposalFee(b.cost))
const reserve = 55
const minimumRestart = crops[0].seedCost + toolPrices[7002] + toolPrices[sickle.id]
const emergencyFee = Math.max(...fees) * 9
const fullReplant = emergencyFee + minimumRestart + 8 * crops[0].seedCost
const herdRestock = Math.max(...breeds.map((b, i) => (b.cost + fees[i]) * 9))
const emergencyRows = [1, 3, 6, 9, 27].map(count => [
  count, count * fees[0], count * Math.max(...fees),
  minimumRestart + count * fees[0], minimumRestart + count * Math.max(...fees)
])
// The first tool is claimed. Charge the replacement at the next use, not at breakage.
const replacements = (uses, capacity) => Math.max(0, Math.ceil(uses / capacity) - 1)
assert.equal(sickleWear, 0.2)
assert.equal(9 * sickleWear, 1.8)
for (const invalid of [0, -1, 1.5, NaN, 65536, 20n * 10n ** 18n]) assert.throws(() => disposalFee(invalid), RangeError)
assert.deepEqual(fees, [2, 8, 5, 4, 2, 6, 7, 9, 7, 10, 10])
assert.deepEqual([5, 39, 40, 59, 60, 199, 200, 219, 220, 65535].map(disposalFee),
  [2, 2, 2, 2, 3, 9, 10, 10, 10, 10])
for (let cost = 5; cost <= 65535; cost++) {
  assert.equal(disposalFee(cost), Math.min(10, Math.max(2, Math.floor(cost * 5 / 100))))
}
assert.ok(reserve >= minimumRestart + fees[0])
assert.deepEqual([emergencyFee, minimumRestart + emergencyFee, fullReplant, herdRestock], [90, 135, 175, 2250])
assert.deepEqual([0, 1, 100, 101, 200, 201].map(n => replacements(n, sickle.durability)), [0, 0, 0, 1, 1, 2])

// Verify the initialized prices, limits and expansion ladders against Solidity.
// Normalize only insignificant whitespace, separators in numeric literals and integer casts.
function solidity(name) {
  return text('src/' + name + '.sol').replace(/(\d)_(?=\d)/g, '$1')
    .replace(/uint\d+\((\d+)\)/g, '$1').replace(/\s+/g, '')
}
const economy = solidity('Economy')
const shop = solidity('OfficialStore')
const assets = solidity('GenesisAssets')
const workshop = solidity('Workshop')
const balance = solidity('FarmBalance')
const board = solidity('NpcBoard')
const requireIncludes = (source, fragment) => assert.ok(source.includes(fragment), 'Check default ' + fragment)
for (const key of ['crops', 'breeds', 'thirst', 'can', 'bucket', 'feedBps', 'fertilizerBps', 'wateringBps']) {
  assert.deepEqual(config[key], example[key], 'Plans disagree at ' + key)
}
assert.equal(crops.length, 16)
assert.equal(breeds.length, 11)
assert.equal(thirst.length, 11)
assert.equal(cropWater.length, crops.length)
assert.ok(cropWater.every(n => Number.isInteger(n) && n >= 1 && n <= can.uses))
assert.equal(perCharge, 36)
assert.equal(Math.min(...thirst), thirst[5]) // Bees
assert.equal(Math.max(...thirst), thirst[1]) // Cows
assert.equal(thirst[1], thirst[7]) // Buffalo
assert.ok(thirst.every(rate => rate >= evaporation))
requireIncludes(balance, 'return(2500,5000,7500,plan.cropTags(id))')
// Pin the candidate to the per-breed launch defaults and the global unlock quote.
const care = { hunger: 9000, pause: 18000, critical: 540000, death: 1296000, capacity: 48 }
const unlockPrice = 80
const ticksPerMinute = day / minutes
const hour = 60 * ticksPerMinute
assert.deepEqual([care.hunger, care.pause, care.critical, care.death].map(t => t / hour), [5, 10, 300, 720])
const dayAway = 24 * hour
const animalLife = 6048000
const life = solidity('AnimalLife')
const farmRules = solidity('FarmRules')
requireIncludes(farmRules,'DAY_TICKS='+day)
// Preserve the weather engine's compact division by a literal. Check both uses against the calendar.
assert.equal(solidity('WeatherRules').split('farm.epochBlock())/'+day).length,3)
requireIncludes(farmRules,'ANIMAL_LIFETIME='+animalLife)
requireIncludes(farmRules,'CROP_LIFETIME=864000')
for(const owner of [life,solidity('Genesis')])requireIncludes(owner,'FarmRules.defaultLife(tokenId)')
for(const market of [life,solidity('Marketplace')])requireIncludes(market,'Economy.marketFee(')
requireIncludes(economy,'((paid/1e16)*rate+9999)/10000*1e16')
assert.equal(animalLife, 140 * dayAway)
assert.equal(care.hunger * care.capacity, 10 * dayAway)
assert.equal(care.critical, 300 * hour)
assert.equal(care.death, 30 * dayAway)
assert.ok(care.capacity >= 1 && care.capacity <= 144)
assert.ok(unlockPrice >= 1 && unlockPrice <= 65535)
requireIncludes(balance, 'return(' + [care.hunger, care.pause, care.critical, care.death, care.capacity] + ')')
// Clone state comes from initialize(), never the implementation's constructor.
const init = balance.match(/functioninitialize\([^{]+\{([^}]+)\}/)?.[1] ?? ''
for (const word of ['home=IFarmOwner(farm)', '_initReserve()', 'disposalBps=500', 'lowerFee=2', 'upperFee=10',
  'volume=FarmRules.TROUGH_CAPACITY', 'evaporation=' + evaporation, 'wellRecovery=FarmRules.REFILL_BLOCKS',
  'encounterRate=2000', 'starterCounts=StarterCounts(6,4,3)', 'plan=source']) requireIncludes(init, word)
const pack = (row, bytes) => '0x' + [...row].reverse().map(n => n.toString(16).padStart(2 * bytes, '0')).join('')
const rates = [[10000,0],[12000,0],[7000,500],[6000,800],[7500,300],[12000,0],[7500,0]]
requireIncludes(solidity('WeatherRules'), '0x'+BigInt(pack(rates.flat(),2)).toString(16) + ')>>(uint256(mode)<<5)')
requireIncludes(board, 'questScale=10000')
requireIncludes(solidity('Marketplace'), 'FEE_BPS=200')
requireIncludes(solidity('FarmBalance'), 'DEFAULT_WATER=hex"' + Buffer.from(cropWater).toString('hex') + '"')
assert.equal(10000 - config.wateringBps, 9000)
assert.equal(config.feedBps, 2000)
assert.equal(config.fertilizerBps, 2000)
assert.deepEqual(crops.map(c => c.buyback), cropPrices.map(p => p.buyback))
for (const entries of [cropPrices, productPrices]) {
  if (entries === productPrices) requireIncludes(economy, '[' + entries.map(p => p.buyback) + ']')
  else requireIncludes(shop,'_produce(Traits.Category.Crop,4000+i,value,5000,20000ether)')
  for (const { sale, buyback } of entries) assert.equal(sale, 2 * buyback)
}
requireIncludes(economy, '[' + Object.values(toolPrices) + ']')
const categories = solidity('Traits').match(/enumCategory\{([^}]+)\}/)[1].split(',')
assert.equal(categories[sickle.category], 'Sickle')
requireIncludes(assets, 'SICKLE_DURABILITY=' + sickle.durability)
requireIncludes(workshop, 'SICKLE=' + sickle.id)
requireIncludes(workshop, '_wear(player,SICKLE,balance.actionWear(SICKLE))')
requireIncludes(workshop, 'tools.wearTool(player,id,cost)')
requireIncludes(balance, 'if(points==0)points=1')
// Check the zero-yield path before Inventory's early return, and that only
// an explicit disposal pays the original quoted fee to the active shop pool.
const ranch = solidity('Ranch')
const home = solidity('Homestead')
requireIncludes(home, 'farmGoods.issue(msg.sender,4000+uint256(crop),units,Inventory.Route.Harvest)')
const roster = solidity('FarmRoster')
requireIncludes(roster, 'uint8privatetotal=3')
requireIncludes(roster, 'uint8privateperType=1')
requireIncludes(roster, 'if(crop==6||crop==12||crop==13)return(2,12500)')
requireIncludes(roster, 'IRosterPolicy(policy).releaseFarmAnimals(player)')
requireIncludes(solidity('Cropland'), 'if(!dead&&bed.harvestsLeft>1)')
requireIncludes(assets, '.spendSickle(player);}if(amount==0)return')
requireIncludes(ranch, 'balance.disposal(cost)*1ether')
requireIncludes(balance, 'fee=price*disposalBps/10000')
requireIncludes(balance, 'fee<lowerFee?lowerFee:fee>upperFee?upperFee:fee')
requireIncludes(ranch, 'if(expectedFee!=disposalFee(animal))revertInvalidAnimal();_pay(expectedFee)')
requireIncludes(ranch, 'safeTransferFrom(msg.sender,home.shop(),amount)')
requireIncludes(home, 'IProceeds(store).pool()')
requireIncludes(ranch, 'this.moveLivestock(msg.sender,slot,position,12,fed)')
requireIncludes(life, 'h.wildlife().disposalFee(a.breed)!=expectedFee')
requireIncludes(life, '_retire(id,msg.sender,expectedFee);h.currency().safeTransferFrom(msg.sender,h.shop(),expectedFee)')
requireIncludes(life, 'animalNFT.deliver(seller,msg.sender,id)')
requireIncludes(life, 'a.deceased=dead')
assert.ok(!life.slice(life.indexOf('functionbuyAnimal('),life.indexOf('contractAnimalNFT')).includes('_retire('))
requireIncludes(life, 'safeTransferFrom(msg.sender,h.shop(),fee)')
requireIncludes(balance, pack([...plots, ...pens], 2))
requireIncludes(balance, pack([...wear, 1, 1, 1], 1))
const monetary=solidity('MonetaryPolicy')
requireIncludes(board,'globalBudget='+releaseDefaults.questLimit+'ether')
requireIncludes(board,'walletBudget='+releaseDefaults.questWalletLimit+'ether')
requireIncludes(monetary,'kitchen=Recipe('+launch.kitchen+')')
requireIncludes(solidity('VillageEconomy'),'demandRules=DemandRules('+launch.demandRules+',1)')
assert.deepEqual(launch.demandRules,[releaseDefaults.stockBps,releaseDefaults.volumeBps])
assert.deepEqual(launch.kitchen,[3,2,1,releaseDefaults.milkOptional?0:1])
assert.deepEqual(launch.menu[4],[releaseDefaults.feastUnits,releaseDefaults.plan.effects,releaseDefaults.plan.seconds[4],1000])
const feast=mealQuote(launch,4,1)
assert.equal(feast.price,36.41)
requireIncludes(assets,'MAX_SUPPLY='+launch.cap+'ether')
requireIncludes(monetary,'seed.settleSupply('+initial+'ether,0)')
requireIncludes(monetary,'shares=['+launch.shares+']')
// Decode the contract's ordered 12/8/12-bit rows independently of the client.
const openingTable = /bytesmemoryopenings=((?:hex"[0-9a-fA-F]+")+);/.exec(monetary)
assert.ok(openingTable, 'Missing opening pool data in MonetaryPolicy')
const openingHex = openingTable[1].replaceAll('hex"', '').replaceAll('"', '')
assert.equal(goodsIds.length, 27)
assert.equal(openingHex.length, 8 * goodsIds.length, 'One 32-bit word per commodity')
for (const [i, id] of goodsIds.entries()) {
  const row = Number.parseInt(openingHex.slice(i * 8, i * 8 + 8), 16)
  const pool = launch.pools[id]
  assert.equal(row >>> 20, pool.stock, 'Opening stock for ' + id)
  assert.equal((row >>> 12) & 255, pool.reserve / pool.stock, 'Opening price for ' + id)
  assert.equal(row & 4095, pool.demand, 'Daily demand for ' + id)
}
for(const method of ['quote','allocate','dailyRelease'])requireIncludes(monetary,'Rules.'+method+'(')
for(const part of ['PaidDraw','Equipment','Admission','FarmBalance','GenesisAssets']){
  assert.doesNotMatch(solidity(part),/claimGrant|activateAtGrant|starterGrant|pendingGrant|equipGrant|FIXED_SUPPLY/)
}
requireIncludes(assets,'id=nextCharacter++')
requireIncludes(solidity('PaidDraw'),'starterPlanting')
requireIncludes(solidity('FeedReserve'),'feederPrice='+unlockPrice)
requireIncludes(solidity('FarmRules'), 'REFILL_BLOCKS=' + well)
requireIncludes(solidity('FarmRules'), 'TROUGH_CAPACITY=24*43200')
for (const [cat, type] of [[5, 'Crop'], [7, 'Product']]) {
  const terms = limits[cat]
  requireIncludes(shop, 'categoryBudget[Traits.Category.' + type + ']=' + terms.dailyCategoryBudget + 'ether')
  requireIncludes(shop, ',' + terms.units + ',' + terms.budget + 'ether)')
}
requireIncludes(shop, 'Price(2*amount,amount,units,budget,true,1)')
assert.deepEqual([cost(can), can.uses, cost(bucket), bucket.uses], [108, 3, 162, 1])

// Four equal seasons. Incorporate independent mortality before fractional yield rounding.
// Work in expected units, without counting player-specific bonuses or neglect.
function weather(zone, factor) {
  const rain = 0.20
  const storm = zone === 'highlands' ? 0 : 0.10 / 4
  const snow = zone === 'plains' ? 0.25 / 4 : zone === 'highlands' ? 0.30 : 0
  const hardy = zone === 'highlands' && factor === 8
  const snowDeath = hardy ? 0 : zone === 'plains' ? 0.08 : 0.03
  const snowYield = hardy ? 1.20 : zone === 'plains' ? 0.60 : 0.75
  const lost = 0.05 * storm + snowDeath * snow
  const yieldRate = (1 - rain - storm - snow) + 1.20 * rain +
    0.95 * 0.70 * storm + (1 - snowDeath) * snowYield * snow
  return { lost, yieldRate }
}
const details = (spec, evaluate) => climates.map(zone => spec[zone] ? evaluate(zone) : '—')
const cropRows = [], animalRows = [], livestockRows = [], secondHarvest = []
const irrigationRows = [], troughRows = [], fields = [], herds = []
const cropDays = [], animalDays = [], cropProfit = [], animalProfit = []
const extraHarvestCost = [], extraDisposalCost = [], dailyDisposal = [], dailyHarvestDelta = []
const plotNeeds = [], payback = [], purchasedMargins = [], refillPeriods = [], waterNeeds = []
for (const [i, c] of crops.entries()) {
  const gross = c.units * c.buyback
  assert.ok(c.seedCost >= 5 && gross > c.seedCost)
  const regional = details(c, zone => {
    const d = days(c, zone)
    const interval = Math.ceil(duration(c, zone) / 4)
    const ticks = cropTicks(c, zone)
    assert.ok((taps - 1) * interval < ticks && taps * interval >= ticks)
    fields.push({ zone, i, interval, ticks, demand: cropWater[i] })
    const { yieldRate, lost } = weather(zone, c[zone])
    // Expected value per planting, divided by expected growing time.
    // A lost first harvest ends the series. Only surviving plants can regrow.
    const repeat = [6, 12, 13].includes(i)
    const next = repeat ? Math.ceil(duration(c, zone) * 1.25) : 0
    const attempts = repeat ? 2 - lost : 1
    const elapsed = d + (1 - lost) * next / day
    assert.ok(duration(c, zone) + next < 864000)
    const cycleProfit = gross * yieldRate - wateringWear - sickleWear
    const profit = (cycleProfit * attempts - c.seedCost) / elapsed
    if (repeat) {
      const single = (cycleProfit - c.seedCost) / d
      secondHarvest.push([zh.get(4000 + i), ['平原','海岸','高地'][climates.indexOf(zone)], fmt(d),
        fmt(next / day), fmt(single), fmt(profit), fmt(100 * (profit / single - 1)) + '%'])
    }
    extraHarvestCost.push(lost * sickleWear)
    dailyHarvestDelta.push(lost * sickleWear / d)
    assert.ok(d >= 2 && d <= 32 && profit > 0, 'Crop ' + i + ' ' + zone)
    cropDays.push(d)
    cropProfit.push(profit)
    return fmt(d) + ' / ' + fmt(profit)
  })
  irrigationRows.push([zh.get(4000 + i), ['低', '中', '高'][cropWater[i] - 1], cropWater[i],
    perCharge * cropWater[i], taps * perCharge * cropWater[i],
    ...details(c, zone => clock(Math.ceil(duration(c, zone) / 4)))])
  cropRows.push([names.get(4000 + i), c.seedCost, c.units + ' × ' + c.buyback, gross - c.seedCost,
    ...regional])
}
for (const [i, b] of breeds.entries()) {
  const c = crops[b.food]
  const feed = c.buyback * b.amount
  const price = productPrices[i].buyback
  const margin = price - feed
  const rounds = Math.ceil(b.cost / margin)
  assert.ok(b.cost >= 5 && b.feedHours === 0 && b.amount > 0 && thirst[i] > 0 && margin > 0)
  assert.ok(rounds >= 6 && rounds <= 12)
  payback.push(rounds)
  purchasedMargins.push(price - 2 * feed)
  const needs = []
  const regional = details(b, zone => {
    assert.ok(c[zone] > 0, 'Cannot grow food for ' + i + ' in ' + zone)
    const ticks = duration(b, zone)
    const d = ticks / day
    assert.ok(ticks < care.hunger, 'Animal cycle reaches hunger ' + i + ' ' + zone)
    const water = ticks * 3 * thirst[i]
    const { lost, yieldRate } = weather(zone, b[zone])
    const cycles = Math.floor(trough / water)
    const bucketWear = toolPrices[7003] / (toolLife * 3 * cycles)
    const profit = (price * yieldRate - feed - (b.cost + fees[i]) * lost - bucketWear) / d
    herds.push({ zone, i, ticks, water, cycles })
    extraDisposalCost.push(fees[i] * lost)
    dailyDisposal.push(fees[i] * lost / d)
    const second = [6, 12, 13].includes(b.food) ? Math.ceil(duration(c, zone) * 1.25) : 0
    const need = 3 * b.amount * (duration(c, zone) + second) / (c.units * ticks * (second ? 2 : 1))
    assert.ok(d >= 2 && d <= 8 && profit > 0 && water * 5 <= trough * 4 && need <= 2,
      'Breed ' + i + ' ' + zone)
    needs.push(need)
    plotNeeds.push(need)
    animalDays.push(d)
    animalProfit.push(profit)
    waterNeeds.push(water)
    refillPeriods.push(cycles * d)
    return fmt(d) + ' / ' + fmt(profit)
  })
  const animal = names.get(5000 + i)
  troughRows.push([zh.get(5000 + i), thirst[i] * day, fmt(thirst[i] * day * 300 / trough) + '%',
    clock(trough / (3 * thirst[i])), ...details(b, zone => threshold(duration(b, zone) * 3 * thirst[i]))])
  animalRows.push([animal, b.cost, fees[i], b.amount + ' × ' + names.get(4000 + b.food),
    names.get(6000 + i) + ' × 1', price, margin, price - 2 * feed, rounds])
  livestockRows.push([animal, ...regional, fmt(Math.max(...needs)), thirst[i],
    fmt(trough / (3 * thirst[i] * day))])
}

assert.equal(cropProfit.length, 37)
assert.equal(animalProfit.length, 25)
assert.ok(Math.max(...waterNeeds) * 4 >= 3 * trough)
assert.ok(Math.max(...extraHarvestCost) <= 0.00181 && Math.max(...extraDisposalCost) <= 0.09)
// The three price references agree at launch. Compute in one step so an
// integer SEED threshold is never crossed by premature rounding.
const liveRows = [], firstLosses = [], cashOutRounds = []
const healthyBid = (cost, age) => Math.floor(cost * 5000 * (animalLife - age) / (10000 * animalLife))
for (const [i, b] of breeds.entries()) {
  const net = productPrices[i].buyback - b.amount * crops[b.food].buyback
  const start = healthyBid(b.cost, 0)
  const cases = herds.filter(h => h.i === i).map(({ ticks }) => {
    const loss = n => b.cost - n * net - healthyBid(b.cost, n * ticks)
    let rounds = 1
    while (loss(rounds) > 0 && rounds < 12) rounds++
    assert.ok(loss(1) > 0 && loss(rounds) <= 0 && rounds * ticks < animalLife)
    firstLosses.push(loss(1))
    cashOutRounds.push(rounds)
    return [loss(1), rounds]
  })
  for (const pair of cases) assert.deepEqual(pair, cases[0], 'Different exit figures by region for breed ' + i)
  liveRows.push([zh.get(5000 + i), ...cases[0], healthyBid(b.cost, animalLife / 2),
    Math.min(animalLimits.units, Math.floor(animalLimits.budget / start))])
}
assert.equal(firstLosses.length, 25)
assert.deepEqual([span(firstLosses), span(cashOutRounds)], ['17–91', '4–5'])
const precise = value => Number(value.toFixed(5))

// Check the NPC path as well as the store spread. Task payouts are whole SEED.
// Crafting may use either recipe, so compare to the cheaper alternative.
const deliverables = new Map()
for (const [base, table] of [[4000, cropPrices], [6000, productPrices]]) {
  table.forEach((entry, index) => deliverables.set(base + index, entry.buyback))
}
for (const [id, a, b] of [[7000, 6000, 6001], [7001, 4000, 4004]]) {
  const itemRules = solidity('ItemBalance')
  requireIncludes(workshop, 'amount=talents.materialCost(input)')
  requireIncludes(workshop, 'output=' + id)
  requireIncludes(itemRules, 'materialCost[' + a + ']=2')
  requireIncludes(itemRules, 'materialCost[' + b + ']=1')
  deliverables.set(id, Math.min(2 * deliverables.get(a), deliverables.get(b)))
}
const jobs = [...board.matchAll(/if\(item==([467]00\d)\)return\((\d+),(\d+)\)/g)]
assert.equal(jobs.length, 8)
requireIncludes(board, 'if(item==0)return(3,12)')
const tickets = [0,0,0,0,4000,4000,4000,6000,6000,7001,7001,7000,4001,4002,6001,4004]
requireIncludes(board, '0x'+BigInt(pack(tickets,2)).toString(16)+')>>(ticket<<4)')
requireIncludes(board, 'uint256whole=uint256(base)*questScale/10000')
requireIncludes(board, 't.reward=(whole==0?1:whole)*1ether')
for (const [, id, units, base] of jobs) {
  const value = deliverables.get(Number(id)) * Number(units)
  const reward = Number(base)
  assert.ok(reward > value && reward < 2 * value, 'Task imbalance ' + id)
}
const rows=goodsIds.map(id=>{
  const m=createMarket(null,0),p=m.pools[id],x=p.stock,y=p.reserve
  const q=trade(m,id,'sell',1)
  const b=trade(m,id,'buy',1)
  assert(q.total<b.total && p.stock===x && p.reserve>=y)
  return [id,zh.get(id),x,y,y/x,p.demand/100,q.total]
})
const liquidity=sum(rows.map(r=>r[3]))
assert.equal(liquidity,73000)
assert.equal(liquidity+launch.ops+launch.npc+launch.livestock+launch.events+launch.strategy,initial)
const starts=[0,7,2].map((i,k)=>{
  const m=createMarket(null,0),units=crops[i].units,id=4000+i
  const offers=Array.from({length:13},()=>trade(m,id,'sell',units).total)
  return [zh.get(id),[6,4,3][k],units,offers[0],offers[12]]
})
assert.equal(starts[0][3],15.8)
const fullBuild = sum(plots) + sum(pens) + toolPrices[7004] + 2 * toolPrices[7005]
assert.equal(sum(wear),200)
assert.equal(fullBuild,23350)

// Topping up a partially filled can replaces only the missing water. Simulate a
// complete 100-use tool to count leftover water discarded on its last use.
function canCost(demand) {
  let left = 0, draw = 0
  for (let use = 0; use < toolLife; use++) {
    if (left < demand) {
      draw += can.uses - left
      left = can.uses
    }
    left -= demand
  }
  return (draw * perCharge) / toolLife
}
assert.deepEqual([1, 2, 3].map(canCost), [36.72, 72.36, 108])
const fastest = Math.min(...fields.map(f => f.ticks)) / day
const dailyHarvests = 9 / fastest
const canDrain = Math.max(...fields.map(f => 9 * taps * day * canCost(f.demand) / f.ticks))
const bucketDrain = 3 * cost(bucket) / Math.min(...refillPeriods)
assert.ok(canDrain + bucketDrain <= day)

// A wallet has one well and one active watering-can charge, even with
// several farms. Combine operations by tick before drawing from either.
// Dry weather, full well, empty tools/troughs. Ignore transaction delays.
function dryYear(farms, plotCount = 9, penCount = 3) {
  const events = new Map(), end = 360 * day
  const at = tick => {
    if (!events.has(tick)) events.set(tick, { watering: [], buckets: 0 })
    return events.get(tick)
  }
  for (const [field, herd] of farms) {
    assert.equal(field.zone, herd.zone)
    const base = duration(crops[field.i], field.zone)
    const repeat = [6, 12, 13].includes(field.i)
    for (let start = 0, round = 0; start < end; round++) {
      const target = repeat && round % 2 ? Math.ceil(base * 1.25) : base
      const interval = Math.ceil(target / 4)
      const ticks = Math.ceil(target * (10000 - config.wateringBps) / 10000)
      assert.ok((taps - 1) * interval < ticks && taps * interval >= ticks)
      for (let j = 0; j < taps; j++) {
        const tick = start + j * interval
        if (tick < end) at(tick).watering.push(field.demand)
      }
      start += ticks
    }
    let level = 0
    for (let tick = 0; tick < end; tick += herd.ticks) {
      if (level < herd.water) {
        at(tick).buckets += penCount
        level = trough
      }
      level -= herd.water
    }
  }
  let balance = well, min = well, previous = 0, left = 0, uses = 0, total = 0, failure
  for (const [tick, batch] of [...events].sort((a, b) => a[0] - b[0])) {
    let draw = batch.buckets * cost(bucket)
    for (const demand of batch.watering) {
      for (let plot = 0; plot < plotCount; plot++) {
        if (left < demand) {
          draw += (can.uses - left) * perCharge
          left = can.uses
        }
        left -= demand
        if (++uses % toolLife === 0) left = 0
      }
    }
    total += draw
    balance = Math.min(well, balance + tick - previous) - draw
    if (balance < 0) failure ??= tick
    min = Math.min(min, balance)
    previous = tick
  }
  return { min, daily: total / 360, failure }
}
const scenarios = fields.flatMap(f => herds.filter(h => h.zone === f.zone).map(h => dryYear([[f, h]]).min))
const lowPoint = Math.min(...scenarios)
assert.ok(lowPoint >= 0)
const biggest = (list, zone, volume) => list.filter(e => e.zone === zone)
  .reduce((best, e) => volume(e) > volume(best) ? e : best)
const fast = climates.map(zone => [
  biggest(fields, zone, f => canCost(f.demand) / f.ticks),
  biggest(herds, zone, h => 1 / (h.cycles * h.ticks))
])
const long = climates.map((zone, i) => [
  fields.find(f => f.zone === zone && f.i === [15, 10, 14][i]), fast[i][1]
])
const plans = [
  ['平原满载', [fast[0]], 9, 3], ['海岸满载', [fast[1]], 9, 3], ['高地满载', [fast[2]], 9, 3],
  ['三场快收', fast, 9, 3], ['三场分配', fast, 3, 1], ['三场长周期', long, 9, 3]
]
const stress = plans.map(([, farms, plots, pens]) => dryYear(farms, plots, pens))
assert.ok(stress[3].failure > 0 && stress[3].daily > 2 * day)
assert.ok(stress.every((run, i) => i === 3 || (run.min >= 0 && run.daily < day)))
const waterRows = plans.map(([name, farms, plotCount, penCount], i) => {
  const { min, daily, failure } = stress[i]
  return [name, farms.map(([f, h]) => zh.get(4000 + f.i) + '和' + zh.get(5000 + h.i)).join('、'),
    plotCount * farms.length, penCount * farms.length, fmt(daily),
    failure == null ? '最低余 ' + min : '第 ' + (Math.floor(failure / day) + 1) + ' 天缺水']
})
const fullDayWheat = 13 * 9 * Math.floor(1440 / (minutes * fastest)) * crops[0].units
const wheatCap = Math.min(limits[5].units, Math.floor(limits[5].budget / crops[0].buyback))

const reserveMealValue=breeds[0].amount*crops[breeds[0].food].buyback
const chickenMargin=productPrices[0].buyback-reserveMealValue
const routeRepair=100
const buildWithFeeders=fullBuild+pens.length*unlockPrice+routeRepair
const tripleBuild=3*buildWithFeeders+2*(toolPrices[7004]+toolPrices[7005])
assert.equal(buildWithFeeders,23690)
assert.equal(tripleBuild,71470)
// Project a single occupied spot under the initial clock, without weather loss.
// Adoption starts the care clock. A meal resets it. Collection first settles the
// previous batch, then the same reserve is used at the idle interval.
function project(tick, { remaining, pending, lastFed = 0, end = animalLife }) {
  const interval = pending ? care.hunger : care.critical
  const eaten = Math.min(Math.floor((Math.min(tick, end - 1) - lastFed) / interval), remaining)
  lastFed += eaten * interval
  const elapsed = tick - lastFed
  const stage = tick >= end ? 4 : [care.hunger, care.pause, care.critical, care.death].filter(x => elapsed >= x).length
  return { pending, end, eaten, remaining: remaining - eaten, stage, lastFed, lost: pending && stage >= 2 }
}
for (let remaining = 0; remaining <= care.capacity; ++remaining) {
  for (const pending of [true, false]) {
    // Isolate the food inventory boundaries even for custom, longer lifetimes.
    const state = { remaining, pending, end: Infinity }
    const interval = pending ? care.hunger : care.critical
    const last = remaining * interval
    for (let i = 1; i <= remaining; ++i) {
      const at = project(i * interval, state)
      assert.equal(project(i * interval - 1, state).eaten, i - 1)
      assert.equal(at.eaten, i)
      assert.equal(at.stage, 0)
      assert.equal(at.lost, false)
      assert.equal(at.eaten + at.remaining, remaining)
    }
    for (const [i, t] of [care.hunger, care.pause, care.critical, care.death].entries()) {
      assert.equal(project(last + t - 1, state).stage, i)
      assert.equal(project(last + t, state).stage, i + 1)
    }
  }
}
const idleSpot = { remaining: care.capacity, pending: false }
const producingSpot = { remaining: care.capacity, pending: true }
const idleMeals = project(dayAway, idleSpot).eaten
const pendingMeals = project(dayAway, producingSpot).eaten
assert.deepEqual([idleMeals, pendingMeals], [0, 4])
for (const [hours, idleCount, pendingCount] of [[1, 0, 0], [5, 0, 1], [10, 0, 2], [24, 0, 4], [80, 0, 16], [240, 0, 48], [300, 1, 48], [720, 2, 48]]) {
  assert.equal(project(hours * hour, idleSpot).eaten, idleCount)
  assert.equal(project(hours * hour, producingSpot).eaten, pendingCount)
}
assert.equal(project(720 * hour, producingSpot).stage, 3)
assert.equal(project(1020 * hour - 1, { remaining: 1, pending: false }).stage, 3)
assert.equal(project(1020 * hour, { remaining: 1, pending: false }).stage, 4)
assert.equal(project(animalLife - 1, idleSpot).stage, 2)
assert.equal(project(animalLife, idleSpot).stage, 4)
assert.equal(project(animalLife, idleSpot).eaten, 11)
assert.equal(project(care.critical, { ...idleSpot, end: care.critical }).eaten, 0)
assert.equal(project(960 * hour, producingSpot).stage, 4)
// A chicken fed at noon and collected at 18:00 eats at 17:00. Its next
// automatic meal is 300 hours after its last meal.
const beforePickup = project(6 * hour, producingSpot)
assert.equal(beforePickup.lastFed, care.hunger)
const afterPickup = { ...beforePickup, pending: false }
assert.equal(project(care.hunger + care.critical - 1, afterPickup).eaten, 0)
const nextDay = project(care.hunger + care.critical, afterPickup)
assert.equal(nextDay.eaten, 1)
assert.equal(nextDay.remaining, care.capacity - 2)
assert.equal(project(care.pause, { pending: true, remaining: 0 }).lost, true)
assert.equal(project(care.pause, { pending: true, remaining: 1 }).stage, 1)
assert.equal(project(care.pause, { pending: true, remaining: 2 }).stage, 0)
assert.equal(project(6 * hour, { pending: true, remaining: 1 }).stage, 0)
const delayedEggMargin = chickenMargin - project(care.pause, producingSpot).eaten * reserveMealValue
assert.equal(delayedEggMargin, -2)
// Independent event simulation for the whole pen. Each spot has its own clock.
// A due time at or before the last settlement was already served or missed.
const intervalFor = a => a.pending ? care.hunger : care.critical
const flock = (n, pending) => Array.from({ length: n }, () => ({ lastFed: 0, pending }))
function settlePen(tick, { animals, remaining, cursor = 0, settledAt = 0, end = animalLife }) {
  assert.ok(tick >= settledAt && remaining >= 0 && remaining <= care.capacity)
  const positions = animals.map(a => a && { ...a })
  const due = positions.map(a => a && a.lastFed + intervalFor(a) > settledAt
    ? a.lastFed + intervalFor(a) : Infinity)
  const used = [0, 0, 0]
  while (remaining) {
    const next = Math.min(...due)
    if (next > tick || next >= end) break
    const group = [0, 1, 2].map(i => (cursor + i) % 3).filter(i => due[i] === next)
    const shortage = remaining < group.length
    for (const i of group.slice(0, remaining)) {
      positions[i].lastFed = next
      due[i] += intervalFor(positions[i])
      used[i]++
      remaining--
      if (shortage) cursor = (i + 1) % 3
    }
  }
  return { animals: positions, remaining, cursor, settledAt: tick, end, used }
}
const coverageRows = [1, 2, 3].map(n => {
  const rounds = care.capacity / n
  const full = pending => ({ animals: flock(n, pending), remaining: care.capacity })
  for (const pending of [true, false]) {
    const pen = { ...full(pending), end: Infinity } // test depletion apart from natural expiry
    const emptyAt = rounds * intervalFor(pen.animals[0])
    assert.equal(settlePen(emptyAt - 1, pen).remaining, n)
    const done = settlePen(emptyAt, pen)
    assert.equal(done.remaining, 0)
    assert.ok(done.animals.every(a => a.lastFed === emptyAt))
    assert.ok(done.used.slice(0, n).every(eaten => eaten === rounds))
    // Every possible initial fill, including a final partial simultaneous meal.
    for (let remaining = 0; remaining <= care.capacity; remaining++) {
      const end = settlePen(emptyAt, { ...pen, remaining })
      assert.equal(sum(end.used), remaining)
      assert.equal(end.remaining, 0)
      assert.equal(end.cursor, remaining % n)
      for (let i = 0; i < n; i++) {
        const expected = Math.floor(remaining / n) + Number(i < remaining % n)
        assert.equal(end.used[i], expected)
        if (n === 1) assert.equal(end.used[i], project(emptyAt, { remaining, pending, end: Infinity }).eaten)
      }
    }
  }
  const dayPending = sum(settlePen(dayAway, full(true)).used)
  const dayUsed = sum(settlePen(dayAway, full(false)).used)
  assert.equal(dayPending, 4 * n)
  assert.equal(dayUsed, 0)
  assert.equal(sum(settlePen(care.critical, full(false)).used), n)
  const expired = settlePen(animalLife, full(false))
  assert.equal(sum(expired.used), 11 * n)
  assert.equal(expired.remaining, care.capacity - 11 * n)
  assert.ok(expired.animals.every(a => a.lastFed === 3300 * hour))
  return [n, dayPending, rounds * care.hunger / hour + ' 小时', dayUsed, sum(expired.used), expired.remaining]
})
// Two chickens started ten minutes apart, one idle. Collection slows feeding
// from the last meal, even though both eggs are collected at the same time.
const mixed = settlePen(care.pause, {
  animals: [{ pending: true, lastFed: 0 }, { pending: true, lastFed: 10 * ticksPerMinute },
    { pending: false, lastFed: 0 }],
  remaining: care.capacity, settledAt: 10 * ticksPerMinute
})
assert.deepEqual(mixed.used, [2, 1, 0])
assert.equal(mixed.remaining, 45)
mixed.animals.forEach(a => { a.pending = false })
assert.deepEqual(settlePen(care.critical, mixed).used, [0, 0, 1])
assert.deepEqual(settlePen(care.critical + care.hunger + 10 * ticksPerMinute, mixed).used, [0, 1, 1])
assert.deepEqual(settlePen(care.critical + care.pause, mixed).used, [1, 1, 1])
// A shortage rotates priority only on ties. Later deposits do not backfill.
const firstTie = settlePen(care.hunger, { animals: flock(3, true), remaining: 2 })
assert.deepEqual(firstTie.used, [1, 1, 0])
assert.equal(firstTie.cursor, 2)
const topUp = settlePen(care.pause, { ...firstTie, remaining: 2 })
assert.deepEqual(topUp.used, [1, 1, 0])
assert.equal(topUp.cursor, 2)
const nextTie = settlePen(care.hunger, { animals: flock(3, true), remaining: 1, cursor: topUp.cursor })
assert.deepEqual(nextTie.used, [0, 0, 1])
assert.equal(nextTie.cursor, 0)
const staggered = settlePen(care.pause, {
  animals: [null, { pending: true, lastFed: 0 }, { pending: true, lastFed: 1 }],
  remaining: 1, cursor: 2, settledAt: 1
})
assert.deepEqual(staggered.used, [0, 1, 0])
assert.equal(staggered.cursor, 2)
const practicePen = settlePen(care.pause, { animals: flock(3, true), remaining: 6 })
assert.equal(practicePen.remaining, 0)
practicePen.animals.forEach(a => { a.pending = false })
assert.equal(settlePen(care.pause + dayAway, { ...practicePen, remaining: 6 }).remaining, 6)
assert.equal(settlePen(care.pause + care.critical, { ...practicePen, remaining: 6 }).remaining, 3)
const offlineRows = breeds.map((b, i) => {
  const cost = b.amount * crops[b.food].buyback
  const gross = productPrices[i].buyback
  const margin = gross - cost
  assert.ok(pendingMeals * cost > gross)
  assert.ok(14 * (margin - idleMeals * cost) > b.cost + fees[i])
  return [zh.get(5000 + i), b.amount + ' × ' + zh.get(4000 + b.food), cost * idleMeals,
    cost * pendingMeals, gross, Math.ceil(unlockPrice / (3 * margin))]
})

function table(columns, rows) {
  const line = row => '| ' + row.join(' | ') + ' |'
  return [line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n')
}
const report = `# BlockShire Ver. 004 Genesis 13 农牧经济测算

适用于默认测试服配置。所有价格以游戏内 SEED 计，时间以游戏日计。1× 时钟按区块时间戳每 2 秒推进 1 刻，900 刻为 1 个游戏日，合 30 分钟。标明分钟、小时或现实天数的地方均按 1× 换算。收益表按当地基础周期测算，未计人物、房屋、宠物、首浇和加速道具。供水表另列现实分秒与首浇后的压力测试。

## Genesis 13 开局

激活与首次装配发放的现金均为 0。每枚新角色首次装配取得一次绑定配给。按首个已配屋农场的地形直接扣减播种次数。7 个现实日内全部失收且没有成功收获，可补种一次。五种起步工具每钱包各领一次。建议初期留 55 SEED 周转，后期留 135。

${table(['作物','免费播种次数','晴天收获量','首笔税后实收','同量第 13 笔'],starts)}

## 委托、补池与盛宴

每个 UTC 日的委托上限为全服 ${releaseDefaults.questLimit} SEED、每钱包 ${releaseDefaults.questWalletLimit} SEED。六种原料交货委托在库存达到开池量的 ${100+releaseDefaults.stockBps/100}% 时暂停接新单。已接单按原条件交付。普通买卖合计达到开池实物的 ${releaseDefaults.volumeBps/100}% 且较小方向严格超过两向总量的 30%，日结暂停补池，需人工复核。

公共厨房按剩余原料配餐，牛奶可选。付费盛宴用 3 小麦、1 鸡蛋、1 草莓，增益持续 ${feast.seconds/3600} 小时。开池时取料 ${feast.cost.toFixed(2)} SEED，连同 10% 服务加价共 ${feast.price} SEED。价格随各商品池变化。

## 官方交易

开服共发行 ${initial} SEED，存量上限 ${launch.cap}。以下 27 个池合计 ${liquidity}，另有公共预算 2,000、战略储备 1,500、运营 500。每行试卖一份均从开池状态独立计算，已扣 1% 税，金额按分结算。

${table(['编号','品种','实物','配对 SEED','开池比价','村庄人均日需求','试卖 1 份'],rows)}

下文产出、饲料机会成本和收益比较沿用开池参考单价，供比较不同地形的生产效率。实际结算取交易池的整笔曲线报价。不能按表内单价批量卖出。财政、税费和发行详见[货币制度](MONETARY.zh-CN.md)。

## 作物

下表列出 ${cropDays.length} 个可种组合。地区列为**首茬基础天数 / 每块地每日预期净额**，横线代表不适生。晴天毛利只计首茬并扣一袋种子。日净额按全年天气估算，每次播种只扣一次种子费，每茬扣四次手浇的水壶摊销 ${fmt(wateringWear)} 和一格镰刀摊销 ${fmt(sickleWear)}（包括死亡清理），最后按预期占地天数折算。保守忽略首浇加速及雨天节省的耐久。

${table(['作物', '种子价', '份数 × 单价', '晴天毛利', '平原', '海岸', '高地'], cropRows)}

- 适地差异保留了换种的理由。平原小麦适合短时周转，四叶草适合长周期。海岸从甘蔗过渡到香蕉、椰子，高地可从土豆转到草莓、冰晶花。
- 晴天按当地基础周期的 1/4 安排补水。连续缺水达到 1/2 会受损，达到 3/4 会枯死。成熟后不再因缺水受损，但最晚须在播种后 864,000 刻（1× 为 20 个现实日）到达前收获。雨和雷暴持续补水，不能挽回之前的损伤。
- 肥料消耗 2 枚鸡蛋或 1 份牛奶，按回购价最低放弃 ${deliverables.get(7000)}。默认提前 20% 进度，主要适合高价值长周期作物。只为一茬小麦加速会入不敷出。

### 同一地块的第二次收获

默认草莓、蓝莓、蔓越莓首茬存活并收割后再生一次。第二茬用时为第一茬的 125%，向上取整到刻。两茬共用播种时确定的寿命截止刻。首茬天气致死时不再生。测算假定成熟即收、每茬天气独立，按首茬存活概率加权第二茬的产值、工具消耗和等待时间。单茬列假设每次收割后都重新播种，用于比较。

${table(['作物', '地区', '首茬天数', '再生天数', '单茬日净额', '两茬日净额', '变化'], secondHarvest)}

## 畜牧

自产毛利按晴天产值减去食物的回购价。外购毛利按商店有货且食物售价为回购两倍计算，尚未扣购兽、栏位和补水。回本轮数只按购买动物的成本除以自产毛利向上取整，未计交易费用、意外损失和停产。下表均按及时手动收取和喂食计算。开启自动喂食槽的费用和额外耗粮另列。

${table(['动物', '购入', '清理费', '每轮食物', '基准产物', '回购单价', '自产毛利', '外购毛利', '回本轮数'], animalRows)}

下表覆盖 ${animalDays.length} 个可养组合。地区列为**基础天数 / 每只每日预期净额**，已扣自产粮的机会成本、天气致死后选择销毁并重购的预期费用，以及晴天满栏同批补水的水桶耐久摊销。粮田列取所有可养地区中供应 3 只所需田数的最大值，按晴天不加速测算。每 tick 耗水为单只数值，满栏续航以连续晴天、不再加水计算。

${table(['动物', '平原', '海岸', '高地', '满栏粮田', '每 tick 耗水', '满栏续航天数'], livestockRows)}

- 照料时间从领养或最近一餐起算，出栏、换栏和交易不重置计时。默认 1× 下，5 小时饥饿、10 小时停产、300 小时濒死、720 小时饿死。11 个品种在 25 个可养组合中的最长基础生产周期为 4 小时，均早于饥饿门槛。平原鸡约 1 小时产蛋，晴天及时收取一般得到 1 枚。达到饥饿后待收产量期望值为 0.75 枚，停产后该轮归零。
- 动物自领养起最多存活 6,048,000 刻（1× 为 140 个现实日）。按每个现实日投喂一次并在 5 小时内及时收取，晴天自产粮按回购价计成本，前 14 轮扣购入并预留自愿清理费后每只结余 37–170 SEED。以上地区表的日净额只反映正常生产期，未摊销自然死亡后的换代成本。详见[寿命测算](LIFESPAN.zh-CN.md)。
- 额外加速饲料用 2 份小麦或 1 份玉米合成，最低放弃 ${deliverables.get(7001)}。仍要另交动物所需食物，只缩短 20% 的本轮生产时间。以晴天最高自产毛利 30 估算，节省的时间仅值约 6。更适合赶任务或调整天气窗口。
- 商店购入食物再饲养，单轮毛利为 ${span(purchasedMargins)}。猪会亏损。其余动物仍需占栏、投入本金和等待，并承担天气损失。官方回购的农作物和畜产品自动入库并按回购数量追加上架。挂牌成交款回流回购池，不冲减当日已用额度。

### 酒馆收购活体

取领养时牧场券价、现行牧场券价和商场同品种官价的最低值。按实际状态和恢复记录中较差的一档，健康、饥饿、停产、濒死依次乘 50%、35%、20%、5%，再乘剩余寿命占比，最后向下取整。死亡或不足 1 SEED 不收。补喂不直接提价，健康收取有产出的一轮最多恢复一档。详见[各档报价](LIVESTOCK.zh-CN.md#tavern)。

下表按晴天、领养后立即投喂、每轮及时收取并以官价卖出产物和健康个体计算。首轮亏损为购入加一餐自产粮价值，扣去产物收入和个体收购款。连续生产的回本轮数含最后一次卖出动物的收入，未计工具和建栏。逐一核对 ${firstLosses.length} 个适生组合，同品种跨地区结果一致。

${table(['品种', '首轮卖出亏损', '连续生产回本轮数', '半寿命健康价', '满寿命健康限收只数'], liveRows)}

平原鸡连续生产 4 轮约 4 小时，卖蛋扣粮余 24，再卖鸡得 22，扣购入 45 后余 1。频繁换鸡会消耗活体回购额度。每个 UTC 日每品种最多 ${animalLimits.units} 只且支出不超过 ${animalLimits.budget} SEED，分类 6 共享 ${animalLimits.dailyCategoryBudget} SEED。末列假设其他品种未占额度，实际还受可用余额限制。

<a id="feeder"></a>
## 自动喂食槽与离线成本

**解锁时机。** 每栏先建栏，再决定是否花 ${unlockPrice} SEED 安装自动喂食槽。费用计入国库收入，一次覆盖 3 个位置，不含食物。手动喂食无需解锁。请先通过卖货或委托积累余额，再按实际需求升级。


- 晴天一枚蛋回购 ${productPrices[0].buyback}，扣一份自产小麦的机会成本 ${reserveMealValue}，每只每轮毛利 ${chickenMargin}。解锁费相当于一只鸡 ${Math.ceil(unlockPrice / chickenMargin)} 轮、三只鸡同批 ${Math.ceil(unlockPrice / (3 * chickenMargin))} 轮毛利。**这仅衡量开支大小。** 自动进食不会多生产一枚蛋，手动养殖也能获得同样的正常产量。

### 满槽能供同栏动物吃多久？

一栏共用 **${care.capacity} 餐**，鸡每餐吃 1 份小麦，奶牛每餐吃 2 份玉米。鸡栏装满一槽需 48 份小麦，奶牛栏装满一槽需 96 份玉米。建议离开前先收取当轮产物。新一轮仍需手动投喂，不能靠储粮循环生产。

下表按 1×、同一时刻领养、满槽、没有补粮和天气损失计算。时间均为现实时间。生产后一直不收取，每 5 小时吃一餐，供餐时长算到最后一餐。空闲时每 300 小时吃一餐，24 小时回访不会多扣粮。一直空闲的动物在 140 天寿命内最多吃 11 餐，最后一餐在第 3300 小时，第 3360 小时自然死亡。粮尽后仍按最近一餐计算饿死时间。

${table(['同栏只数', '未收取 24 小时耗餐数', '一直未收取可供多久', '空闲 24 小时耗餐数', '空闲至寿终耗餐数', '寿终剩余餐数'], coverageRows)}

**同一栏也可以错开生产。** 第一只鸡从第 0 分钟开始生产，第二只从第 10 分钟开始，第三只从第 0 分钟领养后一直空闲。第 10 小时收取前，第一只在第 5、10 小时各吃一餐，第二只在第 5 小时 10 分吃了一餐，第三只还没吃。满槽剩 45 餐。此时收完两枚蛋，三只都空闲。下一次到期顺序为第 300 小时的第三只、第 305 小时 10 分的第二只、第 310 小时的第一只。

喂食槽按到期顺序分粮。三只同时到期却只剩两餐时，首次先给位置 1 和 2。下一次同时到期且粮不够时，从位置 3 开始轮转。错过的餐不会补发。储粮用完后，生产中已饥饿的动物先结算当轮，空闲已濒死的动物需手动喂食。详见[牧场照料](README.md#care)。

### 只养一只鸡，该存多少小麦？

**先看还有多久收蛋。** 按初始 1×，从手动喂食算起，在 5 小时内收蛋无需储粮。6 小时后收蛋存 1 份，正好 10 小时后收蛋存 2 份。若打算离开整天，建议先收蛋。从上次进食起算，空闲不足 300 小时无需储粮。放回背包后无法自动进食，饥饿和寿命仍计时。按晴天回购价，一枚蛋值 10 SEED，扣掉启动生产的 1 份小麦和另存且吃掉的 2 份，毛利已降至 ${delayedEggMargin} SEED。

假设一栏只养一只鸡。下面对比领养后始终空闲和启动生产后始终未收蛋的情况。两次均从满槽开始，天气未致死，期间没有再次投喂或收取。按现实时间计，恰好达到门槛时计入该餐。

| 经过时间 | 领养后一直空闲 | 启动生产后一直没收蛋 | 喂食槽对本轮产物的影响 |
| --- | --- | --- | --- |
| 1 小时 | 0 餐 | 0 餐 | 平原鸡可以正常收蛋 |
| 5 小时 | 0 餐 | 1 餐 | 储粮刚好能维持一轮足额产出 |
| 10 小时 | 0 餐 | 2 餐 | 多消耗价值 8 SEED 的小麦 |
| 24 小时 | 0 餐 | 4 餐 | 消耗的储粮已经超过一枚蛋的回购价 |
| 80 小时 | 0 餐 | 16 餐 | 多消耗价值 64 SEED 的小麦，超过一只鸡 45 的购价 |
| 240 小时 | 0 餐 | 48 餐 | 空闲时不扣粮。未收蛋时用完价值 192 SEED 的小麦，仍只有原来那一轮产物 |
| 300 小时 | 1 餐 | 48 餐 | 空闲时首次扣粮，价值 4 SEED。未收蛋时已断粮 60 小时，本轮产量归零 |
| 720 小时 | 2 餐 | 48 餐 | 没收蛋的鸡在第 240 小时吃完储粮，到第 720 小时已濒死，原来的蛋也已损失 |

**收蛋后自动节粮。** 假设手动喂鸡后第 5 小时自动吃掉一餐，第 6 小时收蛋。此后若一直空闲且仍有储粮，下一餐在第 305 小时。收取和存粮都不重置计时。喂食槽只消耗本栏的储粮，可一次取回整栏余粮。移出一只动物后，余粮留给同栏其他动物，清空最后一个位置时自动退还。

### 各品种离开一天的代价

下表按每栏仅养一只、从满槽开始计算。空闲和未收取两列为 **24 小时消耗食物的回购价值**。若全部从官方买粮且有货，按预设售价应再乘 2。未计启动生产已吃掉的一餐、解锁费、天气损失和网络费。末列为解锁费相当于三只同品种动物同时正常生产的晴天毛利轮数，向上取整。

${table(['品种', '每餐原料', '空闲 ' + idleMeals + ' 餐', '未收取 ' + pendingMeals + ' 餐', '每只一轮基准产值', '解锁费折合满栏轮数'], offlineRows)}

一栏只养一只时，全部 11 个品种整天不收取所消耗的食物价值都会超过一轮基准产值。换成同栏三只鸡，空闲 24 小时不消耗储粮，到 300 小时共吃 3 份小麦。三只都启动生产并一直不收蛋，80 小时就会吃完一整槽 48 份小麦。之后若不补粮，再过 5 小时开始减产，10 小时后这轮产量归零。自动喂食槽不补水，恢复生产前还需检查水位和背包食物。

## 死亡清理与周转金

- 作物死亡不产出。收割或清理一格都耗 1 点镰刀耐久。9 格全损需 9 点，折合 ${fmt(9 * sickleWear)} SEED。已有足够耐久时不扣现金，耐久不够且无备用镰刀时需要一次花 ${toolPrices[sickle.id]} 补购。
- 在栏动物死亡后停止饮水和进食，仍占原槽。可以出栏保留死亡状态的 ERC-721，也能出售。买家收到同一只已死亡的动物，无额外强制清理费。只有明确选择付费销毁才收清理费，每只按当前品种购价的 5% 向下取整，最低 2、最高 10 SEED，费用进入官方回购池。下表按自愿付费销毁测算。
- 卸下或转出农场会将动物全部移回原主钱包，已完成且仍有产量的畜产物归原主，未完成的当轮产物取消。清空最后一个位置时退回整栏余粮。出栏不重置年龄和饥饿计时。仅卸下人物或房屋不会强制出栏。


下表假设同时损失多只动物。复种列包括清完所有死畜、补一把水壶和镰刀、再买一粒小麦种子。保有其中一件工具就少留 20。种田可先于清栏恢复，资金紧张时先留足种田所需的 ${minimumRestart}。

${table(['死亡只数', '全是鸡的清理费', '最高清理费', '鸡群清理与复种', '最坏清理与复种'], emergencyRows)}

- 若计划销毁全部死亡动物，建议留出当前栏内动物清理费总和，再加 ${minimumRestart}。一栏 3 只鸡建议留 55，三栏 9 只高价动物留 ${minimumRestart + emergencyFee}，若同时重种 9 格小麦则留 ${fullReplant}。重建畜群另计。极端情况下 9 只驯鹿全部死亡，清理和重购需 ${herdRestock}，另备食物、工具及水。
- 按全年天气且照料及时，37 个作物组合每轮因死亡清理增加的耐久摊销最高 ${precise(Math.max(...extraHarvestCost))}，折合每天最高 ${precise(Math.max(...dailyHarvestDelta))}。25 个畜牧组合每轮预期清理费最高 ${precise(Math.max(...extraDisposalCost))}，折合每天最高 ${precise(Math.max(...dailyDisposal))}。此处只统计天气影响，未计自然到期、缺水、饥饿或离线造成的损失。
- 本次调整后，作物日净额为每格 ${span(cropProfit)}，动物为每只 ${span(animalProfit)}，以上组合在默认报价和足额成交下均保持正值。现金压力集中在多只同时死亡和工具同时损坏时。极端假设 13 个账号各清理 9 只最贵动物，回购池共增加 ${13 * emergencyFee}，约为初始池的 ${fmt(13 * emergencyFee * 100 / initial)}%，不能靠清理费持续补足回购资金。

## 解锁与供水

${table(['目标', 'SEED', '耐久'], [
  ...plots.map((cost, i) => ['地块 ' + (i + 2), cost, '锄头 ' + wear[i]]),
  ...pens.map((cost, i) => ['牧栏 ' + (i + 1) + '（3 槽）', cost, '锤子 1'])
])}

- 每块新农场初始 1 地、0 栏。开垦、牧栏和自动喂食槽随农场 NFT 保留。工坊可免费领取水壶、水桶、锄头、锤子、镰刀，每个账号每种限领一次。损坏或转出后依次花 ${Object.values(toolPrices).join('、')} 补购。9 地共花 ${sum(plots)}，耗尽两把 100 耐久的锄头。3 栏共花 ${sum(pens)}，每栏敲碎一把锤子。计入额外一把锄头和两把锤子，满扩建支出 ${fullBuild}。三栏自动喂食槽另需 ${pens.length * unlockPrice}，小计 ${buildWithFeeders-routeRepair}。加上修桥或修船 ${routeRepair}，合计 ${buildWithFeeders}。同一钱包三场满开含自动槽和修路共需 ${tripleBuild}，仅第一场可计入免费锄头与锤子。未计农场、房屋、动物取得成本和日常消耗。
- 镰刀（Sickle，NFT ${sickle.id}，类别 ${sickle.category}）有 ${sickle.durability} 点耐久。每格收割或死亡清理固定扣 1 点，产量多少不影响消耗。累计处理 100 格后，第 101 格需要另一把镰刀，工坊补购价 ${toolPrices[sickle.id]}。晴天 9 块小麦田按最快基础节奏每天收割 ${fmt(dailyHarvests)} 格，一把可用 ${fmt(sickle.durability / dailyHarvests)} 天，平均每天摊销 ${fmt(dailyHarvests * sickleWear)} SEED。

### 作物用水

井容量 ${well}，每游戏日恢复 ${day}，从空井到满井需要 ${well / day * minutes} 分钟。水壶装 ${can.uses} 份，每份用 ${perCharge} 井水。空壶装满用 ${cost(can)}，还剩 1 份时补满只取 ${2 * perCharge}。每浇 1 格扣 1 次标准耐久，和该格需要的份数无关。中档作物和低档作物搭配，一壶刚好各浇 1 格。

各地区列是**建议补水间隔（现实分:秒）**，按基础周期四分之一向上取整到游戏刻，再就近显示到秒。每轮按首浇加三次补水计，不含工具损坏时剩余的水。雨天和雷雨天无需手浇，雪天仍须照料。

${table(['作物', '档位', '每次份数', '每次井水', '每轮井水', '平原', '海岸', '高地'], irrigationRows)}

### 动物用水

每栏 3 个位置共享一个容量 ${trough} 的水槽。装一桶消耗 ${cost(bucket)} 井水，补任意未满的槽都要一桶。井水和水槽各自计量。活体按只持续饮水，最后一只停止饮水后改为每刻蒸发 ${evaporation}。雨或雷暴自动加满，不消耗耐久。水量不足时无法开始新一轮生产，不会按缺水时长直接判死。

每只日耗以槽内单位计，满栏按 3 只存活且连续晴天计算。地区列是**普通喂食时最低水位**，按满栏完整周期预留，即便栏里只有 1 只也要达到。百分比向上取至小数点后两位，实际水量随游戏刻扣减，喂食检查不会提前扣走整轮用水。加速饲料会按缩短后的周期检查。

${table(['动物', '每只日耗', '满栏日耗', '满槽续航（分:秒）', '平原', '海岸', '高地'], troughRows)}

- 普通喂食的最高要求为 ${Math.max(...waterNeeds)} 槽水，占满槽的 ${threshold(Math.max(...waterNeeds))}，低于 80%。喂食前应预留少量水量应对确认等待。满槽续航表示完全耗尽的时间，能开始下一轮生产的时间更短。
- 开栏前可先备好一桶水，等动物入栏时再加。喂食前如果已经足够本轮使用，就可以推迟补水。等到下雨可省掉一桶和 1 次水桶耐久。

### 连续晴天供水测试

- 按九块地同种、三栏同批共九只、无需等待收获或换工具计算。每轮首浇增加 10% 进度，不用肥料、加速饲料或额外属性。供水单独测试，食物与替换工具按备足处理。
- 在 ${cropDays.length} 种可种组合里，每日平均井水消耗最高为 ${fmt(canDrain)}。低、中、高档每把壶用完 ${toolLife} 点标准耐久共取 ${[1, 2, 3].map(k => Math.round(canCost(k) * toolLife)).join('、')} 井水，已计损坏时剩水损失。畜牧最短每 ${fmt(Math.min(...refillPeriods))} 天补满一次，三栏每天再取 ${fmt(bucketDrain)}。两个峰值相加为 ${fmt(canDrain + bucketDrain)}，低于每天恢复量 ${day}，平均余量 ${fmt(day - canDrain - bucketDrain)}。
- 从满井、空壶、三个空槽开始，逐次模拟同地形的 ${scenarios.length} 种作物与动物组合各 360 个连续晴天。每次取水前按实际间隔恢复并限制在满井容量，喂食不足才补满。全程最低余量为 ${lowPoint}，约占井容量 ${fmt(lowPoint * 100 / well)}%。频繁提前补槽或叠加生长加成可能超出该用量。

### 同一钱包同时经营三场

默认最多同时装配 3 个农场、每种 1 个。每场独立装配 1 间房屋，装配人物后才可管理。工具与井按钱包共享，每刻持续恢复，合计每游戏日回补 ${day}。卸下农场后已有作物仍按基础速度生长，缺水和寿命也继续计算。

下表把各场的取水与用壶顺序按游戏刻合并，模拟 360 个连续晴天。每栏均养满 3 只。短周期示例选各地区单位时间耗水最高的作物和畜群，长周期示例只改变作物。日均为按计划完成全部动作所需的井水，发生短缺的方案需要调整排程。最低余量只对未缺水方案列示。

${table(['方案', '作物和畜群', '总地块', '总栏数', '日均需水', '模拟结果'], waterRows)}

三场快收需要日恢复量的 ${fmt(stress[3].daily / day)} 倍，首次取水不足发生在第 ${stress[3].failure} 刻。三场各开 3 地 1 栏，或在 27 地同时换种长周期作物，都能在上述条件下持续生产。是否有足够的粮食、工具和回购额度仍须另算。

## 交易与资金核对

在 27 个池分别校验单份卖出与回购，往返不能获利。开池后现金按日归集，收入按市场、公共、战略、运营、销毁分为 75%、10%、5%、5%、5%。市场回流优先填补合格缺口，按全服活跃农场确定每日增发额度。已收税款与商品池本金分开核算。开服当日无新增，漏过的日期不补发。

## 复算

在 contracts/ver-004 下执行 node scripts/economy.mjs --check。用 node scripts/nine-plots.mjs release 复算 360 日经营与逐地 84 日回本情况，用 node scripts/season-play.mjs 24 release 复算 14 日分段经营。脚本核对合约与前端商品参数、双份创世配置、起步收获、生产用水、养殖和工具成本。测试不构成真实市场价格预测。
`
const dir = new URL('../../../docs/ver-004/', import.meta.url)
const dest = new URL('ECONOMY.zh-CN.md', dir)
if (process.argv.includes('--write')) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(dest, report)
}
if (process.argv.includes('--check')) assert.equal(readFileSync(dest, 'utf8'), report)
console.log(JSON.stringify({
  cropPairs: cropDays.length, animalPairs: animalDays.length,
  cropDays: span(cropDays), animalDays: span(animalDays),
  netPerPlotDay: span(cropProfit), netPerAnimalDay: span(animalProfit),
  maxTroughDemand: Math.max(...waterNeeds), dailyWater: canDrain + bucketDrain,
  dailyCan: canDrain, dailyBuckets: bucketDrain, tripleBuild,
  threeFarmWater: stress.slice(3).map(s => Number(fmt(s.daily))), firstShortageTick: stress[3].failure,
  dryScenarios: scenarios.length, minWell: lowPoint,
  initial, liquidity, starts, pools:rows.length,
  idleMeals, pendingMeals, sickleWear, disposalFees: fees, emergencyFee, fullBuild, tasks: jobs.length
}))
