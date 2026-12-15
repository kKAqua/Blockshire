import {roundId,same} from './chain.mjs'
import {link,esc,short,money} from './views.mjs'

const memory=new Map()
const keyOf=account=>'blockshire:84532:'+roundId+':'+account.toLowerCase()
const valid=r=>/^0x[0-9a-f]{64}$/i.test(r?.hash) && typeof r.label==='string' && ['pending','success','failed','check'].includes(r.state)
export function entries(account){
  const key=keyOf(account)
  try{const list=JSON.parse(localStorage.getItem(key));if(Array.isArray(list)&&!memory.has(key))return list.filter(valid)}catch{}
  return memory.get(key)||[]
}
function save(account,rows){
  const key=keyOf(account)
  memory.set(key,rows)
  try{localStorage.setItem(key,JSON.stringify(rows));memory.delete(key)}catch{}
}
export function record(ctx,action,hash){
  const {label,name,method,args}=action
  const row={label,name,method,hash,state:'pending',time:new Date().toISOString(),beforeSeed:money(ctx.seed),
    args:args.map(String),startBlock:ctx.block}
  save(ctx.account,[row,...entries(ctx.account).filter(e=>e.hash!==hash)].slice(0,300))
}
export async function reconcile(ctx){
  const list=entries(ctx.account).filter(r=>r.state==='pending').map(r=>({...r}))
  for(const row of list){
    const raw=await ctx.wallet.request({method:'eth_getTransactionReceipt',params:[row.hash]})
    if(!raw || Number(raw.blockNumber)>ctx.block)continue
    if(!same(raw.transactionHash,row.hash))continue
    row.block=Number(raw.blockNumber)
    row.state=Number(raw.status)===1?'success':'failed'
    if(row.state==='success'){
      const logs=(raw.logs||[]).filter(l=>same(l.address,ctx.addresses[row.name]))
      // Wallet relayers can wrap a call. Never infer a successful game action
      // solely from the receipt of the outer transaction.
      if(!logs.length)row.state='check'
      if(row.method==='deliver'){
        const req=await ctx.contracts.RoundRandomness.requests(row.args[0],{blockTag:ctx.block})
        if(req.state!==3n)row.state='check'
      }
      if(row.method==='activate'&&!ctx.active)row.state='check'
      if(row.method==='requestDraw'){
        const id=await ctx.contracts.Genesis.requestOf(ctx.account,row.args[0],{blockTag:ctx.block})
        const vrf=await ctx.contracts.RoundRandomness.vrfId(ctx.addresses.Genesis,id,{blockTag:ctx.block})
        row.localId=String(id);row.vrfId=String(vrf)
        if(!id||!vrf)row.state='check'
      }
    }
    row.observedBlock=ctx.block
    row.afterSeed=money(ctx.seed)
    save(ctx.account,entries(ctx.account).map(r=>r.hash===row.hash?row:r))
  }
  return entries(ctx.account)
}
export function entryText(row){
  const state={pending:'等待确认',success:'已确认',failed:'交易失败',check:'请核对结果'}[row.state]
  return '<span>'+esc(row.label)+' · <b>'+state+'</b></span> '+link('tx',row.hash,short(row.hash))
}
export function history(ctx){
  const rows=entries(ctx.account)
  return '<div class="stack"><small>'+esc(ctx.account)+'<br>仅显示此浏览器记录的本轮交易。区块浏览器可查看完整历史。</small>'+
    (rows.length?'<button class="secondary" data-do="export">导出测试记录 JSON</button>':'<p>当前钱包还没有本地交易记录。</p>')+
    rows.map(r=>'<div class="tx">'+entryText(r)+'<small>'+esc(r.name+'.'+r.method)+' · '+esc(r.block?'#'+r.block:'已提交')+'</small>'+
      (r.vrfId?'<small>请求 #'+esc(r.localId)+' · VRF '+esc(r.vrfId)+'</small>':'')+
      (r.state==='pending'?'<button class="secondary" data-clear="'+r.hash+'">钱包已取消或替换这笔交易</button>':'')+'</div>').join('')+'</div>'
}
export function dismiss(account,hash){
  save(account,entries(account).map(row=>row.hash===hash&&row.state==='pending'?{...row,state:'check'}:row))
}
export function download(ctx){
  const json=JSON.stringify({chainId:84532,tag:'qa-001',roundId,account:ctx.account,exported:new Date().toISOString(),records:entries(ctx.account)},null,2)
  const a=document.createElement('a');a.download='BlockShire-qa-001-'+ctx.account.slice(-6)+'.json'
  a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
