import test from 'node:test'
import assert from 'node:assert/strict'
import {beerDefaults,beerId,validBeer,practiceBeer,updateBeer,brewWheat,drinkBeer,drinkBlock,readBeer,beerPlan} from '../game/beer.mjs'
import {newVitals,vitalityDefaults,foodIds,rest} from '../game/vitality.mjs'
import {createPractice,act,advance,equipCharacter,watchPracticeRules,listBeer,beerListing,beerQuote,tradeBeer} from '../game/practice.mjs'
import {balanced} from './helpers/equipped.mjs'
import {commodity} from '../game/commodity.mjs'
import {validPlan} from '../game/actions.mjs'
import {albumOwns,albumTraits} from '../game/album.mjs'
import {composeDesign} from '../game/design.mjs'

const card={collection:'Farm',id:'6100',category:'Product',name:'Wheat Beer',image:'./items/6100.svg'}
test('beer terms are independent of the commodity pools, meals and raw food settings',()=>{
  assert.deepEqual(beerDefaults,[3,12,12,1800])
  assert.ok(validBeer([100,1000,1000,86400]))
  assert.ok(validBeer([1,0,1,0]))
  for(const bad of [null,[],[1,2,1],[0,1,0,0],[1,0,0,1],[2,1,1001,0],[1,0,1,86401],[101,1,2,1],[3,1.2,2,1]])
    assert.equal(validBeer(bad),false)
  assert.equal(commodity(BigInt(beerId)),false)
  assert.equal(foodIds.includes(beerId),false)
  assert.equal(vitalityDefaults.length,48)
  const s=createPractice()
  assert.equal(Object.keys(s.market.pools).length,27)
  assert.equal(s.market.pools[beerId],undefined)
})
test('brewing consumes only wheat from the equipped player and cannot exceed 100 cups',()=>{
  const s=createPractice(true)
  s.wheat=300
  const market=structuredClone(s.market),unlisted={...s.unlisted}
  for(const n of [0,-1,2.1,101,Infinity])assert.throws(()=>brewWheat(s,n,1))
  s.canPlay=false
  assert.throws(()=>brewWheat(s,1,1),/Equip/)
  s.canPlay=true
  equipCharacter(s,null)
  assert.throws(()=>brewWheat(s,1,1),/Equip/)
  equipCharacter(s,3)
  brewWheat(s,100,1)
  assert.equal(s.beer.units,100)
  assert.equal(s.beer.brewed,100)
  assert.equal(s.wheat,0)
  assert.throws(()=>brewWheat(s,1,1),/wheat/)
  assert.deepEqual(s.unlisted,unlisted)
  assert.deepEqual(s.market,market)
  balanced(s)
})
test('one drink wakes up without removing dinner and has a real-time wallet cooldown',()=>{
  const s=createPractice()
  s.wheat=6
  brewWheat(s,2,1)
  s.vitals=newVitals(undefined,100)
  assert.throws(()=>drinkBeer(s,1,100),/recovery/)
  s.vitals.stamina=5000
  s.vitals.satiety=6300
  s.vitals.mealAwake=5400
  rest(s.vitals,1,100)
  const meal=s.meal={end:3000,bonus:[100,100,100,0]}
  drinkBeer(s,1,100)
  assert.equal(s.vitals.stamina,6200)
  assert.equal(s.vitals.satiety,7500)
  assert.equal(s.vitals.mealAwake,5400)
  assert.equal(s.vitals.sleeping,false)
  assert.equal(s.beer.units,1)
  assert.equal(s.beer.next,1900)
  assert.equal(s.meal,meal)
  advance(s,12000)
  equipCharacter(s,1)
  updateBeer(s.beer,[1,100,100,0])
  assert.throws(()=>drinkBeer(s,1,1900),/recipe/)
  assert.throws(()=>drinkBeer(s,2,1899),/Ready/)
  drinkBeer(s,2,1900)
  assert.equal(s.vitals.stamina,10000)
  assert.equal(s.vitals.satiety,10000)
  assert.equal(s.vitals.foodCarry,0)
  assert.equal(s.beer.drunk,2)
  assert.equal(s.beer.units,0)
  assert.throws(()=>drinkBeer(s,2,1900),/No Wheat Beer/)
})
test('Dashboard revision refresh preserves bag and clock and only offers useful drinks',async()=>{
  const s=createPractice(false,{plan:{beer:[2,8,5,600]}})
  s.wheat=10
  brewWheat(s,5,1)
  s.beer.next=600
  let listener,recipe=[3,0,9,0]
  const detach=watchPracticeRules(s,{read:t=>t==='economy'?{beer:recipe}:null,on:fn=>{listener=fn}},()=>{})
  await Promise.resolve()
  assert.equal(s.beer.revision,2)
  assert.throws(()=>brewWheat(s,1,1),/recipe/)
  assert.throws(()=>drinkBeer(s,1,600),/recipe/)
  assert.equal(s.beer.units,5)
  assert.equal(s.beer.next,600)
  s.vitals.satiety=5000
  assert.match(drinkBlock(s.beer,s.vitals,600),/recovery/)
  recipe=[3,1,0,0]
  listener({topic:'economy'})
  assert.equal(drinkBlock(s.beer,s.vitals,600),'')
  assert.equal(s.beer.revision,3)
  detach()
})
test('practice player market conserves cups and SEED and invalidates stale partial offers',()=>{
  const s=createPractice()
  s.wheat=9
  brewWheat(s,3,1)
  act(s,'invite')
  listBeer(s,2,12,1800)
  const sale=beerQuote(s,false,1)
  assert.equal(sale.fee,0.24)
  tradeBeer(s,sale)
  assert.equal(s.seed,11.76)
  assert.equal(s.beer.units,2)
  assert.equal(s.neighbor.beer.units,1)
  assert.throws(()=>tradeBeer(s,sale),/changed/)
  const buy=beerQuote(s,true,1)
  assert.throws(()=>tradeBeer(s,buy),/Insufficient/)
  tradeBeer(s,beerQuote(s,false,1))
  assert.equal(beerListing(s),null)
  assert.throws(()=>tradeBeer(s,buy),/changed/)
  tradeBeer(s,beerQuote(s,true,1))
  assert.equal(s.beer.units,2)
  assert.equal(s.neighbor.beer.units,1)
  listBeer(s,2,10,1800)
  s.vitals.stamina=6000
  drinkBeer(s,1)
  assert.equal(beerListing(s),null)
  assert.equal(s.beer.units,1)
  listBeer(s,1,10,1800)
  advance(s,1800)
  assert.equal(beerListing(s),null)
  balanced(s)
})

function wallet(){
  const ledger={cost:3n,units:1n,wheat:6n,rev:1n,deadline:0n,active:true,playing:true,vendor:0}
  const c={
    Village:{
      beerRules:()=>[ledger.cost,12n,12n,1800n,ledger.rev],
      nextDrink:()=>ledger.deadline,
      staminaVersion:()=>5n,routineClock:()=>[0n,0n,0n],
      vitalityRules:()=>[vitalityDefaults.map(BigInt),1n],
      vitals:()=>[7000n,7500n,false,0n,0n,1n],
      satietyClock:()=>[true,2000n,20n,10000n,90n]
    },
    Genesis:{active:()=>ledger.active,checkOpen:k=>assert.equal(k,4)},
    Homestead:{canPlay:()=>ledger.playing},
    NpcBoard:{requireService:(...args)=>{assert.deepEqual(args,[1,7,0,{blockTag:42}]);ledger.vendor++}},
    Farm:{balanceOf:(who,id,at)=>{
      assert.deepEqual(at,{blockTag:42})
      assert.equal(who,'owner')
      assert.ok([6100,4000].includes(id))
      return id===6100?ledger.units:ledger.wheat
    }}
  }
  return {c,ledger,account:'owner',provider:{getBlockNumber:()=>42}}
}
test('live brew and drink are single actions with pre-signature checks at a common block',async()=>{
  const ctx=wallet(),m=ctx.ledger,terms=await readBeer(ctx.c,'owner',{blockTag:42})
  const brew=await beerPlan(ctx,terms,'brew',2)
  assert.equal(m.vendor,1)
  assert.deepEqual(brew.steps,[{target:'Village',method:'brew',args:[2n,1n]}])
  await assert.rejects(beerPlan(ctx,terms,'drinkBeer'),/hotbar/)
  ctx.heldItem=()=>6100
  const drink=await beerPlan(ctx,terms,'drinkBeer')
  assert.deepEqual(drink.steps,[{target:'Village',method:'drinkBeer',args:[1n]}])
  assert.equal(m.vendor,1)
  ctx.heldItem=()=>4000
  await assert.rejects(drink.validate(),/hotbar/)
  ctx.heldItem=()=>6100
  m.deadline=9999999999n
  await assert.rejects(drink.validate(),/Ready/)
  m.deadline=0n
  m.units=0n
  await assert.rejects(drink.validate(),/No Wheat Beer/)
  m.wheat=5n
  await assert.rejects(brew.validate(),/wheat/)
  m.wheat=60n
  m.active=false
  await assert.rejects(brew.validate(),/Equip/)
  m.active=true
  m.playing=false
  await assert.rejects(drink.validate(),/Equip/)
  m.playing=true
  m.cost=1n
  await assert.rejects(brew.validate(),/recipe/)
  m.cost=3n
  m.rev=2n
  await assert.rejects(brew.validate(),/recipe/)
  await assert.rejects(drink.validate(),/recipe/)
  const a={Village:'v',Monetary:'m'}
  assert.ok(validPlan(a,brew.steps))
  assert.ok(validPlan(a,drink.steps))
  assert.equal(validPlan(a,[...brew.steps,...drink.steps]),false)
  for(const [method,args] of [['brew',[101n,1n]],['brew',[0n,1n]],['brew',[1n,0n]],
    ['drinkBeer',[1n,1n]],['drinkBeer',[1n<<64n]],['eat',[6100n,1n,1n]]])
    assert.equal(validPlan(a,[{target:'Village',method,args}]),false)
})
test('older rounds hide the recipe without hiding network errors or accepting invalid settings',async()=>{
  assert.equal(await readBeer({}),null)
  const {c,ledger}=wallet()
  ledger.cost=101n
  await assert.rejects(readBeer(c),/recipe/)
  c.Village.beerRules=()=>{throw Object.assign(Error(),{code:'CALL_EXCEPTION'})}
  assert.equal(await readBeer(c),null)
  c.Village.beerRules=()=>{throw Error('Offline')}
  await assert.rejects(readBeer(c),/Offline/)
})
test('Studio overrides are raster only and live beer traits never query an official price',async()=>{
  const key='Farm/1/6100'
  const record={topic:'final',key,id:'final:'+key,value:[{key,id:6100,revision:2,generation:1,collection:'Farm',image:'data:image/png;base64,aGk='}]}
  assert.equal(composeDesign([card],null,[record]).rows[0].image,record.value[0].image)
  record.value[0].image='data:image/svg+xml;base64,aGk='
  assert.equal(composeDesign([card],null,[record]).rows[0].image,card.image)
  const state={blockTag:42,beer:practiceBeer([5,18,12,600])}
  assert.equal(albumOwns(card,state),false)
  state.beer.units=2n
  assert.equal(albumOwns(card,state),true)
  for(const c of [undefined,{}]){
    const traits=new Map(await albumTraits(card,assert.fail,{state,c}))
    assert.equal(traits.get('Recipe'),'5 × Wheat')
    assert.equal(traits.get('Drink cooldown'),'10 min')
  }
})
