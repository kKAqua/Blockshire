// The collections use independent, zero-based IDs. A mint is identified by
// (pool, request, tokenId), never by tokenId alone or by the chosen wrapper.
export const pools = [
  ['Characters', 'GenesisCharacters', 'Character', 13],
  ['Houses', 'Houses', 'House', 3],
  ['Farms', 'Farms', 'Farm', 3]
].map(([name,collection,label,count],kind)=>({name,collection,label,count,kind,en:name.toUpperCase()}))

import {getDesign} from '../catalog-definitions.mjs?v=d04b8ba9a86d74f4'
export function cardFor(rows,kind,id){
  const pool=pools[kind]
  if (!pool || typeof id!=='bigint'||id<0n||id>=pool.count&&!(kind&&getDesign(6+kind,id)))return null
  const row=rows.find(r=>r.collection===pool.collection&&String(r.id)===String(id))
  const traits=(row?.visualTraits??[]).filter(t=>Array.isArray(t)&&t.length>=2)
  return {kind,id,category:pool.label,standard:'ERC-721',
    name:row?.name || pool.label,url:row?.image || '',metadata:row?.metadata,traits}
}

export const revealKey=(account,e)=>['ver-005-dev',String(account).toLowerCase(),...(e.genesis?[e.genesis.toLowerCase()]:[]),e.pool,e.request,e.tokenId].join(':')
export function drawOp(e,paused=false){
  const {pool,request,key,state}=e
  const label=pools[pool].label
  const name=label.toLowerCase()
  if(state===1&&!paused&&request===0n)return {action:'draw',pool,heading:'Draw '+label,
    summary:'Use your one free '+name+' draw. Gas applies. The result will arrive automatically.'}
  if(state===2&&request>0n&&e.relayReady&&key>0n&&!e.received)return {action:'relay',pool,key,request,heading:'Deliver '+label,
    summary:'Finish your existing '+name+' draw. This will not request another pack.'}
  if(state===3&&request>0n&&e.tokenId!=null)return {action:'claimDraw',pool,request,heading:'Claim '+label,
    summary:'Mint your reserved '+name+' to this wallet.'}
  return null
}

export function equipOp(e,id){
  if(typeof id!=='bigint'||id<0n||(e.pool===0?id>=1n<<256n:id>=pools[e.pool].count&&!getDesign(6+e.pool,id))||!e.held.includes(id)||id===e.equipped)return null
  if(e.managed&&e.pool!==0)return null
  const label=pools[e.pool].label
  return {action:'equip',id,pool:e.pool,heading:'Equip '+label,
    summary:'Use '+label+' #'+id+' on your homestead. It stays in your wallet.'}
}

// Seeing a card controls presentation only. Transfers, pauses, and eligibility
// always come from the latest verified wallet snapshot.
export function view(e,seen,paused=false,repeatOwner=false){
  const {state,tokenId,held,equipped,pool}=e
  const label=pools[pool].label
  const drawn=state>=3&&tokenId!=null
  const sameCopy=pool===0||e.mintedToken==null||e.equippedToken===e.mintedToken
  const visible=drawn&&(seen||(!e.bundled&&!repeatOwner&&equipped===tokenId&&sameCopy))
  const result=state===3||!e.transferred&&held.includes(tokenId)
  const featured=state===0||state===4&&!result ? [equipped,...held].find(id=>id!=null&&id<pools[pool].count) : visible ? tokenId : undefined
  if(state===1&&e.needsFounder&&e.waitForFounder)return {status:'Draw character first',disabled:true}
  const canOpen=state===1&&!paused||drawn&&!visible&&result
  const operation=drawOp(e,paused)
  if(featured!=null){
    const equippedHere=equipped===featured&&(!result||!drawn||sameCopy)
    const status=state===3?'Claim card':equippedHere?'Equipped':e.managed?'Manage in Collection':'Equip '+label
    return {featured,status,operation:operation??equipOp(e,featured)}
  }
  if(state===2){
    const status=operation?'Deliver result':e.received?'In queue':e.stale?'Delayed':'Drawing…'
    return {status,operation,pending:true}
  }
  if(canOpen)return {status:state===1?'Free draw':'Open pack',canOpen,operation}
  return {status:state===1?'Paused':state===4?'Transferred':'Sold out',disabled:true}
}

// One exact intent. Never spend the free draw for an already owned category implicitly.
export function starterFor(list){
  const selected=list.filter(({e,v})=>v.operation?.action==='draw'&&!e.held.length&&e.equipped==null)
  if(!selected.length)return null
  const mask=selected.reduce((value,{e})=>value|(1<<e.pool),0)
  const names=selected.map(({e})=>pools[e.pool].label).join(' + ')
  return {action:'bundle',mask,names,heading:mask===7?'Draw Genesis':'Draw '+selected.length+' available pack'+(selected.length===1?'':'s'),
    summary:names+'. One transaction. Each selected collection uses its free draw. Cards arrive separately and fill empty slots automatically. Gas applies.'}
}

export function batchFor(list){
  // Never spend a draw of a type the player already owns without selecting
  // that collection explicitly. Make equip suggestions only for unambiguous choices.
  const draws=list.filter(({e,v})=>v.operation?.action==='draw'&&!e.held.length)
  if(draws.length>1)return draws.map(({v})=>v.operation)
  if(list.some(({v})=>v.pending||v.canOpen))return []
  const equips=list.filter(({e,v})=>v.operation?.action==='equip'&&e.held.length===1&&e.equipped==null)
  return equips.length>1?equips.map(({v})=>v.operation):[]
}
