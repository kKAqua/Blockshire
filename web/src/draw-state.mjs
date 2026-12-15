// Presentation only. A stored flag can never create a draw or change its result.
const fallback = new Map()

export function selectDraw(draws, pick) {
  const next = draws.find(draw => draw.status !== 4) ?? draws[draws.length - 1]
  return {chosen: draws[pick] ?? next, next: next.i}
}

export function packState({registry, account}, draw) {
  if (draw.status !== 3 && draw.status !== 4) return {visible: false}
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
    auto: draw.status === 3 && !flag,
    visible: draw.status === 4 || flag === 'revealed',
    shown() { if (!read()) save('shown') },
    reveal() { save('revealed') }
  }
}
