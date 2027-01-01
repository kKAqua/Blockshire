import test from 'node:test'
import assert from 'node:assert/strict'
import {vitalityDefaults as rules,validVitality,newVitals,refreshVitals,condition,effort,discountedWear,projected,rest,wakeUp,eatFromBag,readVitals,roomId,sleepRate,replenish} from '../game/vitality.mjs'
import {satietyNote,awayPreview,staminaNote,statusPanel,routineNote} from '../game/vitality-ui.mjs'
import {tradeProduce,act,advance,watchPracticeRules,equipCharacter,createPractice} from '../game/practice.mjs'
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
    [8,90],[9,31],[10,0],[11,5001],[12,10001],[13,9999],[13,15001],[14,12499],[14,50001],[20,10001],[21,20001],[39,1001],[40,10001],[40,-1],[41,101],[41,-1],
    [42,0],[42,86401],[43,0],[43,366],[44,0],[44,366],[45,-1],[45,10001],[46,-1],[46,101],[47,0],[47,86401]]){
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

test('Real seconds drain stamina at the active hunger rate. Sleep continues at full stamina in every house.',()=>{
  for(const [food,loss] of [[10000,4000],[2999,5000],[0,6000]])
    assert.equal(projected(player(10000,food),3700).stamina,10000-loss)
  const partial=effort(player(9000),'plant',102)
  assert.equal(projected(partial,104).stamina,8845)
  for(const [home,design,seconds] of [[0,2,800],[1,0,1200],[2,1,960],[3,1,960],[4,0,1200]]){
    const v=player(0,0)
    rest(v,home,100,design)
    assert.equal(v.fullAt,100+seconds)
    assert.ok(projected(v,v.fullAt-1).stamina<10000)
    const end=projected(v,v.fullAt)
    assert.deepEqual([end.stamina,end.satiety,end.sleeping,end.house,end.fullAt],[10000,0,true,home,0])
    wakeUp(v,100+seconds/2)
    assert.equal(v.stamina,5000)
    assert.equal(projected(v,100+seconds/2+90).stamina,4850)
  }
  const full=player(10000)
  rest(full,0,100)
  assert.deepEqual([full.sleeping,full.fullAt],[true,0])
  assert.equal(sleepRate(rules,3),rules[4])
})

test('Changing speed and caps never reprices an active interval or refills it retrospectively',()=>{
  const v=player(0,0)
  rest(v,1,100,1)
  const next=rules.with(0,120).with(3,2).with(5,20000)
  refreshVitals(v,next,148)
  // 48 s under the old bed multiplier = 5 points. Then +1/s in this house.
  assert.deepEqual([v.stamina,v.fullAt,v.sleeping,v.house],[500,263,true,1])
  assert.equal(projected(v,149).stamina,600)
  assert.equal(projected(v,263).stamina,12000)
  refreshVitals(v,next.with(0,90),300)
  assert.deepEqual([v.stamina,v.fullAt,v.sleeping],[9000,0,true])
  refreshVitals(v,next,330)
  assert.deepEqual([v.stamina,v.fullAt,v.sleeping],[9000,360,true])
  assert.equal(projected(v,360).stamina,12000)
})

test('Food burns only positive useful units. No extra treasury transfers, grants, or market stock changes.',()=>{
  for(const [key,id,food,energy] of [['carrot',4001,6,0],['corn',4004,8,0],['strawberry',4006,6,2],['milk',6001,12,5]]){
    const s=funded()
    tradeProduce(s,key,'buy')
    balanced(s)
    s.vitals=player(0,0)
    rest(s.vitals,0,100)
    const market=structuredClone(s.market)
    s.vitals.mealAwake=s.vitals.restAwake=5400
    eatFromBag(s,id,1,100)
    assert.deepEqual([s.vitals.mealAwake,s.vitals.restAwake],[0,5400])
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

test('A meal due at full bars permits just one useful serving. Stamina-only food cannot clear the reminder.',()=>{
  const s=funded(true)
  s.carrot=3
  s.vitals=player(10000)
  s.vitals.mealAwake=s.vitals.restAwake=5400
  assert.throws(()=>eatFromBag(s,4001,2,100),/need/)
  assert.equal(s.carrot,3)
  eatFromBag(s,4001,1,100)
  assert.deepEqual([s.carrot,s.vitals.mealAwake,s.vitals.restAwake],[2,0,5400])
  assert.throws(()=>eatFromBag(s,4001,1,100),/need/)
  s.vitals.rules=rules.with(22,0).with(23,5)
  s.vitals.mealAwake=5400
  assert.throws(()=>eatFromBag(s,4001,1,100),/need/)
  s.vitals.stamina=5000
  eatFromBag(s,4001,1,100)
  assert.deepEqual([s.carrot,s.vitals.mealAwake,s.vitals.stamina],[1,5400,5500])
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
  s.vitals.mealAwake=s.vitals.restAwake=5400
  refreshVitals(s.vitals,plan.vitality,100)
  rest(s.vitals,1,100)
  purchaseMeal(s,mealQuote(s.market,0,100),100)
  assert.deepEqual([s.vitals.mealAwake,s.vitals.restAwake],[0,5400])
  assert.deepEqual([s.vitals.satiety,s.vitals.stamina,s.vitals.sleeping,s.market.mealsSold],[4200,300,false,1])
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

test('Wallet reads at one height, checks the stamina version, and rejects a mixed or invalid status snapshot',async()=>{
  const at={blockTag:17},latest=rules.with(40,42).with(41,12).with(3,60)
  const v={staminaVersion:arg=>{assert.equal(arg,at);return 5n},vitalityRules:arg=>{assert.equal(arg,at);return [latest.map(BigInt),2n]},
    routineClock:(account,arg)=>{assert.equal(arg,at);assert.equal(account,'me');return [5400n,0n,120n]},
    satietyClock:(account,arg)=>{assert.equal(arg,at);assert.equal(account,'me');return [true,42n,12n,12500n,60n]},
    vitals:(account,arg)=>{assert.equal(arg,at);return [500n,1000n,true,200n,0n,2n]}}
  const live=await readVitals({Village:v},'me',at)
  assert.equal(live.house,0)
  assert.deepEqual([live.clock.perHour,live.clock.floor,live.currentRate,live.period],[2.1,60,12500,60])
  assert.deepEqual([live.mealAwake,live.restAwake,live.sleepSeconds],[5400,0,120])
  for(const values of [[0n,1n,60n],[0n,0n],[-1n,0n,0n],[2n**60n,0n,0n]])
    await assert.rejects(readVitals({Village:{...v,routineClock:()=>values}},'me',at))
  const active=v.satietyClock
  for(const stale of [[true,50n,12n,12500n,60n],[true,42n,20n,12500n,60n],
    [true,42n,12n,12500n,12n],[true,42n,12n,11000n,60n]]){
    v.satietyClock=()=>stale
    await assert.rejects(readVitals({Village:v},'me',at))
  }
  v.satietyClock=active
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

test('First equip starts the wallet clock. Views, skipped ticks and failed actions do not start or speed it.',()=>{
  const idle=newVitals(rules,0)
  assert.equal(projected(idle,10**9).satiety,10000)
  const s=createPractice(true,{character:null})
  assert.throws(()=>act(s,'harvest'))
  advance(s,900)
  assert.equal(s.vitals.fresh,true)
  equipCharacter(s,0)
  assert.equal(s.vitals.fresh,false)
  const at=s.vitals.at
  assert.equal(projected(s.vitals,at+1800).stamina,8000)
  equipCharacter(s,null)
  equipCharacter(s,1)
  assert.equal(s.vitals.at,at)
  const v=effort(idle,'plant',10**9)
  assert.equal(v.satiety,9910)
  assert.equal(projected(v,v.at+3600).satiety,9910-rules[40])
  assert.equal(projected(v,v.at+8*3600).satiety,100*rules[41])
  assert.equal(projected(v,v.at+24*3600).satiety,100*rules[41])
  assert.equal(projected(v,v.at+10**9).satiety,100*rules[41])
  const diner=newVitals(rules,0)
  replenish(diner,4,1,999)
  assert.equal(projected(diner,999+3600).satiety,10000-rules[40])
})

test('Passive loss stops at the configured floor. Work can cross it and time cannot refill satiety.',()=>{
  const v=player(4500,2010)
  v.rules=rules.with(40,50).with(41,20)
  assert.equal(projected(v,100+719).satiety,2001)
  assert.deepEqual([projected(v,821).satiety,projected(v,821).foodCarry],[2000,0])
  const work=effort(v,'plant',821)
  assert.equal(work.satiety,1910)
  assert.equal(projected(work,10**9).satiety,1910)
  const off=player(2500,8010)
  off.rules=rules.with(40,0)
  assert.equal(projected(off,10**9).satiety,8010)
  assert.match(satietyNote(off),/No satiety loss/)
})

test('Small intervals add up at full satiety. Eating to capacity and hitting the floor clear only the satiety remainder.',()=>{
  let v=player(100,10000)
  v.rules=rules.with(40,50).with(41,20).with(21,0).with(45,10000)
  for(let sec=101;sec<=171;sec++)v=effort(v,'water',sec)
  assert.deepEqual([v.satiety,v.foodCarry],[10000,35500000])
  rest(v,0,171)
  assert.equal(projected(v,172).satiety,9999)
  wakeUp(v,200)
  assert.equal(v.foodCarry,14000000)
  replenish(v,0,1,200)
  assert.equal(v.foodCarry,0)
  assert.equal(projected(v,271).satiety,10000)
  assert.equal(projected(v,272).satiety,9999)
  const atFloor=player(2000,2020)
  atFloor.rules=rules.with(40,50).with(41,20)
  assert.equal(effort(atFloor,'water',110).foodCarry,0)
})

test('Awake drain crosses fed, hungry and empty bands at most once, matching a per-second reference',()=>{
  for(const [loss,floor,initial,carry,seconds] of [
    [100,0,3000,0,720],[10000,0,3002,3000,1400],[1,29,3000,3599,7500],
    [75,25,3011,35,12543],[0,0,1222,0,500],[9000,0,1,2382,200],[200,30,3039,177,2018]
  ]){
    const v=player(10000,initial)
    v.rules=rules.with(40,loss).with(41,floor).with(2,360)
    v.foodCarry=carry*10000
    let food=initial,owed=carry,total=0
    for(let t=0;t<seconds;t++){
      total+=!food?15000:food<3000||t>=5400?12500:10000
      if(food<=floor*100)continue
      owed+=loss
      food=Math.max(floor*100,food-Math.floor(owed/3600))
      owed=food===floor*100?0:owed%3600
    }
    const out=projected(v,v.at+seconds)
    const energy=10000n*1000000000n-BigInt(total)*1000000000n/BigInt(100*v.rules[2])
    assert.deepEqual([out.satiety,out.foodCarry,out.stamina,out.carry],
      [food,owed*10000,Number(energy/1000000000n),Number(energy%1000000000n)])
  }
})

test('Sleeping and waking preserve the food clock, including time after stamina is full',()=>{
  const v=player(0,3010)
  v.rules=rules.with(40,50).with(41,20).with(45,10000).with(46,20)
  rest(v,1,100,1)
  assert.equal(projected(v,3700).satiety,2960)
  assert.equal(projected(v,3700).stamina,10000)
  assert.equal(projected(v,4900).sleeping,true)
  assert.equal(projected(v,7300).satiety,2910)
  wakeUp(v,3700)
  assert.equal(projected(v,7300).stamina,5000)
  assert.equal(projected(v,7300).satiety,2910)
})

test('Idle wallets switch awake drain, satiety loss, floor and hunger threshold at each revision',()=>{
  const v=player(10000,2500,0)
  v.rules=rules.with(40,50)
  const next=rules.with(40,200).with(41,0).with(10,15).with(2,180).with(43,10)
  refreshVitals(v,next,3600)
  assert.deepEqual([v.stamina,v.satiety,v.revision],[5000,2450,2])
  assert.match(satietyNote(v),/2 per real hour/)
  assert.deepEqual([projected(v,7200).stamina,projected(v,7200).satiety],[3000,2250])
  refreshVitals(v,next.with(40,2000).with(41,40).with(10,30),7200)
  // Raising the floor does not feed a hungry wallet.
  assert.deepEqual([projected(v,10800).stamina,projected(v,10800).satiety],[500,2250])
  const after=effort(v,'water',10800)
  assert.deepEqual([after.stamina,after.satiety],[428,2214])
  assert.equal(projected(after,10800).stamina,428)
})

test('A revision carries partial debits, clamps limits and never starts a new wallet',()=>{
  const idle=newVitals(rules,0),next=rules.with(40,100).with(1,80)
  refreshVitals(idle,next,3600)
  const away=projected(idle,7200)
  assert.deepEqual([away.fresh,away.stamina,away.satiety],[true,10000,8000])
  const v=player(10000,7500,0)
  v.rules=rules.with(40,50)
  refreshVitals(v,next,70)
  assert.equal(v.foodCarry,35000000)
  assert.equal(projected(v,71).satiety,7499)
  refreshVitals(v,next.with(1,50).with(46,40),72)
  assert.deepEqual([v.satiety,v.foodCarry],[5000,0])
  refreshVitals(v,next.with(40,200),72)
  assert.equal(projected(v,90).satiety,4999)
})

test('Editor uses the Dashboard save time even when the change notification arrives later',async()=>{
  const s=funded(true),plan={vitality:[...rules]}
  s.vitals=player(10000,10000,0)
  let event
  const detach=watchPracticeRules(s,{read:topic=>topic==='economy'?plan:null,on:fn=>{event=fn}},()=>{})
  await Promise.resolve()
  plan.vitality[40]=50
  event({topic:'economy',at:1800_250})
  assert.equal(s.vitals.at,1800)
  assert.equal(projected(s.vitals,3600).satiety,8975)
  detach()
})

test('Editor discards old recovery drafts. Old chain ABIs cannot supply new terms.',async()=>{
  assert.equal(validVitality(rules.slice(0,42)),false)
  const old=rules.slice(0,40).with(22,5).with(30,82).with(1,15).with(10,5)
  assert.equal(validVitality(old),false)
  const v=newVitals(old)
  assert.deepEqual(v.rules,rules)
  assert.equal(old.length,40)
  await assert.rejects(readVitals({Village:{vitalityRules:()=>[old,1n]}},'me',{}),/Ver. 005/)
  const live={staminaVersion:()=>5n,routineClock:()=>[0n,0n,0n],vitalityRules:()=>[rules.map(BigInt),1n],vitals:()=>[10000n,10000n,false,0n,0n,1n],
    satietyClock:()=>[true,10001n,20n,10000n,360n]}
  await assert.rejects(readVitals({Village:live},'me',{}))
  live.satietyClock=()=>[true,10n,20n,10000n,0n]
  await assert.rejects(readVitals({Village:live},'me',{}))
  const first=player(10000,10000)
  first.rules=rules.with(40,50).with(41,20)
  assert.match(awayPreview(first),/8h → 96 · 24h → 88 · 7d → 20/)
  assert.equal(awayPreview({...first,satiety:1500}),'')
})

test('Editor shows meal and sleep deadlines and uses the active sleep loss in its offline preview',()=>{
  const v=player(10000,10000,0)
  assert.match(routineNote(v),/Meal in 1h 30m · Sleep in 1h 30m/)
  assert.match(routineNote(projected(v,5400)),/Meal due · Sleep due/)
  rest(v,0,5400)
  assert.match(routineNote(projected(v,5459)),/Meal due .*paused .*Rest counts in 1s/)
  assert.match(routineNote(projected(v,5460)),/Rest counted/)
  assert.match(satietyNote(v),/1 per real hour while asleep, down to 60/)
  assert.match(awayPreview(v),/8h → 62 · 24h → 60 · 7d → 60/)
  wakeUp(v,5460)
  assert.match(routineNote(v),/Meal due · Sleep in 1h 30m/)
  assert.match(staminaNote(v,0,true),/−50 stamina/)
})

test('Character status shows losses, offers sleep even at full stamina and keeps wake available at full rest',async()=>{
  const old=globalThis.document
  class Element{
    constructor(tag){ this.tag=tag }
    setAttribute(name,value){this[name]=String(value)}
    children=[]
    classList={toggle(){}}
    style={}
    isConnected=true
    append(child){ this.children.push(child) }
    get lastElementChild(){return this.children.at(-1)}
    querySelectorAll(selector){
      return this.children.flatMap(c=>[...(selector===c.tag||selector==='.'+c.className?[c]:[]),...c.querySelectorAll(selector)])
    }
    querySelector(s){return this.querySelectorAll(s)[0]}
  }
  globalThis.document={createElement:tag=>new Element(tag)}
  try{
    const v=player(10000),sent=[]
    // A change to the period alone updates the open panel and replaces
    // controls bound to the previous revision, even if both bars look full.
    const host=new Element('main')
    const update=statusPanel(host,{v,house:0,sceneId:roomId(0),rows:[],stock:()=>0})
    const revised={...v,rules:rules.with(2,180),revision:v.revision+1}
    assert.equal(update(revised),true)
    assert.ok(host.querySelectorAll('.study-note').some(el=>/−20 stamina/.test(el.textContent)))
    assert.ok(host.querySelectorAll('p').every(el=>!/next action/.test(el.textContent)))
    const render=bed=>{
      const host=new Element('main')
      statusPanel(host,{v,house:0,sceneId:roomId(0),rows:[],bed,stock:()=>0,submit:method=>sent.push(method)})
      return host.querySelectorAll('button').filter(b=>!b.disabled)
    }
    assert.match(staminaNote(v,0,true),/−40 stamina.*\+300/)
    assert.match(staminaNote(player(9999,29),0,false),/−50 stamina.*Place a bed/)
    assert.equal(render(false).some(b=>b.textContent==='Sleep here'),false)
    await render(true).find(b=>b.textContent==='Sleep here').onclick()
    rest(v,0,100)
    assert.match(staminaNote(v,0,true),/Fully rested/)
    await render(true).find(b=>b.textContent==='Wake up').onclick()
    assert.deepEqual(sent,['sleep','wake'])
  }finally{
    if(old===undefined)delete globalThis.document
    else globalThis.document=old
  }
})
