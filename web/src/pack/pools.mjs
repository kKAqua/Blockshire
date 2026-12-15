import { catalog } from './catalog.mjs'

export const pools = [
  ['Characters', 'CHARACTERS'],
  ['Cottages', 'COTTAGES'],
  ['Farms', 'FARMS']
].map(([name,en],kind) => ({
  kind, name, en,
  ids: [...catalog.values()].filter(card => card.kind === kind).map(card => card.id)
}))

// Preview only. Each slot is sampled independently, so duplicates are possible.
export function drawExamples(kind, random = Math.random) {
  const pool = pools.find(pool => pool.kind === kind)
  if (!pool) throw new RangeError('Invalid collection')
  const { ids } = pool
  return Array.from({ length: 3 }, () => ids[Math.floor(random() * ids.length)])
}
