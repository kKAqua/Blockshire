import {readFailure} from './wallet-reads.mjs?v=f34df7d994e7'

// Only named, caller-independent getters. FarmRoster.preview is deliberately
// excluded. farmView must be applied after this wrapper so its simulated
// calls still use the selected farm, the player's address and original runner.
const getters={
  Seed:'balanceOf allowance', USDC:'balanceOf allowance',
  Farm:'balanceOf balanceOfBatch', Items:'balanceOf balanceOfBatch',
  GenesisCharacters:'balanceOf ownerOf identity', Houses:'balanceOf ownerOf', Farms:'balanceOf ownerOf',
  Genesis:'active status', Homestead:'gameTick currentWorld worldAt propertyInfo',
  FarmRoster:'list limits houseOf typeName mailCount mailAt',
  NpcBoard:'currentDay npcCount activeTasks availability npcs dailyTask accepted',
  Workshop:'claimed wear usesLeft', OfficialStore:'quote',
  Village:'vitals vitalityRules satietyClock beerRules nextDrink effects',
  RoundPolicy:'speed paused animalView animalSale maxLifespan',
  FarmBalance:'balanceRevision starterCounts', TalentLogic:'itemRevision durability effectBps fill',
  Wildlife:'cooldown nextPeriod disposalFee pets traits', Habitat:'petRule petRevision holdings equipped petFarm equipLimit individual petTuning visitFarm visitMeal visitLimit repairPrice',
  RoundRandomness:'requests stale vrfId', PaidDraw:'starterLeft starterPlanting starterRecovery characterName',
  Furniture:'issued hasWardrobe balanceOf balanceOfBatch', Apparel:'balanceOfBatch look issued revision'
}
const disabled=new WeakSet()
export function disableSnapshotBatch(provider){disabled.add(provider)}

function fallback(error){
  const cause=error?.info?.error??error?.error??error
  if([error,cause].some(e=>['temporary','wallet'].includes(readFailure(e))))return
  const code=Number(cause?.code)
  if([-32601,-32602,4200].includes(code)||/batched reads unavailable|not supported|unsupported/i.test(cause?.message??''))return 'disable'
  if(error?.code==='CALL_EXCEPTION'||code===3||/execution reverted/i.test(cause?.message??''))return 'single'
}

// One short-lived reader per snapshot, never across blocks, accounts or
// retries. Cache raw results so each ethers method still performs ABI decoding.
export function snapshotContracts(c,provider,blockTag,aggregate){
  const views={...c}
  if(!Number.isSafeInteger(blockTag)||blockTag<0||!provider?.call||!aggregate)return views
  const cache=new Map()
  let pending=[]
  async function dispatch(){
    const jobs=pending
    pending=[]
    for(let start=0;start<jobs.length;start+=20){
      const group=jobs.slice(start,start+20)
      if(group.length>1&&!disabled.has(provider)){
        try{
          const result=await aggregate(provider,group.map(j=>j.tx),blockTag)
          if(!Array.isArray(result)||result.length!==group.length||
              !result.every(x=>typeof x==='string'&&/^0x(?:[0-9a-f]{64})+$/i.test(x)))
            throw Error('Invalid snapshot response.')
          group.forEach((job,i)=>job.resolve(result[i]))
          continue
        }catch(error){
          const mode=fallback(error)
          if(!mode){
            for(const job of jobs.slice(start))job.reject(error)
            return
          }
          if(mode==='disable')disabled.add(provider)
        }
      }
      // A reverting getter must fail independently. The wallet's existing
      // read queue bounds concurrency and handles transport backoff.
      for(const job of group)job.resolve(Promise.resolve().then(()=>provider.call(job.tx)))
    }
  }
  const runner={call(tx){
    if(tx.blockTag!==blockTag||Object.keys(tx).some(k=>!['to','data','blockTag'].includes(k)))
      return provider.call(tx)
    const key=tx.to.toLowerCase()+tx.data
    if(!cache.has(key))cache.set(key,new Promise((resolve,reject)=>{
      pending.push({tx,resolve,reject})
      if(pending.length===1)setTimeout(dispatch,0)
    }))
    return cache.get(key)
  }}
  for(const [role,names] of Object.entries(getters)){
    const contract=c[role]
    if(contract?.runner!==provider||!contract?.connect||!contract.interface?.getFunction)continue
    const allowed=new Set(names.split(' ')),methods=new Map()
    let reader
    views[role]=new Proxy(contract,{get(target,name){
      if(methods.has(name))return methods.get(name)
      const method=target[name]
      if(!allowed.has(name)||typeof method!=='function')return method
      let fragment
      try{fragment=target.interface.getFunction(name)}catch{return method}
      if(!fragment?.constant||!fragment.outputs?.length)return method
      const pinned=new Proxy(method,{apply(fn,self,args){
        const at=args[fragment.inputs.length]
        if(args.length!==fragment.inputs.length+1||at?.blockTag!==blockTag||
            Object.keys(at).length!==1)return Reflect.apply(fn,self,args)
        reader??=target.connect(runner)
        return reader[name](...args)
      }})
      methods.set(name,pinned)
      return pinned
    }})
  }
  return views
}
