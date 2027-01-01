import {demoFiscal} from './fiscal.mjs'
import {caps,starterDefaults,demoDraw} from './draw.mjs'
import {farmLimits,farmName,regrowthDefaults,regrowthArgs} from './farm-roster.mjs'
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
  petBase, bonusFields,
  withTalents,
  allFields,
  effectIds,
  specialFields,
  specialRow,
  flatten,
  tagNames,
} from '../scripts/talents.mjs?v=tv1'
import { deceasedAnimal,basePalette,unpackPalette,automaticFeeding, worldDefaults, worldRules, applyWorld, revisionFor, cleanupFee, scale, tiers, initialAnimalCare, longestCycle, lifespanTrait, voucherRoute, legacyAnimalRoute, voucherTraits } from './world.mjs?v=animals1'
import { productPrices, toolPrices, limits, cropWater } from '../scripts/economy-data.mjs?v=v4rc7'
import { initialSpawnRule, spawnChange, spawnTuple, petTraits } from './spawn.mjs?v=pet5'
// The same designs are shared across releases. Check the new care inputs and output widths too.
export function requireReleaseCatalog(data) {
  const images=new Interface(data?.abi?.Genesis||[])
  if(!images.hasFunction('setImageURI(address,uint256,string)')||!images.hasFunction('imageURI(address,uint256)')||!images.hasEvent('ImageChanged(address,uint256,string)'))
    throw Error('Ver. 005 合约数据缺少单件图片接口')
  const interfaces = new Map()
  for(const x of worldRules) {
    if(!interfaces.has(x.target)) interfaces.set(x.target,new Interface(data?.abi?.[x.target] || []))
    const abi=interfaces.get(x.target)
    if (x.getter==='maxLifespan') {
      if (x.params[0]!==3000) continue
      const event=abi.getEvent('MaxLifespanChanged')
      if (!event && ![x.method,x.revision,x.getter].some(f=>abi.hasFunction(f))) continue
      if (!abi.hasFunction('setMaxLifespan(uint256,uint32,uint64)') ||
          abi.getFunction('maxLifespan(uint256)')?.outputs.map(v=>v.type).join(',')!=='uint32' ||
          abi.getFunction('lifespanRevision()')?.outputs.map(v=>v.type).join(',')!=='uint64' ||
          event?.format('sighash')!=='MaxLifespanChanged(uint256,uint64,uint32)' ||
          !event.inputs[0].indexed || !event.inputs[1].indexed || event.inputs[2].indexed)
        throw Error('极限寿命接口与当前版本不匹配，请核对合约版本。')
    }
    // Older RC4 catalogs omit this entire feature. A partial or mismatched
    // quota ABI must not be used to sign a parameter update.
    if(x.id==='wishLimits'){
      if(![x.method,x.revision,x.getter].some(f=>abi.hasFunction(f)))continue
      if(!abi.hasFunction('setWishLimits(uint32,uint32,uint64)') ||
         abi.getFunction('wishLimits()')?.outputs.map(v=>v.type).join(',')!=='uint32,uint32' ||
         abi.getFunction('wishRevision()')?.outputs.map(v=>v.type).join(',')!=='uint64')
        throw Error('许愿池限额接口与当前版本不匹配，请核对合约版本。')
    }
    if(![x.method,x.revision,x.getter].every(f=>abi.hasFunction(f)))
      throw Error('合约数据缺少 '+x.target+' 新版调参接口，请重新加载 Ver. 005 管理台。')
  }
  const wildlife = new Interface(data?.abi?.Wildlife || [])
  const farm = new Interface(data?.abi?.FarmBalance || [])
  const habitat = new Interface(data?.abi?.Habitat || [])
  const items = new Interface(data?.abi?.TalentLogic || [])
  const checks = ['itemRevision()', 'effectBps(uint256)', 'fill(uint256)', 'durability(uint256)',
    'materialCost(uint256)', 'setEffectBps(uint256,uint16,uint64)', 'setFill(uint256,uint16,uint8,uint64)',
    'setDurability(uint256,uint32,uint64)', 'setMaterialCost(uint256,uint16,uint64)']
  const store = new Interface(data?.abi?.OfficialStore || [])
  if (store.hasFunction('animalTerms') || store.hasFunction('setAnimalTerms') || store.hasEvent('AnimalTermsChanged') || store.hasEvent('AnimalRepurchased')) {
    const event=store.getEvent('AnimalTermsChanged'),sale=store.getEvent('AnimalRepurchased')
    if (sale?.format('sighash')!=='AnimalRepurchased(address,uint256,uint8,uint8,uint256,uint64)' ||
        sale.inputs.some((v,i)=>Boolean(v.indexed)!==(i<3)) ||
        !store.hasFunction('setBudgetChecked(uint8,uint256,uint256)') ||
        !store.hasFunction('setAnimalTerms(uint8,uint16[4],uint16,uint32,uint64)') ||
        store.getFunction('animalTerms(uint8)')?.outputs.map(x=>x.type).join(',')!=='uint16[4],uint16,uint32,uint64,uint256,uint256' ||
        event?.format('sighash')!=='AnimalTermsChanged(uint8,uint16[4],uint16,uint32,uint64)' ||
        !event.inputs[0].indexed || event.inputs.slice(1).some(x=>x.indexed))
      throw Error('动物收购接口与当前版本不匹配，请核对合约版本。')
  }
  if (!store.hasFunction('burnProduce(uint256,uint256,uint256,uint256)') ||
      !store.hasEvent('ProduceBurned(uint256,uint256,uint256)') ||
      habitat.getFunction('spawnRule(uint8)')?.outputs.map(v=>v.format('sighash')).join(',') !== spawnTuple ||
      !habitat.hasFunction('setSpawnRule(uint8,'+spawnTuple+',uint64)') ||
      !habitat.hasEvent('SpawnRuleChanged(uint8,uint64,'+spawnTuple+')') ||
      habitat.getFunction('repairPrice()')?.outputs.map(x=>x.type).join(',') !== 'uint256' ||
      !habitat.hasFunction('setPetTuning(uint256,uint48,uint64)') || !habitat.hasFunction('petOdds()') || !habitat.hasFunction('petTuning()') ||
      !habitat.hasFunction('setEquipLimit(uint8,uint64)') || !habitat.hasFunction('equipLimit()') || !habitat.hasEvent('EquipLimitChanged(uint64,uint8)') ||
      !habitat.hasFunction('setRepairPrice(uint256,uint64)') || !habitat.hasEvent('RepairPriceChanged(uint64,uint256)') ||
      habitat.getFunction('scoutCooldown()')?.outputs.map(x=>x.type).join(',') !== 'uint16' ||
      !habitat.hasFunction('setScoutCooldown(uint16,uint64)') || !habitat.hasEvent('ScoutCooldownChanged(uint64,uint16)') ||
      !habitat.hasFunction('petRevision()') || !habitat.hasFunction('petRule(uint8)') ||
      !habitat.hasFunction('setPetRule(uint8,(uint8,uint8,uint8,uint8),uint16,uint16,uint256,uint64)') ||
      !checks.every(f => items.hasFunction(f)) || !farm.hasFunction('cropRule(uint8)') || !farm.hasFunction('breedRule(uint8)') ||
      !farm.hasFunction('paletteAt(uint8,uint64)') || !farm.hasFunction('setPalette(uint8,uint112,uint168,uint64)') || !farm.hasFunction('balanceRevision()') ||
      !farm.hasFunction('setAnimalCare(uint8,uint32,uint32,uint32,uint32,uint16,uint64)') ||
      farm.getFunction('animalCare(uint8)')?.outputs.map(x=>x.type).join(',') !== 'uint32,uint32,uint32,uint32,uint16' ||
      !farm.hasFunction('setFeederPrice(uint32,uint64)') ||
      farm.getFunction('feederPrice()')?.outputs.map(x=>x.type).join(',') !== 'uint32' ||
      farm.getFunction('feedStock(address,uint8)')?.outputs.map(x=>x.type).join(',') !== 'uint16,uint256,uint8' ||
      farm.getFunction('feederState(address,uint8,uint8)')?.outputs.map(x=>x.type).join(',') !== 'uint8,uint256,uint256' ||
      !farm.hasFunction('withdrawFeed(uint8)') || !farm.hasEvent('FeedStored(address,uint8,uint256)') ||
      !farm.hasFunction('setCropRule(uint8,(uint32,uint16,uint16,uint8,uint8,uint8,uint8),uint8,uint64)') ||
      !farm.hasFunction('setBreedRule(uint8,(uint16,uint16,uint8,uint8,uint8,uint8,uint8,uint8),uint16,uint8,uint64)') ||
      !wildlife.hasFunction('disposalFee(uint8)') || !wildlife.hasFunction('clearDeadAnimalAt(uint8,uint8,uint256)') ||
      !data?.rows?.some(r => r.collection === 'Items' && Number(r.id) === 7006 && r.category === 'Sickle'))
    throw Error('合约或素材数据与 Ver. 005 不匹配，请重新加载管理台。')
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
  '寒带生长','平原生长','高地生长',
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
export const vaultLabel = (s, name) => s.vaultRoles.length === 1
  ? '共享配方金库'
  : kindNames[managed[vaults.indexOf(name)]] + '配方金库'
export const collections = (c) => groups[c <= 3 ? c : c < 8 ? 4 : 5]
export const uid = (c, g, id) => [c, g, id].join('-')
export const identity = (r) => [r.c, r.g, r.id]
export const unique = (c) => [0,1,2,3].includes(c)
export const key = (r) =>
  keccak256(AbiCoder.defaultAbiCoder().encode(['uint8', 'uint32', 'uint256'], identity(r)))
export const zeros = () => Object.fromEntries(bonusFields.map((k) => [k, 0]))
export const decimal = (s, width = 256) => {
  if (!/^\d+$/.test(String(s)) || BigInt(s) >= 1n << BigInt(width)) throw Error('请填写范围内的非负整数')
  return String(BigInt(s))
}
// Preserve 18-decimal ERC-20 reads and old round edits. Only whole SEED may
// enter game settings on the fixed-supply release. Zero is a budget/condition
// switch, never a valid payment.
export function gameSeed(state, input, width = 128) {
  if ((state.totals?.supplyCap ?? state.totals?.fixedSupply) != null && !/^\d+$/.test(String(input))) throw Error('请填写整数 SEED，不可填写小数')
  return seed(input, width)
}
export function reserveTransfer(state, addresses, input) {
  const t = state.totals
  if (t.fixedSupply == null) throw Error('该轮次没有固定储备')
  const quantity = gameSeed(state, input, 256)
  if (!BigInt(quantity) || BigInt(quantity) > BigInt(t.treasury)) throw Error('划入数量须为正且不超过主金库余额')
  return [addr(addresses.Seed), addr(addresses.BuybackTreasury), quantity]
}
// Prefill only. The connected round always gets its limits from NpcBoard.
export const questPreset = Object.freeze({global:78, wallet:72})
export function questRoom(b, sandboxFunds) {
  const left=(limit,used)=>limit>used?limit-used:0n
  const remaining=scope=>BigInt(b[scope+'Available'] ??
    left(BigInt(b[scope+'Limit']),BigInt(b[scope+'Spent'])+BigInt(b[scope+'Reserved']??0)))
  const wallet=remaining('wallet')
  let global=remaining('global')
  if(sandboxFunds!=null && b.globalAvailable==null){
    const free=left(BigInt(sandboxFunds),BigInt(b.globalReserved??0))
    if(free<global)global=free
  }
  return {global,wallet,available:global<wallet?global:wallet}
}
export function checkQuestBudgets(state, global, wallet) {
  if ((state.totals?.supplyCap ?? state.totals?.fixedSupply) == null) return
  for (const [label, value, cap] of [['全服', global, 5000], ['单钱包', wallet, 100]]) {
    const amount = BigInt(value)
    if (amount < 0n || amount > BigInt(seed(cap)) || amount % 10n**18n)
      throw Error(label+'每日任务预算须为 0 至 '+cap+' 的整数 SEED')
  }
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
  // OfficialStore uses a distinct sale value even when buybacks are disabled.
  let price = g > 1 ? 1000 : 1
  if (g === 1) {
    if (c <= 2) price = c===0 ? 8000 : c===1 ? [1000,2000,8000][id] : 1600
    if (c === 3) price = [100, 500, 2000, 10000, 50000][(Number(id) - 1) % 5]
    if (c === 8) price = 40
    if (c === 10) price = 16
  }
  return {
    c,
    g,
    id: String(id),
    collection: collections(c),
    key: uid(c, g, id),
    name: kinds[c] + ' #' + id,
    zh: kindNames[c] + ' #' + id,
    base: { ...(c===3?{plainsGrowth:0,highlandGrowth:0}:{}), ...Object.fromEntries(specialFields.map((k) => [k, 0])), ...base },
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
      buyback: seed(c === 3 && g === 1 ? price : 1),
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
    farmLimits: [3,1],
    regrowth:regrowthDefaults(),
    starterLeft:[13,13,13], starterWeights:starterDefaults(), batch:null,
    // Keep live operating values separate from the immutable launch manifest.
    plan: structuredClone(p),
    ...worldDefaults(p),
    balanceRevision: '0',
    itemRevision: '0',
    palettes:Object.fromEntries(Array.from({length:15},(_,i)=>[i+1,basePalette()])),
    petRevision: '0',
    spawnRules: Object.fromEntries(Array.from({length:15}, (_,i)=>[i+1,initialSpawnRule(i+1)])),
    petRules: Object.fromEntries(Array.from({length:15}, (_,i)=>[i+1,initialPetRule(i+1)])),
    durability: {...initialDurability},
    materialCost: Object.fromEntries(materialIds.map(id=>[id,initialMaterial[id] || 0])),
    cropWater: [...cropWater],
    breedUnits: Array(11).fill(1),
    editions: {},
    latest: {},
    race: {},
    rev: '0',
    totals: { wallets: '0', seed: '0', reserve: '0', USDC: '0', treasury: '0' },
    history: [],
    budgets: {},
    animalTerms:null,
    uris: {},
    imageUris: {},
    vaultRoles: [vaults[0]],
    vaultBalances: {},
    quotes: { USDC: '1000000' },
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
      [p.characters, p.houses, p.farms][c]?.[i] ?? (c === 3 ? petBase(p,i) : zeros()),
      c === 0 ? p.races[i] : c === 3 ? i : 0,
      { ...x, id: String(x.id) },
    )
    if (c < 4) Object.assign(r.base, flatten(p.special[specialRow(c, i)]))
    if (c === 2) r.climate = p.climates[i]
    // Snapshot the original launch costs. Later farm rule changes do not reprice stock.
    if (c === 4) r.price.sale = seed(p.crops[i - 3000].seedCost)
    if (c === 6) r.price.sale = seed(p.breeds[i - 5000].cost)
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
  if (r.g > 1) return [1,2].includes(r.c)&&r.terms.maxSupply==='0'?String(2**21):r.terms.maxSupply
  return String(r.c === 0 ? 1 : caps[r.c]?.[r.id] ?? 0)
}
export function draftPreview(data) {
  const s = initial(data)
  s.speed = 1
  s.starterLeft=[0,0,0]
  s.assigned=13
  s.free=["0","26","26"]
  // All launch SEED is held by the policy. Escrow and recipe vaults start empty.
  s.wishingPool=true
  s.renameFee=100
  s.renameStats={named:0,paid:0,income:'0'}
  s.equippedCharacters={}
  s.characterNames={}
  s.starterUses=0
  s.wishEscrow='0'
  s.custodyExtra={WishingPool:{Seed:'0',USDC:'0'}}
  s.tick = '0'
  s.paused = Object.fromEntries(pauseModules.map(([id]) => [id, false]))
  s.npcs = [
    { id: 1, name: 'Tavern Maid', art: 'tavern-maid', categories: (1 << 6) | (1 << 7), actions: 3, enabled: true },
    { id: 2, name: 'Workshop Master', art: 'workshop-master', categories: 0xff00, actions: 7, enabled: true },
    { id: 3, name: 'Produce Vendor', art: 'produce-vendor', categories: 1 << 5, actions: 3, enabled: true },
  ]
  s.npcCount = s.npcs.length
  s.animalTerms=Array.from({length:11},()=>({
    rates:[5000,3500,2000,500],units:1,budget:120,version:'0',used:'0',spent:'0',
  }))
  s.budgets[6]=seed(120)
  s.animalCategorySpent='0'
  s.questBudget = {
    utcDay: String(Math.floor(Date.now() / 86400000)),
    globalLimit: seed(questPreset.global),
    walletLimit: seed(questPreset.wallet),
    globalReserved: seed(36),
    globalSpent: '0',
    walletSpent: '0',
  }
  s.fiscal=demoFiscal()
  s.totals = {
    wallets: '13',
    // The active task is a commitment inside the balance, not extra supply.
    seed: seed(77000),
    supplyCap: seed(240000),
    receipts:'0',
    reserve: seed(2000),
    reservedRewards: s.questBudget.globalReserved,
    availableReserve: String(BigInt(seed(2000)) - BigInt(s.questBudget.globalReserved)),
    USDC: '13',
    treasury: '0',
  }
  // Clearly marked, in-memory sample balances. No wallet or account is implied.
  const nextProperty={1:0,2:0}
  let pet = 1
  for (const r of s.rows) {
    const i = Number(r.id),
      n = [1, [8, 4, 1][i], [5, 4, 4][i], i % 3 === 0 ? 1 : 0][r.c] ?? ((i % 7) + 1) * 3
    const pool = r.collection==='Farm' && r.g===1 ? s.fiscal.pools[i] : null
    r.issued = r.supply = String(n + (pool?.stock ?? 0))
    if (n && r.c === 3) r.tokens = [String(pet++)]
    if (n && r.c === 0) r.tokens = [r.id]
    if ([1,2].includes(r.c)) r.tokens=Array.from({length:n},()=>String(nextProperty[r.c]++))
  }
  s.vaultBalances[vaults[0]] = '0'
  const house = s.rows.find((r) => r.key === '1-1-0')
  const wheat = s.rows.find((r) => r.key === '5-1-4000')
  wheat.vaults = { [vaults[0]]: { 4000: '2' } }
  wheat.inventory[4000] = '5'
  wheat.listed[4000] = '3'
  const eggs = s.rows.find((r) => r.key === '7-1-6000')
  eggs.inventory[6000] = eggs.listed[6000] = '3'
  house.inventory[house.tokens[0]] = house.inventory[house.tokens[1]] = '1'
  house.listed[0] = '1'
  return s
}
export function validateTerms(r, t, rules, payment) {
  if (r.g < 2 || !managed.includes(r.c)) throw Error('该款按 Genesis 专属来源发行')
  if ([1,2].includes(r.c)&&[t.maxSupply,t.perWallet].some(n=>BigInt(n)>2n**21n))
    throw Error('单款房屋或农场的累计上限和单钱包上限均不能超过 2,097,152')
  if (r.terms.frozen && (!t.frozen || r.terms.maxSupply !== t.maxSupply)) throw Error('总量已永久冻结')
  if (BigInt(t.maxSupply) && BigInt(t.maxSupply) < BigInt(r.issued)) throw Error('上限低于累计发行量')
  if (
    +rules.minPets > 5 ||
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
export const isProduce = (r) => r?.collection === 'Farm' && (r.c === 5 || (r.c === 7 && String(r.id)!=='6100'))

// Mirror OfficialStore.burnProduce. The two observed counts travel with the
// request so that a trade between preview and inclusion cannot alter its effect.
export function burnPlan(r, id, amount, expectedHeld, expectedListed) {
  if (!isProduce(r) || String(id) !== r.id) throw Error('仅可销毁官方库存中的农作物和畜产品')
  const held = BigInt(r.inventory[id] ?? 0), listed = BigInt(r.listed[id] ?? 0)
  if (listed > held || held !== BigInt(expectedHeld ?? held) || listed !== BigInt(expectedListed ?? listed))
    throw Error('库存或在售数量已变化，请刷新后重新预览')
  const units = BigInt(decimal(amount))
  if (!units || units > held) throw Error('销毁数量必须大于 0 且不超过官方库存')
  const left = held - units
  return {
    args: [r.id, String(units), String(held), String(listed)],
    held: String(left),
    listed: String(listed < left ? listed : left),
  }
}

export const animalStages=['健康','饥饿','停产','濒死']
export function animalTermsArgs(breed,rates,units,budget,expected) {
  if(!Number.isInteger(breed)||breed<0||breed>10) throw Error('本轮不支持该品种的活体收购')
  if(!Array.isArray(rates)||rates.length!==4)throw Error('须填写四档收购比例')
  const values=Array.from(rates,v=>Number(decimal(v,16)))
  if(values[0]>10000||values.some((v,i)=>i>0&&v>=values[i-1]))
    throw Error('健康档最多 10,000 基点，四档须严格递减，濒死档可设为 0')
  // Both limits are plain integers. Only the shared category budget uses wei.
  return [breed,values,Number(decimal(units,16)),Number(decimal(budget,32)),decimal(expected,64)]
}
export function applyDemo(s, op) {
  const [a, b, c, d, e, f, g, h] = op.args
  const r = s.rows.find((x) => x.key === op.key)
  switch (op.method) {
    case 'setRegrowth': {
      if(op.target!=='FarmRoster'||op.args.length!==3)throw Error('无效的再生设置')
      const [i,limit,bps]=regrowthArgs(...op.args)
      s.regrowth[i]=[limit,bps]
      break
    }
    case 'setRenameFee':
      demoDraw(s,op)
      break
    case 'openBatch':
    case 'closeBatch':
    case 'setWeights':
      if(op.target==='PaidDraw'){demoDraw(s,op);break}
      if(op.target==='FarmBalance'){applyWorld(s,op);break}
      throw Error('无效的抽卡设置')
    case 'nameFarm':
      if(op.target!=='FarmRoster'||r?.c!==2||r.g<2||String(a)!==r.id)throw Error('请先登记后续世代的农场款式')
      r.mapName=farmName(a,b)
      break
    case 'setLimits':
      if(op.target!=='FarmRoster'||op.args.length!==2)throw Error('请核对农场装配参数')
      s.farmLimits=farmLimits(a,b)
      break
    case 'setPalette': {
      if(!s.palettes[a]||String(d)!==s.balanceRevision)throw Error('颜色设置已更新，请刷新')
      s.palettes[a]=unpackPalette(b,c)
      s.balanceRevision=String(BigInt(s.balanceRevision)+1n)
      break
    }
    case 'setSpawnRule': {
      if (String(c) !== s.petRevision) throw Error('宠物参数版本已更新，请刷新')
      s.spawnRules[a] = spawnChange(s,a,b).args[1]
      s.petRevision = String(BigInt(s.petRevision) + 1n)
      break
    }
    case 'setPetRule': {
      if (String(f) !== s.petRevision) throw Error('宠物参数版本已更新，请刷新')
      const rule = {...b,window:c,chance:d,price:Number(units(e))}
      petChange(s,a,rule)
      s.petRules[a] = rule
      s.petRevision = String(BigInt(s.petRevision) + 1n)
      break
    }
    case 'setEffectBps':
    case 'setFill':
    case 'setDurability':
    case 'setMaterialCost': {
      if (String(op.args.at(-1)) !== s.itemRevision) throw Error('道具参数版本已更新，请刷新')
      itemChange(s, op.method, a, op.args.slice(1,-1))
      if (op.method === 'setEffectBps') s.plan[itemEffects[a]] = b
      if (op.method === 'setFill') s.plan[waterTools[a]] = {costBps:b, uses:c}
      if (op.method === 'setDurability') s.durability[a] = b
      if (op.method === 'setMaterialCost') s.materialCost[a] = b
      s.itemRevision = String(BigInt(s.itemRevision) + 1n)
      break
    }
    case 'setCropRule':
    case 'setBreedRule': {
      const crop = op.method === 'setCropRule'
      const rule = crop ? { ...b, water: c } : { ...b, thirst: c, units: d }
      if (String(crop ? d : e) !== s.balanceRevision) throw Error('农牧参数版本已更新，请刷新')
      const before = farmRule(s, crop, a)
      validateFarmRule(crop, before, rule, s.plan.can.uses, s.world.troughRule[0],s.world['animalCare-'+a]?.[0],s.world['maxLifespan-'+((crop?3000:5000)+a)]?.[0])
      if (crop) {
        s.plan.crops[a] = { ...b }
        s.cropWater[a] = c
      } else {
        s.plan.breeds[a] = { ...b }
        s.plan.thirst[a] = c
        s.breedUnits[a] = d
      }
      s.balanceRevision = String(BigInt(s.balanceRevision) + 1n)
      break
    }
    case 'setPaused':
      if (!Object.hasOwn(s.paused, a)) throw Error('无效的模块')
      s.paused[a] = b
      break
    case 'setBudgets':
      checkQuestBudgets(s, a, b)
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
    case 'setAnimalTerms': {
      if (op.target!=='OfficialStore'||op.args.length!==5)throw Error('无效的活体收购操作')
      const [breed,rates,units,budget,version]=animalTermsArgs(...op.args)
      if (s.animalTerms?.[breed]?.version!==version)throw Error('动物收购参数已被更新，请刷新后重新预览')
      Object.assign(s.animalTerms[breed],{rates,units,budget,version:String(BigInt(version)+1n)})
      break
    }
    case 'setBudgetChecked':
      if (String(c)!==String(s.budgets[a]||'0')) throw Error('分类预算已被更新，请刷新后重新预览')
      if ((s.totals.supplyCap??s.totals.fixedSupply)!=null&&BigInt(decimal(b))%10n**18n!==0n) throw Error('分类预算须为整数 SEED')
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
      if(r.g===1&&[1,2].includes(r.c)){
        if((s.batch?.open&&s.batch.category===r.c)||s.drawPending?.[r.c]||Number(s.free[r.c])<=s.starterLeft[r.c])
          throw Error('请保留首抽名额并先完成同类批次的结算')
        s.free[r.c]=String(Number(s.free[r.c])-1)
        if(s.availableByDesign?.[r.c])s.availableByDesign[r.c][Number(r.id)]--
      }
      // Demo issuance is per collection, across all generations and designs.
      const issued = s.rows.reduce((n,row)=>row.c===r.c?n+BigInt(row.issued):n,0n)
      const token = [1,2].includes(r.c) ? String(issued)
        : r.c === 3 ? String(issued+1n)
        : r.c === 0 && r.g > 1 ? String(issued) : r.id
      if (unique(r.c)) (r.tokens ??= []).push(token)
      r.issued = String(BigInt(r.issued) + 1n)
      r.supply = String(BigInt(r.supply) + 1n)
      r.inventory[token] = String(BigInt(r.inventory[token] || 0) + 1n)
      break
    }
    case 'burnProduce': {
      if (op.target !== 'OfficialStore' || op.args.length !== 4 || c == null || d == null)
        throw Error('请重新预览销毁操作')
      const next = burnPlan(r, a, b, c, d)
      if (BigInt(r.supply) < BigInt(c)) throw Error('官方库存超过现有存量')
      r.inventory[a] = next.held
      r.listed[a] = next.listed
      r.supply = String(BigInt(r.supply) - BigInt(b))
      break
    }
    case 'listChecked':
      r.listed[b] = c
      break
    case 'setImageURI':
      if (!r || r.collection!==op.collection || !(unique(r.c) ? r.tokens?.includes(b) : r.id===b))
        throw Error('Token 与款式不匹配')
      s.imageUris[r.collection+'/'+b] = c
      break
    case 'setBaseURI':
      s.uris[op.collection] = b
      break
    case 'setPrice':
      if(op.token!=='USDC'||BigInt(decimal(b))>1000000000n)throw Error('请核对 USDC 激活单价')
      s.quotes.USDC = String(b)
      break
    case 'withdraw721':
    case 'withdraw1155':
    case 'withdraw': {
      if(op.outgoing||op.method!=='withdraw'){debitCustody(s,op);break}
      if (!['USDC','Seed'].includes(op.token))throw Error('该资产不支持提款')
      const k=op.token==='Seed'?'treasury':'USDC',v=BigInt(decimal(c))
      const balance=k==='treasury'?BigInt(s.totals.treasury):parseUnits(s.totals.USDC,6)
      if (!v||v>balance)throw Error('数量须为正且不超过余额')
      if (k === 'treasury') {
        if(s.fiscal)throw Error('仅可提取已分配的运营资金')
        if (s.totals.fixedSupply != null) {
          s.totals.reserve = String(BigInt(s.totals.reserve) + v)
          s.totals.availableReserve = String(BigInt(s.totals.availableReserve) + v)
        }
        s.totals[k] = String(BigInt(s.totals[k]) - v)
      } else s.totals.USDC = formatUnits(balance-v,6)
      break
    }
    case 'forward': {
      if (!s.vaultRoles.includes(op.target)) throw Error('请使用当前轮次的配方金库')
      if (op.token === 'Seed') {
        s.vaultBalances[op.target] = String(BigInt(s.vaultBalances[op.target] || 0) - BigInt(c))
        if(s.fiscal)s.totals.receipts=String(BigInt(s.totals.receipts)+BigInt(c))
        else s.totals.reserve = String(BigInt(s.totals.reserve) + BigInt(c))
        if (!s.fiscal && s.totals.availableReserve != null)
          s.totals.availableReserve = String(BigInt(s.totals.availableReserve) + BigInt(c))
      } else {
        const vs = r.vaults[op.target]
        vs[b] = String(BigInt(vs[b]) - BigInt(c))
        r.inventory[b] = String(BigInt(r.inventory[b] || 0) + BigInt(c))
      }
      break
    }
    default:
      if(!revisionFor(op.method)) throw Error('沙盒暂不支持此操作')
      applyWorld(s,op)
  }
  s.history.unshift({
    cash: [...withdrawalMethods, 'forward'].includes(op.method),
    event: op.title,
    method: op.method,
    race: op.race,
    collection: op.collection,
    category: op.category,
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
export function cropCare(crop, region, ratios=[2500,5000,7500]) {
  const factor = crop[region.toLowerCase()]
  if (!factor) return null
  const duration = Math.ceil(crop.baseBlocks * factor / 10)
  return {duration, due:scale(duration,ratios[0]), damage:scale(duration,ratios[1]), death:scale(duration,ratios[2])}
}

// Mirrors Bestiary for sandbox-only initial values. Live views always read Habitat.
export function initialPetRule(i) {
  const tier = (i-1) % 5
  const extra = ({5:14,10:15,15:10})[i] || 0
  return {
    crop:[0,1,6,15,15,7,8,9,10,10,2,12,13,14,14][i-1], units:[5,10,15,20,25][tier],
    extra, extraUnits:extra ? 5 : 0,
    window:[900,600,450,450,450][tier], chance:[8000,5000,3000,2000,1000][tier],
    price:[100,500,2000,10000,50000][tier],
  }
}
export function petChange(s, i, next) {
  if (!Number.isInteger(i) || i<1 || i>15) throw Error('未知宠物品种')
  const before = s.petRules[i]
  const limits = {crop:[0,15], units:[1,255], extra:[0,15], extraUnits:[0,255],
    window:[1,65535], chance:[0,10000], price:[1,1000000]}
  for(const [key,[min,max]] of Object.entries(limits)) {
    if (!Number.isSafeInteger(next[key]) || next[key] < min || next[key] > max)
      throw Error('请检查宠物参数范围，所有数值均为整数')
  }
  if (next.extraUnits && next.crop === next.extra) throw Error('附加食材与主食材不能相同')
  const fields = Object.keys(limits).filter(k=>next[k] !== before[k])
  if (!fields.length) throw Error('数值没有变化')
  const {window, chance, price, ...food} = next
  return {method:'setPetRule', args:[i,food,window,chance,seed(price),s.petRevision], fields}
}

export const itemEffects = {7000:'fertilizerBps',7001:'feedBps',7002:'wateringBps'}
export const waterTools = {7002:'can',7003:'bucket'}
export const initialDurability = {7002:100,7003:100,7004:100,7005:1,7006:100}
export const materialIds = Array.from({length:27}, (_,i) => i < 16 ? 4000+i : 6000+i-16)
export const initialMaterial = {4000:2,4004:1,6000:2,6001:1}
export const recipesFor = (s, output) => materialIds.filter(id =>
  (id < 6000 ? 7001 : 7000) === output && s.materialCost[id] > 0)

export function itemValues(s, method, id) {
  if (Number.isInteger(id)) {
    if (method === 'setEffectBps' && itemEffects[id]) return [s.plan[itemEffects[id]]]
    if (method === 'setFill' && waterTools[id]) {
      const {costBps, uses} = s.plan[waterTools[id]]
      return [costBps, uses]
    }
    if (method === 'setDurability' && initialDurability[id]) return [s.durability[id]]
    if (method === 'setMaterialCost' && materialIds.includes(id)) return [s.materialCost[id]]
  }
  throw Error('无效的道具参数')
}

export function itemChange(s, method, id, values) {
  const before = itemValues(s, method, id)
  if (values.length !== before.length || !values.every(Number.isSafeInteger)) throw Error('请输入完整整数')
  const [n, uses] = values
  if (method === 'setEffectBps' && (n < 0 || n > (id === 7001 ? 9999 : 10000)))
    throw Error(id === 7001 ? '饲料加速须为 0 至 9999 基点' : '加成须为 0 至 10000 基点')
  if (method === 'setFill') {
    if (id === 7002 ? uses < 3 || uses > 30 : uses < 1 || uses > 10)
      throw Error('水壶容量须为 3 至 30 份，水桶容量须为 1 至 10 份')
    if (n < 1 || n > 10000 || 10800 * n % (10000 * uses))
      throw Error('取水比例须为 1 至 10000 基点，且整壶或整桶取水量必须能整除容量')
  }
  if (method === 'setDurability') {
    const minimum = id===7004 || id===7005 ? Math.max(id===7004?55:1,...tiers(s,id===7005).map(x=>x[1])) : s.world['actionWear-'+id][0]
    if (n < minimum || n > 10000) throw Error('耐久须为 '+minimum+' 至 10000 点，不能低于单次操作的最大消耗')
  }
  if (method === 'setMaterialCost' && (n < 0 || n > 65535))
    throw Error('原料数量须为 0 至 65535，0 表示关闭此配方')
  if (values.every((v,i) => v === before[i])) throw Error('数值没有变化')
  return {method, args:[id, ...values, s.itemRevision], before}
}

// Dashboard edits apply to a single crop or breed, never to the Genesis draft.
export function farmRule(s, crop, i) {
  if (!Number.isInteger(i) || i < 0 || i >= (crop ? 16 : 11)) throw Error('品种编号不在范围内')
  return crop
    ? { ...s.plan.crops[i], water: s.cropWater[i] }
    : { ...s.plan.breeds[i], thirst: s.plan.thirst[i], units: s.breedUnits[i] }
}
export function validateFarmRule(crop, before, next, canCapacity, capacity=1036800, hunger=initialAnimalCare[0], lifespan) {
  const range = (key, min, max, name) => {
    const value = next[key]
    if (!Number.isSafeInteger(value) || value < min || value > max)
      throw Error(name + '须为 ' + min + ' 至 ' + max + ' 的整数')
  }
  range(crop ? 'seedCost' : 'cost', 5, 65535, '购买价格')
  range(crop ? 'baseBlocks' : 'blocks', 1, crop ? 4294967295 : 65535, '基础周期')
  range('units', 1, crop ? 255 : 20, '基础产量')
  if (crop) {
    if (before.buyback !== next.buyback) throw Error('请到官方商城调整回购报价')
    range('water', 1, Math.min(3, canCapacity), '每格用水量')
  } else {
    if (before.feedHours !== next.feedHours) throw Error('不能修改保留字段')
    range('food', 0, 15, '食物编号')
    range('amount', 1, 255, '投喂数量')
    range('thirst', 8, 65535, '每只每刻耗水')
  }
  if(!next.plains && !next.coast && !next.highlands) throw Error('须保留至少一个适用地区')
  for (const key of ['plains', 'coast', 'highlands']) {
    range(key, 0, 255, '地区系数')
    if (!next[key]) continue
    const duration = Math.ceil((crop ? next.baseBlocks : next.blocks) * next[key] / 10)
    if (duration < 900) throw Error('各适用地区的周期至少为 900 刻')
    if (crop && duration > 324000) throw Error('当地周期不能超过 324,000 刻（360 游戏日）')
    if (!crop && duration * 3 * next.thirst * 5 > capacity * 4)
      throw Error('满栏单轮需水超过蓄水槽的 80%，请降低耗水或缩短周期')
  }
  if (lifespan!=null && longestCycle(next)>=lifespan)
    throw Error('各适生地最长基础周期须短于极限寿命 '+lifespan+' 刻。请缩短周期，或先调高该品种的极限寿命。')
  if (!crop && longestCycle(next) >= hunger)
    throw Error('各适生地最长周期须短于 '+hunger+' 刻。请缩短周期，或先在关联规则中延后饥饿时间。')
}

// Resolve the clock and water rules at the pinned block. Round water thresholds upward
// so the displayed minimum always covers a full production cycle.
const time = (ticks,speed=1) => {
  const seconds = Math.round(ticks * 2 / speed)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
export function farmStats(crop, x, s, i) {
  const interval=s?.world?.['cropCare-'+i]?.[0] ?? 2500
  const capacity=s?.world?.troughRule?.[0] ?? 1036800
  return ['plains', 'coast', 'highlands'].map(key => {
    const ticks = Math.ceil((crop ? x.baseBlocks : x.blocks) * x[key] / 10)
    if (!ticks) return null
    const care = crop ? time(scale(ticks,interval),s?.speed) : (Math.ceil(ticks * 3 * x.thirst * 1000 / capacity) / 10) + '%'
    return { duration: time(ticks,s?.speed), care }
  })
}

export function farmFacts(crop, x, s, i) {
  const lines = farmStats(crop, x, s, i).flatMap((stat, i) => [
    [['平原', '海岸', '高地'][i],
      stat ? '周期 ' + stat.duration + (crop ? ' · 最短补水间隔 ' : ' · 最低水位 ') + stat.care : '不适用'],
  ])
  if (!crop) {
    lines.push(['每日每只耗水', (x.thirst * 900).toLocaleString('en-US')])
    lines.push(['死亡清理费', cleanupFee(x.cost,s?.world.disposalRule) + ' SEED'])
  }
  return lines
}

export function farmChange(s, crop, i, next) {
  const before = farmRule(s, crop, i)
  validateFarmRule(crop, before, next, s.plan.can.uses, s.world.troughRule[0],s.world['animalCare-'+i]?.[0],s.world['maxLifespan-'+((crop?3000:5000)+i)]?.[0])
  const fields = Object.keys(before).filter(k => before[k] !== next[k])
  if (!fields.length) throw Error('数值没有变化')
  if (crop) {
    const { water, ...spec } = next
    return { fields, method: 'setCropRule', args: [i, spec, water, s.balanceRevision] }
  }
  const { thirst, units, ...spec } = next
  return { fields, method: 'setBreedRule', args: [i, spec, thirst, units, s.balanceRevision] }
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
    if (!legacy && c.baseBlocks * max(c) > 324000 * 10) throw Error('种子 #' + (3000 + i) + ' 的当地周期不能超过 324,000 刻（360 游戏日）')
    if (
      !c.baseBlocks ||
      c.seedCost < 5 ||
      !c.buyback ||
      !c.units ||
      (legacy && (!c.waterDays || 84 % c.waterDays)) ||
      !max(c) ||
      (legacy && c.baseBlocks * max(c) > 1944000 * 10)
    )
      throw Error('种子 #' + (3000 + i) + ' 请检查成本、产量、回购价、水量周期和气候时长')
  })
  p.breeds.forEach((b, i) => {
    const d = longestCycle(b)
    if (!legacy && d>=initialAnimalCare[0])
      throw Error('动物 #'+(5000+i)+' 的各适生地周期须短于默认饥饿时间 '+initialAnimalCare[0]+' 刻')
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
  if (!legacy && p.can.uses < 3) throw Error('水壶容量不得少于 3 份')
  for (const tool of [p.can, p.bucket])
    if (!tool.uses || !tool.costBps || tool.costBps > 10000 || (10800 * tool.costBps) % 10000)
      throw Error('请检查工具次数与取水比例，比例须为 25 基点的正整数倍')
}

// These are static design files. Only character and pet design numbers
// restart each generation. Token exports use their verified round address.
const designId=r=>String(r.g>1&&(r.c===0||r.c===3)?(BigInt(r.g)<<32n)|BigInt(r.id):r.id)
export function pathOf(r) {
  return 'nft/'+r.collection+'/metadata/'+designId(r)+'.json'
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
  doc.image='https://kkaqua.github.io/Blockshire/nft/'+r.collection+'/images/'+designId(r)+'.png'
  if(typeof doc.description!=='string'||!doc.description.trim())doc.description=doc.name+' is part of the BlockShire '+r.collection+' collection.'
  doc.attributes = doc.attributes.filter(x=>x.trait_type!==lifespanTrait)
  const put = (k, v) => {
    const prior = doc.attributes.find((x) => x.trait_type === k)
    if (prior) prior.value = v
    else doc.attributes.push({ trait_type: k, value: v })
  }
  put('Generation', r.g === 1 ? 'Genesis' : String(r.g))
  put('Generation ID', r.g)
  put('Collection', r.collection)
  put('Design ID', designId(r))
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
  if (r.c === 0) put('Race', races[r.variant]??s.designCatalog?.find(x=>x.kind===13&&Number(x.id)===r.variant)?.name??r.raceLabel??'Race #'+r.variant)
  if ([1,2].includes(r.c)&&r.g===1) put('Supply cap',Number(cap(r)))
  if (r.c === 2) put('Climate', ['', 'Plains', 'Coast', 'Highlands'][r.climate])
  const p = s.plan,
    id = Number(r.id)
  if (r.c === 4 || r.c === 6) {
    const seed = r.c === 4,
      index = id % 1000,
      item = (seed ? p.crops : p.breeds)[index]
    if(seed&&s.regrowth){
      const [limit,bps]=s.regrowth[index]
      put('Harvest limit',limit)
      put('Regrowth duration (bps)',bps)
    }
    // Preserve legacy keys, but identify the units for this round's clock.
    put('Time unit', 'Game tick (900 per day)')
    put('Game speed', s.speed ?? 1)
    put('Rain and thunderstorms', seed ? 'Automatic watering' : 'Automatic trough refill')
    put('Base duration (blocks)', seed ? item.baseBlocks : item.blocks)
    const regional = seed && !fixedWaterDays(item)
    if (seed) {
      // The imported metadata may have been produced by the other version.
      const stale = regional
        ? ['Water interval (blocks)']
        : ['Water per plot','Water capacity basis', ...climates.flatMap(region =>
            ['watering due', 'drought damage', 'withering'].map(k => region + ' ' + k + ' (ticks)'))]
      doc.attributes = doc.attributes.filter(a => !stale.includes(a.trait_type))
      put('Water capacity', regional ? scale(item.baseBlocks,s.world['cropCare-'+index][0]) : 3628800)
      put('Water per block', regional ? 1 : 84 / item.waterDays)
      if (regional) {
        put('Water per plot', s.cropWater[index])
        put('Water capacity basis', 'Base duration before climate adjustment')
      }
      else put('Water interval (blocks)', item.waterDays * 43200)
      put('Base harvest (units)', item.units)
    } else {
      put('Water capacity', s.world.troughRule[0])
      put('Water per block', p.thirst[index])
      put('Base production (units)', s.breedUnits[index])
      put('Feed item ID', item.food + 4000)
      put('Feed units', item.amount)
      doc.attributes = doc.attributes.filter(a => !['Feed interval (blocks)','Feeder capacity (meals)'].includes(a.trait_type))
      put('Care basis', 'Game ticks since adoption or last meal, independent of climate and production boosts')
      put('Automatic feeding', automaticFeeding)
      put('Feeder capacity per pen (meals)', s.world['animalCare-'+index][4])
      put('Feeder unlock per pen (SEED)', s.world.feederPrice[0])
    }
    for (const n of climates) {
      const factor = item[n.toLowerCase()]
      put(
        n + ' duration (blocks)',
        factor ? Math.ceil(((seed ? item.baseBlocks : item.blocks) * factor) / 10) : 'Unavailable',
      )
      if (!seed) {
        const care = s.world['animalCare-'+index]
        for (const [j,stage] of ['hunger','production stop','critical','starvation'].entries())
          put(n + ' ' + stage + ' (ticks)', factor ? care[j] : 'Unavailable')
      }
      if (regional) {
        const care = cropCare(item, n, s.world['cropCare-'+index])
        put(n + ' watering due (ticks)', care?.due ?? 'Unavailable')
        put(n + ' drought damage (ticks)', care?.damage ?? 'Unavailable')
        put(n + ' withering (ticks)', care?.death ?? 'Unavailable')
      }
    }
    if (seed) {
      put('Harvest and cleanup tool', 'Sickle #7006')
      put('Sickle wear per plot', s.world['actionWear-7006'][0])
      put('Dead crop yield (units)', 0)
    } else {
      put('Dead animals', deceasedAnimal)
      put('Disposal fee (SEED)', cleanupFee(item.cost,s.world.disposalRule))
    }
  }
  if (r.c === 8 || r.c === 10) {
    put('Bonus (bps)', r.c === 8 ? p.fertilizerBps : p.feedBps)
    put('Recipe', recipesFor(s,id).map(input => s.materialCost[input] + ' x Farm #' + input).join(' or ') || 'Disabled')
  }
  if (r.c === 11 || r.c === 12) {
    const tool = r.c === 11 ? p.can : p.bucket
    put('Well cost (bps)', tool.costBps)
    put('Uses per fill', tool.uses)
    put('Wear per use',s.world['actionWear-'+id][0])
    put('Well refill period (ticks)',s.world.wellRecovery[0])
  }
  if (r.c >= 11 && r.c <= 15) {
    put('Durability', s.durability[id])
    put('At zero durability', 'Burned')
    put('Free claims per wallet', 1)
    if (r.c === 13 || r.c === 14) {
      const pen=r.c===14
      put('Condition',pen?'Unlock one 3-slot pen with SEED and hammer durability':'Expand one plot with SEED and hoe durability')
      tiers(s,pen).forEach(([cost,wear],i)=>put((pen?'Pen ':'Plot ')+(i+(pen?1:2)),cost+' SEED, '+wear+' durability'))
    }
    if (r.c === 15) {
      put('Condition', 'Harvest mature crops or clear dead crops')
      put('Wear per harvested plot', s.world['actionWear-7006'][0])
      put('Clear dead crops', 'Sickle required')
      put('Wear per cleared plot', s.world['actionWear-7006'][0])
      put('Dead crop yield (units)', 0)
    }
  }
  if (r.c === 9) put('Mint route', 'MintController')
  if (r.c === 3) {
    const species = Number(r.variant)
    for (const [k,v] of Object.entries(petTraits(s,species))) put(k,v)
    const name=s.rows.find(x=>x.g===1&&x.c===3&&Number(x.id)===species)?.name||r.name
    put('Species', name)
    if(!doc.description||/\p{Script=Han}/u.test(doc.description))doc.description=name+' is a companion from the '+['Emerald Plains','Sunshore Coast','Frostpeak Highlands'][Math.floor((species-1)/5)]+' in BlockShire.'
    put('Origin', ['Plains', 'Coast', 'Highlands'][Math.floor((species - 1) / 5)])
    put('Rarity', ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'][(species - 1) % 5])
  }
  if (r.c === 4 || r.c === 5) put('Crop tags', tagNames(s.plan.cropTags[Number(r.id) % 1000]) || 'None')
  const lifetime=s.world['maxLifespan-'+id]?.[0]
  if (r.c===6) {
    const i=id-5000, traits=voucherTraits(s.world['animalCare-'+i],p.thirst[i])
    put('Mint route',lifetime==null?legacyAnimalRoute:voucherRoute)
    doc.attributes=doc.attributes.filter(a=>!traits.some(([key])=>key===a.trait_type))
    if (lifetime!=null) for (const [key,value] of traits) put(key,value)
  }
  if ([4,6].includes(r.c) && lifetime!=null) put(lifespanTrait,lifetime)
  if (r.c < 4) doc = withTalents(doc, current(s, r), r.c === 3)
  if(r.c===0){
    // A G2+ design can represent many different NFTs. Only project wallet
    // events onto Genesis rows with one known, stable token per design.
    const name=r.g===1?s.characterNames?.[r.id]:''
    if(name)doc.name=name
    put('Ever Equipped',r.g===1&&s.equippedCharacters?.[r.id]?'Yes':'No')
    put('Character Name',name||doc.name||r.name)
    put('Renamed',name?'Yes':'No')
    put('Name Status',name?'Named':'Unnamed')
    put('Renames Remaining',name?0:1)
  }
  const map = (d) => Object.fromEntries(d.attributes.map((x) => [x.trait_type, x.value]))
  const a = map(prev),
    b = map(doc),
    diff = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))
      .filter((k) => a[k] !== b[k])
      .map((k) => [k, a[k] ?? '—', b[k] ?? '—'])
  return { diff, doc }
}

// Keep the supply ledger separate from custody. Transfers move a concrete ID,
// never a design counter. Only allow known round tokens and physical vaults.
export const withdrawalMethods=['withdraw','withdraw721','withdraw1155']
export const holders=s=>['Treasury','BuybackTreasury','OfficialStore',...s.vaultRoles,...(s.wishingPool?['WishingPool']:[])]
export const holderLabel=(s,h)=>({Treasury:'主金库',BuybackTreasury:s.fiscal?'商店结算账户':'回购储备',OfficialStore:'官方库存',WishingPool:'许愿池'})[h]||vaultLabel(s,h)
export const custodyUnits=(token,n)=>token==='Seed'?units(n):token==='USDC'?formatUnits(n,6).replace(/\.0$/,''):String(n)
export function custody(s,h) {
  if (!holders(s).includes(h)) throw Error('请核对金库地址')
  const money=s.custodyExtra?.[h]||{}, t=s.totals
  const seedHeld=h==='Treasury'?t.treasury:h==='BuybackTreasury'?(t.receipts??t.reserve):s.vaultBalances[h]??money.Seed??'0'
  const result=[
    {token:'Seed',label:'SEED',held:seedHeld,available:s.fiscal&&h!=='WishingPool'?'0':h==='BuybackTreasury'?t.availableReserve??seedHeld:seedHeld,method:'withdraw'},
    {token:'USDC',label:'USDC',held:h==='Treasury'?String(parseUnits(t.USDC,6)):money.USDC??'0',method:'withdraw'},
  ]
  function add(row,bag,token,asset,single){
    for (const [id,n] of Object.entries(bag||{})) if(BigInt(n)>0n) result.push({
      row,token,bag,id,held:n,label:asset+' · #'+id,method:single?'withdraw721':'withdraw1155',
    })
  }
  add(null,s.livestock?.[h],'Animals','动物',true)
  if(s.beerStock)add(s.beerStock,h==='OfficialStore'?s.beerStock.inventory:s.beerStock.vaults?.[h],'Farm',s.beerStock.zh,false)
  for(const r of s.rows)
    add(r,h==='OfficialStore'?r.inventory:r.vaults?.[h],r.collection,r.zh||r.name,unique(r.c))
  return result.map(x=>{
    if(h!=='WishingPool')return {available:x.held,...x}
    const reserved=BigInt(x.token==='Seed'?s.wishEscrow??0:s.wishAssigned?.[x.token+'/'+x.id]??0)
    if(reserved>BigInt(x.held))throw Error('许愿池预留超过实际余额，请核对本轮合约')
    return {...x,available:String(BigInt(x.held)-reserved)}
  })
}
export function withdrawalArgs(s,addresses,h,entry,to,quantity) {
  const target=addr(addresses[h]),recipient=addr(to),token=addr(addresses[entry.token])
  if (target===recipient) throw Error('请换用不同于转出金库的收款地址')
  const qty=String(quantity)
  if (!(entry.token==='USDC'?/^\d{1,72}(?:\.\d{1,6})?$/:/^\d{1,78}$/).test(qty))
    throw Error(entry.token==='USDC'?'USDC 最多保留 6 位小数':'请填写整数数量')
  const n=entry.token==='Seed'?gameSeed(s,qty,256):entry.token==='USDC'?String(parseUnits(qty,6)):decimal(qty)
  if(BigInt(n)<=0n||BigInt(n)>BigInt(entry.available)) throw Error('转出数量须为正且不超过可用余额')
  const args=[token,recipient]
  if(entry.id!=null)args.push(entry.id)
  if(entry.method!=='withdraw721')args.push(n)
  else if(n!=='1')throw Error('每个 ERC-721 只能转出一次')
  return {args,amount:n}
}
function debitCustody(s,op) {
  const h=op.target, [,,idOrAmount,qty]=op.args, currency=op.method==='withdraw'
  const item=custody(s,h).find(x=>x.token===op.token&&x.method===op.method&&(currency||x.id===String(idOrAmount)))
  const n=BigInt(decimal(currency?idOrAmount:op.method==='withdraw721'?1:qty))
  if(!item||!n||n>BigInt(item.available))throw Error('库存不足或资产已变化')
  const left=String(BigInt(item.held)-n)
  if(!currency){
    item.bag[item.id]=left
    if(h==='OfficialStore' && item.row && BigInt(item.row.listed[item.id]||0)>BigInt(left))
      item.row.listed[item.id]=left
  }else if(item.token==='Seed'){
    if(n%10n**18n)throw Error('请填写整数 SEED')
    if(h==='Treasury')s.totals.treasury=left
    else if(h==='BuybackTreasury'){
      s.totals.reserve=left
      s.totals.availableReserve=String(BigInt(item.available)-n)
    } else if(s.vaultRoles.includes(h))s.vaultBalances[h]=left
    else s.custodyExtra[h].Seed=left
  }else if(h==='Treasury')s.totals.USDC=formatUnits(left,6)
  else s.custodyExtra[h].USDC=left
}
