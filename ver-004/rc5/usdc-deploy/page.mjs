import { formatEther } from '../ethers.min.js'
import { check, checkDeploymentTag, circleUSDC, fundIndex, publicActions } from '../deploy-core.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import { authorize, discover, timeout } from './connect.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import { session, identity, supportsAtomic } from './wallet.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import { allReceipts, baseOnly, compatibleProgress, downloadName, extraActions, extraGas, readExtension, resumePair, runExtensions } from './extension.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import { actionLabels, extensionLabels, bindPlan, decodeKit, checkPrior, checkedDigest, fees } from './release-check.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import {prepareFinal,sendRecorded,recoverBase} from './atomic-deploy.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import release from './release.mjs?v=01f0d0cc1dc39976-cad4a6003f90'
import { publishRound, sharedDraft } from '../round-link.mjs?v=01f0d0cc1dc39976-cad4a6003f90'

const $ = id => document.getElementById(id)
const actions=[...publicActions,...extraActions]
const descriptions=actions.map(action=>actionLabels[action] || extensionLabels[action])
const rows=descriptions.map(title=>{
  const row=document.createElement('li')
  row.textContent=title
  row.append(document.createElement('span'))
  $('steps').append(row)
  return row
})
function status(message,error=false) {
  $('status').textContent=message
  $('status').className=error?'error':''
}
function errorText(e) {
  if(e.code===4001 || e.code==='ACTION_REJECTED')return '已取消钱包请求。'
  return String(e.shortMessage || e.message || e).slice(0,220)
}
function show(m,checking=false) {
  const receipts=allReceipts(m)
  const count=checking?0:receipts.filter(r=>r.block).length
  $('count').textContent=receipts.length+' / '+rows.length
  $('progress').value=receipts.length
  $('stage').textContent=checking?'已读取 '+receipts.length+' 项记录 · 正在复核':
    count===actions.length?'全部通过':receipts.length>=publicActions.length?
    '已提交 '+receipts.length+' 项 · 已核验 '+count+' 项':'第 1 阶段 · 基础合约'
  rows.forEach((row,i)=>{
    const r=receipts[i]
    const el=document.createElement(r?'a':'span')
    if(r) {
      el.href='https://sepolia.basescan.org/tx/'+r.hash
      el.target='_blank'
      el.rel='noopener noreferrer'
    }
    const safe=i===23 && m?.extension?.prebindSafe
    el.textContent=r&&checking?'待复核 ↗':safe?'预演通过 ↗':r?.block?'已核验 ↗':r?'已发送 ↗':'待确认'
    row.className=checking&&r?'current':r?.block?'done':r?'current':''
    row.lastChild.replaceWith(el)
  })
}
function download(name,value,round) {
  const blob=new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)+'\n'],{type:'application/json'})
  const link=document.createElement('a')
  link.download=downloadName(name,round)
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function review(action,tx,state) {
  const i=actions.indexOf(action)
  check(i>=0,'未知交易')
  const calls=tx.calls || [tx]
  const end=calls.length>1?'–'+(i+calls.length):''
  $('position').textContent='Base Sepolia　·　第 '+(i+1)+end+' / '+actions.length+' 项'
  $('title').textContent=descriptions.slice(i,i+calls.length).join('、')
  $('from').textContent=tx.from
  $('to').textContent=calls.map(c=>c.to || '创建新合约　·　'+action).join(' · ')
  $('amount').textContent=formatEther(calls.reduce((total,c)=>total+BigInt(c.value || 0),0n))+' 测试 ETH'
  $('data').textContent=tx.calls ? JSON.stringify(calls,null,2) : tx.data || '0x'
  const steps=actions.slice(i,i+calls.length)
  const notes=[]
  if(action==='Furniture')notes.push('创建本轮独立的家具集合，关联房屋合约。')
  if(action==='WishingPool')notes.push('同时创建服装集合。已核验家具地址 '+state.furniture+'。')
  if(action==='bindWishingPool' && state.prebindSafe)notes.push('你选择了提前绑定。第 24 项已达到 safe，仍可能发生链重组。若希望等到最终确认，请停止并取消提前绑定选项。')
  if(action==='bindWishingPool')notes.push('绑定预演已通过。此操作仅能执行一次。许愿池 '+state.pool+'，服装 '+state.apparel+'，家具 '+state.furniture+'。')
  if(steps.includes('fund'))notes.push('将向本轮随机数合约转入预算，请核对收款地址和金额。')
  if(steps.includes('open USDC'))notes.push('在 Genesis 设置激活价 1 USDC，代币地址 '+circleUSDC+'（6 位小数）。此项无需支付或授权 USDC。')
  if(!tx.to && tx.gas)notes.push('已通过本次创建的 Gas 预检。请求上限为 '+BigInt(tx.gas).toLocaleString('zh-CN')+'，请核对钱包实际费用。')
  $('tip').textContent=notes.join(' ') || '核对操作后前往钱包确认。交易一旦确认便无法撤回。'
  return new Promise(resolve=>{
    const modal=$('review')
    modal.returnValue=''
    modal.onclose=()=>resolve(modal.returnValue==='approved')
    $('pause').onclick=()=>modal.close()
    $('approve').onclick=()=>modal.close('approved')
    modal.showModal()
    $('pause').focus()
  })
}
async function main() {
  check(window.top===window.self && window.isSecureContext,'请在独立的 HTTPS 页面打开部署工具')
  const local=['localhost','127.0.0.1'].includes(location.hostname)
  check(local || (location.origin==='https://kkaqua.github.io' && (location.pathname.startsWith('/Blockshire/ver-004/rc5/usdc-deploy/')||location.pathname.startsWith('/Blockshire/ver-004/usdc-deploy/'))),'该页面只允许在项目发布位置运行')
  check(navigator.locks,'请使用支持 Web Locks 的新版 Chrome。')
  check(descriptions.every(Boolean) && publicActions.length===Object.keys(actionLabels).length && actions.length===$('progress').max,'部署步骤不一致')
  const readPublic=async path=>{
    const response=await fetch(new URL(path,import.meta.url),{cache:'no-store',mode:'same-origin',redirect:'error'})
    check(response.ok,'缺少公开文件 '+path)
    return response.text()
  }
  const resumeHashes=resumePair(location.hash)
  if(resumeHashes){
    $('resumeOnly').hidden=false
    $('resumeOnly').textContent='恢复模式 · 只核对原轮次。使用原钱包点击「检查已有连接」，复核第 23、24 项。不会重新部署合约。'
    $('recovery').open=true
  }
  const data=JSON.parse(await readPublic('../data.json'))
  const kit=await decodeKit(release,data,contract=>readPublic('./contracts/'+contract+'.json'))
  $('usdc').textContent=circleUSDC
  $('speed').disabled=true
  $('speed').value=String(kit.plan.speed)
  $('preset').value='dashboard'
  $('build').textContent=release.buildSha256
  $('abiHash').textContent=release.abiSha256
  $('extensionHash').textContent=release.extensionsSha256
  $('extraAbi').disabled=$('abi').disabled=$('exportPlan').disabled=false
  $('extraAbi').onclick=()=>download('extensions-abi.json',Object.fromEntries(
    Object.entries(kit.extensions).map(([key,a])=>[key,a.abi])),record)
  $('abi').onclick=()=>download('abi.json',kit.abiText,record)
  const selectedPlan=account=>bindPlan(kit,account,$('preset').value,$('speed').value)
  const preview=()=>selectedPlan('0x0000000000000000000000000000000000000001')
  $('exportPlan').onclick=()=>download('genesis.json',preview().genesis,record)
  let atomicSupported=false,watcher
  $('stopWait').onclick=()=>{watcher?.abort();$('stopWait').disabled=true}
  $('earlyBind').onchange=()=>{
    if(!busy && record?.extension?.prebindSafe && !$('earlyBind').checked) {
      active=false
      $('accept').checked=false
      controls()
      status('已取消提前绑定，请点击「检查已有连接」等待最终确认。')
    }
  }
  function mined(n,r) {
    const row=rows[n-1]
    if(!row.lastChild.href) {
      const link=document.createElement('a')
      link.target='_blank'
      link.rel='noopener noreferrer'
      row.lastChild.replaceWith(link)
    }
    row.lastChild.href='https://sepolia.basescan.org/tx/'+r.hash
    row.lastChild.textContent='已上链 · 待核验 ↗'
    row.className='current'
    $('stage').textContent=n===25?'绑定交易已上链，剩余核验无需签名':'第 '+n+' 项回执成功 · 区块 '+r.blockNumber
    $('proof').hidden=false
    $('proofLink').href='https://sepolia.basescan.org/tx/'+r.hash
    $('proofLink').textContent='第 '+n+' 项 · 查看交易 ↗'
    $('proofText').textContent='已上链至区块 '+r.blockNumber+'。'+(n===25?'全部交易已发出，等待最终核验。':'无需再次发送这笔交易。')
    $('safeOptions').hidden=n!==24
  }
  let bound=false
  function onBound(view,minedReceipt) {
    bound=true
    for(const row of rows){
      row.className='done'
      if(row.lastChild.href)row.lastChild.textContent='已复核 ↗'
    }
    rows[24].lastChild.textContent='绑定成功 ↗'
    $('stage').textContent='25 / 25 已执行 · 无需再签名'
    $('proofText').textContent='绑定成功 · 区块 '+minedReceipt.blockNumber+'。已在区块 '+view.blockTag+
      ' 核对许愿池、服装、家具。可以保存进度并关闭页面。网络最终确认后点「检查已有连接」下载完整记录。'
    $('stopWait').textContent='暂停后台核验并保留进度'
    $('start').textContent='全部交易已执行'
    $('save').disabled=false
  }
  async function extensions(m,readOnly) {
    watcher=new AbortController()
    const recoverHash=readOnly?$('recoverHash').value.trim():''
    if(m.extension?.receipts.length || m.extension?.pending){
      status('正在核验已提交的扩展交易，请勿重发。')
      $('save').disabled=false
    }
    try {
      return await runExtensions({provider:app.provider,wallet,abi:data.abi,artifacts:kit.extensions,
        digest:release.extensionsSha256,save:store,review,unchanged,status,
        recoverHash,signal:watcher.signal,onMined:mined,onBound,resumeHashes,
        allowSafe:()=>$('earlyBind').checked,
        waiting:on=>{$('stopWait').hidden=!on;$('stopWait').disabled=false}
      },m,readOnly)
    } finally {watcher=null;$('stopWait').hidden=true}
  }
  let providers=[],wallet,account,app,quote,record,imported,expected,key,active=false,busy=false,completed=false
  const money=()=>fees($('budget').value,$('cap').value)
  function controls(){
    const frozen=busy || completed
    const rejected=!!$('file').files[0] && !imported
    for(const id of ['connect','recheck','wallet'])$(id).disabled=frozen || !wallet || rejected
    $('clearFile').hidden=!$('file').files[0]
    $('clearFile').disabled=frozen
    for(const id of ['scan','file','preset','draft'])$(id).disabled=frozen
    for(const id of ['budget','cap'])$(id).disabled=frozen || !!record
    $('atomic').disabled=frozen || !atomicSupported || record?.receipts.length===publicActions.length
    const last=record?.extension?.receipts?.at(-1)
    $('recoverTx').hidden=(!record?.sending&&record?.receipts.length!==publicActions.length)||completed
    $('recoverCaption').textContent=record?.sending?'请粘贴原钱包中第 '+(record.sending.index+1)+' 项的交易哈希':record?.extension?.pending?'原钱包中已提交的交易哈希':
      last&&!last.block?'仅在钱包已加速或取消时，填写替代交易哈希':'若下一项已经签过，请补录该交易哈希后点「检查已有连接」'
    $('recoverHash').disabled=frozen || $('recoverTx').hidden
    if(!$('recoverTx').hidden && $('recoverHash').value.trim())active=false
    if((record?.extension?.pending||record?.sending)&&!busy)$('recovery').open=true
    $('save').disabled=!record
    $('save').textContent=completed?'下载完整记录 · Ver. 004 RC5':'下载进度 · Ver. 004 RC5'
    $('accept').disabled=frozen || !active
    $('start').disabled=$('accept').disabled || !$('accept').checked
    if(!completed){
      const n=allReceipts(record).length
      $('start').textContent=bound?'全部交易已执行':active&&n&&!busy?'从第 '+(n+1)+' 项继续':busy?'正在核对…':'开始核对'
    }
  }
  function invalidate(){
    bound=false
    $('stopWait').textContent='暂停等待并保留进度'
    app?.provider.destroy()
    app=quote=record=account=null
    active=atomicSupported=false
    $('atomic').checked=false
    $('mode').textContent='连接后检测原子批量支持。不会请求升级账户。'
    $('safeOptions').hidden=$('proof').hidden=true
    $('account').textContent='尚未连接'
    $('accept').checked=false
    $('digest').textContent=preview().genesisDigest
    for(const id of ['balance','price','gas'])$(id).textContent='—'
    show(null)
    controls()
  }
  function update(){
    active=false
    try {
      const {single,total,covered,shortfall}=money()
      $('coverage').textContent='按单次上限可支持 '+covered+' 次请求。创世三池最多 39 次。'+(shortfall?'全部覆盖还需 '+formatEther(shortfall)+' 测试 ETH。':'')
      if(!quote)return
      const needsBudget=(record?.receipts.length||0)<=fundIndex
      check(!needsBudget || quote.word<=single,'单次上限低于随机数报价。')
      check(quote.balance>quote.indicativeGas+(needsBudget?total:0n),'测试 ETH 余额不足。')
      active=true
      status('已核对 Base Sepolia USDC 地址和 6 位小数。'+(record?'已恢复原配置和倍率，核对交易后可从第 '+(allReceipts(record).length+1)+' 项继续。':'请核对部署者、费用和选择的方案。签名前请先确认没有其他设备正在部署本轮。'))
    } catch(e) { status(errorText(e),true) }
    finally { controls() }
  }
  const unchanged=()=>check(expected===localStorage.getItem(key),'本轮进度已在其他窗口更新，请刷新核对。')
  function store(m) {
    unchanged()
    record=m
    if(m.extension?.receipts?.length===3 || m.wishingPool)$('safeOptions').hidden=true
    if(m.wishingPool)$('proof').hidden=true
    if(imported)imported=structuredClone(m)
    show(m)
    $('save').disabled=false
    const next=JSON.stringify(m)
    localStorage.setItem(key,next)
    expected=next
  }
  function finish(m) {
    const receipts=allReceipts(m)
    check(m.wishingPool && receipts.length===actions.length && receipts.every(r=>r.block && r.blockHash),
      '所有合约完成绑定和核验后才可结束')
    store(m)
    completed=true
    bound=false
    $('done').hidden=false
    $('start').textContent='全部合约已核验'
    const base=baseOnly(m)
    const shared=publishRound(base)
    $('baseManifest').onclick=()=>download('manifest.json',base,base)
    $('results').hidden=false
    const a=m.addresses,e=m.extension
    const collections={角色:a.GenesisCharacters,房屋:a.Houses,农场:a.Farms,宠物:a.Wildlife,
      活体牲畜:e.animalNFT,农产品:a.Farm,道具:a.Items,服装:e.apparel,家具:e.furniture,许愿池:e.pool}
    for(const [label,address] of Object.entries(collections)) {
      const link=document.createElement('a')
      link.textContent=label+' · '+address.slice(0,8)+'…'+address.slice(-6)
      link.href='https://sepolia.basescan.org/address/'+address
      link.title=address
      link.target='_blank'
      link.rel='noopener noreferrer'
      $('addresses').append(link)
    }
    status(new Set(receipts.map(r=>r.hash)).size+' 笔交易、'+actions.length+' 项验收完成，已核验 9 个 NFT 集合及许愿池绑定。'+
      (shared?'同一浏览器的运营后台可读取本轮记录。':'请在运营后台导入基础清单 manifest.json。')+
      '请保存完整记录。玩家端发布和商品上架需另行操作。')
    controls()
  }
  $('save').onclick=()=>record && download(completed?'deployment.json':'progress.json',record,record)
  $('accept').onchange=controls
  $('recoverHash').oninput=()=>{
    $('accept').checked=false
    active=false
    status('请点击「检查已有连接」核验原交易。此操作不会发送交易。')
    controls()
  }
  $('atomic').onchange=()=>{
    $('accept').checked=false
    $('mode').textContent=$('atomic').checked
      ? '全新部署共 16 次请求。最后一次合并第 21–25 项，失败时整组回退。'
      : '逐笔提交。普通钱包完整部署共 '+actions.length+' 笔。'
    controls()
  }
  for(const id of ['budget','cap'])$(id).oninput=()=>{$('accept').checked=false;update()}
  for(const id of ['preset'])$(id).onchange=()=>{
    invalidate()
    status('配置已改变。请重新连接并预检。')
  }
  $('draft').onclick=async()=>{
    if(busy || completed)return
    busy=true
    invalidate()
    try {
      const draft=await sharedDraft(p=>checkedDigest(kit,p))
      kit.toolbox=structuredClone(draft)
      $('custom').disabled=false
      $('preset').value='toolbox'
      $('digest').textContent=preview().genesisDigest
      status('工具箱配置与已保存的摘要一致。请展开核对配置并重新预检。')
    } catch(e){
      if($('preset').value==='toolbox')$('preset').value='dashboard'
      $('custom').disabled=true
      $('digest').textContent=preview().genesisDigest
      status(errorText(e),true)
    } finally { busy=false;controls() }
  }
  function restoreSettings(m){
    checkDeploymentTag(m.tag)
    const original=checkedDigest(kit,kit.original)
    const preset=m.genesisDigest===kit.plan.genesisDigest?'dashboard':m.genesisDigest===original?'original':'resume'
    const source={...kit,resume:m.genesis}
    const candidate=bindPlan(source,m.deployer,preset,m.speed)
    checkPrior(m,candidate,source)
    readExtension(m,release.extensionsSha256)
    if(preset==='resume') {
      kit.resume=structuredClone(m.genesis)
      $('resume').disabled=false
    }
    $('speed').value=String(m.speed)
    $('preset').value=preset
    $('digest').textContent=candidate.genesisDigest
    return candidate
  }
  $('clearFile').onclick=()=>{
    $('file').value=''
    $('recoverHash').value=''
    imported=null
    invalidate()
    status('已取消导入。未删除浏览器中的部署记录。')
  }
  $('file').onchange=async()=>{
    $('recoverHash').value=''
    imported=null
    invalidate()
    const file=$('file').files[0]
    if(!file)return
    busy=true
    controls()
    try {
      check(file.size<=1024*1024,'进度文件过大')
      const m=JSON.parse(await file.text())
      restoreSettings(m)
      imported=m
      status('已读取 '+allReceipts(m).length+' 条记录，尚未核实。请连接 '+m.deployer+' 进行链上核对。')
    } catch(e) {status(errorText(e),true)}
    finally {busy=false;controls()}
  }
  const choose=()=>{
    wallet=providers[$('wallet').selectedIndex]?.provider
    invalidate()
    status(wallet?'请先在钱包中选择 Base Sepolia 和部署账户。':'未检测到钱包，请在 Chrome 启用 MetaMask 后重新检测。',!wallet)
  }
  const scan=discover(window,entries=>{
    if(busy || completed)return
    const old=wallet
    providers=entries
    $('wallet').replaceChildren(...entries.map((e,i)=>new Option(e.name,String(i))))
    $('wallet').selectedIndex=Math.max(0,entries.findIndex(e=>e.provider===old))
    if(!wallet || !entries.some(e=>e.provider===old))choose()
  })
  $('wallet').onchange=choose
  $('scan').onclick=scan
  if(!wallet)choose()
  update()
  async function connect(readOnly){
    if(busy || completed || !wallet)return
    busy=true
    invalidate()
    status('正在连接钱包，预检不会发送交易。')
    try {
      const [who]=await authorize(wallet,readOnly)
      let plan=selectedPlan(who)
      account=plan.deployer
      $('account').textContent=account
      await identity(wallet,account)
      key=['BlockShire','ver-004','usdc-deploy',plan.chainId,plan.tag,account].join('/')
      expected=localStorage.getItem(key)
      const previous=expected ? JSON.parse(expected):null
      if(imported && previous)check(compatibleProgress(previous,imported),'本机与导入的交易冲突，已停止。')
      const prior=imported || previous
      if(resumeHashes)check(prior?.receipts?.length===publicActions.length,
        '恢复模式禁止新部署。请切回原浏览器及部署账户，或先导入原 progress.json（至少含基础 22 项）。')
      if(prior){
        check(prior.deployer===account,'恢复进度需要原部署者钱包')
        plan=restoreSettings(prior)
        record=prior
        show(record,true)
        $('save').disabled=false
        $('budget').value=formatEther(BigInt(record.budgetWei))
        $('cap').value=formatEther(BigInt(record.maxFeeWei))

      }
      const baseReady=record?.receipts.length===publicActions.length
      atomicSupported=!baseReady && await supportsAtomic(wallet,account)
      $('atomic').checked=atomicSupported
      $('mode').textContent=atomicSupported
        ? '已启用批量模式。全新部署共 16 次钱包请求，最后一次合并第 21–25 项。'
        : '当前账户将逐笔提交。不会请求升级账户。'
      const reviewedWallet={async request(req){
        if(req.method==='eth_sendTransaction' || req.method==='wallet_sendCalls'){
          check(!resumeHashes,'恢复模式禁止发送基础交易。')
          const action=publicActions[app.m.receipts.length]
          unchanged()
          const atomic=atomicSupported && $('atomic').checked
          if(atomic&&action==='fund'&&req.method==='wallet_sendCalls'){
            status('正在核对本轮合约、部署工厂与第 21–25 项的批量绑定。')
            const final=await prepareFinal(app.provider,app.m,data.abi,kit.extensions,req.params[0])
            req={...req,params:[final]}
          }
          // The page has already shown the reviewed ordered plan. The wallet
          // remains the only place the user can sign each atomic group.
          if(!atomic)check(await review(action,req.params[0]),'已停止。')
          unchanged()
          await identity(wallet,account)
          const start=app.m.receipts.length+1,n=req.params[0].calls?.length??1
          const part=start+(n>1?'–'+(start+n-1):'')
          const number=1+new Set(app.m.receipts.map(r=>r.hash)).size
          const title=descriptions.slice(start-1,start-1+n).join('、')
          status('钱包请求 '+number+' · 第 '+part+' 项 · '+title+(start===21?'。转入 '+formatEther(app.m.budgetWei)+' 测试 ETH。':'。')+'签名后自动核验。')
          const old=record,stored=expected,oldImport=imported
          return sendRecorded(wallet,req,app.m,store,()=>{
            unchanged()
            if(stored===null)localStorage.removeItem(key)
            else localStorage.setItem(key,stored)
            expected=stored
            record=old;imported=oldImport
            show(record)
          })
        }
        // A timeout applies only to reads. A wallet signature or a sent
        // transaction is never retried by the UI.
        if(/^eth_(?:get|call|chainId|blockNumber|gasPrice|estimateGas|accounts|feeHistory|maxPriorityFeePerGas)/.test(req.method)){
          return timeout(wallet.request(req),22000,'节点读取超时，请保留进度后检查已有连接。')
        }
        return wallet.request(req)
      }}
      app=session(reviewedWallet,plan,{get atomic(){return atomicSupported && $('atomic').checked},save:store,beforeSend:unchanged,onCheck:(action,i)=>status('正在核对第 '+(i+1)+' 项…')})
      if(record){
        const candidate=await recoverBase(app.provider,baseOnly(record),$('recoverHash').value)
        const live=await timeout(app.review(kit.artifacts,candidate),240000,'进度核验超时，请重新预检。')
        if(record.sending)$('recoverHash').value=''
        if(live.receipts.length===publicActions.length) {
          show({...live,extension:record.extension},true)
          const verified=await extensions(record.extension?{...live,extension:record.extension}:live,true)
          if(verified.wishingPool)return finish(verified)
          $('recoverHash').value=''
          $('atomic').checked=false
          $('mode').textContent='基础轮次已通过核验。剩余创建和绑定逐笔确认。'
        } else store(live)
      }
      if(baseReady) {
        status('基础部署已核验，正在检查剩余 Gas…')
        const [balance,gasPrice]=await timeout(Promise.all([app.provider.getBalance(account),
          app.provider.send('eth_gasPrice',[])]),30000,'查询余额或 Gas 超时，请检查已有连接。')
        quote={balance,price:BigInt(gasPrice),indicativeGas:0n}
      } else {
        status('核对 Base Sepolia、USDC 合约、随机数报价和余额…')
        quote=await timeout(app.quote(),30000,'预检超时，请重新检查。')
      }
      quote.indicativeGas+=quote.price*extraGas(record?.extension?.receipts.length||0)
      $('price').textContent=baseReady?'本轮已拨付':formatEther(quote.word)
      $('balance').textContent=formatEther(quote.balance)
      $('gas').textContent=formatEther(quote.indicativeGas)
      update()
    } catch(e){status(errorText(e),e.code!=='WAIT_PAUSED' && !(bound && e.code==='WAIT_TIMEOUT'))}
    finally {busy=false;controls()}
  }
  $('connect').onclick=()=>connect(false)
  $('recheck').onclick=()=>connect(true)
  $('start').onclick=async()=>{
    if(!active || !$('accept').checked || busy || completed)return
    busy=true
    controls()
    try {
      await navigator.locks.request(key,{ifAvailable:true},async token=>{
        check(token,'已有窗口正在部署本轮。')
        unchanged()
        await identity(wallet,account)
        const probe=key+'/probe'
        localStorage.setItem(probe,'1')
        localStorage.removeItem(probe)
        check(!resumeHashes || (record?.receipts.length===publicActions.length &&
          record.extension?.receipts?.length===2 && !record.extension.pending &&
          resumeHashes.every((hash,i)=>record.extension.receipts[i].hash===hash)),'恢复模式只允许核验后继续第 25 项。')
        const base=record?.receipts.length===publicActions.length ? record :
          record ? await app.resume(kit.artifacts) : await app.deploy(kit.artifacts,$('budget').value,$('cap').value)
        finish(await extensions(base,false))
      })
    } catch(e){
      const message=errorText(e)
      const invalidBatch=record?.receipts.length===fundIndex && !record.pendingBatch && $('atomic').checked &&
        (Number(e.code)===-32602 || /invalid params/i.test(message))
      if(invalidBatch){
        status('钱包拒绝了最后一组参数。已保留前 '+fundIndex+' 项。请先核对钱包中没有待处理交易，点击「检查已有连接」。确认从第 '+(fundIndex+1)+' 项继续后，可取消勾选「批量部署、绑定和激活」逐笔确认。',true)
      }else if(String(e.code).startsWith('WAIT_')){
        status(message,e.code!=='WAIT_PAUSED' && !(bound && e.code==='WAIT_TIMEOUT'))
      }else{
        status(message+(record?' 请下载进度，先核对已发出的交易。':' 请先检查钱包历史，再重新预检。'),true)
      }
    } finally {
      busy=false;active=false
      $('accept').checked=false
      controls()
    }
  }
  window.addEventListener('beforeunload',event=>{if(busy && !bound){event.preventDefault();event.returnValue=true}})
}
main().catch(e=>status(errorText(e),true))
