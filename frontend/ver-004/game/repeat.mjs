// Repeat draws are always separate, explicit requests. They are never
// included in the first-time draw batch or an equipment transaction.
export function repeatOperation(state,pool){
  if(!state?.active||state.mint||![0,1,2].includes(pool))return
  const remaining=state.journey?.adminSupply?.[pool]
  const entry=state.journey?.draws?.find(d=>d.pool===pool)
  if(entry?.state!==4||!(entry.request>0n)||!(remaining>0n))return
  const label=['character','house','farm'][pool]
  return {action:'repeat',pool,remaining,request:entry.request,
    heading:'Draw another '+label,
    summary:'Draw one real Genesis '+label+' for your wallet. '+remaining+' left in the shared supply. This uses one slot and network gas. Your previous NFTs stay in your wallet.'}
}
