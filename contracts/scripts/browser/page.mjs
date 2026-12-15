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
    $('connect').disabled=$('start').disabled=$('budget').disabled=$('cap').disabled=true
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
  $('connect').disabled=false
  tell('请在 Chrome 中选择 Base Sepolia 和上方地址。连接操作不会发出交易。')
  $('connect').onclick=async()=>{
    if(busy)return
    $('connect').disabled=$('start').disabled=true
    quote=null
    try {
      const wallet=window.ethereum
      if (!wallet?.request) throw Error('没有检测到钱包扩展。请在已安装钱包的 Chrome 中打开。')
      await wallet.request({method:'eth_requestAccounts'})
      app?.provider.destroy()
      app=session(wallet,plan,{save,beforeSend:action=>{
        const i=actions.indexOf(action)
        rows[i].className='current'
        rows[i].querySelector('span').textContent='待钱包确认'
        tell('第 '+(i+1)+' / 11 笔 · '+titles[i]+'。签名后请等待两个区块确认。')
      }})
      tell('正在检查网络、账户、余额和 VRF 合约…')
      quote=await app.quote()
      $('metrics').textContent='余额 '+formatEther(quote.balance)+' ETH  ·  单次随机数参考价 '+formatEther(quote.word)+' ETH'
      update()
    } catch(e) {tell(message(e),true)}
    finally { $('connect').disabled=false }
  }
  window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=true}})
  $('start').onclick=async()=>{
    if(!quote || busy || $('start').disabled)return
    busy=true
    lock()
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

