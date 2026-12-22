import assert from 'node:assert/strict'
import {createPractice,treasuryBalance} from '../../game/practice.mjs'

// Late-game fixtures redistribute existing funds without changing initial supply.
// Newly activated wallets and starter planting tests always use createPractice().
export function funded(plaza=false){
  const s=createPractice(plaza)
  s.seed=1000
  s.market.strategy-=s.seed
  return s
}
export function balanced(s){
  const pools=Object.values(s.market.pools).reduce((sum,p)=>sum+Math.round(100*p.reserve),0)
  const rest=s.seed+(s.neighbor?.seed||0)+treasuryBalance(s)+s.repairEscrow
  assert.equal(pools+Math.round(100*rest),Math.round(100*s.market.supply))
}
