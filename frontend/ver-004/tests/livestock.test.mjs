import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validPlan,playerAction,verifyTargets} from '../game/actions.mjs'
import {animalPage,planAnimal,voucherStep,availableSpots,animalBuybackQuote,planAnimalBuyback} from '../game/livestock.mjs'
import {renderMarket,shopQuote} from '../game/market.mjs'
import {planField} from '../game/field.mjs'
import {planPen} from '../game/ranch.mjs'
import {liveTraits} from '../game/live-traits.mjs'
const addr=n=>'0x'+String(n).repeat(40),unit=10n**18n
const a={Seed:addr(1),Farm:addr(2),Marketplace:addr(3),RoundPolicy:addr(3),Wildlife:addr(4),OfficialStore:addr(5)}
const account=addr('a'),seller=addr('b')
function fixture(changes={}){
  const state={account,playing:true,active:true,speed:10,balance:100n*unit,journey:{garden:{climate:'plains',unlockedPens:1}},
    ranch:{breeds:[{plains:1}],pens:[{slot:0,count:0,animals:[{position:1,occupied:false}]}]}}
  const m={owner:seller,tick:500n,height:110,count:1n,position:2n,slot:0n,lastFed:410n,born:100n,expiresAt:3500n,stage:0n,
    nonce:15n,price:10n*unit,expiry:800n,bps:200n,ready:0n,allowance:0n,fee:2n*unit,life:3400n,read:[],...changes}
  const c={
    RoundPolicy:{
      speed:()=>10n,maxLifespan:()=>m.life,paused:()=>false,liveCount:()=>m.count,serialAt:()=>0n,
      animalCareTraits:()=>[9000n,18000n,540000n,1296000n,18n,0n,2n,1800n],
      animalView:(id,at)=>{
        assert.equal(at.blockTag,m.height)
        m.read.push(id)
        return [m.removed===id?addr(0):m.owner,0n,m.slot,m.position,m.born,m.lastFed,m.expiresAt,m.stage,m.ready,m.nonce]
      },
      animalSale:()=>[m.price,m.expiry,m.bps,m.nonce]
    },
    Genesis:{checkOpen:()=>{}},Homestead:{gameTick:()=>m.tick},
    Wildlife:{disposalFee:()=>m.fee},Marketplace:{FEE_BPS:()=>m.bps},
    Seed:{allowance:()=>m.allowance,balanceOf:()=>state.balance},
  }
  return {account,a,c,state,m,provider:{getBlockNumber:()=>m.height},rows:[{collection:'Farm',id:'5000',name:'Chicken'}]}
}
const first=async ctx=>(await animalPage(ctx,ctx.m.owner===account)).animals[0]
function tavern(changes={}){
  const ctx=fixture({owner:account,price:0n,grade:2n,reason:0n,amount:8n*unit,version:50n,...changes})
  const {c,m}=ctx
  const npc={id:1n,name:'Tavern Maid',enabled:true,categories:192n,actions:3n}
  ctx.state.npcs=[npc]
  c.NpcBoard={npcs:(id,at)=>{assert.equal(id,npc.id);assert.equal(at.blockTag,m.height);return npc}}
  c.Genesis={
    active:who=>who===account,
    checkOpen:(id,at)=>{assert.equal(id,4);assert.equal(at.blockTag,m.height)},
    requireService:(id,category,service,at)=>assert.deepEqual([id,category,service,at.blockTag],[1n,6,1,m.height])
  }
  c.OfficialStore={animalQuote:(id,at)=>{
    assert.equal(at.blockTag,m.height)
    assert.equal(id,1n)
    return [m.amount,m.version,m.grade,m.reason]
  }}
  return ctx
}
test('tavern accepts an individual in a bag or pen with no approvals and a full quote floor',async()=>{
  for(const slot of [0n,3n]){
    const version=slot===0n?50n:0n
    const ctx=tavern({slot,version}),x=await first(ctx)
    const q=await animalBuybackQuote(ctx.c,x,{blockTag:110})
    const p=await planAnimalBuyback(ctx,1n,x,q)
    assert.match(p.summary,/Healthy.*grade · Production paused.*permanently destroys/)
    assert.deepEqual(p.steps,[{target:'OfficialStore',method:'sellAnimalAt',args:[1n,1n,8n*unit,version]}])
    assert.ok(validPlan(a,p.steps,account))
    assert.ok(!validPlan(a,[{target:'Farm',method:'setApprovalForAll',args:[a.OfficialStore,true]},...p.steps],account))
    for(const [k,v] of [[0,0n],[1,0n],[2,0n],[2,unit+1n],[2,240001n*unit],[3,1n<<64n]]){
      const args=[...p.steps[0].args];args[k]=v
      assert.ok(!validPlan(a,[{...p.steps[0],args}],account))
    }
    const verified=[]
    await verifyTargets(a,{addresses:a,codeHashes:a},p.steps,{
      getBlockNumber:()=>110,getCode:key=>{verified.push(key);return key}
    },code=>code)
    assert.deepEqual(verified,[a.OfficialStore,a.RoundPolicy])
    await p.validate()
    await assert.rejects(shopQuote(ctx,1n,'Farm',5000n),/voucher/)
  }
})
test('the wallet review rejects stale animal, service, grade, limits and payout',async()=>{
  const ctx=tavern(),x=await first(ctx)
  const q=await animalBuybackQuote(ctx.c,x,{blockTag:110})
  const p=await planAnimalBuyback(ctx,1n,x,q)
  for(const [key,value] of Object.entries({owner:seller,slot:3n,ready:100n,stage:1n,lastFed:499n,nonce:20n,
    tick:3501n,price:8n*unit,amount:7n*unit,grade:1n,reason:6n,version:51n,removed:1n})){
    const was=ctx.m[key]
    ctx.m[key]=value
    await assert.rejects(p.validate)
    ctx.m[key]=was
  }
  ctx.state.npcs[0].categories=128n
  await assert.rejects(p.validate,/merchant/)
  ctx.state.npcs[0].categories=192n
  ctx.state.npcs[0].actions=1n
  await assert.rejects(p.validate,/merchant/)
})
test('unavailable or malformed buyback quotes cannot produce a sale',async()=>{
  const ctx=tavern(),x=await first(ctx)
  const read=()=>animalBuybackQuote(ctx.c,x,{blockTag:110})
  const messages=[null,/living/,/Cancel/,/Collect/,/less than 1 SEED/,/daily/,/treasury/]
  for(let i=1;i<=6;i++){
    ctx.m.reason=BigInt(i)
    const q=await read()
    assert.match(q.message,messages[i])
    await assert.rejects(planAnimalBuyback(ctx,1n,x,q))
  }
  ctx.m.reason=0n
  for(const [key,value] of Object.entries({amount:1n,grade:4n,reason:7n,version:1n<<64n})){
    const was=ctx.m[key];ctx.m[key]=value
    await assert.rejects(read)
    ctx.m[key]=was
  }
  for(const changes of [{stage:4n},{price:12n*unit},{ready:123n}]){
    const other=tavern(changes)
    const q=await animalBuybackQuote(other.c,await first(other),{blockTag:110})
    assert.ok(q.message)
  }
})
test('the animal tab shows the effective grade and retirement terms before submitting',async t=>{
  const before=globalThis.document,ctx=tavern(),sent=[]
  const make=tag=>({tag,style:{},children:[],append(child){this.children.push(child)},setAttribute(){},replaceChildren(){this.children=[]},
    all(){return [this,...this.children.flatMap(c=>c.all())]},contains(node){return this.all().includes(node)},querySelectorAll(){return []}})
  globalThis.document={createElement:make};t.after(()=>{globalThis.document=before})
  const host=make('main')
  const show=()=>renderMarket(host,{...ctx,section:'store',detail:{npcId:1,animalTab:'buyback'},send:p=>sent.push(p)})
  const find=text=>host.all().find(el=>el.textContent?.includes(text))
  await show()
  assert.ok(find('Buyback grade · Production paused'))
  assert.ok(find('retires it permanently'))
  assert.equal(sent.length,0)
  await find('Sell & retire · 8 SEED').onclick()
  assert.equal(sent[0].steps[0].method,'sellAnimalAt')
  ctx.m.reason=6n
  await show()
  assert.ok(find('treasury'))
  assert.ok(!find('Sell & retire'))
  ctx.m.stage=4n
  await show()
  assert.ok(find('Only living'))
  assert.ok(!find('Sell & retire'))
  delete ctx.c.OfficialStore.animalQuote
  await show()
  assert.ok(!find('Sell animals'))
})
test('the album uses the published block for lifespan and care, including custom changes',async()=>{
  const ctx=fixture()
  Object.assign(ctx.state,{blockTag:110,rules:{
    feederPrice:120,disposal:{bps:1500,minFee:1,maxFee:300},
    breeds:[{blocks:1000,cost:40,thirst:18,amount:2,food:1,units:1,plains:10,coast:9,highlands:7,
      hungryAfter:9000,stopAfter:18000,criticalAfter:540000,dieAfter:1296000,mealCapacity:48}],
    crops:[{baseBlocks:3000,seedCost:5,units:1,water:2,plains:10,coast:9,highlands:7,
      intervalBps:2500,damageBps:5000,deathBps:7500,tags:1}]
  }})
  ctx.c.RoundPolicy.maxLifespan=(id,at)=>{
    assert.equal(at.blockTag,110)
    return id===5000?6048000n:864000n
  }
  const traits=async id=>new Map(await liveTraits(ctx,{collection:'Farm',id,kind:3},[]))
  const voucher=await traits(5000)
  assert.equal(voucher.get('Maximum Lifespan (ticks)'),'6048000')
  assert.equal(voucher.get('Mint route'),'Animal adoption voucher')
  assert.equal(voucher.get('Critical (ticks)'),'540000')
  assert.match(voucher.get('Feeder while idle'),/1d 6h/)
  assert.equal((await traits(3000)).get('Maximum Lifespan (ticks)'),'864000')
  ctx.state.rules.breeds[0].criticalAfter=432000
  assert.equal((await traits(5000)).get('Critical (ticks)'),'432000')
  delete ctx.c.RoundPolicy.maxLifespan
  assert.ok(!(await traits(3000)).has('Maximum Lifespan (ticks)'))
})
test('one voucher goes straight to the selected spot with locked life and no operator approval',async()=>{
  const ctx=fixture()
  const {step}=await voucherStep(ctx,1,2,0)
  assert.ok(validPlan(a,[step],account))
  assert.equal(step.args[3],1n)
  assert.equal(step.args[4],'0x'+[1n,2n,ctx.m.life].map(x=>x.toString(16).padStart(64,'0')).join(''))
  for(const [k,v] of [[0,seller],[1,addr(9)],[2,4000],[2,5011],[3,2n],[4,'0x'+'0'.repeat(192)]]){
    const args=[...step.args];args[k]=v
    assert.ok(!playerAction(a,{...step,args},account))
  }
  const ids=[]
  await verifyTargets(a,{addresses:a,codeHashes:{Farm:a.Farm,RoundPolicy:a.RoundPolicy}},[step],{
    getBlockNumber:()=>10,getCode:key=>{ids.push(key);return key}},v=>v)
  assert.deepEqual(ids,[a.Farm,a.RoundPolicy])
  ctx.m.life=0n
  await assert.rejects(voucherStep(ctx,1,2,0))
})
test('the ranch redeems a held voucher and rejects a changed adoption lifespan',async()=>{
  const ctx=fixture()
  const spec={period:30,thirst:1,food:0,amount:1,factor:10,units:1}
  Object.assign(ctx.state.ranch.pens[0],{animal:0,rules:spec,animals:[{position:0,occupied:false,ready:0}]})
  ctx.c.Wildlife.animalAt=()=>[0n,false,0n]
  ctx.c.Wildlife.pens=()=>[0n,true]
  ctx.c.Workshop={penRules:()=>[30n,1n,0n,1n,10n,1n]}
  ctx.c.Farm={balanceOf:()=>1n}
  ctx.heldItem=()=>5001
  await assert.rejects(planPen(ctx,0,0,'stable',0),/hotbar/)
  ctx.heldItem=()=>5000
  const tx=await planPen(ctx,0,0,'stable',0)
  assert.deepEqual(tx.steps.map(x=>x.method),['safeTransferFrom'])
  await tx.validate()
  ctx.m.life++
  await assert.rejects(tx.validate,/terms changed/)
})
test('paged scans stay bounded and keep stable cursors across destroyed serials',async()=>{
  const ctx=fixture({count:20n,removed:16n})
  const page=await animalPage(ctx,false)
  assert.equal(page.animals.length,7)
  assert.deepEqual(ctx.m.read,[20n,19n,18n,17n,16n,15n,14n,13n])
  assert.equal((await animalPage(ctx,false,page.first-1n)).first,5n)
  assert.equal((await animalPage(ctx,true)).animals.length,0)
  ctx.m.count=0n
  assert.deepEqual((await animalPage(ctx,false)).animals,[])
})
test('live purchases protect the listed animal, exact payment, status and remaining life',async()=>{
  const ctx=fixture(),x=await first(ctx)
  const plan=await planAnimal(ctx,x,'buy')
  assert.deepEqual(plan.steps,[
    {target:'Seed',method:'approve',args:[a.RoundPolicy,10n*unit]},
    {target:'RoundPolicy',method:'buyAnimal',args:[1n,15n,0,10n*unit,2850n]}
  ])
  assert.ok(validPlan(a,plan.steps,account))
  await plan.validate()
  for(const [key,newValue] of Object.entries({stage:1n,owner:account,price:9n*unit,nonce:16n,tick:700n,slot:3n,ready:2000n})){
    const old=ctx.m[key];ctx.m[key]=newValue
    await assert.rejects(plan.validate)
    ctx.m[key]=old
  }
  ctx.m.stage=4n
  await assert.rejects(plan.validate)
  const changed=structuredClone(plan.steps)
  changed[1].args[2]=4
  assert.ok(!validPlan(a,changed,account))
})
test('buying a dead animal transfers its status intact and disposal is a separate choice',async()=>{
  const ctx=fixture({stage:4n,ready:175n})
  const plan=await planAnimal(ctx,await first(ctx),'buy')
  assert.match(plan.summary,/remains dead/)
  assert.equal(plan.steps[0].args[1],10n*unit)
  assert.deepEqual(plan.steps[1].args,[1n,15n,4,10n*unit,0n])
  assert.ok(validPlan(a,plan.steps,account))
  ctx.m.fee=3n*unit
  await plan.validate()
  ctx.state.balance=9n*unit
  await assert.rejects(planAnimal(ctx,await first(ctx),'buy'),/10 SEED/)
  ctx.m.owner=account
  await assert.rejects(planAnimal(ctx,await first(ctx),'dispose'),/Cancel the listing/)
  ctx.m.price=0n
  const own=await first(ctx)
  const clear=await planAnimal(ctx,own,'dispose')
  assert.ok(validPlan(a,clear.steps,account))
  assert.equal(clear.steps.at(-1).method,'disposeAnimal')
  assert.equal((await planAnimal(ctx,own,'withdraw')).steps[0].method,'withdrawAnimal')
})
test('owners can list, withdraw or sell while producing',async()=>{
  const ctx=fixture({ready:900n})
  assert.equal((await planAnimal(ctx,await first(ctx),'buy')).steps.at(-1).method,'buyAnimal')
  ctx.m.owner=account
  let x=await first(ctx)
  assert.ok(validPlan(a,(await planAnimal(ctx,x,'cancel')).steps,account))
  await assert.rejects(planAnimal(ctx,x,'withdraw'),/Cancel the listing/)
  ctx.m.price=0n
  x=await first(ctx)
  const create=()=>planAnimal(ctx,x,'list',{price:25n*unit,bps:200n,duration:1800n})
  const plan=await create()
  assert.deepEqual(plan.steps[0].args,[1n,25n*unit,1910n,200n])
  assert.ok(validPlan(a,plan.steps,account))
  assert.match((await planAnimal(ctx,x,'withdraw')).summary,/unfinished production/)
  ctx.m.ready=0n
  x=await first(ctx)
  const leave=await planAnimal(ctx,x,'withdraw')
  assert.ok(validPlan(a,leave.steps,account))
  await assert.rejects(planAnimal(ctx,x,'dispose'))
  ctx.m.slot=3n
  x=await first(ctx)
  assert.ok(validPlan(a,(await create()).steps,account))
  assert.deepEqual(availableSpots(ctx,x),[[0,1]])
  assert.ok(validPlan(a,(await planAnimal(ctx,x,'restable',{slot:0,position:1})).steps,account))
  await assert.rejects(planAnimal(ctx,x,'restable',{slot:0,position:0}))
})
test('animal listings show dead settlement before any wallet prompt',async t=>{
  const before=globalThis.document,ctx=fixture({stage:4n}),sent=[]
  const make=tag=>({tag,style:{},children:[],append(child){this.children.push(child)},setAttribute(){},replaceChildren(){this.children=[]},
    all(){return [this,...this.children.flatMap(c=>c.all())]},contains(node){return this.all().includes(node)},querySelectorAll(){return []}})
  globalThis.document={createElement:make};t.after(()=>{globalThis.document=before})
  const host=make('main')
  await renderMarket(host,{...ctx,section:'market',detail:{animalTab:'animals'},send:x=>sent.push(x)})
  assert.ok(host.all().some(el=>el.textContent?.includes('Optional disposal costs 2 SEED')))
  assert.ok(host.all().some(el=>el.textContent?.includes('critical after 1d 6h')))
  assert.ok(host.all().some(el=>el.textContent?.includes('18 units per tick, 16200 per game day')))
  assert.equal(sent.length,0)
  await host.all().find(el=>el.textContent==='Buy dead NFT · 10 SEED').onclick()
  assert.equal(sent.at(-1).steps.at(-1).method,'buyAnimal')
})
test('plant review includes maximum life and rejects reductions below base growth',async()=>{
  const ctx=fixture()
  Object.assign(ctx,{section:'plot',heldItem:()=>3000,detail:{site:'farm',plot:0}})
  const spec={baseBlocks:1000,plains:10,coast:9,highlands:9,units:4,seedCost:5,buyback:4,water:1,
    intervalBps:2500,damageBps:5000,deathBps:7500,tags:1}
  Object.assign(ctx.state.journey.garden,{plots:[{}],unlockedPlots:1,stock:[1n]})
  ctx.state.rules={crops:[spec]}
  ctx.c.Homestead.inspect=()=>[{clock:{duration:0n}},false]
  ctx.c.FarmBalance={cropRule:()=>[spec,1n],cropCare:()=>[2500n,5000n,7500n,1n]}
  ctx.c.Farm={balanceOf:()=>1n}
  const plan=await planField(ctx,'plant',{plot:0,crop:0})
  assert.match(plan.summary,/Maximum lifespan/)
  ctx.m.life=3000n
  await assert.rejects(plan.validate)
  ctx.m.life=1000n
  await assert.rejects(planField(ctx,'plant',{plot:0,crop:0}),/expire before harvest/)
})

test('farm zero is a real pen location and withdrawal is bound to the exact selected farm',async()=>{
  const ctx=fixture({price:0n,owner:account})
  let key=0n
  ctx.c.RoundPolicy.animalFarm=()=>key
  ctx.state.farmRoster={active:2**32}
  const animal=await first(ctx)
  assert.equal(animal.farmKey,0)
  await assert.rejects(planAnimal(ctx,animal,'withdraw'),/Visit the farm/)
  ctx.state.farmRoster.active=0
  const tx=await planAnimal(ctx,animal,'withdraw')
  assert.equal(tx.steps[0].method,'withdrawAnimal')
  key=2n**32n
  await assert.rejects(tx.validate)
  ctx.m.slot=3n
  assert.equal((await first(ctx)).farmKey,undefined)
})
