import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimateGrowth, projectGrowth, readGrowth} from '../game/growth.mjs'

const epoch = 25_671_237n
const base = 10_000n
const bed = (duration, elapsed=0n, progress=0n) => ({
  crop:0n, talentVersion:17n, clock:{duration, lastBlock:epoch+elapsed, progress},
})

test('plains wheat uses the planted duration and applies care credits exactly once',()=>{
  const wheat=bed(79_200n)
  assert.deepEqual(estimateGrowth(wheat,epoch,base,base),
    {progress:0n,total:79_200n,remaining:79_200n,minutes:2640n})
  wheat.watered=true
  wheat.clock.progress=79_200n*1000n
  assert.deepEqual(estimateGrowth(wheat,epoch,base,base),
    {progress:7920n,total:79_200n,remaining:71_280n,minutes:2376n})
  wheat.fertilized=true
  wheat.clock.progress+=79_200n*2000n
  assert.equal(estimateGrowth(wheat,epoch,base,base).minutes,1848n)
})

test('night bonus switches at tick 450 and resets at dawn, offset by the deployment epoch',()=>{
  const duration=3n
  const remaining = elapsed => estimateGrowth(bed(duration,elapsed),epoch,base,2n*base).remaining
  assert.equal(remaining(448n),3n)
  assert.equal(remaining(449n),2n)
  assert.equal(remaining(450n),2n)
  assert.equal(remaining(899n),2n)
  assert.equal(remaining(900n),3n)
})

test('fractional credits count toward maturity before rounding minutes up',()=>{
  const partial=bed(33n,0n,17_500n)
  assert.deepEqual(estimateGrowth(partial,epoch,10_500n,10_500n),
    {progress:1n,total:33n,remaining:30n,minutes:1n})
  partial.clock.progress=14_999n
  assert.equal(estimateGrowth(partial,epoch,10_500n,10_500n).minutes,2n)
  partial.clock.progress=33n*base-1n
  assert.equal(estimateGrowth(partial,epoch,base,base).remaining,1n)
  partial.clock.progress++
  assert.deepEqual(estimateGrowth(partial,epoch,base,base),
    {progress:33n,total:33n,remaining:0n,minutes:0n})
})

test('projection crosses multiple boundaries without mutating or double-counting the last read',()=>{
  const plot=bed(4000n,400n,3333n)
  const before=structuredClone(plot)
  const project=delta=>projectGrowth(plot,epoch,base,11_500n,plot.clock.lastBlock+delta)
  const eta=project(0n)
  assert.deepEqual(eta,estimateGrowth(plot,epoch,base,11_500n))
  assert.equal(project(900n).progress,967n)
  assert.equal(project(900n).remaining,eta.remaining-900n)
  assert.equal(project(eta.remaining-1n).remaining,1n)
  assert.deepEqual(project(eta.remaining),{progress:4000n,total:4000n,remaining:0n,minutes:0n})
  assert.deepEqual(project(eta.remaining+9000n),project(eta.remaining))
  assert.deepEqual(plot,before)
})

test('estimated first crossing agrees with a per-tick simulation at all transition boundaries',()=>{
  for(const offset of [0n,1n,449n,450n,451n,899n,900n,1350n]){
    for(const duration of [1n,30n,518n,2891n]){
      const plot=bed(duration,offset,7199n)
      let t=0n, progress=plot.clock.progress
      while(progress<duration*base){
        progress+=(offset+t)%900n<450n?10_850n:12_375n
        ++t
      }
      assert.equal(estimateGrowth(plot,epoch,10_850n,12_375n).remaining,t)
    }
  }
})

test('large timelines preserve integer precision beyond safe JavaScript numbers',()=>{
  const days=10_000_000_000_001n
  const plot=bed(1350n*days,900n*days)
  const eta=estimateGrowth(plot,epoch,base,2n*base)
  assert.equal(eta.remaining,900n*days)
  assert.equal(eta.minutes,30n*days)
})

test('rates use the player, crop, pinned block and talent version from inspect',async()=>{
  const at={blockTag:654321}
  const c={
    Homestead:{epochBlock:async block=>{assert.equal(block,at);return epoch}},
    TalentLogic:{ratesAt:async(...args)=>{
      assert.deepEqual(args,['player',0n,17n,at])
      return [base,11_500n]
    }},
  }
  const plot=bed(20n,450n)
  assert.deepEqual(await readGrowth(c,'player',plot,at),
    {progress:0n,total:20n,remaining:18n,minutes:1n,epochBlock:epoch,dayRate:base,nightRate:11_500n})
})

test('empty plots, losses and a stale clock cannot produce a usable ETA',()=>{
  const plot=bed(1000n)
  for(const p of [bed(0n),{...plot,dead:true},{...plot,weatherDead:true}])
    assert.throws(()=>estimateGrowth(p,epoch,base,base),RangeError)
  assert.throws(()=>projectGrowth(plot,epoch,base,base,epoch-1n),RangeError)
})
