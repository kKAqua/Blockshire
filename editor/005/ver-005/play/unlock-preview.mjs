// Public configuration only. No player address, signer, allowance or access
// decision should ever be serialized into a toolbox preview.
import {readUnlockPage,formatPrice,routeKeys} from './unlock-catalog.mjs?v=d04b8ba9a86d74f4'

const round='ver-005-dev'
function localBridge(){
  try{
    if(globalThis.window?.BS)return window.BS
    if(window.parent.location.origin===window.location.origin)return window.parent.BS
  }catch{}
}

export async function publishUnlocks(catalog,at,current,bridge=localBridge()){
  if(!bridge?.saveUnlocks||!bridge.writable)throw Error('请开启工具箱本机存储。')
  const {blockTag:block}=at
  if(!Number.isSafeInteger(block)||block<=0)throw Error('请重新读取本轮区块。')
  await bridge.ready
  const revision=bridge.version('unlocks',round)
  const previous=bridge.read('unlocks',round)
  if(previous?.catalog===catalog.target&&previous.block>block)throw Error('工具箱已有更新的记录。请刷新后重试。')
  const header=await catalog.runner.getBlock(block)
  const rows=[]
  const {items,total,pages}=await readUnlockPage(catalog,0,at)
  for(let page=0;page<pages;page++){
    if(!current())throw Error('轮次已变化，请刷新后重试。')
    for(const e of page?(await readUnlockPage(catalog,page,at)).items:items){
      rows.push({id:Number(e.id),key:e.key,title:e.title,kind:Number(e.kind),scope:Number(e.scope),
        prerequisite:Number(e.prerequisite),price:formatPrice(e.price),open:e.open,revision:Number(e.revision)})
    }
  }
  if(!header?.hash||rows.length!==total||total<3||
      (await catalog.runner.getBlock(block))?.hash!==header.hash||!current())
    throw Error('区块或目录已变化，请刷新后重试。')
  await bridge.saveUnlocks({round,block,catalog:catalog.target,rows},revision)
  return total
}

export function previewRoute(region,bridge=localBridge()){
  if(!Number.isInteger(region)||region<1||region>3)return null
  const data=bridge?.read?.('unlocks',round)
  const item=data?.rows?.[region-1]
  return data?.round===round&&item?.id===region&&item.key===routeKeys[region-1]&&
    item.kind===0&&item.scope===1&&typeof item.open==='boolean'&&typeof item.price==='string'?item:null
}
