import test from 'node:test'
import assert from 'node:assert/strict'
import {vitalityDefaults as rules,validVitality,newVitals,refreshVitals,condition,effort,discountedWear,projected,rest,wakeUp,eatFromBag,readVitals,roomId,sleepRate} from '../game/vitality.mjs'
import {tradeProduce,act,advance,watchPracticeRules} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'
import {mealQuote,purchaseMeal} from '../game/monetary.mjs'
import {funded,balanced} from './helpers/equipped.mjs'
import {bedroomScene} from '../game/world/index.mjs'
import {validPlan,verifyTargets} from '../game/actions.mjs'
import {checkFarmIntent} from '../game/farm-wallet.mjs'

function player(stamina,satiety=10000,at=100){
  return {...newVitals(rules,at),stamina,satiety,fresh:false}
}

test('Caps, house rates, status boundaries, activity and serving rules match the allowed ranges',()=>{
  assert.ok(validVitality(rules))
  for(const [i,n] of [[0,9],[1,1001],[2,0],[3,86401],[4,999],[5,50001],[6,-1],[7,101],
    [8,90],[9,31],[10,0],[11,5001],[12,10001],[13,10001],[14,5001],[20,10001],[21,20001],[39,1001]]){
    const r=[...rules];r[i]=n
    assert.equal(validVitality(r),false,'slot '+i)
  }
  for(const [energy,tag] of [[9000,'Energized'],[8999,'Rested'],[3000,'Rested'],[2999,'Tired'],[1000,'Tired'],[999,'Exhausted']])
    assert.equal(condition(player(energy)).energy,tag)
  for(const [food,tag] of [[3000,'Fed'],[2999,'Hungry'],[0,'Starving']])
    assert.equal(condition(player(1000,food)).hunger,tag)
  assert.equal(discountedWear(player(9000),55,100),53)
  assert.equal(discountedWear(player(8999),55,100),55)
})

test('Charge work once, round up and block only expansions. Starvation does not block care.',()=>{
  for(const [name,cost] of Object.entries({plant:150,water:60,harvest:140,feed:100,trough:100,unlockPen:1200,unlockPlot:1200})){
    const next=effort(player(3000),name,100)
    assert.deepEqual([next.stamina,next.satiety],[3000-cost,10000-Math.ceil(cost*.6)])
    assert.equal(effort(player(2999),name,100).stamina,2999-Math.ceil(cost*1.2))
  }
  const v=player(1,1)
  v.rules=[...rules];v.rules[15]=1
  assert.equal(effort(v,'plant',100).stamina,0)
  for(const action of ['unlockPlot','unlockPen'])assert.throws(()=>effort(v,action,100),/Exhausted/)
  for(const action of ['plant','water','harvest','feed','trough'])assert.equal(effort(player(0,0),action,100).stamina,0)
  for(const action of ['rain','deposit','fillCan','fertilize','claim'])assert.equal(effort(v,action,100),null)
})

test('Real seconds restore fractional points even across actions. Each house works at zero satiety.',()=>{
  for(const [food,gain] of [[10000,1000],[2999,500],[0,0]])
    assert.equal(projected(player(0,food),3700).stamina,gain)
  const partial=effort(player(9000),'plant',102)
  assert.equal(projected(partial,104).stamina,8851)
  for(const [home,seconds] of [[0,6000],[1,4800],[2,4000],[2**32+1,4800],[2**32+3,6000]]){
    const v=player(0,0)
    rest(v,home,100)
    assert.equal(v.fullAt,100+seconds)
    assert.equal(projected(v,v.fullAt-1).sleeping,true)
    const end=projected(v,v.fullAt)
    assert.deepEqual([end.stamina,end.satiety,end.sleeping,end.house,end.fullAt],[10000,0,false,0,0])
    wakeUp(v,100+seconds/2)
    assert.equal(v.stamina,5000)
    assert.equal(projected(v,100+seconds).stamina,5000)
  }
  assert.throws(()=>rest(player(10000),0,100),/full/)
  assert.equal(sleepRate(rules,3),rules[4])
})

test('Changing speed and caps never reprices an active interval or refills it retrospectively',()=>{
  const v=player(0,0)
  rest(v,1,100)
  const next=[...rules]
  next[0]=120;next[3]=1
  refreshVitals(v,next)
  assert.equal(projected(v,148).stamina,100)
  assert.equal(projected(v,5000).stamina,10000)
  wakeUp(v,5000)
  rest(v,0,5000)
  assert.equal(projected(v,5020).stamina,12000)
})

test('Food burns only positive useful units. No extra treasury transfers, grants, or market stock changes.',()=>{
  for(const [key,id,food,energy] of [['carrot',4001,5,0],['corn',4004,8,0],['strawberry',4006,6,2],['milk',6001,12,5]]){
    const s=funded()
    tradeProduce(s,key,'buy')
    balanced(s)
    s.vitals=player(0,0)
    rest(s.vitals,0,100)
    const market=structuredClone(s.market)
    eatFromBag(s,id,1,100)
    assert.deepEqual([s[key],s.vitals.stamina,s.vitals.satiety,s.vitals.sleeping],[0,100*energy,100*food,false])
    assert.deepEqual(s.market,market)
    balanced(s)
    s[key]=101
    s.vitals=player(9999,9999)
    for(const n of [0,2,101,-1,.5])assert.throws(()=>eatFromBag(s,id,n,100))
    assert.equal(s[key],101)
    eatFromBag(s,id,1,100)
    assert.equal(s.vitals.satiety,10000)
    assert.throws(()=>eatFromBag(s,id,1,100))
  }
})

test('Time skip, failed work and farm selection preserve sleep. Only the bound house and active character interrupt it.',()=>{
  const s=funded(true)
  const f=practiceFarms(s,{query:new URLSearchParams('farms=0,1,2')})
  act(s,'claim')
  act(s,'plant')
  rest(s.vitals,0)
  const earlier={...s.vitals}
  assert.throws(()=>act(s,'plant'))
  advance(s,900)
  f.select(1)
  f.detach(2)
  assert.deepEqual(s.vitals,earlier)
  f.detach(0)
  assert.equal(s.vitals.sleeping,false)
  assert.equal(s.vitals.satiety,9910)
  rest(s.vitals,1)
  f.setCharacter(null)
  assert.equal(s.vitals.sleeping,false)
  f.setCharacter(3)
  assert.equal(s.vitals.satiety,9910)
  act(s,'plant')
  assert.equal(s.vitals.satiety,9820)
})

test('Dashboard restoration changes invalidate pending meals. A new meal wakes, restores and credits its existing sale only once.',async()=>{
  const s=funded(true)
  let event
  const plan={vitality:[...rules]}
  const detach=watchPracticeRules(s,{read:topic=>topic==='economy'?plan:null,on:fn=>{event=fn}},()=>{})
  await Promise.resolve()
  const shown=mealQuote(s.market,0,100)
  plan.vitality[30]=42
  event({topic:'economy'})
  assert.equal(s.vitals.rules[30],42)
  assert.throws(()=>purchaseMeal(s,shown,100),/changed/)
  s.vitals=player(0,0)
  refreshVitals(s.vitals,plan.vitality)
  rest(s.vitals,1,100)
  purchaseMeal(s,mealQuote(s.market,0,100),100)
  assert.deepEqual([s.vitals.satiety,s.vitals.stamina,s.vitals.sleeping,s.market.mealsSold],[4200,1500,false,1])
  balanced(s)
  detach()
})

test('Overlay is limited to the equipped bedroom. Original authored links and visitor view stay intact.',()=>{
  for(const house of [0,1,2]){
    const scene={id:roomId(house),kind:'room',layers:[],links:[],settings:{}}
    const opts={house,hero:0,cast:[{cell:[32,42]}],restAvailable:true}
    assert.equal(bedroomScene(scene,{...opts,visiting:true}),scene)
    assert.equal(bedroomScene(scene,{...opts,house:(house+1)%3}),scene)
    assert.ok(bedroomScene(scene,opts).layers.some(l=>l.name==='Use bed'))
    const next=bedroomScene(scene,{...opts,sleeping:true})
    assert.equal(next.settings.props.hero.hidden,true)
    assert.equal(next.layers.find(l=>l.type==='npc').actor,0)
    assert.equal(next.layers.at(-1).name,'Wake up')
    assert.deepEqual([scene.layers,scene.links,scene.settings],[[],[],{}])
  }
})

test('Wallet reads at one height, supports older rounds, and rejects a mixed or invalid status snapshot',async()=>{
  const at={blockTag:17}
  const v={vitalityRules:arg=>{assert.equal(arg,at);return [rules.map(BigInt),2n]},
    vitals:(account,arg)=>{assert.equal(arg,at);return [500n,1000n,true,200n,0n,2n]}}
  assert.equal((await readVitals({Village:v},'me',at)).house,0)
  assert.equal(await readVitals({},'me',at),null)
  v.vitals=()=>[500n,1000n,true,200n,0n,1n]
  await assert.rejects(readVitals({Village:v},'me',at))
  v.vitals=()=>[10001n,0n,false,0n,0n,2n]
  await assert.rejects(readVitals({Village:v},'me',at))
})

test('Wallet approves only one direct action. Bind village bytecode, monetary policy, house and account before submission.',async()=>{
  const a={Monetary:'policy',Village:'home',Seed:'seed',Farm:'goods'}
  const step=(method,...args)=>({target:'Village',method,args})
  const sleep=step('sleep',0n,1n)
  const eat=step('eat',6001n,1n,1n)
  for(const item of [sleep,eat,step('wake')])assert.ok(validPlan(a,[item],'me'))
  for(const steps of [[eat,sleep],[step('sleep',0n,0n)],[step('eat',4001n,101n,1n)],[step('eat',4000n,1n,1n)],
    [step('wake',1n)],[{...eat,farmKey:0}],[step('setVitalityRules',[],0n)]])assert.equal(validPlan(a,steps,'me'),false)
  const m={monetary:{address:'policy',codeHash:'policy',village:{address:'home',codeHash:'home'}},
    addresses:{Seed:'seed',Farm:'goods'},codeHashes:{Seed:'seed',Farm:'goods'}}
  const provider={getBlockNumber:()=>20,getCode:id=>id}
  await verifyTargets(a,m,[eat],provider,v=>v)
  m.monetary.village.codeHash='other'
  await assert.rejects(verifyTargets(a,m,[eat],provider,v=>v),/changed/)
  const c={FarmRoster:{list:()=>[1n],houseOf:()=>0n}}
  const roster={active:1,bindings:[{key:1,house:0}]}
  await checkFarmIntent(c,'me',roster,[sleep],provider)
  c.FarmRoster.houseOf=()=>1n
  await assert.rejects(checkFarmIntent(c,'me',roster,[sleep],provider))
})
