// Optional QA-002 local fixture. Only plans calls. No signer, transaction, asset issuance or funding.
import { Contract, JsonRpcProvider, parseEther } from 'ethers'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { directory, json, selectRound } from './rounds.mjs'

const buybacks = [
  [2,5,8,14,35,120,100,3,5,9,14,20,5,9,14,14],
  [3,18,5,14,4,105,18,16,13,45,60]
]
const salePrices = [
  [7,7,25,25,141,141,141,7,7,25,141,141,25,25,25,25],
  [7,25,7,25,7,141,25,25,25,141,141]
]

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
  for (const [i, category] of [5,7].entries()) {
    const firstId = i === 0 ? 4000 : 6000
    buybacks[i].forEach((value, j) => add('setPrice', category, 1, firstId + j,
      parseEther(String(salePrices[i][j])), parseEther(String(value)), true, 100, parseEther('5000')))
    add('setCategoryBudget', category, parseEther('20000'))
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
