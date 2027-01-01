// Ver. 004 local price reset plan. Not needed for a fresh deployment. No signer, transaction, asset issuance or funding.
import { Contract, JsonRpcProvider, parseEther } from 'ethers'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { directory, json, selectRound } from './rounds.mjs'

import { cropPrices, productPrices, limits } from './economy-data.mjs'

export async function storePlan(provider, tag, root) {
  const m = await selectRound(provider, 'local', tag, false, root)
  const { dir, active } = directory('local', tag, root)
  if (json(active).roundId !== m.roundId) throw Error('Select this local round first')
  const { OfficialStore: abi } = json(join(dir, 'abi.json'))
  const store = new Contract(m.addresses.OfficialStore, abi, provider)
  const calls = []
  const add = (method, ...args) => calls.push({
    method, args, to: store.target, data: store.interface.encodeFunctionData(method, args)
  })
  const value = amount => parseEther(String(amount))
  for (const [category, firstId, prices] of [[5, 4000, cropPrices], [7, 6000, productPrices]]) {
    const { units, budget, dailyCategoryBudget } = limits[category]
    prices.forEach(({ sale, buyback }, j) => add('setPrice', category, 1, firstId + j,
      value(sale), value(buyback), true, units, value(budget)))
    add('setCategoryBudget', category, value(dailyCategoryBudget))
  }
  return { chainId: m.chainId, roundId: m.roundId, tag, store: store.target, calls }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) throw Error('Usage: node scripts/store-plan.mjs <local-round-tag>')
  const url = new URL(process.env.ANVIL_RPC_URL || 'http://127.0.0.1:8545')
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') throw Error('Use local loopback HTTP')
  const provider = new JsonRpcProvider(url.href, undefined, {cacheTimeout:-1, batchMaxCount:1})
  try {
    const plan = await storePlan(provider, process.argv[2])
    console.log(JSON.stringify(plan, (_, v) => typeof v === 'bigint' ? String(v) : v, 2))
  } finally { provider.destroy() }
}
