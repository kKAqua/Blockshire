import {validSpeed} from './clock.mjs?v=edeef8d041cbb4a2'
// Preserve fractions of a growth tick until formatting the displayed progress.
const SCALE = 10_000n, HALF = 450n, DAY = 2n * HALF
const ceilDiv = (n, d) => (n + d - 1n) / d

// GenesisPlan.integrate counts [start, finish), with dawn at epochBlock.
function nights(t) {
  const offset = t % DAY
  return t / DAY * HALF + (offset > HALF ? offset - HALF : 0n)
}

// Project only while the same crop and rates apply. The caller must confirm
// harvestability and survival with Homestead.inspect, including at ETA zero.
export function projectGrowth(bed, epochBlock, dayRate, nightRate, tick, speed=10) {
  const {lastBlock, duration:total, progress:stored} = bed.clock
  if (bed.dead || bed.weatherDead || total <= 0n || stored < 0n || stored > total*SCALE ||
      lastBlock < epochBlock || tick < lastBlock || dayRate < SCALE || nightRate < dayRate)
    throw new RangeError('Check the crop and game clock again.')
  const start = lastBlock - epochBlock
  const prior = nights(start)
  const extra = nightRate - dayRate
  const gain = elapsed => elapsed * dayRate + (nights(start + elapsed) - prior) * extra
  const elapsed = tick - lastBlock
  const need = total * SCALE - stored
  const earned = gain(elapsed)
  if (earned >= need) return {progress:total, total, remaining:0n, minutes:0n}

  // Find the first tick that meets the target, including a possible night
  // bonus. Uniform growth has a closed form and needs no search.
  let lo = elapsed, hi = ceilDiv(need, dayRate)
  if (extra) {
    while (lo < hi) {
      const mid = (lo + hi) / 2n
      if (gain(mid) >= need) hi = mid
      else lo = mid + 1n
    }
  }
  const remaining = hi - elapsed
  return {progress:(stored + earned) / SCALE, total, remaining, minutes:ceilDiv(remaining, 30n*BigInt(validSpeed(speed)))}
}

export function estimateGrowth(bed, epochBlock, dayRate, nightRate, speed) {
  return projectGrowth(bed, epochBlock, dayRate, nightRate, bed.clock.lastBlock, speed)
}

// Use the talent revision recorded at sowing and the same block as inspect.
export async function readGrowth(c, account, bed, at, speed) {
  const [epochBlock, [dayRate, nightRate]] = await Promise.all([
    c.Homestead.epochBlock(at),
    c.TalentLogic.ratesForTags(account, bed.tags, bed.talentVersion, at),
  ])
  return {...estimateGrowth(bed, epochBlock, dayRate, nightRate, speed), epochBlock, dayRate, nightRate}
}
