// Only inventory represented by the practice game belongs here. Planted fields,
// livestock already in a pen, feeder deposits and Editor preview pets are not bag NFTs.
import {rules,practiceTools,setPracticeTools} from './practice.mjs?v=249a598bcb6844b5'

const catalog=[
  {id:4000,name:'Wheat',price:rules.wheatSale,key:'wheat'},
  {id:6000,name:'Egg',price:rules.eggSale,key:'eggs'},
  {id:4005,name:'Pumpkin',price:50,initial:5},
  {id:6010,name:'Antler',price:92,initial:2},
  {id:5000,name:'Chicken adoption voucher',price:rules.chickenCost,key:'chickens'},
  ...['Watering can','Bucket','Hoe','Hammer','Sickle'].map((name,i)=>
    ({id:7002+i,name,price:rules.toolCost[i],tool:i}))
].map(row=>({...row,collection:row.tool==null?'Farm':'Items'}))

const available=(s,row)=>row.tool!=null?practiceTools(s,row.tool).length:
  row.key?s[row.key]:s.practicePrizes?.get(row.id)??0
const unlisted=(s,row)=>s.unlisted?.[row.id]??row.initial??0

// Keep listed produce separate from incoming donations. Neither a shop purchase
// nor an admin's listing is simulated by the bin. Both sources are drawable.
export function practiceInventory(s){
  return catalog.map(row=>({...row,count:(s.stock[row.key]??0)+unlisted(s,row)})).filter(row=>row.count>0)
}
export function practiceDiscards(s,design){
  return catalog.flatMap(row=>{
    const count=available(s,row)
    if(!count)return []
    const {collection,id}=row
    const art=design?.rows?.find(r=>r.collection===collection&&Number(r.id)===id)
    return [{collection,id,tokenId:BigInt(id),name:id===5000?row.name:art?.name||row.name,image:art?.image,available:BigInt(count)}]
  })
}

export function discardPractice(s,selected){
  if(!Array.isArray(selected)||!selected.length)throw Error('Choose items from your bag.')
  const seen=new Set(),moves=[]
  let count=0n,value=0n
  // Re-read the entire selection before the first inventory write. Design rows,
  // images and prices supplied by a caller never determine what moves.
  for(const pick of selected){
    const row=catalog.find(r=>r.collection===pick?.collection&&r.id===pick.id&&BigInt(r.id)===pick.tokenId)
    if(!row||seen.has(row.id))throw Error('Invalid or duplicate item.')
    seen.add(row.id)
    const n=available(s,row),amount=pick.amount
    if(typeof amount!=='bigint'||amount<=0n||amount>BigInt(n)||pick.available!==BigInt(n)){
      throw Error('Your bag changed. Review the quantities again.')
    }
    const units=Number(amount),stock=unlisted(s,row)+units
    if(!Number.isSafeInteger(stock))throw Error('Invalid inventory amount.')
    moves.push({row,units,stock,left:n-units})
    count+=amount
    value+=amount*BigInt(row.price)
  }
  s.unlisted??={}
  for(const {row:{id,key,tool},units,stock,left} of moves){
    if(tool!=null){
      const queue=practiceTools(s,tool)
      const worn=s.storedTools??={}
      worn[id]=[...(worn[id]||[]),...queue.splice(0,units)]
      setPracticeTools(s,tool,queue)
      if(tool===0)s.can=0
      if(tool===1)s.bucket=0
    }else if(key)s[key]=left
    else if(left)s.practicePrizes.set(id,left)
    else s.practicePrizes.delete(id)
    s.unlisted[id]=stock
  }
  return {count,value}
}

export function deliverPracticePrize(s,row){
  const {id,tool,key}=row
  // Match OfficialStore.releaseWish: leave the shop listing intact while
  // unlisted copies remain. Tool durability travels in transfer order.
  const stock=unlisted(s,row)
  if(stock){
    s.unlisted??={}
    s.unlisted[id]=stock-1
  }else s.stock[key]--
  if(tool!=null){
    setPracticeTools(s,tool,[...practiceTools(s,tool),s.storedTools[id].shift()])
  }else if(key)s[key]++
  else{
    s.practicePrizes??=new Map()
    s.practicePrizes.set(id,(s.practicePrizes.get(id)||0)+1)
  }
}
