import {backedOffRead,inspect,requireOk,rpc,loadCatalog,parallel,verifyImage,preflight,verifyReceipt} from './chain.mjs?v=2'
import {capability,sendBatch,pendingBatch,resumeBatch} from '../play/rc7-batch.mjs'
const el=id=>document.getElementById(id), set=(id,v)=>{el(id).textContent=v}
const status=s=>set('status',s), plan=s=>set('plan',s)
let catalog,snapshot,account,wallet,ready,locked=false
const providers=new Map()
window.addEventListener('eip6963:announceProvider',e=>{const d=e.detail;if(d?.info?.rdns&&d?.provider?.request)providers.set(d.info.rdns,d.provider)})
window.dispatchEvent(new Event('eip6963:requestProvider'))
const walletRPC=(method,params=[])=>wallet.request({method,params})
const text=(tag,s)=>{const node=document.createElement(tag);node.textContent=s;return node}
function reset(){ready=null;el('send').disabled=true;set('send','确认写入')}
function enable(){
 for(const k of ['read','assets','connect','limit'])el(k).disabled=locked||!catalog
 el('export').disabled=locked||!snapshot
 el('prepare').disabled=locked||!snapshot||!account||account.toLowerCase()!==snapshot.owner.toLowerCase()||(!snapshot.rows.some(r=>r.writable)&&!pendingBatch(account))
 el('send').disabled=locked||!ready
}
async function run(id,job){
 if(locked)return
 locked=true;enable()
 try{await job()}catch(e){reset();set(id,'未完成 · '+e.message)}
 finally{locked=false;enable()}
}
function display(){
 const mode=el('mode').value,filter=el('filter').value,match=el('find').value.trim().toLowerCase()
 const list=el('rows');list.replaceChildren()
 const rows=mode==='design'?catalog.templates.map(t=>({c:t.collection,design:t.design})):snapshot?.rows||[]
 const rendered=[]
 for(const r of rows){
  const t=catalog.templates.find(t=>t.collection===r.c&&t.design===r.design)
  if(filter&&filter!==r.c||mode==='missing'&&!r.writable)continue
  const label=r.c+' #'+(r.id??r.design)+' · '+(t?.name||r.json?.name||'未识别')
  if(match&&!label.toLowerCase().includes(match))continue
  const box=document.createElement('details'),line=document.createElement('summary')
  if(t){
   const img=document.createElement('img');img.loading='lazy';img.alt=t.name;img.src='./'+t.image;line.append(img)
  }
  line.append(text('span',label))
  if(r.id!==undefined){
   const info=r.error||(r.json.attributes.length+' 项属性 · '+(r.json.image?'有图址':'无图址')+' · '+(r.json.description?'有描述':'无描述'))
   line.append(text(r.error||r.writable?'strong':'small',info))
  }else line.append(text('small',t.standard+' · 款式模板'))
  box.append(line)
  if(t){
   const a=text('a','查看定稿 JSON');a.href='./'+t.path;a.target='_blank';a.rel='noopener';box.append(a)
  }
  if(r.id!==undefined){
   const a=text('a','　查看 BaseScan');a.href='https://sepolia.basescan.org/nft/'+catalog.addresses[r.c]+'/'+r.id;a.target='_blank';a.rel='noopener';box.append(a)
   box.append(text('pre',r.json?JSON.stringify(r.json,null,2):r.uri||r.error))
  }
  rendered.push(box)
 }
 list.append(...rendered)
 if(!rendered.length)list.append(text('p','当前筛选条件下没有记录。'))
}
async function refresh(fromWallet=false){
 reset();snapshot=null;set('summary','');set('detail','');el('rows').replaceChildren()
 let errors=[]
 const gateways=fromWallet?[backedOffRead(walletRPC)]:[rpc('https://sepolia.base.org'),rpc('https://base-sepolia-rpc.publicnode.com')]
 for(const send of gateways){
  try{status('核对网络、合约字节码和 NFT 集合…');snapshot=await inspect(catalog,send,status);break}
  catch(e){errors.push(e.message)}
 }
 if(!snapshot){el('mode').value='design';display();throw Error('链上读取失败，当前显示定稿模板。'+errors.join(' / '))}
 const {block,owner,rows}=snapshot
 status('Base Sepolia　·　区块 '+block+'　·　'+rows.length+' 份 URI')
 set('summary','可解析 '+rows.filter(r=>r.json).length+'　缺图可补 '+rows.filter(r=>r.writable).length+'　缺描述 '+rows.filter(r=>r.missing?.includes('description')).length+'　异常 '+rows.filter(r=>r.error).length)
 set('detail','Genesis '+catalog.addresses.Genesis+'　所有者 '+owner)
 el('mode').value='live';display()
}
async function connect(){
 reset()
 wallet=providers.get('io.metamask')||window.ethereum
 requireOk(wallet,'请在安装钱包的浏览器中打开本页')
 requireOk(BigInt(await walletRPC('eth_chainId'))===84532n,'请切换到 Base Sepolia')
 ;[account]=await walletRPC('eth_requestAccounts')
 const resetAccount=()=>{reset();account=null;set('account','账户或网络已改变，请重新连接');enable()}
 wallet.on?.('accountsChanged',resetAccount);wallet.on?.('chainChanged',resetAccount)
 set('account',account+' · 正在验证所有者')
 await refresh(true)
 const ok=account?.toLowerCase()===snapshot.owner.toLowerCase()
 set('account',account+(ok?' · Genesis 所有者':' · 只读，当前不是 Genesis 所有者'))
 if(ok&&pendingBatch(account)?.id)set('prepare','查询上次批量交易')
}
async function simulate(list){
 const [active]=await walletRPC('eth_accounts')
 requireOk(active===account&&BigInt(await walletRPC('eth_chainId'))===84532n,'账户或网络已变化')
 const pub=backedOffRead(rpc('https://sepolia.base.org'))
 const pinned=await pub('eth_blockNumber',[]).catch(()=>null)
 const [fromPublic,fromWallet]=!pinned?[null,null]:await Promise.all([pub('eth_getBlockByNumber',[pinned,false]),backedOffRead(walletRPC)('eth_getBlockByNumber',[pinned,false]).catch(()=>null)])
 const same=fromWallet?.hash&&fromWallet.hash===fromPublic?.hash
 const calls=await preflight(catalog,same?pub:backedOffRead(walletRPC),account,list,plan)
 requireOk((await walletRPC('eth_accounts'))[0]===account&&BigInt(await walletRPC('eth_chainId'))===84532n,'账户或网络已变化')
 return calls
}
async function prepare(){
 reset()
 if(pendingBatch(account)){
  requireOk(pendingBatch(account).id,'有一笔状态未知的请求，请核对钱包记录，勿重复发送')
  await resumeBatch(wallet,account,pendingBatch(account).id,{onStatus:plan})
  set('prepare','预检缺图项');await refresh(true);plan('上次批量交易已确认，请核对各项 URI。');return
 }
 const supported=await capability(wallet,account)==='supported'
 const limit=Number(el('limit').value)
 requireOk([1,4,8,16,32].includes(limit),'请选择每批数量')
 const remaining=snapshot.rows.filter(r=>r.writable)
 const list=remaining.slice(0,supported?limit:1)
 requireOk(list.length,'没有需要写入的缺图项')
 plan('正在核对封面文件、合约和权限，并逐笔模拟 '+list.length+' 项写入…')
 const calls=await simulate(list)
 ready={account,list,calls}
 set('send','确认写入 '+calls.length+' 项')
 plan('待补 '+remaining.length+' 项。本次'+(calls.length===1?'单笔写入':'原子批量写入')+' '+calls.length+' 项，发送 0 ETH，仅支付测试网 Gas。目标 '+catalog.addresses.Genesis+'\n'+list.map(r=>r.c+' #'+r.id+' → '+r.expected).join('\n'))
}
async function submit(){
 const current=ready;reset()
 requireOk(current&&account===current.account,'请重新预检')
 const {list,calls}=current
 const [active]=await walletRPC('eth_accounts')
 requireOk(active===account&&BigInt(await walletRPC('eth_chainId'))===84532n,'钱包或网络已变化')
 const again=await simulate(list)
 requireOk(JSON.stringify(calls)===JSON.stringify(again),'数据有变化，请重新确认')
 let receipt
 if(calls.length>1){
  let result
  try {
   result=await sendBatch(wallet,account,calls,{expectedCapability:'supported',onStatus:plan})
  }catch(e){
   if(e.pending||[4001,5750].includes(e.code))throw e
   if(e.code)throw Error('钱包拒收本批请求 ('+e.code+')。请调小每批数量后再次预检。')
   throw e
  }
  receipt=await walletRPC('eth_getTransactionReceipt',[result.receipts[0].transactionHash])
 }else{
  requireOk(account===current.account&&BigInt(await walletRPC('eth_chainId'))===84532n,'钱包或网络已变化')
  const hash=await walletRPC('eth_sendTransaction',[{from:account,chainId:'0x14a34',...calls[0]}])
  plan('等待确认 '+hash)
  for(let i=0;i<60&&!receipt;i++){
   receipt=await walletRPC('eth_getTransactionReceipt',[hash])
   if(!receipt)await new Promise(r=>setTimeout(r,2000))
  }
  requireOk(receipt,'交易待确认，请先查交易记录 '+hash)
 }
 await verifyReceipt(catalog,backedOffRead(walletRPC),list,receipt)
 const confirmed=Number(BigInt(receipt.blockNumber))
 const link=text('a','查看交易 '+receipt.transactionHash)
 link.href='https://sepolia.basescan.org/tx/'+receipt.transactionHash
 link.target='_blank';link.rel='noopener'
 const proof=text('p','区块 '+confirmed+' 已回读 '+list.length+' 项，图片地址与定稿一致。')
 proof.append(link);el('verified').prepend(proof)
 plan('正在核对剩余项目…')
 await refresh(true)
 requireOk(snapshot.block>=confirmed,'节点尚未追上确认区块，请稍后重新读链')
 requireOk(list.every(r=>snapshot.rows.some(x=>x.c===r.c&&x.id===r.id&&x.json?.image===r.expected)),'当前区块与已确认的图片不一致，请先重新读链')
 if(snapshot.rows.some(r=>r.writable)){
  requireOk(account?.toLowerCase()===snapshot.owner.toLowerCase(),'请核对钱包和所有者')
  await prepare()
 }else plan('当前可补的缺图项为 0。请核对上方的异常和描述统计。')
}
const bind=(id,action,target='plan')=>el(id).onclick=()=>run(target,action)
el('limit').onchange=()=>{reset();plan('已调整每批数量，请重新预检。');enable()}
bind('connect',connect);bind('read',()=>refresh(!!account),'status')
bind('prepare',prepare);bind('send',submit)
bind('assets',async()=>{
 let done=0
 const failures=(await parallel(catalog.templates,6,async t=>{
  try{
   const resp=await fetch('./'+t.path,{cache:'no-cache',redirect:'error'}),j=await resp.json()
   requireOk(j.image===catalog.artRoot+t.image&&j.name===t.name&&j.description&&j.attributes?.length,'模板字段不完整')
   await verifyImage(t)
  }catch(e){return t.path+' '+e.message}
  finally{set('detail','正在核对文件 '+(++done)+' / '+catalog.templates.length)}
 })).filter(Boolean)
 set('detail',failures.length?failures.join(' · '):'已逐项验证 187 份款式 JSON、176 张定稿图的 SHA-256 和图片解码。11 个活体品种复用领养券图。')
},'detail')
el('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}))
 a.download='BlockShire-RC7-'+snapshot.block+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
for(const k of ['mode','filter','find'])el(k).oninput=display
run('status',async()=>{
 catalog=await loadCatalog()
 for(const name of new Set(catalog.templates.map(t=>t.collection)))el('filter').add(new Option(name,name))
 await refresh()
})
