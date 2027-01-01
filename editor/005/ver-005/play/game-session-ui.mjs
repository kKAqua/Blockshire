import {formatEther,parseEther} from '../ethers.min.js'
import {durations} from './game-session.mjs?v=d04b8ba9a86d74f4'

const categories=[
  [1,'Farm · draw water, sow, water, fertilize, harvest and clear plots'],
  [2,'Ranch · water, feed, boost, collect and change pet followers'],
  [4,'Daily life · eat, sleep, wake, brew and drink'],
  [8,'Tasks · accept requests, record rain and claim watering rewards'],
  [16,'SEED · buy seeds, tools, feed, fertilizer or meals, and scout'],
  [32,'Wishing Pool · donate SEED'],
  [64,'Inventory · deliver goods for rewards and craft supplies']
]
const titles=['30 minutes','2 hours','8 hours','24 hours']
const seed=n=>formatEther(n).replace(/\.0$/,'')
const time=n=>new Date(n*1000).toLocaleString()
const selected=mask=>categories.filter(([flag])=>Number(mask)&flag)
const textControl=el=>{
  el.style.cssText='max-width:100%;min-height:36px;padding:5px 8px;font:inherit;border-radius:6px'
  return el
}

export async function renderGameSession({host,session,node,button,valid,open,message,notify}){
  const service=session.gameSession
  const back=()=>open('profile')
  const farm=session.state.farmRoster?.active
  const status=node(host,'p','Checking Base Sepolia…','muted')
  status.setAttribute('role','status')
  const repeat=()=>valid()&&open('gameSession')
  if(!service){
    status.textContent='Game sessions are unavailable for this deployment. Continue with your wallet.'
    button(host,'Back to Wallet',back,'secondary')
    return
  }
  let busy=false
  const run=async(fn,progress,done)=>{
    if(busy||!valid())return
    busy=true
    status.textContent=progress
    status.scrollIntoView?.({block:'nearest'})
    host.setAttribute('aria-busy','true')
    try{
      await fn()
      if(valid())repeat()
      notify(done)
    }catch(error){
      if(valid()){
        status.className='warn'
        status.textContent=message(error)
        status.scrollIntoView?.({block:'nearest'})
      }
    }finally{
      busy=false
      host.setAttribute('aria-busy','false')
    }
  }
  const info=node(host,'article',null,'stack')
  function controls(){
    if(service.current())button(host,'Stop on this device',()=>{
      service.stop()
      repeat()
    },'secondary')
    const box=node(host,'article',null,'stack')
    node(box,'small','Stopping or reloading clears the temporary key on this tab. Signed requests may still settle. To invalidate every device, revoke on-chain.','muted')
    button(box,'Revoke all sessions…',()=>{
      if(busy)return
      box.replaceChildren()
      node(box,'p','End all sessions for this wallet on Base Sepolia? Your wallet pays the network fee. Confirmed actions stay in effect.','warn')
      const actions=node(box,'div',null,'actions')
      button(actions,'Confirm revocation',()=>run(()=>service.revoke(),'Confirm revocation in your wallet. Waiting for Base Sepolia…','All sessions revoked on Base Sepolia.'))
      button(actions,'Cancel',repeat,'secondary')
    },'secondary')
    const links=node(host,'div',null,'actions')
    button(links,'Refresh status',repeat,'secondary')
    button(links,'Back to Wallet',back,'secondary')
  }
  let snapshot
  try{snapshot=await service.inspect()}
  catch(error){
    if(valid()){
      status.textContent=message(error)
      controls()
    }
    return
  }
  if(!valid())return
  const {session:grant,policy}=snapshot
  const pending=service.pending()
  if(grant){
    status.textContent=(grant.farm===farm?'Active':'Paused on this farm')+' · Farm #'+grant.farm+' · Ends '+time(grant.validUntil)
    node(info,'strong','Remaining this session')
    node(info,'p',(grant.actionLimit-grant.actionsUsed)+' actions · '+(grant.itemLimit-grant.itemsUsed)+' item units · '+
      seed(grant.seedLimit-grant.seedSpent)+' SEED')
    if(pending)node(info,'small',pending.issue||'A request is pending. Confirmed usage appears after settlement.','warn')
    for(const [flag,title] of selected(grant.permissions))node(info,'small',title+(flag>=16?' · Confirm in game':''))
    const id=textControl(node(node(info,'label','Public grant ID','stack'),'input'))
    id.value=grant.id
    id.readOnly=true
    id.onclick=()=>id.select()
    node(info,'small','Other actions need wallet confirmation. All sponsored actions remain on-chain.','muted')
  }else if(!service.relayURL||!policy.permissions||!session.state.playing||farm===undefined||session.pending()){
    status.textContent=session.pending()?'Check your pending request before starting another session.':
      !service.relayURL||!policy.permissions?'Sessions are unavailable. Continue with your wallet.':'Equip a farm and enter the game first.'
  }else{
    status.textContent='Farm #'+farm+' · Base Sepolia · One wallet signature'
    node(info,'strong','Choose the actions this tab may sign')
    node(info,'small','Routine clicks run immediately. Up to nine chores can settle together. One failed action cancels the whole group. Supplies, stamina and tool wear still apply.','muted')
    const choices=[]
    for(const [flag,title] of selected(policy.permissions)){
      if(flag>=16&&!choices.some(c=>c.flag>=16))node(info,'strong','Confirm each use in game')
      const label=node(info,'label',null,'row')
      label.style.flexWrap='nowrap'
      const toggle=node(label,'input')
      toggle.type='checkbox'
      toggle.checked=flag<16
      toggle.style.cssText='min-width:20px;width:20px;height:20px'
      node(label,'span',title)
      choices.push({flag,toggle})
    }
    const grid=node(info,'div',null,'grid')
    grid.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,135px),1fr))'
    const label=title=>node(grid,'label',title,'stack')
    const duration=textControl(node(label('Real time'),'select'))
    const options=durations.filter(n=>n<=policy.maxDuration)
    for(const n of options)node(duration,'option',titles[durations.indexOf(n)]).value=String(n)
    duration.value=String(options.includes(7200)?7200:options[0])
    const input=(title,max,value)=>{
      const el=textControl(node(label(title+' · max '+max),'input'))
      el.inputMode='numeric'
      el.value=String(value)
      el.maxLength=24
      return el
    }
    const actions=input('Actions',policy.maxActions,Math.min(100,Number(policy.maxActions)))
    const items=input('Item units',policy.maxItems,Math.min(100,Number(policy.maxItems)))
    const cap=input('SEED',seed(policy.maxSeed),0)
    cap.inputMode='decimal'
    const spend=choices.find(x=>x.flag===16)?.toggle,wish=choices.find(x=>x.flag===32)?.toggle
    function update(){
      cap.disabled=!spend?.checked
      if(cap.disabled)cap.value='0'
      if(wish){
        wish.disabled=cap.disabled
        if(wish.disabled)wish.checked=false
      }
    }
    if(spend){
      spend.disabled=!policy.maxSeed
      spend.onchange=update
    }
    update()
    node(info,'small','These caps cover the entire session. SEED payments require an existing allowance. Purchases with approvals, trading, transfers and asset binding still use your wallet.','muted')
    node(info,'small','The sponsor at '+new URL(service.relayURL).host+' receives your public address and signed actions, sees your IP and pays network fees while funding is available.','muted')
    node(info,'small','Your temporary key stays in memory. Only enable sessions on a trusted device. Policy changes invalidate existing grants.','muted')
    button(info,'Enable game session',()=>run(()=>{
      if(!/^\d{1,5}$/.test(items.value)||!/^\d{1,5}$/.test(actions.value)||!/^\d{1,4}(\.\d{1,18})?$/.test(cap.value))
        throw Error('Enter whole item and action limits. Only SEED accepts decimals.')
      const permissions=choices.reduce((mask,{flag,toggle})=>toggle.checked?mask|flag:mask,0)
      return service.start({permissions,duration:Number(duration.value),seedLimit:parseEther(cap.value),
        actionLimit:BigInt(actions.value),itemLimit:BigInt(items.value)},valid)
    },'Check the farm, limits and expiry in your wallet…','Game session enabled for farm #'+farm+'.'))
  }
  controls()
}
