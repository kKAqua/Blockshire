// Run offline with node --test equipped.test.mjs. No wallet or RPC endpoint needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { equippedRegion, readEquippedRegion, watchEquippedRegion } from './equipped.mjs'

const address = '0x927639ea3A8590084974ad80125A2c16333b2176'
const alice = '0x' + 'a'.repeat(40)
const bob = '0x' + 'b'.repeat(40)
const tick = () => new Promise(resolve => setImmediate(resolve))

function fixture() {
  const state = { account: alice, chainId: 84532, farm: 2002n, reads: [], updates: [] }
  const provider = Object.assign(new EventEmitter(), {
    async request({ method }) {
      if (method === 'eth_accounts') return state.account ? [state.account] : []
      if (method === 'eth_chainId') return '0x' + state.chainId.toString(16)
      throw Error('Unexpected RPC method ' + method)
    }
  })
  // The actual contract accepts one address and returns a named farm field.
  // No ERC-1155 reader is provided, even in the multi-farm case.
  const home = Object.assign(new EventEmitter(), {
    target: address,
    async equipped(account) {
      state.reads.push(account)
      return { hasCharacter: true, character: 2n, house: 1001n, farm: state.farm }
    }
  })
  return {
    provider, home, state,
    get last() { return state.updates.at(-1) },
    start: () => watchEquippedRegion({ provider, home, onChange: update => state.updates.push(update) })
  }
}

test('Each equipped ID resolves a single farm, ranch and encounter. Zero shows none', () => {
  const slugs = ['green-plains', 'sunny-coast', 'frost-highlands']
  const caves = ['firefly-forest', 'tidal-cavern', 'aurora-ruins']
  for (const [i, slug] of slugs.entries()) {
    const id = 2000 + i
    for (const input of [id, String(id), BigInt(id)]) {
      const region = equippedRegion(input)
      assert.equal(region.id, id)
      assert.equal(region.climate, i + 1)
      assert.deepEqual(region.scenes, {
        farm: 'scene.' + slug, ranch: 'ranch.' + slug, encounter: 'scene.' + caves[i]
      })
    }
  }
  for (const zero of [0, '0', 0n]) assert.equal(equippedRegion(zero), null)
  for (const id of [1001, 2003n, '2002x']) assert.throws(() => equippedRegion(id))
})

test('Only the equipped slot is read, with no fallback when unequipped', async () => {
  const { home, state } = fixture()
  const query = { account: alice, chainId: 84532, home }
  assert.equal((await readEquippedRegion(query)).id, 2002)
  state.farm = 2000n
  assert.equal((await readEquippedRegion(query)).id, 2000)
  state.farm = 0n
  assert.equal(await readEquippedRegion(query), null)
  assert.deepEqual(state.reads, [alice, alice, alice])
})

test('Wrong network or Homestead address fails before any contract read', async () => {
  const { home, state } = fixture()
  await assert.rejects(readEquippedRegion({ account: alice, chainId: 1, home }))
  home.target = bob
  await assert.rejects(readEquippedRegion({ account: alice, chainId: 84532, home }))
  assert.equal(state.reads.length, 0)
})

test('Only this wallet’s farm slot refreshes the scene. Unequip clears all three views', async t => {
  const ctx = fixture(), { home, state } = ctx
  const watcher = ctx.start()
  t.after(() => watcher.dispose())
  await watcher.ready
  assert.equal(ctx.last.status, 'ready')
  assert.equal(ctx.last.region.id, 2002)
  const count = state.reads.length
  home.emit('SlotChanged', bob, 2n, true, 2001n)
  home.emit('SlotChanged', alice, 1n, true, 1001n)
  home.emit('SlotChanged', alice, 0n, true, 3n)
  await tick()
  assert.equal(state.reads.length, count)
  assert.equal(ctx.last.region.id, 2002)
  state.farm = 2001n
  home.emit('SlotChanged', alice, 2n, true, 2001n)
  await tick()
  assert.equal(ctx.last.region.id, 2001)
  state.farm = 0n
  home.emit('SlotChanged', alice, 2n, false, 0n)
  await tick()
  assert.equal(ctx.last.status, 'ready')
  assert.equal(ctx.last.region, null)
})

test('A delayed response cannot restore the last account’s farm after an account change', async t => {
  const ctx = fixture(), { home, provider, state } = ctx
  const watcher = ctx.start()
  t.after(() => watcher.dispose())
  await watcher.ready
  let finish
  const saved = home.equipped
  home.equipped = () => new Promise(resolve => { finish = resolve })
  const pending = watcher.refresh()
  await tick()
  home.equipped = saved
  state.account = bob
  state.farm = 2000n
  provider.emit('accountsChanged', [bob])
  await tick()
  assert.equal(ctx.last.region.id, 2000)
  finish({ farm: 2002n })
  await pending
  assert.equal(ctx.last.region.id, 2000)
  assert.equal(state.reads.at(-1), bob)
})

test('Network changes, RPC errors and disconnect clear the scene. Disposal removes listeners', async () => {
  const ctx = fixture(), { home, provider, state } = ctx
  const watcher = ctx.start()
  await watcher.ready
  state.chainId = 1
  provider.emit('chainChanged', '0x1')
  await tick()
  assert.equal(ctx.last.status, 'error')
  assert.equal(ctx.last.region, null)
  state.chainId = 84532
  provider.emit('chainChanged', '0x14a34')
  await tick()
  assert.equal(ctx.last.region.id, 2002)
  home.equipped = async () => { throw Error('Offline') }
  await watcher.refresh()
  assert.equal(ctx.last.status, 'error')
  assert.equal(ctx.last.region, null)
  provider.emit('disconnect')
  await tick()
  assert.equal(ctx.last.status, 'disconnected')
  assert.equal(ctx.last.region, null)
  await watcher.dispose()
  assert.deepEqual(provider.eventNames(), [])
  assert.deepEqual(home.eventNames(), [])
})
