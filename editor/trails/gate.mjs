import {trialFor,scoutPlan,subscribeRules} from '../../toolbox/pet-rules.mjs?v=pet6'
const key='blockshire:editor:crossings:1:'
export const names=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const channel='bs:crossing:1'
const memo=new Map()
function get(k){
  try{return localStorage.getItem(key+k)}catch{return memo.get(k)}
}
function set(k,v){
  try{localStorage.setItem(key+k,String(v))}catch{memo.set(k,String(v))}
}
export const paid=r=>Math.max(0,Number(get(r))||0)
export const cost=()=>Math.max(1,Math.min(9999,Math.floor(Number(get('fee'))||100)))
export function fee(amount){set('fee',amount)}
export function reset(r){set(r,0)}
export function eligible(r){return scoutPlan(r,trialFor(r))}
export function mountGate({doc,frame,active,region,balance,debit,notice,go,changed}){
  const win=doc.defaultView
  let current,form,inFlight=false
  const send=(type,extra={})=>{
    const f=frame()
    if(f?.contentWindow)f.contentWindow.postMessage({channel,type,region:region(),...extra},'*')
  }
  const sync=(animate=false)=>{
    if(!Number.isInteger(region()))return
    send('sync',{fixed:!!paid(region()),animate})
    changed?.()
  }
  const focus=()=>frame()?.contentWindow?.focus()
  const walk=()=>{if(active()){focus();send('walk')}}
  function ask(r){
    if(form?.open||inFlight||paid(r))return
    form?.remove()
    const amount=cost(), canPay=balance()>=amount
    const dialog=form=doc.createElement('dialog')
    dialog.className='bs-repair'
    const coast=r===1
    dialog.innerHTML=`<style>
      dialog.bs-repair{color:#fff2cc;background:#211e30;box-sizing:border-box;width:min(352px,92vw);margin:auto;padding:5px;border:3px solid #352334;border-radius:6px;box-shadow:0 0 0 2px #ffc888,0 6px #110e20,0 20px 36px #120f235c;font:16px/1.4 var(--pixel,monospace);text-align:center}
      .bs-repair::backdrop{background:#11122773}
      .bs-repair section{position:static;background:#292439;border:2px solid #bd8960;padding:18px;display:block}
      .bs-repair strong{display:block;font-size:20px;color:#ffe5a7;margin:7px 0}
      .bs-repair p{font:14px/1.5 system-ui;color:#e4dbe1;margin:0 0 12px}
      .bs-repair small{color:#9edcc9;font:700 11px/1.4 system-ui;letter-spacing:1px;text-transform:uppercase}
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
      <p style="margin:10px 0 0">${canPay?'Practice balance · '+balance()+' → '+(balance()-amount):'You need '+(amount-balance())+' more SEED.'}</p>
      <footer><button type="button" id="cancel-repair">Cancel</button><button type="button" id="pay-repair" ${canPay?'':'disabled'}>Pay ${amount} SEED</button></footer></section>`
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
      if(active()&&frame()===target&&r===region()&&!paid(r)&&cost()===amount&&balance()>=amount){
        set(r,amount);debit(amount);sync(true)
        notice(coast?'Skiff restored · Tap the boat to Scout.':'Bridge restored · Follow the trail east.')
      }else sync()
      close()
    }
    dialog.showModal()
  }
  function receive(event){
    const m=event.data
    if(m?.channel!==channel||!frame()||event.source!==frame().contentWindow||
      (event.origin!==location.origin&&event.origin!=='null')||m.region!==region())return
    if(m.type==='init'){current=event.source;sync();return}
    if(!active()||inFlight||current!==event.source||form?.open)return
    const r=region(),late=r===1||paid(r)
    if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||Math.abs(m.x-(late?1162:652))>31||Math.abs(m.y-317)>31)return
    if(m.type==='repair'&&!paid(r))ask(r)
    if(m.type!=='scout'||!paid(r))return
    const p=eligible(r)
    if(!p.eligible)return notice(p.blocked||p.problems.find(Boolean)||'No visitors yet.')
    inFlight=true
    go()
    win.setTimeout(()=>{inFlight=false},1200)
  }
  const update=()=>sync()
  win.addEventListener('message',receive)
  win.addEventListener('storage',update)
  const unsubscribe=subscribeRules(update)
  return {sync,walk,destroy(){
    win.removeEventListener('message',receive)
    win.removeEventListener('storage',update)
    unsubscribe?.()
    form?.close()
  }}
}
