import { formatEther } from '../ethers.min.js'
import { check, checkDeploymentTag, previousTags, fundIndex, publicActions } from '../deploy-core.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'
import { authorize, discover, timeout } from './connect.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'
import { session, identity, supportsAtomic } from './wallet.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'
import { bindPlan, decodeKit, checkPrior, checkedDigest, fees } from './release-check.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'
import release from './release.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'
import { publishRound, sharedDraft } from '../round-link.mjs?v=4a7915c0c3c0a49b-3ca5ee1a39de'

const $ = id => document.getElementById(id)
const descriptions = [
  '部署规则工厂及两种测试币','部署游戏工厂','部署随机数适配器','部署 Genesis、SEED 和金库',
  '提交创世配置','确认配置并部署引擎','部署家园、农牧参数表与 NFT','部署牧场与宠物','关联家园','关联牧场','授权随机数调用',
  '部署玩家市场、时钟和 NPC 委托板','部署铸造与官方商城','绑定发行规则','绑定时钟和委托板',
  '拨付随机数预算','开放 MockUSDC 激活','开放 MockUSDT 激活'
]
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
function show(m) {
  const count=m?.receipts.filter(r=>r.block).length || 0
  $('count').textContent=count+' / '+rows.length
  $('progress').value=count
  rows.forEach((row,i)=>{
    const r=m?.receipts[i]
    const el=document.createElement(r?'a':'span')
    if(r) {
      el.href='https://sepolia.basescan.org/tx/'+r.hash
      el.target='_blank'
      el.rel='noopener noreferrer'
    }
    el.textContent=r?.block?'已确认 ↗':r?'已发送 ↗':'待确认'
    row.className=r?.block?'done':r?'current':''
    row.lastChild.replaceWith(el)
  })
}
function download(name,value) {
  const blob=new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)+'\n'],{type:'application/json'})
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function review(action,tx) {
  const i=publicActions.indexOf(action)
  check(i>=0,'未知交易')
  const calls=tx.calls || [tx]
  const end=calls.length>1?'–'+(i+calls.length):''
  $('position').textContent='Base Sepolia　·　第 '+(i+1)+end+' / '+publicActions.length+' 项'
  $('title').textContent=descriptions.slice(i,i+calls.length).join('、')
  $('from').textContent=tx.from
  $('to').textContent=calls.map(c=>c.to || '创建新合约　·　'+action).join(' · ')
  $('amount').textContent=formatEther(calls.reduce((total,c)=>total+BigInt(c.value || 0),0n))+' 测试 ETH'
  $('data').textContent=tx.calls ? JSON.stringify(calls,null,2) : tx.data || '0x'
  $('tip').textContent=i===fundIndex?'本次操作将向刚部署的随机数合约转入预算。请核对收款地址和金额。':
    !tx.to && tx.gas ? '已通过本次创建的 Gas 预检。请求上限为 '+BigInt(tx.gas).toLocaleString('zh-CN')+'，请核对钱包实际费用。':
    '核对操作后前往钱包确认。交易一旦确认便无法撤回。'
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
  check(local || (location.origin==='https://kkaqua.github.io' && location.pathname.startsWith('/Blockshire/ver-003/deploy/')),'该页面只允许在项目发布位置运行')
  check(navigator.locks,'请使用支持 Web Locks 的新版 Chrome。')
  check(publicActions.length===descriptions.length,'部署步骤不一致')
  const readPublic=async path=>{
    const response=await fetch(new URL(path,import.meta.url),{cache:'no-store',mode:'same-origin',redirect:'error'})
    check(response.ok,'缺少公开文件 '+path)
    return response.text()
  }
  const data=JSON.parse(await readPublic('../data.json'))
  const kit=await decodeKit(release,data,contract=>readPublic('./contracts/'+contract+'.json'))
  $('speed').disabled=true
  $('speed').value=String(kit.plan.speed)
  $('preset').value='dashboard'
  $('build').textContent=release.buildSha256
  $('abiHash').textContent=release.abiSha256
  $('abi').disabled=$('exportPlan').disabled=false
  $('abi').onclick=()=>download('abi.json',kit.abiText)
  const selectedPlan=account=>bindPlan(kit,account,$('preset').value,$('speed').value)
  const preview=()=>selectedPlan('0x0000000000000000000000000000000000000001')
  $('exportPlan').onclick=()=>download('genesis.json',preview().genesis)
  let atomicSupported=false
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
    $('atomic').disabled=frozen || !atomicSupported
    $('save').disabled=!record
    $('save').textContent=completed?'下载 manifest.json':'下载进度'
    $('accept').disabled=frozen || !active
    $('start').disabled=$('accept').disabled || !$('accept').checked
    if(!completed){
      const n=record?.receipts.length||0
      $('start').textContent=active&&n&&!busy?'从第 '+(n+1)+' 项继续':'开始核对'
    }
  }
  function showPrevious(tags=[]){
    $('previous').classList.toggle('detected',tags.length>0)
    const labels=tags.map(tag=>tag.slice(-3).toUpperCase())
    $('previousTitle').textContent=labels.length ? '检测到 '+labels.join('、')+' 部署记录' : '历史版本 · 仅恢复旧版进度'
  }
  function invalidate(){
    showPrevious()
    app?.provider.destroy()
    app=quote=record=account=null
    active=atomicSupported=false
    $('atomic').checked=false
    $('mode').textContent='连接后检测原子批量支持。不会请求升级账户。'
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
      status(record?'已恢复原配置和倍率，已核对原交易。请核对后从第 '+(record.receipts.length+1)+' 项继续。':'预检通过。请核对部署者、费用和选择的方案。签名前请先确认没有其他设备正在部署本轮。')
    } catch(e) { status(errorText(e),true) }
    finally { controls() }
  }
  const unchanged=()=>check(expected===localStorage.getItem(key),'本轮进度已在其他窗口更新，请刷新核对。')
  function store(m) {
    record=m
    show(m)
    $('save').disabled=false
    unchanged()
    const next=JSON.stringify(m)
    localStorage.setItem(key,next)
    expected=next
  }
  function finish(m) {
    record=m
    completed=true
    $('done').hidden=false
    $('start').textContent='本轮已完成'
    let shared=false
    try {
      store(m)
      shared=publishRound(m)
    } catch { /* Files can still be downloaded. */ }
    status(new Set(m.receipts.map(r=>r.hash)).size+' 笔交易、18 项验收完成，链上校验通过。'+
      (shared?'同一浏览器的运营后台可读取本轮部署记录。':'请在运营后台手动导入本轮 manifest.json。')+
      '请下载本轮 RC5 的 manifest.json 和 abi.json，交给维护者校验并发布。发布前，正式游戏入口仅开放练习模式。')
    controls()
  }
  $('save').onclick=()=>record && download(completed?'manifest.json':'progress.json',record)
  $('accept').onchange=controls
  $('atomic').onchange=()=>{
    $('accept').checked=false
    $('mode').textContent=$('atomic').checked
      ? '整组提交配置、关联、发行、拨款与激活。每组失败时所有操作一并回退。'
      : '逐笔提交。普通钱包完整部署共 18 笔。'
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
    if(previousTags.includes(m.tag))showPrevious([m.tag])
    checkDeploymentTag(m.tag)
    const original=checkedDigest(kit,kit.original)
    const preset=m.genesisDigest===kit.plan.genesisDigest?'dashboard':m.genesisDigest===original?'original':'resume'
    const source={...kit,resume:m.genesis}
    const candidate=bindPlan(source,m.deployer,preset,m.speed)
    checkPrior(m,candidate,source)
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
    imported=null
    invalidate()
    status('已取消导入。未删除浏览器中的部署记录。')
  }
  $('file').onchange=async()=>{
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
      status('已读取 '+m.receipts.length+' 条记录，尚未核实。请连接 '+m.deployer+' 进行链上核对。')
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
      const recordKey=tag=>['BlockShire','ver-003','deploy',plan.chainId,tag,account].join('/')
      showPrevious(previousTags.filter(tag=>localStorage.getItem(recordKey(tag))!==null))
      key=recordKey(plan.tag)
      expected=localStorage.getItem(key)
      const previous=expected ? JSON.parse(expected):null
      if(imported && previous)check(imported.roundId===previous.roundId &&
        (!previous.pendingBatch || imported.pendingBatch===previous.pendingBatch || imported.receipts.length>previous.receipts.length) &&
        previous.receipts.every((r,i)=>r.hash===imported.receipts[i]?.hash),'本机与导入的交易冲突，已停止。')
      const prior=imported || previous
      if(prior){
        check(prior.deployer===account,'恢复进度需要原部署者钱包')
        plan=restoreSettings(prior)
        record=prior
        show(record)
        $('budget').value=formatEther(BigInt(record.budgetWei))
        $('cap').value=formatEther(BigInt(record.maxFeeWei))

      }
      atomicSupported=await supportsAtomic(wallet,account)
      $('atomic').checked=atomicSupported
      $('mode').textContent=atomicSupported
        ? '钱包支持原子批量。每组共用一笔交易，失败时整组回退。取消勾选可逐笔提交。'
        : '当前账户将逐笔提交。不会请求升级账户。'
      const reviewedWallet={async request(req){
        if(req.method==='eth_sendTransaction' || req.method==='wallet_sendCalls'){
          const action=publicActions[app.m.receipts.length]
          unchanged()
          check(await review(action,req.params[0]),'已停止。')
          unchanged()
          await identity(wallet,account)
          status('等待钱包确认第 '+(app.m.receipts.length+1)+' 项。签名后请等待两个区块。')
        }
        return wallet.request(req)
      }}
      app=session(reviewedWallet,plan,{get atomic(){return atomicSupported && $('atomic').checked},save:store,beforeSend:unchanged,onCheck:(action,i)=>status('正在核对第 '+(i+1)+' 项…')})
      if(record){
        const live=await timeout(app.review(kit.artifacts,record),240000,'进度核验超时，请重新预检。')
        if(live.receipts.length===publicActions.length)return finish(live)
        store(live)
      }
      status('核对 Base Sepolia、随机数报价和余额…')
      quote=await timeout(app.quote(),30000,'预检超时，请重新检查。')
      $('price').textContent=formatEther(quote.word)
      $('balance').textContent=formatEther(quote.balance)
      $('gas').textContent=formatEther(quote.indicativeGas)
      update()
    } catch(e){status(errorText(e),true)}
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
        const m=record ? await app.resume(kit.artifacts) : await app.deploy(kit.artifacts,$('budget').value,$('cap').value)
        finish(m)
      })
    } catch(e){
      const message=errorText(e)
      const invalidBatch=record?.receipts.length===fundIndex && !record.pendingBatch && $('atomic').checked &&
        (Number(e.code)===-32602 || /invalid params/i.test(message))
      if(invalidBatch){
        status('钱包拒绝了最后一组参数。已保留前 '+fundIndex+' 项。请先核对钱包中没有待处理交易，点击「检查已有连接」。确认从第 '+(fundIndex+1)+' 项继续后，可取消勾选「合并关联操作和激活设置」逐笔确认。',true)
      }else{
        status(message+(record?' 请下载进度，先核对已发出的交易。':' 请先检查钱包历史，再重新预检。'),true)
      }
    } finally {
      busy=false;active=false
      $('accept').checked=false
      controls()
    }
  }
  window.addEventListener('beforeunload',event=>{if(busy){event.preventDefault();event.returnValue=true}})
}
main().catch(e=>status(errorText(e),true))
