import {mealNames} from './tavern.mjs?v=3dbdbf28b02f0a67'
import {presentOffer} from './rc7-admission.mjs?v=53d8a5661fdd'
import {node,button,units} from './rc7-panels.mjs?v=orchard-031a0ade'
import {tokenAmount, enabledPrice} from '../ops/onboarding.mjs?v=3dbdbf28b02f0a67'
import {paymentPlan} from './rc7-session.mjs?v=55bf273b7be2'
const label={requestDraw:'Draw a pack',requestAdminDraw:'Draw again from shared supply',claim:'Collect your card',
  deliver:'Complete delivery',equip:'Equip',buy:'Buy',plant:'Plant',fertilize:'Fertilize',water:'Water',harvest:'Harvest',
  claimToolAt:'Claim a free tool',buyToolAt:'Buy a tool',drawWater:'Draw water',fillTrough:'Fill trough',craftAtCost:'Craft supplies',
  recordRain:'Record rain for today’s tasks',acceptAtTerms:'Accept task',listAtFee:'Create listing',cancel:'Cancel listing',buyAt:'Buy from shop',sellAt:'Sell to shop',
  buyAnimalAtPrice:'Buy animal',stableAnimalAt:'Move into pen',collectAt:'Collect produce',removeAnimalAt:'Remove animal',
  feedAcceleratedAt:'Give feed',feedAnimalAt:'Feed animal',repair:'Repair the route',scout:'Explore',feed:'Offer food',expire:'End visit',claimPet:'Welcome pet'}
export function describe({target,method,args},addresses){
  const recipient=()=>{
    const operator=Object.entries(addresses||{}).find(([,address])=>address===args[0])?.[0]
    return (operator||'Contract')+' · '+args[0].slice(0,6)+'…'+args[0].slice(-4)
  }
  if((target==='Apparel'||target==='Furniture')&&method==='buy')return 'Mint 1 × '+target+' #'+args[0]+' · '+args[1]+' SEED to the treasury'
  if(target==='Furniture'&&method==='arrange')return 'House #'+args[0]+' · Save layout with '+args[1].length+' pieces · No SEED fee'
  if(target==='Furniture')return 'Claim bed and wardrobe · House #'+args[0]
  if(target==='Apparel')return method==='claim'?'Claim original clothing · Character #'+args[0]:
    'Character #'+args[0]+' · Hair '+(args[1][2]||'—')+' · Dye #'+args[1][3].toString(16).padStart(6,'0')+' · Eyes '+(args[1][4]||'—')
  if(target==='Village'){
    if(method==='brew')return 'Brew '+args[0]+' × Wheat Beer · Farm #6100'
    if(method==='drinkBeer')return 'Consume 1 × Wheat Beer · Farm #6100'
    if(method==='eat')return 'Consume '+args[1]+' × Farm #'+args[0]+' from your bag'
    return method==='sleep'?'Sleep in house #'+args[0]:'Wake up now'
  }
  if(target==='FarmRoster'){
    const farm='farm #'+args[0]
    if(method==='addFarm')return 'Equip '+farm+' without a house'
    if(method==='clearHouse')return 'Detach the house from '+farm
    if(method==='addWithHouse')return 'Equip '+farm+' with house #'+args[1]
    if(method==='changeHouse')return 'Bind house #'+args[1]+' to '+farm
    if(method==='replaceWithHouse')return 'Replace '+farm+' with farm #'+args[1]+' and house #'+args[2]
    return 'Unequip '+farm
  }
  if(method==='buyDraw')return 'Release #'+args[0]+' · Spend '+(args[1]===addresses.USDC?tokenAmount(args[2])+' test USDC':units(args[2])+' SEED')
  if(method==='settlePaid')return 'Resolve paid draws in order'
  if(method==='renameCharacter')return 'Character #'+args[0]+' · First name · '+args[1]+' · Free'
  if(method==='paidRename')return 'Character #'+args[0]+' · Rename to '+args[1]+' · '+units(args[2])+' SEED'
  if(method==='claimPaid')return 'Claim the reserved Genesis NFT'
  if(method==='unequip')return 'Unequip character'
  if(target==='RoundPolicy'){
    const name='animal #'+args[0]
    if(method==='listAnimal')return 'List '+name+' for '+units(args[1])+' SEED'
    if(method==='buyAnimal')return (args[2]===4?'Buy dead ':'Buy ')+name+' · '+units(args[3])+' SEED total'
    if(method==='restable')return 'House '+name+' in pen '+(args[1]+1)+', spot '+(args[2]+1)
    if(method==='withdrawAnimal')return 'Move '+name+' to bag'
    if(method==='disposeAnimal')return 'Dispose of '+name+' · '+units(args[1])+' SEED'
    if(method==='cancelAnimal')return 'Cancel listing for '+name
  }
  if(method==='safeTransferFrom'&&args[1]===addresses?.RoundPolicy)return 'Redeem 1 adoption voucher · Farm #'+args[2]
  if(method==='sellAnimalAt')return 'Sell & retire animal #'+args[1]+' · Merchant #'+args[0]+' · Receive at least '+units(args[2])+' SEED'
  if(target==='WishingPool'){
    if(method==='discard')return 'Transfer selected NFTs to the game treasury'
    if(method==='settle')return 'Process queued wishes in order'
    return method==='claim'?'Collect wish #'+args[0]:'Donate '+args[0]+' SEED to the Wishing Pool'
  }
  if(method==='buyMeal')return 'Order '+mealNames[args[0]]+' · Pay at most '+units(args[2])+' SEED'
  if(method==='trade')return (args[1]?'Buy ':'Sell ')+args[2]+' × Farm #'+args[0]+(args[1]?' · Pay at most ':' · Receive at least ')+units(args[3])+' SEED'
  if(method==='activateAndDraw')return 'Activate for '+tokenAmount(args[1])+' test USDC and draw all three packs'
  if(method==='activate')return 'Activate with '+tokenAmount(args[1])+' test USDC'
  if(method==='approve'){
    if(target==='Seed')return 'Approve exactly '+units(args[1])+' SEED for '+recipient()
    if(target==='USDC')return 'Approve exactly '+tokenAmount(args[1])+' test USDC for '+recipient()
    return (BigInt(args[0])?'Approve '+recipient()+' for ':'Revoke approval for ')+target+' #'+args[1]
  }
  if(method==='setApprovalForAll')return (args[1]?'Allow '+recipient()+' to transfer all ':'Revoke '+recipient()+' access to all ')+target+' tokens'
  if(method==='requestAdminBundle')return 'Administrator · Redraw and automatically equip the new character, house and farm'
  if(method==='drawGenesisBundle')return 'Draw & equip · '+['Character','House','Farm'].filter((_,i)=>args[0]&(1<<i)).join(' + ')
  if(method==='requestDraw'||method==='requestAdminDraw'||method==='equip')return label[method]+' · '+['Character','House','Farm'][args[0]]
  if(method==='buyAtPrice')return 'Buy seed · Pay '+units(args[2])+' SEED'
  if(method==='buyAnimalAtPrice')return 'Buy adoption voucher · Pay '+units(args[1])+' SEED'
  if(method==='clearDeadAnimalAt')return 'Clear pen '+(args[0]+1)+', spot '+(args[1]+1)+' · Pay '+units(args[2])+' SEED'
  if(method==='harvest')return 'Cut plot '+(args[0]+1)+' · Sickle'
  if(method==='claimToolAt'||method==='buyToolAt')return label[method]+' · '+['Watering can','Bucket','Hoe','Hammer','Sickle'][Number(args[1])-7002]
  if(method==='unlockChecked')return (args[0]?'Unlock pen ':'Unlock plot ')+(args[1]+1)+' · '+units(args[2])+' SEED + '+args[3]+' durability'
  return label[method]||'Game action'
}
export function message(error){
  if([4001,5750,'ACTION_REJECTED'].includes(error?.code))return 'Request declined. Any confirmed actions are saved.'
  if(Number(error?.code)===4902)return 'Enable the Base Sepolia test network in your wallet and reconnect.'
  if(Number(error?.code)===-32002)return 'A wallet window is already open. Check your wallet.'
  if(/insufficient funds|insufficient balance for/i.test(error?.message))return 'You need test ETH on Base Sepolia for network fees.'
  if(error?.code==='CALL_EXCEPTION')return 'This action is unavailable. Refresh and check your supplies and timing.'
  if(error?.pending)return 'Checking Base Sepolia automatically. No need to sign again.'
  const text=error?.shortMessage||error?.message||''
  return text.length<160&&/^[A-Z]/.test(text)&&!/(round|manifest|preview|0x|qa-002|[{}<>])/i.test(text)?text:'Could not finish the request. Check Base Sepolia in your wallet and refresh.'
}
export function renderAdmission(host,session,send,refresh){
  const {journey:j}=session.state
  const quote=t=>{try{return paymentPlan(t,session.a)}catch{return []}}
  const payment=j.payment,steps=quote(payment)
  const offer={price:enabledPrice(payment.price)?tokenAmount(payment.price):null,
    balance:tokenAmount(payment.balance),low:payment.balance<payment.price,steps:steps.map(step=>describe(step,session.a))}
  const available=state=>!state.active&&!state.mint&&!state.journey.paused&&
    state.journey.supply?.length===3&&state.journey.supply.every(q=>q>0n)
  const needsBatch=steps.length>1
  presentOffer(host,{supply:j.supply,paused:j.paused||session.state.mint,mode:session.mode,payment:offer,refresh,
    submit:preference=>send({
      title:'Activate & draw all three',summary:'Pay '+offer.price+' test USDC once. Your character, house and farm equip on delivery, with the original outfit and furnishings. Five tools go straight into your bag.',
      steps,preference,validate:async()=>{
        const next=await session.reload()
        const live=next.journey.payment
        if(!available(next)||needsBatch&&preference!=='supported'||!live||live.price!==payment.price||live.version!==payment.version||
          quote(live).map(step=>describe(step,session.a)).join()!==steps.map(step=>describe(step,session.a)).join())throw Error('Your account changed. Review the updated offer.')
      }})
  })
}

// This dialog belongs to the top-level game, never to a scene or imported artwork.
export async function checkout(session,plan,refresh,valid,notify=()=>{}){
  const dialog=document.getElementById('review'),host=document.getElementById('reviewBody')
  const prior=session.pending(),unknown=prior&&prior.id===null
  async function applyConfirmed(key){
    if(!valid())return
    const change=session.changes()
    if(!change)return
    // A status display failure cannot invalidate a mined action or prevent
    // reconciliation. Drop the change only when refresh has applied it.
    try{notify('Updating game from Base Sepolia…')}catch{}
    if(valid())await refresh(key,change)
  }
  if(prior&&!unknown){
    // Read-only continuation. Never treat recovery as approval of a new plan.
    // A later pending call may fail after an earlier step was confirmed.
    try{
      if(!prior.sync)await session.resume(()=>{})
    }finally{
      await applyConfirmed()
    }
    return false
  }
  if(!prior&&!plan)return false
  const reviewed=prior?null:structuredClone(plan.steps)
  host.replaceChildren()
  node(host,'h2',unknown?'Wallet did not return an ID':plan.title).id='question'
  node(host,'p',unknown?'Check wallet activity before clearing this notice. Nothing will be sent.':plan.summary)
  const roster=session.state?.farmRoster
  if(!prior&&roster?.active!==undefined&&reviewed.some(s=>
      ['Workshop','Homestead','Wildlife','Habitat','FarmBalance','NpcBoard'].includes(s.target)||
      s.method==='restable'||s.method==='withdrawAnimal'||s.method==='safeTransferFrom')){
    const key=roster.active,id=key%2**32
    const name=roster.types.find(type=>type.id===id)?.name||'Farm #'+id
    node(host,'p','Selected farm · '+name+' #'+key,'muted')
  }
  if(!prior&&plan.discardItems){
    const selection=node(host,'ul')
    selection.style.overflowWrap='anywhere'
    for(const line of plan.discardItems)node(selection,'li',line)
  }
  const status=node(host,'p',null,'muted')
  status.setAttribute('role','status')
  const actions=node(host,'div',null,'actions')
  const cancel=e=>e.preventDefault()
  dialog.oncancel=cancel
  dialog.showModal()
  const show=(text,submitted=false)=>{
    if(!valid())return
    if(submitted&&dialog.open)dialog.close()
    if(dialog.open)status.textContent=text
    else notify(text)
  }
  const choose=options=>new Promise(resolve=>{
    const finish=value=>{dialog.oncancel=cancel;dialog.onclose=null;actions.replaceChildren();resolve(value)}
    dialog.oncancel=e=>{e.preventDefault();finish(null)}
    dialog.onclose=()=>finish(null)
    for(const [i,[name,v]] of options.entries())button(actions,name,()=>finish(v),i===0?'':'secondary')
  })
  let started=false,done=false
  try{
    let mode=prior?null:plan.preference
    if(prior){
      if(!await choose([['I checked, nothing is pending','check'],['Back',null]]))return false
    }else if(plan.starter&&mode==='supported'){
      const list=node(host,'ol')
      for(const step of reviewed)node(list,'li',describe(step,session.a))
      status.before(list)
    }else if(!mode){
      const count=reviewed.length
      const list=node(host,'ol')
      for(const step of reviewed)node(list,'li',describe(step,session.a))
      status.before(list)
      const canGroup=count>1&&session.mode==='supported'
      show(canGroup?'One grouped wallet request on Base Sepolia.':count>1?'Your wallet needs '+count+' separate confirmations.':'Confirm in your wallet on Base Sepolia.')
      mode=await choose([...(canGroup?[['Confirm together',session.mode]]:[]),
        [canGroup?'Confirm separately':plan.starter&&count>1?'Continue with '+count+' confirmations':'Continue','unsupported'],['Cancel',null]])
      if(!mode)return false
    }
    if(!valid())return false
    started=true
    show('Checking your wallet…')
    if(prior)await session.resume(show)
    else {
      await plan.validate?.()
      if(!valid())return false
      if(session.state?.farmRoster!==roster)throw Error('Farm selection changed. Review your action again.')
      await session.execute(reviewed,mode,show,plan.starter??false)
    }
    done=true
  }finally{
    if(valid()&&dialog.open)dialog.close()
    // Rejections and validation errors have nothing to reread. If a separate
    // multi-call request stopped part way, refresh only its confirmed prefix.
    if(started)await applyConfirmed(done&&!prior?plan.farm:undefined)
  }
  return done&&!prior
}
