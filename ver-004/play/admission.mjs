// The same sealed sleeves as Genesis Draw. No token ID or player inventory
// is needed to show an unopened pack. The caller owns all wallet operations.
import {sleeve} from './draw/markup.mjs?v=768f7f0e91e38f27'
import {paint} from './draw/foil.mjs?v=768f7f0e91e38f27'
import {pools} from './draw/pools.mjs?v=768f7f0e91e38f27'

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

export function presentOffer(host,{award,supply,payments,selected,paused,mode,submit,refresh,exit}){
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
  const nav=add(panel,'div','offer-coins')
  nav.setAttribute('role','group')
  nav.setAttribute('aria-label','Choose a test token')
  const buttons=payments.map((p,i)=>{
    const b=action(nav,'offer-choice',null,()=>select(i))
    add(b,'span','coin-mark').setAttribute('aria-hidden','true')
    add(b,'span','',p.price?p.price+' test '+p.coin:'Test '+p.coin+' · Paused')
    b.disabled=!p.price
    return b
  })
  const summary=add(panel,'div','offer-plan')
  const controls=add(panel,'div','offer-controls')
  function select(index){
    const p=payments[index]
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    summary.replaceChildren()
    controls.replaceChildren()
    if(paused||!p?.steps.length){
      add(summary,'p','warn',paused?'Activation is paused.':'Try another test token or top up your balance.')
      action(controls,'offer-primary','Refresh',refresh)
      return
    }
    const list=add(summary,'ol','offer-steps')
    for(const step of p.steps)add(list,'li','',step)
    const group=p.steps.length>1?mode:'single'
    const copy={supported:'One grouped request. Gas is paid in test ETH.',
      ready:'Grouping may require a smart account upgrade. Choose separate confirmations to keep your current setup. Gas uses test ETH.',
      unsupported:p.steps.length+' wallet confirmations, one at a time. Gas uses test ETH.',
      single:'One wallet confirmation. Gas is paid in test ETH.'}
    add(summary,'p',group==='ready'?'warn':'',local?'Editor practice. No wallet, fees or real draws.':copy[group])
    action(controls,'offer-primary',local?'Try Genesis Draw':group==='ready'?'Review grouped activation':'Activate & get '+award+' SEED',
      ()=>submit(p,mode))
    if(local)action(controls,'offer-alternative','Back to menu',exit)
    else if(['ready','supported'].includes(group))
      action(controls,'offer-alternative','Confirm separately',()=>submit(p,'unsupported'))
  }
  select(selected)
  host.replaceChildren(box)
}

// Local UI rehearsal only. These controls never receive a provider or signer.
export function rehearseOffer(host,enter,exit){
  presentOffer(host,{award:'1,000',supply:[13n,13n,13n],mode:'supported',selected:0,
    payments:['USDC','USDT'].map(coin=>({coin,price:'1',
      steps:['Collect 1,000 test tokens','Approve exactly 1 test '+coin,'Activate account']})),
    submit:enter,exit})
}
