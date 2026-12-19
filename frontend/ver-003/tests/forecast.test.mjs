import test from 'node:test'
import assert from 'node:assert/strict'
import {readForecast,weatherIcon} from '../game/forecast.mjs'

const frame={calendar:{dayIndex:359n,dayBlock:899n},tick:50_000_000_000_000_000n,blockTag:2450019}

test('the farm forecast starts at the next game dawn and reads all six days at the HUD block',async()=>{
  const seen=[]
  const home={worldAt:async(farm,tick,at)=>{
    seen.push([farm,tick,at])
    const d=BigInt(seen.length)
    return [{dayIndex:359n+d,dayBlock:0n,year:2n,season:0n,dayOfSeason:d},d%4n,false]
  }}
  const days=await readForecast(home,0n,frame)
  assert.equal(days.length,6)
  assert.deepEqual(days.map(d=>d.weather),[1,2,3,0,1,2])
  assert.equal(days[0].calendar.year,2n)
  assert.equal(days[0].calendar.dayOfSeason,1n)
  assert.deepEqual(seen,Array.from({length:6},(_,i)=>[0n,frame.tick+1n+BigInt(i)*900n,{blockTag:frame.blockTag}]))
})

test('a missing or mismatched reading does not invent clear weather or shift the next day',async()=>{
  const home={worldAt:async(farm,tick)=>{
    const dayIndex=359n+(tick-frame.tick)/900n
    if(dayIndex===360n)throw Error('unavailable')
    if(dayIndex===361n)return [{dayIndex,dayBlock:0n},4n]
    if(dayIndex===362n)return [{dayIndex:361n,dayBlock:0n},1n]
    if(dayIndex===363n)return [{dayIndex,dayBlock:1n},1n]
    return [{dayIndex,dayBlock:0n},0n]
  }}
  const days=await readForecast(home,1n,{...frame,calendar:{dayIndex:359n,dayBlock:0n}})
  assert.deepEqual(days.slice(0,4),[null,null,null,null])
  assert.equal(days[4].calendar.dayIndex,364n)
  assert.equal(days[5].weather,0)
})

test('all four contract weather codes have distinct pixel icons and only clear skies change at night',()=>{
  const icons=[0,1,2,3].map(w=>weatherIcon(w))
  assert.equal(new Set([...icons,weatherIcon(0,true)]).size,5)
  for(const [w,icon] of icons.entries()){
    assert.match(icon,/^data:image\/svg\+xml,/)
    if(w)assert.equal(weatherIcon(BigInt(w),true),icon)
  }
})

test('snow, adapted variants and drought use the scheduled rates on the selected day',async()=>{
  const {weatherEffects}=await import('../game/forecast.mjs')
  const c={FarmBalance:{productionRates:async(mode,day,at)=>{
    assert.equal(day,358n)
    assert.equal(at.blockTag,77)
    return ({4:[7200n,325n],5:[11500n,0n],6:[5500n,0n]})[mode]
  }}}
  const note=await weatherEffects(c,'highlands',{weather:3,calendar:{dayIndex:358n}},77)
  assert.match(note,/72%.*3.25%.*115%.*0%.*55%/)
})
