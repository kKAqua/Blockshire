// QA-002. Supply provider-only ethers v6 contracts from one verified round.
// Recreate this snapshot on a block, account, chain or round change. All currency
// values are integer SEED base units. No signer, approval, broadcast or RPC URL.
function check(ok, reason) {
  if (!ok) throw new Error(reason)
}

function uint(value, bits = 256, min = 0n) {
  check(typeof value === 'bigint' || Number.isSafeInteger(value) ||
    (typeof value === 'string' && /^(0|[1-9]\d{0,77})$/.test(value)), 'Expected integer')
  const n = BigInt(value)
  check(n >= min && n < 1n << BigInt(bits), 'Integer outside range')
  return n
}

function address(value) {
  check(typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value) &&
    !/^0x0{40}$/i.test(value), 'Expected nonzero address')
  return value.toLowerCase()
}

// The scene uses zero-based sprite IDs. For live play pass actual Wildlife
// token IDs from the equipment slots, never the species index or the pet catalog.
export function isEquippedPet(slots, id) {
  if (!Array.isArray(slots) || slots.length > 3) return false
  try {
    const target = uint(id)
    const used = slots.filter(n => n != null && n !== -1).map(n => uint(n))
    return new Set(used).size === used.length && used.includes(target)
  } catch {
    return false
  }
}

const store = 'OfficialStore', market = 'Marketplace'
const collections = ['GenesisCharacters', 'Houses', 'Farms', 'Wildlife', 'Farm', 'Items']
const open = 1n, unapproved = 6n

export function plazaAt(contracts, playerAddress, blockNumber) {
  const from = address(playerAddress), blockTag = uint(blockNumber)
  const c = {...contracts}, plans = new WeakSet()
  const target = async name => address(await c[name].getAddress())
  const read = (name, method, ...args) =>
    c[name].getFunction(method).staticCall(...args, {blockTag, from})
  async function plan(contract, method, args, details = {}) {
    const to = await target(contract)
    const data = c[contract].interface.encodeFunctionData(method, args)
    const result = Object.freeze({contract, method, args: Object.freeze(args), from, to, data, blockTag, ...details})
    plans.add(result)
    return result
  }

  // eth_call also checks live budget/capacity, locks and receiver callbacks.
  // A successful simulation reserves neither funds nor inventory.
  async function simulate(p) {
    check(plans.has(p), 'Plan belongs to another snapshot')
    return read(p.contract, p.method, ...p.args)
  }

  async function payment(name, amount) {
    const spender = await target(name)
    const [balance, allowance] = await Promise.all([
      read('Seed', 'balanceOf', from), read('Seed', 'allowance', from, spender)
    ])
    check(balance >= amount, 'Not enough SEED')
    return {amount, spender, allowance, approvalNeeded: allowance < amount}
  }

  async function inventory(collection, id, units, operatorName) {
    const operator = await target(operatorName)
    const unique = collection === 'Wildlife' || collection === 'GenesisCharacters'
    if (unique) {
      check(units === 1n && address(await read(collection, 'ownerOf', id)) === from, 'NFT unavailable')
    } else {
      check(await read(collection, 'balanceOf', from, id) >= units, 'Not enough items')
    }
    const approved = await read(collection, 'isApprovedForAll', from, operator) ||
      (unique && (await read(collection, 'getApproved', id)).toLowerCase() === operator)
    return {collection, operator, approvalNeeded: !approved}
  }

  async function board() {
    const [[day, refreshBlock, completedMask, basket], farm, items] = await Promise.all([
      read('Seed', 'tavernBoard', from), target('Farm'), target('Items')
    ])
    check(basket.length === 3 && refreshBlock > blockTag && completedMask < 8n, 'Invalid board')
    // Use the contract's issued-ID snapshot, including future designs. Keep
    // empty slots in place so the bitmask and delivery indices always agree.
    const requests = basket.map(({asset, item, units, reward}, slot) => {
      const done = Boolean(completedMask & (1n << BigInt(slot)))
      let collection = null
      if (/^0x0{40}$/i.test(asset)) {
        check(item === 0n && units === 0n && reward === 0n && !done, 'Invalid empty request')
      } else {
        const token = address(asset)
        check((token === farm || token === items) && units > 0n && reward > 0n, 'Invalid request')
        collection = token === farm ? 'Farm' : 'Items'
      }
      return {slot, asset, collection, item, units, reward, done, available: collection !== null && !done}
    })
    return {day, refreshBlock, completedMask, requests}
  }

  async function deliver(expectedDay, slot) {
    const index = uint(slot, 8), b = await board()
    check(index < 3n && b.day === uint(expectedDay), 'Stale day or invalid request')
    const r = b.requests[Number(index)]
    check(!r.done, 'Already delivered')
    check(r.available, 'Empty request slot')
    // Seed burns the caller's selected balance and mints the reward atomically.
    // No operator permission, store quote, listing or buyback reserve is involved.
    check(await read(r.collection, 'balanceOf', from, r.item) >= r.units, 'Not enough items')
    return plan('Seed', 'deliver', [b.day, index], {...r, approvalNeeded: false, refreshBlock: b.refreshBlock})
  }

  async function official(itemId, units = 1) {
    const id = uint(itemId), count = uint(units, 256, 1n), asset = await target('Farm')
    const [[key, category, terms], listed] = await Promise.all([
      read(store, 'quote', asset, id), read(store, 'listed', asset, id)
    ])
    check(category === 5n || category === 7n, 'Expected a crop or animal product')
    return {asset, id, units: count, key, category, terms, listed,
      cost: uint(terms.sale * count), payout: uint(terms.buyback * count)}
  }

  async function buy(id, units, version, maxPayment) {
    const q = await official(id, units)
    check(q.terms.version === uint(version, 64) && q.cost <= uint(maxPayment), 'Quote changed')
    check(q.listed >= q.units, 'Insufficient official stock')
    return plan(store, 'buy', [q.asset, q.id, q.units, q.cost, q.terms.version], await payment(store, q.cost))
  }

  async function sell(id, units, version, minPayment) {
    const q = await official(id, units)
    check(q.terms.enabled && q.terms.version === uint(version, 64) && q.payout >= uint(minPayment), 'Buyback unavailable')
    const held = await inventory('Farm', q.id, q.units, store)
    return plan(store, 'sell', [q.asset, q.id, q.units, q.payout, q.terms.version], {...held, payout: q.payout})
  }

  async function page(first = 1, limit = 20) {
    const start = uint(first, 256, 1n), size = uint(limit, 256, 1n)
    check(size <= 50n, 'Page too large')
    const [orders, states] = await read(market, 'page', start, size)
    return orders.map((order, i) => ({id: start + BigInt(i), order, status: states[i]}))
  }

  async function list(collection, tokenId, units, unitPrice, expiry) {
    check(collections.includes(collection), 'Unknown collection')
    const id = uint(tokenId), quantity = uint(units, 128, 1n)
    const price = uint(unitPrice, 128, 1n), end = uint(expiry, 64, blockTag + 1n)
    const asset = await target(collection)
    const prior = await read(market, 'latest', from, asset, id)
    check(!prior || await read(market, 'status', prior) !== open, 'Already listed')
    return plan(market, 'list', [asset, id, quantity, price, end], await inventory(collection, id, quantity, market))
  }

  async function fill(orderId, units, maxPayment) {
    const id = uint(orderId, 256, 1n), n = uint(units, 128, 1n)
    const order = await read(market, 'order', id)
    check(address(order.seller) !== from && n <= order.remaining, 'Invalid buyer or quantity')
    // Use the contract's incremental fee even when an order was partially filled.
    const [paid, fee, proceeds] = await read(market, 'quote', id, n)
    check(paid <= uint(maxPayment) && paid === fee + proceeds, 'Price limit or invalid quote')
    return plan(market, 'buy', [id, n, paid, from], {fee, proceeds, ...await payment(market, paid)})
  }

  async function cancel(orderId) {
    const id = uint(orderId, 256, 1n)
    const [{seller}, status] = await Promise.all([read(market, 'order', id), read(market, 'status', id)])
    check(address(seller) === from && (status === open || status === unapproved), 'Cannot cancel order')
    return plan(market, 'cancel', [id])
  }

  async function craft(inputId) {
    const input = uint(inputId)
    const [output, amount] = await read('Workshop', 'recipe', input)
    check(await read('Farm', 'balanceOf', from, input) >= amount, 'Not enough ingredients')
    return plan('Workshop', 'craft', [input], {output, amount})
  }

  // Equipment selection is provided by the client. The chain independently
  // verifies current ownership. Following changes no slot, boost or token state.
  async function follow(equippedTokenIds, tokenId) {
    const id = uint(tokenId, 256, 1n)
    check(isEquippedPet(equippedTokenIds, id), 'Pet is not equipped')
    check(address(await read('Wildlife', 'ownerOf', id)) === from, 'Pet has moved')
    return id
  }

  return Object.freeze({board, deliver, official, buy, sell, page, list, fill, cancel, craft, follow, simulate})
}
