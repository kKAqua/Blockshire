import {recovery} from './starter.mjs?v=d04b8ba9a86d74f4'
// The same sealed sleeves as Genesis Draw. No token ID or player inventory
// is needed to show an unopened pack. The caller owns all wallet operations.
import {sleeve} from './draw/markup.mjs?v=d04b8ba9a86d74f4'
import {paint} from './draw/foil.mjs?v=d04b8ba9a86d74f4'
import {pools} from './draw/pools.mjs?v=d04b8ba9a86d74f4'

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

export function presentOffer(host,{supply,payment,paused,mode,submit,refresh,exit}){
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
  add(line,'strong','','Start with free planting')
  add(line,'span','','The first player to equip a character can start one crop on one farm. Plant, harvest and sell produce to earn SEED.')
  if(!local)add(line,'span','','Your three cards equip automatically, including their outfit and furnishings. Find five free tools in your bag.')
  const panel=add(box,'div','offer-panel')
  const label=add(panel,'div','offer-label')
  add(label,'h3','','Activation')
  add(label,'span','',local?'Editor · Local only':'Base Sepolia')
  const sold=supply.length!==3||supply.some(n=>!n)
  const p=payment
  const price=add(panel,'div','offer-price')
  add(price,'strong','',p.price?p.price+' test USDC':'USDC payment paused')
  if(!local)add(price,'span','','Balance · '+p.balance+' test USDC')
  const summary=add(panel,'div','offer-plan')
  const controls=add(panel,'div','offer-controls')
  if(!local&&(sold||(!paused&&!p.low&&p.steps.length>1&&mode!=='supported'))){
    add(summary,'p','warn',sold?'A starter pool has sold out. No activation payment will be taken.':
      'This wallet cannot approve USDC and activate in one request. Use a wallet with atomic calls enabled. Nothing has been sent.')
    action(controls,'offer-primary','Refresh',refresh)
  }else if(paused||!p.price||p.low||!p.steps.length){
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
    add(summary,'p','',local?'Editor practice. No wallet, fees or real draws.':
      'One wallet request. Gas uses test ETH. Open your packs after the on-chain results arrive.')
    action(controls,'offer-primary',local?'Try Genesis Draw':'Activate & draw · '+p.price+' test USDC',
      ()=>submit(p.steps.length>1?'supported':'unsupported'))
    if(local)action(controls,'offer-alternative','Back to menu',exit)
  }
  host.replaceChildren(box)
}

// Local UI rehearsal only. These controls never receive a provider or signer.
export function rehearseOffer(host,enter,exit){
  presentOffer(host,{supply:[13n,13n,13n],mode:'supported',
    payment:{price:'1',steps:['Approve exactly 1 test USDC','Activate with 1 test USDC']},
    submit:enter,exit})
}

export function characterStarter(j,id){
  if(!Array.isArray(j?.usedCharacters))return ''
  if(!j.usedCharacters.includes(id))return 'Never equipped · First player gets starter planting'
  const r=j.starters?.[id]
  if(!r?.eligible)return 'Previously equipped · No starter planting'
  if(!r.assigned)return 'Choose one farm for starter planting'
  if(recovery(r))return 'Farm #'+r.farm+' · One free replant before '+new Date(r.expiresAt*1000).toLocaleString()
  return r.remaining?'Farm #'+r.farm+' · '+r.remaining+' free plantings left':'Starter planting used'
}
export function starterUpdate(before,after){
  const id=after?.draws?.[0]?.equipped
  if(id==null||!after.starters?.[id]?.eligible||before?.usedCharacters?.includes(id))return
  return 'Starter planting available · Choose an open plot'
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
