// SPDX-License-Identifier: MIT
// Progress uses hundredths of a block. Settle before changing pets.
export function settle(plot, block) {
  const {last, progress, duration, boosts} = plot
  if (![last, progress, duration, block, ...boosts].every(v => typeof v === 'bigint' && v >= 0n)
      || duration === 0n || block < last || boosts.length > 3) throw new RangeError('invalid plot')
  const target = duration * 100n
  const rate = boosts.reduce((sum, boost) => sum + boost, 100n)
  const next = progress + (block - last) * rate
  return {...plot, last: block, progress: next >= target ? target : next, mature: next >= target}
}
