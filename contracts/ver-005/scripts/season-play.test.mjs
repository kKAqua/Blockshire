import test from 'node:test'
import assert from 'node:assert/strict'
import {cases,matchListing,simulateSeason,stressCase} from './season-play.mjs'

function reconcile(r){
  // Monetary fields are hundredths. Each sold item appears in exactly
  // one final stock location or one sink, even after a player trade.
  assert.equal(r.openingCash,r.endingCash+r.reserves+r.treasury)
  assert.equal(r.treasury,r.peerFees+r.officialFees+r.menuFees+r.tools+r.seeds)
  assert.equal(r.harvested,r.stockChange+r.stored+r.foodUnits+r.mealUnits+r.village+r.spoil)
  assert.equal(r.stockChange,r.officialSold-r.officialBought-r.mealUnits-r.village-r.spoil)
  assert.equal(r.foodUnits,r.raw+3*r.beer)
  assert.equal(r.mealUnits,r.menu[0]+r.menu[1]+2*r.menu[2]+2*r.menu[3]+
    r.menu[4]*r.feastUnits.reduce((a,b)=>a+b))
  assert.ok(r.meanActive<=r.land&&r.harvests<=r.sown+r.secondHarvests)
  assert.equal(r.actions,r.harvests+r.cleared+r.manualWater+r.sown)
  const {paid,short,priceLimit,lowCash,passed,opportunities}=r.feast
  assert.equal(opportunities,paid+short+priceLimit+lowCash+passed)
  assert.equal(paid,r.menu[4])
}

test('Genesis has 117 independently tracked plots and regrowth survives the end of a session',()=>{
  const r=simulateSeason({days:5})
  assert.equal(r.wallets,13)
  assert.equal(r.land,117)
  assert.ok(r.crossDay>0&&r.offlineRipe>0)
  assert.ok(r.secondStrawberries>0&&r.secondStrawberries<r.strawberries)
  assert.ok(r.secondHarvests>0&&r.secondHarvests<r.harvests)
  assert.ok(r.profiles.find(x=>x.name==='collector').held>0)
  assert.equal(r.profiles.find(x=>x.name==='diner').held,0)
  assert.deepEqual(r,simulateSeason({days:5}))
  reconcile(r)
})

test('one shared clock per wallet across farms, sessions and plots',()=>{
  const one=simulateSeason({days:2,sessions:3,farms:1})
  const three=simulateSeason({days:2,sessions:3,farms:3})
  assert.equal(three.land,3*one.land)
  assert.equal(three.wallets,one.wallets)
  assert.deepEqual(three.elapsedTicks,one.elapsedTicks)
  assert.deepEqual(one.elapsedTicks,Array.from({length:13},(_,i)=>43200+28800+(i<7?1200:2400)))
  assert.ok(three.tired>one.tired)
  reconcile(three)
  reconcile(one)
})

test('whole-SEED asks, seller fee per fill and only one funding source',()=>{
  assert.deepEqual(matchListing(8,3,2400),{paid:2400,fee:48,proceeds:2352})
  assert.equal(matchListing(8,3,2399),null)
  assert.equal(matchListing(1,1,100,201).fee,3)
  assert.equal(matchListing(1,2,200,9999),null)
  assert.throws(()=>matchListing(1.5,1,1000))
  const on=simulateSeason({days:7}),off=simulateSeason({days:7,peerTrade:false})
  assert.ok(on.peerUnits>0&&on.peerFills>0)
  assert.equal(on.peerFees,on.peerPaid/50)
  assert.equal(off.peerPaid+off.peerFees+off.peerUnits+off.peerFills,0)
  reconcile(on)
  reconcile(off)
})

test('feast price can change voluntary choice under concentrated labor without forcing an order',()=>{
  const before=simulateSeason({days:2,...cases.long})
  const after=simulateSeason({days:2,...cases.longTrial})
  assert.ok(before.feast.passed>0)
  assert.ok(after.feast.paid>before.feast.paid)
  assert.ok(after.feast.bills>0&&after.feast.bills<=after.mealPaid)
  // A report must never add medians to estimate revenue or order counts.
  const summary=stressCase('single',1),base=simulateSeason(cases.single)
  assert.equal(summary.totalOrders,base.menu.reduce((a,b)=>a+b))
  assert.equal(summary.totalMealPaid,base.mealPaid)
  assert.equal(summary.totalMenuFees,base.menuFees)
  assert.equal(summary.totalMealUnits,base.mealUnits)
  reconcile(before)
  reconcile(after)
})

test('no invented income or produce when the stress wallet has no funds',()=>{
  const r=simulateSeason({days:2,workingCapital:0})
  assert.equal(r.sown+r.harvests+r.treasury+r.endingCash,0)
  assert.equal(r.reserves,73000*100)
  reconcile(r)
})

test('stress scenarios reject invalid price parameters and out-of-range holdings',()=>{
  for(const params of [{days:0},{hours:7},{sessions:0},{farms:4},{plots:10},
    {feastUnits:[0,0,0,0]},{feastUnits:[1,1,2,-1]},{feastSeconds:0},{marketFeeBps:0}])
    assert.throws(()=>simulateSeason(params))
  assert.throws(()=>stressCase('toString'))
  assert.throws(()=>stressCase('single',0))
})
