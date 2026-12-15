import { catalog } from './catalog.mjs'

export const pools = [
  ['Characters', 'CHARACTERS'],
  ['Cottages', 'COTTAGES'],
  ['Farms', 'FARMS']
].map(([name,en],kind) => ({
  kind, name, en,
  ids: [...catalog.values()].filter(card => card.kind === kind).map(card => card.id)
}))

// Preview only. Draw one card per pack, independently of previous packs.
export function drawExamples(kind, random = Math.random) {
  const pool = pools.find(pool => pool.kind === kind)
  if (!pool) throw new RangeError('Invalid collection')
  const { ids } = pool
  return [ids[Math.floor(random() * ids.length)]]
}
