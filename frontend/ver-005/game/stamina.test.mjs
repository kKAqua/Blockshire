// Standalone tests for the 005 overlay. Run these before materializing the RC7 base.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newVitals,vitalityDefaults as r,condition,projected,wakeUp,rest,effort,readVitals,
  refreshVitals,practiceRules,replenish} from './vitality.mjs'

const equipped=()=>{
  const v=newVitals(r,0)
  wakeUp(v,0)
  return v
}
test('A 30-minute day costs 20 stamina even with no action. One watering costs another 0.60.',()=>{
  const v=equipped()
  assert.deepEqual([projected(v,1800).stamina,projected(v,1800).satiety],[8000,9975])
  const work=effort(v,'water',900)
  assert.deepEqual([work.stamina,projected(work,1800).stamina],[8940,7940])
  assert.equal(condition(projected(v,6300)).energy,'Rested')
  assert.equal(condition(projected(v,6301)).energy,'Tired')
  assert.equal(condition(projected(v,8101)).energy,'Exhausted')
  assert.equal(projected(v,10**9).stamina,0)
  assert.throws(()=>effort(v,'unlockPlot',10**9),/Exhausted/)
  assert.equal(effort(v,'water',10**9).stamina,0)
})
test('A full sleeper stays asleep for a week. Actions wake and restart the awake clock.',()=>{
  const v=equipped(),week=7*24*3600
  rest(v,1,0)
  assert.equal(v.fullAt,0)
  assert.throws(()=>rest(v,1,30))
  const away=projected(v,week)
  assert.deepEqual([away.stamina,away.satiety,away.house,away.sleeping],[10000,2000,1,true])
  const work=effort(v,'water',week)
  assert.deepEqual([work.sleeping,work.house,work.stamina],[false,0,9940])
  assert.equal(projected(work,week+90).stamina,9815)
  replenish(v,4,1,week)
  assert.deepEqual([v.sleeping,v.stamina,v.satiety],[false,10000,2700])
})
test('Sleep rounds up only the last fractional second. New awake terms start at the revision.',()=>{
  const v=equipped()
  refreshVitals(v,r.with(2,180),1800)
  assert.equal(projected(v,1800).stamina,8000)
  rest(v,0,1800)
  assert.equal(v.fullAt,2040)
  assert.ok(projected(v,2039).stamina<10000)
  wakeUp(v,2040)
  assert.equal(projected(v,2220).stamina,9900)
  rest(v,0,2221)
  assert.equal(v.fullAt,2234)
  assert.equal(projected(v,2234).fullAt,0)
})
test('Legacy recovery parameters never enter new games. Old contracts fail before any balance is rendered.',async()=>{
  const old=r.with(2,360).with(13,5000).with(14,0)
  assert.deepEqual(practiceRules(old),r)
  for(const marker of [undefined,()=>4n,()=>{throw Object.assign(Error(),{code:'CALL_EXCEPTION'})}]){
    const Village={staminaVersion:marker,vitalityRules:()=>assert.fail('Old rule read')}
    await assert.rejects(readVitals({Village},'me',{}),/Ver. 005/)
  }
})
test('A matching wallet snapshot accepts full sleep without an end timestamp and hungry drain above 100%',async()=>{
  const Village={staminaVersion:()=>5n,vitalityRules:()=>[r.map(BigInt),1n],
    vitals:()=>[10000n,1900n,true,0n,2n,1n],satietyClock:()=>[true,50n,20n,15000n,12n]}
  const v=await readVitals({Village},'me',{})
  assert.deepEqual([v.sleeping,v.fullAt,v.house],[true,0,2])
  Village.vitals=()=>[9000n,1900n,false,0n,0n,1n]
  Village.satietyClock=()=>[true,50n,20n,12500n,90n]
  const awake=await readVitals({Village},'me',{})
  assert.equal(condition(awake).rate,12500)
})
