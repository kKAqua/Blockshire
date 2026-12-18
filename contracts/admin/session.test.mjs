import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { JsonRpcProvider, ZeroAddress } from 'ethers'
import { json, catalog, deployRound } from '../scripts/rounds.mjs'
import {
  metadata,
  pathOf,
  validatePlan,
  validateTerms,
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
  assert.equal(s.rows.length, 92)
  assert.equal(r.c, 0)
  s.race[0] = { fertilize: 2000 }
  r.over.fertilize = 0
  assert.equal(current(s, r).fertilize, 0)
  delete r.over.fertilize
  assert.equal(current(s, r).fertilize, 2000)
  assert.equal(units(seed('100.000000000000000001')), '100.000000000000000001')
  assert.throws(() => seed('1e3'))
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
    const m = await deployRound(admin, 'local', 'admin-test', { root })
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
    user.close()
    who = admin.address
    const x = await openRound(wallet, data, m, who)
    t.after(() => x.close())
    const write = async (target, method, ...args) => {
      const op = { target, method, args },
        review = await x.prepare(op)
      await x.send(op, review)
    }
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
    await write('OfficialStore', 'setPriceChecked', 2, 2, 3, seed(200), seed(100), true, 3, seed(300), 0)
    await write('OfficialStore', 'setBudgetChecked', 2, seed(900), 0)
    await write('OfficialStore', 'listChecked', m.addresses.Farms, 3, 1, 0, 1)
    await write('Genesis', 'setBaseURI', m.addresses.Farms, 'ipfs://example/')
    await write('Genesis', 'setPrice', m.addresses.MockUSDT, 0)
    await write('AttributeRegistry', 'setGeneration', 9, 2)
    await write('AttributeRegistry', 'setDesignCapacity', 9, 1)
    await write('AttributeRegistry', 'registerItem', 2)
    await write('MintController', 'mintStock', 9, 2, 7004)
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
    assert.equal(row('9-2-7004').inventory[7004], '1')
    assert.equal(s.rows.length, 94)
    assert.equal(s.latest[2], 2)
    assert.equal(s.history.filter((e) => e.event === 'TalentChanged').length, 2)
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
    (p) => (p.breeds[0].feedHours = 0),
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
