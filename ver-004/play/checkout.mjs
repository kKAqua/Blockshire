import {presentOffer} from './admission.mjs?v=f54536f4fc54a8e6'
import {node,button,units} from './panels.mjs?v=f54536f4fc54a8e6'
import {tokenAmount} from '../ops/onboarding.mjs?v=f54536f4fc54a8e6'
import {paymentPlan} from './session.mjs?v=buyback1'
const label={faucet:'Collect 1,000 test tokens',activateAtGrant:'Activate account',requestDraw:'Draw a pack',requestAdminDraw:'Draw again from shared supply',claim:'Collect your card',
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
  if(target==='RoundPolicy'){
    const name='animal #'+args[0]
    if(method==='listAnimal')return 'List '+name+' for '+units(args[1])+' SEED'
    if(method==='buyAnimal')return (args[2]===4?'Buy and destroy dead ':'Buy ')+name+' · '+units(args[3])+' SEED total'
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
  if(method==='approve'){
    if(target==='Seed')return 'Approve exactly '+units(args[1])+' SEED for '+recipient()
    if(target.startsWith('Mock'))return 'Approve exactly '+tokenAmount(args[1])+' test '+target.slice(4)+' for '+recipient()
    return (BigInt(args[0])?'Approve '+recipient()+' for ':'Revoke approval for ')+target+' #'+args[1]
  }
  if(method==='setApprovalForAll')return (args[1]?'Allow '+recipient()+' to transfer all ':'Revoke '+recipient()+' access to all ')+target+' tokens'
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
  if(error?.pending)return 'Check your previous request in the original wallet before continuing.'
  const text=error?.shortMessage||error?.message||''
  return text.length<160&&/^[A-Z]/.test(text)&&!/(round|manifest|preview|0x|qa-002|[{}<>])/i.test(text)?text:'Could not finish the request. Check Base Sepolia in your wallet and refresh.'
}
export function renderAdmission(host,session,send,refresh){
  const {journey:j}=session.state
  if(j.unfunded){
    node(host,'p','Starter rewards are fully reserved. Activation is paused until the treasury refills.','warn')
    button(host,'Refresh',refresh)
    return
  }
  const award=tokenAmount(j.grant,18)
  const quote=t=>{try{return paymentPlan(t,session.a)}catch{return []}}
  const payments=j.payments.map(payment=>{
    const plan=quote(payment)
    return {payment,plan,coin:payment.token.slice(4),price:payment.price?tokenAmount(payment.price):null,steps:plan.map(step=>describe(step,session.a))}
  })
  const cost=p=>p.plan.length||99
  const selected=payments.reduce((i,p,k)=>cost(p)<cost(payments[i])?k:i,0)
  presentOffer(host,{award,supply:j.supply,paused:j.paused,mode:session.mode,payments,selected,refresh,
    submit:({payment,coin,plan:steps},preference)=>send({
      title:'Activate your account',summary:'Pay '+tokenAmount(payment.price)+' test '+coin+' to start playing and receive '+award+' SEED.',
      steps,preference,validate:async()=>{
        const next=await session.reload()
        const live=next.journey.payments?.find(p=>p.token===payment.token)
        if(next.active||next.journey.unfunded||next.journey.paused||!live||live.price!==payment.price||live.grant!==payment.grant||live.version!==payment.version||
          quote(live).map(step=>describe(step,session.a)).join()!==steps.map(step=>describe(step,session.a)).join())throw Error('Your account changed. Review the updated offer.')
      }})
  })
}

// This dialog belongs to the top-level game, never to a scene or imported artwork.
export async function checkout(session,plan,refresh,valid){
  const dialog=document.getElementById('review'),host=document.getElementById('reviewBody')
  const prior=session.pending(),unknown=prior&&prior.id===null
  if(!prior&&!plan)return false
  const reviewed=prior?null:structuredClone(plan.steps)
  host.replaceChildren()
  node(host,'h2',prior?'Previous request':plan.title).id='question'
  node(host,'p',prior?(unknown?'The wallet did not return a receipt. Review its activity and check that no request is still pending before clearing this notice.':'Check the status of your last request. This does not submit it again.'):plan.summary)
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
  const show=text=>{if(valid())status.textContent=text}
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
      if(!await choose([[unknown?'I checked, nothing is pending':'Check status','check'],['Back',null]]))return false
    }else if(!mode){
      const count=reviewed.length
      const list=node(host,'ol')
      for(const step of reviewed)node(list,'li',describe(step,session.a))
      status.before(list)
      const canGroup=count>1&&session.mode==='supported'
      show(canGroup?'One grouped wallet request on Base Sepolia.':count>1?'Your wallet needs '+count+' separate confirmations.':'Confirm in your wallet on Base Sepolia.')
      mode=await choose([...(canGroup?[['Confirm together',session.mode]]:[]),
        [canGroup?'Confirm separately':'Continue','unsupported'],['Cancel',null]])
      if(!mode)return false
    }
    if(!valid())return false
    started=true
    show('Checking your wallet…')
    if(prior)await session.resume(show)
    else {
      await plan.validate?.()
      if(!valid())return false
      await session.execute(reviewed,mode,show)
    }
    done=true
  }catch(error){
    if(valid()){
      status.className='warn'
      show(message(error))
      await choose([['Back to game',null]])
    }
  }finally{
    if(started&&valid()){
      show('Updating your game…')
      await refresh()
    }
    if(valid())dialog.close()
  }
  return done&&!prior
}
