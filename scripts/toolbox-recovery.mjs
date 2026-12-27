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
  edit(`    const fast=change?.proofs?.has(lastHeight)&&!change.full&&!change.attempted
    if(change?.proofs)change.attempted=true`,
    '    const fast=fastRefresh(change,lastHeight)')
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
  if(!batch.includes('await batchReceipt(')||!batch.includes('if(onMined)await onMined(checks)')||
    !batch.includes('result.atomic !== true'))throw Error('Missing RC7 batch verification')
  return batch
}
