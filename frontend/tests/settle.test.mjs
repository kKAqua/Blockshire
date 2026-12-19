import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plazaAt, isEquippedPet } from '../web/src/settle.mjs'

const addr = digit => '0x' + digit.repeat(40)
const player = addr('a'), other = addr('b'), seed = 10n ** 18n

// Contract doubles expose only static calls and encoding. Any attempted
// transaction, method outside the fixture or unpinned read fails the test.
function setup() {
  const calls = []
  function contract(digit, methods) {
    return {
      getAddress: async () => addr(digit),
      getFunction: method => ({
        staticCall: async (...args) => {
          assert.deepEqual(args.pop(), {blockTag: 1200n, from: player})
          calls.push([method, ...args])
          return methods[method](...args)
        }
      }),
      interface: {encodeFunctionData: (method, args) => [method, ...args].join(':')}
    }
  }
  const terms = {sale: 8n*seed, buyback: 3n*seed, enabled: true, version: 9n}
  const requests = [
    {asset: addr('2'), item: 6000n, units: 3n, reward: 390n*seed/100n},
    {asset: addr('2'), item: 4002n, units: 2n, reward: 1855n*seed/100n},
    {asset: addr('7'), item: 8765n, units: 1n, reward: 14001n*seed/100n}
  ]
  const contracts = {
    OfficialStore: contract('1', {
      quote: (asset, id) => { assert.equal(asset, addr('2')); return ['key', id >= 6000n ? 7n : 5n, terms] },
      listed: () => 2n
    }),
    Farm: contract('2', {balanceOf: () => 3n, isApprovedForAll: () => true}),
    Items: contract('7', {balanceOf: (who, id) => who === player && id === 8765n ? 1n : 0n}),
    Seed: contract('3', {
      tavernBoard: who => { assert.equal(who, player); return [1n, 1800n, 2n, requests] },
      deliver: () => undefined,
      balanceOf: () => 16n*seed, allowance: () => 8n*seed
    }),
    Marketplace: contract('4', {
      latest: (_, __, id) => id === 6000n ? 1n : 0n,
      status: id => id === 4n ? 6n : 1n,
      page: () => [[{seller: other}, {seller: player}], [1n, 6n]],
      order: id => ({seller: id === 2n ? other : player, remaining: 2n}),
      quote: () => [13n, 1n, 12n]
    }),
    Workshop: contract('5', {recipe: () => [7000n, 2n]}),
    Wildlife: contract('6', {
      ownerOf: id => id === 7n ? player : other,
      isApprovedForAll: () => false, getApproved: () => addr('4')
    })
  }
  return {api: plazaAt(contracts, player, 1200), calls, terms, requests}
}

test('Seed delivery uses the displayed day, correct bit and whole Farm basket', async () => {
  const {api, calls} = setup()
  const board = await api.board()
  assert.deepEqual(board.requests.map(r => r.done), [false, true, false])
  await assert.rejects(api.deliver(0, 0), /Stale/)
  await assert.rejects(api.deliver(1, 3), /invalid/)
  await assert.rejects(api.deliver(1, 1), /Already/)
  const p = await api.deliver(board.day, 0)
  assert.deepEqual([p.to, p.method, p.args, p.units, p.reward], [addr('3'), 'deliver', [1n, 0n], 3n, 390n*seed/100n])
  assert.equal(p.collection, 'Farm')
  assert.equal(p.approvalNeeded, false)
  assert.ok(Object.isFrozen(p.args))
  await api.simulate(p)
  assert.deepEqual(calls.at(-1), ['deliver', 1n, 0n])
  await assert.rejects(setup().api.simulate(p), /another snapshot/)
  await assert.rejects(api.simulate({...p, method:'setPrice'}), /another snapshot/)
})

test('later Items IDs use the exact collection and do not require store terms or approval', async () => {
  const {api, calls, terms, requests} = setup()
  terms.enabled = false
  const p = await api.deliver(1, 2)
  assert.deepEqual([p.contract, p.collection, p.item, p.approvalNeeded], ['Seed', 'Items', 8765n, false])
  assert.deepEqual(calls, [['tavernBoard', player], ['balanceOf', player, 8765n]])
  requests[2].units = 2n
  await assert.rejects(api.deliver(1, 2), /Not enough items/)
  requests[2].asset = addr('9')
  await assert.rejects(api.board(), /Invalid request/)
})

test('zero slots preserve mask positions and cannot be delivered', async () => {
  const {api, requests} = setup()
  requests[0] = {asset: addr('0'), item: 0n, units: 0n, reward: 0n}
  const b = await api.board()
  assert.deepEqual(b.requests.map(r => [r.slot, r.collection, r.available]),
    [[0, null, false], [1, 'Farm', false], [2, 'Items', true]])
  await assert.rejects(api.deliver(1, 0), /Empty request/)
  assert.deepEqual((await api.deliver(1, 2)).args, [1n, 2n])
  requests[0].units = 1n
  await assert.rejects(api.board(), /Invalid empty request/)
})

test('official store separates buyer stock from seller buyback and preserves integer limits', async () => {
  const {api, terms} = setup()
  const q = await api.official(4000, 2)
  const p = await api.buy(4000, 2, q.terms.version, q.cost)
  assert.deepEqual(p.args, [addr('2'), 4000n, 2n, 16n*seed, 9n])
  assert.equal(p.approvalNeeded, true)
  await assert.rejects(api.buy(4000, 3, 9, 24n*seed), /stock/)
  await assert.rejects(api.buy(4000, 2, 9, q.cost-1n), /Quote/)
  await assert.rejects(api.buy(4000, 2, 8, q.cost), /Quote/)
  await assert.rejects(api.buy(4000, 2, 9, Number(q.cost)), /integer/)
  const s = await api.sell(6000, 3, 9, 9n*seed)
  assert.deepEqual(s.args, [addr('2'), 6000n, 3n, 9n*seed, 9n])
  await assert.rejects(api.sell(6000, 4, 9, 1), /items/)
  terms.enabled = false
  await assert.rejects(api.sell(6000, 3, 9, 1), /unavailable/)
  assert.equal((await api.deliver(1, 0)).contract, 'Seed')
  assert.equal((await api.buy(6000, 1, 9, 8n*seed)).approvalNeeded, false)
})

test('listing checks expiry, approved NFT quantity, prior open orders, and inventory', async () => {
  const {api} = setup()
  assert.deepEqual((await api.list('Farm', 4000, 2, 4n*seed, 1300)).args, [addr('2'), 4000n, 2n, 4n*seed, 1300n])
  assert.equal((await api.list('Wildlife', 7, 1, 1, 1300)).approvalNeeded, false)
  await assert.rejects(api.list('Farm', 6000, 1, 1, 1300), /Already/)
  await assert.rejects(api.list('Farm', 4000, 1, 1, 1200), /range/)
  await assert.rejects(api.list('Farm', 4000, -1, 1, 1300), /range/)
  await assert.rejects(api.list('Wildlife', 7, 2, 1, 1300), /NFT/)
  await assert.rejects(api.list('Seed', 4000, 1, 1, 1300), /collection/)
})

test('market preserves order IDs and incremental fee, rejects self-trade and another seller’s cancellation', async () => {
  const {api} = setup()
  const rows = await api.page(2, 2)
  assert.deepEqual(rows.map(r => [r.id, r.status]), [[2n,1n], [3n,6n]])
  await assert.rejects(api.page(1, 51), /large/)
  const p = await api.fill(2, 1, 13)
  assert.deepEqual(p.args, [2n, 1n, 13n, player])
  assert.equal(p.fee, 1n)
  assert.equal(p.proceeds, 12n)
  await assert.rejects(api.fill(2, 1, 12), /Price/)
  await assert.rejects(api.fill(2, 3, 100), /quantity/)
  await assert.rejects(api.fill(1, 1, 100), /buyer/)
  await assert.rejects(api.cancel(2), /cancel/)
  assert.deepEqual((await api.cancel(4)).args, [4n])
})

test('workshop uses exact recipe and no external token approvals', async () => {
  const {api} = setup()
  const p = await api.craft(6000)
  assert.deepEqual([p.to, p.method, p.args, p.output, p.amount], [addr('5'), 'craft', [6000n], 7000n, 2n])
})

test('camp needs a valid equipped slot and verifies ownership separately for real token IDs', async () => {
  const {api, calls} = setup()
  assert.ok(isEquippedPet([null, 0, -1], 0))
  assert.equal(isEquippedPet([], 0), false)
  assert.equal(isEquippedPet([1, 2, 3, 4], 1), false)
  assert.equal(isEquippedPet([1n, 1], 1), false)
  assert.equal(isEquippedPet([0, 1], false), false)
  await assert.rejects(api.follow([6], 7), /not equipped/)
  assert.equal(calls.length, 0)
  await assert.rejects(api.follow([6], 6), /moved/)
  assert.equal(await api.follow([7n, null, null], '7'), 7n)
})
