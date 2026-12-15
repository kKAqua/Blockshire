// Presentation only. A stored flag can never create a draw or change its result.
const fallback = new Map()

export function selectDraw(draws, pick, ctx) {
  // Resume an unopened mint first, without preventing an explicit pool selection.
  const unopened = ctx?.registry.tag === 'qa-002' &&
    draws.find(draw => draw.status === 4 && !packState(ctx, draw).visible)
  const next = unopened || draws.find(draw => draw.status !== 4) || draws[draws.length - 1]
  return {chosen: draws[pick] ?? next, next: next.i}
}

// Never unlock a route from a stored count. Check this wallet's three current
// draw records and their individual reveal receipts on every verified snapshot.
export function collectionsComplete(ctx, draws) {
  if (ctx.registry.tag !== 'qa-002') return true
  if (ctx.verified !== true || draws?.length !== 3) return false
  return [0,1,2].every(i => {
    const draw = draws.find(d => d.i === i)
    return draw?.status === 4 && packState(ctx, draw).visible
  })
}

export function gameView(ctx, requested, draws) {
  if (!ctx.active) return 'join'
  if (!collectionsComplete(ctx, draws)) return 'draw'
  return !requested || requested === 'join' ? (ctx.equipment.farm ? 'farm' : 'draw') : requested
}

export function packState({registry, account, verified}, draw) {
  if (draw.status !== 3 && draw.status !== 4) return {visible: false}
  // A settled draw can already have an ID. It is not proof of a mint.
  const afterMint = registry.tag === 'qa-002'
  if (afterMint) {
    const {i,id,local} = draw
    const validId = Number.isInteger(id) && [0,1,2].includes(i) &&
      id >= i*1000 && id < i*1000 + (i === 0 ? 13 : 3)
    if (verified !== true || draw.status !== 4 || !validId || !local) return {visible: false}
  }
  const {chainId, roundId} = registry
  const key = ['blockshire', 'pack', chainId, roundId, account.toLowerCase(),
    draw.i, draw.local, draw.id].join(':')
  function read() {
    if (fallback.has(key)) return fallback.get(key)
    try { return localStorage.getItem(key) } catch { return null }
  }
  function save(value) {
    try {
      localStorage.setItem(key, value)
      fallback.delete(key)
    } catch { fallback.set(key, value) }
  }
  const flag = read()
  return {
    key,
    auto: !flag && (afterMint ? draw.owned === true : draw.status === 3),
    visible: (!afterMint && draw.status === 4) || flag === 'revealed',
    shown() { if (!read()) save('shown') },
    reveal() { save('revealed') }
  }
}
