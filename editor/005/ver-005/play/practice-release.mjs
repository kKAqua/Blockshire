import {receipts} from './mail-core.mjs?v=d04b8ba9a86d74f4'
import {receipt,seedWei} from './practice.mjs?v=d04b8ba9a86d74f4'
// Disposable Wishing Pool rehearsal. No transaction, provider or shared
// inventory. The Dashboard supplies terms only, never player balances.
import {propertyCaps} from './practice-farms.mjs?v=d04b8ba9a86d74f4'
const seedUnit=10n**18n
const count=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const check=(ok,message)=>{if(!ok)throw Error(message)}
const demo=(kind,guest)=>kind==='house'||kind==='farm'?{
  id:1,category:kind==='house'?1:2,currency:guest?'USDC':'SEED',price:guest?'1':'100',
  supply:3,sold:0,pending:0,open:true,weights:kind==='house'?['70','25','5']:['34','33','33'],
  available:kind==='house'?[15,9,2]:[8,9,9]
}:null
function terms(v){
  if(!v||![1,2].includes(v.category)||!['SEED','USDC'].includes(v.currency)||
    !Number.isSafeInteger(v.id)||v.id<1||typeof v.open!=='boolean'||!count(v.supply,39)||v.supply===0||
    !count(v.sold,v.supply)||!count(v.pending,v.sold)||!Array.isArray(v.weights)||v.weights.length!==3||
    !Array.isArray(v.available)||v.available.length!==3)return
  const {category}=v
  const caps=propertyCaps[category]
  for(let i=0;i<3;i++){
    if(!count(v.available[i],caps[i])||!/^\d{1,20}$/.test(v.weights[i])||BigInt(v.weights[i])>=2n**64n)return
  }
  if(!v.weights.some(w=>BigInt(w)>0n))return
  const stock=v.available.reduce((sum,n,i)=>sum+(BigInt(v.weights[i])?n:0),0)
  if(v.open&&(v.sold===v.supply||v.supply-v.sold>stock))return
  const seed=v.currency==='SEED'
  if(!(seed?/^\d{1,6}$/:/^\d{1,4}(?:\.\d{1,6})?$/).test(v.price))return
  const [whole,fraction='']=String(v.price).split('.')
  const price=seed?BigInt(whole)*seedUnit:BigInt(whole+fraction.padEnd(6,'0'))
  if(price<=0n||price>(seed?160000n*seedUnit:1000000000n))return
  return {id:BigInt(v.id),category,currency:seed?'Seed':'USDC',price,
    supply:v.supply,sold:v.sold,pending:v.pending,open:v.open&&v.sold<v.supply,
    weights:v.weights.map(BigInt),remaining:v.available.slice(),ticket:null}
}
export function practiceRelease(s,farms,{bridge,query=new URLSearchParams(),random=Math.random}={}){
  let batch,balance=1000_000000n,stamp='',revision=0
  const history=new Map(),inboxes=new Map(),read=new Map()
  const house=()=>farms.roster().bindings.find(b=>b.key===farms.active)?.house
  function sync(){
    let value
    try{value=bridge?.read?.('draw')}catch{}
    value??=demo(query.get('draw'),query.get('character')==='none')
    const next=JSON.stringify(value??null)
    if(next===stamp)return
    stamp=next
    ++revision
    batch=terms(value)
    if(!batch)return
    // A mailbox notification is issued once per attached house on launch.
    // Moving a house does not clone the announcement or mark other homes read.
    const first=!history.has(batch.id)
    history.set(batch.id,batch)
    if(first&&batch.open)for(const binding of farms.roster().bindings){
      const token=binding.house
      if(token==null)continue
      const ids=inboxes.get(token)??[]
      ids.unshift(batch.id)
      inboxes.set(token,ids)
    }
  }
  sync()
  function previewRelease(){
    if(!batch)return null
    const remaining=batch.remaining.map((n,i)=>Math.min(n,propertyCaps[batch.category][i]-farms.issued(batch.category,i)))
    return {...batch,revision,remaining,weights:batch.weights.slice(),
      balance:batch.currency==='Seed'?seedWei(s.seed):balance}
  }
  function buyPreview(quote){
    sync()
    const current=previewRelease()
    check(current?.open&&current.id===quote?.id&&current.price===quote.price&&current.currency===quote.currency&&
      current.revision===quote.revision,'The batch changed. Review the new terms.')
    check(current.balance>=current.price,'Insufficient practice balance.')
    const weights=current.weights.map((n,i)=>current.remaining[i]?n:0n)
    const total=weights.reduce((sum,n)=>sum+n,0n)
    check(total>0n,'No eligible design remains.')
    // This is a visual example only. Wallet play resolves the request on-chain.
    const r=random()
    check(Number.isFinite(r)&&r>=0&&r<1,'Invalid practice roll.')
    let roll=BigInt(Math.floor(r*2**53))*total/2n**53n
    const id=weights.findIndex(w=>(roll-=w)<0n)
    const serial=propertyCaps[batch.category][id]-current.remaining[id]
    const token=batch.category===1?farms.grantHouse(id,serial):farms.grant(id,serial)
    if(batch.currency==='Seed'){
      const paid=Number(batch.price/seedUnit)
      s.seed-=paid
      receipt(s,paid)
      s.drawReceipts.seed+=paid
    }else{
      balance-=batch.price
      s.drawReceipts.usdc+=Number(batch.price)
    }
    batch.remaining[id]=current.remaining[id]-1
    if(++batch.sold===batch.supply)batch.open=false
    ++revision
    batch.ticket={state:4,batchId:batch.id,category:batch.category,tokenId:BigInt(token),design:BigInt(id)}
    return batch.ticket
  }
  function noticeFeed(){
    const token=house(),ids=inboxes.get(token)??[]
    const markers=receipts({practice:true,account:'local',a:{PaidDraw:'practice'},mailMemory:read},token)
    return {house:token,markers,letters:ids.map(id=>history.get(id))}
  }
  function previewMail(){
    const {markers,letters}=noticeFeed()
    markers.all(letters.length)
    return letters
  }
  const unread=()=>{const {markers,letters}=noticeFeed();return markers.unread(letters.length)>0}
  return {sync,previewRelease,buyPreview,noticeFeed,previewMail,unread}
}
