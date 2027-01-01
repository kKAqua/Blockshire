import {getDesign,registered,coverURL} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'

export function styleRows(rows){
  const result=rows.slice()
  for(const kind of [10,11,12]){
    const collection=kind===11?'Items':'Farm'
    for(const {id,base,name} of registered(kind)){
      if(rows.some(r=>r.collection===collection&&String(r.id)===id))continue
      result.push({collection,id,base,name,kind,image:coverURL(collection,id)})
    }
  }
  return result
}

// Pin holdings to the block used for the rest of the bag. Avoid requests for
// empty categories, including every world before its first new style.
export async function readStyleStock(c,owner,at){
  const stock={}
  await Promise.all([['Farm',[10,12]],['Items',[11]]].map(async([collection,kinds])=>{
    const ids=kinds.flatMap(kind=>registered(kind).map(row=>BigInt(row.id)))
    for(let i=0;i<ids.length;i+=96){
      const part=ids.slice(i,i+96)
      const result=await c[collection].balanceOfBatch(part.map(()=>owner),part,at)
      if(result.length!==part.length)throw Error('Incomplete style balances.')
      part.forEach((id,index)=>{stock[collection+':'+id]=result[index]})
    }
  }))
  return stock
}

export function stylePlan(id,restore){
  const row=getDesign(10,id)??getDesign(12,id)
  if(!row||typeof restore!=='boolean')throw Error('Unknown Farm style.')
  const label=row.name+' #'+row.id,original='Farm #'+row.base
  const [source,destination]=restore?[label,original]:[original,label]
  return {title:'Change Farm style',summary:'Exchange one '+source+' for one '+destination+
    '. No SEED fee. This replaces the source item. You can exchange it back before use.',
    steps:[{target:'Farm',method:'exchangeDesign',args:[BigInt(row.id),1n,restore]}]}
}

function balance(s,id){
  const index=id%1000
  if(id<5000)return s.journey.garden.stock[index+(id>=4000?16:0)]
  return s.goods[index+(id>=6000?11:0)]
}

export function styleBag(el,{rows,state,send,assignSlot,close},tile,button){
  if(!state.styleStock)return
  for(const row of rows){
    if(![10,11,12].includes(row.kind))continue
    const owned=state.styleStock[row.collection+':'+row.id]??0n
    const canStyle=row.kind!==11&&balance(state,row.base)>0n
    if(!owned&&!canStyle)continue
    const card=tile(el,row,(row.kind===12?'Adoption voucher · ':'')+'× '+owned)
    if(owned&&row.kind===12)assignSlot?.(card,{...row,id:BigInt(row.id)},close)
    if(canStyle)button(card,'Use 1 × #'+row.base,()=>send(stylePlan(row.id,false)),'text')
    if(owned&&row.kind!==11)button(card,'Return 1 to #'+row.base,()=>send(stylePlan(row.id,true)),'text')
  }
}
