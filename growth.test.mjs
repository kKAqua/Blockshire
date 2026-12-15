import {settle} from './growth.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
const plot = {last: 0n, progress: 0n, duration: 100n, boosts: []}
test('maturity boundary', () => {
  assert.equal(settle(plot, 99n).mature, false)
  assert.equal(settle(plot, 100n).mature, true)
})
test('pet acquired halfway only affects future blocks', () => {
  const half = {...settle(plot, 50n), boosts: [25n]}
  assert.equal(settle(half, 89n).mature, false)
  assert.equal(settle(half, 90n).mature, true)
})
test('reject four pets and backwards time', () => {
  assert.throws(() => settle({...plot, boosts:[1n,2n,3n,4n]}, 1n))
  assert.throws(() => settle(settle(plot, 10n), 9n))
})
