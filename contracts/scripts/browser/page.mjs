import {authorize,discover,timeout} from './connect.mjs'
import {formatEther,parseEther} from 'ethers'
import {actions,session,unpack} from './wallet.mjs'

const $ = id=>document.getElementById(id)
const titles = ['部署随机数适配器','部署 MockUSDC','部署 MockUSDT','部署 Genesis 与资产合约',
  '部署牧场与宠物合约','绑定农场与牧场','绑定随机数调用方','部署玩家市场','拨付随机数预算',
  '开启 MockUSDC 入场','开启 MockUSDT 入场']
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
  $('count').textContent=m.receipts.filter(r=>r.block).length+' / 11'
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
  const plan=await (await fetch('/plan.json')).json()
  const artifacts=unpack(plan,await (await fetch('/abi.json')).text())
  $('tag').textContent=plan.tag
  $('owner').textContent=plan.deployer
  $('build').textContent=plan.buildSha256
  const key=['Blockshire',plan.chainId,plan.tag,plan.deployer].join('/')
  let record=JSON.parse(localStorage.getItem(key) || 'null')
  let app,quote,busy=false
  function lock() {
    for (const id of ['connect','recheck','scan','wallet','start','budget','cap']) $(id).disabled=true
  }
  function save(m,complete=false) {
    record={m,complete}
    show(m)
    $('save').disabled=false
    $('save').textContent=complete ? '下载 manifest.json':'下载进度'
    localStorage.setItem(key,JSON.stringify(record))
  }
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(record.m,null,2)+'\n'],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url
    a.download=record.complete ? 'manifest.json':'progress.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  if(record?.m?.receipts?.length) {
    lock()
    save(record.m,record.complete)
    tell(record.complete ? '本轮已完成。请保存合约清单和 ABI。':'本轮已有交易。请下载进度并核对链上收据，避免重复部署。')
    return
  }
  show({receipts:[]})
  function update() {
    $('start').disabled=true
    if(!quote || busy) return
    const budget=parseEther($('budget').value),cap=parseEther($('cap').value)
    if(cap<=0n || cap>budget || budget>parseEther('0.01')) throw Error('单次限额应大于零且不高于总预算。总预算最多 0.01 测试 ETH。')
    if(cap<quote.word) throw Error('单次限额低于当前随机数报价。')
    if(quote.balance<=budget+quote.indicativeGas) throw Error('测试 ETH 余额不足。')
    $('start').disabled=false
    tell('检查通过。请核对预算，点击开始后在钱包里逐笔确认。')
  }
  for(const field of ['budget','cap']) $(field).oninput=()=>{try{update()}catch(e){tell(message(e),true)}}
  const picker=$('wallet')
  const missing='没有检测到钱包扩展。请在当前 Chrome 窗口检查 MetaMask 是否已启用并允许访问此站点，然后点「重新检测」。'
  let choices=[], selected, chosen=false, checking=false, refreshPending=false
  function enable() {
    const available=Boolean(choices.length)
    $('scan').disabled=checking || busy
    for(const id of ['connect','recheck','wallet']) $(id).disabled=checking || busy || !available
  }
  function reset() {
    quote=null
    app?.provider.destroy()
    app=null
    $('start').disabled=true
    $('metrics').textContent='连接后检查地址、网络、余额和 Chainlink VRF 报价。'
  }
  function render(entries) {
    if (busy) return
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
      app=session(wallet,plan,{save,beforeSend:action=>{
        const i=actions.indexOf(action)
        rows[i].className='current'
        rows[i].querySelector('span').textContent='待钱包确认'
        tell('第 '+(i+1)+' / 11 笔 · '+titles[i]+'。签名后请等待两个区块确认。')
      }})
      tell('账户授权成功。正在检查网络、部署地址、余额和 VRF 合约…')
      quote=await timeout(app.quote(),30000,'钱包已连接，网络预检超时。请确认 Base Sepolia 可用，再点「检查已有连接」。')
      $('metrics').textContent='余额 '+formatEther(quote.balance)+' ETH  ·  单次随机数参考价 '+formatEther(quote.word)+' ETH'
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
    tell('正在再次检查钱包和费用。请等待第一笔交易的签名提示。')
    try {
      if (localStorage.getItem(key)) throw Error('本轮已有本地记录，请刷新核对。')
      const m=await app.deploy(artifacts,$('budget').value,$('cap').value)
      save(m,true)
      tell('11 笔交易已确认，链上校验通过。请下载 manifest.json 和 ABI。')
    } catch(e) {
      const suffix=record?.m?.receipts?.length ? '请保存进度，先核对已发送的交易。':'请核对钱包交易记录后刷新。'
      tell(message(e)+' '+suffix,true)
    } finally {busy=false}
  }
}
main().catch(e=>tell(message(e),true))

