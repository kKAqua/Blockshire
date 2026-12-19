import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../web/src/pack/catalog.mjs'
import {lobby,deal} from '../web/src/pack/markup.mjs'
import {createDemoRound, singleId} from '../web/src/pack/round.mjs'

function fixture(saved = null) {
  const draws = []
  const restore = () => createDemoRound({
    read: () => saved,
    write: value => { saved = JSON.parse(JSON.stringify(value)) },
    draw: kind => { draws.push(kind); return [kind*1000] }
  })
  return {restore, draws}
}

for (const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
  test('one pack per pool, revealing in order ' + order.join(' → '), () => {
    const {restore, draws} = fixture()
    let round = restore()
    for (const [i, kind] of order.entries()) {
      const id = kind*1000
      assert.equal(round.get(kind), null)
      assert.equal(round.pick(kind), id)
      round = restore()
      assert.deepEqual(round.get(kind), {id, revealed: false})
      assert.equal(round.pick(kind), id)
      assert.equal(round.count(), i)
      assert.throws(() => round.reset())
      round.reveal(kind, id)
      round = restore()
      round.reveal(kind, id)
      assert.deepEqual(round.get(kind), {id, revealed: true})
      assert.equal(round.count(), i+1)
      assert.throws(() => round.pick(kind))
    }
    assert.deepEqual(draws, order)
    round.reset()
    round = restore()
    assert.equal(round.count(), 0)
    for (const kind of order) assert.equal(round.get(kind), null)
    assert.equal(round.pick(0), 0)
    assert.deepEqual(draws, [...order, 0])
  })
}

test('all picks can be pending, and only their exact IDs can be revealed', () => {
  const {restore, draws} = fixture()
  const round = restore()
  assert.throws(() => round.reveal(0, 0))
  assert.throws(() => round.pick('0'))
  for (const kind of [0,1,2]) round.pick(kind)
  round.get(0).revealed = true
  assert.throws(() => round.reveal(0, 1))
  assert.throws(() => round.reveal(0, '0'))
  assert.throws(() => round.reveal(1, 0))
  assert.equal(round.count(), 0)
  assert.throws(() => round.reset())
  const resumed = restore()
  for (const kind of [2,0,1]) resumed.reveal(kind, resumed.pick(kind))
  assert.equal(resumed.count(), 3)
  assert.deepEqual(draws, [0,1,2])
})

test('singleId accepts only one known number and checks the collection when supplied', () => {
  assert.equal(singleId([0]), 0)
  assert.equal(singleId([2002], 2), 2002)
  for (const ids of [null, [], [1,2], [0,1000,2000], ['0'], [13], Array(1), 1]) {
    assert.throws(() => singleId(ids))
  }
  assert.throws(() => singleId([0], 1))
  assert.throws(() => singleId([0], '0'))
})

test('failed draw validation never reserves a pack', () => {
  const draws = [[1,2], [2000], [0]]
  const round = createDemoRound({read: () => null, write: () => {}, draw: () => draws.shift()})
  assert.throws(() => round.pick(0))
  assert.throws(() => round.pick(0))
  assert.equal(round.get(0), null)
  assert.equal(round.pick(0), 0)
})

test('corrupt entries cannot clear valid picks or complete the round', () => {
  const {restore, draws} = fixture({
    0: {id: 0, revealed: true},
    1: {id: 2000, revealed: true},
    2: {id: 2000, revealed: 'true'},
    3: {id: 1, revealed: true}
  })
  const round = restore()
  assert.equal(round.count(), 1)
  assert.throws(() => round.pick(0))
  assert.equal(round.get(1), null)
  assert.equal(round.get(2), null)
  assert.deepEqual(draws, [])
  for (const saved of ['bad JSON', 1, [], {}, {0: {id: -1, revealed: true}}]) {
    assert.equal(fixture(saved).restore().get(0), null)
  }
})

test('unavailable storage does not permit rerolls or prevent completion in memory', () => {
  const blocked = () => { throw new Error('Storage disabled') }
  let calls = 0
  const round = createDemoRound({
    read: blocked, write: blocked, draw: kind => { calls++; return [kind*1000] }
  })
  for (const kind of [2,1,0]) {
    const id = round.pick(kind)
    assert.equal(round.pick(kind), id)
    round.reveal(kind, id)
    assert.throws(() => round.pick(kind))
  }
  assert.equal(calls, 3)
  assert.equal(round.count(), 3)
  round.reset()
  assert.equal(round.count(), 0)
})

test('each reveal replaces a selectable pack with its own inspect-only card',()=>{
  const round=fixture().restore()
  for(const [index,kind] of [2,0,1].entries()){
    const id=round.pick(kind)
    assert.match(lobby(round), /Resume Pack/)
    const card=catalog.get(id)
    assert.equal(deal(card).match(/data-op="flip"/g)?.length,1)
    round.reveal(kind,id)
    const shelf=lobby(round)
    assert.equal((shelf.match(/data-op="pool"/g)||[]).length,2-index)
    assert.equal(shelf.match(/data-op="inspect"/g).length,index+1)
    assert.ok(shelf.includes('data-op="inspect" data-kind="'+kind+'"'))
    assert.ok(shelf.includes(card.url))
    assert.ok(!shelf.includes('data-foil="'+kind+'"'))
  }
  round.reset()
  assert.equal(lobby(round),lobby())
})
