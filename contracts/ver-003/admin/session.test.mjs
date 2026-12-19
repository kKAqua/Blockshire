import { mechanics, presetRows, provenance, isSuggested } from './presets.mjs'
import { bonusFields, specialFields, allFields, effectIds } from '../scripts/talents.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { JsonRpcProvider, ZeroAddress } from 'ethers'
import { json, catalog, deployRound } from '../scripts/rounds.mjs'
import {
  metadata,
  requireRc3Catalog,
  pathOf,
  validatePlan,
  cropCare,
  validateTerms,
  validateNpc,
  pauseModules,
  applyDemo,
  draftPreview,
  design,
  initial,
  emptyTerms,
  emptyRules,
  current,
  seed,
  zeros,
  units,
} from './model.mjs'
import { openRound } from './chain.mjs'
const sample = () => ({
  plan: json('config/genesis.example.json'),
  rows: json('admin/catalog.json').map(([collection, id, category, name, zh]) => ({
    collection,
    id,
    name,
    category,
    zh,
  })),
})
test('catalog, token units and zero override', () => {
  const s = initial(sample()),
    r = s.rows[0]
  assert.equal(s.rows.length, 95)
  assert.equal(r.c, 0)
  s.race[0] = { fertilize: 2000 }
  r.over.fertilize = 0
  assert.equal(current(s, r).fertilize, 0)
  delete r.over.fertilize
  assert.equal(current(s, r).fertilize, 2000)
  assert.equal(units(seed('100.000000000000000001')), '100.000000000000000001')
  assert.throws(() => seed('1e3'))
})
test('NPC services, retired IDs, exact daily caps, pauses and all inventory types in the sandbox', async () => {
  const s = draftPreview(sample())
  const board = (method, ...args) => applyDemo(s, { target: 'NpcBoard', method, args })
  assert.deepEqual(s.npcs.map((x) => [x.id, x.categories, x.actions]), [
    [1, 1 << 7, 3], [2, 0xff00, 7], [3, 1 << 5, 3],
  ])
  validateNpc('店'.repeat(32), 'a'.repeat(512), 65535, 7)
  assert.throws(() => validateNpc('店'.repeat(33), '', 1, 1))
  assert.throws(() => validateNpc('x', 'a'.repeat(513), 1, 1))
  assert.throws(() => validateNpc('x', '', 65536, 1))
  assert.throws(() => validateNpc('x', '', 1, 8))
  board('addNpc', '独立任务', '', 0, 0)
  board('editNpc', 4, '商人', 'art', 4096, 1, false)
  assert.deepEqual(s.npcs.at(-1), {
    id: 4, name: '商人', art: 'art', categories: 4096, actions: 1, enabled: false,
  })
  board('removeNpc', 4)
  assert.throws(() => board('editNpc', 4, '商人', '', 0, 0, true))
  board('addNpc', '新店', '', 1, 3)
  assert.equal(s.npcs.at(-1).id, 5)
  const global = seed('2345.000000000000000001', 256)
  s.questBudget.globalSpent = seed(8)
  board('setBudgets', global, '0')
  assert.equal(s.questBudget.globalLimit, global)
  assert.equal(s.questBudget.globalSpent, seed(8))
  assert.equal(s.questBudget.walletLimit, '0')
  const mint = (r) => applyDemo(s, { key: r.key, method: 'mintStock', args: [r.c, r.g, r.id] })
  for (const [id] of pauseModules) {
    applyDemo(s, { method: 'setPaused', args: [id, true] })
    assert.equal(s.paused[id], true)
    if (id === 2) assert.throws(() => mint(s.rows.at(-1)), /暂停/)
    applyDemo(s, { method: 'setPaused', args: [id, false] })
  }
  for (const r of s.rows.filter((r) => r.c >= 4)) {
    mint(r)
    assert.equal(r.inventory[r.id], '1')
    if (r.c < 11) continue
    r.price.sale = seed('3.75')
    const facts = JSON.stringify(mechanics(s, r).facts)
    assert.match(facts, /3.75 SEED/)
    assert.match(facts, /销毁/)
    assert.doesNotMatch(facts, /免费维护/)
    const { doc } = await metadata(s, r, { attributes: [] })
    assert.equal(doc.attributes.find((a) => a.trait_type === 'Durability').value, r.c === 14 ? 1 : 100)
  }
})
test(
  'dashboard reads and writes against a verified Anvil round with injected RPC',
  { timeout: 120000 },
  async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'bs-admin-'))
    const server = createServer()
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const port = server.address().port
    server.close()
    await once(server, 'close')
    const proc = spawn('anvil', [
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--silent',
      '--hardfork',
      'cancun',
    ])
    t.after(() => {
      proc.kill()
      rmSync(root, { recursive: true, force: true })
    })
    const url = 'http://127.0.0.1:' + port
    for (let i = 0; i < 80; i++) {
      try {
        await fetch(url)
        break
      } catch {
        await new Promise((done) => setTimeout(done, 50))
      }
    }
    const p = new JsonRpcProvider(url, 31337, { cacheTimeout: -1, pollingInterval: 35 })
    t.after(() => p.destroy())
    const admin = await p.getSigner(0),
      guest = await p.getSigner(1)
    const genesis = json('config/genesis.dashboard.json')
    const m = await deployRound(admin, 'local', 'ver-003-rc3', { root, genesis, speed: 10 })
    const data = {
      ...sample(),
      abi: Object.fromEntries(Object.entries(catalog(true)).map(([name, a]) => [name, a.abi])),
    }
    let who = admin.address
    const wallet = {
      request: ({ method, params }) => (method === 'eth_accounts' ? [who] : p.send(method, params || [])),
    }
    const extra = structuredClone(m)
    extra.addresses.Other = m.addresses.Seed
    await assert.rejects(openRound(wallet, data, extra, who), /地址/)
    const wrong = structuredClone(m)
    wrong.genesis.characters[0].growth++
    await assert.rejects(openRound(wallet, data, wrong, who), /configuration mismatch/)
    who = guest.address
    const user = await openRound(wallet, data, m, guest.address)
    await assert.rejects(
      user.prepare({ target: 'AttributeRegistry', method: 'setGeneration', args: [2, 2] }),
      /权限/,
    )
    await assert.rejects(user.prepare({ target: 'NpcBoard', method: 'removeNpc', args: [1] }), /权限/)
    await assert.rejects(user.prepare({ target: 'RoundPolicy', method: 'setPaused', args: [4, true] }), /权限/)
    user.close()
    who = admin.address
    const x = await openRound(wallet, data, m, who)
    t.after(() => x.close())
    assert.deepEqual(x.state.plan, genesis)
    const at = { blockTag: x.state.block }
    const tick = await x.contracts.Homestead.gameTick(at)
    assert.equal(x.state.tick, String(tick))
    assert.equal(x.state.speed, m.speed)
    const calendar = await x.contracts.Homestead.calendarAt(tick, at)
    assert.deepEqual(x.state.clock, {
      night: calendar.night,
      minute: Number(calendar.minuteOfDay),
      dayBlock: Number(calendar.dayBlock),
    })
    for (const r of x.state.rows.filter((r) => r.c < 4)) {
      const special = await x.contracts.TalentLogic.specialAt(r.c, 1, r.id, 0)
      assert.deepEqual(
        Array.from(special, Number),
        specialFields.map((k) => r.base[k]),
      )
      const { bonuses } = await x.contracts.AttributeRegistry.profile(r.c, 1, r.id)
      for (const k of bonusFields) assert.equal(Number(bonuses[k]), r.base[k], r.key + ' ' + k)
    }
    for (const r of presetRows(x.state, 0)) {
      const t = await x.contracts.Genesis.assetTraits(m.addresses.Items, r.id)
      if (r.c === 8 || r.c === 10)
        assert.equal(Number(t.bonusBps), r.c === 8 ? genesis.fertilizerBps : genesis.feedBps)
      else if (r.c >= 13) {
        assert.equal(Number(t.category), r.c)
        assert.equal(Number(t.usesPerFill), 0)
      } else {
        const tool = r.c === 11 ? genesis.can : genesis.bucket
        assert.deepEqual([Number(t.wellCostBps), Number(t.usesPerFill)], [tool.costBps, tool.uses])
      }
    }
    for (const [input, output, n] of [
      [6000, 7000, 2],
      [6001, 7000, 1],
      [4000, 7001, 2],
      [4004, 7001, 1],
    ]) {
      assert.deepEqual(Array.from(await x.contracts.Workshop.recipe(input), Number), [output, n])
    }
    const write = async (target, method, ...args) => {
      const op = { target, method, args },
        review = await x.prepare(op)
      await x.send(op, review)
    }
    const old = { block: x.state.block, target: 'NpcBoard' }
    assert.equal(x.state.npcCount, 3)
    assert.equal(x.state.questBudget.globalLimit, seed(5000))
    assert.equal(x.state.questBudget.walletLimit, seed(100))
    await write('NpcBoard', 'addNpc', 'Scout', 'scout', 1, 1)
    await assert.rejects(x.prepare({ ...old, method: 'addNpc', args: ['Two', '', 0, 0] }), /链上设置/)
    await write('NpcBoard', 'editNpc', 4, 'Vendor', '', 32, 3, false)
    const snapshot = await x.reload()
    assert.equal(snapshot.npcs.at(-1).enabled, false)
    assert.equal(snapshot.npcs.at(-1).name, 'Vendor')
    await write('NpcBoard', 'removeNpc', 4)
    await assert.rejects(x.prepare({ ...old, block: snapshot.block, method: 'removeNpc', args: [4] }), /链上设置/)
    await write('NpcBoard', 'setBudgets', seed('75.5'), seed(25))
    await assert.rejects(x.prepare({ ...old, method: 'setBudgets', args: [0, 0] }), /链上设置/)
    await write('RoundPolicy', 'setPaused', 5, true)
    await assert.rejects(x.prepare({
      ...old, target: 'RoundPolicy', method: 'setPaused', args: [5, true],
    }), /链上设置/)
    const op = { target: 'AttributeRegistry', method: 'setGeneration', args: [2, 2] }
    const tx = await x.prepare(op)
    who = guest.address
    await assert.rejects(x.send(op, tx), /变更/)
    who = admin.address
    await assert.rejects(x.send(op, { ...tx, data: '0x' }), /有变/)
    await assert.rejects(x.prepare({ target: 'Seed', method: 'transfer', args: [who, 100] }), /不支持/)
    await x.send(op, tx)
    await write('AttributeRegistry', 'setDesignCapacity', 2, 2)
    await assert.rejects(x.prepare({ ...op, block: x.state.block }), /链上设置/)
    await write('Homestead', 'registerPropertyWithBonuses', 2, 2, 1, Object.values(zeros()))
    await write('TalentBook', 'editRaceChecked', 0, 3, 2000, true, 0)
    await write('TalentBook', 'editDesignChecked', 0, 1, 0, 3, 0, true, 1)
    await write('TalentBook', 'editDesignChecked', 2, 2, 3, 12, 1500, true, 2)
    await write('TalentBook', 'editRaceChecked', 0, 15, 1250, true, 3)
    assert.equal((await x.contracts.TalentLogic.specialAt(2, 2, 3, 4))[3], 1500n)
    await write(
      'MintController',
      'configureChecked',
      2,
      2,
      3,
      { ...emptyTerms(), enabled: true, maxSupply: '9' },
      { ...emptyRules(), seasons: '2' },
      [{ asset: m.addresses.Seed, id: '0', amount: seed(100) }],
      0,
    )
    await write('MintController', 'mintStock', 2, 2, 3)
    await write('MintController', 'mintStock', 0, 1, 0)
    await write('MintController', 'mintStock', 3, 1, 5)
    await write('MintController', 'mintStock', 4, 1, 3000)
    await write('MintController', 'mintStock', 12, 1, 7003)
    await write('MintController', 'mintStock', 13, 1, 7004)
    await write('MintController', 'mintStock', 14, 1, 7005)
    await write('MintController', 'mintStock', 15, 1, 7006)
    await write('OfficialStore', 'setPriceChecked', 2, 2, 3, seed(200), seed(100), true, 3, seed(300), 0)
    await write('OfficialStore', 'setBudgetChecked', 2, seed(900), 0)
    await write('OfficialStore', 'listChecked', m.addresses.Farms, 3, 1, 0, 1)
    await write('Genesis', 'setBaseURI', m.addresses.Farms, 'ipfs://example/')
    await write('Genesis', 'setPrice', m.addresses.MockUSDT, 0)
    await write('AttributeRegistry', 'setGeneration', 9, 2)
    await write('AttributeRegistry', 'setDesignCapacity', 9, 1)
    await write('AttributeRegistry', 'registerItem', 2)
    await write('MintController', 'mintStock', 9, 2, 7007)
    const s = await x.reload()
    const row = (id) => s.rows.find((r) => r.key === id)
    const r = row('2-2-3')
    await x.detail(r, s)
    assert.equal(r.inventory[3], '1')
    assert.equal(r.issued, '1')
    assert.equal(r.supply, '1')
    assert.equal(r.listed[3], '1')
    assert.equal(r.price.buyback, seed(100))
    assert.equal(s.budgets[2], seed(900))
    assert.equal(r.terms.maxSupply, '9')
    assert.equal(r.recipe[0].amount, seed(100))
    assert.equal(r.rules.seasons, '2')
    assert.equal(s.uris.Farms, 'ipfs://example/')
    assert.equal(row('0-1-0').inventory[0], '1')
    assert.equal(row('3-1-5').inventory[1], '1')
    assert.equal(s.race[0].fertilize, 2000)
    assert.equal(row('0-1-0').over.fertilize, 0)
    assert.equal(s.quotes.MockUSDT, '0')
    assert.equal(row('9-2-7007').inventory[7007], '1')
    assert.equal(row('4-1-3000').inventory[3000], '1')
    assert.equal(row('12-1-7003').inventory[7003], '1')
    assert.equal(row('13-1-7004').inventory[7004], '1')
    assert.equal(row('14-1-7005').inventory[7005], '1')
    assert.equal(row('15-1-7006').inventory[7006], '1')
    assert.equal(s.npcCount, 4)
    assert.equal(s.npcs.length, 3)
    assert.equal(s.paused[5], true)
    assert.equal(s.questBudget.globalLimit, seed('75.5'))
    assert.equal((await x.questBudget(guest.address, s.block)).walletLimit, seed(25))
    for (const name of ['NpcChanged', 'NpcRemoved', 'BudgetsChanged', 'PauseChanged'])
      assert.ok(s.history.some((e) => e.event === name))
    await write('RoundPolicy', 'setPaused', 5, false)
    assert.equal((await x.reload()).paused[5], false)
    assert.equal(s.rows.length, 97) // 95 Genesis designs + 1 new farm and 1 new item
    assert.equal(s.latest[2], 2)
    assert.equal(s.history.filter((e) => e.event === 'TalentChanged').length, 4)
    assert.equal(s.race[0].coldGrowth, 1250)
    assert.equal(row('2-2-3').over.nightGrowth, 1500)
  },
)

test('Genesis draft validation also rejects an impossible climate, feed cycle and tool', () => {
  const { plan } = sample()
  validatePlan(plan, plan)
  for (const change of [
    (p) => (p.races[2] = 13),
    (p) => p.houses.pop(),
    (p) => (p.climates[0] = 0),
    (p) => (p.feedBps = 10000),
    (p) => (p.thirst[2] = 0),
    (p) => (p.crops[0].waterDays = 9),
    (p) => (p.breeds[0].blocks = 0),
    (p) => (p.can.costBps = 201),
  ]) {
    const other = structuredClone(plan)
    change(other)
    assert.throws(() => validatePlan(other, plan))
  }
})

test('sandbox respects inherited talents, metadata routes and design overrides', async () => {
  const s = draftPreview(sample()),
    r = s.rows[0]
  applyDemo(s, { target: 'TalentBook', method: 'editRaceChecked', args: [0, 3, 1200, true, 0] })
  const { doc } = await metadata(s, r, { name: 'Aqua', image: 'ipfs://portrait', attributes: [] })
  assert.equal(doc.image, 'ipfs://portrait')
  assert.equal(doc.attributes.find((x) => x.trait_type === 'Fertilizing (bps)').value, 1200)
  assert.equal(doc.attributes.find((x) => x.trait_type === 'Growth (bps)').value, 500)
  applyDemo(s, {
    target: 'TalentBook',
    method: 'editDesignChecked',
    key: r.key,
    args: [0, 1, 0, 3, 0, true, 1],
  })
  assert.equal(current(s, r).fertilize, 0)
  applyDemo(s, {
    target: 'TalentBook',
    method: 'editDesignChecked',
    key: r.key,
    args: [0, 1, 0, 3, 0, false, 2],
  })
  assert.equal(current(s, r).fertilize, 1200)
  for (const [collection, id, , , , , path] of json('admin/catalog.json')) {
    const row = s.rows.find((x) => x.collection === collection && x.id === String(id))
    assert.equal(pathOf(row, id), path)
  }
})

test('a frozen cap, overissuance and duplicate material block the recipe preview', () => {
  const r = design(2, 2, 3),
    t = { ...emptyTerms(), enabled: true, maxSupply: '8' }
  const rules = emptyRules(),
    part = { asset: 'Farm', id: 4000, amount: '25' }
  validateTerms(r, t, rules, [part])
  assert.throws(() => validateTerms(r, t, rules, [part, part]))
  r.issued = '9'
  assert.throws(() => validateTerms(r, t, rules, [part]))
  r.issued = '2'
  r.terms = { ...t, frozen: true }
  assert.throws(() => validateTerms(r, t, rules, [part]))
  assert.throws(() => validateTerms(r, { ...r.terms, maxSupply: '9' }, rules, [part]))
})

test('dashboard restores all original talents and documents each of the 95 designs', async () => {
  const data = { ...sample(), original: sample().plan, plan: json('config/genesis.dashboard.json') }
  validatePlan(data.plan, data.original)
  const s = draftPreview(data),
    draft = structuredClone(data.plan)
  for (const [i, id] of [2, 3, 4, 5, 9, 10, 11].entries()) {
    const r = s.rows[id]
    assert.deepEqual(
      allFields.filter((k) => r.base[k]),
      [specialFields[i]],
    )
    assert.equal(r.base[specialFields[i]], [1500, 500, 1000, 1500, 2000, 2000, 1500][i])
    assert.equal(effectIds[6 + i], i + 9)
    const { doc } = await metadata(s, r, { attributes: [] })
    assert.equal(doc.attributes.find((a) => a.trait_type === 'Bonus (bps)').value, r.base[specialFields[i]])
  }
  const invalid = structuredClone(draft)
  invalid.special[3][1] = 10001
  assert.throws(() => validatePlan(invalid, draft))
  assert.deepEqual(draft.cropTags, [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 4, 4, 6, 0])
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => presetRows(s, i).length),
    [7, 13, 3, 3, 15, 32, 22, 6],
  )
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6].flatMap((i) => presetRows(s, i)).map((x) => x.key)).size, 95)
  for (const r of s.rows) {
    const { facts, value } = mechanics(s, r)
    assert.ok(
      facts.length && value && !/NaN|undefined|无额外加成/.test(JSON.stringify([facts, value])),
      r.key,
    )
    assert.equal(provenance(data, s, r, false), isSuggested(r) ? '建议' : '原定')
    assert.equal(provenance(data, s, r, true), '链上')
    if (isSuggested(r)) {
      const field = ['characters', 'houses', 'farms'][r.c]
      assert.deepEqual(data.original[field][r.id], zeros())
      draft[field][r.id] = zeros()
      const { doc } = await metadata(s, r, { attributes: [] })
      assert.ok(doc.attributes.find((x) => x.trait_type === 'Bonus (bps)').value > 0)
    }
  }
  assert.deepEqual(draft, data.original)
  assert.deepEqual(
    presetRows(s, 0).map((r) => mechanics(s, r).value),
    ['增加 20% 作物进度', '缩短 20% 生产周期', '取水 1% · 可浇 3 格土地', '取水 1.5% · 可补满 1 个水槽',
      '开拓农田 · 100 点耐久', '解锁牧栏 · 一次性', '收获与清理 · 100 点耐久'],
  )
  assert.equal(mechanics(s, s.rows[10]).value, '工具损耗 −20%')
  const kael = s.rows[2]
  kael.over.tropicalGrowth = 1000
  assert.equal(provenance(data, s, kael, false), '已调整')
  assert.equal(mechanics(s, kael).value, '热带生长 +10%')
  const old = draftPreview({ ...data, plan: data.original })
  assert.equal(old.rows.filter((r) => provenance(data, old, r, false) === '原定').length, 95)
})

test('crop care uses the planted duration, including rounding and prohibited climates', async () => {
  const {plan} = sample()
  const s = initial(sample())
  assert.equal(plan.crops.length,16)
  assert.ok(plan.crops.every(c => !Object.hasOwn(c,'waterDays')))
  const wheat = plan.crops[0]
  assert.deepEqual(cropCare(wheat,'Plains'),{duration:1800,due:450,damage:900,death:1350})
  assert.deepEqual(cropCare({...wheat,baseBlocks:101},'Plains'),{duration:81,due:21,damage:41,death:61})
  assert.equal(cropCare({...wheat,coast:0},'Coast'),null)
  for (const r of s.rows.filter(r => r.c === 4)) {
    const crop = plan.crops[Number(r.id)-3000]
    const {doc} = await metadata(s,r,{attributes:[{trait_type:'Water interval (blocks)',value:129600}]})
    const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(attrs['Water interval (blocks)'],undefined)
    assert.equal(attrs['Water capacity'],Math.ceil(crop.baseBlocks/4))
    assert.equal(attrs['Water per block'],1)
    for (const region of ['Plains','Coast','Highlands']) {
      const ticks = Math.ceil(crop.baseBlocks * crop[region.toLowerCase()] / 10)
      assert.equal(attrs[region+' watering due (ticks)'], ticks ? Math.ceil(ticks/4) : 'Unavailable')
      assert.equal(attrs[region+' drought damage (ticks)'], ticks ? Math.ceil(ticks/2) : 'Unavailable')
      assert.equal(attrs[region+' withering (ticks)'], ticks ? Math.ceil(ticks*3/4) : 'Unavailable')
    }
    assert.match(JSON.stringify(mechanics(s,r).facts),/提醒.*减产.*枯死/)
  }
})

test('legacy metadata and new deployment drafts cannot silently exchange water rules', async () => {
  const data = sample(), old = structuredClone(data.plan)
  for (const crop of old.crops) crop.waterDays = 3
  validatePlan(old,old)
  assert.throws(()=>validatePlan(old,data.plan),/合约版本/)
  assert.throws(()=>validatePlan(data.plan,old),/合约版本/)
  const legacy = initial(data,old)
  const row = legacy.rows.find(r=>r.key==='4-1-3000')
  const newer = await metadata(initial(data),row,{attributes:[]})
  const {doc} = await metadata(legacy,row,newer.doc)
  const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
  assert.equal(attrs['Water interval (blocks)'],129600)
  assert.equal(attrs['Water capacity'],3628800)
  assert.equal(attrs['Water per block'],28)
  assert.equal(attrs['Water capacity basis'],undefined)
  assert.equal(attrs['Plains watering due (ticks)'],undefined)
  assert.match(JSON.stringify(mechanics(legacy,row).facts),/72 小时后减产/)
})

test('all 95 catalog IDs and paths agree, all care and tool files reproduce their attributes', async () => {
  const { assetPath } = await import('../../../scripts/asset-paths-v3.mjs')
  const index = json('../../nft/ver-003/index.json')
  const s = draftPreview(sample())
  assert.equal(index.release,'ver-003-rc3')
  const artwork = json('../../nft/ver-003/manifest.json')
  assert.equal(artwork.release,index.release)
  for (const id of [7004,7005,7006]) {
    const key = 'nft/icons/'+id+'.svg'
    const image = readFileSync('../../'+assetPath('ver-003/'+key))
    const info = artwork.files[key]
    assert.equal(info.bytes,image.length)
    assert.equal(info.sha256,createHash('sha256').update(image).digest('hex'))
    assert.equal(info.gitBlob,createHash('sha1').update('blob '+image.length+'\0').update(image).digest('hex'))
  }
  assert.equal(index.entries.length,95)
  assert.equal(new Set(index.entries.map(e=>e.path)).size,95)
  assert.equal(s.speed,10)
  assert.throws(()=>assetPath('ver-003/nft/icons/../7004.svg'))
  for (const [collection,id,category,name,zh,imagePath,path] of json('admin/catalog.json')) {
    const e = index.entries.find(x=>x.path===path)
    assert.deepEqual([e.collection,e.tokenId??e.species,e.category,e.imagePath],[collection,id,category,imagePath])
    assert.equal(assetPath('ver-003/nft/'+path),'nft/ver-003/'+path)
    if (id>=7004 && id<=7006) assert.equal(assetPath(imagePath),'nft/ver-003/icons/'+id+'.svg')
    const r = s.rows.find(x=>x.collection===collection && Number(x.id)===id)
    if (![4,6,11,12,13,14,15].includes(r.c)) continue
    const doc = json('../../nft/ver-003/'+path)
    const attrs = Object.fromEntries(doc.attributes.map(a=>[a.trait_type,a.value]))
    assert.equal(doc.name,name)
    assert.ok(doc.description.includes(zh))
    if (id===7006) {
      assert.deepEqual([r.c,r.price.sale,attrs.Durability,attrs['Wear per harvested plot']],[15,seed(20),100,1])
      assert.equal(attrs['Clear dead crops'],'Sickle required')
      assert.equal(attrs['Wear per cleared plot'],1)
      assert.equal(attrs['Dead crop yield (units)'],0)
      assert.equal(attrs['Free claims per wallet'],1)
      assert.equal(attrs['Mint route'],'Tool claim')
      assert.equal(attrs['Well cost (bps)'],undefined)
      assert.equal(attrs['Uses per fill'],undefined)
    }
    assert.equal(attrs.Category,category)
    assert.equal(attrs['Design ID'],String(id))
    assert.equal(new Set(doc.attributes.map(a=>a.trait_type)).size,doc.attributes.length)
    assert.deepEqual((await metadata(s,r,doc)).diff,[],name)
    if (r.c === 4) {
      assert.equal(attrs['Harvest and cleanup tool'],'Sickle #7006')
      assert.equal(attrs['Sickle wear per plot'],1)
      assert.equal(attrs['Dead crop yield (units)'],0)
    }
    if (r.c === 6) {
      const cost=s.plan.breeds[id-5000].cost
      assert.equal(attrs['Disposal fee (SEED)'],Math.min(10,Math.max(2,Math.floor(cost*5/100))))
      assert.equal(attrs['Dead animals'],'Occupy a slot until paid removal')
      assert.equal(attrs['Feed interval (blocks)'],undefined)
      for (const climate of ['Plains','Coast','Highlands']) {
        const cycle = attrs[climate+' duration (blocks)']
        assert.equal(attrs[climate+' hunger (ticks)'],cycle==='Unavailable'?cycle:cycle*2)
        assert.equal(attrs[climate+' starvation (ticks)'],cycle==='Unavailable'?cycle:cycle*3)
      }
    }
  }
})

test('prices and UTC caps follow the selected plan with independent tool prices', async () => {
  const data = sample()
  const { cropPrices,productPrices,toolPrices,limits } = await import('../scripts/economy-data.mjs')
  const s = draftPreview(data)
  assert.equal(s.totals.reserve,seed(160000))
  for (const r of s.rows.filter(r=>r.c===5 || r.c===7)) {
    const price = (r.c===5 ? cropPrices : productPrices)[Number(r.id)%1000]
    const caps = limits[r.c]
    assert.deepEqual(r.price,{sale:seed(price.sale),buyback:seed(price.buyback),enabled:true,
      dailyUnits:String(caps.units),dailyBudget:seed(caps.budget),version:'1'})
    assert.equal(s.budgets[r.c],seed(caps.dailyCategoryBudget))
  }
  for (const r of s.rows.filter(r=>r.c>=11)) {
    assert.equal(r.price.sale,seed(toolPrices[r.id]))
    assert.equal(r.price.enabled,false)
  }
  data.plan.crops[0].buyback=123
  const wheat = draftPreview(data).rows.find(r=>r.key==='5-1-4000')
  assert.equal(wheat.price.buyback,seed(123))
  assert.equal(wheat.price.sale,seed(246))
})

test('RC3 checks the livestock ABI even when the previous release has the same designs',()=>{
  const rows=sample().rows
  const fee='function disposalFee(uint8 animal) view returns (uint256)'
  const clear='function clearDeadAnimalAt(uint8 slot,uint8 position,uint256 expectedFee)'
  const abi={Wildlife:[fee,clear]}
  assert.doesNotThrow(()=>requireRc3Catalog({abi,rows}))
  for (const Wildlife of [[],[fee],[clear],[fee,'function clearDeadAnimalAt(uint8,uint8)']])
    assert.throws(()=>requireRc3Catalog({abi:{Wildlife},rows}),/RC3/)
  assert.throws(()=>requireRc3Catalog({abi,rows:rows.filter(r=>r.id!==7006)}),/RC3/)
})

test('disposal follows the configured breed cost, including rounding and limits, without using shop prices',async()=>{
  const s=draftPreview(sample())
  const animal=s.rows.find(r=>r.key==='6-1-5000')
  animal.price.sale=seed(500)
  for (const [cost,expected] of [[5,2],[59,2],[60,3],[99,4],[119,5],[199,9],[200,10],[65535,10]]) {
    s.plan.breeds[0].cost=cost
    const {doc}=await metadata(s,animal,{attributes:[]})
    assert.equal(doc.attributes.find(a=>a.trait_type==='Disposal fee (SEED)').value,expected)
    assert.ok(mechanics(s,animal).facts.some(([name,text])=>name==='死亡清理费'&&text.startsWith(expected+' SEED')))
  }
})
