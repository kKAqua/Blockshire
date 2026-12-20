// The same sealed sleeves as Genesis Draw. No token ID or player inventory
// is needed to show an unopened pack. The caller owns all wallet operations.
import {sleeve} from './draw/markup.mjs?v=61d66a40fb41c068'
import {paint} from './draw/foil.mjs?v=61d66a40fb41c068'
import {pools} from './draw/pools.mjs?v=61d66a40fb41c068'

function add(parent,tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
}
function action(parent,cls,text,run){
  const el=add(parent,'button',cls,text)
  el.type='button'
  el.onclick=run
  return el
}

export function presentOffer(host,{award,supply,payment,paused,mode,submit,refresh,exit}){
  const local=!!exit
  const box=document.createElement('div')
  box.className='genesis-offer'
  const showcase=add(box,'div','offer-showcase')
  add(showcase,'div','offer-kicker','GENESIS')
  add(showcase,'h2','','Start your homestead')
  const shelf=add(showcase,'ul','offer-shelf')
  for(const index of [1,0,2]){
    const n=supply[index]
    const tile=add(shelf,'li','offer-pack'+(!n?' empty':''))
    // sleeve accepts only the three fixed numeric finishes.
    add(tile,'div','offer-foil').innerHTML=sleeve(index)
    add(tile,'strong','',pools[index].name)
    add(tile,'span','stock',n?n+' left':'Sold out')
  }
  paint(shelf)
  const line=add(showcase,'p','offer-reward')
  add(line,'strong','',award+' SEED')
  add(line,'span','','One free draw per available collection')
  const panel=add(box,'div','offer-panel')
  const label=add(panel,'div','offer-label')
  add(label,'h3','','Activation')
  add(label,'span','',local?'Editor · Local only':'Base Sepolia')
  if(supply.some(n=>!n))add(panel,'p','warn','Sold-out collections require trading for missing equipment.')
  const p=payment
  const price=add(panel,'div','offer-price')
  add(price,'strong','',p.price?p.price+' test USDC':'USDC payment paused')
  if(!local)add(price,'span','','Balance · '+p.balance+' test USDC')
  const summary=add(panel,'div','offer-plan')
  const controls=add(panel,'div','offer-controls')
  if(paused||!p.price||p.low||!p.steps.length){
    if(!local&&!paused&&p.price&&p.low){
      add(summary,'p','warn','Insufficient test USDC. Choose Base Sepolia on Circle’s faucet, then return here and refresh.')
      const link=add(controls,'a','offer-alternative','Get test USDC from Circle ↗')
      link.href='https://faucet.circle.com/'
      link.target='_blank'
      link.rel='noopener noreferrer'
    }else add(summary,'p','warn',paused?'Activation is paused.':'Activation is unavailable.')
    action(controls,'offer-primary','Refresh',refresh)
  }else{
    const list=add(summary,'ol','offer-steps')
    for(const step of p.steps)add(list,'li','',step)
    const group=p.steps.length>1?mode:'single'
    const copy={supported:'One grouped request. Gas is paid in test ETH.',
      ready:'Grouping may require a smart account upgrade. Choose separate confirmations to keep your current setup. Gas uses test ETH.',
      unsupported:p.steps.length+' wallet confirmations, one at a time. Gas uses test ETH.',
      single:'One wallet confirmation. Gas is paid in test ETH.'}
    add(summary,'p',group==='ready'?'warn':'',local?'Editor practice. No wallet, fees or real draws.':copy[group])
    action(controls,'offer-primary',local?'Try Genesis Draw':group==='ready'?'Review grouped activation':'Activate & get '+award+' SEED',
      ()=>submit(mode))
    if(local)action(controls,'offer-alternative','Back to menu',exit)
    else if(['ready','supported'].includes(group))
      action(controls,'offer-alternative','Confirm separately',()=>submit('unsupported'))
  }
  host.replaceChildren(box)
}

// Local UI rehearsal only. These controls never receive a provider or signer.
export function rehearseOffer(host,enter,exit){
  presentOffer(host,{award:'1,000',supply:[13n,13n,13n],mode:'supported',
    payment:{price:'1',steps:['Approve exactly 1 test USDC','Activate with 1 test USDC']},
    submit:enter,exit})
}
