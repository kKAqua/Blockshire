import {test} from 'node:test'
import assert from 'node:assert/strict'
import {board, deliver, issue} from '../web/src/requests.mjs'

function round() {
  const s = {coins: 20.07}
  for (const [id, n] of [[4000,9], [4001,100], [6000,10], [6001,1], [4004,99], [4006,2]]) issue(s, id, n, 0)
  return s
}

test('ABI rolls select distinct first-mint positions without replacement', () => {
  const s = round()
  // chain 31337, SEED 0x…01, day 0 at block 900. First three remaining-set indices: 1, 0, 1.
  assert.deepEqual(board(s, 900), {
    day: 0, refreshBlock: 1800, requests: [
      {id:4001, units:3, reward:6.15, issued:100, done:false, rarity:1, base:6},
      {id:4000, units:1, reward:9.22, issued:9, done:false, rarity:3, base:3},
      {id:6001, units:1, reward:72.99, issued:1, done:false, rarity:4, base:18}
    ]
  })
  assert.deepEqual(board(s, 1799), board(s, 900))
  assert.deepEqual(board(s, 1800).requests.map(r => [r.id, r.units, r.reward]),
    [[4001,2,6.62], [6001,1,72.17], [4004,2,72.32]])
  assert.throws(() => board(s, 899), /BeforeEpoch/)
  for (let h = 900; h < 90000; h += 900) {
    const {requests} = board(s, h)
    assert.equal(new Set(requests.map(r => r.id)).size, 3)
    for (const r of requests) {
      const score = r.base * r.rarity
      assert.ok(r.reward >= score && r.reward < score + 1)
      assert.ok(r.units >= 1 && r.units <= Math.min(5 - r.rarity, score >= 100 ? 1 : score >= 20 ? 2 : 4))
    }
  }
})

test('vacancies fill in first-mint order and lock the initial amount, even inside one block', () => {
  const s = {coins: 0}
  assert.deepEqual(board(s, 900).requests, [null, null, null])
  assert.throws(() => deliver(s, 900, 0, 1, () => 2, () => {}))
  issue(s, 6005, 1, 900)
  const first = board(s, 900).requests[0]
  issue(s, 6005, 99, 900)
  issue(s, 3000, 4, 901)
  issue(s, 7003, 20, 902)
  issue(s, 4001, 8, 903)
  assert.deepEqual(board(s, 900).requests, [first, null, null])
  assert.deepEqual(board(s, 1799).requests.map(r => [r.id, r.issued, r.rarity]),
    [[6005,1,4], [3000,4,3], [7003,20,2]])
  assert.equal(first.reward, 420.15)
  const restored = JSON.parse(JSON.stringify(s))
  assert.deepEqual(board(restored, 1799), board(s, 1799))
})

test('snapshot reads strictly before dawn and is independent of later supply changes', () => {
  const s = {}
  issue(s, 4000, 1, 899)
  issue(s, 4000, 1, 900)
  issue(s, 4000, 7, 1799)
  issue(s, 4000, 1, 1800)
  issue(s, 4000, 89, 2700)
  issue(s, 4000, 1, 3600)
  const pairs = [900,1800,2700,3600,4500].map(h => {
    const {issued, rarity} = board(s, h).requests[0]
    return [issued, rarity]
  })
  assert.deepEqual(pairs, [[1,4],[9,3],[10,2],[99,2],[100,1]])
  issue(s, 7000, 1, 4500)
  assert.deepEqual(board(s, 4500).requests.map(r => r?.id ?? null), [4000,7000,null])
})

test('Farm and Items weights, later generations and invalid inputs', () => {
  for (const [id, gen, expected] of [
    [3007,1,1],[3015,1,8],[4005,1,120],[4015,1,26],[5001,1,12],[5010,1,18],[6010,1,60],
    [7000,1,8],[7001,1,6],[7002,1,15],[7003,1,24],[7004,2,35],[7123,15,100],[7123,42,100]
  ]) {
    const s = {}
    issue(s,id,1,0,gen)
    const r = board(s,900).requests[0]
    assert.equal(r.base, expected)
    assert.equal(r.units, 1)
    assert.ok(r.reward <= 480.99)
  }
  for (const id of [-1,1000,2999,3016,4016,5011,6011,7004,Infinity,4000.1]) {
    assert.throws(() => issue({},id,1,0), /InvalidMint/)
  }
  const s = {}
  issue(s,7004,1,900,2)
  assert.throws(() => issue(s,7004,1,900,3))
  assert.throws(() => issue(s,4000,1,899))
  assert.throws(() => issue(s,4000,0,902))
  assert.equal(s.tavern.designs.length, 1)
})

test('full basket spent once, flat reward minted exactly, completion resets at dawn', () => {
  const s = round()
  const bag = {4001:5,4000:1,6001:1}
  const qty = id => bag[id]
  const spend = (id, n) => { bag[id] -= n }
  const complete = deliver(s, 950, 0, 0, qty, spend)
  assert.equal(complete.done, true)
  assert.equal(s.coins, 26.22)
  assert.equal(bag[4001], 2)
  assert.equal(s.tavern.mintedCents, 615)
  assert.throws(() => deliver(s, 1050, 0, 0, qty, spend), /AlreadyDelivered/)
  for (const slot of [1,2]) deliver(s, 1799, 0, slot, qty, spend)
  assert.equal(s.coins, 108.43)
  assert.equal(s.tavern.mintedCents, 8836)
  assert.ok(board(s, 1799).requests.every(r => r.done))
  assert.ok(board(s, 1800).requests.every(r => !r.done))
  assert.throws(() => deliver(s, 1800, 0, 0, qty, spend), /InvalidRequest/)
  deliver(s, 1800, 1, 0, qty, spend)
  assert.equal(bag[4001], 0)
  assert.equal(s.coins, 115.05)
  assert.equal(s.tavern.mask, 1)
  assert.throws(() => deliver(s, 1799, 0, 0, qty, spend), /InvalidRequest/)
})

test('invalid slot, insufficient inventory, rejected spend and reentry cannot mint', () => {
  const s = round(), before = JSON.stringify(s)
  const send = (qty, spend, slot = 0) => deliver(s, 900, 0, slot, () => qty, spend)
  assert.throws(() => send(3, () => {}, 3), /InvalidRequest/)
  assert.throws(() => send(2, () => assert.fail('insufficient inventory')), /InsufficientInventory/)
  assert.throws(() => send(3, () => false), /InsufficientInventory/)
  assert.throws(() => send(3, () => {throw new Error('burn failed')}), /burn failed/)
  assert.throws(() => send(3, () => send(3, () => {})), /Busy/)
  assert.equal(JSON.stringify(s), before)
  send(3, () => {})
  assert.equal(s.coins, 26.22)
})
