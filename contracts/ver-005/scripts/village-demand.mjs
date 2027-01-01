// Offline sensitivity analysis. Compare every case with the same players,
// public budget, seasons and seed stream. No RPC, wallet or deployment.
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {archived,currentMenu} from './pilot-balance.mjs'

const base={days:360,hoursByWallet:[2,2,2,2,2,2,2,4,4,4,4,4,4],deliver:true,useFertilizer:true}
const plate={feastUnits:[4,2,0,1],plan:{...currentMenu,seconds:currentMenu.seconds.with(4,10800)}}
const trial={...plate,milkOptional:true,stockBps:100,volumeBps:100}
// Historical comparator names, including "current", refer to the published study.
// Run nine-plots.mjs release for the actual RC4 parameters.
const cases={
  current:{},goodsOnly:{stockBps:100},reviewOnly:{volumeBps:100},
  kitchenOnly:{milkOptional:true},feastOnly:plate, trial,
  noVolumeGate:{...trial,volumeBps:0},buffer5:{...trial,stockBps:500},
  lowTurnover:{...trial,volumeBps:25},
  festival:{...trial,voluntary:{weeklySpendBps:1500,useGoods:true}},
  services:{...trial,voluntary:{weeklySpendBps:1500}},
  smallFeast:{...trial,feastUnits:[3,1,0,1]},
  cap80:{...trial,questLimit:80},cap65:{...trial,questLimit:65},cap50:{...trial,questLimit:50},
  pressure:{...trial,events:true,retire:true,quest:1}
}
const total=values=>values.reduce((n,v)=>n+v,0)
const median=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)/2)]
export function study(name,paths=24) {
  assert.ok(Object.hasOwn(cases,name)&&Number.isSafeInteger(paths)&&paths>0)
  const runs=[]
  for(let i=0;i<paths;i++){
    const {rows,last,users,fodder,fertilizerInputs,delivered}=archived({...base,...cases[name],seed:2312+7919*i})
    assert.equal(fertilizerInputs[16]+2*fertilizerInputs[17],2*last.fertilizerUsed)
    runs.push({...last,food:total(fodder),delivered:total(delivered),
      productive:total(rows.slice(-28).map(d=>d.busy))/28,
      falling:rows[303].liquidity>rows[331].liquidity && rows[331].liquidity>last.liquidity,
      allOpen:users.filter(w=>w.fields===9).length,
      second:median(users.map(w=>w.dates[0]||361)),shortQuest:last.refused>0})
  }
  const result={name,paths}
  for(const k of ['plots','allOpen','productive','second','cash','liquidity','supply','minted','burned','paused','daysValid',
    'goodsTasks','goodsRewards','delivered','portion','village','spoil','orders','paid','margin','food','fertilizerUsed',
    'fertilizerPaid','replacements','toolSpend','voluntarySpend','ingredientsPaid','festivalUnits'])
    result[k]=Math.round(median(runs.map(r=>r[k]))*10)/10
  for(const key of ['falling','shortQuest']) result[key]=runs.filter(r=>r[key]).length
  result.menu=currentMenu.seconds.map((_,i)=>total(runs.map(r=>r.soldByDish[i])))
  return result
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const names=process.argv.slice(2)
  for(const name of names.length?names:Object.keys(cases)) console.log(JSON.stringify(study(name)))
}
