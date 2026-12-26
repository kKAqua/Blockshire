import {JsonRpcProvider,Wallet,getAddress,getCreateAddress,getBytes,hexlify,formatEther,toQuantity,FetchRequest} from '../ethers.min.js'
import {check} from '../deploy-core.mjs'
import {actions,chain,loadKit,precheck,quote,run,refund} from './solo-engine.mjs'
import {actionLabels,extensionLabels,fees} from './release-check.mjs'
import {discover,authorize} from './connect.mjs'
import {downloadName,baseOnly} from './extension.mjs'
import {publishRound} from '../round-link.mjs'

const $=id=>document.getElementById(id), wait=ms=>new Promise(ok=>setTimeout(ok,ms))
const name='blockshire-004-rc7-base-sepolia', labels={...actionLabels,...extensionLabels}
const endpoint=new FetchRequest('https://sepolia.base.org')
endpoint.timeout=28000
const p=new JsonRpcProvider(endpoint,Number(chain),{staticNetwork:true,batchMaxCount:5,cacheTimeout:-1})
let db,kit,providers=[],draft,wallet,archive
const list=document.querySelector('ol'), rows=actions.map((action,i)=>{
  const li=document.createElement('li'), title=document.createElement('span')
  title.textContent=labels[action]||action
  li.append(String(i+1).padStart(2,'0'),title)
  list.append(li)
  return li
})
function status(message,warn=false){
  $('status').textContent=message
  $('status').classList.toggle('warn',warn)
}
function problem(e){
  const message=e.shortMessage||e.message||'读取节点失败'
  return message.replace(/0x[0-9a-f]{68,}/gi,'…').slice(0,145)
}
function link(a,hash){
  a.href='https://sepolia.basescan.org/tx/'+hash
  a.target='_blank'
  a.rel='noopener noreferrer'
  a.hidden=false
}
function progress(r,i,message) {
  $('fraction').textContent=i+' / 25'
  document.querySelector('progress').value=i
  rows.forEach((li,j)=>{
    li.className=j<i?'done':j===i?'active':''
    if(j<i&&!li.querySelector('a')){
      const a=document.createElement('a')
      a.textContent='已上链 ↗'
      link(a,r.hashes[j])
      li.append(a)
    }
  })
  list.scrollTop=Math.max(0,(rows[i]||rows.at(-1)).offsetTop-rows[0].offsetTop-95)
  status(message+(i<25?' · '+(i+1)+'/25 '+(labels[actions[i]]||actions[i]):''))
}
function summary(r){
  $('summary').hidden=false
  $('funds').textContent=formatEther(r.budget)
  $('gas').textContent=formatEther(r.allowance)
  $('total').textContent=formatEther(BigInt(r.budget)+BigInt(r.allowance))
  for(const id of ['admin','session','payer'])$(id).textContent=r[id]
  if(r.root)link($('root'),r.root)
}
async function prepare(){
  if(!kit)kit=await loadKit(async path=>{
    const res=await fetch(path,{cache:'no-store'})
    check(res.ok,'合约包加载失败，请刷新')
    return res.text()
  })
}
async function openStore(){
  check(navigator.locks&&crypto.subtle&&window.indexedDB,'需要 Chrome 普通窗口及本机存储权限')
  db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1)
    req.onupgradeneeded=()=>req.result.createObjectStore('run')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
function journal(value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('run',value===undefined?'readonly':'readwrite',{durability:'strict'})
    const s=tx.objectStore('run')
    const op=value===undefined?s.get(1):value===null?s.delete(1):s.put(value,1)
    tx.oncomplete=()=>resolve(op.result)
    tx.onabort=()=>reject(tx.error||Error('本机无法保存进度'))
  })
}
// This key is only for a fresh, disposable gas payer. No admin signing material is received.
async function seal(signer){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,getBytes(signer.privateKey))
  return {key,iv,bytes}
}
async function restore(r){
  const {key,iv,bytes}=r.vault
  const signer=new Wallet(hexlify(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes))))
  check(signer.address===r.payer,'本轮临时账户不匹配')
  return signer
}
async function network(provider) {
  check(BigInt(await provider.request({method:'eth_chainId'}))===chain,'请将钱包切换到 Base Sepolia 后重新预检')
}
function reset(){
  draft=null
  $('summary').hidden=$('start').hidden=true
}
async function connect(){
  reset()
  $('connect').disabled=true
  const fields=['wallet','preset','budget','limit'].map($)
  fields.forEach(field=>field.disabled=true)
  try{
    wallet=providers[$('wallet').value]?.provider
    check(wallet,'请在已安装 MetaMask 的 Chrome 中打开此页')
    status('正在核对账户、网络、部署代码和费用…')
    const admin=getAddress((await authorize(wallet,false))[0])
    await network(wallet)
    const {total,single}=fees($('budget').value,$('limit').value),preset=$('preset').value
    const [nonce,latest,{amount}]=await Promise.all([p.getTransactionCount(admin,'pending'),
      p.getTransactionCount(admin,'latest'),quote(p),prepare()])
    check(latest===nonce,'钱包还有待确认交易，请等其上链后重新预检')
    const signer=Wallet.createRandom()
    const r={admin,nonce,payer:signer.address,session:getCreateAddress({from:admin,nonce}),budget:String(total),
      limit:String(single),allowance:String(amount),preset,created:new Date().toISOString(),hashes:[]}
    await precheck(p,r,kit)
    draft={r,signer}
    summary(r)
    $('start').hidden=false
    status('预检通过。请核对总额和管理员地址。确认后保持页面打开，刷新会自动续跑。')
    $('start').scrollIntoView({block:'nearest'})
  }catch(e){status(problem(e),true)}
  finally{fields.forEach(field=>field.disabled=false);$('connect').disabled=false}
}
async function launch({r,signer}){
  await network(wallet)
  check(getAddress((await authorize(wallet,true))[0])===r.admin,'账户已更换，请重新预检')
  r.before=await p.getBlockNumber()
  const tx=await precheck(p,r,kit)
  r.vault=await seal(signer)
  await journal(r)
  try{await restore(await journal())}catch(e){await journal(null);throw e}
  $('setup').hidden=true
  status('请在钱包中确认这一次部署交易。后续无需再签名。')
  try{
    const hash=await wallet.request({method:'eth_sendTransaction',params:[tx]})
    check(/^0x[0-9a-f]{64}$/i.test(hash),'等待链上核对启动交易')
    r.root=hash
    await journal(r)
  }catch(e){
    if(Number(e.code)===4001){
      await journal(null)
      throw Error('已取消部署，未启动自动执行。')
    }
    // A wallet can lose its response after broadcast. Never prompt a second time.
  }
  return r
}
async function recover(r){
  if(r.root)return
  let lo=r.before,hi=await p.getBlockNumber()
  check(await p.getTransactionCount(r.admin,hi)>r.nonce,'等待钱包首次交易上链，正在自动核对')
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2)
    if(await p.getTransactionCount(r.admin,mid)>r.nonce)hi=mid
    else lo=mid+1
  }
  const b=await p.send('eth_getBlockByNumber',[toQuantity(lo),true])
  const tx=b.transactions.find(t=>t.from.toLowerCase()===r.admin.toLowerCase()&&Number(t.nonce)===r.nonce)
  check(tx&&!tx.to,'启动交易未匹配，已停止。请保留进度。')
  r.root=tx.hash
  await journal(r)
}
function ready(r){
  archive=r.done
  publishRound(baseOnly(archive))
  $('download').hidden=$('download').disabled=false
  $('check').textContent='✓ 25 项链上记录与 4 项管理员权限已核验'
  status('部署完成，已通过 Base Sepolia 最终确认。请保存完整部署记录。')
  $('notice').textContent=r.returned?'已向管理员退回 '+formatEther(r.returned)+' 测试 ETH。':
    r.refunded?'临时余额不足以覆盖退款费用。':'剩余 Gas 尚未退回，正在自动重试。'
}
async function complete(r){
  summary(r)
  if(r.done){
    progress(r,25,'正在读取完成记录')
    ready(r)
    if(r.refunded)return
  }
  await prepare()
  await recover(r)
  summary(r)
  const signer=await restore(r)
  if(!r.done){
    if(!r.hashes.length){
      status('正在确认启动交易。无需再次签名，请保持页面打开。')
      for(let n=0;n<15;n++){
        if(await p.getTransactionReceipt(r.root))break
        await wait(1800)
      }
    }
    progress(r,r.hashes.length,'正在核对链上进度')
    const m=await run(p,r,kit,signer,journal,(i,msg)=>progress(r,i,msg))
    $('check').textContent='已核验 · 正在等待区块最终确认'
    if(!r.refunded){
      status('已完成部署及权限交接，正在退回可用 Gas 余额…')
      try{await refund(p,r,kit,signer,journal)}catch{$('notice').textContent='稍后自动重试退回 Gas 余额。'}
    }
    const {blockTag,blockHash}=m.extension
    for(;;){
      const b=await p.getBlock('finalized')
      if(b&&b.number>=blockTag)break
      status('25 项已上链，等待最终确认。当前 '+(b?.number??'…')+'，目标 '+blockTag+'。可稍后在原浏览器重新打开，无需签名。')
      await wait(12000)
    }
    check((await p.getBlock(blockTag))?.hash===blockHash,'区块发生变化，正在重新核对')
    r.done=m
    if(r.refunded)delete r.vault
    await journal(r)
    ready(r)
  }
  if(!r.refunded){
    await refund(p,r,kit,signer,journal)
    delete r.vault
    await journal(r)
    ready(r)
  }
}
async function controller(start=false){
  $('start').hidden=$('retry').hidden=true
  $('setup').hidden=true
  if(start)status('正在核对部署计划并保存本机恢复信息…')
  try{
    await navigator.locks.request(name,{ifAvailable:true},async lock=>{
      check(lock,'本轮部署正在另一个标签页执行，请回到原页面。')
      let r=await journal()
      if(!r&&start&&draft)r=await launch(draft)
      draft=null
      if(!r){$('setup').hidden=false;return}
      for(let attempt=0;;attempt++){
        try{await complete(r);return}
        catch(e){
          const message=problem(e)
          if(/失败，已停止|不一致|不匹配|回退|不符|已停止/.test(message)||attempt>=20)throw e
          status(message+'。已保存进度，稍后自动重试，无需重新签名。',true)
          await wait(Math.min(15000,2000*(1+attempt)))
          r=await journal()
        }
      }
    })
  }catch(e){
    status(problem(e),true)
    if(!await journal()&&e.message?.includes('另一个标签页'))$('retry').hidden=false
    else if(!await journal()){reset();$('setup').hidden=false}
    else $('retry').hidden=false
  }
}
$('download').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(archive,null,2)],{type:'application/json'}))
  a.download=downloadName('deployment.json',archive)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('connect').onclick=connect
$('setup').oninput=reset
$('start').onclick=()=>controller(true)
$('retry').onclick=()=>controller()
async function init(){
  await openStore()
  discover(window,entries=>{
    providers=entries
    if(!entries.length)return
    $('wallet').replaceChildren(...entries.map(({name},i)=>new Option(name,i)))
    $('connect').disabled=false
  })
  if(!providers.length)status('未检测到钱包。请使用已安装 MetaMask 的 Chrome 普通窗口。')
  await controller()
}
init().catch(e=>status(problem(e),true))
