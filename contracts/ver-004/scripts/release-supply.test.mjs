// Run with node --test scripts/release-supply.test.mjs. No RPC or dependencies.
// Independent model for a fully subscribed Genesis release. For each set of
// eligible designs and each outstanding starter quota, offer the largest possible
// batch. Branch on every positive-weight selection and on both kinds of draw.
// The Solidity tests cover contract authorization, settlement and delivery.
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const source = readFileSync(new URL('../src/AttributeRegistry.sol', import.meta.url), 'utf8')
const limits = Object.fromEntries(Array.from(source.matchAll(
  /genesisSupply\[Traits\.Category\.(House|Farm)\]\.limits\s*=\s*\[uint64\((\d+)\),\s*(\d+),\s*(\d+)\]/g
), ([, category, ...caps]) => [category, caps.map(Number)]))

function explore(caps, mask) {
  const eligible = i => Boolean(mask & (1 << i))
  const included = stock => stock.reduce((n, x, i) => n + (eligible(i) ? x : 0), 0)
  const total = stock => stock.reduce((sum, x) => sum + x, 0)
  const seen = new Set()

  function visit(stock, starters, held) {
    const key = [...stock, starters, held].join(',')
    if (seen.has(key)) return
    seen.add(key)
    // Closed batches may release unsold units. They cannot increase the
    // commitment. Explore the most constrained case at each step.
    const selected = included(stock)
    assert(total(stock) >= starters + held && selected >= held, 'Overbooked ' + key)

    let canPay = false
    let canStart = false
    for (let i = 0; i < stock.length; i++) {
      if (!stock[i]) continue
      const rest = [...stock]
      --rest[i]
      if (held && eligible(i)) {
        canPay = true
        visit(rest, starters, held - 1)
      }
      if (starters && (!eligible(i) || selected > held)) {
        canStart = true
        visit(rest, starters - 1, held)
      }
    }
    assert((!held || canPay) && (!starters || canStart), 'Unfillable draw ' + key)
  }
  for (let rights = 0; rights <= 13; ++rights) {
    visit(caps, rights, Math.min(total(caps) - rights, included(caps)))
  }
  return seen.size
}

for (const category of ['House', 'Farm']) {
  test(category + ' reservations protect both free and paid draws', t => {
    assert.equal(limits[category]?.length, 3)
    let states = 0
    for (let mask = 1; mask < 8; ++mask) states += explore(limits[category], mask)
    t.diagnostic(states + ' reachable states')
  })
}
