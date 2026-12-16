import {test} from 'node:test'
import assert from 'node:assert/strict'
import {marketView, marketAction, invalidateListings} from '../web/src/orders.mjs'

function player(state = {bag: {wheat: 6, egg: 2, 'seed-wheat': 1}, coins: 320}) {
  const ctx = {
    state, items: ['wheat', 'egg', 'milk', 'corn', 'coconut', 'iceflower', 'seed-wheat'], block: 9999,
    L: (en, zh) => zh, qty: key => state.bag[key] || 0,
    item: key => '<i>' + key + '</i>', itemName: key => key, row: (...parts) => parts.join(' '),
    button: (action, text, gold, disabled) => '<button data-do="' + action + '"' + (disabled ? ' disabled' : '') + '>' + text + '</button>'
  }
  const act = (action, fields = {}) => marketAction({...ctx, fields}, action)
  function list(key = 'wheat', quantity = 5, price = 13, days = 1) {
    act('sell')
    act('choose:' + key)
    act('post', {quantity, price, days})
    const order = state.market.orders.at(-1)
    assert.equal(order.key, key)
    return order
  }
  const view = () => marketView(ctx)
  view()
  return {ctx, state, act, list, view}
}

test('noncustodial listing, partial fill, cancel and relist', () => {
  const {state, act, list, view} = player()
  const o = list()
  assert.equal(state.bag.wheat, 6)
  assert.equal(state.coins, 320)
  assert.match(view(), /出售中/)
  assert.equal(o.expiry, 10899)
  const count = state.market.orders.length
  act('choose:wheat')
  act('post', {quantity: 1, price: 1, days: 1})
  assert.equal(state.market.orders.length, count)
  act('offer:' + o.id)
  assert.match(view(), /模拟成交/)
  act('fill:' + o.id, {quantity: 2})
  assert.equal(o.left, 3)
  assert.equal(state.bag.wheat, 4)
  assert.equal(state.market.buyer.bag.wheat, 2)
  assert.equal(state.market.buyer.coins, 974)
  assert.equal(state.market.fees, 52)
  assert.equal(state.coins, 345.48)
  assert.match(view(), /部分成交/)
  assert.match(view(), /25.48 SEED/)
  act('cancel:' + o.id)
  assert.equal(o.cancelled, true)
  assert.equal(state.bag.wheat, 4)
  assert.match(view(), /已撤单/)
  act('offer:' + o.id)
  act('fill:' + o.id, {quantity: 2})
  assert.equal(state.coins, 345.48)
  assert.equal(list('wheat', 2).id, o.id + 1)
})

test('no self-purchase, stale confirmation, overfill or replay', () => {
  const {state, list, act, view} = player()
  const o = list('wheat', 5, 1, 3)
  act('buy:' + o.id)
  act('fill:' + o.id, {quantity: 1})
  assert.equal(o.left, 5)
  act('offer:' + o.id)
  act('fill:' + o.id, {quantity: 6})
  assert.equal(o.left, 5)
  for (let i = 0; i < 5; i++) {
    act('offer:' + o.id)
    act('fill:' + o.id, {quantity: 1})
  }
  assert.match(view(), /已售罄/)
  act('fill:' + o.id, {quantity: 1})
  assert.equal(o.left, 0)
  assert.equal(state.market.fees, 10)
  assert.equal(state.coins, 324.90)
  assert.equal(state.bag.wheat, 1)
  assert.equal(state.market.buyer.coins, 995)
})

test('first expired block rejects settlement and cancellation', () => {
  const {ctx, state, list, act, view} = player()
  const o = list()
  ctx.block = o.expiry - 1
  act('offer:' + o.id)
  assert.match(view(), /模拟成交/)
  ctx.block++
  act('fill:' + o.id, {quantity: 1})
  act('cancel:' + o.id)
  act('mine')
  assert.match(view(), /已过期/)
  assert.equal(o.left, 5)
  assert.equal(state.coins, 320)
  assert.equal(list().id, o.id + 1)
})

test('external spending invalidates only the same item even after reacquisition and reload', () => {
  const {state, list} = player()
  const o = list(), seed = list('seed-wheat', 1)
  state.bag.wheat--
  invalidateListings(state, 'wheat')
  state.bag.wheat++
  const restored = player(JSON.parse(JSON.stringify(state)))
  restored.act('mine')
  assert.match(restored.view(), /商品已转出/)
  restored.act('offer:' + o.id)
  restored.act('fill:' + o.id, {quantity: 1})
  assert.equal(restored.state.bag.wheat, 6)
  restored.act('offer:' + seed.id)
  restored.act('fill:' + seed.id, {quantity: 1})
  assert.equal(restored.state.bag['seed-wheat'], 0)
  assert.equal(restored.state.coins, 332.74)
})

test('secondary purchase debits only the accepted amount and splits fees', () => {
  const {state, list, act, view} = player()
  const o = list('wheat', 1)
  const seller = state.market.orders.find(o => o.seller === 'Aster')
  act('cancel:' + seller.id)
  act('buy:' + seller.id)
  assert.match(view(), /确认购买/)
  act('fill:' + seller.id, {quantity: 2})
  assert.equal(seller.left, 4)
  assert.equal(state.bag.wheat, 8)
  assert.equal(state.coins, 314)
  assert.equal(state.market.fees, 12)
  assert.equal(state.market.proceeds.Aster, 588)
  assert.match(view(), /wheat ×4/)
  act('mine')
  assert.match(view(), /已买入/)
  act('offer:' + o.id)
  act('fill:' + o.id, {quantity: 1})
  assert.equal(state.bag.wheat, 7)
})

test('finite simulated balances and valid integer inputs only', () => {
  const {act, list, state} = player()
  const count = state.market.orders.length
  act('choose:wheat')
  const good = {price: 1, quantity: 1, days: 1}
  for (const bad of [{price: '1e3'}, {price: 'abc'}, {price: 1.5}, {price: 0}, {price: 1e16}, {quantity: 7},
    {quantity: 0}, {quantity: ''}, {quantity: -1}, {quantity: 0.5}, {days: 4}, {days: 0}]) {
    act('post', {...good, ...bad})
    assert.equal(state.market.orders.length, count)
  }
  const o = list('wheat', 4, 501)
  act('offer:' + o.id)
  act('fill:' + o.id, {quantity: 2})
  assert.equal(o.left, 4)
  state.coins = 0
  act('buy:1')
  act('fill:1', {quantity: 1})
  assert.equal(state.coins, 0)
  assert.equal(state.bag.egg, 2)
  assert.equal(state.market.fees, 0)
})
