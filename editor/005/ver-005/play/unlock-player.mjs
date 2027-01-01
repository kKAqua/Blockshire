import {bindUnlocks,unlockHash,readUnlockPage,formatPrice,routeKeys} from './unlock-catalog.mjs?v=d04b8ba9a86d74f4'

const requireThat=(ok,reason)=>{if(!ok)throw Error(reason)}
const changed='The unlock changed. Refresh the list and review it again.'
const unavailable='This region is unavailable.'
const activeFarm=session=>session.state.farmRoster?.active
const asFarm=(scope,key)=>scope===0n?0n:key==null?null:BigInt(key)
const priceLabel=price=>price?formatPrice(price)+' SEED':'Free'
const kinds=['Region','Facility','Feature']
const native=id=>id<=3n

export async function connectUnlocks(c,a,provider,Contract,digest){
  const contract=await bindUnlocks(c,{blockTag:await provider.getBlockNumber()},Contract,digest)
  if(!contract)return
  const address=contract.target
  requireThat(!a.UnlockCatalog||a.UnlockCatalog===address,'Unexpected unlock catalog.')
  c.UnlockCatalog=contract
  a.UnlockCatalog=address
  return {address,codeHash:unlockHash}
}

// Keep catalog actions isolated. Never accept an unpaired approval, a batch
// mixed with unrelated actions, a delegated farm call or an admin method.
export function validUnlockPlan(a,steps){
  const order=steps.at(-1)
  if(!a.UnlockCatalog||!a.Seed||order?.target!=='UnlockCatalog'||order.method!=='purchase'||
      !Array.isArray(order.args)||order.args.length!==4)return false
  const [id,farm,price,revision]=order.args
  const uint=(value,bits)=>typeof value==='bigint'&&value>=0n&&value<(1n<<bits)
  if(!uint(id,32n)||!id||!uint(farm,256n)||!uint(price,128n)||!uint(revision,32n)||!revision)return false
  if(order.farmKey===undefined?farm!==0n:
      !Number.isSafeInteger(order.farmKey)||order.farmKey<0||BigInt(order.farmKey)!==farm)return false
  if(steps.length===1)return true
  const first=steps[0]
  return steps.length===2&&price>0n&&first?.target==='Seed'&&first.method==='approve'&&
    first.farmKey===undefined&&Array.isArray(first.args)&&first.args.length===2&&
    first.args[0]===a.UnlockCatalog&&first.args[1]===price
}

export function unlockPlan(item,selected,spender,allowance){
  const {id,price,revision,scope,title,key}=item
  const farm=asFarm(scope,selected)
  requireThat(farm!==null,'Equip a farm first.')
  const steps=[]
  if(price>allowance)steps.push({target:'Seed',method:'approve',args:[spender,price]})
  const order={target:'UnlockCatalog',method:'purchase',args:[id,farm,price,revision]}
  if(scope===1n)order.farmKey=selected
  steps.push(order)
  const binding=scope===0n?'Permanently linked to this wallet.':
    'Follows Farm #'+farm+' when transferred. This cancels its in-game listing.'
  return {title:'Unlock '+title,summary:key+' · '+priceLabel(price)+' once · '+binding+' Wallet gas applies.',steps}
}

async function eligible(c,account,item,farm,at){
  const catalog=c.UnlockCatalog
  const [owned,ready]=await Promise.all([
    catalog.hasAccess(item.id,account,farm,at),
    item.prerequisite===0n||catalog.hasAccess(item.prerequisite,account,farm,at)
  ])
  return {owned,ready}
}

// Runs before opening the wallet, including before an approval in a grouped
// request. The contract independently checks the same quote at execution.
export async function checkUnlockIntent(c,account,roster,steps,provider){
  const order=steps.at(-1)
  if(order?.target!=='UnlockCatalog')return
  const [id,farm,price,revision]=order.args
  const at={blockTag:await provider.getBlockNumber()}
  const [item,balance,paused,active]=await Promise.all([
    c.UnlockCatalog.get(id,at),c.Seed.balanceOf(account,at),
    c.RoundPolicy.paused(native(id)?6:4,at),c.Genesis.active(account,at)
  ])
  requireThat(active&&!paused&&item.open&&item.id===id&&item.price===price&&item.revision===revision,changed)
  requireThat(balance>=price,'Not enough SEED.')
  if(item.scope===1n){
    requireThat(order.farmKey===roster?.active&&farm===asFarm(1n,roster?.active)&&
      await c.UnlockCatalog.applicable(id,account,farm,at),'Farm holder or selection changed. Refresh your farms.')
  }else requireThat(item.scope===0n&&farm===0n&&order.farmKey===undefined,changed)
  const {owned,ready}=await eligible(c,account,item,farm,at)
  requireThat(!owned&&ready,changed)
}

// The original three encounters retain their Habitat repair flags. Their
// offer and progress now come through the same API as future regions.
export async function readRoute(c,account,region,selected,at){
  const book=c.UnlockCatalog,id=BigInt(region+1)
  requireThat(selected!=null&&routeKeys[region],unavailable)
  const farm=BigInt(selected)
  const [item,repaired,paused,applicable]=await Promise.all([
    book.get(id,at),book.hasAccess(id,account,farm,at),c.RoundPolicy.paused(6,at),
    book.applicable(id,account,farm,at)
  ])
  requireThat(applicable&&item.id===id&&item.scope===1n&&item.key===routeKeys[region],unavailable)
  return {repaired,repairOpen:item.open,repairPaused:paused,repairPrice:formatPrice(item.price),repairRevision:item.revision}
}

export async function repairPlan({c,account,state,provider}){
  const camp=state.ranch.camp,book=c.UnlockCatalog,selected=state.farmRoster?.active
  const at={blockTag:await provider.getBlockNumber()}
  const [item,allowance]=await Promise.all([
    book.get(camp.region+1,at),c.Seed.allowance(account,book.target,at)
  ])
  requireThat(item.id===BigInt(camp.region+1)&&item.key===routeKeys[camp.region]&&item.scope===1n&&
    item.open&&item.revision===camp.repairRevision&&formatPrice(item.price)===camp.repairPrice,changed)
  const plan=unlockPlan(item,selected,book.target,allowance)
  plan.summary+=' Scout separately when conditions are met.'
  return plan
}

async function regionAt(catalog,key,at){
  requireThat(catalog&&typeof key==='string'&&/^[a-z0-9-]{1,32}$/.test(key),unavailable)
  const id=await catalog.idOf(key,at)
  requireThat(id>0n,unavailable)
  const item=await catalog.get(id,at)
  requireThat(item.id===id&&item.kind===0n&&item.key===key,unavailable)
  return item
}

// Authored scenes own their navigation callback. Nothing in the catalog can
// supply code, a URL, a contract target or transaction data.
export function regionGate(session,current,open){
  const valid=farm=>current()&&session.state.playing&&activeFarm(session)===farm
  return {
    async regionAccess(key){
      const farm=activeFarm(session)
      if(!valid(farm))return false
      try{
        const {provider,c,account}=session
        const at={blockTag:await provider.getBlockNumber()}
        const item=await regionAt(c.UnlockCatalog,key,at)
        const id=asFarm(item.scope,farm)
        if(id===null||!await c.UnlockCatalog.hasAccess(item.id,account,id,at))return false
        await session.identity()
        return valid(farm)
      }catch{return false}
    },
    enterRegion(key,onEnter){
      const farm=activeFarm(session)
      if(!valid(farm)||typeof onEnter!=='function')return false
      return open('unlocks',{key,farm,onEnter})
    }
  }
}

export async function renderUnlocks({host,session,detail,node,button,send,open,valid,close,message}){
  const {account,provider,c}=session
  const {key,page=0,onEnter}=detail
  const selected=activeFarm(session)
  const current=()=>valid()&&selected===activeFarm(session)
  const go=page=>current()&&open('unlocks',{page})
  const status=node(host,'p','Checking unlocks…','muted')
  status.setAttribute('role','status')
  try{
    const at={blockTag:await provider.getBlockNumber()}
    const catalog=c.UnlockCatalog
    requireThat(!!catalog,'Unlocks are unavailable for this deployment.')
    const focused=typeof onEnter==='function'
    if(focused)requireThat(session.state.playing&&selected===detail.farm,unavailable)
    const [{items,pages},paused,routesPaused,balance,allowance]=await Promise.all([
      focused?regionAt(catalog,key,at).then(item=>({items:[item],pages:1})):readUnlockPage(catalog,page,at),
      c.RoundPolicy.paused(4,at),c.RoundPolicy.paused(6,at),
      c.Seed.balanceOf(account,at),c.Seed.allowance(account,catalog.target,at)
    ])
    const rows=(await Promise.all(items.map(async item=>{
      const farm=asFarm(item.scope,selected)
      if(farm===null)return {item,reason:'Equip a farm first.'}
      if(native(item.id)&&!await catalog.applicable(item.id,account,farm,at)){
        requireThat(!focused,unavailable)
        return null
      }
      const {owned,ready}=await eligible(c,account,item,farm,at)
      const reason=owned?'Unlocked':!item.open?'Off sale':(native(item.id)?routesPaused:paused)?'Unlocks paused':
        !ready?'Requires '+(await catalog.get(item.prerequisite,at)).title+' (#'+item.prerequisite+')':
        balance<item.price?'Not enough SEED':''
      return {item,owned,reason}
    }))).filter(Boolean)
    await session.identity()
    if(!current())return
    // A confirmed purchase refreshes this same sheet. Only a fresh read from
    // the selected wallet and farm can enter, never a click or a pending hash.
    if(focused&&rows[0].owned){
      close()
      return onEnter()
    }
    status.textContent=rows.length?formatPrice(balance)+' SEED · One-time unlocks':'No unlocks are listed yet.'
    for(const {item,reason,owned} of rows){
      const box=node(host,'article')
      box.style.overflowWrap='anywhere'
      node(box,'strong',item.title)
      node(box,'p',kinds[Number(item.kind)]+' #'+item.id+' · '+item.key,'muted')
      const scope=item.scope===0n?'Wallet':selected==null?'Farm NFT':'Farm #'+selected
      node(box,'p',scope+(owned?'':' · '+priceLabel(item.price)))
      if(reason)node(box,'p',reason,owned?'':'muted')
      else button(box,'Review unlock',()=>current()&&send(unlockPlan(item,selected,catalog.target,allowance)))
    }
    const nav=node(host,'div',null,'actions')
    if(focused)button(nav,'All unlocks',()=>go(0),'secondary')
    if(page>0)button(nav,'Previous',()=>go(page-1),'secondary')
    if(page+1<pages)button(nav,'Next',()=>go(page+1),'secondary')
  }catch(error){
    if(!current())return
    status.textContent=message(error)
    status.className='warn'
  }
  button(host,'Refresh',()=>current()&&open('unlocks',detail),'secondary')
  button(host,'Back to Wallet',()=>current()&&open('profile'),'secondary')
}
