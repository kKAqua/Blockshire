// Base Sepolia qa-001. Local strings and guides follow Bestiary.sol @ 3b43a64.
// Prices, inventory, cycles, deadlines and the encounter itself come from the wallet's round.
const animals = '鸡 奶牛 绵羊 猪 鸭 蜜蜂 孔雀 水牛 羊驼 牦牛 驯鹿'.split(' ')
const products = '鸡蛋 牛奶 羊毛 松露 鸭蛋 蜂蜜 彩羽 水牛奶 羊驼毛 牦牛奶 鹿角'.split(' ')
const crops = '小麦 胡萝卜 土豆 番茄 玉米 南瓜 草莓 甘蔗 香蕉 菠萝 椰子 咖啡豆 蓝莓 蔓越莓 冰晶花 四叶草'.split(' ')
const names = '萌芽史莱姆 四叶兔 蜜糖熊 翡翠神鹿 大地幼龙 椰子蟹 芒果鹦鹉 泡泡龟 珊瑚凤凰 利维坦幼兽 雪团子 霜雪狐 极光猫头鹰 水晶狼 极寒幼龙'.split(' ')
const fronts = 'sprout-slime clover-rabbit honey-bear emerald-stag earth-dragon coconut-crab mango-parrot bubble-turtle coral-phoenix leviathan snow-puff frost-fox aurora-owl crystal-wolf ice-dragon'.split(' ')
const habitats = ['green-plains', 'sunny-coast', 'frost-highlands']
const ranks = ['未开放', '普通', '稀有', '史诗', '传说', '神话']
const unit = 10n ** 18n
const tierOf = species => (species - 1) % 5 + 1
const eq = (a,b) => a.toLowerCase() === b.toLowerCase()
const ids = (n, offset = 0) => Array.from({length:n}, (_, i) => offset + i)
const sameBlock = ctx => ({blockTag:ctx.block})
const pct = basisPoints => Number(basisPoints) / 100 + '%'
const shorten = a => a.slice(0, 6) + '…' + a.slice(-4)
const num = n => n.toLocaleString('en-US')
const item = id => `<img class="wl-item" src="./art/nft/items/${id}.png" alt="">`
const portrait = id => `<img class="wl-creature" src="./art/monsters/${habitats[Math.floor((id - 1) / 5)]}/${fronts[id - 1]}/front.png" alt="">`

async function inventory(ctx, keys) {
  const balances = await ctx.contracts.FarmItems.balanceOfBatch(keys.map(() => ctx.account), keys, sameBlock(ctx))
  return Object.fromEntries(keys.map((id, i) => [id, balances[i]]))
}

// Ranch.sol only assigns the breed table in its constructor. Cache just that
// immutable table per deployed contract, never holdings or pen state.
const tables = new Map()
async function breeds(ctx) {
  const key = ctx.addresses.Wildlife
  if (!tables.has(key)) {
    const entries = await Promise.all(animals.map(async (_, id) => {
      const b = await ctx.contracts.Wildlife.breeds(id, sameBlock(ctx))
      return { id, cost:b.cost * unit, blocks:Number(b.blocks), food:Number(b.food), qty:Number(b.amount),
        rates:[b.plains, b.coast, b.highlands].map(Number) }
    }))
    tables.set(key, entries)
  }
  return tables.get(key)
}

async function ranchData(ctx) {
  const {contracts, equipment, account, addresses} = ctx
  const region = equipment.farm - 2000
  if (!habitats[region]) return {pens:[], noFarm:true}
  const [pens, stock, allowance, catalog] = await Promise.all([
    Promise.all(ids(3).map(async slot => {
      const p = await contracts.Wildlife.pens(account, slot, sameBlock(ctx))
      return {animal:Number(p.animal), occupied:p.occupied, ready:Number(p.ready)}
    })),
    inventory(ctx, [...ids(11,5000), ...ids(11,6000), ...ids(16,4000)]),
    contracts.Seed.allowance(account, addresses.Wildlife, sameBlock(ctx)),
    breeds(ctx)
  ])
  // cycle() rounds up; zero means the climate does not permit this animal.
  const allowed = catalog.filter(b => b.rates[region]).map(b => ({
    ...b, cycle: Math.ceil(b.blocks * b.rates[region] / 10)
  }))
  return {pens, stock, allowance, allowed}
}

// Wildlife is a non-enumerable ERC-721. Begin with known token IDs and
// explore a bounded page of older IDs each refresh. Recheck every owner on
// each read, including cached candidates, to catch transfers and burns.
const scans = new Map()
async function ownedPets(ctx, count) {
  if (!count) return {pets:[]}
  const {account, addresses, contracts:{Wildlife:w, Seed:s}} = ctx
  const at = sameBlock(ctx)
  const [issued, reserve] = await Promise.all([w.issued(at), s.balanceOf(addresses.Wildlife, at)])
  const key = addresses.Wildlife + ':' + account
  const prev = scans.get(key)
  const candidates = new Set(prev?.owned || [])
  async function owned(id) {
    try {
      return eq(await w.ownerOf(id, at), account) ? id : null
    } catch (e) {
      if (e.revert?.name === 'ERC721NonexistentToken' || e.data?.startsWith?.('0x7e273289')) return null
      throw e
    }
  }
  const found = (await Promise.all([...candidates].map(owned))).filter(Boolean)
  let cursor = prev?.issued === issued && prev.cursor > 0n ? prev.cursor : issued
  for (let page = 0; page < 2 && cursor > 0n && found.length < count; page++) {
    const batch = []
    while (batch.length < 5 && cursor > 0n) {
      if (!candidates.has(cursor)) batch.push(cursor)
      cursor--
    }
    found.push(...(await Promise.all(batch.map(owned))).filter(Boolean))
  }
  scans.set(key, {owned:found, cursor:found.length === count ? 0n : cursor, issued})
  const pets = await Promise.all(found.map(async id => {
    const pet = await w.pets(id, at)
    const species = Number(pet.species)
    const {price} = await w.stats(tierOf(species), at)
    return {id, species, price, tamer:pet.tamer, born:pet.born, generation:pet.generation, bonus:pet.bonus}
  }))
  return {pets, reserve}
}

async function randomRequest(ctx, encounter) {
  const {addresses, contracts:{RoundRandomness:relay}} = ctx
  const local = encounter.request
  const key = await relay.vrfId(addresses.Wildlife, local, sameBlock(ctx))
  const record = await relay.requests(key, sameBlock(ctx))
  if (!local || !key || !eq(record.consumer, addresses.Wildlife) || record.localId !== local ||
      ![1,2,3].includes(Number(record.state))) throw Error('秘境请求编号与本轮随机合约不匹配，请刷新。')
  return {key, state:Number(record.state)}
}

async function meal(ctx, species) {
  const {contracts:{Wildlife:w, Homestead:h}, account} = ctx
  const at = sameBlock(ctx)
  const [r, stats, race] = await Promise.all([w.recipe(species, at), w.stats(tierOf(species), at), h.raceOf(account, at)])
  const needs = [[Number(r.crop), r.units]]
  if (r.extraUnits) needs.push([Number(r.extra), r.extraUnits])
  const stock = await inventory(ctx, needs.map(([i]) => 4000 + i))
  const foods = needs.map(([id, amount]) => ({id, amount, have:stock[4000 + id]}))
  return {foods, chance:race === 8n ? stats.chance * 115n / 100n : stats.chance, bonus:stats.bonus}
}

async function scoutData(ctx) {
  const {contracts:{Wildlife:w}, account, equipment} = ctx
  const at = sameBlock(ctx)
  const [e, used, boost] = await Promise.all([w.encounter(account, at), w.slotsUsed(account, at), w.boost(account, at)])
  const encounter = {stage:Number(e.stage), region:Number(e.region), species:Number(e.species), eligible:Number(e.eligible),
    attempts:Number(e.attempts), chance:e.chance, generation:e.generation, request:e.request,
    requestedAt:Number(e.requestedAt), wonAt:Number(e.wonAt), deadline:Number(e.deadline)}
  const {stage, species} = encounter
  const count = Number(used) - (stage ? 1 : 0)
  if (count < 0 || used > 3n || stage > 4 || (stage >= 2 && !names[species-1])) {
    throw Error('秘境状态有变化，请重新同步。')
  }
  async function encounterData() {
    if (stage === 1 || stage === 3) return {vrf:await randomRequest(ctx, encounter)}
    if (stage === 2 && ctx.block < encounter.deadline) return {meal:await meal(ctx, species)}
    if (stage === 0 && equipment.farm) {
      const [c, next, cooldown] = await Promise.all([w.conditions(account, at), w.nextPeriod(account, at), w.cooldown(account, at)])
      if (Number(c.farmId) !== equipment.farm) throw Error('农场已变更，请刷新后再侦察。')
      return {conditions:c, nextBlock:Math.max(Number(next) * 300, Number(cooldown))}
    }
    return {}
  }
  const [scene, holdings, budget] = await Promise.all([
    encounterData(),
    // A failed optional collection lookup must not prevent a timed feeding.
    ownedPets(ctx, count).catch(() => ({pets:[], collectionError:true})),
    (stage === 0 || stage === 2) && ctx.provider
      ? ctx.provider.getBalance(ctx.addresses.RoundRandomness, ctx.block).catch(() => undefined)
      : undefined
  ])
  return {encounter, count, used:Number(used), boost, budget, ...scene, ...holdings}
}

export async function loadWildlife(ctx, tab) {
  if (tab === 'ranch') return ranchData(ctx)
  if (tab === 'scout') return scoutData(ctx)
  throw Error('未知的领地')
}

const row = (left, right) => `<div class="wl-row"><strong>${left}</strong><small>${right}</small></div>`
const note = text => `<small>${text}</small>`
const card = html => `<div class="wl-card">${html}</div>`
const title = (icon, main, sub) => `<div class="wl-title">${icon}<div><strong>${main}</strong>${note(sub)}</div></div>`
const buttons = html => `<div class="wl-buttons">${html}</div>`
const call = (ui, label, method, args, detail, disabled = false, className = '') =>
  ui.action(label, 'Wildlife', method, args, {detail, disabled, className})

function penPanel(ctx, data, ui, index) {
  const pen = data.pens[index]
  const selected = pen.occupied ? pen.animal : Number(ui.get('animal', '0'))
  const breed = data.allowed.find(b => b.id === selected) || (!pen.occupied && data.allowed[0])
  if (!breed) return note('栏位与当前农场气候不匹配，请重新同步。')
  const {id, cost, qty, food, cycle} = breed
  const name = animals[id], product = products[id]
  const feed = `${crops[food]} × ${qty}`, amount = data.stock[4000 + food]
  const owned = data.stock[5000 + id], price = num(cost / unit) + ' SEED'
  const details = title(item(5000 + id), name + (pen.occupied ? ' · 在栏' : ' × ' + owned),
    `${feed} → ${product} × 1　·　${num(cycle)} 块`)
  const status = row(`饲料 · ${crops[food]} × ${amount}`, `${product}库存 ${data.stock[6000 + id]}`)
  const slot = `${index + 1} 号栏`
  if (pen.ready) {
    const remaining = Math.max(0, pen.ready - ctx.block)
    const meter = `<progress aria-label="生产进度" value="${Math.max(0, cycle - remaining)}" max="${cycle}"></progress>`
    const timing = row(remaining ? '还需 ' + num(remaining) + ' 个区块' : '产物已备好', '收取区块 #' + pen.ready)
    const harvest = call(ui, '收取' + product + ' × 1', 'collect', [index], `收取${slot}的${product}，动物会留在栏内。`, !!remaining)
    return card(details + meter + timing + harvest + note('收取产物后，可以再次喂食或出栏。'))
  }
  if (pen.occupied) {
    const start = call(ui, '喂食' + feed, 'feedAnimal', [index], `从背包扣除${feed}。生产${num(cycle)} 个区块后可收取${product}。`, amount < qty)
    const remove = call(ui, '出栏', 'removeAnimal', [index], `把${slot}的${name}放回背包，空出栏位。`, false, 'secondary')
    return card(details + status + buttons(start + remove) +
      note(amount < qty ? `还缺 ${BigInt(qty)-amount} 份${crops[food]}。可去农场种植或到市场购买。` : '喂食会启动生产，收取产物前无法出栏。'))
  }
  let action, hint
  if (owned > 0n) {
    action = call(ui, `${name}入栏 · ${slot}`, 'stableAnimal', [index, id], `把背包里的${name}移到${slot}。出栏后可取回。`)
    hint = '喂食后开始生产。切换农场前需清空全部栏位。'
  } else {
    const missing = ctx.seed < cost
    const needApproval = data.allowance < cost
    action = needApproval
      ? ui.action('授权 ' + price, 'Seed', 'approve', [ctx.addresses.Wildlife, cost],
        {disabled:missing, detail:`允许 Wildlife 使用 ${price}。购买${name}还需单独确认。`})
      : call(ui, `购买${name} · ${price}`, 'buyAnimal', [id], `支付 ${price}，获得${name} × 1。购买后可将其移到空栏。`, missing)
    hint = missing ? 'SEED 余额不足。' : needApproval ? '先授权，再购买。动物会放入背包。' : '购买后再次确认入栏。'
  }
  const tiles = data.allowed.map(b => {
    const count = data.stock[5000 + b.id]
    const caption = count > 0n ? '持有 ' + count : num(b.cost / unit) + ' SEED'
    return `<div class="wl-tile ${b.id === id ? 'is-picked' : ''}">${item(5000 + b.id)}
      ${ui.choose(animals[b.id], 'animal', String(b.id), b.id === id)}${note(caption)}</div>`
  }).join('')
  return card(details + status + action + note(hint)) +
    row('牧场商店', '本地可养 ' + data.allowed.length + ' 种') + `<div class="wl-grid">${tiles}</div>`
}

function ranchPanel(ctx, data, ui) {
  if (data.noFarm) return note('装配农场后即可使用牧场。')
  const selected = Number(ui.get('pen','0'))
  const index = data.pens[selected] ? selected : 0
  const tabs = data.pens.map((p, i) => {
    const state = !p.occupied ? '空栏' : !p.ready ? '可喂食' : p.ready <= ctx.block ? '可收取' : '生产中'
    return `<div class="wl-pen ${i === index ? 'is-picked' : ''}">
      ${ui.choose(`${i+1} · ${p.occupied ? animals[p.animal] : '空栏'}`, 'pen', String(i), i === index)}
      ${note(p.occupied ? state : '可入栏')}</div>`
  }).join('')
  const haul = products.map((label, i) => data.stock[6000 + i] > 0n
    ? `<span>${item(6000 + i)}${label} × ${data.stock[6000 + i]}</span>` : '').join('')
  return `<div class="wl-pens">${tabs}</div>` + penPanel(ctx, data, ui, index) +
    (haul ? row('产物背包','每次收取 1 件') + `<div class="wl-products">${haul}</div>` : '')
}

function idlePanel(ctx, data, ui) {
  const {conditions:c, used, nextBlock} = data
  if (!c) return card('装配农场后才能进入秘境。已驯服的宠物仍可领取。')
  const wait = Math.max(0, nextBlock - ctx.block)
  const rank = Number(c.eligible)
  const phase = Math.floor(ctx.block / 300) % 12
  const local = [null, 15, 10, 14][Number(c.region)]
  const hint = used >= 3 ? '宠物栏已满，需先腾出一个位置。'
    : wait ? `冷却中，还需 ${num(wait)} 个区块。恢复区块 #${nextBlock}。`
    : !rank ? '在本地累计采摘 10 次，并保留至少 1 种在田作物。'
    : data.budget === 0n ? '本轮随机数预算已用完，需等待补充。'
    : '本次侦察有 20% 的机会遇到生物。每个周期最多侦察一次。'
  const status = row('农场 Lv.' + c.level, `阶段 ${phase}/11 · 每阶段 300 块`) +
    row(`已采摘 ${num(c.harvests)} 次`, `在田 ${c.kinds} 种`) +
    row('最高品质 · ' + ranks[rank], crops[local] + (c.matureLocal ? '已成熟' : '未成熟'))
  const scout = call(ui, '侦察秘境', 'scout', [], '将预留一个宠物栏，使用本轮共享的 VRF 预算。未遇到生物也会进入冷却。', used >= 3 || !!wait || !rank || data.budget === 0n)
  const first = (Number(c.region) - 1) * 5 + 1
  const guide = title(portrait(first), `常见访客 · ${names[first - 1]}`, `每次投喂${crops[[0,7,2][Number(c.region) - 1]]} × 5，最多 3 次。`)
  return card(status + note(hint) + scout) + guide
}

function waitingPanel(ctx, data, ui) {
  const {encounter:e, vrf:{state, key}} = data
  const elapsed = Math.max(0, ctx.block - e.requestedAt)
  const headline = e.stage === 1 ? '侦察中' : '已投喂 · ' + names[e.species-1] + ' · ' + pct(e.chance)
  let help = '', controls = ''
  if (state === 1) {
    help = '正在等待随机结果。请保留原请求，稍后刷新。'
    if (elapsed >= 600) {
      controls = call(ui, '记录原请求状态', 'retry', [e.request],
        '仅记录原请求状态，会消耗 Gas，不会重抽、重复扣料或加速回调。', false, 'secondary')
      help += '超过 600 块后可以记录状态，不会加速回调。'
    }
  } else if (state === 2) {
    help = '随机结果已保存，重送后请再次核对结果。'
    controls = ui.action('重送随机结果', 'RoundRandomness', 'deliver', [key],
      {detail:'重送已保存的随机结果。不会重抽或重复扣料。'})
  } else help = '随机结果已送达，请刷新查看。'
  return card(row(headline, `已等 ${num(elapsed)} 块`) + note(help) + controls +
    note(`本地请求 #${e.request} · ${['','Pending','Ready','Delivered'][state]}`) + note('VRF #' + key))
}

function encounterPanel(ctx, data, ui) {
  const e = data.encounter
  if (e.stage === 0) return idlePanel(ctx, data, ui)
  if (e.stage === 1 || e.stage === 3) return waitingPanel(ctx, data, ui)
  const name = names[e.species - 1]
  const info = title(portrait(e.species), name, `${ranks[tierOf(e.species)]} · 第 ${e.generation} 代`)
  if (e.stage === 4) {
    return card(info + note(`在区块 #${e.wonAt} 驯服成功！领取后，宠物将自动为作物加速。`) +
      call(ui, '领取宠物 NFT', 'claimPet', [], `将${name}铸造到当前钱包，使用已预留的宠物栏。`))
  }
  if (e.deadline <= ctx.block) {
    return card(info + note(`访客已在区块 #${e.deadline} 离开。清理后可释放预留的宠物栏。`) +
      call(ui, '清理过期遭遇', 'expire', [ctx.account], '结束本次遭遇，释放预留的宠物栏并进入 300 块冷却。'))
  }
  const {foods, chance, bonus} = data.meal
  const ready = foods.every(f => f.have >= f.amount)
  const list = foods.map(f => row(`${item(4000 + f.id)} ${crops[f.id]} × ${f.amount}`, '库存 ' + f.have)).join('')
  const cost = foods.map(f => crops[f.id] + ' × ' + f.amount).join('、')
  const button = call(ui, data.budget === 0n ? '等待补充随机数预算' : ready ? '投喂 · ' + pct(chance) : '材料不足 · 成功率 ' + pct(chance), 'feed', [],
    `消耗${cost}，使用共享 VRF 预算。成功率 ${pct(chance)}。失败也会扣除材料。`, !ready || e.attempts >= 3 || data.budget === 0n)
  return card(info + row(`剩余 ${3-e.attempts} 次投喂`, `生长加成 +${pct(bonus)}`) + list + button +
    note(`还剩 ${e.deadline - ctx.block} 块。交易须在区块 #${e.deadline} 之前上链。已受理的投喂可在到期后结算。`))
}

function petCollection(ctx, data, ui) {
  if (!data.count) return ''
  const reserve = data.reserve === undefined ? '' : `回收池 ${num(data.reserve / unit)} SEED`
  const list = data.pets.map(p => {
    const titleLine = title(portrait(p.species), `${names[p.species - 1]} #${p.id}　+${pct(p.bonus)}`,
      `第 ${p.generation} 代 · 诞生区块 #${p.born}`)
    const info = row('初始驯服者', eq(p.tamer,ctx.account) ? '我' : shorten(p.tamer))
    const cost = num(p.price / unit) + ' SEED'
    let controls
    if (p.price > data.reserve) controls = note(`报价 ${cost} · 回收池余额不足`)
    else if (ui.get('recyclePet','') === String(p.id)) {
      controls = note('回收会永久销毁这只宠物 NFT，无法撤销。') + buttons(
        ui.choose('取消', 'recyclePet', '') +
        call(ui, '确认销毁', 'recycle', [p.id], `永久销毁${names[p.species-1]} #${p.id}，领取 ${cost}。无法撤销。`, false, 'wl-burn'))
    } else controls = ui.choose('查看回收 · ' + cost, 'recyclePet', String(p.id))
    return card(titleLine + info + controls)
  }).join('')
  const partial = data.collectionError ? '宠物档案读取失败，请刷新后重试。'
    : data.count > data.pets.length ? '正在逐页核对持有者，刷新可继续查询。' : ''
  return row(`我的宠物 · ${data.count}`, reserve) + list + (partial ? note(partial) : '')
}

export function renderWildlife(ctx, data, ui, tab) {
  const panel = tab === 'ranch' ? ranchPanel(ctx, data, ui)
    : row(`宠物栏 ${data.used} / 3`, '宠物基础加成 +' + pct(data.boost)) +
      encounterPanel(ctx, data, ui) + petCollection(ctx, data, ui)
  return `<section class="wl-panel">${panel}</section>`
}
