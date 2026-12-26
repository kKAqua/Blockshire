// Only inventory represented by the practice game belongs here. Planted fields,
// livestock already in a pen, feeder deposits and Editor preview pets are not bag NFTs.
import {rules,practiceTools,setPracticeTools,toolPrice} from './practice.mjs?v=8e7c9b46398ede94'

const catalog=[
  {id:4001,name:'Carrot',price:12,key:'carrot'},
  {id:4004,name:'Corn',price:16,key:'corn'},
  {id:4006,name:'Strawberry',price:22,key:'strawberry'},
  {id:6001,name:'Milk',price:74,key:'milk'},
  {id:4000,name:'Wheat',price:8,key:'wheat'},
  {id:6000,name:'Egg',price:20,key:'eggs'},
  {id:4002,name:'Potato',price:14,key:'potato'},
  {id:4007,name:'Sugarcane',price:10,key:'sugarcane'},
  {id:4005,name:'Pumpkin',price:50,initial:5},
  {id:6010,name:'Antler',price:92,initial:2},
  {id:5000,name:'Chicken adoption voucher',price:rules.chickenCost,key:'chickens'},
  ...['Watering can','Bucket','Hoe','Hammer','Sickle'].map((name,i)=>
    ({id:7002+i,name,price:rules.toolCost[i],tool:i}))
].map(row=>({...row,collection:row.tool==null?'Farm':'Items'}))

// A bought seed is a loose Farm item until it is planted. A prize that can
// be planted or sold in this lesson goes to the same inventory as a purchase.
function items(s){
  const list=catalog.slice()
  for(const {crop,key,name,cost,sale} of s.crops||[]){
    list.push({collection:'Farm',id:3000+crop,name:name+' Seeds',price:cost,seed:crop})
    if(!sale)continue
    const id=4000+crop,index=list.findIndex(row=>row.id===id)
    if(index<0)list.push({collection:'Farm',id,key,name,price:sale})
    else if(!list[index].key)list[index]={...list[index],key}
  }
  return list
}
const available=(s,row)=>row.seed!=null?s.seeds[row.seed]:row.tool!=null?practiceTools(s,row.tool).length:
  row.key?s[row.key]:s.practicePrizes?.get(row.id)??0
const unlisted=(s,row)=>s.unlisted?.[row.id]??row.initial??0
const itemPrice=(s,row)=>row.tool==null?row.price:toolPrice(s,row.tool)

// Dedicated commodity stock is never available as a prize.
export function practiceInventory(s){
  return items(s).map(row=>({...row,price:itemPrice(s,row),count:unlisted(s,row)})).filter(row=>row.count>0&&row.price>0)
}
export function practiceDiscards(s,design){
  return items(s).flatMap(row=>{
    const count=available(s,row)
    if(!count)return []
    const {collection,id}=row
    const art=design?.rows?.find(r=>r.collection===collection&&Number(r.id)===id)
    return [{collection,id,tokenId:BigInt(id),name:id===5000?row.name:art?.name||row.name,image:art?.image,available:BigInt(count)}]
  })
}

export function discardPractice(s,selected){
  if(!Array.isArray(selected)||!selected.length)throw Error('Choose items from your bag.')
  const seen=new Set(),moves=[],rows=items(s)
  let count=0n,value=0n
  // Re-read the entire selection before the first inventory write. Design rows,
  // images and prices supplied by a caller never determine what moves.
  for(const pick of selected){
    const row=rows.find(r=>r.collection===pick?.collection&&r.id===pick.id&&BigInt(r.id)===pick.tokenId)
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
    value+=amount*BigInt(itemPrice(s,row))
  }
  s.unlisted??={}
  for(const {row:{id,key,tool,seed},units,stock,left} of moves){
    if(tool!=null){
      const queue=practiceTools(s,tool,true)
      const worn=s.storedTools??={}
      worn[id]=[...(worn[id]||[]),...queue.splice(0,units)]
      setPracticeTools(s,tool,queue)
      if(tool===0)s.can=0
      if(tool===1)s.bucket=0
    }else if(seed!=null)s.seeds[seed]=left
    else if(key)s[key]=left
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
  }else throw Error('Prize inventory changed.')
  if(tool!=null){
    setPracticeTools(s,tool,[...practiceTools(s,tool,true),s.storedTools[id].shift()])
  }else if(row.seed!=null)s.seeds[row.seed]++
  else if(key)s[key]++
  else{
    s.practicePrizes??=new Map()
    s.practicePrizes.set(id,(s.practicePrizes.get(id)||0)+1)
  }
}
