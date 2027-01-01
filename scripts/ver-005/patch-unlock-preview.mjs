// Patch the disposable 005 tree only. A preview contains no wallet or
// deployment information and never grants an on-chain entitlement.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

function edit(file,changes){
  let text=readFileSync(file,'utf8')
  for(const [start,result,end] of changes){
    const offset=text.indexOf(start)
    const stop=end?text.indexOf(end,offset+start.length):offset+start.length
    if(offset<0||text.lastIndexOf(start)!==offset||stop<0)
      throw Error('Review unlock preview in '+file+' near '+start.slice(0,58))
    text=text.slice(0,offset)+result+text.slice(stop)
  }
  writeFileSync(file,text)
}

const rules=`import {previewRoute} from './unlock-preview.mjs'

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
`

export function patchPracticeUnlocks(root){
  const file=name=>join(root,'frontend/ver-005/game',name+'.mjs')
  edit(file('practice-trail'),[
    ['// This ledger belongs',rules,'export function mountPracticeGate'],
    ['const {paid,cost,record,eligible,subscribeRules}=routes',
      'const {repaired:paid,quote,record,eligible,subscribeRules}=routes'],
    ['    const amount=cost(), canPay=balance()>=amount',`    const offer=quote(r),farm=routes.selected?.()
    if(offer.error)return notice(offer.error)
    const {amount}=offer,canPay=balance()>=amount
    const difference=Math.abs(Math.round(balance()*100)-Math.round(amount*100))/100`],
    ['(balance()-amount)','difference'],
    ['(amount-balance())','difference'],
    ['Pay ${amount} SEED',"${amount?'Pay '+amount+' SEED':'Repair for free'}"],
    ['      if(active()&&frame()===target',`      const latest=quote(r)
      if(active()&&frame()===target&&r===region()&&routes.selected?.()===farm&&!paid(r)&&
          !latest.error&&latest.amount===amount&&latest.revision===offer.revision&&balance()>=amount){
        record(r,amount);debit(amount);sync(true)
        notice(coast?'Skiff restored · Tap the boat to Scout.':'Bridge restored · Follow the trail east.')
      }else{
        sync()
        notice(latest.error||'The farm or quote changed. Review the repair again.')
      }
`,'      close()']
  ])
  edit(file('training'),[
    ['import {practiceRoutes,mountPracticeGate','import {previewFarms,practiceRoutes,mountPracticeGate'],
    ['const source=embedded?previewRules:practiceRoutes()','const source=embedded?previewFarms(farms,previewRules):practiceRoutes()'],
    ['const routes={...source,paid:()=>source.paid(farms.active)||0,',
     'const routes={...source,selected:()=>farms.active,repaired:()=>source.repaired(farms.active),'],
    ['const {paid,eligible}=routes','const {repaired:paid,eligible}=routes'],
    ['s.lands.get(id).repaired=!!n','s.lands.get(id).repaired=source.repaired(id)'],
    ["type:'blockshire:encounter:open',region,hero,house,meal,scouted:true",
     "type:'blockshire:encounter:open',region,farm:source.key(farms.active),hero,house,meal,scouted:true"]
  ])
}

export function patchEditorUnlocks(root){
  const file=name=>join(root,'tools/editor',name)
  edit(file('trails/gate.mjs'),[
    ['import {mountPracticeGate}', 'import {mountPracticeGate,repairQuote}'],
    ['blockshire:editor:crossings:1:', 'blockshire:editor:ver-005:crossings:'],
    ['export const paid=',`function charge(r){
  const raw=get(r)
  if(!raw||!/^(0|[1-9][0-9]*)(?:[.][0-9]{1,2})?$/.test(raw))return null
  const value=Number(raw)
  return Number.isSafeInteger(Math.round(value*100))?value:null
}
export const paid=r=>charge(r)??0
export const repaired=r=>charge(r)!==null
export function reset(r){set(r,'')}
export function repairLabel(r){
  const offer=repairQuote(r)
  if(offer.closed)return '停售'
  if(offer.error)return offer.price?offer.price+' SEED · 试玩精度不支持':'暂不可用'
  return (offer.amount?offer.price+' SEED':'免费')+(offer.revision?'':' · 默认')
}
`,'export function eligible'],
    ['editorRoutes={paid,cost,eligible,record:set','editorRoutes={paid,repaired,quote:repairQuote,eligible,record:set']
  ])
  edit(file('index.html'),[
    ['  <label for="repair-fee">','  <p>各地区报价来自 Dashboard 的解锁管理。同步前按默认价格试玩，已修复的路线保留原记录。</p>\n','  <div id="trail-list">']
  ])
  edit(file('workspace.mjs'),[
    ['import {paid,reset,cost,fee,eligible}', 'import {paid,repaired,reset,repairLabel,eligible}'],
    ['async function enter(origin,region,hero,house,meal){',`async function enter(origin,region,hero,house,meal,farm=region){
  if(farm!==region&&!/^copy-[0-9]+-[0-9]+$/.test(farm))return`],
    ['||!paid(region)||!eligible(region).eligible','||!repaired(farm)||!eligible(region).eligible'],
    ['if(active!==origin||!paid(region))','if(active!==origin||!repaired(farm))'],
    ["enter('design',m.region,m.hero,m.house,m.meal)","enter('design',m.region,m.hero,m.house,m.meal,m.farm)"],
    ["enter('play',m.region,m.hero,m.house,m.meal)","enter('play',m.region,m.hero,m.house,m.meal,m.farm)"],
    ["status.textContent=paid(i)?'已修复 · '+paid(i)+' SEED':'尚未修复'",
      "status.textContent=repaired(i)?'已修复 · '+(paid(i)?paid(i)+' SEED':'免费'):'尚未修复 · '+repairLabel(i)"],
    ['undo.disabled=!paid(i)','undo.disabled=!repaired(i)'],
    ["el('repair-fee').oninput",`const refreshRoutes=()=>{if(el('route-options').open)options()}
window.BS?.on?.(event=>{
  if(event.topic==='unlocks'&&event.key==='ver-005-dev')refreshRoutes()
})
Promise.resolve(window.BS?.ready).then(refreshRoutes)
addEventListener('storage',event=>{
  if(!event.key?.startsWith('blockshire:editor:ver-005:crossings:'))return
  refreshRoutes()
  designGate?.sync()
  if(active==='play')notify(!document.hidden,true)
})
el('routes').onclick=()=>{options();el('route-options').showModal()}
`,"el('dismiss-routes').onclick"]
  ])
}
