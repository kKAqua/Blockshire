import {condition,readVitals} from './vitality.mjs?v=59168fbcf837e261'
import {toolGauge} from './balance.mjs?v=59168fbcf837e261'
import {vendors} from './tool-actions.mjs?v=59168fbcf837e261'
// A quote identifies a single zero-based step. Never approve an inferred price.
const check=(ok,message='Expansion changed. Refresh the farm.')=>{if(!ok)throw Error(message)}
const seed=value=>{
  const unit=10n**18n, fraction=(value%unit).toString().padStart(18,'0').replace(/0+$/,'')
  return (value/unit).toLocaleString('en-US')+(fraction?'.'+fraction:'')+' SEED'
}
const kinds=[
  {id:7004,label:'Plot',name:'Hoe',max:9,read:'unlockedPlots'},
  {id:7005,label:'Pen',name:'Hammer',max:3,read:'unlockedPens'},
]
// Both screens use the same pinned board (or its practice counterpart).
// A replacement is a separate action. Never add its price to an approval.
export function hoeBudget(state,missing,cost,balance){
  const tool=state.tools?.find(t=>t.id===7004)
  const need='Need '+missing+' more hoe durability. '
  if(!tool)return need+'Check the Workshop for another hoe.'
  if(!vendors(state.npcs||[],7004).length)return need+'No hoe seller is available.'
  if(state.mint)return need+'Workshop minting is paused.'
  const free=tool.claimed===false
  if(!free&&(state.trade||!tool.price))return need+'No Workshop offer available.'
  const total=cost+(free?0n:tool.price)
  return need+(free?'Claim your free hoe at the Workshop.':'Buy a hoe separately at the Workshop for '+seed(tool.price)+'.')+
    ' Total · '+seed(total)+(balance<total?' · '+seed(total-balance)+' short.':'.')
}
function kind(pen,index){
  const k=kinds[Number(pen)]
  check(typeof pen==='boolean'&&Number.isInteger(index)&&index>=(pen?0:1)&&index<k.max)
  return k
}

// Inventory spends the oldest tools first. Only read as many tools as
// required, even if the player holds a large stack of pristine hoes.
async function durability(c,account,k,held,wearCost,at){
  let available=0n,count=0
  while(BigInt(count)<held&&available<wearCost){
    const spent=await c.Items.toolWear(account,k.id,count,at)
    check(spent>=0n)
    available+=toolGauge({id:k.id,limit:k.limit,wear:spent}).left
    count++
  }
  return {available,count}
}

export async function expansionQuote(ctx,pen,index,blockTag){
  const {state,c,a,account}=ctx,k=kind(pen,index)
  check(state.playing&&state.account===account)
  const at={blockTag:blockTag??Number(await ctx.provider.send('eth_blockNumber',[]))}
  const [next,[cost,wearCost],held,balance,allowance,paused,playing,limit,vitals]=await Promise.all([
    c.Workshop[k.read](account,at),c.Workshop.expansionCost(pen,index,at),
    c.Items.balanceOf(account,k.id,at),c.Seed.balanceOf(account,at),
    c.Seed.allowance(account,a.Workshop,at),c.RoundPolicy.paused(4,at),c.Homestead.canPlay(account,at),c.TalentLogic.durability(k.id,at),
    state.vitals?readVitals(c,account,at):null,
  ])
  check(playing&&cost>0n&&wearCost>0n&&wearCost<=limit&&index>=Number(next))
  check(!state.vitals||vitals)
  const status=vitals?condition(vitals):null
  const wear=wearCost-wearCost*BigInt(status?.wear||0)/10000n
  const {available,count}=await durability(c,account,{...k,limit},held,wear,at)
  const reason=Number(next)!==index?'Unlock '+k.label.toLowerCase()+' '+(Number(next)+1)+' first.':
    paused?'Expansion is paused.':status?.blocked?'Exhausted. Rest or eat before expanding.':available<wear?
      (pen?'Visit the Workshop in the Market for a hammer.':hoeBudget(state,wear-available,cost,balance)):
    balance<cost?'You need '+seed(cost-balance)+' more.':''
  return {pen,index,cost,wearCost,wear,revision:vitals?.revision,available,count,balance,held,approve:allowance<cost,reason}
}

export async function planExpansion(ctx,shown){
  const {index,pen}=shown,k=kind(pen,index),title='Unlock '+k.label.toLowerCase()+' '+(index+1)
  const selected=()=>check(ctx.heldItem?.()===k.id,'Select the '+k.name.toLowerCase()+' in your hotbar.')
  const validate=async()=>{
    selected()
    const quote=await expansionQuote(ctx,pen,index)
    selected()
    check(!quote.reason,quote.reason)
    for(const key of ['cost','wearCost','wear','revision','count','available','approve'])check(quote[key]===shown[key])
  }
  await validate()
  const steps=[]
  if(shown.approve)steps.push({target:'Seed',method:'approve',args:[ctx.a.Workshop,shown.cost]})
  steps.push({target:'Workshop',method:'unlockChecked',args:[pen,index,shown.cost,shown.wearCost]})
  const hammer=shown.count===1&&shown.available===shown.wear?'break one hammer':'use '+shown.wear+' hammer durability'
  const summary='Spend '+seed(shown.cost)+' and '+(pen?hammer+' to open three animal spots.':
    'use '+shown.wear+' durability across '+shown.count+' hoe'+(shown.count===1?'':'s')+' to open one plot.')
  return {title,summary:summary+(shown.wear<shown.wearCost?' Energized discount included. Base cost is '+shown.wearCost+' if the bonus expires.':''),steps,validate}
}

export async function renderExpansion(host,ctx,pen,index){
  const k=kind(pen,index)
  const el=(tag,text,cls)=>{
    const e=document.createElement(tag)
    if(text)e.textContent=text
    if(cls)e.className=cls
    host.append(e)
    return e
  }
  const selected=()=>ctx.heldItem?.()===k.id
  if(!selected()){
    el('h3',k.label+' '+(index+1)+' / '+k.max+' · Locked')
    const next=ctx.state.journey?.garden?.[k.read]
    const tool=ctx.state.tools?.find(t=>t.id===k.id)
    const toolName=k.name.toLowerCase()
    return el('p',index>next?'Unlock '+k.label.toLowerCase()+' '+(Number(next)+1)+' first.':
      tool&&!tool.held?'Get a '+toolName+' from the Workshop in the Market.':'Select the '+toolName+' in your hotbar.')
  }
  const image=ctx.rows.find(r=>r.collection==='Items'&&Number(r.id)===k.id)?.image
  if(image){
    const img=el('img')
    img.src=image
    img.alt=k.name
    img.width=img.height=56
  }
  el('h3',k.label+' '+(index+1)+' / '+k.max+' · Locked')
  el('p',pen?'Each pen holds three animals of one breed. Each unlock costs hammer durability.':
    'Open one plot at a time. Your oldest hoe is used first. If it breaks, the next one covers the rest.')
  const status=el('small','Checking cost…','muted')
  status.setAttribute('role','status')
  const live=()=>selected()&&host.contains(status)&&host.isConnected!==false
  try{
    const q=await expansionQuote(ctx,pen,index,ctx.state.blockTag)
    if(!live())return
    status.textContent='You have '+seed(q.balance)+' · '+q.held+' × '+k.name
    el('strong',seed(q.cost)+' + '+q.wear+(pen?' hammer durability':' hoe durability'))
    if(pen&&q.held)el('small',q.count===1&&q.available===q.wear?'This will break one hammer.':q.available+' hammer durability left.','muted')
    if(!pen&&q.held)el('small',q.available+' durability on the first '+q.count+' hoe'+(q.count===1?'':'s')+'.','muted')
    if(q.reason)el('p',q.reason,'warn')
    else{
      const b=el('button','Unlock '+k.label.toLowerCase()+' '+(index+1)+' · '+seed(q.cost))
      b.type='button'
      b.onclick=async()=>{
        if(b.disabled||!live())return
        b.disabled=true
        try{
          const plan=await planExpansion(ctx,q)
          if(live())await ctx.send(plan)
        }catch(error){status.className='warn';status.textContent=error.message||'Refresh the farm and try again.'}
        finally{b.disabled=false}
      }
    }
  }catch{status.textContent='Unable to confirm this expansion. Refresh and try again.';status.className='warn'}
  if(live()&&ctx.refresh){
    const retry=el('button','Refresh','secondary')
    retry.type='button'
    retry.onclick=()=>ctx.refresh()
  }
}
