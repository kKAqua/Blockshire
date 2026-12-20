// Default Ver. 004 prices in whole SEED. Deployments may later change store terms.
// No runtime dependencies, so the admin console and the local planner can share this list.
function prices(values) {
  return Object.freeze(values.map(buyback => Object.freeze({ buyback, sale: 2 * buyback })))
}

// Watering-can units per plot, ordered by seed ID 3000 through 3015.
export const cropWater = Object.freeze([1, 1, 2, 2, 2, 3, 2, 1, 2, 3, 3, 3, 2, 3, 2, 2])
export const cropPrices = prices([4, 6, 7, 9, 8, 25, 11, 5, 9, 18, 42, 26, 8, 20, 37, 34])
export const productPrices = prices([10, 37, 21, 26, 11, 27, 33, 33, 30, 39, 46])
export const sickle = Object.freeze({ id: 7006, category: 15, durability: 100 })
export const toolPrices = Object.freeze({ 7002: 20, 7003: 20, 7004: 120, 7005: 80, 7006: 20 })

// Per design unit + payment caps, and one pooled cap per category. All reset at UTC midnight.
export const limits = Object.freeze({
  5: Object.freeze({ units: 5000, budget: 20000, dailyCategoryBudget: 50000 }),
  7: Object.freeze({ units: 1200, budget: 12000, dailyCategoryBudget: 30000 })
})

// Applies only to adopted individuals. Farm vouchers are not buyback inventory.
export const animalLimits = Object.freeze({ units: 12, budget: 600, dailyCategoryBudget: 3000 })

// Integer SEED in and out. Use the breed's configured base cost, never a market quote.
export function disposalFee(cost) {
  const price = Number(cost)
  if (!Number.isSafeInteger(price) || price <= 0 || price > 65535) {
    throw new RangeError('Breed cost must be positive whole SEED (uint16)')
  }
  return Math.min(10, Math.max(2, Math.floor(price / 20)))
}
