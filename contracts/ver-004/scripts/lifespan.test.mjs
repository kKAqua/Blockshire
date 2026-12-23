import { createMarket } from '../../../frontend/ver-004/game/monetary.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cropPrices, productPrices, disposalFee, limits, animalLimits } from './economy-data.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const { crops, breeds, thirst } = JSON.parse(read('config/genesis.dashboard.json'))
const names = new Map(JSON.parse(read('admin/catalog.json'))
  .filter(([collection]) => collection === 'Farm').map(([, id, , , zh]) => [id, zh]))
const report = read('../../docs/ver-004/LIFESPAN.zh-CN.md').split(/\r?\n/)
const row = cells => assert.ok(report.includes('| ' + cells.join(' | ') + ' |'), 'Update row for ' + cells[0])
const zones = ['plains', 'coast', 'highlands']
const periods = spec => zones.map(zone => Math.ceil((spec.baseBlocks ?? spec.blocks) * spec[zone] / 10))
const range = values => [Math.min(...values), Math.max(...values)]
const cropLife = 864_000
const animalLife = 6_048_000
const minute = 60 / 2 // 1×, two seconds per tick
const hour = 60 * minute
const day = 24 * hour
const [hungry, stop, critical, death, capacity] = [9000, 18000, 540000, 1296000, 48]

test('default clocks in the bound round and standalone game agree with the care windows', () => {
  const normalized = file => read('src/' + file + '.sol').replace(/[\s_]/g, '')
  const defaults = normalized('FarmRules')
  assert.ok(defaults.includes('CROPLIFETIME=' + cropLife + ';'))
  assert.ok(defaults.includes('ANIMALLIFETIME=' + animalLife + ';'))
  assert.ok(defaults.includes('if(tokenId>=3000&&tokenId<=3015)returnCROPLIFETIME;'))
  assert.ok(defaults.includes('if(tokenId>=5000&&tokenId<=5010)returnANIMALLIFETIME;'))
  for (const file of ['AnimalLife', 'Genesis']) {
    assert.ok(normalized(file).includes('initial=FarmRules.defaultLife(tokenId);'), file)
  }
  const care = normalized('FarmBalance')
  assert.ok(care.includes('return(' + [hungry, stop, critical, death, capacity].join(',') + ')'))
  assert.ok(care.includes('return(2500,5000,7500,'))
  assert.deepEqual([animalLife / day, cropLife / hour], [140, 480])
  assert.deepEqual([animalLife, cropLife].map(t => 2 * t / 86400), [140, 20])
  assert.deepEqual([hungry / hour, stop / hour, critical / hour, death / hour], [5, 10, 300, 720])
  assert.equal(10 * day / hungry, capacity) // stocked, one animal, product left uncollected
})

test('16 crops, 37 climates, sunny yields and remaining harvest time counted from planting', () => {
  assert.equal(crops.length, 16)
  const durations = crops.flatMap(periods).filter(Boolean)
  assert.equal(durations.length, 37)
  assert.deepEqual(range(durations), [hour, 15 * hour])
  assert.equal(cropLife - Math.max(...durations), 465 * hour)
  assert.deepEqual(range(durations).map(t => [t / 4, t / 2, 3 * t / 4]),
    [[450, 900, 1350], [6750, 13500, 20250]])
  crops.forEach((crop, i) => {
    assert.equal(crop.buyback, cropPrices[i].buyback)
    row([names.get(4000 + i), ...periods(crop).map(t => t || '—'), crop.units,
      crop.units * crop.buyback - crop.seedCost])
  })
})

test('berry second cycles share the original planting deadline across all eight climates', () => {
  const roster = read('src/FarmRoster.sol').replace(/\s/g, '')
  assert.ok(roster.includes('if(crop==6||crop==12||crop==13)return(2,12500)'))
  const spans = [6, 12, 13].flatMap(i => periods(crops[i]).filter(Boolean).map(t =>
    t + Math.ceil(t * 12500 / 10000)))
  assert.equal(spans.length, 8)
  assert.deepEqual(range(spans), [12150, 37969])
  assert.ok(Math.max(...spans) < cropLife)
})

// One manual feed at adoption, immediate collection after each cycle, full
// reserve. A meal due at a manual feed is settled first. Expiry is exclusive.
function schedule(period, gap, interval = critical) {
  assert.ok(period < hungry && period <= gap && gap < death)
  let rounds = 0, extra = 0
  for (let start = 0; start + period < animalLife; start += gap) {
    rounds++
    const through = Math.min(start + gap, animalLife - 1)
    extra += Math.floor((through - start) / interval)
  }
  assert.ok(extra <= capacity)
  return [rounds, extra]
}

test('11 breeds, 25 climates, one daily product net of self-grown feed and final disposal', () => {
  assert.equal(breeds.length, 11)
  const durations = breeds.flatMap(periods).filter(Boolean)
  assert.equal(durations.length, 25)
  assert.deepEqual(range(durations), [hour, 4 * hour])
  const payback = [], timely = [], lifetime = [], delayed = []
  breeds.forEach((breed, i) => {
    const fee = disposalFee(breed.cost)
    const meal = crops[breed.food].buyback * breed.amount
    const price = productPrices[i].buyback
    const rounds = Math.ceil((breed.cost + fee) / (price - meal))
    const net = 14 * (price - meal) - breed.cost - fee
    const full = 140 * (price - meal) - breed.cost - fee
    const auto = 12 * (price - meal) - breed.cost - fee - 11 * meal
    for (const [index, period] of periods(breed).entries()) {
      if (!period) continue
      assert.ok(crops[breed.food][zones[index]] > 0)
      assert.deepEqual(schedule(period, day), [140, 0])
      assert.deepEqual(schedule(period, critical), [12, 11])
      assert.deepEqual(schedule(period, 10 * day), [14, 0])
    }
    payback.push(rounds)
    timely.push(net)
    lifetime.push(full)
    delayed.push(auto)
    row([names.get(5000 + i), breed.cost, fee, meal, price, rounds, net, full, auto])
  })
  assert.deepEqual(range(payback), [8, 9])
  assert.deepEqual(range(timely), [37, 170])
  assert.deepEqual(range(lifetime), [793, 3950])
  assert.deepEqual(range(delayed), [-124, -17])
})

test('continuous sunny production stops before expiry and can exceed the egg buyback cap', () => {
  const cycles = breed => Math.floor((animalLife - 1) / Math.min(...periods(breed).filter(Boolean)))
  assert.equal(cycles(breeds[0]), 3359)
  assert.equal(cycles(breeds[10]), 839)
  const eggs = 13 * 9 * day / periods(breeds[0])[0]
  assert.equal(eggs, 2808)
  const threeFarms = 13 * 9 * periods(breeds[0]).reduce((n, ticks) => n + Math.floor(day / ticks), 0)
  assert.equal(threeFarms, 7839)
  const { units, budget, dailyCategoryBudget } = limits[7]
  const price = productPrices[0].buyback
  const accepted = Math.min(units, Math.floor(Math.min(budget, dailyCategoryBudget) / price))
  assert.deepEqual([accepted, accepted * price, dailyCategoryBudget], [1200, 12000, 30000])
  assert.equal((100 * accepted / eggs).toFixed(2), '42.74')
  assert.equal((100 * accepted / threeFarms).toFixed(2), '15.31')
})

test('the consolidated care table matches every breed, meal, water rate and production time', () => {
  breeds.forEach((b,i) => {
    const type=5000+i
    row([names.get(type),type,b.amount+' × '+names.get(4000+b.food),thirst[i],
      ...periods(b).map(t=>t?t/minute:'—')])
  })
  assert.equal(1036800/(3*thirst[0])/minute,720)
  assert.equal(1036800/(3*thirst[1])/minute,288)
})

// Independent integer check against both published tables. Zero is a refusal.
function liveBid(prices, ticksLeft, state = 0, recovery = 0) {
  if (state === 4 || ticksLeft <= 0) return 0
  const rate = [5000, 3500, 2000, 500][Math.max(state, recovery)]
  return Number(BigInt(Math.min(...prices)) * BigInt(rate) * BigInt(ticksLeft) / (10000n * BigInt(animalLife)))
}

test('all 11 live bid ladders and 25 first-cycle exits match the published figures', () => {
  const ladder = read('../../docs/ver-004/LIVESTOCK.zh-CN.md').split(/\r?\n/)
  const exits = read('../../docs/ver-004/ECONOMY.zh-CN.md').split(/\r?\n/)
  const losses = [], rounds = []
  breeds.forEach((b, i) => {
    const prices = [b.cost, b.cost, b.cost]
    const name = names.get(5000 + i)
    const bids = [0, 1, 2, 3].map(stage => liveBid(prices, animalLife, stage))
    assert.ok(ladder.includes('| ' + [name, b.cost, ...bids, disposalFee(b.cost)].join(' | ') + ' |'), name)
    assert.equal(liveBid(prices, animalLife, 4), 0)
    assert.ok(bids[0] < b.cost)
    const margin = productPrices[i].buyback - crops[b.food].buyback * b.amount
    const half = liveBid(prices, animalLife / 2)
    const daily = Math.min(animalLimits.units, Math.floor(animalLimits.budget / bids[0]))
    for (const ticks of periods(b).filter(Boolean)) {
      const net = n => n * margin + liveBid(prices, animalLife - n * ticks) - b.cost
      const count = [4, 5].find(n => net(n) >= 0 && net(n - 1) < 0)
      assert.ok(count && net(1) < 0, name)
      const expected = [name, -net(1), count, half, daily]
      assert.ok(exits.includes('| ' + expected.join(' | ') + ' |'), name)
      losses.push(-net(1))
      rounds.push(count)
    }
  })
  assert.equal(losses.length, 25)
  assert.deepEqual(range(losses), [17, 91])
  assert.deepEqual(range(rounds), [4, 5])
})

test('live bids take the lowest price and worse stage, rounding only after life depreciation', () => {
  const left = animalLife * 4 / 5
  assert.equal(liveBid([165, 165, 165], left), 66) // rounding 82.5 first would incorrectly pay 65
  for (const prices of [[150, 165, 165], [165, 150, 165], [165, 165, 150]]) {
    assert.equal(liveBid(prices, left), 60)
  }
  const chicken = [45, 45, 45]
  assert.equal(liveBid(chicken, animalLife * 2 / 5, 3), 0)
  assert.equal(liveBid(chicken, 0), 0)
  assert.equal(liveBid(chicken, day), 0)
  assert.equal(liveBid(chicken, 10 * day), 1)
  assert.equal(liveBid(chicken, animalLife, 3, 0), 2)
  assert.equal(liveBid(chicken, animalLife, 0, 3), 2)
  // Healthy harvests recover one tier at a time. Time keeps advancing.
  const tick = periods(breeds[0])[0]
  assert.deepEqual([3, 2, 1, 0].map((stage, n) => liveBid(chicken, animalLife - critical - n * tick, 0, stage)),
    [2, 8, 14, 20])
})

test('live retirement has its own UTC budget, with no voucher purchase or claim on product reserves', () => {
  assert.deepEqual(animalLimits, { units: 1, budget: 120, dailyCategoryBudget: 120 })
  assert.equal(limits[6], undefined)
  const genesis = createMarket(undefined, 0)
  const pools = Object.values(genesis.pools)
  assert.equal(pools.length, 27)
  const paired = pools.reduce((sum, p) => sum + p.reserve, 0)
  assert.equal(paired, 73000)
  assert.equal(genesis.supply, 77000)
  const budgets = [genesis.npc, genesis.livestock, genesis.events]
  assert.deepEqual(budgets, [1400, 400, 200])
  assert.equal(budgets.reduce((sum, value) => sum + value), 2000)
  assert.equal(genesis.supply - paired - genesis.npc - genesis.livestock - genesis.events - genesis.strategy - genesis.ops, 0)
  assert.equal(genesis.cap - genesis.supply, 163000)
})
