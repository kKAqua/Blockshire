// The same sealed sleeves as Genesis Draw. No token ID or player inventory
// is needed to show an unopened pack. The caller owns all wallet operations.
import {sleeve} from './draw/markup.mjs?v=ce0a279d2fd01442'
import {paint} from './draw/foil.mjs?v=ce0a279d2fd01442'
import {pools} from './draw/pools.mjs?v=ce0a279d2fd01442'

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
  add(line,'strong','',award+' SEED starter grant')
  add(line,'span','','Each character earns this amount on its first equip, across all generations. One wallet can earn multiple grants. Low reserves may delay payment.')
  add(line,'span','','Activation opens paid draws at the Wishing Pool, even without a character.')
  const panel=add(box,'div','offer-panel')
  const label=add(panel,'div','offer-label')
  add(label,'h3','','Activation')
  add(label,'span','',local?'Editor · Local only':'Base Sepolia')
  if(supply.some(n=>!n))add(panel,'p','warn','Free packs are limited. Trade for missing equipment or check the Wishing Pool for farm and house releases.')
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
    action(controls,'offer-primary',local?'Try Genesis Draw':group==='ready'?'Review grouped activation':'Activate · '+p.price+' test USDC',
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

// Grant eligibility is independent of the free packs. These fields all come
// from the wallet, character and reserve reads pinned to a single block.
function seedAmount(wei){
  const unit=10n**18n,rest=String(wei%unit).padStart(18,'0').replace(/0+$/,'')
  return (wei/unit).toLocaleString('en-US')+(rest?'.'+rest:'')+' SEED'
}
export function characterGrant(j,id){
  if(!j?.grant||!Array.isArray(j.usedCharacters))return ''
  if(j.usedCharacters.includes(id))return 'Character grant used'
  return 'First equip earns '+seedAmount(j.grant)
}
export function starterStatus(j){
  if(!j?.grant)return
  const amount=seedAmount(j.grant)
  if(j.pendingGrant>0n){
    const ready=j.available>=j.grant
    const title='Pending grants · '+seedAmount(j.pendingGrant)
    const summary=ready?'Collect one grant of '+amount+' in this wallet. Only network fees apply.':
      'Your grants are recorded. Once the reserve covers '+amount+', you can collect one at a time, even after selling the characters.'
    return {title,summary,op:ready?{heading:'Collect '+amount,action:'claimGrant',amount:j.grant,summary}:null}
  }
  return {title:'Starter grant · '+amount+' per character',summary:'Earn a grant on the first equip of each character, including later generations. Transfers never reset this grant.'}
}
export function grantUpdate(before,after){
  if(!after?.grant)return
  const delta=(after.pendingGrant??0n)-(before?.pendingGrant??0n)
  if(delta>0n)return 'Starter grant earned · '+seedAmount(after.pendingGrant)+' pending in Account'
  if(delta<0n)return 'Starter grant collected · '+seedAmount(-delta)
  const hero=after.draws?.[0],id=hero?.equipped
  if(id==null||!after.usedCharacters?.includes(id)||before?.usedCharacters?.includes(id))return
  const prior=before?.draws?.[0]
  if(prior?.held?.includes(id)||(hero.bundled&&hero.tokenId===id&&prior?.state!==4))
    return 'Starter grant paid · '+seedAmount(after.grant)
}

export function validCharacterName(name){
  return typeof name==='string'&&/^[A-Za-z0-9]{1,10}$/.test(name)
}
export function renderCharacterName(host,id,name,rename){
  const box=add(host,'div','character-name')
  if(name){
    add(box,'strong','',name)
    add(box,'small','muted','Name Status · Named · Renamed · Yes')
    add(box,'small','muted','Visit the noticeboard by the tavern to change this name for SEED.')
    return
  }
  add(box,'small','muted','Name Status · Unnamed · Renamed · No · 1 free rename left')
  if(!rename)return
  const form=add(box,'details','')
  add(form,'summary','','Rename character')
  const label=add(form,'label','','1–10 letters (A–Z, a–z) or digits')
  const input=add(label,'input','')
  input.type='text'
  input.autocomplete='off'
  input.autocapitalize='off'
  input.spellcheck=false
  input.placeholder='Character name'
  input.pattern='[a-zA-Z0-9]{1,10}'
  input.required=true
  add(form,'small','muted','Your first name is free, even if it matches the original. Future changes cost SEED at the plaza noticeboard. The name stays with the NFT.')
  const review=action(form,'secondary','Review name',()=>{
    if(!review.disabled&&box.isConnected!==false&&validCharacterName(input.value))return rename(id,input.value)
  })
  const update=()=>{review.disabled=!validCharacterName(input.value)}
  input.oninput=update
  update()
}
