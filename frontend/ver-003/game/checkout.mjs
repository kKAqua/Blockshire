import {node,button,units} from './panels.mjs?v=003rc5'
import {tokenAmount} from '../onboarding.mjs'
import {paymentPlan} from './session.mjs?v=003rc5'
const label={faucet:'Collect 1,000 test tokens',activateAtGrant:'Activate account',requestDraw:'Draw a pack',requestAdminDraw:'Draw again from shared supply',claim:'Collect your card',
  deliver:'Complete delivery',equip:'Equip',buy:'Buy',plant:'Plant',fertilize:'Fertilize',water:'Water',harvest:'Harvest',
  claimToolAt:'Claim a free tool',buyToolAt:'Buy a tool',drawWater:'Draw water',fillTrough:'Fill trough',craftAtCost:'Craft supplies',
  recordRain:'Record rain for today’s tasks',acceptAtTerms:'Accept task',listAtFee:'Create listing',cancel:'Cancel listing',buyAt:'Buy from shop',sellAt:'Sell to shop',
  buyAnimalAtPrice:'Buy animal',stableAnimalAt:'Move into pen',collectAt:'Collect produce',removeAnimalAt:'Remove animal',
  feedAcceleratedAt:'Give feed',feedAnimalAt:'Feed animal',scout:'Explore',feed:'Offer food',expire:'End visit',claimPet:'Welcome pet'}
export function describe({target,method,args}){
  if(method==='approve'){
    if(target==='Seed')return 'Approve exactly '+units(args[1])+' SEED'
    if(target.startsWith('Mock'))return 'Approve exactly '+tokenAmount(args[1])+' test '+target.slice(4)
    return (BigInt(args[0])?'Approve ':'Revoke approval for ')+target+' #'+args[1]
  }
  if(method==='setApprovalForAll')return (args[1]?'Allow transfers of all ':'Revoke operator access to all ')+target+' tokens'
  if(method==='requestDraw'||method==='requestAdminDraw'||method==='equip')return label[method]+' · '+['Character','House','Farm'][args[0]]
  if(method==='buyAtPrice')return 'Buy seed · Pay '+units(args[2])+' SEED'
  if(method==='buyAnimalAtPrice')return 'Buy animal · Pay '+units(args[1])+' SEED'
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
export function renderAdmission(host,session,rows,send,refresh){
  const {journey:j}=session.state
  const award=tokenAmount(j.grant,18)
  const quote=t=>{try{return paymentPlan(t,session.a)}catch{return []}}
  const best=p=>quote(p).length||99
  let payment=[...j.payments].sort((x,y)=>best(x)-best(y))[0]
  function draw(){
    host.replaceChildren()
    const box=node(host,'div',null,'sheet')
    const art=node(box,'div',null,'art')
    for(const key of ['GenesisCharacters','Houses','Farms']){
      const item=rows.find(r=>r.collection===key)
      if(item){const pic=node(art,'img');pic.alt=item.name;pic.src=item.image}
    }
    node(box,'h2','Start your homestead')
    node(box,'p','Activate with a test token. Receive '+award+' SEED and unlock one free draw from each available collection.')
    node(box,'p',j.supply.map((n,i)=>['Characters','Houses','Farms'][i]+' · '+n).join('　 '),'muted')
    if(j.supply.includes(0n))node(box,'p','A collection has sold out. You will need to trade for any missing equipment.','warn')
    const nav=node(box,'div',null,'actions')
    for(const p of j.payments){
      const b=button(nav,'Test '+p.token.slice(4)+' · '+(p.price?tokenAmount(p.price):'Paused'),()=>{payment=p;draw()},p===payment?'':'secondary')
      b.setAttribute('aria-pressed',p===payment)
    }
    const steps=quote(payment),coin=payment.token.slice(4)
    if(!steps.length||j.paused){
      node(box,'p',j.paused?'Activation is paused.':'This test token is unavailable. Try the other token or top up your balance.','warn')
      button(box,'Refresh',()=>refresh())
      return
    }
    node(box,'p',steps.map(describe).join(' → '),'muted')
    const mode=steps.length>1?session.mode:'single'
    const copy={supported:'One grouped wallet request. Network fees use test ETH.',
      ready:'Your wallet may offer a smart account upgrade to group these actions. You can keep your current setup and confirm each one separately.',
      unsupported:'This wallet requires '+steps.length+' separate confirmations. The next request opens after each one succeeds.',
      single:'One wallet request. Network fees use test ETH.'}
    node(box,'p',copy[mode],mode==='ready'?'warn':'muted')
    const submit=preference=>send({title:'Activate your account',summary:'Pay '+tokenAmount(payment.price)+' test '+coin+' to start playing and receive '+award+' SEED.',
      steps,preference,validate:async()=>{
        const next=await session.reload()
        const live=next.journey.payments?.find(p=>p.token===payment.token)
        if(next.active||next.journey.paused||!live||live.price!==payment.price||live.grant!==payment.grant||live.version!==payment.version||
          quote(live).map(describe).join()!==steps.map(describe).join())throw Error('Your account changed. Review the updated offer.')
      }})
    button(box,mode==='ready'?'Review grouped activation':'Activate & get '+award+' SEED',()=>submit(session.mode),'enter')
    if(['ready','supported'].includes(mode))button(box,'Confirm separately',()=>submit('unsupported'),'secondary')
  }
  draw()
}

// This dialog belongs to the top-level game, never to a scene or imported artwork.
export async function checkout(session,plan,refresh,valid){
  const dialog=document.getElementById('review'),host=document.getElementById('reviewBody')
  const prior=session.pending(),unknown=prior&&prior.id===null
  if(!prior&&!plan)return false
  host.replaceChildren()
  node(host,'h2',prior?'Previous request':plan.title).id='question'
  node(host,'p',prior?(unknown?'The wallet did not return a receipt. Review its activity and check that no request is still pending before clearing this notice.':'Check the status of your last request. This does not submit it again.'):plan.summary)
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
      const count=plan.steps.length
      const list=node(host,'ol')
      for(const step of plan.steps)node(list,'li',describe(step))
      status.before(list)
      const canGroup=count>1&&session.mode!=='unsupported'
      const upgrade=canGroup&&session.mode==='ready'
      show(upgrade?'Your wallet may ask you to upgrade to a smart account. Choose separate confirmations to skip that change.':
        canGroup?'One grouped wallet request on Base Sepolia.':count>1?'Your wallet needs '+count+' separate confirmations.':'Confirm in your wallet on Base Sepolia.')
      mode=await choose([...(canGroup?[[upgrade?'Review upgrade & group':'Confirm together',session.mode]]:[]),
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
      await session.execute(plan.steps,mode,show)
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
