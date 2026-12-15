import { catalog } from './catalog.mjs'
import { pools } from './pools.mjs'

export function singleId(ids, kind = undefined) {
  if (!Array.isArray(ids) || ids.length !== 1) throw new Error('Invalid pack')
  const card = catalog.get(ids[0])
  if (!card || (kind !== undefined && card.kind !== kind)) throw new Error('Invalid pack')
  return card.id
}

// The preview locks a draw at selection, before any animation or reveal.
export function createDemoRound({read, write, draw}) {
  const picks = new Map()
  let saved
  try { saved = read() } catch { /* Session-only mode. */ }
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const {kind} of pools) {
      const entry = saved[kind]
      if (typeof entry?.revealed === 'boolean' && catalog.get(entry.id)?.kind === kind) {
        picks.set(kind, {id: entry.id, revealed: entry.revealed})
      }
    }
  }
  function get(kind) {
    if (!pools.some(pool => pool.kind === kind)) throw new RangeError('Invalid collection')
    return picks.has(kind) ? {...picks.get(kind)} : null
  }
  function save() {
    const snapshot = {}
    for (const [kind, entry] of picks) snapshot[kind] = {...entry}
    try { write(snapshot) } catch { /* Keep the in-memory picks if storage is blocked. */ }
  }
  function pick(kind) {
    const current = get(kind)
    if (current?.revealed) throw new Error('Already revealed')
    if (current) return current.id
    const id = singleId(draw(kind), kind)
    picks.set(kind, {id, revealed: false})
    save()
    return id
  }
  function reveal(kind, id) {
    const current = get(kind)
    if (!current || current.id !== id) throw new Error('Pack does not match selection')
    if (current.revealed) return
    picks.set(kind, {id, revealed: true})
    save()
  }
  function count() {
    return [...picks.values()].filter(entry => entry.revealed).length
  }
  function reset() {
    if (count() !== pools.length) throw new Error('Round incomplete')
    picks.clear()
    save()
  }
  return {get, pick, reveal, count, reset}
}
