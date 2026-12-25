// Standalone Genesis 13 experiment. No RPC, wallet or release configuration.
import {simulate,archived,releaseDefaults,currentMenu} from './pilot-balance.mjs'
import {toolPrices} from './economy-data.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const prices=[200,200,175,150,150,40,100,50]
const base={
  plotPrices:prices, starterBags:[9,6,4], seasonTicks:302400, milkOptional:true,
  feastUnits:[4,2,0,1],plan:{...currentMenu,seconds:currentMenu.seconds.with(4,10800)},
  hoursByWallet:[2,2,2,2,2,2,2,4,4,4,4,4,4],days:360,pairedDays:84
}
const lighter={plotPrices:prices.with(5,20),hoePrice:60}
const cases={
  release:{...releaseDefaults,starterBags:[6,4,3],seasonTicks:81000,deliver:true,useFertilizer:true},
  lowerCost:lighter,
  lowerCostGoods:{...lighter,voluntary:{weeklySpendBps:3000,useGoods:true}},
  control:{},doubleDemand:{demandScale:2,pairedDays:0},
  doubleBurn:{shares:[7000,1000,500,500,1000],pairedDays:0},
  service30:{voluntary:{weeklySpendBps:3000}},
  goods30:{voluntary:{weeklySpendBps:3000,useGoods:true}},
  service60:{voluntary:{weeklySpendBps:6000}},
  goods60:{voluntary:{weeklySpendBps:6000,useGoods:true}}
}
const median=ns=>ns.length ? ns.sort((a,b)=>a-b)[Math.floor((ns.length-1)/2)] : null
const rounded=n=>n===null?null:Math.round(n*10)/10
const sum=ns=>ns.reduce((a,b)=>a+b,0)
const pct=(a,n)=>n?rounded(100*a/n):null

export function scenario(name,paths=24) {
  assert.ok(Object.hasOwn(cases,name)&&Number.isSafeInteger(paths)&&paths>0)
  const opts={...base,...cases[name]},runs=[]
  const run=name==='release'?simulate:archived
  for(let j=0;j<paths;j++){
    const {users,rows,last,pools,delta}=run({...opts,seed:2312+7919*j})
    runs.push({users,last,pools,delta,
      falling:rows[303].liquidity>rows[331].liquidity&&rows[331].liquidity>last.liquidity,
      avgBusy:sum(rows.slice(-28).map(r=>r.busy))/28,
      lateFeasts:last.soldByDish[4]-rows[89].soldByDish[4]})
  }
  const med=fn=>rounded(median(runs.map(fn)))
  const result={name,paths,activeLast28:med(r=>r.avgBusy),lateFeasts:sum(runs.map(r=>r.lateFeasts))}
  for(const key of ['plots','busy','cash','liquidity','supply','minted','burned','recycled','village',
      'portion','spoil','voluntarySpend','ingredientsPaid','festivalUnits','paused','daysValid'])
    result[key]=med(r=>r.last[key])
  if(name==='release'){
    result.second=med(r=>median(r.users.map(w=>w.dates[0]||361)))
    result.allOpen=med(r=>r.users.filter(w=>w.fields===9).length)
    result.falling=runs.filter(r=>r.falling).length
    result.shortQuest=runs.filter(r=>r.last.refused>0).length
    result.menu=currentMenu.seconds.map((_,i)=>sum(runs.map(r=>r.last.soldByDish[i])))
    for(const k of ['goodsTasks','goodsRewards','orders','paid','margin','fertilizerUsed','toolSpend','drunk','consumed'])
      result[k]=med(r=>r.last[k])
  }
  result.pools=runs[0].pools.map(({id},i)=>({
    id,stockPct:med(r=>100*r.pools[i].stock/r.pools[i].openingStock),
    reservePct:med(r=>100*r.pools[i].reserve/r.pools[i].openingReserve),
    pausedPaths:runs.filter(r=>r.pools[i].paused).length
  }))
  if(!opts.pairedDays)return result
  result.plotsByHours=[2,4].map(hours=>{
    const all=runs.flatMap(r=>r.users.filter(w=>w.hours===hours))
    const trials=runs.flatMap(r=>r.delta.filter(d=>d.h===hours))
    const tiers=opts.plotPrices.map((price,i)=>{
      // Genesis starter hoe has 100 wear. Even at full vigor (5% less
      // wear per action, rounded down), plot 7 needs the first replacement.
      const cost=price+(i===5?(opts.hoePrice??toolPrices[7004]):0)
      const t=trials.filter(d=>d.n===i+2)
      const paid=t.filter(d=>d.seq.at(-1)>=cost*100).length
      const stable=t.map(d=>d.seq.findLastIndex(x=>x<cost*100)+2)
      const mid=median(stable)
      return {plot:i+2,cost,opened:all.filter(w=>w.dates[i]).length,
        observed:t.length,paid,paidPct:pct(paid,t.length),net84:rounded(median(t.map(d=>d.seq.at(-1)/100))),
        payback:mid!==null&&mid<=opts.pairedDays?mid:null}
    })
    return {hours,wallets:all.length,tiers}
  })
  return result
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const requested=process.argv.slice(2)
  for(const key of requested.length?requested:Object.keys(cases))
    console.log(JSON.stringify(scenario(key)))
}
