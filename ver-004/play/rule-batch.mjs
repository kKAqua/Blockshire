import {readFarmRules as readRules} from './balance.mjs?v=3dbdbf28b02f0a67'
import {readFailure} from './wallet-reads.mjs?v=3dbdbf28b02f0a67'

// Only caller-independent catalogue getters. Keep farm routing, balances,
// transaction checks and player-specific data on the original contracts.
const unsupported=new WeakSet()
export function disableRuleBatch(provider){unsupported.add(provider)}
export async function readFarmRules(c,at,aggregate){
  const {FarmBalance:rules,FarmRoster:roster}=c
  const provider=rules.runner,block=at?.blockTag
  if(!provider?.send||unsupported.has(provider)||roster?.runner!==provider||
      !roster?.regrowth||!rules.connect||!roster.connect||!Number.isSafeInteger(block)||block<0)
    return readRules(c,at)

  const calls=[]
  function add(contract,name,...args){
    calls.push({to:contract.target,data:contract.interface.encodeFunctionData(name,args)})
  }
  add(rules,'balanceRevision')
  for(let id=0;id<16;id++){
    add(rules,'cropRule',id)
    add(rules,'cropCare',id)
    add(roster,'regrowth',id)
  }
  for(let id=0;id<11;id++){
    add(rules,'breedRule',id)
    add(rules,'animalCare',id)
  }
  for(const name of ['disposalRule','troughRule','feederPrice'])add(rules,name)
  for(const id of [7002,7003,7006])add(rules,'actionWear',id)

  const results=new Map()
  const key=tx=>tx.to.toLowerCase()+tx.data
  // Use the same maximum group size as deployment verification.
  for(let i=0;i<calls.length;i+=36){
    const group=calls.slice(i,i+36)
    let raw
    try{raw=await aggregate(provider,group,block)}
    catch(error){
      // Never amplify rate limiting or retry a rejected request. Invalid
      // responses also fail closed. Unsupported wallets use pinned singles.
      const reason=error?.info?.error??error?.error??error
      const code=Number(reason?.code)
      if(!['temporary','wallet'].includes(readFailure(reason))&&
         ([-32601,-32602,4200].includes(code)||(!Number.isFinite(code)&&
          /batched reads unavailable|unsupported|not supported/i.test(reason?.message??'')))){
        unsupported.add(provider)
        return readRules(c,at)
      }
      throw error
    }
    group.forEach((tx,n)=>results.set(key(tx),raw[n]))
  }
  // Route only this invocation through the completed snapshot. Ethers
  // decodes the original named tuples; all existing validators still run.
  const snapshot={async call(tx){
    const data=results.get(key(tx))
    if(tx.blockTag!==block||!data)throw Error('Missing pinned farm rule.')
    return data
  }}
  return readRules({FarmBalance:rules.connect(snapshot),FarmRoster:roster.connect(snapshot)},at)
}
