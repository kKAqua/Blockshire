import {connectTrail,realms as names} from './scout.mjs?v=d04b8ba9a86d74f4'

import {previewRoute} from './unlock-preview.mjs?v=d04b8ba9a86d74f4'

// Scene indices are zero-based. Route IDs are 1..3, independent of Farm token IDs.
export function repairQuote(region,read=previewRoute){
  const id=region+1
  if(![1,2,3].includes(id))return {error:'Unknown route.'}
  let entry
  try{entry=read(id)}catch{return {error:'Route settings unavailable.'}}
  if(entry===null)return {amount:100,revision:0,price:'100'}
  if(!entry||entry.id!==id||!Number.isSafeInteger(entry.revision)||entry.revision<1)
    return {error:'Route settings unavailable.'}
  if(entry.open!==true)return {error:'This repair is off sale.',closed:true}
  // Practice balances use integer hundredths. Never round a finer chain quote.
  const {price,revision}=entry
  if(typeof price!=='string'||!/^(0|[1-9][0-9]{0,20})(?:[.][0-9]{1,18})?$/.test(price))
    return {error:'Route settings unavailable.'}
  const [whole,fraction='']=price.split('.')
  const cents=Number(whole+fraction.slice(0,2).padEnd(2,'0'))
  if(/[1-9]/.test(fraction.slice(2))||!Number.isSafeInteger(cents)||Math.round(cents/100*100)!==cents)
    return {price,error:'The practice balance cannot represent this price.'}
  return {amount:cents/100,price,revision}
}

// Presence records the repair. Its amount (possibly zero) is only for accounting.
export function practiceRoutes(){
  const costs=new Map()
  return {paid:r=>costs.get(r)??0,repaired:r=>costs.has(r),record:(r,n)=>costs.set(r,n),
    quote:repairQuote,cost:(r=0)=>repairQuote(r).amount,eligible:()=>({eligible:1})}
}

// A newly minted token #0 can belong to any climate. Share just the first
// Genesis copy with its Editor scene. Keep sibling copies separate across visits.
export function previewFarms(farms,source){
  const keys=new Map(),counts=new Map()
  function key(token){
    if(!Number.isSafeInteger(token)||token<0)return null
    while(keys.size<=token){
      const design=farms.farmDesign(keys.size)
      const copy=counts.get(design)??0
      counts.set(design,copy+1)
      keys.set(keys.size,design<3&&!copy?design:'copy-'+design+'-'+copy)
    }
    return keys.get(token)
  }
  return {...source,key,paid:id=>source.paid(key(id)),repaired:id=>source.repaired(key(id)),
    record:(id,n)=>source.record(key(id),n)}
}
export function mountPracticeGate({doc,frame,active,region,balance,debit,notice,go,changed,routes}){
  const {repaired:paid,quote,record,eligible,subscribeRules}=routes
  const win=doc.defaultView
  let form,inFlight=false
  const connection=connectTrail({win,frame,region,active,fixed:()=>paid(region()),interact})
  const sync=(animate=false)=>{connection.sync(animate);changed?.()}
  const focus=()=>frame()?.contentWindow?.focus()
  function ask(r){
    if(form?.open||inFlight||paid(r))return
    form?.remove()
    const offer=quote(r),farm=routes.selected?.()
    if(offer.error)return notice(offer.error)
    const {amount}=offer,canPay=balance()>=amount
    const difference=Math.abs(Math.round(balance()*100)-Math.round(amount*100))/100
    const dialog=form=doc.createElement('dialog')
    dialog.className='bs-repair'
    const coast=r===1
    dialog.innerHTML=`<style>
      dialog.bs-repair{color:#fff2cc;background:#211e30;box-sizing:border-box;width:min(352px,92vw);margin:auto;padding:5px;border:3px solid #352334;border-radius:6px;box-shadow:0 0 0 2px #ffc888,0 6px #110e20,0 20px 36px #120f235c;font:16px/1.4 var(--pixel,monospace);text-align:center}
      .bs-repair::backdrop{background:#11122773}
      .bs-repair section{position:static;background:#292439;border:2px solid #bd8960;padding:18px;display:block}
      .bs-repair strong{display:block;font-size:20px;color:#ffe5a7;margin:7px 0}
      .bs-repair p{font:14px/1.5 var(--pixel);color:#e4dbe1;margin:0 0 12px}
      .bs-repair small{color:#9edcc9;font:700 11px/1.4 var(--pixel);letter-spacing:1px;text-transform:uppercase}
      .bs-repair .price{display:flex;justify-content:space-between;padding:9px 2px;color:#ffcf78;border-block:1px solid #786058;font-size:14px}
      .bs-repair footer{display:flex;gap:9px;margin-top:16px}
      .bs-repair button{flex:1;display:block;position:static;cursor:pointer;font:inherit;color:#fff1c6;background:#4d3b45;box-shadow:0 3px #171425,inset 0 0 0 1px #b59876;border:1px solid #1f1824;border-radius:3px;padding:10px 6px}
      .bs-repair button:last-child{background:#176050;box-shadow:0 3px #171425,inset 0 0 0 2px #daa261;flex:1.6}
      .bs-repair button:disabled{filter:grayscale(.9);opacity:.72}
      .bs-repair button:focus-visible,.bs-repair button:hover:enabled{outline:2px solid #ffdd8b}
    </style><section><small>✦ &nbsp; ${names[r]} &nbsp; ✦</small>
      <strong>Repair the ${coast?'skiff':'bridge'}?</strong>
      <p>${coast?'Patch the hull and raise the sail. Scout from the end of this pier.':'Rebuild the stone arch. Follow the path through the trees to Scout.'}</p>
      <div class="price"><span>One-time repair</span><b>${amount} SEED</b></div>
      <p style="margin:10px 0 0">${canPay?'Practice balance · '+balance()+' → '+difference:'You need '+difference+' more SEED.'}</p>
      <footer><button type="button" id="cancel-repair">Cancel</button><button type="button" id="pay-repair" ${canPay?'':'disabled'}>${amount?'Pay '+amount+' SEED':'Repair for free'}</button></footer></section>`
    const target=frame()
    doc.body.append(dialog)
    const dismiss=()=>{
      dialog.remove()
      if(form===dialog){form=null;focus()}
    }
    const close=()=>{dialog.close();dismiss()}
    dialog.onclose=dismiss
    dialog.querySelector('#cancel-repair').onclick=close
    dialog.querySelector('#pay-repair').onclick=()=>{
      const latest=quote(r)
      if(active()&&frame()===target&&r===region()&&routes.selected?.()===farm&&!paid(r)&&
          !latest.error&&latest.amount===amount&&latest.revision===offer.revision&&balance()>=amount){
        record(r,amount);debit(amount);sync(true)
        notice(coast?'Skiff restored · Tap the boat to Scout.':'Bridge restored · Follow the trail east.')
      }else{
        sync()
        notice(latest.error||'The farm or quote changed. Review the repair again.')
      }
      close()
    }
    dialog.showModal()
  }
  async function interact(type,r){
    if(inFlight||form?.open)return
    if(type==='repair')return ask(r)
    if(!paid(r))return
    const p=eligible(r)
    if(!p.eligible)return notice(p.blocked||p.problems.find(Boolean)||'No visitors yet.')
    inFlight=true
    try{await go()}finally{win.setTimeout(()=>{inFlight=false},1200)}
  }
  const update=()=>sync()
  if(subscribeRules)win.addEventListener('storage',update)
  const unsubscribe=subscribeRules?.(update)
  return {sync,sceneReady(){connection.sceneReady();changed?.()},walk:connection.walk,destroy(){
    connection.destroy()
    win.removeEventListener('storage',update)
    unsubscribe?.()
    form?.close()
  }}
}

// Non-wallet practice has a single, isolated visit per manual Scout.
// Keep the farm mounted during the handoff, preserving its position and payment.
export function expedition({region,hero,house,meal,season,notice}){
  const cover=document.createElement('div')
  const pane=document.createElement('iframe')
  cover.id='scout-visit'
  cover.style.cssText='position:fixed;inset:0;z-index:1000;background:#020609;opacity:0;transition:opacity .5s'
  pane.title=names[region]
  pane.style.cssText='display:block;width:100%;height:100%;border:0;opacity:0;transition:opacity .45s'
  const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:480
  if(!delay)cover.style.transition=pane.style.transition='none'
  const tripId='trip-'+performance.now()
  return new Promise(resolve=>{
    let done=false
    const timer=setTimeout(()=>finish(true),20000)
    function finish(error=false){
      if(done)return
      done=true
      clearTimeout(timer)
      removeEventListener('message',receive)
      pane.style.opacity='0'
      setTimeout(()=>{
        cover.style.opacity='0'
        setTimeout(()=>{cover.remove();resolve();if(error)notice('Could not load the trail. Please try again.')},delay)
      },delay)
    }
    function receive(e){
      if(e.source!==pane.contentWindow||e.origin!==location.origin||e.data?.region!==region)return
      if(e.data.type==='blockshire:encounter:landed'&&e.data.tripId===tripId){
        clearTimeout(timer);pane.style.opacity='1';pane.focus()
      }
      if(e.data.type==='blockshire:encounter:return')finish()
    }
    addEventListener('message',receive)
    pane.onload=()=>pane.contentWindow?.postMessage({type:'blockshire:encounter:arrive',region,hero,house,meal,season,tripId,scouted:true},location.origin)
    pane.onerror=()=>finish(true)
    document.body.append(cover)
    requestAnimationFrame(()=>{cover.style.opacity='1'})
    setTimeout(()=>{
      if(done)return
      pane.src='./expedition/index.html?v=leaves2'
      cover.append(pane)
    },delay)
  })
}
