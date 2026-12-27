import test from 'node:test'
import assert from 'node:assert/strict'
import {playerAction,feedData} from '../game/actions.mjs'
import {readRanch,planFeeder,planPen,planCamp,renderRanch,expectedDisposalFee,scoutChanged} from '../game/ranch.mjs'

const unit=10n**18n
const a={Habitat:'0x'+'44'.repeat(20),Wildlife:'0x'+'11'.repeat(20),FarmBalance:'0x'+'33'.repeat(20)}
const account='0x'+'22'.repeat(20)
const rows=[['Farm',5000,'Chicken'],['Farm',6000,'Egg'],['Farm',4000,'Wheat'],['Wildlife',1,'Sprout Slime']]
  .map(([collection,id,name])=>({collection,id:String(id),name,image:'./'+id+'.png'}))
const genesis={breeds:[{cost:20,blocks:300,food:0,amount:1,plains:8,coast:8,highlands:10,units:1,thirst:3}],
  feedBps:2000,bucket:{costBps:2000}}
const defaults={bps:500,minFee:2,maxFee:10}
const blank=()=>({stage:0n,species:0n,request:0n,deadline:0n,attempts:0n,chance:0n})
const status=()=>({lastFed:10n,hungry:false,dead:false,units:0n,resolved:false})
const initial=()=>({
  animal:false,fee:2n*unit,playing:true,held:0n,feed:1n,water:100000n,charges:0n,balance:50n*unit,food:10n,approved:0n,
  revision:(1n<<248n)+15n,ready:0n,deadline:0n,tick:90n,visit:blank(),status:status(),pets:[],paused:0,
})
async function fixture(changes={}) {
  const m=Object.assign({selected:4000},initial(),changes)
  const spot=p=>p===2?m:m.neighbors?.[p]
  const present=p=>m.animal&&(p===2||!!spot(p))
  const stage=a=>a.status.dead?4n:a.stage??0n
  const canEat=p=>present(p)&&stage(spot(p))<(spot(p).ready?1:3)
  const mask=()=>[0,1,2].reduce((v,p)=>canEat(p)?v|(1<<p):v,0)
  const calls=[]
  const contract=(methods)=>Object.fromEntries(Object.entries(methods).map(([name,fn])=>
    [name,async (...args)=>{calls.push({name,args});return fn(...args)}]))
  const rule={hungryAfter:480,stopAfter:540,criticalAfter:600,dieAfter:720,mealCapacity:48,...genesis.breeds[0],...m.rule}
  const c={
    FarmBalance:contract({
      actionWear:()=>m.wear??1n,
      animalCare:()=>[rule.hungryAfter,rule.stopAfter,rule.criticalAfter,rule.dieAfter,rule.mealCapacity],
      breedRule:()=>[rule,BigInt(rule.thirst),BigInt(rule.units)],
      penFeeding:()=>m.terms??[m.care?.[0]??480n,540n,600n,m.care?.[1]??720n,48n],
      feederPrice:()=>m.feederPrice??80n,
      feederUnlocked:(_,slot)=>slot===1&&!!m.feeder,
      feedStock:()=>m.stock??[m.meals??0n,m.revision,m.eligible??BigInt(mask())],
      feederState:(_,s,p)=>[stage(spot(p)),spot(p).status.lastFed,spot(p).next??0n],
    }),
    Wildlife:contract({
      cycle:(breed,region)=>{assert.equal(breed,0);assert.equal(region,1);return 240n},
      occupiedPens:()=>m.animal?1n:0n,
      disposalFee:breed=>{assert.equal(breed,0);return m.fee},
      animalAt:(_,s,p)=>s===1&&present(p)?[0n,true,spot(p).ready]:[0n,false,0n],
      animalOutcome:(_,s,p)=>spot(p).status, pens:(_,s)=>[0n,m.animal&&s===1,m.ready],
      conditions:()=>({farmId:1n,region:1n,level:1n,kinds:1n,harvests:11n,eligible:1n,...m.conditions}),
      balanceOf:()=>BigInt(m.pets.length),
      encounter:()=>m.visit,recipe:()=>({crop:0n,units:5n,extra:0n,extraUnits:0n}),stats:()=>({chance:8000n}),
      cooldown:()=>m.until??0n,nextPeriod:()=>m.period??0n,breeds:()=>({cost:20n}),ownerOf:()=>account,pets:()=>({species:1n,bonus:300n,born:1n,tamer:account}),
    }),
    Seed:contract({allowance:()=>m.approved,balanceOf:()=>m.balance}),
    Items:contract({balanceOf:(_,id)=>id===7003?1n:m.feed}),
    Farm:contract({balanceOfBatch:(_,ids)=>ids.map(id=>id===5000?m.held:0n),
      balanceOf:(_,id)=>id===5000?m.held:m.food}),
    Homestead:contract({canPlay:()=>m.playing,gameTick:()=>m.tick,currentWorld:()=>[{},m.weather??0]}),RoundPolicy:contract({paused:index=>index===m.paused}),
    Habitat:contract({repaired:()=>m.repaired??true,repairPrice:()=>m.repairPrice??100n,
      holdings:()=>m.pets,equipLimit:()=>m.equipLimit??3n,equipped:()=>m.pets.slice(0,m.equipped??0),
      petTuning:()=>BigInt(m.followLimit??1)<<40n,individual:()=>({serial:1n,appearance:6553600n,factor:100n,caught:true}),petRevision:()=>m.petRevision??1n,
      petRule:()=>[{crop:0n,units:5n,extra:0n,extraUnits:0n},900n,8000n,100n],
      scoutPool:()=>[m.visitors??1n,m.weights??1n],visitLimit:()=>m.limit??3n,
      visitMeal:()=>[m.meal??{crop:0n,units:5n,extra:0n,extraUnits:0n},m.chance??8000n]}),
    TalentLogic:contract({encounterBps:()=>m.rate??2000n,effectBps:()=>m.bonus??2000n}),
    Workshop:contract({
      unlockedPens:()=>BigInt(m.pens??3),
      penCare:(_,s)=>m.animal&&s===1?m.care??[480n,720n,1036800n,42n]:[0n,0n,1036800n,42n],
      penRules:()=>m.penRules??[240n,3n,0n,1n,8n,1n],
      EVAPORATION:()=>42n,TROUGH_CAPACITY:()=>1036800n,usesLeft:()=>m.charges,wellLevel:()=>42000n,
      trough:(_,s)=>[m.water,m.animal&&s===1&&!m.status.dead?3n:0n]}),
    GameEngine:contract({tamingChance:(_,chance)=>chance+200n}),
    RoundRandomness:contract({vrfId:()=>77n,requests:()=>({consumer:a.Wildlife,state:2n,localId:m.visit.request})}),
  }
  const garden={unlockedPens:m.pens??3,climate:'plains',level:42000n,capacity:43200n,stock:Array(32).fill(m.food)}
  const state={account,speed:10,gearRules:{feedBps:2000},rules:{feederPrice:Number(m.feederPrice??80),wear:{7003:m.wear??1n},breeds:[{...rule}],disposal:m.disposal??defaults},playing:true,journey:{garden,draws:[{},{},{equipped:0n}]},weather:m.weather??0,tools:[{id:7003,held:1n,uses:m.charges}],balance:m.balance}
  if(m.managed)c.Habitat.interface={hasFunction:name=>name==='spawnRule'}
  const at={blockTag:44}
  const ctx={state,account,a,c,rows,genesis,at,m,calls,rule,heldItem:()=>m.selected}
  state.ranch=await readRanch(ctx)
  assert.ok(calls.every(x=>x.args.at(-1)===at),'all snapshot reads use the supplied block')
  return ctx
}
const methods=tx=>tx.steps.map(x=>x.target+'.'+x.method)

test('read three pens, keeping occupied breed zero in its exact position',async ()=>{
  const ctx=await fixture({animal:true})
  const {pens}=ctx.state.ranch
  assert.equal(pens.length,3)
  assert.deepEqual(pens.map(x=>x.count),[0,1,0])
  assert.equal(pens[1].species,'chicken')
  assert.equal(pens[1].animal,0)
  assert.deepEqual(pens[1].animals.map(x=>x.occupied),[false,false,true])
  assert.equal(ctx.calls.filter(x=>x.name==='animalAt').length,3)
  assert.equal((await readRanch({state:{playing:false}})).pens.length,0)
})

test('exact purchase amount, separate housing, no approval for owned livestock',async ()=>{
  const ctx=await fixture()
  const tx=await planPen(ctx,1,2,'buy',0)
  assert.match(tx.summary,/less than the suggested 55 SEED reserve.*still buy/)
  assert.deepEqual(methods(tx),['Seed.approve','Wildlife.buyAnimalAtPrice'])
  assert.deepEqual(tx.steps[0].args,[a.Wildlife,20n*unit])
  assert.deepEqual(tx.steps.at(-1).args,[0,20n*unit])
  ctx.m.approved=20n*unit
  assert.deepEqual(methods(await planPen(ctx,1,2,'buy',0)),['Wildlife.buyAnimalAtPrice'])
  ctx.m.held=1n
  ctx.m.selected=5000
  await assert.rejects(planPen(ctx,1,2,'buy',0))
  assert.deepEqual(methods(await planPen(ctx,1,2,'stable',0)),['Wildlife.stableAnimalAt'])
  ctx.m.held=0n
  await assert.rejects(planPen(ctx,1,2,'stable',0))
  ctx.m.paused=4
  await assert.rejects(planPen(ctx,1,2,'buy',0))
  await assert.rejects(planPen(ctx,1,3,'buy',0))
})

test('trough refill requires a full bucket from the well',async ()=>{
  const ctx=await fixture()
  ctx.m.selected=7003
  await assert.rejects(planPen(ctx,0,0,'fill'),/well/)
  ctx.m.charges=1n
  assert.deepEqual(methods(await planPen(ctx,0,0,'fill')),['Workshop.fillTrough'])
  ctx.m.water=1036800n
  await assert.rejects(planPen(ctx,0,0,'fill'))
})

test('production reserves enough water for three animals, accelerator requires extra feed',async ()=>{
  const ctx=await fixture({animal:true,water:2160n})
  assert.deepEqual(methods(await planPen(ctx,1,2,'feed')),['Wildlife.feedAnimalAt'])
  ctx.m.water=2159n
  await assert.rejects(planPen(ctx,1,2,'feed'),/trough/)
  ctx.m.selected=7001
  assert.deepEqual(methods(await planPen(ctx,1,2,'boost')),['Wildlife.feedAcceleratedAt'])
  ctx.m.feed=0n
  await assert.rejects(planPen(ctx,1,2,'boost'),/meal/)
  assert.deepEqual(methods(await planPen(ctx,1,2,'remove')),['Wildlife.removeAnimalAt'])
  ctx.m.animal=false
  await assert.rejects(planPen(ctx,1,2,'remove'))
})

test('only living animals allow ordinary collection',async ()=>{
  const ctx=await fixture({animal:true,status:{...status(),resolved:true,units:1n},ready:75n})
  assert.deepEqual((await planPen(ctx,1,2,'collect')).steps[0].args,[1,2])
  ctx.m.status.units=0n
  await assert.rejects(planPen(ctx,1,2,'collect'))
  const dead=await fixture({animal:true,status:{...status(),resolved:true,dead:true}})
  for(const kind of ['feed','boost','remove','collect','stable','buy'])await assert.rejects(planPen(dead,1,2,kind,0))
  await assert.rejects(planPen(ctx,1,2,'clear'))
})

test('camp uses the on-chain meal, deadline, attempt count and exact earned claim',async ()=>{
  const scout=await fixture()
  assert.deepEqual(methods(await planCamp(scout,'scout')),['Wildlife.scout'])
  const paused=await fixture({paused:6})
  await assert.rejects(planCamp(paused,'scout'))
  const visit={...blank(),stage:2n,species:1n,deadline:95n}
  const ctx=await fixture({visit})
  assert.equal(ctx.state.ranch.camp.visit.chance,8200n)
  const feed=await planCamp(ctx,'tame')
  assert.match(feed.summary,/5 × Wheat/)
  assert.deepEqual(methods(feed),['Wildlife.feed'])
  await assert.rejects(planCamp(ctx,'expire'))
  ctx.m.tick=95n
  await assert.rejects(planCamp(ctx,'tame'))
  assert.deepEqual((await planCamp(ctx,'expire')).steps[0].args,[account])
  ctx.m.visit.attempts=2n
  await assert.rejects(planCamp(ctx,'expire'),/changed/)
  const won=await fixture({visit:{...visit,stage:4n}})
  assert.deepEqual(methods(await planCamp(won,'claim')),['Wildlife.claimPet'])
})

test('only cached results for this consumer and request can be delivered',async ()=>{
  const ctx=await fixture({visit:{...blank(),stage:1n,request:4n}})
  assert.deepEqual((await planCamp(ctx,'deliver')).steps,[{target:'RoundRandomness',method:'deliver',args:[77n]}])
  ctx.c.RoundRandomness.requests=async()=>({consumer:account,state:2n,localId:4n})
  await assert.rejects(planCamp(ctx,'deliver'))
})

test('camp and pen controls render real data, follow preference is scoped to owned pets',async t=>{
  const nativeStorage=globalThis.localStorage,nativeDocument=globalThis.document
  const values=new Map()
  globalThis.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
  const make=tag=>({tag,children:[],style:{},setAttribute(){},append(el){this.children.push(el)},
    contains(el){return this===el || this.children.some(x=>x.contains(el))},replaceChildren(){this.children=[]},
    querySelectorAll(){return this.all().filter(x=>x.tag==='button' && !x.disabled)},
    all(){return [this,...this.children.flatMap(x=>x.all())]}})
  globalThis.document={createElement:make}
  t.after(()=>{globalThis.localStorage=nativeStorage;globalThis.document=nativeDocument})
  const host=make('main'),ctx=await fixture({animal:true,equipped:1,pets:[{id:12n}]})
  const click=async label=>{const el=host.all().find(b=>b.textContent===label);assert.ok(el,label);await el.onclick()}
  renderRanch(host,{...ctx,section:'camp',refresh:async()=>{}})
  await click('Follow me')
  assert.equal(ctx.state.ranch.follower.name,'Sprout Slime')
  assert.equal((await fixture()).state.ranch.follower,null)
  const sent=[]
  let clock,refreshes=0
  renderRanch(host,{...ctx,section:'pen',detail:{pen:1},send:tx=>sent.push(tx),
    onClock:fn=>{clock=fn},refresh:()=>{refreshes++}})
  const displayed=()=>host.all().map(n=>n.textContent).join(' ')
  assert.match(displayed(),/Minimum trough level .*2,160 units.*1,728 units/)
  assert.match(displayed(),/Hunger starts after 1m 36s.*dies after 2m 24s/)
  assert.match(displayed(),/Hungry in 1m 20s/)
  clock({tick:485n})
  assert.match(displayed(),/Hungry in 1s/)
  clock({tick:490n})
  assert.equal(refreshes,1)
  await click('Feed')
  assert.deepEqual(sent[0].steps[0].args,[1,2])
  assert.ok(!host.all().some(x=>/\b(round|manifest|preview)\b/i.test(x.textContent)))
})

test('all pens initially locked, with no inaccessible trough reads or housing requests',async()=>{
  const ctx=await fixture({pens:0})
  assert.equal(ctx.calls.filter(x=>x.name==='trough').length,0)
  assert.ok(ctx.state.ranch.pens.every(p=>p.locked))
  for(const kind of ['stable','buy','fill','feed'])await assert.rejects(planPen(ctx,0,0,kind,0),/Unlock/)
  const one=await fixture({pens:1})
  assert.equal(one.calls.filter(x=>x.name==='trough').length,1)
  assert.equal(one.state.ranch.pens[0].animals.length,3)
  await assert.rejects(planPen(one,1,0,'fill'),/Unlock/)
})
test('rain and storms keep troughs full and suppress paid maintenance',async()=>{
  const ctx=await fixture({charges:1n})
  ctx.m.selected=7003
  const tx=await planPen(ctx,0,0,'fill')
  for(const weather of [1,2]){
    ctx.m.weather=weather
    await assert.rejects(tx.validate(),/Rain/)
    await assert.rejects(planPen(ctx,0,0,'fill'),/Rain/)
  }
  ctx.m.weather=3
  await tx.validate()
})

const loss=()=>({...status(),dead:true,resolved:true})
const clear=ctx=>planPen(ctx,1,2,'clear')
test('the disposal fee is 5% rounded down to whole SEED, bounded by 2 and 10',()=>{
  for(const [price,fee] of [[5,2],[45,2],[59,2],[60,3],[199,9],[200,10],[999,10]]){
    assert.equal(expectedDisposalFee(price,defaults),BigInt(fee)*unit)
  }
  assert.throws(()=>expectedDisposalFee(0))
})
test('a dead animal occupies its spot even without trough drain, with an exact approval before clearing',async()=>{
  for(const ready of [0n,75n]){
    const ctx=await fixture({animal:true,status:loss(),ready,approved:unit})
    const pen=ctx.state.ranch.pens[1]
    assert.equal(pen.count,1)
    assert.equal(pen.animals[2].dead,true)
    assert.equal(pen.animals[2].occupied,true)
    assert.equal(pen.disposalFee,2n*unit)
    const tx=await clear(ctx)
    assert.match(tx.summary,/Pen 2.*spot 3.*Chicken.*Approve Wildlife for exactly 2 SEED.*Pay 2 SEED/)
    assert.deepEqual(tx.steps,[
      {target:'Seed',method:'approve',args:[a.Wildlife,2n*unit]},
      {target:'Wildlife',method:'clearDeadAnimalAt',args:[1,2,2n*unit]},
    ])
    await tx.validate()
    ctx.m.approved=2n*unit
    await assert.rejects(tx.validate(),/allowance/)
    assert.deepEqual((await clear(ctx)).steps,[tx.steps[1]])
    ctx.m.approved=19n*unit
    assert.deepEqual((await clear(ctx)).steps,[tx.steps[1]])
  }
})
test('clearing rechecks the quote, account, balance and identity of the dead animal before the wallet opens',async()=>{
  const ctx=await fixture({animal:true,status:loss()})
  const tx=await clear(ctx)
  ctx.m.balance=2n*unit-1n
  await assert.rejects(tx.validate(),/need 2 SEED/)
  ctx.m.balance=2n*unit
  ctx.m.fee=3n*unit
  await assert.rejects(tx.validate(),/quote/)
  ctx.m.fee=2n*unit
  ctx.m.playing=false
  await assert.rejects(tx.validate())
  ctx.m.playing=true
  ctx.m.status.lastFed++
  await assert.rejects(tx.validate())
  ctx.m.status=loss()
  ctx.m.animal=false
  await assert.rejects(tx.validate())
  ctx.m.animal=true
  ctx.m.status=status()
  await assert.rejects(tx.validate())
  await assert.rejects(clear({...ctx,state:{playing:false}}))
  await assert.rejects(clear({...ctx,account:a.Wildlife}))
  await assert.rejects(fixture({animal:true,status:loss(),fee:5n*unit}),/disposal fee/)
})
test('no disposal charge for living animals, including a loss during wallet review',async()=>{
  for(const kind of ['remove','feed','boost','collect']){
    const ctx=await fixture({animal:true,status:{...status(),resolved:kind==='collect'},ready:kind==='collect'?75n:0n})
    if(kind==='boost')ctx.m.selected=7001
    const tx=await planPen(ctx,1,2,kind)
    assert.equal(tx.steps.length,1)
    assert.equal(tx.steps[0].target,'Wildlife')
    assert.notEqual(tx.steps[0].method,'clearDeadAnimalAt')
    assert.equal(ctx.calls.some(call=>call.name==='disposalFee'),false)
    ctx.m.status=loss()
    await assert.rejects(tx.validate())
  }
})
function installRanchDOM(t){
  const original=globalThis.document
  const make=tag=>({tag,children:[],style:{},setAttribute(key,value){this[key]=value},append(el){this.children.push(el)},
    contains(el){return this===el||this.children.some(x=>x.contains(el))},replaceChildren(){this.children=[]},
    querySelectorAll(){return this.all().filter(x=>x.tag==='button'&&!x.disabled)},
    all(){return [this,...this.children.flatMap(x=>x.all())]}})
  globalThis.document={createElement:make}
  t.after(()=>{globalThis.document=original})
  return make
}

test('pen, feeder and visitor actions require the matching hotbar item throughout wallet review',async()=>{
  const ctx=await fixture({animal:true,charges:1n,held:1n,feeder:true,meals:1n,
    visit:{...blank(),stage:2n,species:1n,deadline:95n},
    meal:{crop:0n,units:2n,extra:7n,extraUnits:3n}})
  for(const [required,wrong,build] of [
    [7003,7002,()=>planPen(ctx,1,0,'fill')],
    [5000,5001,()=>planPen(ctx,1,0,'stable',0)],
    [4000,4001,()=>planPen(ctx,1,2,'feed')],
    [7001,4000,()=>planPen(ctx,1,2,'boost')],
    [4000,7001,()=>planFeeder(ctx,1,'deposit')],
    [4000,4007,()=>planCamp(ctx,'tame')],
  ]){
    ctx.m.selected=null
    await assert.rejects(build(),/hotbar/)
    ctx.m.selected=required
    const tx=await build()
    await tx.validate()
    ctx.m.selected=wrong
    await assert.rejects(build(),/hotbar/)
    await assert.rejects(tx.validate(),/hotbar/)
  }
  ctx.m.selected=null
  await (await planFeeder(ctx,1,'withdraw')).validate()
  await (await planPen(ctx,1,2,'remove')).validate()
})

test('the ranch only renders actions for the selected item and ignores stale controls',async t=>{
  const host=installRanchDOM(t)('main')
  const ctx=await fixture({animal:true,held:1n,charges:1n,feeder:true,
    visit:{...blank(),stage:2n,species:1n,deadline:95n}})
  const draw=(selected,section='pen')=>{
    ctx.m.selected=selected
    renderRanch(host,{...ctx,section,detail:{pen:1},send:()=>assert.fail('unexpected transaction')})
    return host.all().filter(x=>x.tag==='button'&&/^(Fill trough|Feed|Use 1 Feed|Move from bag|Store meals|Offer a meal)\b/.test(x.textContent)).map(x=>x.textContent)
  }
  for(const wrong of [null,3000,4001,5001,7002])assert.deepEqual(draw(wrong),[])
  assert.deepEqual(draw(7003),['Fill trough'])
  assert.equal(host.all().find(x=>x.textContent==='Water')['aria-selected'],'true')
  assert.deepEqual(draw(5000),['Move from bag'])
  assert.deepEqual(draw(4000),['Feed','Store meals'])
  const feed=host.all().find(x=>x.textContent==='Feed')
  ctx.m.selected=7001
  await feed.onclick()
  assert.ok(host.all().some(x=>/hotbar/.test(x.textContent)&&x.role==='status'))
  assert.match(draw(7001).join('|'),/^Use 1 Feed · [^|]+$/)
  assert.deepEqual(draw(4001,'camp'),[])
  assert.deepEqual(draw(4000,'camp'),['Offer a meal'])
})

test('ranch shows a blocked occupied spot until the player can pay the displayed price',async t=>{
  const make=installRanchDOM(t)
  for(const balance of [unit,2n*unit]){
    const ctx=await fixture({animal:true,balance,status:loss()}),host=make('main'),sent=[]
    renderRanch(host,{...ctx,section:'pen',detail:{pen:1},send:tx=>sent.push(tx)})
    const texts=host.all().map(n=>n.textContent).join(' ')
    assert.match(texts,/2 SEED total.*one spot at a time/)
    assert.match(texts,/55 SEED.*nine dead animals.*90 SEED/)
    assert.match(texts,/Pen 2 · 1\/3.*Dead · Spot occupied.*Disposal costs 2 SEED/)
    assert.doesNotMatch(texts,/Return to bag|Collect|Use 1 Feed/)
    const b=host.all().find(n=>n.textContent==='Clear spot · 2 SEED')
    assert.equal(b.disabled,balance<2n*unit)
    assert.equal(sent.length,0)
    if(b.disabled)assert.match(texts,/Not enough SEED/)
    else{
      await b.onclick()
      assert.deepEqual(methods(sent[0]),['Seed.approve','Wildlife.clearDeadAnimalAt'])
    }
  }
})

test('pen schedule survives a catalog update while new admissions use the latest terms',async()=>{
  const ctx=await fixture({animal:true,water:2160n,rule:{blocks:2000,amount:5,thirst:14,units:3,plains:0}})
  const {ranch}=ctx.state
  assert.equal(ranch.pens[1].rules.period,240)
  assert.equal(ranch.pens[1].rules.thirst,3)
  assert.equal(ranch.breeds[0].thirst,14)
  const meal=await planPen(ctx,1,2,'feed')
  assert.match(meal.summary,/Spend 1 × Wheat.*2,160 units/)
  await meal.validate()
  ctx.m.held=1n
  ctx.m.selected=5000
  assert.deepEqual(methods(await planPen(ctx,1,0,'stable',0)),['Wildlife.stableAnimalAt'])
  await assert.rejects(planPen(ctx,0,0,'stable',0),/climate/)
  ctx.m.selected=4000
  ctx.m.penRules=[240n,4n,0n,1n,8n,1n]
  await assert.rejects(meal.validate(),/rules changed/)
})

test('wallet review rejects new admission terms and price changes for empty pens',async()=>{
  const ctx=await fixture()
  const buy=await planPen(ctx,1,2,'buy',0)
  await buy.validate()
  ctx.rule.cost=21
  await assert.rejects(buy.validate(),/rules changed/)
  ctx.rule.cost=20
  ctx.m.held=1n
  ctx.m.selected=5000
  const stable=await planPen(ctx,1,2,'stable',0)
  await stable.validate()
  ctx.rule.food=1
  await assert.rejects(stable.validate(),/rules changed/)
})

test('visitor arrival meal, effective chance, attempts and both ingredients survive review',async()=>{
  const meal={crop:0n,units:2n,extra:7n,extraUnits:3n}
  const visit={...blank(),stage:2n,species:1n,deadline:95n}
  const ctx=await fixture({visit,meal,chance:6000n})
  assert.equal(ctx.calls.some(x=>x.name==='recipe'||x.name==='stats'),false)
  const tx=await planCamp(ctx,'tame')
  assert.match(tx.summary,/2 × Wheat and 3 × Item #4007.*62%/)
  await tx.validate()
  ctx.m.food=2n
  await assert.rejects(tx.validate(),/meal/)
  ctx.m.food=5n
  ctx.m.chance=5000n
  await assert.rejects(tx.validate(),/visitor changed/)
  ctx.m.chance=6000n
  ctx.m.visit.attempts=1n
  await assert.rejects(tx.validate(),/encounter changed/)
})

test('current removal fees apply to old pens, while historical thirst and feeding clocks remain intact',async()=>{
  const ctx=await fixture({animal:true,status:loss(),care:[420n,620n,250000n,12n],
    disposal:{bps:1500,minFee:0,maxFee:100},fee:3n*unit})
  const pen=ctx.state.ranch.pens[1]
  assert.deepEqual([pen.hungryAfter,pen.dieAfter,pen.capacity,pen.evaporation],[420,620,250000,12])
  const tx=await clear(ctx)
  assert.equal(tx.steps.at(-1).args[2],3n*unit)
  ctx.m.fee=0n
  await assert.rejects(tx.validate(),/quote changed/)
  const free=await fixture({animal:true,status:loss(),disposal:{bps:0,minFee:0,maxFee:0},fee:0n})
  assert.deepEqual((await clear(free)).steps,[{target:'Wildlife',method:'clearDeadAnimalAt',args:[1,2,0n]}])
})

test('rechecking a bucket action rejects changed durability costs before signing',async()=>{
  const ctx=await fixture({charges:1n,wear:3n})
  ctx.m.selected=7003
  const tx=await planPen(ctx,0,0,'fill')
  assert.match(tx.summary,/Base wear · 3 durability/)
  ctx.m.wear=4n
  await assert.rejects(tx.validate(),/Tool wear changed/)
})

test('pen care rejects colliding stages and mismatched snapshot clocks',async()=>{
  await assert.rejects(fixture({animal:true,care:[1351n,1351n,400000n,8n]}),/care schedule/)
  await assert.rejects(fixture({animal:true,terms:[481n,540n,600n,720n,48n]}),/position changed/)
})

test('spot gauges track production independently of starvation and rain blocks bucket use',async t=>{
  const make=installRanchDOM(t)
  const ctx=await fixture({animal:true,ready:250n,weather:2,charges:2n,selected:7003})
  const host=make('main')
  let clock,refreshes=0
  renderRanch(host,{...ctx,section:'pen',detail:{pen:1},onClock:fn=>{clock=fn},refresh:()=>refreshes++,
    send:()=>assert.fail('automatic care must not sign')})
  const meter=cls=>host.all().find(n=>n.className===cls)
  const rain=host.all().find(n=>n.textContent==='Rain · Trough full')
  assert.equal(rain.disabled,true)
  assert.equal(rain.onclick(),undefined)
  assert.equal(meter('water-gauge').value,meter('water-gauge').max)
  assert.equal(meter('care-life').value,640)
  assert.equal(meter('care-production').max,240)
  assert.equal(meter('care-production').value,80)
  clock({tick:249n})
  assert.equal(meter('care-life').value,481)
  assert.equal(meter('care-production').value,239)
  assert.equal(refreshes,0)
  clock({tick:251n})
  assert.equal(meter('care-production').value,240)
  assert.equal(refreshes,1)
})

test('one stock control for a full pen and only scheduled meals use automatic countdowns',async t=>{
  const make=installRanchDOM(t)
  const neighbors=[{ready:250n,status:status(),next:490n},{ready:0n,status:status(),next:0n}]
  const ctx=await fixture({animal:true,feeder:true,meals:2n,neighbors,
    ready:80n,next:490n,status:{...status(),resolved:true,units:1n}})
  const pen=ctx.state.ranch.pens[1]
  assert.deepEqual(pen.stock,{meals:2,revision:ctx.m.revision,eligible:7})
  assert.equal(ctx.calls.filter(x=>x.name==='feedStock').length,1)
  const host=make('main'),sent=[]
  renderRanch(host,{...ctx,section:'pen',detail:{pen:1},send:tx=>sent.push(tx)})
  const nodes=host.all(),find=label=>nodes.filter(n=>n.textContent===label)
  assert.equal(nodes.filter(n=>n.className==='feeder-controls').length,1)
  assert.equal(find('Shared feeder · 2 / 48 meals').length,1)
  const selectors=nodes.filter(n=>n.tag==='select')
  assert.deepEqual(selectors.map(n=>n['aria-label']),['Meals for pen 2'])
  assert.deepEqual(nodes.filter(n=>n.className==='care-life').map(n=>n.value),[400,640,400])
  const text=nodes.map(n=>n.textContent).join(' ')
  assert.equal(text.match(/Meal in 1m 20s/g).length,2)
  assert.equal(text.match(/Starvation in/g).length,1)
  assert.match(text,/No meal scheduled/)
  assert.doesNotMatch(text,/switch modes|Survival|Care feeds|meals per spot/)
  assert.equal(sent.length,0)
  selectors[0].value='3'
  for(const label of ['Store meals','Withdraw unused']){
    assert.equal(find(label).length,1)
    await find(label)[0].onclick()
  }
  assert.deepEqual(sent[0].steps[0].args,[account,a.FarmBalance,4000,3n,feedData(1,ctx.m.revision,2,1)])
  assert.deepEqual(sent[1].steps,[{target:'FarmBalance',method:'withdrawFeed',args:[1]}])
  assert.match(sent[1].summary,/entire pen/)
  ctx.m.neighbors[1].ready=330n
  for(const tx of sent)await assert.rejects(tx.validate(),/Feeder changed/)
})

test('at a tied shortage the contract chooses the next recipient even when the spot order differs',async t=>{
  const make=installRanchDOM(t)
  for(const recipient of [0,1,2]){
    const neighbors=[{ready:0n,status:status()},{ready:0n,status:status()}]
    if(recipient<2)neighbors[recipient].next=610n
    const ctx=await fixture({animal:true,feeder:true,meals:1n,neighbors,next:recipient===2?610n:0n})
    const host=make('main')
    renderRanch(host,{...ctx,section:'pen',detail:{pen:1}})
    const boxes=host.all().filter(n=>n.className?.includes('pen-spot '))
    const texts=boxes.map(box=>box.all().map(n=>n.textContent).join(' '))
    assert.equal(texts.length,3)
    for(const [index,line] of texts.entries())assert.match(line,index===recipient?/Meal in 1m 44s/:/No meal scheduled/)
    assert.match((await planPen(ctx,1,2,'remove')).summary,/meals stay in this pen/)
  }
  const last=await fixture({animal:true,feeder:true,meals:1n,next:610n})
  assert.match((await planPen(last,1,2,'remove')).summary,/meals return to your bag/)
})

test('optional feeder unlock approves exact SEED and rechecks price, allowance, pen, account, pause and affordability',async()=>{
  const ctx=await fixture({balance:130n*unit})
  const unlock=()=>planFeeder(ctx,1,'unlock')
  const tx=await unlock()
  assert.deepEqual(tx.steps,[
    {target:'Seed',method:'approve',args:[a.FarmBalance,80n*unit]},
    {target:'FarmBalance',method:'unlockFeeder',args:[1,80]},
  ])
  for(const op of tx.steps)assert.ok(playerAction(a,op,account))
  assert.match(tx.summary,/all three spots.*55 SEED/)
  await tx.validate()
  for(const [field,value] of Object.entries({feeder:true,feederPrice:79n,balance:79n*unit,approved:80n*unit,paused:4,pens:1,playing:false})){
    const old=ctx.m[field]
    ctx.m[field]=value
    await assert.rejects(tx.validate())
    ctx.m[field]=old
  }
  ctx.m.approved=80n*unit
  assert.deepEqual(methods(await unlock()),['FarmBalance.unlockFeeder'])
  await assert.rejects(planFeeder({...ctx,account:a.Wildlife},1,'unlock'))
  await assert.rejects(planFeeder(await fixture({pens:1}),1,'unlock'))
  await assert.rejects(planFeeder(await fixture({feeder:true}),1,'unlock'))
})

test('shared deposits bind the pen, full revision, remaining stock and crop portion before submission',async()=>{
  const ctx=await fixture({animal:true,feeder:true,ready:250n,meals:2n,next:490n,penRules:[240n,3n,0n,2n,8n,1n]})
  const tx=await planFeeder(ctx,1,'deposit',3)
  const hex=n=>n.toString(16).padStart(64,'0')
  const encoded=(...words)=>'0x'+words.map(hex).join('')
  const data=encoded(1,ctx.m.revision,2,2)
  assert.deepEqual(tx.steps,[{target:'Farm',method:'safeTransferFrom',args:[account,a.FarmBalance,4000,6n,data]}])
  const step=tx.steps[0]
  assert.ok(playerAction(a,step,account))
  assert.ok(!playerAction(a,step))
  assert.ok(!playerAction(a,step,a.Wildlife))
  for(const [field,value] of [[0,a.Wildlife],[1,a.Wildlife],[2,5000],[3,5n],[3,286n],[4,'0x'],[4,data+'00'],
    [4,encoded(3,0,0,2)],[4,encoded(1,0,0,0)],[4,encoded(1,0,143,2)],[4,encoded(1,2,10,2,250)]]){
    const args=[...step.args];args[field]=value
    assert.ok(!playerAction(a,{...step,args},account))
  }
  await tx.validate()
  for(const [field,value] of Object.entries({food:5n,meals:1n,revision:ctx.m.revision+1n,eligible:0n,ready:0n,next:0n,animal:false})){
    const old=ctx.m[field]
    ctx.m[field]=value
    await assert.rejects(tx.validate(),field==='food'?/enough Wheat/:/Feeder changed/)
    ctx.m[field]=old
  }
  ctx.m.status.lastFed++
  await assert.rejects(tx.validate(),/Feeder changed/)
  ctx.m.status.lastFed--
  ctx.m.penRules[3]=1n
  await assert.rejects(tx.validate())
  for(const args of [[3,0n,0,1],[1,-1n,0,1],[1,2n**256n,0,1],[1,2,0,1],[1,0n,144,1],[1,0n,0,0],[1,0n,0,256],[1,0n,0,1,1]])
    assert.throws(()=>feedData(...args))
})

test('ineligible spots do not block timely neighbors, shared capacity is enforced and all unused stock can be withdrawn',async()=>{
  for(const stage of [0,1,2,3,4]){
    for(const ready of [0n,80n,250n]){
      const animal={animal:true,ready,feeder:true,stage,food:100n,status:{...status(),resolved:ready===80n,dead:stage===4}}
      const ctx=await fixture(animal)
      const quote=planFeeder(ctx,1,'deposit')
      if(stage<(ready?1:3))await (await quote).validate()
      else{
        await assert.rejects(quote)
        const mixed=await fixture({...animal,neighbors:[{ready:0n,status:status()}]})
        assert.equal(mixed.state.ranch.pens[1].stock.eligible,1)
        await (await planFeeder(mixed,1,'deposit')).validate()
      }
    }
  }
  const ctx=await fixture({animal:true,feeder:true,food:100n,meals:47n,next:610n})
  await (await planFeeder(ctx,1,'deposit',1)).validate()
  for(const n of [0,-1,1.2,2,49])await assert.rejects(planFeeder(ctx,1,'deposit',n))
  const withdraw=await planFeeder(ctx,1,'withdraw')
  assert.deepEqual(withdraw.steps,[{target:'FarmBalance',method:'withdrawFeed',args:[1]}])
  assert.ok(playerAction(a,withdraw.steps[0],account))
  assert.ok(!playerAction(a,{...withdraw.steps[0],args:[1,2]},account))
  ctx.m.meals=46n
  await assert.rejects(withdraw.validate())
  const dead=await fixture({animal:true,feeder:true,status:loss(),meals:2n})
  await (await planFeeder(dead,1,'withdraw')).validate()
  assert.match((await clear(dead)).summary,/meals return to your bag/)
  const mixed=await fixture({animal:true,feeder:true,status:loss(),meals:2n,neighbors:[{ready:0n,status:status(),next:610n}]})
  assert.match((await clear(mixed)).summary,/meals stay in this pen/)
  await assert.rejects(planFeeder(await fixture({animal:true}),1,'deposit'))
  await assert.rejects(planFeeder(await fixture({feeder:true}),1,'deposit'))
})

test('invalid shared snapshots and impossible scheduled meals stop the UI before any wallet action',async()=>{
  for(const stock of [[49n,1n,4n],[0n,1n,8n],[0n,1n,1n],[0n,1n<<256n,4n],[0n,1n]])
    await assert.rejects(fixture({animal:true,feeder:true,stock}))
  for(const changes of [{next:610n},{meals:1n,next:490n},{meals:1n,next:610n,eligible:0n},
    {meals:1n,next:610n,neighbors:[{ready:0n,status:status(),next:610n}]}])
    await assert.rejects(fixture({animal:true,feeder:true,...changes}))
})

test('a paused cycle can be cleared at zero yield without a disposal payment',async()=>{
  const ctx=await fixture({animal:true,stage:2n,ready:80n,status:{...status(),hungry:true,resolved:true}})
  const tx=await planPen(ctx,1,2,'collect')
  assert.match(tx.summary,/no produce/)
  assert.deepEqual(methods(tx),['Wildlife.collectAt'])
  await tx.validate()
})

test('a non-contiguous local pool uses the correct species and never scouts from a stale quote',async()=>{
  const t=await fixture({managed:true,conditions:{region:2n,eligible:2n,farmId:1n},visitors:18n,weights:123n,
    equipLimit:5n,pets:Array.from({length:4},(_,i)=>({id:BigInt(i+1)}))})
  const camp=t.state.ranch.camp
  assert.equal(camp.slots,5)
  assert.deepEqual(camp.visitors.map(p=>p.name),['M007','M010'])
  assert.deepEqual(t.calls.filter(c=>c.name==='petRule').map(c=>c.args[0]),[7,10])
  assert.equal(await scoutChanged(t,{blockTag:45}),false)
  const plan=await planCamp(t,'scout')
  assert.deepEqual(plan.steps,[{target:'Wildlife',method:'scout',args:[]}])
  assert.ok(playerAction(a,plan.steps[0],account))
  assert.ok(!playerAction(a,{...plan.steps[0],args:[1]},account))
  for(const [field,value] of Object.entries({paused:6,until:91n,period:1n,visitors:3n,weights:7n,rate:0n,petRevision:5n})){
    const old=t.m[field]
    t.m[field]=value
    assert.equal(await scoutChanged(t,{blockTag:46}),true,field)
    await assert.rejects(plan.validate(),/changed/)
    t.m[field]=old
  }
  t.m.pets.push({id:8n})
  await plan.validate()
  assert.equal((await fixture()).state.ranch.camp.slots,3)
})
test('a pinned visit may offer the fourth meal, and a full party can still scout',async()=>{
  const full=await fixture({managed:true,equipped:3,pets:Array.from({length:5},(_,i)=>({id:BigInt(11+i)}))})
  await planCamp(full,'scout')
  await assert.rejects(planCamp(full,{pet:full.state.ranch.pets[3]}),/Unequip/)
  const off=await planCamp(full,{pet:full.state.ranch.pets[0]})
  assert.deepEqual(off.steps,[{target:'Habitat',method:'setEquipped',args:[11n,false]}])
  assert.ok(playerAction(a,off.steps[0],account))
  for(const args of [[0n,true],[3n,1],[3n,false,1]])assert.ok(!playerAction(a,{...off.steps[0],args},account))
  const visit={...blank(),stage:2n,species:1n,deadline:95n,attempts:3n}
  const t=await fixture({managed:true,visit,limit:4n})
  assert.equal(t.state.ranch.camp.visit.limit,4)
  assert.deepEqual(methods(await planCamp(t,'tame')),['Wildlife.feed'])
  await assert.rejects(planCamp(await fixture({visit}),'tame'),/closed/)
})

test('each route quotes whole SEED once and requires a separate manual Scout',async()=>{
  for(const region of [1,2,3]){
    const ctx=await fixture({conditions:{region:BigInt(region)},repaired:false,balance:110n*unit})
    const camp=ctx.state.ranch.camp
    assert.equal(camp.region,region-1)
    assert.equal(camp.repairPrice,100)
    assert.equal(camp.repaired,false)
    assert.deepEqual(ctx.calls.find(x=>x.name==='repaired').args,[account,region,ctx.at])
    await assert.rejects(planCamp(ctx,'scout'))
    const tx=await planCamp(ctx,'repair')
    assert.deepEqual(tx.steps,[
      {target:'Seed',method:'approve',args:[a.Habitat,100n*unit]},
      {target:'Habitat',method:'repair',args:[region,100n]},
    ])
    assert.ok(tx.steps.every(x=>playerAction(a,x,account)))
    await tx.validate()
    ctx.m.approved=100n*unit
    await assert.rejects(tx.validate(),/changed/)
    const approved=await planCamp(ctx,'repair')
    assert.deepEqual(approved.steps,[tx.steps[1]])
    for(const [field,value] of Object.entries({repaired:true,repairPrice:80n,balance:99n*unit,playing:false,
      conditions:{farmId:9n,region:BigInt(region)}})){
      const old=ctx.m[field]
      ctx.m[field]=value
      await assert.rejects(approved.validate())
      ctx.m[field]=old
    }
    ctx.m.repaired=true
    assert.equal(await scoutChanged(ctx,{blockTag:45}),true)
    ctx.state.ranch=await readRanch(ctx)
    await assert.rejects(planCamp(ctx,'repair'))
    const scout=await planCamp(ctx,'scout')
    assert.deepEqual(methods(scout),['Wildlife.scout'])
    ctx.m.repaired=false
    await assert.rejects(scout.validate())
  }
})
test('crossing allowlist enforces region, price units and spender',()=>{
  for(const args of [[0,100n],[4,100n],[1,0n],[2,10000n],[1,100],[1,1n,10n],[1,100n*unit]]){
    assert.equal(playerAction(a,{target:'Habitat',method:'repair',args},account),false)
  }
  for(const args of [[a.Habitat,unit+1n],[a.Habitat,10000n*unit],[a.Habitat,0n],[a.Habitat,unit,unit]]){
    assert.equal(playerAction(a,{target:'Seed',method:'approve',args},account),false)
  }
  assert.equal(playerAction(a,{target:'Habitat',method:'scout',args:[]},account),false)
})

test('five colors, custom RGB, independent shimmer and descending talent probability',async()=>{
  const {individual,colorName,samplePet,defaults,basePalette,mass,effective}=await import('../game/pet-profile.mjs')
  assert.equal(basePalette.length,5)
  assert.equal(effective(400,123),449)
  for(const [rgb] of [...basePalette,[0xffffff],[0x123456],[0xff0001]]){
    const v=defaults.slice()
    v[12]=10000
    const x=samplePet(v,()=>.9999999,[[rgb,10000]]),traits=individual(x.seed,x.talentValue)
    assert.equal(traits.color,colorName(rgb))
    assert.equal(traits.shimmer,true)
    assert.equal(traits.potential,'S')
    assert.equal(traits.gender,'Female')
    assert.equal(traits.size,'Large')
    assert.equal(traits.personality,'Playful')
    assert.equal(x.talentValue,999)
  }
  let last=Infinity
  for(let n=0;n<1000;n++){
    const i=n<200?0:n<500?1:2
    const prob=defaults[i]*(1000-n)/mass([0,200,500][i],[200,500,1000][i])
    assert.ok(prob<last)
    last=prob
  }
})

test('pet slots are wallet-wide but only this copy’s pets can follow; zero is a valid key',async t=>{
  const original=globalThis.localStorage
  globalThis.localStorage={getItem:()=> '11,12,13'}
  t.after(()=>{globalThis.localStorage=original})
  const ctx=await fixture({managed:true,equipped:2,equipLimit:2n,followLimit:2,pets:[{id:11n},{id:12n},{id:13n}]})
  ctx.state.farmRoster={active:0,types:[{id:0,name:'Plains'}]}
  const second=2**32
  ctx.c.Habitat.petFarm=async id=>id===11n?0n:BigInt(second)
  ctx.state.ranch=await readRanch(ctx)
  const first=ctx.state.ranch
  assert.deepEqual(first.followers.map(p=>p.id),['11'])
  assert.deepEqual(first.pets.map(p=>p.farmKey),[0,second,undefined])
  await assert.rejects(planCamp(ctx,{pet:first.pets[2]}),/Unequip/)
  ctx.state.farmRoster.active=second
  ctx.state.ranch=await readRanch(ctx)
  assert.notEqual(ctx.state.ranch.key,first.key)
  assert.deepEqual(ctx.state.ranch.followers.map(p=>p.id),['12'])
  assert.equal(await scoutChanged(ctx,{blockTag:48}),false)
  ctx.c.Habitat.petFarm=async()=>0n
  assert.equal(await scoutChanged(ctx,{blockTag:49}),true)
  await assert.rejects(planCamp(ctx,{pet:ctx.state.ranch.pets[1]}),/party changed/)
})

test('a visitor remains associated with the exact scouting farm while the player travels',async()=>{
  const visit={...blank(),stage:2n,species:1n,deadline:99n}
  const ctx=await fixture({managed:true,visit})
  ctx.state.farmRoster={active:1,types:[{id:0,name:'Plains'},{id:1,name:'Coast'}]}
  ctx.c.Habitat.visitFarm=async()=>0n
  ctx.state.ranch=await readRanch(ctx)
  assert.equal(ctx.state.ranch.camp.visit.away,true)
  await assert.rejects(planCamp(ctx,'tame'),/Return to the farm/)
  ctx.state.farmRoster.active=0
  ctx.state.ranch=await readRanch(ctx)
  assert.equal(ctx.state.ranch.camp.visit.away,false)
  const plan=await planCamp(ctx,'tame')
  assert.equal(plan.steps.at(-1).method,'feed')
})
