// A character gets one choice of farm. Only the original player can consume
// the allocation, and sowing spends it before any transferable seed.
export const starterCrops=Object.freeze([0,7,2])
export const defaultCounts=Object.freeze([6,4,3])
export const validCounts=a=>Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>Number.isInteger(a[i])&&a[i]>=0&&a[i]<=12)
export function recovery(r,now=Math.floor(Date.now()/1000)){
  return !!r?.assigned&&r.remaining===0&&r.pending===0&&!r.harvested&&!r.used&&now<r.expiresAt
}
export function starterLeft(record,counts,climate,key,crop){
  if(!record?.eligible||key==null)return 0
  if(record.assigned)return record.crop===crop&&String(record.farm)===String(key)?record.remaining||Number(recovery(record)):0
  return starterCrops[climate]===crop&&validCounts(counts)?counts[climate]:0
}
export function walletPlanting(state,crop){
  const j=state.journey,id=j.draws?.[0]?.equipped
  if(id==null)return 0
  const climate=['plains','coast','highlands'].indexOf(j.garden.climate)
  return starterLeft(j.starters?.[id],j.starterCounts,climate,state.farmRoster?.active,crop)
}
export async function readPlanting(c,account,id,at={}){
  const [player,farm,crop,remaining,assigned]=await c.PaidDraw.starterPlanting(id,at)
  if(!/^0x[0-9a-f]{40}$/i.test(player)||typeof farm!=='bigint'||farm<0n||typeof assigned!=='boolean'||
     typeof crop!=='bigint'||typeof remaining!=='bigint'||remaining<0n||remaining>12n||
     (assigned?!starterCrops.includes(Number(crop)):remaining!==0n))throw Error('Invalid starter planting record.')
  const [expiresAt,pending,harvested,used]=await c.PaidDraw.starterRecovery(id,at)
  if(typeof pending!=='bigint'||pending<0n||pending>12n||typeof expiresAt!=='bigint'||typeof harvested!=='boolean'||typeof used!=='boolean')
    throw Error('Invalid starter recovery record.')
  return {expiresAt:Number(expiresAt),pending:Number(pending),harvested,used,eligible:player.toLowerCase()===account.toLowerCase(),farm,crop:Number(crop),remaining:Number(remaining),assigned}
}
export async function readCounts(c,at={}){
  const counts=Array.from(await c.FarmBalance.starterCounts(at),Number)
  if(!validCounts(counts))throw Error('Invalid starter planting limits.')
  return counts
}
