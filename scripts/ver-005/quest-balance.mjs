// Run node scripts/ver-005/quest-balance.mjs for RC7 vs Ver. 005.
// Append --all for the full sensitivity sweep at the Ver. 005 wallet cap.
// Same 13-wallet cases as nine-plots.mjs release. Skip only the post-run
// replay used for marginal plot prices. It cannot change the primary ledger.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {rmSync} from 'node:fs'
import {stage} from './stage.mjs'

const rounds=24,days=360
const median=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)/2)]
assert(process.argv.length===2 || (process.argv.length===3 && process.argv[2]==='--all'),
  'Usage: node scripts/ver-005/quest-balance.mjs [--all]')
const root=stage()
try {
  const {simulate,releaseDefaults}=await import(pathToFileURL(join(root,'contracts/ver-005/scripts/pilot-balance.mjs')))
  const {questLimit,questWalletLimit}=releaseDefaults
  assert.deepEqual([questLimit,questWalletLimit],[78,72],'Unexpected Ver. 005 task budget')
  const caps=process.argv[2]==='--all'?[72,75,questLimit,80,84,90,100,104,110,120,130,140,160,195,260]:[questLimit]
  const same=Array.from({length:rounds},(_,j)=>2312+7919*j)
  function sample(questLimit,questWalletLimit){
    let cashShortRuns=0,refused=0,fullDays=0,nearFullDays=0
    const payouts=[],deliveries=[]
    for(const seed of same){
      const {last,rows}=simulate({...releaseDefaults,n:13,days,seed,
        hoursByWallet:[2,2,2,2,2,2,2,4,4,4,4,4,4],starterBags:[6,4,3],seasonTicks:81000,
        deliver:true,useFertilizer:true,quest:0.5,questLimit,questWalletLimit})
      let cents=0
      for(const row of rows){
        const day=Math.round(row.tasks*100)-cents
        assert(day>=0 && day<=questLimit*100 && row.funds[0]>=0)
        if(day===questLimit*100)fullDays++
        cents+=day
      }
      if(last.refused)cashShortRuns++
      refused+=last.refused
      nearFullDays+=last.fullDays
      payouts.push(last.tasks)
      deliveries.push(last.goodsTasks)
    }
    return {questLimit,questWalletLimit,cashShortRuns,refused,fullDays,nearFullDays,
      medianPaid:median(payouts),medianDeliveries:median(deliveries)}
  }
  const old=sample(65,36)
  console.log('24 runs × 360 UTC days. Cash rejections and days at 100% / ≥95% are totals. Payouts and deliveries are lower medians per run.')
  console.log(JSON.stringify(old))
  for(const cap of caps){
    const row=sample(cap,questWalletLimit)
    console.log(JSON.stringify({...row,growthPct:Number((100*(row.medianPaid/old.medianPaid-1)).toFixed(2))}))
  }
} finally {
  rmSync(root,{recursive:true,force:true})
}
