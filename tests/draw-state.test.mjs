import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packState, selectDraw} from '../web/src/draw-state.mjs'

const ctx = {registry: {chainId: 84532, roundId: 'test-round'}, account: '0xABC'}
const draw = {status: 3, i: 0, local: 12n, id: 0}

test('selection follows the first unclaimed draw unless the player selects another', () => {
  const draws = [{status: 4, i: 0}, {status: 2, i: 1}, {status: 1, i: 2}]
  assert.equal(selectDraw(draws, '').chosen.i, 1)
  assert.deepEqual(selectDraw(draws, '0'), {chosen: draws[0], next: 1})
  assert.equal(selectDraw(draws.map(d => ({...d, status: 4})), '').chosen.i, 2)
})

test('an unconfirmed result cannot show or play, even with a previously revealed ID', () => {
  const wallet = {...ctx, account: '0x012'}
  packState(wallet, draw).reveal()
  for (const status of [1, 2]) {
    assert.deepEqual(packState(wallet, {...draw, status}), {visible: false})
  }
})

test('closing an unopened #0 suppresses autoplay only; reveal and replay survive a reload', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v)}
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  const first = packState(ctx, draw)
  assert.equal(first.auto, true)
  assert.equal(first.visible, false)
  first.shown()
  const {packState: restored} = await import('../web/src/draw-state.mjs?reload')
  const closed = restored({...ctx, account: '0xabc'}, draw)
  assert.equal(closed.auto, false)
  assert.equal(closed.visible, false)
  closed.reveal()
  first.shown()
  assert.equal(packState(ctx, draw).visible, true)
  assert.equal(packState(ctx, draw).auto, false)
  assert.equal(packState({...ctx, account: '0xDEF'}, draw).auto, true)
  assert.equal(packState({...ctx, registry: {...ctx.registry, roundId: 'next'}}, draw).auto, true)
  assert.equal(packState(ctx, {...draw, local: 13n}).auto, true)
  assert.equal(packState(ctx, {...draw, id: 1}).auto, true)
})

test('claimed and transferred results are visible without autoplay', () => {
  for (const owned of [true, false]) {
    const state = packState(ctx, {...draw, status: 4, owned})
    assert.equal(state.auto, false)
    assert.equal(state.visible, true)
  }
})

test('storage failure does not prevent viewing and claiming a result', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, get() { throw new Error('no storage') }
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  const farm = {status: 3, i: 2, local: 22n, id: 2002}
  packState(ctx, farm).shown()
  assert.equal(packState(ctx, farm).auto, false)
  packState(ctx, farm).reveal()
  assert.equal(packState(ctx, farm).visible, true)
})

const qa2 = {registry:{chainId:84532,roundId:'mint-round',tag:'qa-002'},account:'0xaBc',verified:true}

test('QA-002 assignment does not expose a pack, even if the assigned ID is known', () => {
  for(const status of [1,2,3]){
    assert.deepEqual(packState(qa2,{...draw,status}),{visible:false})
  }
  assert.deepEqual(packState({...qa2,verified:false},{...draw,status:4,owned:true}),{visible:false})
})

test('QA-002 first opens a verified minted pack, then allows manual reopening', () => {
  const minted={...draw,status:4,owned:true}
  const first=packState(qa2,minted)
  assert.ok(first.key)
  assert.equal(first.auto,true)
  assert.equal(first.visible,false)
  first.shown()
  const closed=packState(qa2,minted)
  assert.equal(closed.key,first.key)
  assert.equal(closed.auto,false)
  assert.equal(closed.visible,false)
  closed.reveal()
  const revealed=packState(qa2,minted)
  assert.equal(revealed.visible,true)
  assert.equal(revealed.auto,false)
  assert.deepEqual(packState(qa2,draw),{visible:false})
  assert.equal(packState({...qa2,account:'0x456'},minted).auto,true)
})

test('QA-002 does not autoplay transferred tokens or draws with unknown ownership', () => {
  for(const owned of [false,undefined]){
    const state=packState(qa2,{...draw,status:4,local:200n,owned})
    assert.equal(state.auto,false)
    assert.equal(state.visible,false)
  }
})

test('QA-001 keeps pre-claim opening and the existing minted card display',()=>{
  const archived={...ctx,registry:{...ctx.registry,tag:'qa-001',roundId:'archive'}}
  assert.equal(packState(archived,draw).auto,true)
  assert.equal(packState(archived,{...draw,status:4,owned:true}).visible,true)
  assert.equal(packState(archived,{...draw,status:4,owned:true}).auto,false)
})
