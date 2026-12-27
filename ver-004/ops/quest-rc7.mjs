// The wallet client and this panel pin exactly the same Base Sepolia release.
// Do not route this operation through the RC4 sandbox or a user-supplied RPC.
import {Interface, getAddress, ZeroAddress, sha256} from './ethers.min.js'
import {endpoints, publicRPC, validateCode} from './token-rc7.mjs?v=bd1cd239aedd'
import {prepareTransport} from './token-transport.mjs?v=bd1cd239aedd'

const pin='0x264097cb192a8f697c1c487e464ce9adbbb0ab992bae7bff93e81f67aa6a1aea'
const chainId=84532, unit=10n**18n
const abi=new Interface([
  'function owner() view returns(address)',
  'function budget(address) view returns(uint256,uint256,uint256,uint256,uint256)',
  'function availability(address) view returns(uint256,uint256,uint256,uint256)',
  'function setBudgets(uint256,uint256)',
  'event BudgetsChanged(uint256,uint256)',
])
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const whole=n=>(n/unit).toString()
export function parseLimits(global,wallet){
  return [global,wallet].map((v,i)=>{
    const cap=i?100:5000
    check(/^\d{1,4}$/.test(v)&&Number(v)<=cap,(i?'单钱包':'全服')+'须填 0 至 '+cap+' 的整数')
    return BigInt(v)*unit
  })
}

export async function manifest(signal){
  const r=await fetch('./play/manifest-rc7-0ac1a298.json',{credentials:'omit',redirect:'error',cache:'no-store',signal})
  check(r.ok,'暂时无法读取 RC7 部署清单')
  const bytes=new Uint8Array(await r.arrayBuffer())
  check(sha256(bytes)===pin,'RC7 部署清单与玩家端不匹配')
  const m=JSON.parse(new TextDecoder().decode(bytes))
  check(m.chainId===chainId&&m.tag==='ver-004-rc7','轮次不匹配')
  return m
}

export async function snapshot(m,send,account,block){
  check(BigInt(await send('eth_chainId'))===BigInt(chainId),'请切换至 Base Sepolia')
  block??=await send('eth_blockNumber')
  const {NpcBoard,Homestead}=m.addresses
  const read=async(to,key,...args)=>abi.decodeFunctionResult(key,
    await send('eth_call',[{to,data:abi.encodeFunctionData(key,args)},block]))
  const [,[owner]]=await Promise.all([
    validateCode(send,m,block,['NpcBoard','Homestead']),read(Homestead,'owner')
  ])
  const player=account?getAddress(account):owner
  check(player!==ZeroAddress,'请填写有效钱包')
  const [[utcDay,globalLimit,walletLimit,globalSpent,walletSpent],
    [globalReserved,walletReserved,globalAvailable,walletAvailable]]=await Promise.all([
    read(NpcBoard,'budget',player),read(NpcBoard,'availability',player)
  ])
  return {block,player,owner,utcDay,globalLimit,walletLimit,globalSpent,walletSpent,
    globalReserved,walletReserved,globalAvailable,walletAvailable}
}

export async function prepareLimits(m,provider,prior,next,signal){
  const {owner}=prior,to=m.addresses.NpcBoard
  check(next.length===2&&parseLimits(...next.map(whole)).every((v,i)=>v===next[i]),'限额须为整数 SEED')
  const sameLimits=(s,[g,w])=>s.globalLimit===g&&s.walletLimit===w
  check(!sameLimits(prior,next),'当前已是该额度，无需签名')
  const send=(method,params=[])=>provider.request({method,params})
  const data=abi.encodeFunctionData('setBudgets',next)
  const expected=abi.encodeEventLog(abi.getEvent('BudgetsChanged'),next)
  const step={to,data,
    matches:log=>log.address?.toLowerCase()===to.toLowerCase()&&log.topics?.length===1&&
      log.topics[0]?.toLowerCase()===expected.topics[0]&&log.data?.toLowerCase()===expected.data,
    async verify(receipt){
      check(sameLimits(await snapshot(m,send,owner,receipt.blockNumber),next),'交易已提交，但限额回读不符')
    }}
  return prepareTransport({provider,chainId,owner,signal,steps:[step],authority:'Homestead',async recheck(){
    const live=await snapshot(m,send,owner)
    check(live.owner===owner&&sameLimits(live,[prior.globalLimit,prior.walletLimit]),'管理员或限额已变化，请刷新')
    await send('eth_call',[{to,from:owner,data},'latest'])
  }})
}

export function mountQuest(root,{wallets,table,preset}){
  const controller=new AbortController(),{signal}=controller
  const find=id=>root.querySelector('[data-q="'+id+'"]')
  root.innerHTML=`<div class="row head"><h2>任务奖励预算</h2><button data-q="refresh" class="mini">刷新链上数据</button></div>
    <div class="pad stack">
      <div class="row"><label style="flex:1">查询玩家地址（留空查看管理员）<input data-q="player" placeholder="0x…" autocomplete="off"></label>
      <button data-q="lookup">查询额度</button></div>
      <div data-q="report"></div>
      <p class="sub">所有 NPC 共用额度。接单预留，交付转为已发，到期自动释放。每天 00:00 UTC 重置已发，预留跨日保留。全服可用额还受委托账户余额限制。</p>
      <fieldset data-q="edit" disabled style="border:0;padding:0;margin:0;min-width:0" class="stack">
        <div class="row"><h3>调整每日上限</h3><button data-q="preset" class="mini"></button></div>
        <div class="grid tri">
          <label>全服 · 0–5,000 SEED<input data-q="global" inputmode="numeric"></label>
          <label>单钱包 · 0–100 SEED<input data-q="wallet" inputmode="numeric"></label>
          <label>管理员钱包<select data-q="provider"></select></label>
        </div>
        <p class="sub">只影响新接单。任一项填 0 即暂停新单。不会增发或划转 SEED，提交需支付测试网 Gas。</p>
        <div class="tools"><button data-q="review" class="primary">核对并模拟</button></div>
      </fieldset>
      <div data-q="confirm" hidden><p data-q="summary" style="overflow-wrap:anywhere"></p>
        <div class="tools"><button data-q="send" class="primary">在钱包确认调额</button><button data-q="cancel">返回修改</button></div>
      </div>
      <p data-q="status" role="status" style="overflow-wrap:anywhere"></p>
    </div>`
  const providers=Array.from(wallets)
  if(!providers.length&&window.ethereum)providers.push([window.ethereum,'浏览器钱包'])
  for(const [i,[,name]] of providers.entries())find('provider').add(new Option(name,String(i)))
  find('preset').textContent='预填 '+preset.global+' / '+preset.wallet
  const say=msg=>{find('status').textContent=msg}
  let round,prior,plan,working=false
  function controls(){
    find('edit').disabled=working||!prior||!!plan
    for(const key of ['lookup','refresh','player'])find(key).disabled=working||!!plan
    find('confirm').hidden=!plan
    for(const key of ['send','cancel'])find(key).disabled=working
    find('review').disabled=!providers.length
  }
  function display(view){
    prior=view
    find('report').innerHTML=table(view,view.player,true)
    const status=document.createElement('p')
    status.className='sub'
    status.style.overflowWrap='anywhere'
    status.textContent='Base Sepolia · RC7 · 区块 #'+Number(view.block)+' · '+new Date(Number(view.utcDay)*86400000).toISOString().slice(0,10)+' UTC · Homestead 所有者 '+view.owner
    find('report').prepend(status)
    find('global').value=whole(view.globalLimit)
    find('wallet').value=whole(view.walletLimit)
  }
  const run=fn=>async()=>{
    if(working||signal.aborted)return
    working=true
    controls()
    try{await fn()}catch(e){plan=null;say(e.message||'读取失败，请刷新')}
    finally{working=false;controls()}
  }
  const load=run(async()=>{
    prior=null
    find('report').replaceChildren()
    say('正在核对 RC7 合约和额度…')
    round=await manifest(signal)
    const input=find('player').value.trim()
    const player=input?getAddress(input):null
    let error
    for(const url of endpoints){
      signal.throwIfAborted()
      try{
        const view=await snapshot(round,publicRPC(url,signal),player)
        display(view)
        say(providers.length?'':'当前为只读模式。请在带有钱包扩展的浏览器中调整。')
        return
      }catch(e){error=e}
    }
    throw error
  })
  find('refresh').onclick=find('lookup').onclick=load
  find('preset').onclick=()=>{
    find('global').value=preset.global
    find('wallet').value=preset.wallet
    say('已预填，链上额度尚未改变。')
  }
  find('review').onclick=run(async()=>{
    const [provider]=providers[Number(find('provider').value)]
    const next=parseLimits(find('global').value.trim(),find('wallet').value.trim())
    say('正在核对管理员、限额和合约，并模拟 setBudgets…')
    plan=await prepareLimits(round,provider,prior,next,signal)
    find('summary').textContent='Base Sepolia · NpcBoard '+round.addresses.NpcBoard+' · setBudgets · 全服 '+
      whole(prior.globalLimit)+' → '+whole(next[0])+' SEED，单钱包 '+whole(prior.walletLimit)+' → '+whole(next[1])+' SEED。交易金额 0 ETH。'
    say('模拟通过，等待管理员确认。')
  })
  find('cancel').onclick=()=>{plan=null;say('已取消，未提交。');controls()}
  find('send').onclick=run(async()=>{
    const [provider]=providers[Number(find('provider').value)]
    const player=prior.player
    const {results:[result]}=await plan.send(r=>say(r.hash?'已提交，等待核验 · '+r.hash:'等待钱包确认…'))
    plan=null
    if(result.status==='failed')throw Error(result.error)
    prior=null
    find('report').replaceChildren()
    check(result.status==='confirmed',(result.error||'回执待核验')+' · 请刷新核对后再操作 '+(result.hash||''))
    const msg='限额已生效 · 区块 #'+result.block+' · '+result.hash
    try{display(await snapshot(round,(method,params=[])=>provider.request({method,params}),player,'0x'+result.block.toString(16)))}
    catch{say(msg+' · 请刷新查看额度');return}
    say(msg)
  })
  load()
  return ()=>controller.abort()
}
