import {formatPrice,parsePrice} from './unlock-catalog.mjs'

export const kinds=['区域','设施','功能']
export const scopes=['玩家钱包','农场 NFT']
export const status=open=>open?'开放':'停售'
const integer=(value,max)=>/^(0|[1-9][0-9]{0,77})$/.test(value)&&BigInt(value)<=max
const assert=(ok,text)=>{if(!ok)throw Error(text)}
const wallet=value=>/^0x[0-9a-fA-F]{40}$/.test(value)&&!/^0x0{40}$/.test(value)
const money=price=>formatPrice(price)+' SEED'

export function createArgs({key,title,kind,scope,prerequisite,price,open}){
  assert(/^[a-z0-9-]{1,32}$/.test(key),'标识应为 1 至 32 个小写英文字母、数字或连字符。')
  assert(title.trim()===title&&title.length&&!/[\u0000-\u001f\u007f]/u.test(title)&&new TextEncoder().encode(title).length<=64,
    '名称不能为空或包含控制字符，UTF-8 编码最多 64 字节。')
  assert(integer(kind,2n)&&integer(scope,1n)&&typeof open==='boolean','请核对分类、归属和开放状态。')
  assert(integer(prerequisite,4294967295n),'请输入有效的前置项目编号，留空表示没有前置条件。')
  return [key,title,Number(kind),Number(scope),Number(prerequisite),String(parsePrice(price)),open]
}

export function termsArgs(item,price,open){
  const next=parsePrice(price)
  assert(typeof open==='boolean'&&(next!==item.price||open!==item.open),'价格和开放状态没有变化。')
  return [String(item.id),String(next),open,String(item.revision)]
}

// Do not conflate Farm #0 with a wallet entitlement. Scope comes from the
// permanent resource, never a mutable choice in the player lookup form.
export async function inspectPlayer(c,item,player,farm,at){
  assert(wallet(player),'请核对玩家钱包地址。')
  assert(integer(farm,(1n<<256n)-1n)&&(item.scope===1n||farm==='0'),'请核对完整的农场 Token ID。')
  if(item.scope===1n)assert(await c.Farms.ownerOf(farm,at)===player,'农场持有人不符，请重新查询。')
  assert(await c.UnlockCatalog.applicable(item.id,player,farm,at),'该农场不适用此区域，请核对农场地形。')
  const [active,owned,ready]=await Promise.all([
    c.Genesis.active(player,at),c.UnlockCatalog.hasAccess(item.id,player,farm,at),
    !item.prerequisite||c.UnlockCatalog.hasAccess(item.prerequisite,player,farm,at),
  ])
  const reason=owned?'已解锁':!active?'玩家尚未激活':!item.open?'项目已停售':!ready?'请先解锁前置项目 #'+item.prerequisite:''
  return {owned,reason,subject:player+(item.scope===1n?' · 农场 #'+farm:''),args:[String(item.id),player,farm,String(item.revision)]}
}

// Rechecked both at review and at the wallet boundary. The contract also
// checks the expected revision, owner, pause state and entitlement at inclusion.
export async function checkUnlock(c,{method,args},at){
  const catalog=c.UnlockCatalog
  if(method==='create'){
    const [key,title,kind,scope,prerequisite,price,open]=args
    createArgs({key,title,kind,scope,prerequisite,price:formatPrice(BigInt(price)),open})
    assert(await catalog.idOf(key,at)===0n,'标识已经登记，请使用其他标识。')
    if(prerequisite)assert((await catalog.get(prerequisite,at)).scope===BigInt(scope),'前置项目必须存在，且与新项目的归属相同。')
    return
  }
  assert(method==='setTerms'||method==='grant','不支持该操作。')
  const item=await catalog.get(args[0],at)
  assert(item.id===BigInt(args[0])&&item.revision===BigInt(args.at(-1)),'项目已变化，请刷新后重试。')
  if(method==='grant'){
    const {reason}=await inspectPlayer(c,item,args[1],args[2],at)
    assert(!reason,reason)
  }else termsArgs(item,formatPrice(BigInt(args[1])),args[2])
}

export function recordUnlock(item,name,args){
  item.unlock=Array.from(args,x=>typeof x==='bigint'?String(x):x)
  const [id,a,b,c,d,,granted]=args
  if(name==='Created')item.label='新增解锁项目 #'+id+' · '+a
  if(name==='TermsChanged')item.label='解锁项目 #'+id+' · '+money(a)+' · '+status(b)+' · 版本 '+c
  if(name==='Unlocked')item.label='项目 #'+id+' · '+(granted?'管理员授予':money(d))+' · '+a
}

export async function verifyUnlock(c,state,hash,{method,args}){
  const name={create:'Created',setTerms:'TermsChanged',grant:'Unlocked'}[method]
  const events=state.history.filter(e=>e.contract==='UnlockCatalog'&&e.event===name&&e.tx===hash)
  const check=ok=>assert(ok,'未读回一致的解锁记录，请核对交易收据。')
  check(name&&events.length===1&&events[0].unlock)
  const seen=events[0].unlock,id=seen[0],at={blockTag:state.block}
  const matches=expected=>check(seen.length===expected.length&&seen.every((v,i)=>v===expected[i]))
  const catalog=c.UnlockCatalog
  if(method==='grant'){
    const [,player,farm,revision]=args
    matches([args[0],player,farm,state.account,'0',revision,true])
    const item=await catalog.get(id,at)
    const owner=item.scope===1n?await c.Farms.ownerOf(farm,at):player
    check(await catalog.hasAccess(id,owner,farm,at))
    return '已授予项目 #'+id+(owner===player?'':'，农场已转让')
  }
  const item=await catalog.get(id,at)
  if(method==='create'){
    matches([id,...args.map(x=>typeof x==='number'?String(x):x)])
    check(await catalog.idOf(args[0],at)===item.id&&item.key===args[0]&&item.title===args[1]&&
      item.kind===BigInt(args[2])&&item.scope===BigInt(args[3])&&item.prerequisite===BigInt(args[4]))
  }else matches([args[0],args[1],args[2],String(BigInt(args[3])+1n)])
  const revision=method==='create'?1n:BigInt(args[3])+1n
  check(item.id===BigInt(id)&&item.revision>=revision)
  if(item.revision===revision)check(item.price===BigInt(seen.at(method==='create'?-2:1))&&item.open===seen.at(method==='create'?-1:2))
  return '项目 #'+id+' · '+status(item.open)+' · '+money(item.price)+(item.revision>revision?'（后续已有更新）':'')
}
