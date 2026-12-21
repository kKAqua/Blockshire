// No arbitrary contract calls or keys. A verified manifest and the app's own ABI
// identify allowed destinations. The target contracts always enforce permissions.
import { checkTargets, confirmWalletTx } from './wallet-check.mjs?v=86e3ce1de045'
import { BrowserProvider, Contract, ZeroAddress, formatUnits, AbiCoder, keccak256, getAddress, zeroPadValue, id as topicHash } from './ethers.min.js'
import { verifyLive, network, check, physicalRoles, circleUSDC } from './deploy-core.mjs?v=86e3ce1de045'
import {
  initial, animalTermsArgs, animalStages, units,
  itemEffects, waterTools, materialIds,
  design,
  uid,
  key,
  groups,
  managed,
  pauseModules,
  vaults,
  identity,
  unique,
  ll,
  readable,
  addr,
} from './model.mjs?v=86e3ce1de045'
import { allFields, effectIds } from './talents.mjs?v=86e3ce1de045'

import { unpackPalette, readWorld, worldMethods, revisionFor } from './world.mjs?v=86e3ce1de045'
import { decodeSpawnRule } from './spawn.mjs?v=86e3ce1de045'
const allowed = {
  AttributeRegistry: [
    'setGeneration',
    'setDesignCapacity',
    'registerCharacter',
    'registerPet',
    'registerItem',
  ],
  Homestead: ['registerPropertyWithBonuses'],
  Habitat: ['setPetRule','setSpawnRule','setScoutCooldown','setEquipLimit','setPetTuning','setRepairPrice'],
  FarmBalance: ['setPalette','setCropRule', 'setBreedRule',...worldMethods],
  TalentLogic: ['setEffectBps', 'setFill', 'setDurability', 'setMaterialCost'],
  TalentBook: ['editRaceChecked', 'editDesignChecked'],
  MintController: ['configureChecked', 'mintStock'],
  OfficialStore: ['listChecked', 'burnProduce', 'setPriceChecked', 'setBudgetChecked','setAnimalTerms'],
  NpcBoard: ['addNpc', 'editNpc', 'removeNpc', 'setBudgets', 'setQuestScale', 'setQuestTerms'],
  RoundPolicy: ['setPaused','setSpeed','setWishLimits','setMaxLifespan'],
  Marketplace: ['setFee'],
  Genesis: ['setBaseURI', 'setImageURI', 'setPrice'],
  Treasury: ['withdraw'],
  ...Object.fromEntries(vaults.map((k) => [k, ['forward']])),
}
const role = (target) =>
  target === 'RoundPolicy' || target === 'Genesis' ? 'Genesis' : target === 'Treasury' ? 'Treasury' : 'Homestead'
const plain = (x) => JSON.parse(readable(x.toObject(true)))
const hash = (types, args) => keccak256(AbiCoder.defaultAbiCoder().encode(types, args))
const isZero = (x) => x === ZeroAddress
const tokenKey = (asset, id) => asset + '/' + id
const add = (x, n) => String(BigInt(x || 0) + BigInt(n))

// Restrict scans to contracts created for the selected round. Split requests when
// an RPC enforces shorter ranges. Never display a partial result as the full supply.
async function scan(provider, addresses, from, to, topics) {
  const result = []
  let range = 10000
  while (from <= to) {
    const end = Math.min(to, from + range - 1)
    try {
      const logs = await provider.getLogs({ address: addresses, fromBlock: from, toBlock: end, topics })
      result.push(...logs)
      from = end + 1
    } catch (err) {
      if (range <= 1) throw err
      range = Math.floor(range / 2)
    }
  }
  return result
}
// Circle USDC is shared by every application on the test network. Query
// only transfers to or from this round's custodians and count internal moves once.
export async function usdcTransfers(provider,a,from,to) {
  const holders=[...new Set(['Treasury','BuybackTreasury','OfficialStore',...vaults]
    .filter(k=>a[k]).map(k=>zeroPadValue(a[k],32).toLowerCase()))]
  check(holders.length>0 && a.USDC,'缺少本轮 USDC 或金库地址')
  const transfer=topicHash('Transfer(address,address,uint256)')
  const [outgoing,incoming]=await Promise.all([
    scan(provider,a.USDC,from,to,[transfer,holders]),
    scan(provider,a.USDC,from,to,[transfer,null,holders]),
  ])
  return outgoing.concat(incoming.filter(log=>!holders.includes(log.topics[1].toLowerCase())))
}

export async function readActivation(c,a,at) {
  const [currency,other,decimals,quote,balance]=await Promise.all([
    c.Genesis.paymentTokens(0,at), c.Genesis.paymentTokens(1,at), c.USDC.decimals(at),
    c.Genesis.quotes(a.USDC,at), c.USDC.balanceOf(a.Treasury,at),
  ])
  check(getAddress(currency)===addr(a.USDC) && other===ZeroAddress && decimals===6n,'激活币种或 USDC 精度与本轮不符')
  return {price:String(quote.price),balance:formatUnits(balance,6)}
}

export function indexEvents(s, logs, contracts, addresses) {
  // One balance per physical holder, regardless of manifest key order.
  const physical = physicalRoles(addresses)
  const byAddress = Object.fromEntries(physical.map(n => [ll(addresses[n]), n]))
  s.vaultRoles = vaults.filter(n => physical.includes(n))
  // A merged address may emit events from both interfaces. Resolve the
  // logical source by topic before parsing, so each log is applied once.
  const eventRoles = new Map()
  for (const [role, names] of [
    ['RoundPolicy', ['SpeedChanged', 'PauseChanged', 'WishLimitsChanged', 'MaxLifespanChanged']],
    ['GenesisPlan', ['Prepared', 'Finalized']],
  ]) {
    if (!addresses[role] || physical.includes(role)) continue
    for (const name of names) {
      const event = contracts[role].interface.getEvent(name)
      if (event) eventRoles.set(ll(addresses[role]) + '/' + event.topicHash, role)
    }
  }
  const rows = new Map(s.rows.map((r) => [r.key, r])),
    ids = new Map(),
    changes = [],
    moves = []
  const byDesign = new Map(s.rows.map((r) => [key(r), r]))
  const token = (asset, id) => ids.get(tokenKey(asset, id))
  for (const r of s.rows) if (!unique(r.c)) ids.set(tokenKey(r.collection, r.id), r)
  for (const log of logs) {
    const contract = eventRoles.get(ll(log.address) + '/' + log.topics[0]) ?? byAddress[ll(log.address)],
      event = contracts[contract].interface.parseLog(log)
    // Marketplace.Listed is a player order. Only OfficialStore.Listed can
    // modify the official inventory, even though both events share a name.
    if (!event || (contract==='Marketplace' && event.name!=='FeeChanged')) continue
    const { args: a, name } = event
    if (name === 'Registered') {
      const c = Number(a[0]),
        g = Number(a[1]),
        id = String(a[2])
      if (g === 1) continue
      const r = design(c, g, id, plain(a[4]), Number(a[3]))
      if (rows.has(r.key)) throw Error('重复的款式登记')
      s.rows.push(r)
      rows.set(r.key, r)
      byDesign.set(key(r), r)
      if (!unique(c)) ids.set(tokenKey(r.collection, id), r)
    }
    if (name === 'CharacterBound') ids.set(tokenKey('GenesisCharacters', a[0]), rows.get(uid(0, a[1], a[2])))
    if (name === 'Tamed' && a[3] === 1n) ids.set(tokenKey('Wildlife', a[1]), rows.get(uid(3, 1, a[2])))
    if (contract === 'MintController' && name === 'Issued') {
      const r = byDesign.get(a[0])
      if (r && unique(r.c)) ids.set(tokenKey(r.collection, a[2]), r)
    }
    if (name === 'PropertyRegistered') {
      const r = rows.get(uid(a[1], a[2], a[0]))
      if (r) r.climate = Number(a[3])
      else changes.push({ property: uid(a[1], a[2], a[0]), climate: Number(a[3]) })
    }
    if (name === 'Configured') {
      const r = byDesign.get(a[0])
      if (r) {
        r.terms = plain(a[2])
        r.version = String(a[1])
        r.recipe = a[3].map(plain)
      }
    }
    if (name === 'Priced') {
      const r = byDesign.get(a[0])
      if (r) r.price = plain(a[1])
    }
    if (name === 'Budget') s.budgets[Number(a[0])] = String(a[1])
    if (name === 'Transfer' && groups.includes(contract)) moves.push([contract, a[0], a[1], a[2], 1n])
    if (name === 'TransferSingle') moves.push([contract, a[1], a[2], a[3], a[4]])
    if (name === 'TransferBatch') a[3].forEach((id, i) => moves.push([contract, a[1], a[2], id, a[4][i]]))
    // A repurchase emits the absolute new Listed count. Its Settled event
    // must not add it again. ProduceBurned is an audit record only, since
    // TransferSingle and (if needed) Listed already updated both balances.
    if (contract === 'OfficialStore' && (name === 'Listed' || (name === 'Settled' && !a[3])))
      changes.push({
        stock: true,
        asset: name === 'Listed' ? a[0] : a[1],
        id: name === 'Listed' ? a[1] : a[2],
        listed: name === 'Listed' ? a[2] : -a[4],
      })
    const cash =
      name === 'Transfer' &&
      !groups.includes(contract) &&
      [a[0], a[1]].some((x) =>
        [...vaults, 'Treasury', 'OfficialStore', 'BuybackTreasury'].includes(byAddress[ll(x)]),
      )
    if (
      cash ||
      contract === 'RoundPolicy' ||
      (contract === 'Marketplace' && name==='FeeChanged') ||
      (contract === 'Habitat' && ['PetRuleChanged','SpawnRuleChanged','ScoutCooldownChanged','EquipLimitChanged','PetTuningChanged','RepairPriceChanged'].includes(name)) ||
      contract === 'FarmBalance' ||
      (contract === 'TalentLogic' && ['EffectSet','FillSet','DurabilitySet','MaterialSet'].includes(name)) ||
      (contract === 'NpcBoard' && ['NpcChanged', 'NpcRemoved', 'BudgetsChanged', 'QuestScaleChanged', 'QuestTermsChanged'].includes(name)) ||
      [
        'Registered',
        'Configured',
        'Priced',
        'Listed',
        'ProduceBurned',
        'AnimalTermsChanged',
        'AnimalRepurchased',
        'Budget',
        'TalentChanged',
        'BaseURIChanged',
        'ImageChanged',
        'QuoteChanged',
        'Settled',
        'Withdrawn',
        'EditionOpened',
        'DesignCapacity',
        'Prepared',
        'Finalized',
      ].includes(name) ||
      (name === 'Issued' && contract === 'MintController')
    ) {
      const item = {
        event: name,
        contract,
        detail: readable(a.toObject(true)),
        block: log.blockNumber,
        tx: log.transactionHash,
        cash,
      }
      if (contract==='USDC' && name==='Transfer')
        item.label='USDC 划转 · '+formatUnits(a[2],6)+' USDC'
      if (contract==='OfficialStore' && name==='AnimalRepurchased') {
        item.key=uid(6,1,5000+Number(a[2]))
        item.label='收购活体 #'+a[1]+' · 品种 #'+(5000+Number(a[2]))+' · '+animalStages[Number(a[3])]+' · '+units(a[4])+' SEED'
      }
      if (contract==='OfficialStore' && name==='AnimalTermsChanged') {
        item.key=uid(6,1,5000+Number(a[0]))
        item.label='活体动物收购 · #'+(5000+Number(a[0]))+' · 版本 '+a[4]
      }
      if (contract === 'OfficialStore' && name === 'ProduceBurned')
        item.label = '销毁库存 · #' + a.id + ' × ' + a.units + ' · 剩余 ' + a.remaining + ' 份'
      if (contract === 'Genesis' && name === 'ImageChanged') {
        const collection = byAddress[ll(a[0])]
        const row = token(collection,a[1])
        if (row) item.key = row.key
        s.imageUris[tokenKey(collection,a[1])] = a[2]
      }
      if (name === 'TalentChanged') changes.push({ event: item, args: a })
      s.history.push(item)
    }
  }
  const scopes = new Map()
  for (let i = 0; i < 13; i++)
    scopes.set(hash(['string', 'uint8'], ['race', i]), { race: i, over: (s.race[i] = {}) })
  for (const r of s.rows)
    if (r.c < 4)
      scopes.set(hash(['string', 'uint8', 'uint32', 'uint256'], ['design', ...identity(r)]), {
        key: r.key,
        over: r.over,
      })
  for (const change of changes) {
    if (change.property) {
      rows.get(change.property).climate = change.climate
      continue
    }
    if (change.stock) {
      const r = token(byAddress[ll(change.asset)], change.id)
      if (r)
        r.listed[change.id] =
          change.listed < 0 ? add(r.listed[change.id], change.listed) : String(change.listed)
      continue
    }
    const a = change.args,
      scope = scopes.get(a[0])
    check(scope, '天赋范围无法核对')
    const field = allFields[effectIds.indexOf(Number(a[2]))]
    check(field, '未知天赋事件')
    if (a[4]) scope.over[field] = Number(a[3])
    else delete scope.over[field]
    Object.assign(change.event, { key: scope.key, race: scope.race, field, bps: a[4] ? Number(a[3]) : null })
  }
  for (const [asset, from, to, id, n] of moves) {
    const r = token(asset, id)
    check(r, '缺少 ' + asset + ' #' + id + ' 的登记事件')
    if (isZero(from)) {
      r.issued = add(r.issued, n)
      r.supply = add(r.supply, n)
      if (unique(r.c)) (r.tokens ??= []).push(String(id))
    }
    if (isZero(to)) {
      r.supply = add(r.supply, -n)
      if (unique(r.c)) r.tokens = r.tokens.filter((t) => t !== String(id))
    }
    for (const [wallet, delta] of [
      [from, -n],
      [to, n],
    ]) {
      const name = byAddress[ll(wallet)]
      if (name === 'OfficialStore') r.inventory[id] = add(r.inventory[id], delta)
      if (vaults.includes(name)) {
        const bag = ((r.vaults ??= {})[name] ??= {})
        bag[id] = add(bag[id], delta)
      }
    }
  }
  s.history.reverse()
}

async function readBudget(board, account, at) {
  const [paid, room] = await Promise.all([board.budget(account, at), board.availability(account, at)])
  const [utcDay, globalLimit, walletLimit, globalSpent, walletSpent] = Array.from(paid, String)
  const [globalReserved, walletReserved, globalAvailable, walletAvailable] = Array.from(room, String)
  return { utcDay, globalLimit, walletLimit, globalSpent, walletSpent,
    globalReserved, walletReserved, globalAvailable, walletAvailable }
}

// IDs are never reused. Removed rows have an empty name, so the visible list
// cannot be used to predict the next ID. Bound concurrent requests per batch.
async function readNpcs(board, count, at) {
  const rows = []
  for (let first = 1; first <= count; first += 12) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(count - first + 1, 12) }, async (_, i) => {
        const id = first + i
        const [name, art, categories, actions, enabled] = await board.npcs(id, at)
        return { id, name, art, categories: Number(categories), actions: Number(actions), enabled }
      }),
    )
    rows.push(...batch.filter((x) => x.name))
  }
  return rows
}

// Pin every value and the shared revision to the same block. A failed read
// invalidates the entire snapshot, so no launch defaults leak into live edits.
export async function readAnimalTerms(s,store,at) {
  if(!store.animalTerms) {s.animalTerms=null;return}
  // Read UTC usage and category budget from the same block as all 11 breeds.
  const [[,shared,,,spent],...breeds]=await Promise.all([
    store.pricing(6,1,5000,at),
    ...Array.from({length:11},(_,breed)=>store.animalTerms(breed,at)),
  ])
  s.budgets[6]=String(shared)
  s.animalCategorySpent=String(spent)
  s.animalTerms=breeds.map(([rates,units,budget,version,used,spent])=>({
    rates:Array.from(rates,Number),units:Number(units),budget:Number(budget),
    version:String(version),used:String(used),spent:String(spent),
  }))
}

export async function readFarmRules(s, rules, at) {
  s.balanceRevision = String(await rules.balanceRevision(at))
  const reads = [
    ...s.plan.crops.map((_, i) => async () => {
      const [spec, water] = await rules.cropRule(i, at)
      s.plan.crops[i] = Object.fromEntries(Object.keys(s.plan.crops[i]).map(k => [k, Number(spec[k])]))
      s.cropWater[i] = Number(water)
    }),
    ...s.plan.breeds.map((_, i) => async () => {
      const [spec, thirst, units] = await rules.breedRule(i, at)
      s.plan.breeds[i] = Object.fromEntries(Object.keys(s.plan.breeds[i]).map(k => [k, Number(spec[k])]))
      s.plan.thirst[i] = Number(thirst)
      s.breedUnits[i] = Number(units)
    }),
  ]
  for (let start = 0; start < reads.length; start += 6)
    await Promise.all(reads.slice(start, start + 6).map(read => read()))
}

export async function readItemRules(s, rules, at) {
  s.itemRevision = String(await rules.itemRevision(at))
  const reads = [
    ...Object.entries(itemEffects).map(([id, field]) => async () => {
      s.plan[field] = Number(await rules.effectBps(Number(id), at))
    }),
    ...Object.entries(waterTools).map(([id, field]) => async () => {
      const [costBps, uses] = await rules.fill(Number(id), at)
      s.plan[field] = {costBps:Number(costBps), uses:Number(uses)}
    }),
    ...Object.keys(s.durability).map(id => async () => {
      s.durability[id] = Number(await rules.durability(Number(id), at))
    }),
    ...materialIds.map(id => async () => {
      s.materialCost[id] = Number(await rules.materialCost(id, at))
    }),
  ]
  for (let start = 0; start < reads.length; start += 6)
    await Promise.all(reads.slice(start, start + 6).map(read => read()))
}

export async function readPetRules(s, habitat, at) {
  s.petRevision=String(await habitat.petRevision(at))
  for (let first=1;first<=15;first+=5) {
    await Promise.all(Array.from({length:5}, async (_,offset) => {
      const i=first+offset
      const [food,window,chance,price]=await habitat.petRule(i,at)
      s.spawnRules[i]=decodeSpawnRule(await habitat.spawnRule(i,at))
      s.petRules[i]={crop:Number(food.crop),units:Number(food.units),extra:Number(food.extra),
        extraUnits:Number(food.extraUnits),window:Number(window),chance:Number(chance),price:Number(formatUnits(price,18))}
    }))
  }
}

export async function snapshot(data, m, p, c, account) {
  const a = m.addresses,
    s = initial(data, m.genesis)
  const blockTag = Number(await p.send('eth_blockNumber', [])),
    at = { blockTag }
  const header = await p.getBlock(blockTag)
  const creation = m.receipts.find((x) => x.action === 'Genesis')
  const receipt = await p.getTransactionReceipt(creation.hash)
  check(receipt?.contractAddress === a.Genesis && receipt.status === 1, '部署收据与轮次不符')
  const watched = [
    ...groups, 'Homestead', 'Genesis', 'GenesisPlan', 'MintController', 'AttributeRegistry', 'TalentBook',
    'FarmBalance', 'Habitat', 'TalentLogic', 'OfficialStore', 'NpcBoard', 'RoundPolicy', 'Marketplace',
    'Seed', 'Treasury',
  ]
  const [gameLogs,transfers]=await Promise.all([
    scan(p,physicalRoles(a).filter(n=>watched.includes(n)).map(n=>a[n]),receipt.blockNumber,blockTag),
    usdcTransfers(p,a,receipt.blockNumber,blockTag),
  ])
  const logs=gameLogs.concat(transfers).sort((a,b)=>a.blockNumber-b.blockNumber||a.index-b.index)
  indexEvents(s, logs, c, a)
  // Earlier RC4 contracts used a flat 1 SEED price for all unquoted designs.
  if(!c.RoundPolicy.wishLimits)for(const row of s.rows)if(row.price.version==='0')row.price.sale=row.price.buyback
  s.block = blockTag
  s.account = account
  s.owners = {}
  const [wallets, supply, reserve, treasury, activation, revision, tick, seats, speed, count, questBudget, vrf, outstanding] = await Promise.all([
    c.Genesis.admitted(at),
    c.Seed.totalSupply(at),
    c.Seed.balanceOf(a.BuybackTreasury, at),
    c.Seed.balanceOf(a.Treasury, at),
    readActivation(c,a,at),
    c.TalentBook.revision(at),
    c.Homestead.gameTick(at),
    c.Genesis.seatsLeft(at),
    c.RoundPolicy.speed(at),
    c.NpcBoard.npcCount(at),
    readBudget(c.NpcBoard, account, at),
    c.RoundRandomness.reserveStatus(at),
    c.RoundRandomness.outstanding(at),
  ])
  const day = await c.Homestead.calendarAt(tick, at)
  s.quotes.USDC=activation.price
  s.tick = String(tick)
  s.speed = Number(speed)
  s.npcCount = Number(count)
  s.questBudget = questBudget
  s.vrf = { balance: String(vrf[0]), atCap: String(vrf[1]), outstanding: String(outstanding) }
  s.paused = {}
  s.totals = {
    wallets: String(wallets),
    seed: String(supply),
    reserve: String(reserve),
    treasury: String(treasury),
    USDC: activation.balance,
  }
  if (c.Seed.FIXED_SUPPLY) {
    const [cap, free, promised, pool] = await Promise.all([
      c.Seed.FIXED_SUPPLY(at), c.Seed.availableReserve(at), c.NpcBoard.reservedRewards(at), c.Seed.reservePool(at),
    ])
    check(supply === cap, 'SEED 实际发行量与固定总量不符')
    check(pool === a.BuybackTreasury && free + promised === reserve, 'SEED 储备地址或余额与任务预留不符')
    Object.assign(s.totals, {fixedSupply:String(cap), availableReserve:String(free), reservedRewards:String(promised)})
  }
  s.rev = String(revision)
  s.day = Number(day.dayIndex)
  s.clock = { night: day.night, minute: Number(day.minuteOfDay), dayBlock: Number(day.dayBlock) }
  s.free = [String(seats)]
  check(BigInt(s.history.filter((e) => e.event === 'TalentChanged').length) >= revision, '天赋事件记录不完整')
  await Promise.all([
    readFarmRules(s, c.FarmBalance, at),
    readAnimalTerms(s,c.OfficialStore,at),
    Promise.all(Object.keys(s.palettes).map(async id=>{s.palettes[id]=unpackPalette(...await c.FarmBalance.paletteAt(id,2n**64n-1n,at))})),
    readWorld(s,c,at),
    readPetRules(s, c.Habitat, at),
    readItemRules(s, c.TalentLogic, at),
    readNpcs(c.NpcBoard, s.npcCount, at).then((rows) => { s.npcs = rows }),
    ...pauseModules.map(async ([id]) => {
      s.paused[id] = await c.RoundPolicy.paused(id, at)
    }),
    ...['Genesis', 'Homestead', 'Treasury'].map(async (n) => {
      s.owners[n] = await c[n].owner(at)
    }),
    ...groups.map(async (n) => {
      s.uris[n] = await c.Genesis.baseURI(a[n], at)
    }),
    ...s.vaultRoles.map(async (n) => {
      s.vaultBalances[n] = String(await c.Seed.balanceOf(a[n], at))
    }),
    ...[1, 2].map(async (i) => {
      s.free[i] = String((await c.AttributeRegistry.genesisAvailability(i, at)).available)
    }),
    ...managed.map(async (i) => {
      const g = Number(await c.AttributeRegistry.latest(i, at))
      s.latest[i] = g
      const { registered, quantity } = await c.AttributeRegistry.edition(i, g, at)
      s.editions[i + '-' + g] = { registered: String(registered), quantity: String(quantity) }
      check(
        BigInt(s.rows.filter((r) => r.g === g && (i === 9 ? r.collection === 'Items' : r.c === i)).length) ===
          registered,
        '登记数量和事件不符',
      )
    }),
  ])
  check((await p.getBlock(blockTag)).hash === header.hash, '区块有变，请刷新')
  return s
}

export async function openRound(wallet, data, m, account) {
  check(
    ['local', 'sepolia'].includes(m.profile) &&
      m.chainId === (m.profile === 'local' ? 31337 : 84532) &&
      m.schema === 1 && m.tag === 'ver-004-rc4' && m.speed === 10 &&
      m.addresses?.FarmBalance && m.addresses.TalentBook &&
      m.addresses.NpcBoard && m.addresses.USDC &&
      (m.chainId===31337||addr(m.addresses.USDC)===circleUSDC) &&
      m.addresses.RoundPolicy,
    '仅支持 Ver. 004 RC4 部署清单',
  )
  account = addr(account)
  m = {...m, addresses:Object.freeze({...m.addresses}), codeHashes:Object.freeze({...m.codeHashes})}
  let closed = false
  const provider = new BrowserProvider(wallet, undefined, { cacheTimeout: -1, pollingInterval: 750 })
  try {
    await network(provider, m.profile)
    const a = m.addresses
    const keys = Object.keys(data.abi)
    check(
      Object.keys(a).length === keys.length && keys.every(n => Object.hasOwn(a, n)),
      '部署清单的合约地址缺失或多余',
    )
    physicalRoles(a)
    const c = Object.fromEntries(
      Object.keys(data.abi).map((n) => [n, new Contract(addr(a[n]), data.abi[n], provider)]),
    )
    await verifyLive(provider, m.profile, m, data.abi)
    check(getAddress(await c.Homestead.balanceRules()) === getAddress(a.FarmBalance), '农牧配置合约与本轮部署不符')
    try {
      await c.OfficialStore.pricing(0, 1, 0)
    } catch {
      throw Error('读取新版管理接口失败，请核对部署版本和 RPC 连接')
    }
    const genesis = await c.GenesisPlan.read()
    // Never trust the JSON values or addresses for a transaction without reconciling the chain.
    const normalized = { ...m }
    // Only clean numbers from the decoded tuple are used for editing and metadata.
    function unpack(result, type) {
      if (type.baseType === 'array') return Array.from(result, (x) => unpack(x, type.arrayChildren))
      if (type.baseType === 'tuple')
        return Object.fromEntries(type.components.map((t, i) => [t.name, unpack(result[i], t)]))
      return Number(result)
    }
    normalized.genesis = unpack(genesis, c.GenesisPlan.interface.getFunction('read').outputs[0])
    const reload = () => snapshot(data, normalized, provider, c, account)
    const state = await reload()
    const assertSession = async () => {
      check(Number(await wallet.request({ method: 'eth_chainId' })) === m.chainId, '网络已变更，请重新连接')
      const who = (await wallet.request({ method: 'eth_accounts' }))[0]
      check(!closed && who && getAddress(who) === account, '钱包已变更，请重新连接')
    }
    async function prepare(op) {
      check(Object.hasOwn(allowed, op.target) && allowed[op.target].includes(op.method), '不支持的管理操作')
      if (op.method==='setPrice'||op.method==='withdraw') {
        const [token]=op.args
        const currency=token===a.USDC?'USDC':op.method==='withdraw'&&token===a.Seed?'Seed':null
        check(currency&&(!op.token||op.token===currency),'资产与本轮清单或预览不匹配')
        if(currency==='Seed')check(op.args[1]===a.BuybackTreasury,'SEED 只能划入本轮储备')
      }
      if (op.method === 'setMaxLifespan') check(c.RoundPolicy.lifespanRevision,'本轮不支持极限寿命')
      if (op.method === 'forward') check(state.vaultRoles.includes(op.target), '请使用当前轮次的配方金库')
      await assertSession()
      check((await c[role(op.target)].owner()) === account, '当前钱包没有该操作权限')
      if (op.method==='setAnimalTerms') {
        check(c.OfficialStore.animalTerms && op.args.length===5,'本轮不支持该活体收购操作')
        const [breed,,,,expected]=animalTermsArgs(...op.args)
        check(!op.key || op.key===uid(6,1,5000+breed),'预览品种与提交参数不一致')
        const terms=await c.OfficialStore.animalTerms(breed)
        check(String(terms[3])===expected,'动物收购参数已被更新，请刷新后重新预览')
      }
      if (op.method === 'burnProduce') {
        // prepare runs once for preview and again immediately before requesting a signature.
        const [id, units, expectedHeld, expectedListed] = op.args
        const [held, listed] = await c.OfficialStore.stock(a.Farm, id)
        check(String(held) === String(expectedHeld) && String(listed) === String(expectedListed),
          '库存或在售数量已变化，请刷新后重新预览')
        check(BigInt(units) > 0n && BigInt(units) <= held, '销毁数量必须大于 0 且不超过官方库存')
      }
      const revision=revisionFor(op.method)
      if (revision) {
        check(String(await c[op.target][revision]())===String(op.args.at(-1)), '参数已被更新，请刷新后重新预览')
      } else if (op.target === 'FarmBalance') {
        check(String(await c.FarmBalance.balanceRevision()) === String(op.args.at(-1)),
          '农牧参数已被更新，请刷新后重新预览')
      }
      if (op.target === 'Habitat' && !revision) {
        check(String(await c.Habitat.petRevision()) === String(op.args.at(-1)),
          '宠物参数已被更新，请刷新后重新预览')
      }
      if (op.target === 'TalentLogic') {
        check(String(await c.TalentLogic.itemRevision()) === String(op.args.at(-1)),
          '道具参数已被更新，请刷新后重新预览')
      }
      // For legacy setters compare the relevant values with the displayed
      // block again before signing. Only Checked calls also guard inclusion.
      if (op.block != null) {
        const [id] = op.args,
          reg = c.AttributeRegistry
        const context = async (at) => {
          if (op.method === 'setPaused') return c.RoundPolicy.paused(id, at)
          if (op.method === 'addNpc') return c.NpcBoard.npcCount(at)
          if (op.method === 'editNpc' || op.method === 'removeNpc') return c.NpcBoard.npcs(id, at)
          if (op.method === 'setBudgets') {
            // Payouts and UTC rollover may change usage without changing the configured limits.
            const { globalLimit, walletLimit } = await readBudget(c.NpcBoard, account, at)
            return [globalLimit, walletLimit]
          }
          if (op.method === 'setPrice') return c.Genesis.quotes(id, at)
          if (op.method === 'setImageURI')
            return Promise.all([c.Genesis.imageURI(id,op.args[1],at), c.Genesis.baseURI(id,at)])
          if (op.method === 'setBaseURI') return c.Genesis.baseURI(id, at)
          if (op.method === 'setGeneration' || op.method === 'setDesignCapacity') {
            const g = await reg.latest(id, at)
            return [g, ...(await reg.edition(id, g, at))]
          }
          if (op.method === 'mintStock' && Number(op.args[1]) > 1) {
            const [version, n] = await c.MintController.issuance(...op.args, at)
            return [version, n]
          }
        }
        check(
          readable(await context({ blockTag: op.block })) === readable(await context({})),
          '链上设置已变化，请刷新后重新预览',
        )
      }
      const method = c[op.target][op.method]
      await method.staticCall(...op.args, { from: account })
      const gas = await method.estimateGas(...op.args, { from: account })
      const tx = await method.populateTransaction(...op.args)
      return { to: tx.to, data: tx.data, gas: String(gas), chainId: m.chainId, from: account }
    }
    async function send(op, approved, submitted = () => {}) {
      const tx = await prepare(op)
      for (const k of ['chainId', 'from', 'data', 'to'])
        check(tx[k] === approved[k], '交易内容有变，请重新预览')
      const related = []
      if (op.method==='setAnimalTerms' || op.method==='setBudgetChecked') related.push('Homestead')
      if (['forward', 'withdraw', 'setPrice'].includes(op.method)) {
        const assets = op.method === 'forward' ? ['Seed', ...groups] :
          op.method === 'withdraw' ? ['Seed', 'USDC'] : ['USDC']
        const name = assets.find(n => a[n] === op.args[0])
        check(name && (!op.token || op.token === name), '资产与本轮清单或预览不匹配')
        related.push(name)
        if (op.method === 'withdraw' && name === 'Seed' && c.Seed.FIXED_SUPPLY) {
          check(op.args[1] === a.BuybackTreasury, 'SEED 只能划入本轮储备')
          related.push('BuybackTreasury')
        }
        if (op.method === 'forward') related.push(name === 'Seed' ? 'BuybackTreasury' : 'OfficialStore')
      }
      await checkTargets(provider, m, tx, op.target, related)
      await assertSession()
      const id = await wallet.request({
        method: 'eth_sendTransaction',
        params: [{ from: account, to: tx.to, data: tx.data, chainId: '0x' + m.chainId.toString(16) }],
      })
      submitted(id)
      await confirmWalletTx(provider, tx, id)
      return id
    }
    async function detail(r, s) {
      const at = { blockTag: s.block }
      if (r.g > 1) {
        const [version, issued, limits, rules, payment] = await c.MintController.issuance(...identity(r), at)
        check(String(issued) === r.issued, '累计发行记录不一致')
        Object.assign(r, {
          version: String(version),
          terms: plain(limits),
          rules: plain(rules),
          recipe: payment.map(plain),
        })
      }
      const [price, budget, n, spent, total] = await c.OfficialStore.pricing(...identity(r), at)
      r.price = plain(price)
      s.budgets[r.c] = String(budget)
      r.usage = { units: String(n), spent: String(spent), category: String(total) }
    }
    await assertSession()
    return {
      state,
      contracts: c,
      manifest: normalized,
      account,
      reload,
      questBudget: (player, blockTag) => readBudget(c.NpcBoard, addr(player), { blockTag }),
      prepare,
      send,
      detail,
      close: () => { closed = true; provider.destroy() },
    }
  } catch (e) {
    provider.destroy()
    throw e
  }
}
