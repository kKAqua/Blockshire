import {
  Interface,
  parseUnits,
  formatUnits,
  parseEther,
  formatEther,
  getAddress,
  ZeroAddress,
  AbiCoder,
  keccak256,
} from 'ethers'
import {
  bonusFields,
  withTalents,
  allFields,
  effectIds,
  specialFields,
  specialRow,
  flatten,
  tagNames,
} from '../scripts/talents.mjs'
import { productPrices, toolPrices, limits, disposalFee } from '../scripts/economy-data.mjs?v=v3rc3'
// Require the new methods even if a stale RC2 bundle has the same 95 designs.
export function requireRc3Catalog(data) {
  const wildlife = new Interface(data?.abi?.Wildlife || [])
  if (!wildlife.hasFunction('disposalFee(uint8)') || !wildlife.hasFunction('clearDeadAnimalAt(uint8,uint8,uint256)') ||
      !data?.rows?.some(r => r.collection === 'Items' && Number(r.id) === 7006 && r.category === 'Sickle'))
    throw Error('合约或素材数据与 Ver. 003 RC3 不匹配，请重新加载管理台。')
}
export const groups = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', 'Farm', 'Items']
export const captions = ['角色', '房屋', '农场', '宠物', '生产物资', '道具']
export const kinds = [
  'Character',
  'House',
  'Farm',
  'Pet',
  'Seed',
  'Crop',
  'Livestock',
  'Product',
  'Fertilizer',
  'Item',
  'Feed',
  'Watering can',
  'Bucket',
  'Hoe',
  'Hammer',
  'Sickle',
]
export const kindNames = [
  '角色',
  '房屋',
  '农场',
  '宠物',
  '种子',
  '农作物',
  '牧场动物',
  '畜产品',
  '肥料',
  '自定义道具',
  '饲料',
  '水壶',
  '水桶',
  '锄头',
  '锤子',
  '镰刀',
]
export const npcActions = ['出售给玩家', '向玩家回购', '合成']
export const pauseModules = [
  [1, '钱包激活'],
  [2, '抽取、铸造与工具领取'],
  [3, '玩家市场'],
  [4, '官方商城与合成'],
  [5, '接受新任务'],
  [6, '野外侦察'],
]
export function validateNpc(name, art, categories, actions) {
  const bytes = (str) => new TextEncoder().encode(str).length
  if (!name.trim() || bytes(name) > 96) throw Error('NPC 名称必填，最多 96 个 UTF-8 字节')
  if (bytes(art) > 512) throw Error('素材标识最多 512 个 UTF-8 字节')
  decimal(categories, kindNames.length)
  decimal(actions, npcActions.length)
}
export const effects = [
  '作物生长',
  '首次浇水',
  '施肥效果',
  '海岸生长',
  '驯服概率',
  '宠物增幅',
  '热带生长',
  '幸运收获',
  '遭遇加成',
  '夜间生长',
  '花卉生长',
  '工具减损',
  '寒带生长',
]
export const races = [
  'Human',
  'Elf',
  'Drakari',
  'Lunari',
  'Flugel',
  'Vampire',
  'Dwarf',
  'Maridian',
  'Wildkin',
  'Floralis',
  'Automata',
  'Nivara',
  'Aetherborn',
]
export const managed = [0, 1, 2, 3, 9]
export const vaults = ['CharacterVault', 'HouseVault', 'FarmVault', 'PetVault', 'ItemVault']
export const collections = (c) => groups[c <= 3 ? c : c < 8 ? 4 : 5]
export const uid = (c, g, id) => [c, g, id].join('-')
export const identity = (r) => [r.c, r.g, r.id]
export const unique = (c) => c === 0 || c === 3
export const key = (r) =>
  keccak256(AbiCoder.defaultAbiCoder().encode(['uint8', 'uint32', 'uint256'], identity(r)))
export const zeros = () => Object.fromEntries(bonusFields.map((k) => [k, 0]))
export const decimal = (s, width = 256) => {
  if (!/^\d+$/.test(String(s)) || BigInt(s) >= 1n << BigInt(width)) throw Error('请填写范围内的非负整数')
  return String(BigInt(s))
}
export function seed(s, width = 128) {
  if (!/^\d+(\.\d{1,18})?$/.test(String(s))) throw Error('SEED 数量最多保留 18 位小数')
  return decimal(parseEther(String(s)), width)
}
export const units = (v) => formatEther(v ?? 0).replace(/\.0$/, '')
export const addr = (s) => {
  const a = getAddress(s)
  if (a === ZeroAddress) throw Error('不能使用零地址')
  return a
}
export const ll = (x) => String(x).toLowerCase()
export const readable = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2)
export const fields = {
  startBlock: '开始区块',
  endBlock: '截止区块',
  worldDay: '最低世界日索引',
  activationAgeBlocks: '已激活区块数',
  cooldown: '冷却区块数',
  characterGeneration: '已装配角色代数',
  houseGeneration: '已装配房屋代数',
  farmGeneration: '已装配农场代数',
  minHarvests: '本农场收获次数',
  minCropKinds: '在种种类数',
  minSeed: '最低 SEED 余额',
  minPets: '最低宠物数量',
  petToken: '指定宠物 Token ID',
  petGeneration: '指定宠物代数',
  item: '库存物品 ID',
  minUnits: '最低库存数量',
}
export const masks = {
  seasons: ['季节', '春', '夏', '秋', '冬'],
  daylight: ['昼夜', '白天', '夜晚'],
  climates: ['气候', '平原', '海岸', '高地'],
  weather: ['天气', '晴', '雨', '雷雨', '雪'],
  races: ['种族', ...races],
  phases: [
    '时段',
    ...Array.from({ length: 12 }, (_, i) => String((6 + i * 2) % 24).padStart(2, '0') + ':00'),
  ],
  plantedCrops: ['在种作物'],
  animals: ['牧场动物'],
}
export const emptyRules = () => ({
  ...Object.fromEntries([...Object.keys(fields), ...Object.keys(masks)].map((k) => [k, '0'])),
  inventory: ZeroAddress,
  afterRain: false,
})
export const emptyTerms = () => ({
  maxSupply: '0',
  perWallet: '0',
  enabled: false,
  frozen: false,
  sendSeedToPool: false,
})
export function design(c, g, id, base = zeros(), variant = 0, extra = {}) {
  let price = '1'
  if (c === 3 && g === 1) price = String([100, 500, 2000, 10000, 50000][(Number(id) - 1) % 5])
  return {
    c,
    g,
    id: String(id),
    collection: collections(c),
    key: uid(c, g, id),
    name: kinds[c] + ' #' + id,
    zh: kindNames[c] + ' #' + id,
    base: { ...Object.fromEntries(specialFields.map((k) => [k, 0])), ...base },
    variant,
    over: {},
    issued: '0',
    supply: '0',
    inventory: {},
    listed: {},
    terms: emptyTerms(),
    rules: emptyRules(),
    recipe: [],
    version: '0',
    price: {
      sale: seed(price),
      buyback: seed(price),
      enabled: false,
      dailyUnits: '0',
      dailyBudget: '0',
      version: '0',
    },
    ...extra,
  }
}
export function initial(data, p = data.plan) {
  const state = {
    rows: [],
    plan: p,
    editions: {},
    latest: {},
    race: {},
    rev: '0',
    totals: { wallets: '0', seed: '0', reserve: '0', USDT: '0', USDC: '0', treasury: '0' },
    history: [],
    budgets: {},
    uris: {},
    vaultBalances: {},
    quotes: { MockUSDC: '1000000', MockUSDT: '1000000' },
    day: 0,
  }
  for (const x of data.rows) {
    const c = kinds.indexOf(x.category),
      i = Number(x.id)
    if (c < 0) throw Error('未知的素材类别 ' + x.category)
    const r = design(
      c,
      1,
      i,
      [p.characters, p.houses, p.farms][c]?.[i] ?? { ...zeros(), growth: c === 3 ? p.petGrowth[i - 1] : 0 },
      c === 0 ? p.races[i] : c === 3 ? i : 0,
      { ...x, id: String(x.id) },
    )
    if (c < 4) Object.assign(r.base, flatten(p.special[specialRow(c, i)]))
    if (c === 2) r.climate = p.climates[i]
    if (c === 5 || c === 7) {
      const buyback = c === 5 ? p.crops[i - 4000].buyback : productPrices[i - 6000].buyback
      const { units, budget, dailyCategoryBudget } = limits[c]
      Object.assign(r.price, { sale: seed(2 * buyback), buyback: seed(buyback), enabled: true,
        dailyUnits: String(units), dailyBudget: seed(budget), version: '1' })
      state.budgets[c] = seed(dailyCategoryBudget)
    }
    if (c === 3) r.price.version = '1'
    if (c >= 11 && c <= 15) Object.assign(r.price, { sale: seed(toolPrices[i]), version: '1' })
    state.rows.push(r)
  }
  for (const c of managed) {
    state.latest[c] = 1
    const n = state.rows.filter((r) => (c === 9 ? r.collection === 'Items' : r.c === c)).length
    state.editions[c + '-1'] = { registered: n, quantity: n }
  }
  return state
}
export function current(s, r) {
  return { ...r.base, ...(r.c === 0 ? s.race[r.variant] : {}), ...r.over }
}
export function cap(r) {
  if (r.g > 1) return r.terms.maxSupply
  return String(r.c === 0 ? 1 : r.c === 1 ? [8, 4, 1][r.id] : r.c === 2 ? [5, 4, 4][r.id] : 0)
}
export function draftPreview(data) {
  const s = initial(data)
  s.speed = 10
  s.tick = '0'
  s.paused = Object.fromEntries(pauseModules.map(([id]) => [id, false]))
  s.npcs = [
    { id: 1, name: 'Tavern Maid', art: 'tavern-maid', categories: 1 << 7, actions: 3, enabled: true },
    { id: 2, name: 'Workshop Master', art: 'workshop-master', categories: 0xff00, actions: 7, enabled: true },
    { id: 3, name: 'Produce Vendor', art: 'produce-vendor', categories: 1 << 5, actions: 3, enabled: true },
  ]
  s.npcCount = s.npcs.length
  s.questBudget = {
    utcDay: String(Math.floor(Date.now() / 86400000)),
    globalLimit: seed(5000),
    walletLimit: seed(100),
    globalSpent: '0',
    walletSpent: '0',
  }
  s.totals = {
    wallets: '18',
    seed: seed(180000),
    reserve: seed(160000),
    USDT: '11',
    USDC: '7',
    treasury: seed(395),
  }
  // Clearly marked, in-memory sample balances. No wallet or account is implied.
  let pet = 1
  for (const r of s.rows) {
    const i = Number(r.id),
      n = [i < 9 ? 1 : 0, [5, 2, 1][i], [4, 3, 2][i], i % 3 === 0 ? 1 : 0][r.c] ?? ((i % 7) + 1) * 3
    r.issued = r.supply = String(n)
    if (n && r.c === 3) r.tokens = [String(pet++)]
    if (n && r.c === 0) r.tokens = [r.id]
  }
  s.vaultBalances.CharacterVault = seed(100)
  const house = s.rows.find((r) => r.key === '1-1-0')
  s.rows.find((r) => r.key === '5-1-4000').vaults = { FarmVault: { 4000: '2' } }
  house.inventory[0] = '2'
  house.listed[0] = '1'
  return s
}
export function validateTerms(r, t, rules, payment) {
  if (r.g < 2 || !managed.includes(r.c)) throw Error('该款按 Genesis 专属来源发行')
  if (r.terms.frozen && (!t.frozen || r.terms.maxSupply !== t.maxSupply)) throw Error('总量已永久冻结')
  if (BigInt(t.maxSupply) && BigInt(t.maxSupply) < BigInt(r.issued)) throw Error('上限低于累计发行量')
  if (
    +rules.minPets > 3 ||
    +rules.minCropKinds > 9 ||
    (+rules.petGeneration && !+rules.petToken) ||
    (BigInt(rules.endBlock) && BigInt(rules.endBlock) < BigInt(rules.startBlock))
  )
    throw Error('请检查触发条件范围')
  const seen = new Set()
  for (const x of payment) {
    const k = ll(x.asset) + '-' + x.id
    if (seen.has(k) || BigInt(x.amount) <= 0n || payment.length > 16)
      throw Error('配方最多 16 种，数量须为正且材料不可重复')
    seen.add(k)
  }
}
export function applyDemo(s, op) {
  const [a, b, c, d, e, f, g, h] = op.args
  const r = s.rows.find((x) => x.key === op.key)
  switch (op.method) {
    case 'setPaused':
      if (!Object.hasOwn(s.paused, a)) throw Error('无效的模块')
      s.paused[a] = b
      break
    case 'setBudgets':
      Object.assign(s.questBudget, { globalLimit: a, walletLimit: b })
      break
    case 'addNpc':
      validateNpc(a, b, c, d)
      s.npcs.push({ id: ++s.npcCount, name: a, art: b, categories: c, actions: d, enabled: true })
      break
    case 'removeNpc':
    case 'editNpc': {
      const i = s.npcs.findIndex((x) => x.id === a)
      if (i < 0) throw Error('此 NPC 已移除')
      if (op.method === 'removeNpc') s.npcs.splice(i, 1)
      else {
        validateNpc(b, c, d, e)
        s.npcs[i] = { id: a, name: b, art: c, categories: d, actions: e, enabled: f }
      }
      break
    }
    case 'setGeneration':
      s.latest[a] = Number(b)
      s.editions[a + '-' + b] = { quantity: 0, registered: 0 }
      break
    case 'setDesignCapacity':
      s.editions[a + '-' + s.latest[a]].quantity = String(b)
      break
    case 'registerItem':
    case 'registerCharacter':
    case 'registerPet':
    case 'registerPropertyWithBonuses':
      s.rows.push(op.row)
      s.editions[op.row.c + '-' + op.row.g].registered++
      break
    case 'configureChecked':
      Object.assign(r, { terms: d, rules: e, recipe: f, version: String(BigInt(r.version) + 1n) })
      break
    case 'editRaceChecked':
    case 'editDesignChecked': {
      const race = op.method === 'editRaceChecked',
        target = race ? (s.race[a] ??= {}) : r.over
      const k = allFields[effectIds.indexOf(Number(race ? b : d))]
      if (!k) throw Error('无效天赋')
      if (race ? d : f) target[k] = Number(race ? c : e)
      else delete target[k]
      s.rev = String(BigInt(s.rev) + 1n)
      break
    }
    case 'setBudgetChecked':
      s.budgets[a] = b
      break
    case 'setPriceChecked':
      r.price = {
        sale: d,
        buyback: e,
        enabled: f,
        dailyUnits: g,
        dailyBudget: h,
        version: String(BigInt(r.price.version) + 1n),
      }
      break
    case 'mintStock': {
      if (s.paused[2]) throw Error('本轮已暂停铸造')
      if (cap(r) !== '0' && BigInt(r.issued) >= BigInt(cap(r))) throw Error('已达累计上限')
      const token = r.c === 3 || (r.c === 0 && r.g > 1) ? String(100 + s.history.length) : r.id
      if (unique(r.c)) (r.tokens ??= []).push(token)
      r.issued = String(BigInt(r.issued) + 1n)
      r.supply = String(BigInt(r.supply) + 1n)
      r.inventory[token] = String(BigInt(r.inventory[token] || 0) + 1n)
      break
    }
    case 'listChecked':
      r.listed[b] = c
      break
    case 'setBaseURI':
      s.uris[op.collection] = b
      break
    case 'setPrice':
      s.quotes[op.token] = b
      break
    case 'withdraw': {
      const k = op.token === 'Seed' ? 'treasury' : op.token.slice(4),
        v = BigInt(c)
      if (k === 'treasury') s.totals[k] = String(BigInt(s.totals[k]) - v)
      else s.totals[k] = formatUnits(parseUnits(s.totals[k], 6) - v, 6)
      break
    }
    case 'forward': {
      if (op.token === 'Seed') {
        s.vaultBalances[op.target] = String(BigInt(s.vaultBalances[op.target] || 0) - BigInt(c))
        s.totals.reserve = String(BigInt(s.totals.reserve) + BigInt(c))
      } else {
        const vs = r.vaults[op.target]
        vs[b] = String(BigInt(vs[b]) - BigInt(c))
        r.inventory[b] = String(BigInt(r.inventory[b] || 0) + BigInt(c))
      }
      break
    }
    default:
      throw Error('沙盒暂不支持此操作')
  }
  s.history.unshift({
    cash: ['withdraw', 'forward'].includes(op.method),
    event: op.title,
    contract: op.target,
    detail: readable(op.diff),
    time: new Date().toLocaleTimeString(),
    key: op.key,
  })
}

// The plan schema changes with the ABI. Legacy deployments keep their fixed
// water budgets. A candidate draft must never silently absorb a legacy field.
export const fixedWaterDays = crop => Object.hasOwn(crop, 'waterDays')
export const climates = ['Plains', 'Coast', 'Highlands']
export function cropCare(crop, region) {
  const factor = crop[region.toLowerCase()]
  if (!factor) return null
  const duration = Math.ceil(crop.baseBlocks * factor / 10)
  return {duration, due:Math.ceil(duration / 4), damage:Math.ceil(duration / 2), death:Math.ceil(3 * duration / 4)}
}

// Match GenesisPlan.prepare before the ABI encoder checks fixed lengths and widths.
export function validatePlan(p, template) {
  function shape(x, t) {
    if (typeof t === 'number') {
      if (!Number.isSafeInteger(x) || x < 0) throw Error('初始配置只能使用非负整数')
      return
    }
    if (
      !x ||
      typeof x !== 'object' ||
      Array.isArray(x) !== Array.isArray(t) ||
      Object.keys(x).length !== Object.keys(t).length
    )
      throw Error('配置字段或数组长度不一致')
    for (const k of Object.keys(t)) shape(x[k], t[k])
  }
  const legacy = fixedWaterDays(template.crops[0])
  if (Array.isArray(p?.crops) && p.crops.some(c => !c || fixedWaterDays(c) !== legacy))
    throw Error('作物供水配置与当前合约版本不匹配。请从对应版本重新导出配置。')
  shape(p, template)
  const max = (x) => Math.max(x.plains, x.coast, x.highlands)
  if (p.races.some((i) => i >= 13) || p.climates.some((i) => i < 1 || i > 3))
    throw Error('种族或气候编号不在范围内')
  if (p.cropTags.some((v) => v > 7)) throw Error('作物标签超出范围')
  if (p.special.some((row) => row[1] > 10000 || row[5] > 10000 || row.some((x) => x > 65535)))
    throw Error('幸运收获和工具减损上限为 10000 基点，其他天赋上限为 65535 基点')
  p.crops.forEach((c, i) => {
    if (
      !c.baseBlocks ||
      c.seedCost < 5 ||
      !c.buyback ||
      !c.units ||
      (legacy && (!c.waterDays || 84 % c.waterDays)) ||
      !max(c) ||
      c.baseBlocks * max(c) > 19440000
    )
      throw Error('种子 #' + (3000 + i) + ' 请检查成本、产量、回购价、水量周期和气候时长')
  })
  p.breeds.forEach((b, i) => {
    const d = Math.ceil((b.blocks * max(b)) / 10)
    if (
      b.cost < 5 ||
      b.food >= 16 ||
      !b.amount ||
      !d ||
      !p.thirst[i] ||
      d * 3 * p.thirst[i] > 1036800
    )
      throw Error('动物 #' + (5000 + i) + ' 请检查成本、食物、气候周期、供水和生产周期')
  })
  if (p.fertilizerBps > 10000 || p.feedBps >= 10000 || p.wateringBps > 10000)
    throw Error('饲料加速须小于 100%，其他加速不超过 100%')
  for (const tool of [p.can, p.bucket])
    if (!tool.uses || !tool.costBps || tool.costBps > 10000 || (10800 * tool.costBps) % 10000)
      throw Error('请检查工具次数与取水比例，比例须为 25 基点的正整数倍')
}

export function pathOf(r, id) {
  return (
    'metadata/' +
    r.collection +
    '/' +
    (r.c === 3 ? r.g + '/' + r.id : r.c === 0 ? id : BigInt(r.id).toString(16).padStart(64, '0')) +
    '.json'
  )
}
export async function metadata(s, r, doc) {
  if (!doc)
    doc = r.metadata
      ? await fetch(r.metadata, { cache: 'no-store' }).then((x) => {
          if (!x.ok) throw Error('素材文件读取失败')
          return x.json()
        })
      : { name: r.name, attributes: [] }
  if (!Array.isArray(doc.attributes)) throw Error('缺少 attributes 数组')
  const prev = structuredClone(doc)
  const put = (k, v) => {
    const prior = doc.attributes.find((x) => x.trait_type === k)
    if (prior) prior.value = v
    else doc.attributes.push({ trait_type: k, value: v })
  }
  put('Generation', r.g === 1 ? 'Genesis' : String(r.g))
  put('Generation ID', r.g)
  put('Design ID', r.id)
  put('Category', kinds[r.c])
  put('Standard', unique(r.c) ? 'ERC-721' : 'ERC-1155')
  put(
    'Variant',
    String(
      r.c === 0 || r.c === 3
        ? r.variant
        : r.c === 1 || r.c === 2 || r.c === 9
          ? r.id
          : r.c >= 4 && r.c <= 7
            ? Number(r.id) % 1000
            : 0,
    ),
  )
  if (r.c === 0) put('Race', races[r.variant])
  if (r.c === 2) put('Climate', ['', 'Plains', 'Coast', 'Highlands'][r.climate])
  const p = s.plan,
    id = Number(r.id)
  if (r.c === 4 || r.c === 6) {
    const seed = r.c === 4,
      index = id % 1000,
      item = (seed ? p.crops : p.breeds)[index]
    // Preserve legacy keys, but identify the units for this round's clock.
    put('Time unit', 'Game tick (900 per day)')
    put('Game speed', s.speed ?? 10)
    put('Rain and thunderstorms', seed ? 'Automatic watering' : 'Automatic trough refill')
    put('Base duration (blocks)', seed ? item.baseBlocks : item.blocks)
    const regional = seed && !fixedWaterDays(item)
    if (seed) {
      // The imported metadata may have been produced by the other version.
      const stale = regional
        ? ['Water interval (blocks)']
        : ['Water capacity basis', ...climates.flatMap(region =>
            ['watering due', 'drought damage', 'withering'].map(k => region + ' ' + k + ' (ticks)'))]
      doc.attributes = doc.attributes.filter(a => !stale.includes(a.trait_type))
      put('Water capacity', regional ? Math.ceil(item.baseBlocks / 4) : 3628800)
      put('Water per block', regional ? 1 : 84 / item.waterDays)
      if (regional) put('Water capacity basis', 'Base duration before climate adjustment')
      else put('Water interval (blocks)', item.waterDays * 43200)
      put('Base harvest (units)', item.units)
    } else {
      put('Water capacity', 1036800)
      put('Water per block', p.thirst[index])
      put('Feed item ID', item.food + 4000)
      put('Feed units', item.amount)
      doc.attributes = doc.attributes.filter(a => a.trait_type !== 'Feed interval (blocks)')
      put('Care basis', 'Climate cycle before feed bonuses, from admission or last feeding')
    }
    for (const n of climates) {
      const factor = item[n.toLowerCase()]
      put(
        n + ' duration (blocks)',
        factor ? Math.ceil(((seed ? item.baseBlocks : item.blocks) * factor) / 10) : 'Unavailable',
      )
      if (!seed) {
        const cycle = Math.ceil(item.blocks * factor / 10)
        put(n + ' hunger (ticks)', cycle ? cycle * 2 : 'Unavailable')
        put(n + ' starvation (ticks)', cycle ? cycle * 3 : 'Unavailable')
      }
      if (regional) {
        const care = cropCare(item, n)
        put(n + ' watering due (ticks)', care?.due ?? 'Unavailable')
        put(n + ' drought damage (ticks)', care?.damage ?? 'Unavailable')
        put(n + ' withering (ticks)', care?.death ?? 'Unavailable')
      }
    }
    if (seed) {
      put('Harvest and cleanup tool', 'Sickle #7006')
      put('Sickle wear per plot', 1)
      put('Dead crop yield (units)', 0)
    } else {
      put('Dead animals', 'Occupy a slot until paid removal')
      put('Disposal fee (SEED)', disposalFee(item.cost))
    }
  }
  if (r.c === 8 || r.c === 10) put('Bonus (bps)', r.c === 8 ? p.fertilizerBps : p.feedBps)
  if (r.c === 11 || r.c === 12) {
    const tool = r.c === 11 ? p.can : p.bucket
    put('Well cost (bps)', tool.costBps)
    put('Uses per fill', tool.uses)
  }
  if (r.c >= 11 && r.c <= 15) {
    put('Durability', r.c === 14 ? 1 : 100)
    put('At zero durability', 'Burned')
    put('Free claims per wallet', 1)
    if (r.c === 13) put('Condition', 'Expand one plot with SEED and 5 to 55 durability')
    if (r.c === 14) put('Condition', 'Unlock one 3-slot pen with SEED and one hammer')
    if (r.c === 15) {
      put('Condition', 'Harvest mature crops or clear dead crops')
      put('Wear per harvested plot', 1)
      put('Clear dead crops', 'Sickle required')
      put('Wear per cleared plot', 1)
      put('Dead crop yield (units)', 0)
    }
  }
  if (r.c === 9) put('Mint route', 'MintController')
  if (r.c === 3) {
    const species = Number(r.variant)
    put('Species', 'M' + String(species).padStart(3, '0'))
    put('Origin', ['Plains', 'Coast', 'Highlands'][Math.floor((species - 1) / 5)])
    put('Rarity', ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'][(species - 1) % 5])
  }
  if (r.c === 4 || r.c === 5) put('Crop tags', tagNames(s.plan.cropTags[Number(r.id) % 1000]) || 'None')
  if (r.c < 4) doc = withTalents(doc, current(s, r), r.c === 3)
  const map = (d) => Object.fromEntries(d.attributes.map((x) => [x.trait_type, x.value]))
  const a = map(prev),
    b = map(doc),
    diff = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))
      .filter((k) => a[k] !== b[k])
      .map((k) => [k, a[k] ?? '—', b[k] ?? '—'])
  return { diff, doc }
}
