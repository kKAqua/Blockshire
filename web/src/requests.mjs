// Mirror of the QA-002 request generator. These are local fixture coordinates,
// never addresses or block heights for a live round.
import {keccak256, AbiCoder} from '../public/ethers.min.js'

const chainId = 31337
const seedAddress = '0x0000000000000000000000000000000000000001'
const epoch = 900, dayLength = 900
const coder = AbiCoder.defaultAbiCoder()
const seedPrices = [5,10,20,40,100,200,400,8,12,24,40,60,12,24,40,40]
const animalPrices = [20,60,45,40,25,35,50,70,55,80,90]
const crops = [3,6,9,15,36,120,100,8,12,16,55,36,17,23,26,26]
const products = [3,18,5,14,4,105,18,16,13,45,60]
const tools = [8,6,15,24]
const valid = n => Number.isSafeInteger(n) && n > 0
const busy = new WeakSet()

function difficulty(id, generation) {
  if (!valid(id) || !valid(generation) || generation > 0xffffffff) return
  if (id >= 7004 && generation > 1) return 25 + 5 * Math.min(generation, 15)
  if (generation !== 1) return
  if (id >= 7000) return tools[id-7000]
  if (id >= 6000) return products[id-6000]
  if (id >= 5000) return Math.floor(animalPrices[id-5000] / 5)
  if (id >= 4000) return crops[id-4000]
  if (id >= 3000) return Math.floor(seedPrices[id-3000] / 5)
}

// Call only on a new mint, never on transfers, sales of existing stock or burns.
// A day's mints enter the snapshot at the following dawn. Keep the very first
// mint separately for same-day vacancies, including multiple mints in one block.
export function issue(state, id, n, block, generation = 1) {
  const base = difficulty(id, generation)
  if (!valid(base) || !valid(n) || !Number.isSafeInteger(block) ||
      block < (state.tavern?.lastBlock ?? 0)) throw new Error('InvalidMint')
  const ledger = state.tavern ??= {designs: [], doneDay: -1, mask: 0, mintedCents: 0}
  const from = 1 + Math.floor((block - epoch) / dayLength)
  let row = ledger.designs.find(v => v.id === id)
  if (!row) {
    row = {id, generation, firstBlock: block, initial: n, totals: []}
    ledger.designs.push(row)
  }
  const prior = row.totals.at(-1)
  const total = (prior?.[1] ?? 0) + n
  if (generation !== row.generation || !valid(total)) throw new Error('InvalidMint')
  if (prior?.[0] === from) prior[1] = total
  else row.totals.push([from, total])
  ledger.lastBlock = block
}

function request(row, day, roll, done) {
  const {id, generation, totals, initial} = row
  const issued = totals.findLast(([from]) => from <= day)?.[1] ?? initial
  const rarity = issued === 1 ? 4 : issued < 10 ? 3 : issued < 100 ? 2 : 1
  const base = difficulty(id, generation)
  const score = base * rarity
  const max = Math.min(5 - rarity, score >= 100 ? 1 : score >= 20 ? 2 : 4)
  const units = 1 + Number((roll >> 64n) % BigInt(max))
  const reward = (score * 100 + Number((roll >> 128n) % 100n)) / 100
  return {id, units, reward, issued, done, rarity, base}
}

export function board(state, block) {
  if (!Number.isSafeInteger(block) || block < epoch) throw new Error('BeforeEpoch')
  const day = Math.floor((block - epoch) / dayLength)
  const first = epoch + day * dayLength
  const ledger = state.tavern
  const designs = ledger?.designs ?? []
  const available = designs.filter(d => d.firstBlock < first)
  const mask = ledger?.doneDay === day ? ledger.mask : 0
  const requests = [0, 1, 2].map(slot => {
    const roll = BigInt(keccak256(coder.encode(
      ['uint256', 'address', 'uint256', 'uint8'], [chainId, seedAddress, first, slot]
    )))
    const row = available.length
      ? available.splice(Number(roll % BigInt(available.length)), 1)[0]
      : designs[slot]
    if (!row || row.firstBlock > block) return null
    return request(row, day, roll, Boolean(mask & (1 << slot)))
  })
  return {day, refreshBlock: first + dayLength, requests}
}

// Full delivery only. The caller spends the actual item and invalidates any
// outside listing. Successful delivery creates the quoted SEED once per slot.
export function deliver(state, block, day, slot, qtyById, spendById) {
  if (busy.has(state)) throw new Error('Busy')
  const current = board(state, block)
  if (day !== current.day || block < (state.tavern?.lastBlock ?? 0) ||
      !Number.isInteger(slot) || slot < 0 || slot > 2) throw new Error('InvalidRequest')
  const r = current.requests[slot]
  if (!r) throw new Error('InvalidRequest')
  if (r.done) throw new Error('AlreadyDelivered')
  const ledger = state.tavern
  const reward = Math.round(r.reward * 100)
  const coins = Math.round(state.coins * 100)
  if (!Number.isSafeInteger(coins) || coins < 0 || !valid(coins + reward) ||
      !valid(ledger.mintedCents + reward)) throw new Error('InvalidBalance')
  busy.add(state)
  try {
    const held = qtyById(r.id)
    if (!valid(held) || held < r.units) throw new Error('InsufficientInventory')
    if (spendById(r.id, r.units) === false) throw new Error('InsufficientInventory')
    ledger.mask = (ledger.doneDay === day ? ledger.mask : 0) | (1 << slot)
    ledger.doneDay = day
    ledger.lastBlock = block
    ledger.mintedCents += reward
    state.coins = (coins + reward) / 100
    return {...r, done: true}
  } finally {
    busy.delete(state)
  }
}
