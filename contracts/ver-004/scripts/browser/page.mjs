import {authorize,discover,timeout} from './connect.mjs'
import {formatEther,parseEther} from 'ethers'
import {actions,session,unpack,supportsAtomic,checkUSDCProgress} from './wallet.mjs'
import {circleUSDC,fundIndex,fundingPlan} from '../deploy-core.mjs'

const $ = id=>document.getElementById(id)
const titles = [
  '部署规则工厂','部署游戏工厂并核对 USDC','部署随机数适配器','部署 Genesis、SEED 和金库',
  '提交创世配置','确认配置并部署引擎','部署家园与 NFT','部署牧场与宠物','关联家园','关联牧场','授权随机数调用',
  '部署玩家市场、时钟和 NPC 委托板','部署铸造与官方商城','绑定发行规则','绑定时钟和委托板',
  '拨付随机数预算','开放 USDC 激活（每次 1 USDC）'
]
const rows = titles.map(title=>{
  const row=document.createElement('li')
  row.textContent=title
  row.append(document.createElement('span'),document.createElement('code'))
  $('steps').append(row)
  return row
})
function tell(message,error=false) {
  $('status').className=error ? 'error':''
  $('status').textContent=message
}
function show(m) {
  $('count').textContent=m.receipts.filter(r=>r.block).length+' / '+actions.length
  rows.forEach((row,i)=>{
    const r=m.receipts[i]
    row.className=r?.block ? 'done' : r ? 'current':''
    row.querySelector('span').textContent=r?.block ? '已确认' : r ? '已发出':'待签名'
    row.querySelector('code').textContent=r?.hash || ''
  })
}
function message(e) {
  return e.code==='ACTION_REJECTED' || e.code===4001 ? '钱包已拒绝请求。' :
    String(e.shortMessage || e.message || '钱包请求失败').slice(0,220)
}
async function main() {
  if (location.origin!=='http://127.0.0.1:18765') throw Error('请先运行本地 serve.py')
  if(titles.length!==actions.length)throw Error('部署步骤不一致')
  $('usdc').textContent=circleUSDC
  const plan=await (await fetch('/plan.json')).json()
  const artifacts=unpack(plan,await (await fetch('/abi.json')).text())
  $('tag').textContent=plan.tag
  $('speed').textContent='初始游戏速度 '+plan.speed+'×，每个游戏日为 '+(1800/plan.speed)+' 秒'
  $('owner').textContent=plan.deployer
  $('build').textContent=plan.buildSha256
  $('genesis').textContent=plan.genesisDigest
  const key=['Blockshire','usdc-deploy',plan.chainId,plan.tag,plan.deployer].join('/')
  let record=JSON.parse(localStorage.getItem(key) || 'null')
  let app,quote,busy=false
  const checkpoint=plan.checkpoint
  if (checkpoint) {
    if(record && (record.m.roundId!==checkpoint.roundId ||
      !checkpoint.receipts.every((r,i)=>record.m.receipts[i]?.hash===r.hash))) {
      throw Error('本机交易与恢复包不一致，请保留原始记录并核对。')
    }
    if (!record || record.m.receipts.length===checkpoint.receipts.length) record={m:checkpoint,complete:false}
  }
  const recovering=Boolean(record?.m?.receipts?.length)
  if(recovering)checkUSDCProgress(record.m)
  if (recovering && record.m.speed!==plan.speed) throw Error('进度与部署包的游戏速度不一致，请核对原部署包。')
  let reviewed=false,finished=false
  const historyKey=()=>localStorage.getItem(key)
  let expectedHistory=historyKey()
  function unchanged() {
    if (expectedHistory!==historyKey()) throw Error('其他窗口更新了进度，请重新核对。')
  }
  function lock() {
    for (const id of ['connect','recheck','scan','wallet','start','budget','cap','atomic']) $(id).disabled=true
  }
  function save(m,complete=false) {
    record={m,complete}
    show(m)
    $('save').disabled=false
    $('save').textContent=complete ? '下载 manifest.json':'下载进度'
    unchanged()
    localStorage.setItem(key,JSON.stringify(record))
    expectedHistory=historyKey()
  }
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(record.m,null,2)+'\n'],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url
    a.download=record.complete ? 'manifest.json':'progress.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  if (recovering) {
    const m=record.m
    show(m)
    $('save').disabled=false
    $('save').textContent=record.complete ? '下载 manifest.json':'下载进度'
    $('heading').textContent='恢复部署 · '+plan.tag
    $('summary').textContent='保留原合约。先从链上核对已提交的交易，核对期间不会请求交易签名。'
    $('budget').value=formatEther(m.budgetWei)
    $('cap').value=formatEther(m.maxFeeWei)
    $('budget').disabled=$('cap').disabled=true
    $('connect').textContent='连接钱包并核对进度'
    $('start').textContent='等待核对'
  } else show({receipts:[]})
  function update() {
    $('start').disabled=true
    $('coverage').textContent=''
    const n=recovering ? record.m.receipts.length : 0
    if(n===actions.length) return
    const budget=parseEther($('budget').value),cap=parseEther($('cap').value)
    if(cap<=0n || cap>budget || budget>parseEther('0.01')) throw Error('单次限额应大于零且不高于总预算。总预算最多 0.01 测试 ETH。')
    const {minimum,covered,shortfall}=fundingPlan(budget,cap)
    $('coverage').className=shortfall ? 'sub warn' : 'sub muted'
    $('coverage').textContent=(shortfall ? '本轮拨款按单次上限仅覆盖 '+covered+' 次，可能需要补充资金。' : '')+
      '按单次请求上限计算，全部 39 次创世抽取至少需 '+formatEther(minimum)+' 测试 ETH。'
    if(!quote || busy || (recovering && !reviewed)) return
    if(n<=fundIndex && cap<quote.word) throw Error('单次限额低于当前随机数报价。')
    if(quote.balance<=(n<=fundIndex ? budget : 0n)+quote.indicativeGas) throw Error('测试 ETH 余额不足。')
    $('start').disabled=false
    if (recovering) {
      $('start').textContent='从第 '+(n+1)+' 项继续签名'
      tell('链上已确认 '+n+' / '+actions.length+'。下一项为「'+titles[n]+'」。请核对后点击继续。')
    } else tell('检查通过。请核对预算，点击开始后在钱包里确认。')
  }
  update()
  for(const field of ['budget','cap']) $(field).oninput=()=>{try{update()}catch(e){tell(message(e),true)}}
  const picker=$('wallet')
  const missing='没有检测到钱包扩展。请在当前 Chrome 窗口检查 MetaMask 是否已启用并允许访问此站点，然后点「重新检测」。'
  let choices=[], selected, chosen=false, checking=false, refreshPending=false
  function enable() {
    if(finished) return
    const available=Boolean(choices.length)
    $('scan').disabled=checking || busy
    for(const id of ['connect','recheck','wallet']) $(id).disabled=checking || busy || !available
  }
  function reset() {
    reviewed=false
    quote=null
    app?.provider.destroy()
    app=null
    $('start').disabled=true
    $('atomic').disabled=true
    $('atomic').checked=false
    $('metrics').textContent='连接后检查账户、网络、USDC 合约、测试 ETH 余额和 Chainlink VRF 报价。'
  }
  function render(entries) {
    if (busy || finished) return
    if (checking) { refreshPending=entries; return }
    choices=entries
    const old=selected
    const match=chosen && entries.find(v=>v.provider===old)
    selected=(match || entries[0])?.provider
    picker.replaceChildren(...(entries.length ? entries.map((v,i)=>new Option(v.name,String(i))) :
      [new Option('未检测到钱包','')]))
    picker.selectedIndex=Math.max(0,entries.findIndex(v=>v.provider===selected))
    enable()
    if(old===selected && selected) return
    reset()
    tell(selected ? '请确认上方钱包。已授权过的网站可点「检查已有连接」，无需等待弹窗。':missing,!selected)
  }
  picker.onchange=()=>{
    chosen=true
    selected=choices[picker.selectedIndex]?.provider
    reset()
    tell('请连接所选钱包，或检查已有连接。')
  }
  render([])
  const scan=discover(window,render)
  $('scan').onclick=()=>{
    scan()
    tell(choices.length ? '已检测到 '+choices.length+' 个钱包。请选择钱包后连接。':missing,!choices.length)
  }
  async function connect(readOnly) {
    if(busy || checking)return
    const wallet=selected
    if(!wallet) return tell(missing,true)
    chosen=true
    checking=true
    enable()
    reset()
    const name=picker.selectedOptions[0].textContent
    tell(readOnly ? '正在读取已授权账户，此操作不会弹出签名窗口…' :
      '已向 '+name+' 请求连接。请点击 Chrome 右上角的钱包扩展查看待处理请求。')
    try {
      await authorize(wallet,readOnly)
      const supported=await supportsAtomic(wallet,plan.deployer)
      $('atomic').disabled=!supported
      $('atomic').checked=supported
      app=session(wallet,plan,{get atomic(){return supported && $('atomic').checked},save,onCheck:(action,i)=>{
        tell('正在核对第 '+(i+1)+' 项 · '+titles[i]+'。不会重复签名。')
      },beforeSend:(action,tx)=>{
        unchanged()
        const i=actions.indexOf(action)
        rows[i].className='current'
        rows[i].querySelector('span').textContent='待钱包确认'
        const end=i+(tx.calls?.length || 1)
        tell('第 '+(i+1)+(end>i+1?'–'+end:'')+' / '+actions.length+' 项 · '+titles.slice(i,end).join('、')+'。签名后请等待两个区块确认。')
      }})
      tell('正在检查网络、部署地址、USDC 合约、余额和 VRF 合约…')
      if(recovering) {
        unchanged()
        tell('正在核对本轮收据、合约地址和部署参数…')
        const verified=await timeout(app.review(artifacts,record.m),180000,'核对超时，请重新检查已有连接。未发出交易。')
        const complete=verified.receipts.length===actions.length
        save(verified,complete)
        if(complete) {
          finished=true
          lock()
          tell(actions.length+' 项均已核实，请下载 manifest.json 和 ABI。')
          return
        }
        reviewed=true
      }
      quote=await timeout(app.quote(),30000,'钱包已连接，网络预检超时。请确认 Base Sepolia 可用，再点「检查已有连接」。')
      $('metrics').textContent='USDC 地址与 6 位小数已核对  ·  余额 '+formatEther(quote.balance)+' 测试 ETH  ·  单次随机数参考价 '+formatEther(quote.word)+
        ' ETH  ·  剩余部署 Gas 估计 '+formatEther(quote.indicativeGas)+' ETH（含 15% 预留，不含 L1 数据费）'
      update()
    } catch(e) {tell(message(e),true)}
    finally {
      checking=false
      if(refreshPending) {const entries=refreshPending;refreshPending=false;render(entries)}
      enable()
    }
  }
  $('connect').onclick=()=>connect(false)
  $('recheck').onclick=()=>connect(true)
  window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=true}})
  $('start').onclick=async()=>{
    if(!quote || busy || $('start').disabled)return
    busy=true
    lock()
    tell('正在再次检查账户和合约状态。请等待钱包签名提示。')
    try {
      const execute=async lockToken=>{
        if(!lockToken)throw Error('已有部署窗口正在运行。')
        unchanged()
        if(recovering) return app.resume(artifacts)
        if(localStorage.getItem(key))throw Error('本轮已有本地记录，请刷新核对。')
        return app.deploy(artifacts,$('budget').value,$('cap').value)
      }
      const m=await navigator.locks.request(key,{ifAvailable:true},execute)
      save(m,true)
      finished=true
      tell(new Set(m.receipts.map(r=>r.hash)).size+' 笔交易、'+actions.length+' 项已确认，链上校验通过。请下载 manifest.json 和 ABI。')
    } catch(e) {
      const suffix=record?.m?.receipts?.length ? '请保存进度，先核对已发送的交易。':'请核对钱包交易记录后刷新。'
      tell(message(e)+' '+suffix,true)
    } finally {busy=false}
  }
}
main().catch(e=>tell(message(e),true))

