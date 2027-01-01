import test from 'node:test'
import assert from 'node:assert/strict'
import {createMarket,updateMarket,defaultPlan,advance as close,mealQuote,purchaseMeal,revenue} from '../game/monetary.mjs'
import {activeMeal,feedPercent,mealGoods,relief,recovery} from '../game/tavern.mjs'
import {createPractice,act,advance,setPracticeTools,practiceTools,rules} from '../game/practice.mjs'
import {fillQuote} from '../game/field.mjs'
import {readDish,menuSnapshot,bindMonetary} from '../game/commodity.mjs'
import {mealPlan} from '../game/market.mjs'
import {validPlan} from '../game/actions.mjs'

const cent=10n**16n,wei=n=>BigInt(Math.round(n*100))*cent
const account='0x'+'1'.repeat(40)
const a={Monetary:'0x'+'2'.repeat(40),Farm:'0x'+'3'.repeat(40),Seed:'0x'+'4'.repeat(40),Genesis:'0x'+'5'.repeat(40)}
function wallet(){
  const market=createMarket()
  const session={market,allow:0n,until:0n,playing:true}
  const c={
    Homestead:{canPlay:()=>session.playing},
    Seed:{balanceOf:()=>wei(2000),allowance:()=>session.allow},
    Genesis:{active:()=>true,checkOpen:()=>{}},
    NpcBoard:{requireService:(npc,category,action)=>assert.deepEqual([npc,category,action],[1,7,0])},
    Village:{
      meal(id){
        const [u,b,t,r]=market.menu[id]
        return [u.map(BigInt),b.map(BigInt),BigInt(t),BigInt(r),BigInt(market.revisions[id])]
      },
      effects:()=>[[0n,0n,0n,0n],session.until,0n],
      quoteMeal(id){
        const q=mealQuote(market,id)
        if(q.price==null)throw Error('Unavailable')
        return [wei(q.cost),wei(q.price)]
      }
    }
  }
  return {c,a,account,session,provider:{getBlockNumber:()=>99}}
}

test('All 5 dishes consume only pooled stock, credit each curve and route only the service to fiscal revenue',()=>{
  for(let id=0;id<5;id++){
    const s=createPractice(),m=s.market
    s.seed=200
    const q=mealQuote(m,id,0),before=structuredClone(m)
    const meal=purchaseMeal(s,q,10)
    assert.equal(s.seed,Math.round((200-q.price)*100)/100)
    assert.equal(m.unallocated,Math.ceil(q.parts.reduce((a,b)=>a+b)/10)/100)
    assert.deepEqual([m.mealsSold,m.mealCost,m.mealSales],[1,q.cost,q.price])
    const until=10+[1,2,6,3,3][id]*3600
    assert.equal(meal.until,until)
    assert.ok(activeMeal(meal,until-1))
    assert.equal(activeMeal(meal,until),null)
    for(const [i,good] of mealGoods.entries()){
      const p=m.pools[good],initial=before.pools[good]
      assert.equal(p.stock,initial.stock-q.units[i])
      assert.equal(Math.round((p.reserve-initial.reserve)*100),q.parts[i])
      assert.equal(p.bought,0)
    }
    assert.equal(s.eggs+s.wheat,0)
    const next=mealQuote(m,0,until-1)
    assert.throws(()=>purchaseMeal(s,next,until-1),/active/)
    purchaseMeal(s,next,until)
    assert.equal(s.meal.id,0)
  }
})

test('Insufficient SEED, stale terms, expired quotes, missing management and half-stock checks fail before any settlement',()=>{
  const s=createPractice(),m=s.market
  const q=mealQuote(m,0,0)
  assert.deepEqual([q.cost,q.price],[4.01,4.42])
  assert.throws(()=>purchaseMeal(s,q,1),/need/)
  s.seed=200
  assert.throws(()=>purchaseMeal(s,q,121),/changed/)
  s.canPlay=false
  assert.throws(()=>purchaseMeal(s,q,0),/Equip/)
  s.canPlay=true
  const plan=defaultPlan()
  plan.menu[0][1][0]=2600
  updateMarket(m,plan)
  assert.throws(()=>purchaseMeal(s,q,1),/changed/)
  m.pools[6000].stock=221
  const before=structuredClone(m),blocked=mealQuote(m,4,1)
  assert.equal(blocked.price,undefined)
  assert.throws(()=>purchaseMeal(s,blocked,1))
  assert.deepEqual(m,before)
  m.pools[6000].stock=222
  assert.ok(mealQuote(m,4,1).price>0)
  assert.equal(s.seed,200)
})

test('Meal changes do not rewrite an active effect, fast-forward does not expire it, and wear remains fractional',()=>{
  const s=createPractice()
  s.seed=200
  purchaseMeal(s,mealQuote(s.market,4))
  const plan=defaultPlan()
  plan.menu[4][1][0]=1
  updateMarket(s.market,plan)
  advance(s,81000)
  assert.equal(s.market.season,1)
  act(s,'claim')
  act(s,'plant')
  act(s,'fillCan')
  assert.equal(s.water,rules.wellCapacity-76)
  assert.match(act(s,'water'),/18% growth/)
  assert.equal(s.tools[0],99.24) // 20% off for the meal and 5% off the remainder for energy.
  assert.equal(s.plots[0].progress,s.plots[0].duration*1800)
  assert.equal(fillQuote(10800n,{uses:3,costBps:100},7002,0n,s.meal).cost,76n)
  setPracticeTools(s,0,[0.25,100])
  advance(s,rules.reminder)
  act(s,'water')
  assert.equal(s.can,0)
  assert.deepEqual(practiceTools(s,0),[100])
  s.meal.until=1
  const level=s.water
  act(s,'fillCan')
  assert.equal(level-s.water,108)
  advance(s,rules.reminder)
  act(s,'water')
  assert.equal(s.tools[0],99.05)
})

test('Relative tame bonus uses the unrounded multiplier, caps at 100%, and expires exactly on time',()=>{
  const visit={chance:3333,tamingMultiplier:11237,percent:37.45}
  const meal={tame:1000,until:100}
  assert.equal(feedPercent(visit,meal,99),Math.floor(3333*Math.floor(11237*1.1)/10000)/100)
  assert.equal(feedPercent(visit,meal,100),visit.percent)
  assert.equal(feedPercent({...visit,chance:9999},meal,99),100)
})

test('Daily public top-ups cap separately and leave rounding and overflow in the liquidity budget',()=>{
  const m=createMarket(null,0)
  m.npc-=100
  m.livestock-=1
  m.events-=100
  revenue(m,100)
  close(m,0,1)
  assert.deepEqual([m.npc,m.livestock,m.events,m.market],[1306,400,101,77])
  const p=defaultPlan()
  p.budget=[0,10000,0]
  updateMarket(m,p)
  revenue(m,100)
  close(m,0,2)
  assert.deepEqual([m.npc,m.livestock,m.events,m.market],[1306,400,101,162])
})

test('Season affects only village demand. Spoilage uses fractional carry only with surplus after village use',()=>{
  const m=createMarket(null,0),p=m.pools[6001]
  p.stock+=100
  m.season=3
  close(m,0,1)
  assert.deepEqual([p.villageUsed,p.spoiled,p.decayCarry,p.stock-p.x],[11,2,6700,87])
  p.stock=p.x+1
  close(m,0,2)
  assert.deepEqual([p.stock,p.spoiled,p.decayCarry],[p.x,0,0])
  p.stock=p.x-10
  close(m,0,3)
  assert.equal(p.stock,p.x-10)
  for(const edit of [
    plan=>plan.menu[1][1].fill(0),plan=>plan.menu[2][0][1]=21,plan=>plan.menu[3][3]=5001,
    plan=>plan.seasonRules[4000][4]=501,plan=>plan.seasonRules[4006][0]=7999,
    plan=>plan.menu[4][1][2]=1001,plan=>plan.menu[0][2]=59,plan=>plan.budget[0]=7001
  ]){
    const plan=defaultPlan()
    edit(plan)
    assert.throws(()=>updateMarket(m,plan))
  }
})

test('Verified policy discovers a read-only village. Meal review pins the recipe and exact price, rejects any mismatched approval',async()=>{
  const child='0x'+'7'.repeat(40)
  const c={Seed:{monetary:()=>a.Monetary}}
  class Contract{
    constructor(address){this.address=address}
    game(){return a.Genesis}
    seed(){return a.Seed}
    goods(){return a.Farm}
    village(){return child}
    policy(){return a.Monetary}
  }
  await bindMonetary(c,{...a},{getBlockNumber:()=>19,getCode:()=>'0x1234'},Contract,v=>v)
  assert.equal(c.Village.address,child)
  class Unrelated extends Contract {policy(){return a.Genesis}}
  await assert.rejects(bindMonetary(c,{...a},{getBlockNumber:()=>19,getCode:()=>'0x1234'},Unrelated,v=>v),/tavern binding/)
  const ctx=wallet()
  const {menu,meal}=await menuSnapshot(ctx)
  assert.equal(meal,null)
  for(const q of menu){
    const plan=await mealPlan(ctx,q)
    const [approve,buy]=plan.steps
    assert.equal(buy.method,'buyMeal')
    assert.equal(approve.args[1],q.total)
    assert.deepEqual(buy.args.slice(0,3),[q.id,1n,q.total])
    assert.ok(validPlan(a,plan.steps,account))
    await plan.validate()
    for(const patch of [s=>s[0].args[1]+=cent,s=>s[1].args[0]=5,s=>s[1].args[1]=0n,s=>s[1].args[3]=1n,
      s=>s[1].args[2]+=1n,s=>s[0].args[0]=a.Farm,
      s=>s[0]={target:'Farm',method:'setApprovalForAll',args:[a.Monetary,true]}]){
      const copy=structuredClone(plan.steps)
      patch(copy)
      assert.equal(validPlan(a,copy,account),false)
    }
    ctx.session.allow=q.total
    await assert.rejects(plan.validate,/Permissions/)
    assert.equal((await mealPlan(ctx,q)).steps.length,1)
    ctx.session.allow=0n
    ctx.session.until=123n
    await assert.rejects(plan.validate,/active/)
    ctx.session.until=0n
    ctx.session.market.revisions[q.id]++
    await assert.rejects(plan.validate,/menu changed/)
  }
  ctx.session.market.pools[6001].stock=40
  assert.equal((await readDish(ctx.c,2)).price,undefined)
  assert.equal((await readDish(ctx.c,4)).price,36.41)
  ctx.session.market.pools[4000].stock=802
  assert.equal((await readDish(ctx.c,4)).price,undefined)
  ctx.c.Village.quoteMeal=()=>[wei(4),wei(6)]
  await assert.rejects(readDish(ctx.c,0))
})

test('Dish selection compares actual recovery, wallet budget and current prices without awarding a free meal',()=>{
  const s=createPractice(),v=s.vitals
  const menu=s.market.menu.map((_,id)=>mealQuote(s.market,id))
  const expected=[[7,3],[16,8],[68,12],[34,15],[100,20]]
  assert.deepEqual(menu.map(q=>recovery(q,v)),expected.map(()=>[0,0]))
  assert.equal(relief(menu,v),null)
  v.stamina=0
  v.satiety=0
  assert.deepEqual(menu.map(q=>recovery(q,v)),expected)
  assert.equal(relief(menu,v),null)
  v.satiety=2200
  v.stamina=2200
  assert.equal(relief(menu,v).id,1)
  assert.deepEqual(recovery(menu[4],v),[78,20])
  assert.equal(relief(menu,v,5),null)
  menu[1].price=undefined
  assert.equal(relief(menu,v).id,3)
  menu[3].price=undefined
  assert.equal(relief(menu,v).id,4)
  menu[4].price=50
  assert.equal(relief(menu,v).id,2)
  menu[4].price=2
  assert.equal(relief(menu,v).id,4)
  assert.equal(s.market.mealsSold,0)
  assert.equal(s.seed,0)
  v.satiety=9999
  v.stamina=9853
  assert.deepEqual(recovery(menu[4],v),[.01,1.47])
})

test('Bag comparison reads a single quote block and buys neither the four foods nor any wheat',async()=>{
  const {pantrySnapshot}=await import('../game/commodity.mjs')
  const {practicePantry,quote}=await import('../game/monetary.mjs')
  const player=createPractice(),at={blockTag:67}
  const original=structuredClone(player.market)
  const calls=[]
  const c={
    Village:{beerRules:t=>{assert.equal(t,at);return [3n,12n,12n,1800n,1n]},nextDrink:()=>0n},
    Farm:{balanceOf:()=>3n,balanceOfBatch:(addresses,ids,t)=>{
      assert.deepEqual(addresses,Array(4).fill(account))
      assert.deepEqual(ids,[4001,4004,4006,6001])
      assert.equal(t,at)
      return [1n,2n,3n,4n]
    }},
    Monetary:{quote:(id,buy,n,t)=>{
      assert.equal(t,at)
      assert.ok(buy)
      calls.push([id,n])
      const q=quote(player.market,id,'buy',n)
      return [wei(q.gross),wei(q.tax),wei(q.total)]
    }}
  }
  const {prices,wheat,beer}=await pantrySnapshot(c,account,at)
  assert.equal(wheat,12.16)
  assert.equal(beer.units,3n)
  const preview=practicePantry(player)
  assert.equal(preview.wheat,wheat)
  assert.deepEqual(preview.prices,prices)
  assert.deepEqual(calls,[[4001,1],[4004,1],[4006,1],[6001,1],[4000,3]])
  assert.deepEqual(player.market,original)
  player.market.pools[4006].stock=1
  player.market.pools[4000].stock=3
  assert.equal(practicePantry(player).prices[2],null)
  assert.equal((await pantrySnapshot(c,account,at)).wheat,null)
})

test('Admin edits to timing, effect, servings and service price are reflected on the next review',()=>{
  const s=createPractice(), plan=defaultPlan()
  s.seed=200
  const shown=mealQuote(s.market,2,0)
  plan.menu[2]=[[0,0,0,1],[3000,0,0,0],300,500]
  updateMarket(s.market,plan)
  assert.throws(()=>purchaseMeal(s,shown,0),/changed/)
  const fresh=mealQuote(s.market,2,0)
  assert.equal(fresh.seconds,300)
  assert.deepEqual(fresh.units,[0,0,0,1])
  assert.deepEqual(fresh.buffs,[3000,0,0,0])
  assert.equal(fresh.price,Math.ceil(Math.round(fresh.cost*100)*105/100)/100)
  const active=purchaseMeal(s,fresh,1)
  assert.equal(active.until,301)
  assert.deepEqual(active.buffs,fresh.buffs)
  assert.equal(s.market.mealsSold,1)
})

test('Single-meal refill and bag guidance respect price, stock, real cooldown and current recovery caps',async()=>{
  const {menuAdvice,orderText}=await import('../game/tavern.mjs')
  const s=createPractice(),v=s.vitals,menu=s.market.menu.map((_,i)=>mealQuote(s.market,i))
  const bag={stock:[2n,0n,0n,0n],beer:{units:1n,next:105,rules:[3,12,12,1800]}}
  assert.deepEqual(menuAdvice(menu,v,bag),{full:null,snack:''})
  v.stamina=2000;v.satiety=2500
  assert.equal(menuAdvice(menu,v,bag,100,104).full,null)
  assert.equal(menuAdvice(menu,v,bag,100,104).snack,'')
  assert.match(menuAdvice(menu,v,bag,100,105).snack,/Wheat Beer/)
  assert.equal(menuAdvice(menu,v,bag,36.4,105).full,null)
  v.stamina=9000
  assert.equal(menuAdvice(menu,v,bag,100,104).full.id,4)
  assert.match(orderText(menu[4],v),/Unused at cap · 25 satiety, 10 stamina/)
  v.stamina=10000
  assert.match(menuAdvice(menu,v,bag).snack,/Carrot/)
  v.satiety=9500
  assert.equal(menuAdvice(menu,v,bag).full.id,0)
  menu[0].price=undefined
  assert.equal(menuAdvice(menu,v,bag).full.id,1)
  assert.match(menuAdvice(menu,v,bag).snack,/fill both bars/)
  assert.equal(bag.beer.units,1n)
  assert.equal(bag.stock[0],2n)
  assert.equal(s.market.mealsSold,0)
})

test('Default Feast only charges wheat, an egg and a berry. Saved six-hour recipes retain their own terms',()=>{
  const s=createPractice(),m=s.market
  const q=mealQuote(m,4,0)
  assert.deepEqual(q.units,[3,1,0,1])
  assert.deepEqual(q.parts,[1203,1003,0,1104])
  assert.deepEqual([q.cost,q.price,q.seconds],[33.1,36.41,10800])
  s.seed=36.41
  assert.equal(purchaseMeal(s,q,0).until,10800)
  assert.equal(s.seed,0)
  assert.equal(m.unallocated,3.31)
  assert.deepEqual(mealGoods.map(id=>m.pools[id].stock),[1597,440,80,299])
  const legacy=defaultPlan()
  legacy.menu[4]=[[1,1,1,1],[2000,3000,800,2500],21600,1000]
  legacy.kitchen=[3,2,1,1]
  legacy.demandRules=[0,0]
  const restored=createMarket(legacy,0)
  assert.equal(mealQuote(restored,4,0).price,68.81)
  assert.deepEqual(restored.kitchen,[3,2,1,1])
  assert.deepEqual(restored.demandRules,[0,0])
  updateMarket(m,legacy)
  assert.equal(mealQuote(m,4,0).seconds,21600)
  assert.equal(s.meal.until,10800)
})

test('Three-hour Feast trial prices the full four wheat, two eggs and berry order, without a milk requirement',()=>{
  const s=createPractice(),m=s.market,p=defaultPlan()
  const old=mealQuote(m,4,0)
  p.menu[4][0]=[4,2,0,1]
  p.menu[4][2]=10800
  p.demandRules=[100,100]
  p.kitchen[3]=0
  updateMarket(m,p)
  s.seed=200
  m.pools[6001].stock=1
  assert.throws(()=>purchaseMeal(s,old,0),/changed/)
  const q=mealQuote(m,4,0)
  assert.deepEqual(q.units,[4,2,0,1])
  assert.deepEqual(q.parts,[1605,2010,0,1104])
  assert.equal(q.price,51.91)
  assert.equal(purchaseMeal(s,q,0).until,10800)
  assert.equal(m.unallocated,4.72)
  assert.deepEqual(mealGoods.map(id=>m.pools[id].stock),[1596,439,1,299])
})
