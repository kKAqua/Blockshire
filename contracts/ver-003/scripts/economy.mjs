// Recompute the Ver.003 default economy using Node only. No RPC, wallet or signing.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { cropPrices, productPrices, toolPrices, sickle, limits, disposalFee } from './economy-data.mjs'

const text = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const json = file => JSON.parse(text(file))
const config = json('config/genesis.dashboard.json')
const example = json('config/genesis.example.json')
const names = new Map(json('admin/catalog.json').map(([, id,, name]) => [id, name]))
const day = 900
const minutes = 3
const well = 10800
const trough = 1036800
const initial = 160000
const grant = 1000
const plots = [550, 900, 1400, 2100, 3000, 4200, 5600, 7500]
const wear = [5, 10, 15, 20, 25, 30, 40, 55]
const pens = [350, 1200, 3200]
const climates = ['plains', 'coast', 'highlands']
const sum = values => values.reduce((a, b) => a + b, 0)
const fmt = value => Number(value.toFixed(2)).toString()
const span = values => fmt(Math.min(...values)) + '–' + fmt(Math.max(...values))
const duration = (spec, zone) => Math.ceil((spec.blocks ?? spec.baseBlocks) * spec[zone] / 10)
const days = (spec, zone) => duration(spec, zone) / day
const { crops, breeds, thirst, can, bucket } = config
const cost = tool => well * tool.costBps / 10000
const taps = 4
const wateringWear = taps * toolPrices[7002] / 100
// Every resolved plot consumes one point, even for a dead crop with no yield.
const sickleWear = toolPrices[sickle.id] / sickle.durability
const fees = breeds.map(b => disposalFee(b.cost))
const reserve = 50
const minimumRestart = crops[0].seedCost + toolPrices[7002] + toolPrices[sickle.id]
const emergencyFee = Math.max(...fees) * 9
const fullReplant = emergencyFee + minimumRestart + 8 * crops[0].seedCost
const herdRestock = Math.max(...breeds.map((b, i) => (b.cost + fees[i]) * 9))
const emergencyRows = [1, 3, 6, 9].map(count => [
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
const board = solidity('NpcBoard')
const requireIncludes = (source, fragment) => assert.ok(source.includes(fragment), 'Check default ' + fragment)
for (const key of ['crops', 'breeds', 'thirst', 'can', 'bucket', 'feedBps', 'fertilizerBps', 'wateringBps']) {
  assert.deepEqual(config[key], example[key], 'Plans disagree at ' + key)
}
assert.equal(crops.length, 16)
assert.equal(breeds.length, 11)
assert.equal(thirst.length, 11)
assert.equal(10000 - config.wateringBps, 9000)
assert.equal(config.feedBps, 2000)
assert.equal(config.fertilizerBps, 2000)
assert.deepEqual(crops.map(c => c.buyback), cropPrices.map(p => p.buyback))
for (const entries of [cropPrices, productPrices]) {
  requireIncludes(economy, '[' + entries.map(p => p.buyback) + ']')
  for (const { sale, buyback } of entries) assert.equal(sale, 2 * buyback)
}
requireIncludes(economy, '[' + Object.values(toolPrices) + ']')
const categories = solidity('Traits').match(/enumCategory\{([^}]+)\}/)[1].split(',')
assert.equal(categories[sickle.category], 'Sickle')
requireIncludes(assets, 'SICKLE_DURABILITY=' + sickle.durability)
requireIncludes(workshop, 'SICKLE=' + sickle.id)
requireIncludes(workshop, 'wearTool(player,SICKLE,1)')
// Check the zero-yield path before Inventory's early return, and that only
// an explicit disposal pays the original quoted fee to the active shop pool.
const ranch = solidity('Ranch')
const home = solidity('Homestead')
requireIncludes(home, '}farmGoods.issue(msg.sender,4000+uint256(bed.crop),units,Inventory.Route.Harvest)')
requireIncludes(assets, '.spendSickle(player);}if(amount==0)return')
requireIncludes(ranch, 'price=breeds[animal].cost')
requireIncludes(ranch, 'fee=price/20')
requireIncludes(ranch, '(fee<2?2:fee>10?10:fee)*1ether')
requireIncludes(ranch, 'if(expectedFee!=disposalFee(animal))revertInvalidAnimal();_pay(expectedFee)')
requireIncludes(ranch, 'safeTransferFrom(msg.sender,home.shop(),amount)')
requireIncludes(home, 'IProceeds(store).pool()')
assert.equal(ranch.split('_exit(slot,position,true)').length - 1, 1)
for (const row of [plots, wear, pens]) requireIncludes(workshop, '[' + row + ']')
requireIncludes(assets, '_mint(pool,' + initial + 'ether)')
requireIncludes(assets, 'STARTER_GRANT=' + grant + 'ether')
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
const cropRows = [], animalRows = [], livestockRows = []
const cropDays = [], animalDays = [], cropProfit = [], animalProfit = []
const extraHarvestCost = [], extraDisposalCost = [], dailyDisposal = [], dailyHarvestDelta = []
const plotNeeds = [], payback = [], purchasedMargins = [], refillPeriods = [], waterNeeds = []
for (const [i, c] of crops.entries()) {
  const gross = c.units * c.buyback
  assert.ok(c.seedCost >= 5 && gross > c.seedCost)
  const regional = details(c, zone => {
    const d = days(c, zone)
    const { yieldRate, lost } = weather(zone, c[zone])
    const profit = (gross * yieldRate - c.seedCost - wateringWear - sickleWear) / d
    extraHarvestCost.push(lost * sickleWear)
    dailyHarvestDelta.push(lost * sickleWear / d)
    assert.ok(d >= 2 && d <= 32 && profit > 0, 'Crop ' + i + ' ' + zone)
    cropDays.push(d)
    cropProfit.push(profit)
    return fmt(d) + ' / ' + fmt(profit)
  })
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
    const water = ticks * 3 * thirst[i]
    const { lost, yieldRate } = weather(zone, b[zone])
    const profit = (price * yieldRate - feed - (b.cost + fees[i]) * lost) / d
    extraDisposalCost.push(fees[i] * lost)
    dailyDisposal.push(fees[i] * lost / d)
    const need = 3 * b.amount * duration(c, zone) / (c.units * ticks)
    assert.ok(d >= 2 && d <= 8 && profit > 0 && water <= trough && need <= 2,
      'Breed ' + i + ' ' + zone)
    needs.push(need)
    plotNeeds.push(need)
    animalDays.push(d)
    animalProfit.push(profit)
    waterNeeds.push(water)
    refillPeriods.push(Math.floor(trough / water) * d)
    return fmt(d) + ' / ' + fmt(profit)
  })
  const animal = names.get(5000 + i)
  animalRows.push([animal, b.cost, fees[i], b.amount + ' × ' + names.get(4000 + b.food),
    names.get(6000 + i) + ' × 1', price, margin, price - 2 * feed, rounds])
  livestockRows.push([animal, ...regional, fmt(Math.max(...needs)), thirst[i],
    fmt(trough / (3 * thirst[i] * day))])
}

assert.equal(cropProfit.length, 37)
assert.equal(animalProfit.length, 25)
assert.ok(Math.max(...extraHarvestCost) <= 0.00181 && Math.max(...extraDisposalCost) <= 0.09)
const precise = value => Number(value.toFixed(5))

// Check the NPC path as well as the store spread. A ticket can add at most 0.99 SEED.
// Crafting may use either recipe, so compare to the cheaper alternative.
const deliverables = new Map()
for (const [base, table] of [[4000, cropPrices], [6000, productPrices]]) {
  table.forEach((entry, index) => deliverables.set(base + index, entry.buyback))
}
for (const [id, a, b] of [[7000, 6000, 6001], [7001, 4000, 4004]]) {
  requireIncludes(workshop, 'if(input==' + a + ')return(' + id + ',2)')
  requireIncludes(workshop, 'if(input==' + b + ')return(' + id + ',1)')
  deliverables.set(id, Math.min(2 * deliverables.get(a), deliverables.get(b)))
}
const jobs = [...board.matchAll(/return\(([467]00\d),(\d+),(\d+)\)/g)]
assert.equal(jobs.length, 8)
requireIncludes(board, 'difficulty*t.units*(ticket>=11?2:1)')
for (const [j, [, id, units, weight]] of jobs.entries()) {
  const value = deliverables.get(Number(id)) * Number(units)
  const reward = Number(weight) * Number(units) * (j >= 3 ? 2 : 1)
  assert.ok(reward > value && reward + 0.99 < 2 * value, 'Task imbalance ' + id)
}
const totalBudget = limits[5].dailyCategoryBudget + limits[7].dailyCategoryBudget
const beforeChicken = grant - plots[0] - pens[0] - 2 * crops[0].seedCost
const remaining = beforeChicken - breeds[0].cost
const fullBuild = sum(plots) + sum(pens) + toolPrices[7004] + 2 * toolPrices[7005]
assert.equal(sum(wear), 200)
assert.equal(fullBuild, 30280)
assert.ok(initial >= 2 * totalBudget && beforeChicken >= reserve && remaining >= minimumRestart)

// Dry steady state, full pens with simultaneous feeding and four manual waters.
// A broken 100-use can discards the other two uses in its last three-use fill.
const fastest = Math.min(...cropDays) * (1 - config.wateringBps / 10000)
const dailyHarvests = 9 / fastest
const canUses = dailyHarvests * taps
const canDrain = canUses * Math.ceil(100 / can.uses) * cost(can) / 100
const bucketDrain = 3 * cost(bucket) / Math.min(...refillPeriods)
assert.ok(canDrain + bucketDrain <= day)
const fullDayWheat = 13 * 9 * Math.floor(1440 / (minutes * fastest)) * crops[0].units
const wheatCap = Math.min(limits[5].units, Math.floor(limits[5].budget / crops[0].buyback))

// Starter cash flow. First crop finishes before the first chicken is placed.
// Each cycle lasts 2 days. Sell spare wheat and the previous cycle's egg.
// Keep enough SEED for three more seed packs, a sickle, a can and a chicken slot reset.
let n = 0, cash = beforeChicken
const wheatSold = 2 * crops[0].units - breeds[0].amount
while (cash < plots[1] + 3 * crops[0].seedCost + reserve) {
  n++
  if (n > 1) cash += productPrices[0].buyback - 2 * crops[0].seedCost
  for (const [id, uses, capacity] of [[7002, 2 * taps, 100], [sickle.id, 2, sickle.durability]]) {
    cash -= toolPrices[id] * (replacements(n * uses, capacity) - replacements((n - 1) * uses, capacity))
  }
  cash += wheatSold * crops[0].buyback
  if (n === 1) cash -= breeds[0].cost
  assert.ok(cash >= reserve)
  assert.ok(n < 100)
}
assert.ok(n * 2 <= sickle.durability, 'Revisit starter sickle reserve')
assert.ok(13 * n * wheatSold <= wheatCap && 13 * (n - 1) <= limits[7].units)


function table(columns, rows) {
  const line = row => '| ' + row.join(' | ') + ' |'
  return [line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n')
}
const report = `# BlockShire Ver.003 农牧经济测算

适用于默认测试服配置。所有价格以游戏内 SEED 计，时间以游戏日计。10× 时钟按区块时间戳每秒推进 5 刻，900 刻为 1 天，约合 3 分钟。下表时间均为当地基础周期，未计人物、房屋、宠物、浇水和加速道具。

## 先看开局

- 平原的第一轮可以先种小麦。种子花 5，晴天收 4 份，共能卖 16。基础周期 6 分钟，及时首次手浇可缩至约 5 分 24 秒。收成前先别把鸡放进栏，以免提早开始饥饿计时。
- 建议新手留 ${reserve} SEED 周转。用 ${grant} 中的 ${plots[0]} 开第二块地，${pens[0]} 开首栏，10 买两袋种子，先领齐五件免费工具。此时余 ${beforeChicken}。第一轮晴天收 8 份小麦，留 1 份当饲料，卖掉 ${wheatSold} 份后再花 ${breeds[0].cost} 买鸡，余 ${remaining + wheatSold * crops[0].buyback}。遇到歉收或额度用完，推迟买鸡。
- 平原连续晴天示例按每 2 天一轮、每地浇 4 次、首轮结束开始喂鸡。之后每轮卖 ${wheatSold} 份小麦和上轮的 1 枚蛋，补 2 袋种子。第 ${n} 轮结束时，约过去 ${n * 2 * minutes} 分钟。期间补购 ${replacements(n * 2 * taps, 100)} 把水壶，成功收割 ${n * 2} 格，首把镰刀还剩 ${sickle.durability - n * 2} 点耐久。手头可余 ${cash}，再花 ${plots[1]} 开第 3 块地，给三块地各补种一袋后还余 ${cash - plots[1] - 3 * crops[0].seedCost}。这个例子假定回购额度充足，未加任务奖励和交易等待时间。
- 普通天气下每只动物用自产粮，扣除本可卖粮的收入后，${span(payback)} 轮可覆盖购入成本。栏位另计。3 只同种动物合计需 ${span(plotNeeds)} 块田持续供粮，建栏前宜备足一轮库存。

## 作物

下表列出 ${cropDays.length} 个可种组合。地区列为**基础天数 / 每块地每日预期净额**，横线代表不适生。基准每轮毛利只扣种子。地区日净额按全年天气估算，先从每轮预期产值扣除种子、四次手浇的水壶摊销 ${fmt(wateringWear)} 和每格固定的镰刀摊销 ${fmt(sickleWear)}（包括死亡清理），再除以基础天数。保守忽略首浇加速及雨天节省的耐久。

${table(['作物', '种子价', '份数 × 单价', '晴天毛利', '平原', '海岸', '高地'], cropRows)}

- 适地差异保留了换种的理由。平原小麦适合短时周转，三叶草适合长周期。海岸从甘蔗过渡到香蕉、椰子，高地可从马铃薯转到草莓、霜花。
- 晴天按当地基础周期的 1/4 安排补水。连续缺水达到 1/2 会受损，达到 3/4 会枯死。成熟即锁定结果。雨和雷暴持续补水，不能挽回之前的损伤。
- 肥料消耗 2 枚鸡蛋或 1 份牛奶，按回购价最低放弃 ${deliverables.get(7000)}。默认提前 20% 进度，主要适合高价值长周期作物。只为一茬小麦加速会入不敷出。

## 畜牧

自产毛利按晴天产值减去食物的回购价。外购毛利按商店有货且食物售价为回购两倍计算，尚未扣购兽、栏位和补水。回本轮数按自产毛利向上取整，不计交易费用、意外损失和停产。

${table(['动物', '购入', '清理费', '每轮食物', '基准产物', '回购单价', '自产毛利', '外购毛利', '回本轮数'], animalRows)}

下表覆盖 ${animalDays.length} 个可养组合。地区列为**基础天数 / 每只每日预期净额**，已扣自产粮的机会成本和天气致死后的预期清理、重购费。粮田列取所有可养地区中供应 3 只所需田数的最大值，按晴天不加速测算。每 tick 耗水为单只数值，满栏续航以连续晴天、不再加水计算。

${table(['动物', '平原', '海岸', '高地', '满栏粮田', '每 tick 耗水', '满栏续航天数'], livestockRows)}

- 入栏或上次喂食后，经过当地基础周期的 2 倍进入饥饿，3 倍死亡。鸡在平原约 6 分钟产蛋、12 分钟饥饿、18 分钟死亡。待收产物不会暂停饥饿。长时间离线前宜先收获并取出动物。
- 额外加速饲料用 2 份小麦或 1 份玉米合成，最低放弃 ${deliverables.get(7001)}。仍要另交动物所需食物，只缩短 20% 的本轮生产时间。以晴天最高自产毛利 30 估算，节省的时间仅值约 6。更适合赶任务或调整天气窗口。
- 商店购入食物再饲养，单轮毛利为 ${span(purchasedMargins)}。猪会亏损。其余动物仍需占栏、投入本金和等待，并承担天气损失。合约回购的农畜品销毁，商店直售需要另有挂牌库存。

## 死亡清理与周转金

- 作物死亡不产出。收割或清理一格都耗 1 点镰刀耐久。9 格全损需 9 点，折合 ${fmt(9 * sickleWear)} SEED。已有足够耐久时不扣现金，耐久不够且无备用镰刀时需要一次花 ${toolPrices[sickle.id]} 补购。
- 动物死亡后停止饮水，仍占原槽。由玩家选中死亡槽位并确认清理，当次付费后释放该槽。其他槽位不受这笔清理交易影响。每只按品种基础购价的 5% 向下取整，最低 2、最高 10 SEED。费用流入官方回购池。清理不会返还动物、食物或产物，也不包含新动物。
- 若开局先买鸡，余 ${remaining}，一次鸡死亡清理需 ${fees[0]}，剩 ${remaining - fees[0]}。免费工具还在时足够补种。如果水壶和镰刀都丢失，既要清理鸡又要恢复一格小麦，至少要 ${minimumRestart + fees[0]}。这就是建议等首批麦子卖出再买鸡的原因。

下表假设同时损失多只动物。复种列包括清完所有死畜、补一把水壶和镰刀、再买一粒小麦种子。保有其中一件工具就少留 20。种田可先于清栏恢复，资金紧张时先留足种田所需的 ${minimumRestart}。

${table(['死亡只数', '全是鸡的清理费', '最高清理费', '鸡群清理与复种', '最坏清理与复种'], emergencyRows)}

- 平时建议留出当前栏内动物清理费总和，再加 ${minimumRestart}。一栏 3 只鸡建议留 55，三栏 9 只高价动物留 ${minimumRestart + emergencyFee}，若同时重种 9 格小麦则留 ${fullReplant}。重建畜群另计。极端情况下 9 只驯鹿全部死亡，清理和重购需 ${herdRestock}，另备食物、工具及水。
- 按全年天气且照料及时，37 个作物组合每轮因死亡清理增加的耐久摊销最高 ${precise(Math.max(...extraHarvestCost))}，折合每天最高 ${precise(Math.max(...dailyHarvestDelta))}。25 个畜牧组合每轮预期清理费最高 ${precise(Math.max(...extraDisposalCost))}，折合每天最高 ${precise(Math.max(...dailyDisposal))}。期望值不包含缺水、饥饿或离线造成的损失。
- 本次调整后，作物日净额为每格 ${span(cropProfit)}，动物为每只 ${span(animalProfit)}，以上组合在默认报价和足额成交下均保持正值。现金压力集中在多只同时死亡和工具同时损坏时。极端假设 13 个账号各清理 9 只最贵动物，回购池共增加 ${13 * emergencyFee}，约为初始池的 ${fmt(13 * emergencyFee * 100 / initial)}%，不能靠清理费持续补足回购资金。

## 解锁与供水

${table(['目标', 'SEED', '耐久'], [
  ...plots.map((cost, i) => ['地块 ' + (i + 2), cost, '锄头 ' + wear[i]]),
  ...pens.map((cost, i) => ['牧栏 ' + (i + 1) + '（3 槽）', cost, '锤子 1'])
])}

- 每个账号初始 1 地、0 栏。工坊可免费领取水壶、水桶、锄头、锤子、镰刀，每个账号每种限领一次。损坏或转出后依次花 ${Object.values(toolPrices).join('、')} 补购。9 地共花 ${sum(plots)}，耗尽两把 100 耐久的锄头。3 栏共花 ${sum(pens)}，每栏敲碎一把锤子。计入额外一把锄头和两把锤子，满扩建支出 ${fullBuild}。
- 镰刀（Sickle，NFT ${sickle.id}，类别 ${sickle.category}）有 ${sickle.durability} 点耐久。每格收割或死亡清理固定扣 1 点，产量多少不影响消耗。累计处理 100 格后，第 101 格需要另一把镰刀，工坊补购价 ${toolPrices[sickle.id]}。晴天 9 块小麦田按最快基础节奏每天收割 ${fmt(dailyHarvests)} 格，一把可用 ${fmt(sickle.durability / dailyHarvests)} 天，平均每天摊销 ${fmt(dailyHarvests * sickleWear)} SEED。
- 井容量 ${well}，每游戏日恢复 ${day}。一壶取 ${cost(can)}，能浇 ${can.uses} 次。一桶取 ${cost(bucket)}，一次加满一栏。满槽 ${trough}，最耗水的一轮满栏需求 ${Math.max(...waterNeeds)}，允许所有可养组合开工。空栏每 tick 蒸发 42，雨或雷暴自动加满。
- 持续晴天压力测试将两个最重的负载叠加。9 块最短周期小麦首浇加速后每 ${fastest} 天手浇四次，每把水壶 100 次需装水 34 次，平均每天用水 ${fmt(canDrain)}。3 栏同时按最短 ${fmt(Math.min(...refillPeriods))} 天补满一次，每天再用 ${fmt(bucketDrain)}，合计 ${fmt(canDrain + bucketDrain)}，低于 ${day}。若频繁补未空的水槽或叠加其他提速效果，仍可能暂时用尽井水。水桶每 100 次更换一次，按最频繁补水计全场每日摊销约 ${fmt(bucketDrain / cost(bucket) * toolPrices[7003] / 100)}。

## 天气与现金流

按四季等长、成熟日均匀分布估算。雨占 20%，产量乘 1.2。平原、海岸夏季雷暴占 10%，死亡率 5%，存活产量乘 0.7。平原冬季雪占 25%，死亡率 8%，存活产量乘 0.6。高地全年雪占 30%，适生系数为 8 的品种产量乘 1.2，其余死亡率 3%，存活产量乘 0.75。天气死亡时本轮产量为零。恢复同等畜牧产能需清理原槽并补购动物。合约对非整数产量按余数概率进位。受损或饥饿乘 0.75，不计入正常经营表。

- 官方回购池初始化 ${initial}。种子、动物、开拓、工具、动物清理和购买挂牌商品的款项回流池中。作物每个 UTC 日全服限 ${limits[5].dailyCategoryBudget}，每种同时限 ${limits[5].units} 件和 ${limits[5].budget}。畜产全服限 ${limits[7].dailyCategoryBudget}，每种同时限 ${limits[7].units} 件和 ${limits[7].budget}。日额度于 UTC 零点重置，池余额不会自动恢复。无回流且每天付满时，初始池能支付 ${initial / totalBudget} 个整日的最高额度。
- 13 人都按上述开局推进到第 3 块地，同日需卖 ${13 * n * wheatSold} 份麦和 ${13 * (n - 1)} 枚蛋，低于单品及品类上限。若 13 人全开 9 块地、晴天首浇后全天无间断单种小麦，约有 ${fullDayWheat} 份产量，当日官方最多接收 ${wheatCap} 份，约占 ${fmt(wheatCap * 100 / fullDayWheat)}%。满级农场需要分散品种、留粮养殖或进行玩家交易。表中按回购价估值的利润只在成交时兑现。
- 8 类交付任务逐一核对材料成本，包括两条合成路线。奖励计入最高 0.99 浮动后仍低于从官方买齐原料的最低成本，且高于按回购价直接出售自产材料。任务奖励单独铸造，默认每个 UTC 日限每人 100、全服 5000，不能替代回购池。

## 复算

在 contracts/ver-003 下运行 \`node scripts/economy.mjs --check\` 校验双份默认配置、价格、任务、扩建、供水、清理费及本表。调整默认值后运行 \`node scripts/economy.mjs --write\` 更新报告。只依赖 Node.js，不连接钱包。部署后管理员调整价格、预算或角色加成时，应按线上实际条件重新测算。
`
const dir = new URL('../../../docs/ver-003/', import.meta.url)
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
  starterRemaining: remaining, plotThreeCycle: n, sickleWear, disposalFees: fees, emergencyFee, fullBuild, tasks: jobs.length
}))

