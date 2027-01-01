import {editionRow,kinds,keyOf,validate,validateRegistration} from './catalog-codec.mjs'

// Use a pinned block for counts, IDs and contents. Never mix local previews
// with the verified list that authorizes a sale or an on-chain registration.
export async function readCatalog(catalog,blockTag){
  const at={blockTag},counts=await catalog.counts(at)
  if(counts.length!==13)throw Error('目录版本不匹配')
  const rows=[],seen=new Set()
  for(let kind=1;kind<=13;kind++){
    const genesis=kind<=4?kinds[kind].min-1:0,n=Number(counts[kind-1])
    if(!Number.isSafeInteger(n)||n<genesis)throw Error('目录计数无效')
    for(let start=genesis;start<n;start+=10){
      const page=await Promise.all(Array.from({length:Math.min(10,n-start)},async(_,i)=>{
        const id=String(await catalog.idAt(kind,start+i,at))
        const [base,name,pixels]=await catalog.item(kind,id,at)
        return validate({kind,id,base:Number(base),name,pixels})
      }))
      for(const row of page){
        const key=keyOf(row)
        if(seen.has(key))throw Error('目录 ID 重复')
        seen.add(key)
        rows.push(row)
      }
    }
  }
  return rows
}
export function labelEditions(state,rows){
  for(const r of state.rows){
    const entry=editionRow(rows,r.c,r.g,r.id)
    if(entry)r.zh=r.name=entry.name
  }
  state.designCatalog=rows
  return state
}
export function registration(args,rows){
  if(args.length!==5)throw Error('请核对登记字段')
  const [kind,id,base,name,pixels]=args
  return validateRegistration({kind,id,base,name,pixels},rows)
}
export function confirmed(args,rows){
  const [kind,id,base,name,pixels]=args
  if(!rows.some(r=>r.kind===kind&&r.id===id&&r.base===base&&r.name===name&&r.pixels===pixels))
    throw Error('未读回一致的设计，请核对交易收据')
}
export function requiredEdition(rows,c,g,id,variant){
  const entry=editionRow(rows,c,g,id)
  if(!entry)throw Error('请先在设计目录登记本次编号和世代')
  if(([0,3].includes(c)&&entry.base!==variant)||(c===2&&entry.base+1!==variant))
    throw Error('所选种族、物种或气候与目录模板不一致')
  return entry
}
