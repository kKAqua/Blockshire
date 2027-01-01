// Deterministic offline Genesis 13 stress test. No RPC, signer or deployment.
// Wallets, reserves, and transactions use integer hundredths of SEED.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { cropWater, productPrices, disposalFee, toolPrices } from './economy-data.mjs'
import { priorVitals, vitalsDefaults, fresh, recover, restore, exert, rawFood, sharedWallet, beerDefaults, drink } from './pilot-balance-vitals.mjs'

const cfg = JSON.parse(readFileSync(new URL('../config/genesis.dashboard.json', import.meta.url)))
const report = new URL('../../../docs/ver-004/PILOT-BALANCE.zh-CN.md', import.meta.url)
const baselineStock = [1600,400,800,240,500,80,300,824,260,135,60,90,300,110,65,80,441,80,85,80,160,60,45,55,50,50,50]
const demand = [600,250,400,200,300,100,200,500,200,100,50,75,250,100,50,50,400,75,100,80,100,60,50,50,50,50,50]
const prices = [...cfg.crops, ...productPrices].map(c => c.buyback)
const zones = ['plains', 'coast', 'highlands']
const archivedPlots = [500,800,1200,1800,2500,3400,4500,6000]
const durability = [100,100,100,1,100]
const hoe = [5,10,15,20,25,30,40,55]
const starter = [0,7,2], bags = [6,4,3]
const menu = [[0],[16],[0,17],[0,6],[0,16,17,6]]
const basket = [0,4,1,2,16,17,18], weights = [2500,1500,1000,1000,1500,1500,1000]
const sum = xs => xs.reduce((s,x) => s + x, 0)
const zeros = () => baselineStock.map(() => 0)
const rank = (xs, p = .5) => [...xs].sort((a,b) => a-b)[Math.ceil(p*xs.length)-1]
const SEED = 100
const BPS = 10000
const defaults = {
  choice:false, meals:true, beer:null, tripCost:0,
  days: 90, seed: 2312, hours: 4, n: 13, cap: 240000, limit: 1000, rate: 75, tax: 100,
  plotPrices:archivedPlots, feastUnits:[1,1,1,1], seasonTicks:81000, starterBags:bags, milkOptional:false, pairedDays:0,
  shares: [7500,1000,500,500,500], publicCaps: [1400,400,200], kitchen: 3, demandScale: 1,
  vitality: true, rules:priorVitals, sleep:.70, raw:true, shopFood:true, pantry:55, foodBudget:50, season: true, decay: true, purchase: .25, margin: 1000, quest: .5, review: Infinity, minVolume: 0, fraction: 0, maxBill: 100, publicWeights: [60,30,10]
}

function rng(s) {
  return () => (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296
}
function shuffle(xs, random) {
  for (let i=xs.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1))
    ;[xs[i],xs[j]] = [xs[j],xs[i]]
  }
  return xs
}

export function seasonRule(i) {
  if (i===0 || i===4) return [10500,8500,11000,12000,20]
  if ([6,8,9,10,12,13].includes(i)) return [10000,12500,10000,8000,200]
  if (i<16) return [10500,10000,10500,9500,100]
  if (i===16 || i===20) return [10000,9000,10000,12000,80]
  if ([17,23,25,26].includes(i)) return [10000,10500,10000,12000,300]
  if (i===18 || i===24) return [8500,8000,10500,13000,0]
  return [10000,10000,10000,10000,0]
}
const seasons = baselineStock.map((_,i) => seasonRule(i))

// surplus is AFTER public kitchen. Unmet integer demand expires every UTC day.
export function consume(surplus, population, base, multiplier, decay, carry, remainder) {
  const raw = population*base*multiplier + carry
  const village = Math.min(surplus, Math.floor(raw/7000000))
  const rot = surplus===village ? 0 : (surplus-village)*decay + remainder
  return { village, spoil: Math.floor(rot/BPS), carry: raw%7000000, remainder: (surplus-village)*BPS>rot ? rot%BPS : 0 }
}

export function quote(x, y, q, buy, taxBps) {
  if (!q || buy && q>=x) return null
  const gross = buy ? Math.ceil(y*q/(x-q)) : Math.floor(y*q/(x+q))
  const tax = Math.ceil(gross*taxBps/BPS)
  if (!buy && gross<=tax) return null
  return { gross, tax, net: buy ? gross+tax : gross-tax }
}
export function order(x, y, menuId, markup = 1000, opening = baselineStock, feastUnits=releaseDefaults.feastUnits) {
  const items=[], costs=[], units=[]
  for (const [j,i] of menu[menuId].entries()) {
    const qty=menuId===4 && feastUnits ? feastUnits[j] : 1
    if (!qty) continue
    if ((x[i]-qty)*2<opening[i]) return null
    items.push(i)
    units.push(qty)
    costs.push(quote(x[i], y[i], qty, true, 0).gross)
  }
  const cost = sum(costs)
  const fee = Math.ceil(cost*markup/BPS)
  return { items, units, costs, fee, bill: cost+fee }
}

// Counterfactual only. No fixed chance to dine. Compare a single refill at
// each decision, pricing available harvests at the net proceeds foregone.
// A visit cost represents time preference only and never changes any balance.
export const priorMenu = {seconds:[21600,21600,21600,21600,21600], effects:[2500,2000,400,1000]}
const archivedMenu = {seconds:[3600,7200,21600,10800,21600], effects:[2000,3000,800,2500]}
export const currentMenu = {seconds:[3600,7200,21600,10800,10800], effects:[2000,3000,800,2500]}
export const releaseDefaults = Object.freeze({
  plotPrices:Object.freeze([250,500,1200,1800,2500,3400,4500,6000]),
  feastUnits:Object.freeze([3,1,0,1]),plan:currentMenu,milkOptional:true,
  stockBps:100,volumeBps:100,questLimit:78,questWalletLimit:72
})

export function pickServing(w,o,x,y,stock,now,remaining,source=-1,qty=0) {
  const r=o.rules, s=w.state
  // Estimate one crop cycle per cultivated plot and hour of remaining play.
  // Value only what fits on the bars. Sleep after work makes surplus energy
  // less useful. Margin and rest assumptions never change the wallet ledger.
  const plan=o.plan
  const hours=remaining/3600, fields=w.f?.fields ?? 1
  const demand=hours*fields*(r[15]+4*r[16]+r[17])/100
  const forecast=Math.max(0,demand-hours*3600/r[2])
  const trigger=s.satiety<100*r[10] || (remaining>0 && s.stamina<100*r[8])
  if (plan && !trigger) return
  const hunger=plan ? Math.max(0,100*Math.min(r[1],o.pantry+demand*r[21]/BPS)-s.satiety)
    : s.satiety<100*r[10] ? Math.max(0,100*Math.min(r[1],o.pantry)-s.satiety) : 0
  const tired=plan ? Math.max(0,100*Math.min(r[0],r[8]+forecast)-s.stamina) : remaining>0 && s.stamina<100*r[8] ? Math.max(0,100*Math.min(r[0],o.pantry)-s.stamina) : 0
  if (!hunger && !tired) return
  const available=w.cash-55*SEED
  const budget=Math.min(o.foodBudget*SEED,available)
  const forgone=n=>(quote(x[source],y[source],qty,false,o.tax)?.net??0)-
    (quote(x[source],y[source],qty-n,false,o.tax)?.net??0)
  let best
  function compare(candidate,cost,food,energy) {
    const points=Math.min(hunger,food*100)+Math.min(tired,energy*100)
    if (points && (!best || cost/points<best.rate)) best={...candidate,rate:cost/points}
  }
  if (o.raw) for (const [food,i] of rawFood.entries()) {
    const f=r[22+2*food], e=r[23+2*food]
    const count=Math.min(100,Math.max(f?Math.ceil(hunger/(f*100)):0,e?Math.ceil(tired/(e*100)):0))
    if (!count) continue
    if (source===i && qty) {
      const n=Math.min(qty,count)
      compare({kind:'own',food,i,n},forgone(n),f*n,e*n)
    }
    if (o.shopFood && budget>0) {
      // Quote one unit or enough to meet the target in one purchase.
      for (const n of count===1 ? [1] : [1,count]) {
        const ticket=quote(x[i],y[i],n,true,o.tax)
        if (ticket && ticket.net<=budget)
          compare({kind:'shop',food,i,n,ticket},ticket.net,f*n,e*n)
      }
    }
  }
  if (o.meals && (w.meal===-1 || (plan && now>=w.until)) && available>0) {
    for (let id=0; id<menu.length; id++) {
      const ticket=order(x,y,id,o.margin,stock,o.feastUnits)
      if (!ticket || ticket.bill>Math.min(available,o.maxBill*SEED)) continue
      // A forecast of four watering uses per remaining hour at 20/100
      // SEED per use. Actual wear, water and growth are settled by work().
      const span=plan ? Math.min(remaining,plan.seconds[id])/3600 : hours
      let saving=(id===0 || id===4) ? 20*span : 0
      if (plan) {
        saving=(id===0 || id===4) ? 4*20*fields*span*plan.effects[0]/BPS : 0
        // Production value is a conservative fraction of the latest sale
        // proceeds less seed and tool costs. Never credit hypothetical SEED.
        if (id===2 || id===4) saving+=(w.marginRate??0)*span*plan.effects[2]/BPS
      }
      compare({kind:'meal',id,ticket},Math.max(0,ticket.bill-saving)+o.tripCost*SEED,
        r[30+2*id],r[31+2*id])
    }
  }
  if (o.beer && now>=(w.nextDrink??0)) {
    const [wheat,food,energy]=o.beer
    if (w.beer>0) {
      // An extra cup already paid for at the previous visit has no trip
      // surcharge. Use acquisition cost for choice, never pay it twice.
      compare({kind:'carry'},w.cupCost,food,energy)
      return best
    }
    const use=source===0 ? Math.min(qty,wheat) : 0
    const buy=wheat-use, loss=use ? forgone(use) : 0
    const ticket=buy ? quote(x[0],y[0],buy,true,o.tax) : null
    if (!buy || (ticket && ticket.net<=budget))
      compare({kind:'beer',use,buy,ticket,loss},(ticket?.net??0)+loss+o.tripCost*SEED,food,energy)
  }
  return best
}

function farm(w, z, h, o) {
  const region = zones[z], hero = cfg.characters[w.id], bonus = cfg.special[w.id]
  const first = cfg.wateringBps*(BPS+hero.firstWater+cfg.houses[h].firstWater)/BPS
  const cycles = cfg.crops.map((c,i) => {
    const tag = cfg.cropTags[i]
    const rate = BPS + hero.growth + (z===1 ? hero.coastGrowth+200 : 0) + bonus[3]/2
      + ((tag&1) ? bonus[0] : 0) + ((tag&2) ? bonus[4] : 0) + ((tag&4) ? bonus[6] : 0)
    const ticks = Math.ceil(c.baseBlocks*c[region]/10)
    const minutes = boost => Math.ceil(ticks*(BPS-first-boost)/rate)/30
    const hardy = z===2 && c[region]===8
    const storm = z===2 ? 0 : .025, cold = [.0625,0,.3][z]
    const death = hardy ? 0 : z===0 ? .08 : .03
    const loss = storm*.05+death*cold
    const yieldFactor = 1.04-storm-cold+storm*.95*.7+cold*(1-death)*(hardy ? 1.2 : z===0 ? .6 : .75)
    const fertilizer=Math.floor(cfg.fertilizerBps*(BPS+hero.fertilize+cfg.houses[h].fertilize)/BPS)
    const accelerated=[0,o.plan?.effects[2]??400].map(v=>minutes(v+fertilizer))
    return { i, accelerated, time: [minutes(0),minutes(o.plan?.effects[2]??400)], loss, yieldFactor, repeat: [6,12,13].includes(i) }
  }).filter(c => c.time[0]>0)
  const breeds = cfg.breeds.map((b,i) => b[region] && b.blocks*b[region]/300<=60*w.hours ? i : -1)
    .filter(i => i!==-1)
  const animal = o.poultry || w.k%4===0 || !breeds.length ? 0 : breeds[(w.k+z)%breeds.length]
  return { z, region, cycles, animal, bags: o.starterBags[z], fields: 1, animals: [], harvests: 0 }
}

function harvest(f, i, animal, luck, random) {
  const {z,region} = f
  const b = (animal ? cfg.breeds : cfg.crops)[i]
  const a = random(), hardy = z===2 && b[region]===8
  let death = 0, factor = 1
  if (a<.2) factor = 1.2
  else if (z<2 && a<.225) { death=.05; factor=.7 }
  else if (z===0 && a<.2875 || z===2 && a<.5) {
    death=hardy ? 0 : z===0 ? .08 : .03
    factor=hardy ? 1.2 : z===0 ? .6 : .75
  }
  if (random()<death) return -1
  return Math.floor((animal ? 1 : b.units)*factor + random()) + (!animal && luck && random()<.05 ? 1 : 0)
}

// GenesisAssets.wearTool consumes the rest of a water tool on its last
// tap. Only whole-point tools like the hoe carry a charge onto a spare.
// Total remaining points include any fresh tools bought before this crop.
export function waterToolAfterTap(points,tap) {
  const left=Math.round(points*BPS), spent=Math.round(tap*BPS)
  assert.ok(left>0 && spent>=0)
  const first=(left-1)%(100*BPS)+1
  return (left-Math.min(first,spent))/BPS
}

// Match the game in integer basis points. Zero preserves the old behavior.
export function canRequest(stock,opening,buffer) {
  return !buffer || stock*BPS < opening*(BPS+buffer)
}
export function shouldReview(buys,sells,opening,volumeBps) {
  const volume=buys+sells
  return volume*BPS>=opening*volumeBps && Math.min(buys,sells)*100>volume*30
}

// Keep the historical 25% model and its old tool replacement convention
// isolated in the archive. All new trials use the contract wear rules.
export function simulate(input={}) {
  return runModel({choice:true,beer:beerDefaults,tripCost:2,pack:true,...releaseDefaults,...input},false)
}
// Preserve the published comparisons from before the release parameters changed.
export function archived(input={}) {
  return runModel({choice:true,plan:archivedMenu,beer:beerDefaults,tripCost:2,pack:true,...input},false)
}
export function historical(input = {}) {
  return runModel(input,true)
}
function runModel(input,legacyWear,replay) {
  const o = {...defaults,...input}
  const {stockBps=0,volumeBps=0,questLimit=100,questWalletLimit=36}=o
  assert.ok(Number.isSafeInteger(questWalletLimit)&&questWalletLimit>=0&&questWalletLimit<=100)
  assert.ok(Number.isSafeInteger(questLimit)&&questLimit>=0&&questLimit<=5000)
  assert.ok(Number.isSafeInteger(stockBps)&&stockBps>=0&&stockBps<=5000)
  assert.ok(Number.isSafeInteger(volumeBps)&&volumeBps>=0&&volumeBps<=1000)
  const plots=o.plotPrices, hoePrice=o.hoePrice??toolPrices[7004]
  assert.ok(Number.isSafeInteger(hoePrice) && hoePrice>=1 && hoePrice<=1_000_000)
  const {weeklySpendBps=0, buffer=500, useGoods=false}=o.voluntary??{}
  assert.ok(Number.isInteger(weeklySpendBps) && weeklySpendBps>=0 && weeklySpendBps<=BPS)
  assert.ok(Number.isSafeInteger(buffer) && buffer>=0 && buffer<=o.cap && typeof useGoods==='boolean')
  assert.ok(Array.isArray(plots) && plots.length===8 &&
    [...plots].every(p=>Number.isInteger(p) && p>=1 && p<=1_000_000), 'Expected eight whole SEED plot prices')
  assert.ok(Number.isSafeInteger(o.seasonTicks) && o.seasonTicks>0)
  assert.ok(Array.isArray(o.starterBags) && o.starterBags.length===3 &&
    [...o.starterBags].every(n=>Number.isSafeInteger(n) && n>=0))
  if (o.feastUnits!==undefined) {
    assert.ok(Array.isArray(o.feastUnits) && o.feastUnits.length===4 &&
      [...o.feastUnits].every(n=>Number.isSafeInteger(n) && n>=0 && n<=20) && sum(o.feastUnits)>0)
  }
  assert.equal(typeof o.milkOptional,'boolean')
  assert.ok(Number.isInteger(o.pairedDays) && o.pairedDays>=0 && o.pairedDays<=o.days)
  if (o.pairedDays) assert.ok(!legacyWear && o.choice && o.plan, 'Use simulate() for paired plot trials')
  if(o.plan && !input.rules) o.rules=vitalsDefaults
  if(o.plan) assert.ok(o.choice && o.plan.effects.length===4 && o.plan.seconds.length===5 &&
    [...o.plan.seconds].every(t=>Number.isInteger(t) && t>0 && t<=86400))
  assert.equal(sum(o.publicWeights),100)
  assert.equal(sum(o.shares),10000)
  assert.ok(Number.isInteger(o.days) && Number.isInteger(o.n))
  assert.ok(o.n>=0 && o.n<=13 && o.days>=1 && o.hours>0 && o.hours<=24 && o.cap>=77000)
  if (o.hoursByWallet!==undefined) {
    assert.ok(Array.isArray(o.hoursByWallet) && o.hoursByWallet.length===o.n &&
      [...o.hoursByWallet].every(h=>Number.isFinite(h) && h>0 && h<=(o.choice?6:24) &&
        Number.isInteger(3600*h)), 'Expected one valid session duration per wallet')
  }
  const random = rng(o.seed), mealsRng = rng(o.seed^6340353), questsRng = rng(o.seed^12345678)
  const r=o.rules, naps=rng(o.seed^3430367)
  assert.ok(r.length===42 && r.every(Number.isInteger))
  assert.ok(r[40]>=0 && r[40]<=10000 && r[41]>=0 && r[41]<=r[1])
  assert.ok(o.sleep>=0 && o.sleep<=1 && o.pantry>0 && o.foodBudget>=0)
  if (o.choice) assert.ok(o.vitality && o.hours<=6 && o.tripCost>=0)
  if (o.beer) {
    const [wheat,food,energy,cooldown]=o.beer
    assert.ok(o.choice && o.beer.length===4 && o.beer.every(Number.isInteger))
    assert.ok(wheat>=1 && wheat<=100 && food>=0 && energy>=0 && food+energy>0 &&
      Math.max(food,energy)<=1000 && cooldown>=0 && cooldown<=86400)
  }
  const ids = shuffle([...cfg.races],random)
  const regions = shuffle([0,0,0,0,0,1,1,1,1,2,2,2,2], random)
  const houses = [24,12,3]
  const wallets = ids.slice(0,o.n).map((id,k) => {
    const w = {id,k,cash:0,tools:[...durability],land:0,pen:0,bridge:0,
      dates:Array(8).fill(null),hours:o.hoursByWallet?.[k]??o.hours}
    const regionRoll = random(), z = o.randomDraw ? regionRoll<.34 ? 0 : regionRoll<.67 ? 1 : 2 : regions[k]
    const weights = [70,25,5].map((n,i) => houses[i] ? n : 0)
    const t = random()*sum(weights)
    const h = t<weights[0] ? 0 : t<weights[0]+weights[1] ? 1 : 2
    houses[h]--
    w.house=h
    w.state=fresh(r)
    w.started=false
    w.f = farm(w,z,h,o)
    return w
  })
  const stock = [...baselineStock]
  if (o.berry) {
    stock[6]+=o.berry
    stock[7]-=o.berry*11/5
  }
  const x = [...stock], initial = stock.map((s,i) => s*prices[i]*SEED), y = [...initial]
  assert.equal(sum(y),73000*SEED)
  const bought=zeros(), sold=zeros(), endPause=zeros(), carry=zeros(), rot=zeros(), pending=zeros()
  const flow=zeros(), kitchen=zeros(), served=zeros(), village=zeros(), spoil=zeros()
  // Direct consumption from a harvest bypasses the market. Account separately
  // for items bought then eaten, deliveries, sold and unsold units.
  const own=zeros(), retail=zeros(), gathered=zeros(), delivered=zeros(), marketSales=zeros(), unsold=zeros(), fodder=zeros()
  let foodSpend=0, foodFees=0, retailOrders=0, hindered=0, sleepers=0, exhausted=0, hungry=0, sleepy=0
  let passive=0,offline=0,manual=0
  let labor=0, tiredWork=0, vigorWork=0, natural=0, sleeping=0, gainFood=0, gainMeal=0
  let hungryDays=0, hungryStarts=0, exhaustedStarts=0, mealSatisfaction=0, rawSatisfaction=0
  let mealsAtFull=0, brewed=0, drunk=0, ownWheat=0, boughtWheat=0, wheatSpend=0, wheatLoss=0
  let packed=0, carried=0
  let gainBeer=0, beerSatisfaction=0
  const caps = o.publicCaps.map(n => n*SEED), funds = [...caps]
  let supply = 77000*SEED, minted=0, burned=0, ops=500*SEED, reserve=1500*SEED, market=0, receipts=0
  let paid=0, margin=0, tasks=0, attempts=0, short=0, milkShort=0, berryShort=0, priceSkip=0, reserveSkip=0, orders=0, portions=0, milkLimited=0
  let watering=0, feedings=0, well=0, trades=0, alarms=0, refused=0, daysValid=0, payout=0
  let shadowQuests=1400*SEED,today=0,fullDays=0,goodsTasks=0,goodsRewards=0,minQuest=1400*SEED,taskGap=0
  const deliveries = {0:[5,20],1:[2,12],2:[2,14],4:[1,8],16:[3,30],17:[1,36]}
  const history = []
  let eventTotal=0, eventBlocked=0, retireBlocked=0, wellOver=0
  let daily=0, issued=0, cpi=null, shadow=null, totalFees=0, totalCosts=0, recycled=0
  const rows=[], close=[], menuCounts=menu.map(()=>0)
  const fertilizerInputs=zeros()
  let blockedOrders=0, fertilizerUsed=0, fertilizerPaid=0, replacements=0, toolSpend=0
  const festival=zeros(), localGoods=[0,1,2,3,4,7,8,16]
  let voluntarySpend=0, ingredientsPaid=0
  // Demand sensitivity only. Never a tax, an extra player reward, or an
  // on-chain debit. A hypothetical weekly purchase is limited by both
  // positive savings and liquid cash above the stated working buffer.
  function weeklyDemand(day) {
    if (!weeklySpendBps || day%7) return
    for (const w of wallets) {
      const available=Math.max(0,w.cash-Math.max(w.weekStart??0,buffer*SEED))
      const budget=Math.floor(available*weeklySpendBps/BPS)
      let bill=0
      if (!useGoods) {
        w.cash-=budget
        receipts+=budget
        bill=budget
      } else {
        // Compare the same spending intention with orders for surplus only.
        // A flexible menu buys one local ingredient per serving. Principal
        // goes to that pool, markup goes to the treasury. No double count
        // in public meals, consumption or ordinary player meal statistics.
        for (let j=0;j<localGoods.length && bill<budget;j++) {
          const i=localGoods[(day+j+w.k)%localGoods.length]
          let lo=0,hi=Math.max(0,x[i]-stock[i])
          const ticket=n=>{
            const price=quote(x[i],y[i],n,true,0).gross
            return {price,cost:price+Math.ceil(price*o.margin/BPS)}
          }
          while(lo<hi){
            const mid=Math.ceil((lo+hi)/2)
            if(ticket(mid).cost<=budget-bill) lo=mid
            else hi=mid-1
          }
          if(!lo)continue
          const {price,cost}=ticket(lo)
          x[i]-=lo; y[i]+=price; festival[i]+=lo
          bill+=cost; w.cash-=cost; receipts+=cost-price; ingredientsPaid+=price
        }
      }
      voluntarySpend+=bill
      w.weekStart=w.cash
    }
  }

  function spend(w,cost) {
    if (w.cash<cost) return false
    w.cash-=cost
    receipts+=cost
    totalCosts+=cost
    return true
  }
  function gear(w,k,cost) {
    if (w.tools[k]+1e-7>=cost) return true
    if (!spend(w,toolPrices[7002+k]*SEED)) return false
    replacements++; toolSpend+=toolPrices[7002+k]*SEED
    w.tools[k]=durability[k]+(legacyWear?0:w.tools[k])
    return true
  }
  // Stress only. Assume offers are available. Complete one fresh-goods
  // delivery per wallet, before selling the outstanding units. As accepted
  // tasks complete immediately there are no carried reservations in this test.
  function deliver(w,i,q) {
    const terms=deliveries[i]
    if (!terms || w.delivered || q<terms[0]) return 0
    if (!canRequest(x[i],stock[i],stockBps)) {blockedOrders++;return 0}
    const [units,ceiling]=terms
    const spot=quote(x[i],y[i],units,true,o.tax)
    if (!spot) return 0
    const seven=sum(history.map(h=>h[i]))+(7-history.length)*prices[i]*SEED*1e6
    const prize=Math.min(ceiling*SEED,spot.net,Math.floor(seven*units/7e6))
    if (!prize || today+prize>questLimit*SEED || prize>questWalletLimit*SEED) return 0
    w.delivered=true
    if (funds[0]<prize) { refused++; return 0 }
    w.reward=prize
    today+=prize
    goodsRewards+=prize
    goodsTasks++
    tasks+=prize
    funds[0]-=prize
    w.cash+=prize
    return units
  }
  function trade(w,i,q,buy=false) {
    if (!buy) {
      gathered[i]+=q
      if (o.deliver) {
        const due=deliver(w,i,q)
        delivered[i]+=due
        q-=due
      }
      if (o.choice && q) q-=choose(w,i,q)
      else if (o.vitality && o.raw && q && w.state.satiety<r[10]*100) {
        const food=rawFood.indexOf(i)
        if (food>=0 && r[22+2*food]) {
          const n=Math.min(q,Math.ceil((Math.min(o.pantry,r[1])*100-w.state.satiety)/(r[22+2*food]*100)))
          if (n>0) {
            const net=restore(w.state,food,n,r)
            rawSatisfaction+=net.satiety
            gainFood+=net.stamina
            own[i]+=n
            q-=n
          }
        }
      }
      if (q===0) return true
    }
    const t = quote(x[i],y[i],q,buy,o.tax)
    if (!t || buy && w.cash<t.net) {
      if (!buy) unsold[i]+=q
      return false
    }
    if (!buy) marketSales[i]+=q
    const d = buy ? -1 : 1
    w.cash+=t.net*d
    receipts+=t.tax
    totalFees+=t.tax
    y[i]-=d*t.gross
    x[i]+=d*q
    flow[i]+=d*q
    if (buy) bought[i]+=q
    else sold[i]+=q
    trades++
    return true
  }
  // Separate RNG stream. No automatic replacement if the preferred dish is missing.
  function breakfast(w) {
    const p = mealsRng(), id = Math.floor(mealsRng()*menu.length)
    if (p>=o.purchase || w.cash<=55*SEED) return -1
    attempts++
    const ticket = order(x,y,id,o.margin,stock,o.feastUnits)
    if (!ticket) {
      short++
      const missing=i=>menu[id].includes(i) &&
        (x[i]-(id===4 && o.feastUnits?o.feastUnits[menu[id].indexOf(i)]:1))*2<stock[i]
      if (missing(6)) berryShort++
      if (missing(17)) milkShort++
      return -1
    }
    if (ticket.bill>o.maxBill*SEED) { priceSkip++; return -1 }
    if (w.cash<55*SEED+ticket.bill) { reserveSkip++; return -1 }
    return serve(w,id,ticket)
  }
  function serve(w,id,ticket) {
    ticket.items.forEach((i,j) => {
      x[i]-=ticket.units[j]
      y[i]+=ticket.costs[j]
      served[i]+=ticket.units[j]
    })
    w.cash-=ticket.bill
    receipts+=ticket.fee
    margin+=ticket.fee
    paid+=ticket.bill
    orders++
    menuCounts[id]++
    if(o.plan) w.until=w.now+o.plan.seconds[id]
    if (o.vitality) {
      w.started=true
      if (w.state.stamina===100*r[0]) mealsAtFull++
      const net=restore(w.state,4+id,1,r)
      gainMeal+=net.stamina
      mealSatisfaction+=net.satiety
    }
    return id
  }
  function pantry(w) {
    if (!o.raw || !o.shopFood || w.state.satiety>=100*r[10]) return
    const budget=Math.min(w.cash-55*SEED,o.foodBudget*SEED)
    if (budget<=0) return
    const need=Math.min(r[1],o.pantry)*100-w.state.satiety
    let best
    for (let food=0;food<rawFood.length;food++) {
      const i=rawFood[food], satiety=r[22+food*2]*100
      if (!satiety) continue
      const count=Math.min(100,x[i]-1,Math.ceil(need/satiety))
      if (count<=0) continue
      const ticket=quote(x[i],y[i],count,true,o.tax)
      if (!ticket || ticket.net>budget) continue
      const cost=ticket.net/Math.min(need,satiety*count)
      if (!best || cost<best.cost) best={i,food,count,ticket,cost}
    }
    if (!best) return
    const {i,food,count,ticket}=best
    eatPurchase(w,i,food,count,ticket)
  }
  function eatPurchase(w,i,food,count,ticket) {
    assert.ok(trade(w,i,count,true))
    const net=restore(w.state,food,count,r)
    rawSatisfaction+=net.satiety
    gainFood+=net.stamina
    foodSpend+=ticket.net
    foodFees+=ticket.tax
    retailOrders++
    retail[i]+=count
  }
  function choose(w,source,qty) {
    const decision=pickServing(w,o,x,y,stock,w.now,w.end-w.now,source,qty)
    if (!decision) return 0
    w.started=true
    const {kind,food,i,n,ticket}=decision
    if (kind==='meal') {
      attempts++
      w.meal=serve(w,decision.id,ticket)
      // Optional one-cup pantry refill while visiting the tavern. Buy
      // only with an hour left and sufficient cash after the actual bill.
      if (o.pack && o.beer && w.end-w.now>=3600 && !w.beer) {
        const units=o.beer[0], cost=quote(x[0],y[0],units,true,o.tax)
        if (cost && cost.net<=Math.min(o.foodBudget*SEED,w.cash-55*SEED)) {
          assert.ok(trade(w,0,units,true))
          boughtWheat+=units
          wheatSpend+=cost.net
          w.cupCost=cost.net
          w.beer=1
          brewed++
          packed++
        }
      }
    } else if (kind==='own') {
      const net=restore(w.state,food,n,r)
      rawSatisfaction+=net.satiety
      gainFood+=net.stamina
      own[i]+=n
      return n
    } else if (kind==='shop') {
      eatPurchase(w,i,food,n,ticket)
    } else if (kind==='beer') {
      const {use,buy,loss}=decision
      if (buy) {
        assert.ok(trade(w,0,buy,true))
        boughtWheat+=buy
        wheatSpend+=ticket.net
      }
      ownWheat+=use
      wheatLoss+=loss
      // Brew into the wallet, then burn one at its own timestamp. Do not
      // credit the tavern, consume a meal slot or mint any SEED.
      w.beer=(w.beer??0)+1
      brewed++
    }
    if (kind==='carry' || kind==='beer') {
      if (kind==='carry') carried++
      const net=drink(w,w.now,o.beer,r)
      assert.ok(net)
      drunk++
      beerSatisfaction+=net.satiety
      gainBeer+=net.stamina
      return decision.use??0
    }
    return 0
  }
  function laborCost(w,id) {
    if (w.state.stamina<100*r[8]) tiredWork++
    if (w.state.stamina>=100*r[7]) vigorWork++
    labor++
    w.started=true
    const before=w.state.satiety
    assert.ok(exert(w.state,id,r))
    manual+=before-w.state.satiety
  }
  function work(w,day,pairSeed) {
    const f=w.f, duration=w.hours*60, before=well
    w.meal=o.choice ? -1 : breakfast(w)
    if (o.choice) {
      w.now=(day-1)*86400
      w.end=w.now+duration*60
      choose(w)
    }
    const wear = w.id===10 ? .8 : 1
    const spirited=()=>o.vitality && w.state.stamina>=r[7]*100 ? (1-r[11]/BPS) : 1
    const applies=(id,elapsed)=> (w.meal===id || w.meal===4) && (o.plan ? w.now<w.until : elapsed<360)
    const effects=o.plan?.effects??priorMenu.effects
    const wearFactor = elapsed => wear*(applies(0,elapsed) ? 1-effects[0]/BPS : 1)
    const waterFactor = elapsed => applies(1,elapsed) ? 1-effects[1]/BPS : 1
    let busy=0, active=false
    // Keep the original market ordering across plots. Apportion one wall-clock
    // session across their work, rather than recovering once per parallel plot.
    const grazing=f.animals.length ? 1 : 0
    const segment=duration*60/(f.fields+grazing)
    let cursor=0
    const advance=until=>{
      const now=Math.max(cursor,Math.floor(until))
      if (w.started) {
        const food=w.state.satiety
        natural+=recover(w.state,now-cursor,false,w.house,r)
        passive+=food-w.state.satiety
      }
      cursor=now
      if (o.choice) w.now=(day-1)*86400+now
    }
    let projected=0
    for (let l=0; l<f.fields; l++) {
      const draw=pairSeed===undefined ? random : rng(Math.imul(pairSeed^(l*65537),0x9e3779b1))
      let left=duration, next=null, success=false
      while (left>0) {
        const elapsed = duration-left, boost = +applies(2,elapsed)
        let best=next, high=0
        if (!next && f.bags) best=f.cycles.find(c => c.i===starter[f.z])
        else if (!next) for (const option of f.cycles) {
          const {i,time,repeat,loss,yieldFactor} = option, c=cfg.crops[i]
          const length=time[boost]*(repeat ? 2.25 : 1)
          if (length>left+1e-6 || w.cash<c.seedCost*SEED) continue
          const net=y[i]/x[i]/SEED*(1-o.tax/BPS)
          const profit=(c.units*yieldFactor*net-1)*(repeat ? 2-loss : 1)-c.seedCost
          const score=profit/length*(.65+.7*draw())
          if (score>high) { best=option; high=score }
        }
        // Optional use only if an otherwise idle plot can finish a profitable
        // single harvest before logout. Compare actual egg/milk order totals.
        let input=null
        if (o.useFertilizer && !best && !f.bags && w.cash>=5*SEED) {
          const recipes=[[16,2],[17,1]].map(([id,n])=>({id,n,cost:quote(x[id],y[id],n,true,o.tax)?.net}))
            .filter(t=>t.cost>0).sort((a,b)=>a.cost-b.cost)
          const meal=recipes[0]
          if(meal)for (const option of f.cycles) {
            const {i,time,accelerated,repeat,yieldFactor}=option,c=cfg.crops[i]
            if (repeat||time[boost]<=left||accelerated[boost]>left||accelerated[boost]<=0)continue
            const bill=c.seedCost*SEED+meal.cost
            if(w.cash<bill)continue
            const net=(quote(x[i],y[i],c.units,false,o.tax)?.net??0)*yieldFactor-bill-SEED
            const score=net/accelerated[boost]
            if(score>high){best=option; high=score; input=meal}
          }
        }
        if (!best) break
        const i=best.i, time=input?best.accelerated[boost]:best.time[boost]*(next ? 1.25 : 1)
        if (time>left+1e-6) break
        let cost=4*wearFactor(elapsed)
        // Reserve enough wear if the meal expires during this cycle.
        if (o.vitality && (o.plan ? w.now+time*segment/duration>=w.until :
            elapsed<360 && elapsed+time>360)) cost=4*wear
        // The fourth tap only requires a positive remainder. Keep a spare
        // when the current can could break in the first three taps.
        const canNeed=legacyWear ? cost : 3*cost/4+1/BPS
        const sickleWear=legacyWear && !o.vitality ? wear : 1
        if (!gear(w,0,canNeed) || !gear(w,4,sickleWear)) break
        if (input) {
          if(w.cash<input.cost+cfg.crops[i].seedCost*SEED || !trade(w,input.id,input.n,true))break
          fertilizerInputs[input.id]+=input.n; fertilizerUsed++; fertilizerPaid+=input.cost
        }
        if (!next) {
          if (f.bags) f.bags--
          else if (!spend(w,cfg.crops[i].seedCost*SEED)) break
        }
        let water=0
        if (o.vitality && !next) laborCost(w,0)
        let used=0
        for (let a=0;a<4;a++) {
          if (o.vitality) advance(segment*(l+(elapsed+time*a/4)/duration))
          const tap=o.vitality ? spirited()*wearFactor(elapsed+time*a/4) : cost/4
          if (legacyWear) used+=tap
          else w.tools[0]=waterToolAfterTap(w.tools[0],tap)
          if(o.plan) water+=waterFactor(elapsed)
          if(o.vitality) laborCost(w,1)
        }
        if (o.vitality) {
          advance(segment*(l+(elapsed+time)/duration))
          laborCost(w,2)
        }
        watering+=4
        well+=cropWater[i]*36*(o.plan ? water : 4*waterFactor(elapsed))
        if (legacyWear) w.tools[0]-=used
        w.tools[4]-=sickleWear
        left-=time
        const count=harvest(f,i,false,w.id===3,draw)
        if (count>0) {
          f.harvests++
          success=true
          active=true
          if(o.plan) projected+=Math.max(0,(quote(x[i],y[i],count,false,o.tax)?.net??0)-cfg.crops[i].seedCost*SEED-100)
          trade(w,i,count)
        }
        next=!next && count>0 && best.repeat ? best : null
      }
      if (o.vitality) advance(segment*(l+1))
      if (success) busy++
    }
    const animalDraw=pairSeed===undefined ? random : rng(Math.imul(pairSeed^0x15a723,0x9e3779b1))
    const i=f.animal, sp=cfg.breeds[i], fd=sp.food, cycle=sp.blocks*sp[f.region]/300
    const rounds=Math.min(6,Math.floor(duration/cycle))
    for (let j=0; j<rounds && f.animals.length; j++) {
      const n=f.animals.length
      const a=quote(x[fd],y[fd],n*sp.amount,true,o.tax), e=quote(x[16+i],y[16+i],n,false,o.tax)
      const tap=spirited()*wearFactor(j*cycle)
      if (!a || !e || e.net<=a.net || w.cash<a.net+5*SEED || !gear(w,1,legacyWear ? tap : 1/BPS)) break
      if (!trade(w,fd,n*sp.amount,true)) break
      fodder[fd]+=n*sp.amount
      if (o.vitality) {
        advance(segment*(f.fields+j/rounds))
        laborCost(w,4)
        for (let animal=0;animal<n;animal++) laborCost(w,3)
      }
      feedings++
      well+=162*waterFactor(j*cycle)
      w.tools[1]=legacyWear ? w.tools[1]-tap : waterToolAfterTap(w.tools[1],tap)
      let prod=0
      for (let k=n-1; k>=0; k--) {
        const num=harvest(f,i,true,false,animalDraw)
        if (num<0) {
          f.animals.splice(k,1)
          spend(w,Math.min(disposalFee(sp.cost)*SEED,w.cash))
        } else prod+=num
      }
      if (prod) {
        trade(w,16+i,prod)
        active=true
      }
    }
    if (o.vitality) {
      advance(duration*60)
      if (w.state.satiety<100*r[10]) hungryDays++
      if (o.choice) choose(w)
      else pantry(w)
    }
    if(o.plan) w.marginRate=projected/w.hours
    if (well-before > 10800+duration*30) wellOver++
    return {busy,active}
  }
  function build(w,day) {
    const f=w.f, i=f.animal, sp=cfg.breeds[i], fd=sp.food
    const useHoe=need=>need-(o.vitality && w.state.stamina>=100*r[7] ? Math.floor(need*r[11]/BPS) : 0)
    const charge=(c,heavy=false) => {
      if (w.cash<(c+55)*SEED) return false
      if (o.vitality && heavy) {
        if (w.state.stamina<100*r[9]) {
          if (w.blockedOn!==day) { hindered++; w.blockedOn=day }
          w.defer=true
          return false
        }
        laborCost(w,5)
      }
      return spend(w,c*SEED)
    }
    const firstWear=useHoe(hoe[0])
    if (f.fields===1 && charge(plots[0],true)) {
      w.dates[0]=day
      f.fields++
      w.tools[2]-=firstWear
      w.land=day
    }
    if (f.fields>=2 && !f.animals.length && !o.noAnimals && charge((w.pen ? 0 : 120)+sp.cost,!w.pen)) {
      f.animals.push(day)
      if (!w.pen) { w.pen=day; w.tools[3]-- }
    }
    if (f.animals.length && !w.bridge && f.harvests>=10 && charge(100)) w.bridge=day
    if (f.animals.length && f.animals.length<3 && y[16+i]/x[16+i]>1.4*sp.amount*y[fd]/x[fd] && charge(sp.cost)) {
      f.animals.push(day)
    }
    if (f.fields>=2 && f.fields<9) {
      const need=useHoe(hoe[f.fields-1]), cost=w.tools[2]<need ? hoePrice : 0
      if (charge(plots[f.fields-1]+cost,true)) {
        if (cost) {replacements++; toolSpend+=cost*SEED}
        if (cost) w.tools[2]=durability[2]+(legacyWear?0:w.tools[2])
        w.tools[2]-=need
        w.dates[f.fields-1]=day
        f.fields++
      }
    }
  }

  function deficit(i,day) {
    return day<=endPause[i] || x[i]*10<stock[i] || y[i]*10<initial[i] ? 0 : Math.max(0,initial[i]-y[i])
  }
  function refill(day,slot) {
    const needs=pending.map((p,i) => Math.min(p,deficit(i,day)))
    let need=sum(needs)
    if (!need) return
    const reused=Math.min(need,market)
    const mint=Math.min(Math.floor(daily*(slot+1)/4)-issued,Math.floor((need-reused)/SEED))
    assert.ok(mint>=0)
    issued+=mint
    minted+=mint*SEED
    supply+=mint*SEED
    market-=reused
    recycled+=reused
    let left=reused+mint*SEED
    for (let i=0; i<needs.length && left; i++) if (needs[i]) {
      const give=Math.floor(left*needs[i]/need)
      need-=needs[i]
      left-=give
      pending[i]-=give
      y[i]+=give
    }
    assert.equal(left,0)
  }
  function allocate() {
    const b=o.shares.map(s => Math.floor(receipts*s/BPS))
    receipts-=sum(b)
    market+=b[0]
    for (let i=0; i<3; i++) {
      const add=Math.min(caps[i]-funds[i],Math.floor(b[1]*o.publicWeights[i]/100))
      funds[i]+=add
      market-=add
    }
    market+=b[1]
    const saving=Math.min(b[2],5000*SEED-reserve)
    reserve+=saving
    market+=b[2]-saving
    ops+=b[3]
    supply-=b[4]
    burned+=b[4]
  }
  function closeDay(day,active,busy) {
    const last6=rows.slice(-6)
    const activity=Math.min(BPS,Math.floor((active+sum(last6.map(r=>r.active)))*BPS/91))
    const population=Math.max(91,busy+sum(last6.map(r=>r.busy)))
    const room=o.cap-Math.ceil(supply/SEED)
    const raw=room*o.rate*activity/1e8
    daily=Math.min(o.limit,room,Math.floor(raw))
    allocate()
    const spare=i => Math.max(0,x[i]-stock[i])
    const capacity=Math.min(active,o.kitchen,Math.floor(spare(0)/2),spare(16))
    const portion=o.milkOptional ? capacity : Math.min(capacity, spare(17))
    if (portion<capacity) milkLimited++
    portions+=portion
    const season=Math.floor(day*43200/o.seasonTicks)%4
    // Official observation uses pre-consumption close prices and seven complete days.
    if (o.deliver) {
      history.push(y.map((v,i)=>Math.floor(v*1e6/x[i])))
      if (history.length>7) history.shift()
    }
    const sample=basket.map(i => Math.floor(y[i]*1e6/x[i]))
    let valid=true
    for (let i=0; i<x.length; i++) {
      const alarming=bought[i]+sold[i]>=Math.max(o.minVolume,Math.ceil(stock[i]*o.fraction)) && shouldReview(bought[i],sold[i],stock[i],volumeBps)
      if (alarming) { alarms++; endPause[i]=day+o.review }
      bought[i]=sold[i]=0
      if (basket.includes(i) && (endPause[i]>=day || x[i]*10<stock[i] || y[i]*10<initial[i])) valid=false
      const meal=i===0 ? 2*portion : i===16 ? portion : i===17 ? Math.min(portion,spare(17)) : 0
      x[i]-=meal
      kitchen[i]+=meal
      const rule=seasons[i]
      const use=consume(spare(i),population,Math.round(demand[i]*o.demandScale),o.season ? rule[season] : BPS,
        o.decay ? rule[4] : 0,carry[i],rot[i])
      carry[i]=use.carry
      rot[i]=use.remainder
      village[i]+=use.village
      spoil[i]+=use.spoil
      x[i]-=use.village+use.spoil
      pending[i]=Math.min(deficit(i,day),Math.floor(initial[i]*.15))
      assert.equal(stock[i]+flow[i]-kitchen[i]-served[i]-festival[i]-village[i]-spoil[i],x[i])
      assert.ok(x[i]>0 && y[i]>0 && pending[i]>=0)
    }
    close.push({sample,valid})
    if (close.length>7) close.shift()
    cpi=null
    shadow=null
    if (close.length===7 && close.every(r=>r.valid)) {
      const index=sum(basket.map((i,j) => {
        const average=Math.floor(sum(close.map(r=>r.sample[j]))/7)
        return Math.floor(weights[j]*average/(prices[i]*SEED*1e6))
      }))
      if (index>0) {
        cpi=index/100
        shadow=Math.min(room,o.limit,Math.floor(raw*Math.floor(Math.sqrt(1e12/index))/BPS))
        daysValid++
      }
    }
  }

  // A paired replay uses fresh accounting arrays. Never mutate the main
  // simulation's balances or let its diagnostic trades count as real sales.
  if (replay) return pairedPlots(o,replay,work,x,y)
  const snapshots=o.pairedDays ? Array.from({length:o.n},()=>[]) : null
  for (let day=1; day<=o.days; day++) {
    let active=0,busy=0,retired=0
    today=0
    const breedsSold=new Set()
    if (o.events) {
      if (funds[2]>=20*SEED) { funds[2]-=20*SEED; eventTotal+=20*SEED }
      else eventBlocked++
    }
    issued=0
    shuffle(wallets,random)
    for (let slot=0; slot<4; slot++) {
      refill(day,slot)
      for (let k=slot; k<wallets.length; k+=4) {
        const w=wallets[k], f=w.f
        const original=f.animals.length
        f.animals=f.animals.filter(b=>day-b<140)
        if (original!==f.animals.length) spend(w,Math.min(w.cash,(original-f.animals.length)*disposalFee(cfg.breeds[f.animal].cost)*SEED))
        w.delivered=false
        w.reward=0
        if (o.vitality && day>1 && w.started) {
          const food=w.state.satiety
          const gain=recover(w.state,(24-w.hours)*3600,w.asleep,w.house,r)
          passive+=food-w.state.satiety
          offline+=food-w.state.satiety
          if (w.asleep) { sleepers++; sleeping+=gain }
          else natural+=gain
          if (w.state.stamina<100*r[9]) exhaustedStarts++
          if (w.state.satiety<100*r[10]) hungryStarts++
          if (w.defer) {
            w.defer=false
            build(w,day)
          }
        }
        if (snapshots) snapshots[w.k][day]={
          x:x.slice(),y:y.slice(),state:{...w.state},animals:f.animals.slice(),
          marginRate:w.marginRate,beer:w.beer,cupCost:w.cupCost,nextDrink:w.nextDrink
        }
        const session=work(w,day)
        busy+=session.busy
        if (session.active) active++
        if (questsRng()<o.quest && session.busy) {
          if (today+6*SEED<=questLimit*SEED && w.reward+6*SEED<=questWalletLimit*SEED && funds[0]>=6*SEED) {
            today+=6*SEED
            funds[0]-=6*SEED
            tasks+=6*SEED
            w.cash+=6*SEED
          } else if (today+6*SEED<=questLimit*SEED && w.reward+6*SEED<=questWalletLimit*SEED) refused++
        }
        if (o.retire && f.animals.length && day-f.animals[0]>=14 && !breedsSold.has(f.animal) && breedsSold.size<3) {
          const age=day-f.animals[0]
          const bid=Math.floor(cfg.breeds[f.animal].cost*(140-age)/280)*SEED
          if (bid && retired+bid<=120*SEED) {
            if (funds[1]>=bid) {
              f.animals.shift()
              breedsSold.add(f.animal)
              retired+=bid
              payout+=bid
              funds[1]-=bid
              w.cash+=bid
            } else retireBlocked++
          }
        }
        build(w,day)
        if (o.vitality) {
          if (w.state.stamina<100*r[9]) exhausted++
          if (w.state.stamina<100*r[8]) sleepy++
          if (w.state.satiety<100*r[10]) hungry++
          w.asleep=naps()<o.sleep && w.state.stamina<100*r[0] && day<o.days
        }
      }
    }
    for (let i=0;i<stock.length;i++) {
      assert.equal(gathered[i],delivered[i]+own[i]+marketSales[i]+unsold[i]+(i===0?ownWheat:0))
      assert.equal(retail[i]+fodder[i]+fertilizerInputs[i]+(i===0?boughtWheat:0),marketSales[i]-flow[i])
    }
    if (o.beer) {
      assert.equal(ownWheat+boughtWheat,brewed*o.beer[0])
      assert.equal(brewed-drunk,sum(wallets.map(w=>w.beer??0)))
    }
    if (o.vitality) assert.ok(wallets.every(({state:s,tools})=>
      Number.isInteger(s.carry) && s.carry>=0 && s.carry<3600 &&
      Number.isInteger(s.stamina) && s.stamina>=0 && s.stamina<=100*r[0] &&
      Number.isInteger(s.satiety) && s.satiety>=0 && s.satiety<=100*r[1] &&
      tools.every(n=>n>=-1e-7)))
    assert.equal(sum(wallets.map(w=>w.state.satiety)),wallets.length*100*r[1]+mealSatisfaction+rawSatisfaction+beerSatisfaction-manual-passive)
    assert.ok(today<=questLimit*SEED)
    minQuest=Math.min(minQuest,funds[0])
    if (questLimit && today>=questLimit*95) fullDays++
    weeklyDemand(day)
    // Additional cash-only counterfactual: under this same income, could
    // NPCs have reserved the entire daily allowance even on days with fewer offers?
    const reserved=Math.min(questLimit*SEED,shadowQuests)
    if (reserved<questLimit*SEED) taskGap++
    shadowQuests=Math.min(caps[0],shadowQuests-reserved+
      Math.floor(Math.floor(receipts*o.shares[1]/BPS)*o.publicWeights[0]/100))
    const quota=daily
    closeDay(day,active,busy)
    const cash=sum(wallets.map(w=>w.cash))
    const liquidity=sum(y)
    assert.ok(wallets.every(w=>w.cash>=0) && reserve<=5000*SEED && market>=0 && issued<=quota)
    assert.ok(funds.every((v,i)=>v>=0 && v<=caps[i]))
    assert.equal(attempts,orders+priceSkip+reserveSkip+short)
    assert.equal(cash+eventTotal+liquidity+sum(funds)+reserve+ops+market+receipts,supply)
    assert.equal(77000*SEED+minted-burned,supply)
    assert.ok(supply<=o.cap*SEED)
    const ratios=y.map((amount,i)=>amount/(x[i]*prices[i]))
    // Diagnostic level only. Outstanding alerts prevent valid CPI but do not erase spot prices.
    const ref=sum(basket.map((i,j)=>weights[j]*ratios[i]))/BPS
    const progress=key=>wallets.length ? rank(wallets.map(w=>w[key] || day+1)) : null
    rows.push({
      blockedOrders, fertilizerUsed, fertilizerPaid:fertilizerPaid/SEED, replacements, toolSpend:toolSpend/SEED,
      voluntarySpend:voluntarySpend/SEED,ingredientsPaid:ingredientsPaid/SEED,festivalUnits:sum(festival),
      packed,carried,onHand:brewed-drunk,wheat:x[0],eggs:x[16],berries:x[6],mealsAtFull,brewed,drunk,ownWheat,boughtWheat,wheatSpend:wheatSpend/SEED,wheatLoss:wheatLoss/SEED,
      gainBeer:gainBeer/100,beerSatisfaction:beerSatisfaction/100,
      passive:passive/100,offline:offline/100,manual:manual/100,
      direct:sum(own),boughtFood:sum(retail),foodSpend:foodSpend/SEED,foodFees:foodFees/SEED,retailOrders,
      consumed:sum(own)+sum(retail),eaten:rawFood.map(i=>own[i]+retail[i]),hindered,sleepers,exhausted,hungry,sleepy,
      labor,tiredWork,vigorWork,natural:natural/100,sleeping:sleeping/100,gainFood:gainFood/100,gainMeal:gainMeal/100,
      hungryDays,hungryStarts,exhaustedStarts,mealSatisfaction:mealSatisfaction/100,rawSatisfaction:rawSatisfaction/100,
      day,active,busy,issued,quota,nextQuota:daily,cpi,shadow,daysValid,ref,
      goodsTasks,goodsRewards:goodsRewards/SEED,taskGap,fullDays,minQuest:minQuest/SEED,goodsUsed:sum(served),soldByDish:[...menuCounts],
      retireBlocked,payout:payout/SEED,eventBlocked,events:eventTotal/SEED,wellOver,
      plots:sum(wallets.map(w=>w.f.fields)),land:progress('land'),pen:progress('pen'),bridge:progress('bridge'),
      cash:cash/SEED,liquidity:liquidity/SEED,supply:supply/SEED,minted:minted/SEED,burned:burned/SEED,
      recycled:recycled/SEED,receipts:receipts/SEED,reserve:reserve/SEED,market:market/SEED,ops:ops/SEED,
      funds:funds.map(f=>f/SEED),tasks:tasks/SEED,refused,attempts,short,milkShort,berryShort,priceSkip,reserveSkip,orders,paid:paid/SEED,margin:margin/SEED,
      portion:portions,milkLimited,village:sum(village),spoil:sum(spoil),alerts:alarms,paused:endPause.filter(v=>v>=day).length,
      minimum:Math.min(...ratios),trades,watering,feedings,well,fees:totalFees/SEED,costs:totalCosts/SEED,
      milk:x[17],milkPrice:ratios[17],dayValid:cpi!==null
    })
  }
  const users=wallets.map(({id,k,hours,tools,dates,cash,bridge,pen,f})=>
    ({id,k,hours,tools,dates,cash,bridge,pen,fields:f.fields,region:f.z,harvests:f.harvests}))
  // Public pool summaries use whole SEED units like rows; raw y and
  // initial retain hundredths for exact reconciliation.
  const pools=x.map((units,i)=>({
    id:i<16?4000+i:6000+i-16,stock:units,reserve:y[i]/SEED,
    openingStock:stock[i],openingReserve:initial[i]/SEED,paused:endPause[i]>=o.days,
    festival:festival[i],gathered:gathered[i],spoil:spoil[i],village:village[i],kitchen:kitchen[i],served:served[i]
  }))
  const delta=snapshots ? runModel({...o,deliver:false},false,{wallets,snapshots}) : []
  return {festival,fertilizerInputs,gathered,delivered,own,retail,fodder,marketSales,unsold,rows,last:rows.at(-1),x,y,flow,served,kitchen,village,spoil,menuCounts,initial,stock,prices,demand,users,pools,delta}
}

// Measure n versus n-1 plots after the actual unlock, with no further
// expansion, free seeds or task payouts. Each day both branches face the
// same observed pre-session pools and livestock and have working capital.
// Beer and unused everyday tool wear are carried at cost. The caller
// compares cumulative extra earnings (seq, hundredths) to expansion costs.
function pairedPlots(o,{wallets,snapshots},work,x,y) {
  const delta=[]
  const equity=w=>w.cash+(w.beer||0)*(w.cupCost||0)+
    [0,1,4].reduce((total,k)=>total+w.tools[k]*toolPrices[7002+k]*SEED/durability[k],0)
  for (const base of wallets) {
    const {id,hours,house,k}=base, days=snapshots[k]
    for (const [index,start] of base.dates.entries()) {
      if (!start || start+o.pairedDays>o.days) continue
      const n=index+2, initial=days[start+1]
      const run=fields=>{
        const w={id,k,hours,house,started:true,state:{...initial.state},tools:[...durability],
          f:{...base.f,fields,bags:0,harvests:0},beer:initial.beer,cupCost:initial.cupCost,
          nextDrink:initial.nextDrink,marginRate:initial.marginRate}
        const shocks=rng((o.seed^0x426b284b)+id*5537+start*5467)
        const naps=rng((o.seed^0x2ba34137)+id*955331+start*9823)
        let net=0
        return Array.from({length:o.pairedDays},(_,j)=>{
          const day=start+j+1, snap=days[day]
          for(let i=0;i<x.length;i++) {x[i]=snap.x[i]; y[i]=snap.y[i]}
          w.f.animals=snap.animals.slice()
          if(j) recover(w.state,(24-hours)*3600,naps()<o.sleep,house,o.rules)
          w.cash=5000*SEED
          const before=equity(w)
          work(w,day,Math.floor(shocks()*4294967296))
          net+=equity(w)-before
          return net
        })
      }
      const lower=run(n-1), upper=run(n)
      delta.push({id,h:hours,z:base.f.z,n,day:start,
        b:lower.at(-1)/SEED/o.pairedDays,a:upper.at(-1)/SEED/o.pairedDays,
        seq:upper.map((value,j)=>Math.round(value-lower[j]))})
    }
  }
  return delta
}

// Paired seeds, one set of fiscal rules and a single cash account per wallet.
// More demanding cases are separated from the normal production forecast.
export function menuSuite() {
  const cases=[
    ['现行',{},360],
    ['旧菜单，同策略',{plan:priorMenu,rules:priorVitals},360],
    ['面包 10／4',{rules:vitalsDefaults.with(30,10).with(31,4)}],
    ['胡萝卜 5／0',{rules:vitalsDefaults.with(22,5)}],
    ['无路程成本',{tripCost:0}],
    ['到店折价 5',{tripCost:5}],
    ['仅按需酿酒',{pack:false}],
    ['不酿酒',{beer:null}],
    ['无酒馆，仅生食',{meals:false,beer:null}],
    ['无生食',{raw:false}],
    ['不养动物',{noAnimals:true}],
    ['每天两小时',{hours:2}],
    ['每天六小时',{hours:6}],
    ['不睡眠',{sleep:0}],
    ['高村需',{demandScale:1.5}],
    ['高公共支出',{quest:1,events:true,retire:true,deliver:true},360]
  ]
  return cases.map(([label,scenario,days=90])=>[label,Array.from({length:24},(_,j)=>
    archived({...scenario,seed:2312+7919*j,days}).rows.filter(row=>checkpoints.includes(row.day)))])
}
export function suite() {
  return {live:menuSuite(),...historySuite()}
}

const checkpoints=[7,14,30,60,90,180,360]
const scenarios = [
  ['取消餐点季节损耗',{season:false,decay:false,purchase:0}],
  ['不主动睡眠',{sleep:0}],
  ['每天主动睡眠',{sleep:1}],
  ['不买生食',{shopFood:false}],
  ['只吃酒馆菜',{raw:false}],
  ['不睡且不吃',{sleep:0,raw:false,purchase:0}],
  ['只睡不吃',{sleep:1,raw:false,purchase:0}],
  ['生食预算 25',{foodBudget:25}],
  ['生食预算 100',{foodBudget:100}],
  ['无人点单',{purchase:0}],
  ['点单意愿 50%',{purchase:.5}],
  ['服务费 5%',{margin:500}],
  ['购餐意愿 10%',{purchase:.10}],
  ['不计自然损耗',{decay:false}],
  ['不计季节波动',{season:false}],
  ['无村需与厨房',{demandScale:0,kitchen:0}],
  ['村需 × 1.5',{demandScale:1.5}],
  ['村需减半',{demandScale:.5}],
  ['仅养鸡',{poultry:true}],
  ['高意愿高预算',{purchase:1,maxBill:300}],
  ['随机地形',{randomDraw:true}],
  ['七人经营',{n:7}],
  ['每日 2 小时',{hours:2}],
  ['每日 8 小时',{hours:8}],
  ['发行率 1%',{rate:100}],
  ['发行率 0.5%',{rate:50}],
  ['交易税 0.5%',{tax:50}],
  ['交易税 2%',{tax:200}],
  ['公共支出压力',{quest:1,events:true,retire:true,deliver:true}],
  ['次日复核放行',{review:1}],
  ['原开池深度',{berry:-80}],
  ['无人经营',{n:0}]
]
const longScenarios = [
  ...[25,100,200].map(value=>['按时消耗 '+value,{rules:priorVitals.with(40,value)}]),
  ...[5000,7500,9000].map(value=>['饱腹消耗 '+value/100+'%',{rules:priorVitals.with(21,value)}]),
  ['总量 ≥ 25',{minVolume:25}],
  ['总量 ≥ 50',{minVolume:50}],
  ['总量 ≥ 开池 5%',{fraction:.05}],
  ['总量 ≥ 开池 10%',{fraction:.10}],
  ['总量 ≥ 开池 15%',{fraction:.15}],
  ['市场 77%',{shares:[7700,1000,500,300,500]}],
  ['市场 80%',{shares:[8000,1000,500,250,250]}],
  ['市场 82%',{shares:[8200,1000,200,300,300]}],
  ['草莓 220、甘蔗 1,000',{berry:-80}],
  ['草莓 380、甘蔗 648',{berry:80}],
  ...[[70,20,10],[60,30,10],[55,35,10],[55,30,15]].map(publicWeights=>[
    publicWeights.join('/'),{quest:1,events:true,retire:true,deliver:true,publicWeights}
  ])
]
// Keep the original 25%-intent forecasts comparable. These paired runs
// explore alternatives and never feed into the historical fiscal baseline.
export function diningSuite() {
  return [
    ['仅原料',{meals:false}],
    ['料理 · 无自然消耗',{rules:priorVitals.with(40,0)}],
    ['料理 · 无酿酒',{}],
    ['料理＋酿酒 · 饱腹 8',{beer:beerDefaults.with(1,8)}],
    ['料理＋酿酒 · 饱腹 10',{beer:beerDefaults.with(1,10)}],
    ['料理＋酿酒 · 饱腹 12',{beer:beerDefaults}],
    ['到店不便 · 无酿酒',{tripCost:20}],
    ['到店不便 · 有酿酒',{beer:beerDefaults,tripCost:20}]
  ].map(([label,options])=>[label,Array.from({length:24},(_,j)=>
    historical({choice:true,days:90,seed:2312+7919*j,...options}).last)])
}
export function historySuite() {
  const paths = (options,count) => Array.from({length:count}, (_,j) => {
    const run=historical({...options,seed:2312+7919*j})
    return run.rows.filter(r=>checkpoints.includes(r.day))
  })
  const base=paths({days:360},100)
  const stress=scenarios.map(([label,o])=>[label,paths(o,o.n===0?1:24).map(rows=>rows.at(-1))])
  const late=longScenarios.map(([label,o])=>[label,paths({...o,days:360},16).map(rows=>rows.filter(r=>r.day===90 || r.day===360))])
  const previous=paths({days:360,rules:priorVitals.with(40,0)},100)
  return {base,stress,late,previous,dining:diningSuite()}
}

export function starterSales(i,opening=baselineStock[i]) {
  const z=starter.indexOf(i), units=cfg.crops[i].units
  let x=opening,y=x*prices[i]*SEED,first,last,bundle=0
  for (let round=0;round<bags[z];round++) {
    for (let seat=1;seat<=13;seat++) {
      const t=quote(x,y,units,false,defaults.tax)
      x+=units
      y-=t.gross
      if (!round && seat===1) first=t.net
      if (!round && seat===13) last=t.net
      if (seat===13) bundle+=t.net
    }
  }
  return [first/SEED,last/SEED,bundle/SEED]
}

// A stand-alone ledger replay on a COPY of day 60. This intentionally never
// enters historical(), suite(), the shadow price, or any calibration path.
export function optionalLedger({prizes=8,timeout=true}={}) {
  assert.ok(Number.isInteger(prizes) && prizes>=0 && prizes<=13)
  const {users,x,y,last}=historical({days:60,seed:2312})
  const cents=n=>Math.round(n*SEED)
  const wallets=users.sort((a,b)=>b.cash-a.cash)
  const cash=()=>sum(wallets.map(w=>w.cash))
  const before=cash(),poolBefore=sum(y)
  let receipts=0,escrow=0
  const pay=(w,amount)=>{
    assert.ok(w.cash>=amount && amount>=0)
    w.cash-=amount
  }
  const charge=(w,amount)=>{pay(w,amount);receipts+=amount}
  // The first hammer alone cannot cover the second pen, even after wear discounts.
  assert.ok(wallets[0].pen && wallets[0].bridge)
  const pen=800*SEED,hammer=toolPrices[7005]*SEED,rename=100*SEED
  charge(wallets[0],pen+hammer)
  charge(wallets[1],rename)
  // Assume the sole available wish stock is a donation of ordinary wheat
  // seed. It is paid for once, moves to escrow and cannot refill any pool.
  const unit=cfg.crops[0].seedCost*SEED
  const donation=unit*prizes
  charge(wallets[2],donation)
  const seeds=wallets.map(()=>0)
  const eligible=wallets.length,stake=5*SEED
  for (let i=0;i<prizes;i++) {
    pay(wallets[i],stake)
    escrow+=stake
  }
  const pending=escrow
  assert.equal(cash()+escrow+receipts,before)
  const refunded=timeout && prizes ? stake : 0
  const winners=prizes-(refunded ? 1 : 0)
  if (refunded) wallets[winners].cash+=refunded
  const settled=winners*stake
  receipts+=settled
  escrow-=settled+refunded
  assert.equal(escrow,0)
  let p2p=0,fees=0
  for (let i=0;i<winners;i++) seeds[i]++
  for (let i=0;i<winners;i++) {
    const buyer=(i+1)%eligible
    const fee=Math.ceil(unit*200/BPS)
    assert.ok(seeds[i]>0 && buyer!==i)
    pay(wallets[buyer],unit)
    wallets[i].cash+=unit-fee
    seeds[i]--
    seeds[buyer]++
    receipts+=fee
    fees+=fee
    p2p+=unit
  }
  const stockLeft=prizes-winners
  assert.equal(sum(seeds)+stockLeft,prizes)
  // Assume one tier-one encounter in each region. A scout itself costs
  // no SEED. A feed consumes the entire recipe whatever the taming result.
  let taxes=0,principal=0
  const feeds=starter.map((i,z)=>{
    const w=wallets.find(w=>w.region===z && w.bridge && w.harvests>=10-2*z)
    const units=5
    const sale=quote(x[i],y[i],units,true,defaults.tax)
    assert.ok(w && sale && x[i]>units)
    pay(w,sale.net)
    x[i]-=units
    y[i]+=sale.gross
    receipts+=sale.tax
    taxes+=sale.tax
    principal+=sale.gross
    return sale.net
  })
  assert.equal(sum(y)-poolBefore,principal)
  assert.equal(before-cash(),receipts+principal)
  assert.equal(receipts,pen+hammer+rename+donation+settled+fees+taxes)
  // End-of-day allocation, not a same-transaction subsidy or a mint.
  const carry=cents(last.receipts)
  const b=defaults.shares.map(weight=>Math.floor((receipts+carry)*weight/BPS))
  const publicTopup=sum(defaults.publicWeights.map((weight,i)=>
    Math.min(Math.floor(b[1]*weight/100),defaults.publicCaps[i]*SEED-cents(last.funds[i]))))
  const reserveTopup=Math.min(b[2],5000*SEED-cents(last.reserve))
  const deferred=b[0]+b[1]-publicTopup+b[2]-reserveTopup
  const remainder=receipts+carry-sum(b)
  assert.equal(receipts+carry,deferred+publicTopup+reserveTopup+b[3]+b[4]+remainder)
  return {before,after:cash(),pen,hammer,rename,donation,eligible,pending,settled,refunded,winners,stockLeft,
    noStock:eligible-prizes,p2p,fees,feeds,principal,taxes,receipts,carry,deferred,publicTopup,reserveTopup,
    ops:b[3],burn:b[4],remainder}
}

function supplementalReport() {
  const a=optionalLedger()
  const peak=Math.max(...historical({days:30,seed:2312}).users.map(w=>w.cash))
  const money=n=>format(n/SEED,2)
  return [
    '## 独立复核其他收支',
    '首条路径第 30 日最高钱包余额为 '+money(peak)+' SEED，仍不足以支付开第二栏和补换锤子的 880 SEED。取同一条路径第 60 日的 13 个钱包和商品池，复制账本核算一个游戏月内的一组指定交易。假设均已激活超过 27,000 刻，具备经营和许愿资格。开第二栏前允许人物在小屋休息至满体力。仅检查钱和物的去向，不估算发生频率，不改动上表。下表金额为 SEED。',
    table(['条件','玩家合计净支出','财政收入','其他去向'],[
      ['1 次付费改名',money(a.rename),money(a.rename),'首命名免费，已命名角色才付费'],
      ['开第 2 栏',money(a.pen+a.hammer),money(a.pen+a.hammer),'栏位 800，首把锤耐久不足，另买一把 80'],
      ['捐入 8 袋小麦种子',money(a.donation),money(a.donation),'先按商店价采购，捐入奖池本身不收费'],
      ['许愿 13 人各请求一次',money(a.settled),money(a.settled),'仅 8 件可用，锁款 '+money(a.pending)+'，超时退 '+money(a.refunded)+'，余 1 件'],
      ['转售 7 袋种子',money(a.fees),money(a.fees),'成交 '+money(a.p2p)+'，卖家净收 '+money(a.p2p-a.fees)],
      ['3 次首档投喂',money(sum(a.feeds)),money(a.taxes),'食材本金 '+money(a.principal)+' 回商品池'],
      ['合计',money(a.before-a.after),money(a.receipts),'先扣托管，结算后才确认收入']
    ]),
    '许愿每人选择 5 档，按仅有这批库存、全部请求先于出奖的情景计算。5 人无库存不付款，7 人获奖后各按 5 枚转售给另一玩家，逐笔扣 2%。三地各假设一只首档来访，买入小麦、甘蔗、土豆各 5 份，含税依次为 '+a.feeds.map(money).join('、')+'。通路已修好，侦察不收费。投喂失败照样消耗，不假设宠物回购、抽卡收入或驯服收益。',
    '钱包合计由 '+money(a.before)+' 降至 '+money(a.after)+'。按日结时余额不再变动试算，加未分尾差 '+money(a.carry)+'，公共分账已满，超额回流后市场待拨 '+money(a.deferred)+'，战略与运营各 '+money(a.ops)+'，销毁 '+money(a.burn)+'，结转 '+money(a.remainder)+'。待拨资金需等合格缺口才能入池，演算不额外发行。'
  ].join('\n\n')
}

const format=(n,digits=0)=>n.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits})
const med=(g,key,p=.5)=>rank(g.map(row=>row[key]),p)
const fmt=(g,k,d=0)=>format(med(g,k),d)
const total=(g,k)=>sum(g.map(r=>r[k]))
const line=cells=>'| '+cells.join(' | ')+' |'
const table=(heading,rows)=>[line(heading),line(heading.map((_,i)=>i?'---:':'---')),...rows.map(line)].join('\n')
// Independent planning check. Freeze an opening snapshot before comparing
// baskets. Quote the meal first, then price the actual personal ingredients
// against the resulting reserves. One simultaneous drink respects cooldown.
export function refillBasket(state,{includeFeast=true,canDrink=true,canDine=true,feastUnits}={}) {
  const r=vitalsDefaults
  const target=[r[1]*100-state.satiety,r[0]*100-state.stamina]
  const candidates=[]
  for(let id=includeFeast?4:3;id>=-1;id--) {
    if(!canDine && id>=0) continue
    const x=baselineStock.slice(), y=x.map((n,i)=>n*prices[i]*SEED)
    const ticket=id<0 ? {bill:0,items:[]} : order(x,y,id,1000,baselineStock,feastUnits)
    ticket.items.forEach((i,j)=>{x[i]-=ticket.units[j]; y[i]+=ticket.costs[j]})
    const food=id<0 ? 0 : r[30+2*id]*100, energy=id<0 ? 0 : r[31+2*id]*100
    let best=Infinity
    const raw=[0,0,0,0]
    for (let beer=0;beer<=Number(canDrink);beer++) {
      const wheat=beer ? quote(x[0],y[0],beerDefaults[0],true,defaults.tax).net : 0
      function visit(k,bill,hunger,fatigue) {
        if (bill>=best) return
        if(hunger<=0 && fatigue<=0) {
          best=bill
          candidates.push({id,beer,raw:raw.slice(),bill})
          return
        }
        if(k===raw.length) return
        const i=rawFood[k], f=100*r[22+2*k], e=100*r[23+2*k]
        const max=Math.max(0,f?Math.ceil(hunger/f):0,e?Math.ceil(fatigue/e):0)
        // The last good must cover the entire remaining gap.
        for(let n=k===3?max:0;n<=max;n++) {
          const cost=n?quote(x[i],y[i],n,true,defaults.tax).net:0
          if (bill+cost>=best) break
          raw[k]=n
          visit(k+1,bill+cost,hunger-n*f,fatigue-n*e)
        }
        raw[k]=0
      }
      visit(0,wheat+ticket.bill,target[0]-food-100*beer*beerDefaults[1],target[1]-energy-100*beer*beerDefaults[2])
    }
  }
  return candidates.sort((a,b)=>a.bill-b.bill)[0]
}

export function menuReport(live) {
  const [now,old,tested,carrot]=live.map(([,paths])=>group(paths,90))
  const count=live.reduce((n,[,paths])=>n+paths.length,0)
  const days=live.reduce((n,[,paths])=>n+paths.length*paths[0].at(-1).day,0)
  const dishes=(g,k)=>sum(g.map(r=>r.soldByDish[k]))
  const share=(g,k)=>format(dishes(g,k)*100/total(g,'orders'),1)+'%'
  const cornShare=g=>format(sum(g.map(row=>row.eaten[1]))*100/total(g,'consumed'),1)+'%'
  const scenarios=live.map(([label,paths])=>[label,group(paths,90)])
  const pair=live.filter(([,paths])=>paths[0].at(-1).day===360)
  const money=keys=>table(['菜单','UTC 日',...keys.map(([label])=>label)],
    pair.flatMap(([label,paths])=>[90,360].map(day=>{
      const g=group(paths,day)
      return [label,day,...keys.map(([,k])=>fmt(g,k))]
    })))
  const stats=pair.flatMap(([label,paths])=>[90,360].map(day=>{
    const g=group(paths,day)
    const blocked=k=>g.filter(r=>r[k]>0).length
    return [label,day,...[0,1,2].map(i=>format(rank(g.map(r=>r.funds[i])))),
      ...['refused','retireBlocked','eventBlocked','daysValid','wellOver'].map(blocked)]
  }))
  const names=['面包','煎蛋','牛奶面包','莓果派','盛宴']
  const raw=['胡萝卜','玉米','草莓','牛奶']
  const describe=b=>[b.id>=0?names[b.id]:'',b.beer?'啤酒':'',...b.raw.map((n,i)=>n?n+' 份'+raw[i]:'')].filter(Boolean).join(' + ')
  const stable=group(live[0][1],360)
  const summary=keys=>scenarios.map(([label,g])=>[label,...keys.map(k=>fmt(g,k))])
  const pct=(g,b,k)=>format(100*(total(g,k)/total(b,k)-1),1)+'%'
  const initial=baselineStock.map((x,i)=>x*prices[i]*SEED)
  return [
    '## 本轮 · 酒馆菜单、生食与小麦啤酒',
    '**建议采用短效面包和分工明确的正餐。** 在相同的劳动和补给决策下，付费餐中的面包占比从旧菜单的 '+share(old,0)+' 降至 '+share(now,0)+'。若面包仍提供 10 饱腹、4 体力，其余保持新版，则占 '+share(tested,0)+'。选用 7 饱腹、3 体力，并将效果缩到 1 小时，让玩家可在后续劳动需要时再点正餐。',
    '这是离线情境测算，不能推断真实成交。每组 13 个独立钱包，各管理 1 座农场。每个情景复用 24 个种子，合计 '+format(count)+' 条新路径、'+format(days)+' 个经济结算日。默认每天经营 4 小时、70% 概率睡眠，每现实小时扣 0.50 饱腹至 20 点为止。每次专程到店的时间折价取 2 SEED，仅用于比较选择，不实际扣款。旧版固定点餐概率及 100 组历史基线单列在附录。',
    table(['料理','开池价 SEED','饱腹','体力','持续小时','重点效果'],names.map((name,id)=>[
      name,format(order(baselineStock,initial,id,1000,baselineStock,defaults.feastUnits).bill/SEED,2),...vitalsDefaults.slice(30+id*2,32+id*2),archivedMenu.seconds[id]/3600,
      ['浇水工具磨损 −20%','取井水 −30%','首浇进度 +8 个百分点','驯服概率相对 +25%','四种同时生效'][id]
    ])),
    '沿用动态原料成本与 10% 加价。每种原料用后至少保留开池量的一半。核销一份背包食物不再从池里扣一次。饮用每杯恢复 12／12，钱包共享 30 分钟冷却，点餐和饮酒互不重置。',
    '### 90 日补给选择',
    '每行合计 24 条路径。每位玩家可以不进食或在同一天多次补给，但每次点餐必须等上一次效果完全结束。直接食用按原料件数统计。饥饿人日在收工、最后一次补给及开地等动作后统计。',
    table(['情景',...names,'付费餐','生食','饮酒','饥饿人日'],scenarios.map(([label,g])=>
      [label,...names.map((_,k)=>format(dishes(g,k))),...['orders','consumed','drunk','hungry'].map(k=>format(total(g,k)))])),
    '现行组合相对旧菜单，付费餐份数变化 '+pct(now,old,'orders')+'，总餐费变化 '+pct(now,old,'paid')+'，直接食用变化 '+pct(now,old,'consumed')+'。现行餐费 '+format(total(now,'paid'),2)+' SEED 中，只有 '+format(total(now,'margin'),2)+' 是服务费，其余按原料回到对应市场。生食四类依次为 '+raw.map((v,i)=>v+' '+format(sum(now.map(r=>r.eaten[i])))).join('、')+'。',
    '在新菜单基础上，仅把胡萝卜从 5 饱腹调至 6，体力仍为 0。按上述 90 日直接食用总件数计算，玉米占比从 '+cornShare(carrot)+' 变为 '+cornShare(now)+'，地块中位数从 '+fmt(carrot,'plots')+' 变为 '+fmt(now,'plots')+'。草莓与牛奶按原值参与生食和高档配方。旧菜单对照保留原版 5 饱腹的胡萝卜。',
    '酿酒共用自产小麦 '+format(total(now,'ownWheat'))+' 份、购入小麦 '+format(total(now,'boughtWheat'))+' 份。共酿 '+format(total(now,'brewed'))+' 杯，其中顺路预备 '+format(total(now,'packed'))+' 杯。喝掉 '+format(total(now,'drunk'))+' 杯，其中 '+format(total(now,'carried'))+' 杯来自随身备货，期末背包还剩 '+format(total(now,'onHand'))+' 杯。玩家间转售与官方回购均未纳入此处。',
    '付费餐增加后，90 日地块中位数由 '+fmt(old,'plots')+' 变为 '+fmt(now,'plots')+'，13 个钱包余款中位数由 '+fmt(old,'cash')+' 降到 '+fmt(now,'cash')+' SEED。公共厨房只用超出开池库存的部分，供应中位数由 '+fmt(old,'portion')+' 份降到 '+fmt(now,'portion')+' 份。餐费上升也会挤压工具预算。建议观察新手剩余现金、玉米占比和公共厨房用量，保留免费睡眠和廉价生食。',
    '### 一次补满值多少钱',
    '另测同一钱包管理 1、2、3 座满开农场，依次加入平原、海岸和高地，各 9 块小麦田。从双满出发、晴天、备足工具物资，按四小时内可收完的茬次排程。第 30 分钟完成当刻劳动后停一次，比较立即补满两条状态的最低开池成本。允许零或一道菜、零或一杯啤酒、任意数量和组合的四类生食。先结算餐点，再按余池报价买材料。按当前状态估算，没有额外收取路费，不加入日常销量。',
    table(['农场','操作数','剩余饱腹','剩余体力','最省组合','SEED','无盛宴 SEED'],[1,2,3].map(n=>{
      const r=sharedWallet(n,false,vitalsDefaults,1800)
      const s={satiety:Math.round(100*r.satiety),stamina:Math.round(100*r.stamina)}
      const pick=refillBasket(s,{feastUnits:defaults.feastUnits})
      return [n,r.acts,format(r.satiety,2),format(r.stamina,2),describe(pick),format(pick.bill/100,2),format(refillBasket(s,{includeFeast:false}).bill/100,2)]
    })),
    '日常比价中盛宴成交 '+format(dishes(now,4))+' 份。集中劳动一次补满的目标改变了选择。若能等到下一轮饮酒或回小屋休息，结论也会变化。莓果派另有驯服用途，模拟未给宠物赋予假设收益。',
    '### 原料池、劳动与扩张',
    '以下各列分别取 24 条路径第 90 日的中位数（最近秩），不能相加核账。开池小麦 1,600、鸡蛋 441、牛奶 80、草莓 300。日常经营会生产、交易、消耗和损耗物资。地块为 13 个钱包合计，疲劳操作按劳动前的体力档位计。',
    table(['情景','小麦','鸡蛋','牛奶','草莓','地块','疲劳操作','取水','公共餐','村需','损耗'],summary(['wheat','eggs','milk','berries','plots','tiredWork','well','portion','village','spoil'])),
    '### 货币、预算与流动性',
    '开服总量 77,000 SEED，27 池共 73,000。维持上限 240,000、发行率 0.75%、日限 1,000、交易税 1%。下表为各列中位数，财务金额为 SEED。总供应由创始余额加累计发行、扣累计销毁得到。未将原料池本金记为税收。',
    money([['地块','plots'],['玩家','cash'],['池资金','liquidity'],['餐费','paid'],['服务费','margin'],['累计发行','minted'],['销毁','burned'],['总供应','supply'],['参考值','ref']]),
    '前三个金额为独立预算余额中位数。后五列计数为 24 条路径中发生过对应情况的条数。高公共支出组同时施加交货、每日委托、牲畜退养和活动支出压力，其他组没有主动触发的渠道不可据此推断充足。',
    table(['情景','UTC 日','委托余额','退养余额','活动余额','委托受阻','退养受阻','活动受阻','曾有有效 CPI','井负荷超标'],stats),
    '现行组第 360 日参考值中位数 '+fmt(stable,'ref',2)+'，期末地块中位数 '+fmt(stable,'plots')+'，餐点 '+format(total(stable,'orders'))+' 份（24 路合计）。参考值是按池末余额估算的七品价格指标。样本不足或补货暂停时不能作为政策 CPI。暂不据此调整货币发行、开启自动干预或扩充 Genesis 供应。',
    '### 模型口径与复算',
    '本轮逐次结算水壶和水桶耐久。单次浇水用尽旧工具后，下一次才使用备用工具。开地时若锄头耐久不足，先用完旧锄头，再从新锄头扣除剩余点数。镰刀每次收割或清理扣一点，第一栏消耗初始锤子。历史附录保留原有的整把换新估算，供对照复算。',
    '开工、收获、采集和收工时观察饱腹及体力。低于 30 饱腹，或仍有劳动且体力低于 30 时，按能实际补入的点数比较成本，持有的本次收成按放弃的净卖价计。用剩余小时 × 地块数估计后续茬数，将每茬一次播种、四次浇水、一次收割的需求计入目标，减去正常休息可自然恢复的体力。以 55 饱腹、30 体力作计划基准，目标不超过人物上限。',
    '报价比较预估有效期覆盖的工具节省和首浇缩时价值，后者按前一天作物毛利时率近似。模型实际结算劳动和产出，不入账假想收益。取水量和耐久以用量估算，未逐次排队等井水。模型没有单独给驯服或节水附加假想收入。优先保留 55 SEED 周转金，单餐最多花 100，单次购买生食或酿酒用麦最多花 50。默认用餐后距收工至少一小时、没有存酒且现金充足时，顺路多备一杯。随身酒按取得成本比价，不再收取到店折价。上述行为仅用于复算，不会代玩家买卖或消耗库存。',
    '每条路径从种子 2312 + 7919 × j 开始，j 从 0 至 23。决策不同可能使后续随机序列分叉。每日核对全部库存、酿造收支、饱腹守恒、独立预算和全体资金。运行目录为 contracts/ver-004。',
    '```sh\nnode --test scripts/pilot-balance.test.mjs\nnode scripts/pilot-balance.mjs --check\n```'
  ].join('\n\n')
}

function difference(g,b) {
  const change=rank(g.map((row,j)=>row.ref-b[j].ref))
  return format(Math.abs(change)<.005 ? 0 : change,2)
}
const group=(g,day)=>g.map(rows=>rows.find(row=>row.day===day))

function diningReport(older,current,dining) {
  const delta=current.map((r,j)=>r.orders-older[j].orders)
  const counts=gs=>gs.map(([name,g])=>[name,...['attempts','priceSkip','reserveSkip','short','orders'].map(k=>format(total(g,k)))])
  const pairs=dining.map(([,rows])=>rows)
  const [,noClock,noBeer,,,beer]=pairs
  const pct=(g,b,k)=>format(100*(total(g,k)/total(b,k)-1),2)+'%'
  const sumDishes=(g,i)=>sum(g.map(row=>row.soldByDish[i]))
  const perBeer=k=>format(total(beer,k)/total(beer,'drunk'),2)
  const initial=baselineStock.map((x,i)=>x*prices[i]*SEED)
  const charge=(i,n,buy)=>format(quote(baselineStock[i],initial[i],n,buy,defaults.tax).net/SEED,2)
  return [
    '## 为什么付费餐中位数相同',
    '上表的直接食用只统计钱包吃掉的原料，含自产和采购。它不含酒馆用料、公共厨房、酿酒、村庄消耗和损耗。直接食用的两组中位数相差 '+format(100*(med(current,'consumed')/med(older,'consumed')-1),1)+'%。两组付费餐中位数都是 '+fmt(current,'orders')+' 份，但逐个种子比较，'+delta.filter(n=>n>0).length+' 组增加，'+delta.filter(n=>n===0).length+' 组持平，'+delta.filter(n=>n<0).length+' 组减少。',
    table(['第 90 日 · 100 组合计','发起点单','超预算','周转金不足','缺货','成交'],counts([['无自然消耗',older],['每小时 0.50',current]])),
    '历史基线每天开工前以 25% 概率随机选菜。饿了会优先吃收成，收工仍饿则只比对原料价格。付费餐没有进入这个比价过程。付费餐总量变化 '+pct(current,older,'orders')+'，实际补入的饱腹点数变化 '+pct(current,older,'mealSatisfaction')+'。开启自然消耗后，'+format(total(current,'mealsAtFull'))+' 份付费餐在满体力时吃掉。上述数据能核对收支，不能验证真实点餐意愿。',
    '### 何时去酒馆划算',
    '按开池报价，一份面包 '+format(order(baselineStock,initial,0).bill/SEED,2)+' SEED，恢复 25 饱腹和 15 体力，六小时内水壶与水桶磨损减少 25%。买 5 根胡萝卜需 '+charge(1,5,true)+' SEED，只恢复 25 饱腹。吃自产的 5 根则放弃 '+charge(1,5,false)+' SEED 税后收入。菜单与原料价格随库存浮动，已有料理增益时无法再次点菜，背包补给仍然可用。',
    '### 按实际需求选餐与自酿啤酒',
    '**单独测试决策假设。** 每行取同一批 24 个种子，每条路径由 13 个钱包经营 90 日。每列为 24 条路径的合计，金额为 SEED。本节保留原版的生产、睡眠、价格变化和预算。结果不并入下文历史基线。',
    table(['情景','直接食用','付费餐','其中面包','餐费','饮用杯数','酿酒用麦','收工饥饿人日'],
      dining.map(([label,g])=>[label,format(total(g,'consumed')),format(total(g,'orders')),format(sumDishes(g,0)),format(total(g,'paid'),2),
        format(total(g,'drunk')),format(total(g,'ownWheat')+total(g,'boughtWheat')),format(total(g,'hungry'))])),
    '同样允许直接进食和购买料理，开启每小时 0.50 点的自然消耗，付费餐变化 '+pct(noBeer,noClock,'orders')+'。保持自然消耗，再开放每杯恢复 12 饱腹和 12 体力的自酿，付费餐变化 '+pct(beer,noBeer,'orders')+'，餐费变化 '+pct(beer,noBeer,'paid')+'，直接食用变化 '+pct(beer,noBeer,'consumed')+'。餐费含归还原料池的本金，不能全部算作财政收入。',
    '每杯小麦啤酒（FarmGoods #6100）销毁 3 份小麦，饮用销毁 1 杯，同一钱包冷却 30 分钟，与料理增益独立。按 12／12 档测得自产用麦 '+format(total(beer,'ownWheat'))+' 份，少收卖麦款 '+format(total(beer,'wheatLoss'),2)+' SEED。购入用麦 '+format(total(beer,'boughtWheat'))+' 份，含税共付 '+format(total(beer,'wheatSpend'),2)+' SEED。实际每杯平均补入 '+perBeer('beerSatisfaction')+' 饱腹、'+perBeer('gainBeer')+' 体力。模拟按需酿出后本人饮用，日末剩余零杯。玩家可存放和转售，但此处没有假设二级市场成交或官方回购。',
    '**最明显的风险是菜单选择过于集中。** 在到店没有额外时间成本的 12／12 档，面包占付费餐 '+format(100*sumDishes(beer,0)/total(beer,'orders'),2)+'%。自酿选择也随相对价格、补充量和到店成本剧烈变化。应分别观察菜品销量、到店时的状态、啤酒净库存、真实转售和饮用次数，再决定是否调整菜品。不能把这里的选择次数当成真实需求。',
    '选择规则如下。',
    '- 开工、每次有新收成和收工时，若饱腹或体力低于 30，比较本次可用的补给。每个低于阈值的项目按补至 55 的缺口计分，一点体力和一点饱腹同权。收工时可以免费睡眠或自然恢复，体力不再计价。每次只选一项，无法负担则等待。实际恢复按角色上限结算。',
    '- 比较本批收成放弃的净卖价、含税买入一份或一次补足所需原料的价格、五道料理的实时价格以及自酿用麦成本。按每个有效点的成本排序。支付时留 55 SEED 周转金，每笔购粮最多 50、点餐最多 100。每次自酿先取手头本批小麦，缺口按即时含税价采购。',
    '- 料理冷却覆盖四小时经营时段。为面包和盛宴估计剩余时段每小时四次浇水可少用约 0.20 SEED 的耐久，不发放现金。实际磨损、取水和首次浇水加成随之后的劳动结算。未给取水、首浇与驯服单独预估现金价值，可能低估其他菜。到店不便两行仅在给料理和自酿打分时加上等值 20 SEED 的假设时间成本，游戏不会扣这笔钱。'
  ].join('\n\n')
}

function vitalityReport({base,previous,stress,late}) {
  const a=group(base,90),b=group(base,360)
  const old90=group(previous,90),old360=group(previous,360)
  const unpaid=stress.filter(([label])=>[
    '不主动睡眠','每天主动睡眠','不买生食','只吃酒馆菜','不睡且不吃','只睡不吃',
    '生食预算 25','生食预算 100','每日 2 小时','每日 8 小时'
  ].includes(label))
  const appetite=label=>late.find(([title])=>title==='饱腹消耗 '+label+'%')[1]
  const rates=[[50,appetite(50)],[60,base.slice(0,16)],[75,appetite(75)],[90,appetite(90)]]
  const perDay=(runs,key,days)=>format(total(runs,key)/(runs.length*13*days),2)
  const exhaustionRate=(runs,days)=>format(total(runs,'exhausted')*100/(runs.length*13*days),2)+'%'
  const elapsedVariants=[0,25,50,100,200].map(rate=>{
    const rows=rate===0 ? previous : rate===vitalsDefaults[40] ? base : late.find(([label])=>label==='按时消耗 '+rate)[1]
    const sample=rows.slice(0,16)
    const early=group(sample,90), long=group(sample,360)
    return [format(rate/100,2),fmt(early,'plots'),fmt(early,'consumed'),fmt(early,'foodSpend'),
      format(total(early,'hungryStarts')*100/(sample.length*13*90),1)+'%',fmt(long,'exhausted'),fmt(long,'hindered'),fmt(long,'ref',2)]
  })
  const idle=[8,24,72,168].map(hours=>[hours,...[100,45,12].map(points=>{
    const state={...fresh(),satiety:points*100}
    recover(state,hours*3600,false,0)
    return format(state.satiety/100)
  })])
  const tags=['胡萝卜','玉米','草莓','牛奶']
  const shared=[1,2,3].flatMap(n=>[false,true].map(feast=>{
    const row=sharedWallet(n,feast,priorVitals)
    return [n,feast?'第 30 分钟吃盛宴':'未点餐',row.acts,format(row.firstExhaustion/60,1),row.tired,
      format(row.drawn),format(row.stamina,2),format(row.satiety,2)]
  }))
  return [
    '## 饱腹度随时间下降的影响',
    '默认每个现实小时扣 0.50 点饱腹度，时间消耗最多扣至 20 点。睡眠和离线同样计时。日常劳动仍按基础体力消耗的 60% 单独扣减，可以扣到零。首次劳动或进食前不因等待扣减，切换人物和农场不会重置计时。',
    '用相同的 100 个初始种子重跑两组。原版保留原有睡眠、劳动、食物、厨房、季节和库存机制，仅将每小时消耗设为零。两组都没有现金补助、额外农场或物价补贴。',
    table(['结算日与方案','地块','钱包 SEED','总供应','七品参考值','原料直接食用','付费餐成交','村庄消耗'],[
      ['第 90 日 · 原版',old90],['第 90 日 · 本版',a],
      ['第 360 日 · 原版',old360],['第 360 日 · 本版',b]
    ].map(([tag,rows])=>[tag,...['plots','cash','supply'].map(k=>fmt(rows,k)),fmt(rows,'ref',2),
      ...['consumed','orders','village'].map(k=>fmt(rows,k))])),
    '表中每列为独立中位数。先在同一随机种子内求本版与原版之差，再取中位数，七品参考值第 90 日变化 '+difference(a,old90)+' 点，第 360 日变化 '+difference(b,old360)+' 点。第 90、360 日分别有 '+a.filter((row,i)=>row.ref>old90[i].ref).length+'、'+b.filter((row,i)=>row.ref>old360[i].ref).length+' 条路径高于同种子的原版。额外食用会减少可卖出的余粮，改变后续库存和交易。对比时还需扣除原本就会被直接食用的部分。',
    '### 每小时扣多少合适',
    '每档取同一组 16 个种子，每条路径为 13 个钱包各经营 360 个现实日。表中各列取中位数，开工饥饿率按前 90 日所有钱包日汇总，首日按满饱腹度计。采购费仅含买入后直接食用的食材，单位为 SEED。',
    table(['点／小时','90 日地块','90 日生食量','90 日采购费','开工饥饿率','360 日精疲力尽','360 日开拓延后','360 日参考值'],elapsedVariants),
    '每小时 0.50 点相当于 10 小时消耗一根胡萝卜的饱腹度。相较不随时间消耗，前 90 日直接食用量从 '+elapsedVariants[0][2]+' 增至 '+elapsedVariants[2][2]+'，地块从 '+elapsedVariants[0][1]+' 降至 '+elapsedVariants[2][1]+'。提高到每小时 1 点时，开工饥饿率达到 '+elapsedVariants[3][4]+'。选择 0.50 点以维持食品需求，同时给新手留出开地和储蓄空间。较高的价格参考值可能源于产量减少。点餐意愿固定，无法据此推断玩家会更常光顾酒馆。',
    '### 离线一晚和数日后',
    table(['离线小时','从 100 点开始','从 45 点开始','从 12 点开始'],idle),
    '上表假定已经开始经营，离线期间没有进食或劳动。时间消耗不会将低于 20 的余额抬高，饱腹度从满值降到 20 需要 160 个现实小时。到达下限后不再累积欠账。自然恢复在低于 30 时减半，为零时暂停，跨阈值分段计时。睡眠按房型速度恢复，空腹时也有效。离线不会自动花钱或消耗背包。',
    table(['每钱包日均饱腹度变化','劳动扣减','在线时间扣减','离线时间扣减','生食补充','酒馆补充'],
      [[a,90],[b,360]].map(([g,days])=>['前 '+days+' 日',perDay(g,'manual',days),
        format((total(g,'passive')-total(g,'offline'))/(g.length*13*days),2),perDay(g,'offline',days),
        perDay(g,'rawSatisfaction',days),perDay(g,'mealSatisfaction',days)])),
    '时间扣减列按实际能扣除的部分统计。每条路径第一天从满值开始，最后一次收工截账，未计末日之后的离线时间。起始饱腹度加生食与餐点恢复，扣掉劳动和时间消耗，逐日与钱包余额核对。',
    '### 劳动时的饱腹消耗倍率',
    '按每次劳动的基础体力消耗乘以倍率，向上取整到 0.01 点。疲劳的额外体力消耗不重复扣饱腹。每档用相同的 16 个种子，每条路径前 90 日含 1,170 个钱包日，前 360 日含 4,680 个钱包日，表中列各路径的中位数。一个钱包在当天经营结束时体力低于 10，计一个精疲力尽钱包日。开拓延后按余额够但体力不足的钱包日计，次日可重试。',
    table(['消耗倍率','90 日地块','90 日生食采购费','90 日精疲力尽','360 日精疲力尽','360 日开拓延后','360 日参考值','有效 CPI 日'],rates.map(([rate,paths])=>{
      const early=group(paths,90),lateRows=group(paths,360)
      return [rate+'%',fmt(early,'plots'),fmt(early,'foodSpend'),fmt(early,'exhausted'),
        fmt(lateRows,'exhausted'),fmt(lateRows,'hindered'),fmt(lateRows,'ref',2),fmt(lateRows,'daysValid')]
    })),
    '本版选择 60%。相较初稿 75%，该档的生食采购费较低，精疲力尽的日数较少。50% 更轻松，但消耗较少。长期卖压和补池暂停仍需跟踪，不能只按参考值的高低决定。',
    '### 体力从哪里恢复',
    table(['每钱包每天平均','自然恢复','主动睡眠','生食恢复','付费餐恢复','生食补饱腹','付费餐补饱腹','精疲力尽占比'],
      [[a,90],[b,360]].map(([rows,days])=>['前 '+days+' 日',...['natural','sleeping','gainFood','gainMeal','rawSatisfaction','mealSatisfaction'].map(k=>perDay(rows,k,days)),exhaustionRate(rows,days)])),
    '按 100 条路径的所有钱包日加权。只计恢复到上限内的有效点数，睡眠期间没有额外自然回复。样本假设先点餐再工作，很多玩家此时刚睡醒，所以餐点的即时体力收益偏小。餐点仍提供 6 个现实小时的道具、井水、首浇或驯服效果。本次经营不模拟驯服收益。',
    '前 90 天每钱包每日平均吃掉 '+perDay(a,'consumed',90)+' 份生食，其中自产 '+perDay(a,'direct',90)+' 份、采购 '+perDay(a,'boughtFood',90)+' 份。平均生食采购支出 '+perDay(a,'foodSpend',90)+' SEED，含交易税 '+perDay(a,'foodFees',90)+' SEED。各品种日均食用量为'+tags.map((label,i)=>label+' '+format(sum(a.map(row=>row.eaten[i]))/(a.length*13*90),2)).join('、')+'。自产先扣委托交货，再吃当次收成，余下才出售。买入即食的货物只在交易时扣一次池库存。分项各自四舍五入。基准组按每点饱腹的到手成本选购，更常选择玉米和胡萝卜。草莓用于酒馆菜单，直接食用量较少。换成偏好体力补充或口味的玩家，结果可能不同。',
    '### 行为差异有多大',
    table(['90 日情景','地块','直接食用','额外采购费','精疲力尽','饥饿','开拓延后','七品参考值'],
      [['基准',a.slice(0,24)],...unpaid].map(([name,g])=>[name,...['plots','consumed','foodSpend','exhausted','hungry','hindered'].map(k=>fmt(g,k)),fmt(g,'ref',2)])),
    '每组 24 条路径，金额为 SEED，饥饿与精疲力尽均按经营结束时的钱包日统计。不主动睡眠组仍允许进食。只睡不吃关闭生食与付费点餐，离线时主动睡眠。额外采购费只含从市场买来直接吃的原料，饲料和餐费另算。饥饿、疲劳不会阻止基础农事，所以忽略状态仍可能扩大生产。',
    '### 三场共用一份体力的压力测试',
    '独立测算一名玩家在四个现实小时内的集中劳动。依次加入平原、海岸、高地各一座九地农场，初始满体力、满饱腹、满井，按晴天小麦、首浇加成和海岸加速排程。每茬播种、四次浇水和收割，共六次劳动。假设已备好物资与工具，只播种能在四小时内收完的作物。盛宴组第 30 分钟进食一次并计算其首浇和取水效果。此处只考察劳动和水井负荷，不计入上面的收支、卖货或发行。',
    table(['农场','进食','操作数','首次体力低于 10 的分钟','疲劳操作','井水用量','期末体力','期末饱腹'],shared),
    '体力归零后仍允许浇水和收获。零体力、零饱腹时，三类小屋从零睡满分别需要 '+sharedWallet(3).minutesToFull.join('、')+' 分钟，按整分钟向上取整。三场切换和更换角色均不恢复数值。'
  ].join('\n\n')
}

export function render({base,stress,late,previous,dining,live}) {
  const d=group(base,90),end=group(base,360),paired=d.slice(0,24)
  const stressed=stress.find(([label])=>label==='公共支出压力')[1]
  const budget=late.filter(([label])=>/^\d+\//.test(label))
  const stressDefault=budget.find(([label])=>label==='60/30/10')[1]
  const pressed=group(stressDefault,360)
  const used=stress.reduce((s,[,g])=>s+g.length,0)
  const nLong=late.reduce((s,[,g])=>s+g.length,0)
  const choices=sum(dining.map(([,g])=>g.length))
  const out=[
    '# Genesis 13 开服经济复算',
    'Ver. 004 · 1× 时钟 · 离线模拟 · [货币制度](MONETARY.zh-CN.md) · [农牧规则](README.md)',
    menuReport(live),
    '---\n\n# 历史附录 · 旧菜单与旧决策（fd82744）\n\n以下内容仅复现旧版，所有 25% 开工点餐、统一六小时增益与旧版食物数值均限于本附录。现行默认值和结论见文首。',
    '**旧版判断。** 七品参考值从 100 降到第 90 日的 '+fmt(d,'ref',2)+'，第 360 日为 '+fmt(end,'ref',2)+'。长期供给压力仍在。暂缓新增付费农场、自动补货和 CPI 干预，保留人工复核。不要把缺货推高的指数当成经营改善。',
    '保留初始 77,000 SEED、存量上限 240,000、日率 0.75%、每日最多 1,000、交易税 1%。沿用前版草莓 300、甘蔗 824 的开池库存。相较早期的 220 和 1,000，两者等额调动 880 SEED，27 池合计仍为 73,000。公共补充分配沿用 60/30/10，委托、活体、活动余额上限仍为 1,400/400/200。',
    vitalityReport({base,previous,stress,late}),
    diningReport(group(previous,90),d,dining),
    '## 经营进度与账本',
    table(['UTC 日','地块','玩家 SEED','池内 SEED','累计增发','累计销毁','总供应','参考值 P10 / P50 / P90'],
      checkpoints.map(day=>{
        const g=group(base,day)
        return [day,...['plots','cash','liquidity','minted','burned','supply'].map(k=>fmt(g,k)),[.1,.5,.9].map(p=>format(med(g,'ref',p),2)).join(' / ')]
      })),
    '各列独立取 100 条路径的最近秩中位数，金额按整枚展示。逐条以分核对，不能把各列中位数相加。第 90 日累计财政收入含玩家经营支出 '+fmt(d,'costs')+'、交易税 '+fmt(d,'fees')+'、餐饮服务费 '+fmt(d,'margin')+'。累计回流入池 '+fmt(d,'recycled')+'，不重复计入增发。每天先用回流，再按 4 个六小时窗口的累计预算补缺。期末含当日财政分配，次日补池尚未入账。',
    '第二地、首栏、通路的中位解锁日分别为第 '+['land','pen','bridge'].map(k=>fmt(d,k)).join('、')+' 日。前 90 日每钱包日均约 '+format(med(d,'watering')/(90*13),1)+' 次地块浇水、'+format(med(d,'feedings')/(90*13),1)+' 次喂养、'+format(med(d,'trades')/(90*13),1)+' 笔商品交易，按地块计数，批处理可减少点击。持续照料是较强假设。',
    '### 新手同时卖出',
    table(['地区','作物 × 起步袋数','第 1 笔','第 13 笔','每轮排末者累计'],
      starter.map((i,z)=>[['平原','海岸','高地'][z],['小麦 × 6','甘蔗 × 4','土豆 × 3'][z],...starterSales(i).map(n=>format(n,2))])),
    '各地单独让 13 名玩家按固定顺序逐茬售出，晴天、无补池，扣 1% 税。前两列为第一茬，末列用尽该地起步袋。原甘蔗池第 13 笔为 '+format(starterSales(7,1000)[1],2)+'。调整会增加同品连续卖出的滑点。',
    '## 酒馆、村庄和物价',
    '90 日合计 '+format(total(d,'attempts'))+' 次点单意愿中，成交 '+format(total(d,'orders'))+' 次。库存不足 '+format(total(d,'short'))+' 次，其中涉及草莓 '+format(total(d,'berryShort'))+' 次。另有 '+format(total(d,'priceSkip'))+' 次超出心理预算，'+format(total(d,'reserveSkip'))+' 次会动用周转金。每条路径的餐费中位数为 '+fmt(d,'paid',2)+'，只将 10% 加价部分计入财政，食材本金返还各池。付费单逐项按未税买价结算，成交后每种库存不得低于开池一半。',
    '每日公共厨房最多 3 份，按活跃农场和余粮取小，每份用小麦 2、鸡蛋 1、牛奶 1。90 日中位共 '+fmt(d,'portion')+' 份，'+d.filter(r=>!r.portion).length+'/100 条路径零出餐。牛奶构成瓶颈的中位天数为 '+fmt(d,'milkLimited')+'。随后按七日收获地块日均数与 13 的较大值、当季倍率和小数余量扣除村庄需求，最后对剩余超开池部分计损耗。两项中位消耗分别为 '+fmt(d,'village')+' 和 '+fmt(d,'spoil')+' 件。缺口不结转，不消耗玩家背包。',
    '七品参考值将日末池内资金与库存之比相对开池价格归一，再按小麦、玉米、胡萝卜、土豆、鸡蛋、牛奶、羊毛 25/15/10/10/15/15/10 加权。影子 CPI 使用连续 7 日消费前收盘均价，篮子中任一池深度低于开池 10% 或被暂停就缺测。第 90 日有效读数覆盖 '+d.filter(r=>r.dayValid).length+'/100 条路径，前 90 日可观测天数中位数为 '+fmt(d,'daysValid')+'。买卖双方中较小一侧的成交量占比超过 30% 会暂停补池，中位 '+fmt(d,'paused')+' 池暂停。正常买饲料也可能触发，需查交易明细，不直接认定作弊。',
    '## 同种子对照',
    '每组取前 24 个种子，差值为各路径相对同种子基准的变化再取中位数。取消餐点季节损耗这一行仅关掉付费餐、季节和损耗，保留直接进食和睡眠。表中配对差值与两列中位数之差可能不同。无人经营只核一次。高意愿高预算按每天愿点一次且最多付 300，复核组假设每次暂停经过一天人工核对后放行。',
    table(['第 90 日','参考值','差值','地块','成交餐数','缺货拒单','损耗'],
      [['配对基准',paired],...stress].map(([label,g])=>[label,fmt(g,'ref',2),g.length===1?'—':difference(g,paired),...['plots','orders','short','spoil'].map(k=>fmt(g,k))])),
    '### 360 日敏感性',
    '前 16 个种子再跑至第 360 日。总量选项只在成交量达到所列门槛时检查双向比例。三档财政对照按市场、公共、战略、运营、销毁分别为 77/10/5/3/5、80/10/5/2.5/2.5、82/10/2/3/3。均未启用。草莓的额外深度完全由甘蔗等额换出。',
    table(['对照','90 日缺货','360 日缺货','360 日参考值','差值','有效 CPI 天数'],
      [['基准',base.slice(0,16)],...late.filter(([name])=>!/^\d+\//.test(name) && !name.startsWith('饱腹消耗') && !name.startsWith('按时消耗'))].map(([label,g])=>{
        const a=group(g,90),b=group(g,360)
        return [label,fmt(a,'short'),fmt(b,'short'),fmt(b,'ref',2),difference(b,end),fmt(b,'daysValid')]
      })),
    '### 公共预算压力',
    '每天尝试浇水奖励及每钱包一份新产交货。小麦、胡萝卜、土豆、玉米、鸡蛋和牛奶先核销实际产量再卖余货。取模板上限、近七日估值与当下含税采购成本最低者，每钱包最多 36，全服最多 100。假设当天能接到并完成对应委托，未模拟委托刷新、跨日占款与合成。另尝试回收已养 14 日以上健康动物，每种 1 只、最多 3 只、合计不超 120。活动测试每天尝试付 20，不计二次回流。',
    table(['补充比例','90 日活体拒付','360 日活体拒付','活动缺资日','委托缺资拒单','委托最低余额','足额 100 缺口日'],
      budget.map(([label,g])=>{
        const b=group(g,360)
        return [label,fmt(group(g,90),'retireBlocked'),...['retireBlocked','eventBlocked','refused','minQuest','taskGap'].map(k=>fmt(b,k,k==='minQuest'?2:0))]
      })),
    '基准组的委托仅计浇水，360 日内 '+end.filter(r=>r.refused).length+'/100 条路径缺资。加入交货、回收与活动后，60/30/10 在前 90 日有 '+stressed.filter(r=>r.refused).length+'/24 条路径因委托资金不足拒单，实物交货中位 '+fmt(stressed,'goodsTasks')+' 笔，最紧张时仍余 '+format(Math.min(...stressed.map(r=>r.minQuest)),2)+'。表中活体拒付按请求次数计，同一只可能次日重试。',
    '60/30/10 下 360 日委托支出中位 '+fmt(pressed,'tasks')+'，其中 '+fmt(pressed,'goodsRewards')+' 来自 '+fmt(pressed,'goodsTasks')+' 笔实物交货。'+pressed.filter(r=>r.refused>0).length+'/16 条路径出现过委托资金不足。表中拒付仅计对应分账余额不足，未计超限额请求。最后一列在独立账本按相同收入尝试每天支出 100，检验现金覆盖。相较 70/20/10，当前比例缓解了活体拒付，长期高负荷下委托可用余额更低，应在第 90 日复核。',
    supplementalReport(),
    '## 复算范围',
    '13 个角色分属 13 个钱包，平原、海岸、高地各 5/4/4 场。住房按 70/25/5 抽取。初始玩家余额为零，每场一块地，每天 4 小时并行生长，按预期单位时间收益加随机偏好选作物，考虑首浇、再生、天气、工具磨损、扩地、首栏最多三只动物、饲料和寿命。每钱包一座农场，按次及时照料。半数有效耕作日尝试浇水委托。每钱包每天有 25% 意愿等概率选一道菜，保留 55，最多花 100。这些是测算假设，不能当作真实转化率或硬性价格限制。',
    '每天离开前有 70% 的概率主动睡眠，其余自然恢复。经营日由收工后的离线时段连接下一日，默认离线 20 小时。饱腹不足 30 时优先吃本次收成，目标 55。收工后仍不足 30，尝试按每点有效饱腹最低含税价采购一批生食，保留 55 SEED 周转金，最多付 50 SEED。此策略只在模拟中使用，游戏不会自动进食、购买或入睡。食材预算、作息和购买意愿均为压力测试假设。',
    '各地块并行生长，体力按地块和牧栏平分同一个经营时段，再按每茬生长时间安排劳动。每茬按四次手浇估算，天气影响产量，未抵扣雨天免浇次数。牧场按每只动物每轮手动喂一次、每栏每轮补一次水测算，另计开地和开栏。精力充沛可减少耐久消耗，镰刀单点磨损无整数折扣。耐久和水井按用量估算，未按分钟排队。未模拟宠物和驯服收益、其他付费渠道、玩家间交易、断签惩罚、链上执行费及多人共用钱包。每个经营时段集中结算，未复刻逐刻交互。短时按实际秒数的余数累计，每累计 0.01 点才扣账。各组复用初始种子，经营选择改变后随机序列可能分叉。',
    '旧版附录共 '+format(base.length+previous.length+used+nLong+choices)+' 条路径、'+format((base.length+previous.length+nLong)*360+(used+choices)*90)+' 个 UTC 结算日，其中 '+format(choices)+' 条为单列选餐测试。种子从 2312 开始，步长 7919。逐日检查 27 池库存、收成分配、食物采购、酿造用麦和啤酒收支、钱包状态、三项预算、总供应与全部账户余额。运行目录为 `contracts/ver-004`。',
    '```sh\nnode --test scripts/pilot-balance.test.mjs\nnode scripts/pilot-balance.mjs --check\nnode scripts/pilot-balance.mjs --json\n```'
  ]
  return out.join('\n\n')+'\n'
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const mode=process.argv[2]??'--print'
  if (!['--check','--write','--json','--print'].includes(mode)) throw Error('Use --check, --write, --json or --print')
  const result=suite()
  if (mode==='--json') process.stdout.write(JSON.stringify(result)+'\n')
  else {
    const body=render(result)
    if (mode==='--write') writeFileSync(report,body)
    else if (mode==='--check') {
      if (readFileSync(report,'utf8')!==body) throw Error('Regenerate PILOT-BALANCE.zh-CN.md with --write')
      console.log('Genesis 13 pilot balance report verified.')
    } else process.stdout.write(body)
  }
}
