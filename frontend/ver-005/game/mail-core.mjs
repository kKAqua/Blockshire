// Ordinary mail lives in the authenticated social service. Local receipts are
// reserved for legacy house notices and the disposable practice mailbox.
const same=(x,y)=>typeof x==='string'&&typeof y==='string'&&x.toLowerCase()===y.toLowerCase()
export const isAddress=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0{40}$/i.test(x)
export const byteLength=s=>new TextEncoder().encode(s).length
const visible=s=>typeof s==='string'&&/[^\s\u200b-\u200f\u2060]/u.test(s)&&!/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
export function validLetter(args,from){
  if(!Array.isArray(args)||args.length!==3)return false
  const [to,subject,body]=args
  return isAddress(from)&&isAddress(to)&&!same(from,to)&&visible(subject)&&visible(body)&&
    !/[\n\t\u2028\u2029]/.test(subject)&&byteLength(subject)<=96&&byteLength(body)<=512
}
// A contiguous prefix and a sparse set above it allow reading 8 before 2
// without suppressing 2, or downloading the entire mailbox on every poll.
const temporary=new Map()
export function receipts(ctx,house){
  if(house==null&&!ctx.practice)throw Error('Ordinary mail uses server read markers.')
  const key=house==null?'practice-letters:'+ctx.account:
    ['blockshire','mail',ctx.a.PaidDraw,ctx.account,house].join(':')
  const memory=ctx.mailMemory||temporary
  const local=!ctx.practice
  function get(){
    let raw=memory.get(key)
    if(local&&raw==null)try{raw=localStorage.getItem(key)}catch{}
    try{
      const value=JSON.parse(raw||'0')
      const prefix=typeof value==='number'?value:value.prefix
      if(Number.isSafeInteger(prefix)&&prefix>=0)return {prefix,seen:new Set((value.seen||[]).filter(i=>Number.isSafeInteger(i)&&i>=prefix))}
    }catch{}
    return {prefix:0,seen:new Set()}
  }
  function mark(index,all=false){
    const state=get()
    if(all)state.prefix=Math.max(state.prefix,index)
    else if(index>=state.prefix)state.seen.add(index)
    while(state.seen.delete(state.prefix))state.prefix++
    const seen=[...state.seen].filter(i=>i>=state.prefix)
    const raw=seen.length?JSON.stringify({prefix:state.prefix,seen}):String(state.prefix)
    if(local)try{localStorage.setItem(key,raw);memory.delete(key);return}catch{}
    memory.set(key,raw)
  }
  return {
    read:i=>{const {prefix,seen}=get();return i<prefix||seen.has(i)},
    unread:n=>{const {prefix,seen}=get();return Math.max(0,n-prefix-[...seen].filter(i=>i<n).length)},
    mark:i=>mark(i),all:count=>mark(count,true)
  }
}
export function asCount(n){
  const count=Number(n)
  if(!Number.isSafeInteger(count)||count<0)throw Error('Invalid mailbox count.')
  return count
}
export async function hasMail(ctx,house,at){
  const {account,c}=ctx
  // The game loop refreshes the off-chain badge separately. Do not await
  // an authentication prompt or a network request while loading a farm.
  if(!ctx.practice&&ctx.social?.connected&&ctx.social.unread>0)return true
  if(house==null||!c?.PaidDraw)return false
  try{
    const count=asCount(await c.FarmRoster.mailCount(account,house,at))
    return receipts(ctx,house).unread(count)>0
  }catch{return false}
}
export async function loadPage(count,cursor,fetchAt,size=5){
  const next=Math.max(0,Math.min(cursor,count)-size)
  const entries=await Promise.all(Array.from({length:Math.min(count,cursor)-next},async(_,offset)=>{
    const index=Math.min(count,cursor)-1-offset
    return {index,value:await fetchAt(index)}
  }))
  return {next,entries}
}
