// Preserve RC7's call verification, batched requests, and deployed bindings.
// Only change how its reads obtain evidence, never how it sends a request.
export function bindRecovery(session){
  function edit(before,after){
    if(session.split(after).length===2)return
    if(session.split(before).length!==2)throw Error('Review RC7 receipt reader before release')
    session=session.replace(before,()=>after)
  }
  if(!session.includes("from './wallet-recovery.mjs?"))
    session="import {readMined,getHeader,fastRefresh} from './wallet-recovery.mjs?v=1'\n"+session
  edit(`      const r=await provider.getTransactionReceipt(hash)
      if(!r||r.hash.toLowerCase()!==hash.toLowerCase())continue
      const [transaction]=await Promise.all([provider.getTransaction(hash),canonical(r.blockNumber,r.blockHash),identity()])
      if(!transaction||transaction.blockHash!==r.blockHash)continue`,
    `      const mined=await readMined(provider,hash,identity,i===2||i===8)
      if(!mined)continue
      const {transaction,receipt:r}=mined`)
  edit('await provider.getBlock(height)','await getHeader(provider,height)')
  edit('await provider.getBlock(blockTag)','await getHeader(provider,blockTag)')
  edit('import {bindMonetary,readMealEffect}', 'import {bindMonetary,readMealEffect,simulateTrade}')
  edit('      const result=await c[target][method].staticCall(...args,options)',
    `      const result=target==='Monetary'&&method==='trade'?
        await simulateTrade(c.Monetary,args,options,provider,session.state):
        await c[target][method].staticCall(...args,options)`)
  edit(`    const fast=change?.proofs?.has(lastHeight)&&!change.full&&!change.attempted
    if(change?.proofs)change.attempted=true`,
    '    const fast=fastRefresh(change,lastHeight)')
  edit('import {readMined,getHeader,fastRefresh}', 'import {readMined,getHeader,fastRefresh,inspectRequest,sameRequest}')
  edit('sendBatch, resumeBatch, acknowledgeUnknown}', 'sendBatch, resumeBatch, acknowledgeUnknown, reviewStored}')
  edit('await resumeBatch(wallet,account,p.id,options)', 'await resumeBatch(wallet,account,p.id,{...options,requireExisting:true})')
  edit('  async function resume(onStatus){',`  // Only the two-step Wallet review calls this. Do not resume or execute
  // the previous plan. Apply a verified full snapshot before retiring its ID.
  async function recoverRequest(prior,apply){
    return reviewStored(account,prior,async retire=>{
      const match=()=>check(sameRequest(prior,pending()),'The previous wallet request changed.')
      await identity()
      match()
      const proofs=await inspectRequest(provider,wallet,prior)
      for(const [n,h] of dirty?.proofs??[]){
        check(!proofs.has(n)||proofs.get(n).toLowerCase()===h.toLowerCase(),'Conflicting wallet blocks.')
        proofs.set(n,h)
      }
      await identity()
      match()
      const change={reviewed:true,full:true,proofs,steps:[],
        blockNumber:Math.max(session.state.blockTag??0,dirty?.blockNumber??0,...proofs.keys())}
      check(await apply(change)===true,'Farm sync interrupted. Please try again.')
      await identity()
      match()
      retire()
      if(prior.hash)rememberTx(account,null)
      check(!sameRequest(prior,pending()),'Could not save the wallet review.')
      dirty=flight=undefined
      return true
    })
  }
  async function resume(onStatus){`)
  edit('identity,close,pending,resume,reload,execute,discoverWish','identity,close,pending,resume,recoverRequest,reload,execute,discoverWish')
  if(!session.includes('verifyMinedCall({transaction,receipt:r,hash,account,expected})')||
     !session.includes('...Array.from(proofs,([n,h])=>canonical(n,h))'))
    throw Error('Missing RC7 transaction or block verification')
  return session
}

export function bindBatchRecovery(batch){
  const imported="from './wallet-recovery.mjs?"
  if(!batch.includes(imported)){
    const edits=[
      ['async function included(wallet, receipt) {','async function included(wallet, receipt, blocks) {'],
      ["const mined = await read(wallet,'eth_getTransactionReceipt',[receipt.transactionHash])",
        'const mined = await batchReceipt((method,params)=>read(wallet,method,params),receipt,blocks)'],
      ['let failure,attempt=0','const blocks=new Map()\n  let failure,attempt=0'],
      ['receipts.map(r => included(wallet,r))','receipts.map(r => included(wallet,r,blocks))']
    ]
    for(const [before,after] of edits){
      if(batch.split(before).length!==2)throw Error('Review RC7 batch reads before release')
      batch=batch.replace(before,()=>after)
    }
    batch="import {batchReceipt} from './wallet-recovery.mjs?v=1'\n"+batch
  }
  if(!batch.includes('export async function reviewStored(')){
    const review=`// Manual review is separate from track(). A completed review never submits
// calls, never reports success and never changes another account's record.
export async function reviewStored(account,prior,action){
  return exclusive(account,async()=>{
    const checkCurrent=()=>{
      const current=pendingBatch(account)
      if(prior?.hash?!hash(prior.hash)||current:!validId(prior?.id)||current?.id!==prior.id)
        throw error('Review the current wallet request.')
    }
    checkCurrent()
    return action(()=>{
      checkCurrent()
      try{
        const record=prior.hash?{hash:prior.hash}:{id:prior.id}
        globalThis.localStorage?.setItem(key(account)+':last-reviewed',JSON.stringify(record))
      }catch{} // Private browsing may disable history.
      if(prior.id)save(account,null)
    })
  })
}

`
    for(const [before,after] of [
      ['import {batchReceipt}', 'import {batchReceipt,groupStatus}'],
      ["const result = await read(wallet,'wallet_getCallsStatus',[id],Math.min(readTimeout,Math.max(1,deadline-Date.now())))",
       "const result = groupStatus(await read(wallet,'wallet_getCallsStatus',[id],Math.min(readTimeout,Math.max(1,deadline-Date.now()))))"],
      ['export async function resumeBatch(',review+'export async function resumeBatch('],
      ['if (!prior) save(account,{id})',`if (!prior && options.requireExisting) throw error('This wallet request is no longer pending.')
    if (!prior) save(account,{id})`]
    ]){
      if(batch.split(before).length!==2)throw Error('Review RC7 group reconciliation before release')
      batch=batch.replace(before,()=>after)
    }
  }
  if(!batch.includes('await batchReceipt(')||!batch.includes('if(onMined)await onMined(checks)')||
    !batch.includes('result.atomic !== true'))throw Error('Missing RC7 batch verification')
  return batch
}
