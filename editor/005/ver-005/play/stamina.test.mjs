// Standalone tests for the 005 overlay. Run these before materializing the RC7 base.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newVitals,vitalityDefaults as r,condition,projected,wakeUp,rest,effort,readVitals,
  refreshVitals,practiceRules,replenish,restorePoints} from './vitality.mjs?v=d04b8ba9a86d74f4'

const equipped=()=>{
  const v=newVitals(r,0)
  wakeUp(v,0)
  return v
}
test('A 30-minute day costs 20 stamina even with no action. One watering costs another 0.60.',()=>{
  const v=equipped()
  assert.deepEqual([projected(v,1800).stamina,projected(v,1800).satiety],[8000,9000])
  const work=effort(v,'water',900)
  assert.deepEqual([work.stamina,projected(work,1800).stamina],[8940,7940])
  assert.equal(condition(projected(v,5399)).energy,'Rested')
  assert.equal(condition(projected(v,5400)).energy,'Tired')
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
  assert.deepEqual([away.stamina,away.satiety,away.house,away.sleeping],[10000,6000,1,true])
  const work=effort(v,'water',week)
  assert.deepEqual([work.sleeping,work.house,work.stamina],[false,0,9940])
  assert.equal(projected(work,week+90).stamina,9840)
  replenish(v,4,1,week)
  assert.deepEqual([v.sleeping,v.stamina,v.satiety],[false,10000,6700])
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
    vitals:()=>[10000n,1900n,true,0n,2n,1n],routineClock:()=>[0n,0n,0n],satietyClock:()=>[true,2000n,20n,15000n,12n]}
  const v=await readVitals({Village},'me',{})
  assert.deepEqual([v.sleeping,v.fullAt,v.house],[true,0,2])
  Village.vitals=()=>[9000n,1900n,false,0n,0n,1n]
  Village.satietyClock=()=>[true,2000n,20n,12500n,90n]
  const awake=await readVitals({Village},'me',{})
  assert.equal(condition(awake).rate,12500)
  Village.vitals=()=>[9000n,7000n,false,0n,0n,1n]
  await assert.rejects(readVitals({Village},'me',{}))
  Village.routineClock=()=>[5400n,5400n,0n]
  const due=await readVitals({Village},'me',{})
  assert.deepEqual([condition(due).rate,condition(due).extra,condition(due).wear],[12500,2000,0])
  Village.routineClock=()=>[5400n,0n,1n]
  await assert.rejects(readVitals({Village},'me',{}))
})

test('Independent awake-day deadlines survive sleep, work and beer. A meal and a qualifying sleep each clear only their own debt.',()=>{
  const v=equipped()
  const before=projected(v,5399)
  assert.equal(condition(before).mealDue,false)
  assert.equal(condition(before).restDue,false)
  const due=projected(v,5400)
  assert.deepEqual([due.stamina,due.satiety,due.mealAwake,due.restAwake],[4000,7000,5400,5400])
  assert.deepEqual([condition(due).mealDue,condition(due).restDue,condition(due).rate],[true,true,12500])
  assert.deepEqual([condition(due).hunger,condition(due).energy],['Hungry','Tired'])
  assert.equal(effort(v,'water',5400).stamina,3928)
  assert.equal(projected(v,5490).stamina,3875)
  assert.equal(condition({...due,stamina:10000}).wear,0)
  restorePoints(v,12,12,5400)
  assert.deepEqual([v.mealAwake,v.restAwake],[5400,5400])
  rest(v,0,5400)
  wakeUp(v,5459)
  assert.deepEqual([v.mealAwake,v.restAwake,v.sleepSeconds],[5400,5400,0])
  rest(v,0,5460)
  const rested=projected(v,5520)
  assert.deepEqual([rested.mealAwake,rested.restAwake,rested.sleepSeconds],[5401,0,60])
  assert.deepEqual([condition(rested).mealDue,condition(rested).restDue],[true,false])
  wakeUp(v,5520)
  assert.equal(condition(v).rate,12500)
  replenish(v,0,1,5521)
  assert.deepEqual([v.mealAwake,v.restAwake,condition(v).rate],[0,1,10000])
  replenish(v,4,1,10921)
  assert.deepEqual([v.mealAwake,v.restAwake,condition(v).restDue],[0,5401,true])
  assert.equal(effort(v,'water',10921).stamina,v.stamina-72)
})
test('Sleeping spends 5% including offline full rest, protects 60 without feeding a low wallet, and preserves partial debits',()=>{
  const v=equipped()
  rest(v,1,0)
  for(const [hours,food] of [[8,9200],[24,7600],[48,6000],[720,6000]]){
    const after=projected(v,hours*3600)
    assert.deepEqual([after.satiety,after.mealAwake,after.restAwake,after.sleeping],[food,0,0,true])
  }
  v.satiety=5500
  v.foodCarry=17000000
  wakeUp(v,86400)
  assert.deepEqual([v.satiety,v.foodCarry],[5500,17000000])
  assert.equal(projected(v,86401).satiety,5499)
})
test('Timing and sleep terms change at their saved times, including across irregular fractional rates',()=>{
  const v=equipped()
  refreshVitals(v,r.with(42,30).with(43,1).with(44,2),30)
  assert.equal(v.stamina,9966)
  assert.deepEqual([condition(v).mealDue,condition(v).restDue],[true,false])
  assert.equal(condition(projected(v,60)).restDue,true)
  rest(v,1,60)
  const atBed=v.satiety
  refreshVitals(v,v.rules.with(47,30).with(45,1111).with(40,321),90)
  assert.equal(v.restAwake,0)
  assert.equal(v.mealAwake,60)
  assert.equal(v.satiety,atBed-1)
  const initial=v.foodCarry,elapsed=9876
  const later=projected(v,90+elapsed)
  assert.equal(later.satiety,v.satiety-Math.floor((initial+elapsed*321*1111)/36000000))
  assert.equal(later.foodCarry,(initial+elapsed*321*1111)%36000000)
  refreshVitals(v,v.rules.with(45,0).with(46,99),90+elapsed)
  assert.equal(projected(v,999999).satiety,later.satiety)
})
