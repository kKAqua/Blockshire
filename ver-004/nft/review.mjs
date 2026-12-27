import {backedOffRead,inspect,requireOk,rpc,loadCatalog,parallel,verifyImage,preflight,verifyReceipt,matchingChanges,checkGenesis,typeCollections,directory,typeURL} from './chain.mjs?v=5'
import {sources,chooseReadSource,checkWallet,reviewUnknown} from './health.mjs?v=5'
import {capability,sendBatch,pendingBatch,resumeBatch,acknowledgeUnknown} from '../play/rc7-batch.mjs'
const el=id=>document.getElementById(id), set=(id,v)=>{el(id).textContent=v}
const status=s=>set('status',s), plan=s=>set('plan',s)
let catalog,snapshot,account,wallet,ready,locked=false,reader,connected=false
const providers=new Map()
window.addEventListener('eip6963:announceProvider',e=>{const d=e.detail;if(d?.info?.rdns&&d?.provider?.request)providers.set(d.info.rdns,d.provider)})
window.dispatchEvent(new Event('eip6963:requestProvider'))
const walletRPC=(method,params=[])=>wallet.request({method,params})
const text=(tag,s)=>{const node=document.createElement(tag);node.textContent=s;return node}
function reset(){ready=null;el('send').disabled=true;set('send','确认设置目录')}
function targets(){return typeCollections.filter(c=>snapshot?.directories[c]==='')}
function showDirectories(){
 const section=el('bases');section.replaceChildren()
 const groups=[
  ['GenesisCharacters','角色','设置后只增加 external_url，角色属性由合约生成。'],
  ['Houses','房屋','设置后同款房屋共用一份 JSON，无法区分序号。'],
  ['Farms','农场','设置后同款农场共用一份 JSON，无法区分开地、占地和路线状态。'],
  ['Wildlife','宠物','设置后同世代、同设计的宠物将共用一份 JSON。'],
  ['Farm','农牧物品','55 个 ERC-1155 类型，包含种子、作物、领养券与产品。'],
  ['Items','工具与消耗品','7 个 ERC-1155 类型。耐久上限属于款式，实际磨损另行记账。']
 ]
 for(const [c,label,note] of groups){
  const base=snapshot?.directories[c]
  const box=document.createElement('div')
  const state=typeof base!=='string'?'未读取':base===''?'未设置':'已设置'
  box.append(text('b',label+' · '+c+'　'+state))
  if(typeof base==='string')box.append(text('code',base||'baseURI = ""'))
  const items=snapshot?.rows.filter(r=>r.c===c)
  if(items){
   const n=items.length,inline=items.filter(r=>r.uri?.startsWith('data:application/json;base64,')).length
   const mode=!n?'当前无可读个体':inline===n?'链上内联 JSON':items.every(r=>r.uri?.startsWith('https://'))?'外部 HTTPS JSON':'请核对各项 URI'
   box.append(text('p',n?mode+' · '+n+' 份':mode))
  }
  box.append(text('span',note))
  if(typeCollections.includes(c)&&base==='')box.append(text('code','待设置目录 '+directory(catalog,c)))
  section.append(box)
 }
}
function enable(){
 for(const k of ['read','assets','connect'])el(k).disabled=locked||!catalog
 el('export').disabled=locked||!snapshot
 const owner=!!account&&account.toLowerCase()===snapshot?.owner?.toLowerCase()
 const prior=owner?pendingBatch(account):null
 const unknown=prior?.id===null
 el('recovery').hidden=!unknown
 if(!unknown)el('checked').checked=false
 el('test').disabled=locked||!account||!snapshot
 el('release').disabled=locked||!unknown||!el('checked').checked
 el('checked').disabled=locked||!unknown
 el('dry').disabled=locked||!targets().length
 el('prepare').disabled=locked||!owner||unknown||!connected||(!targets().length&&!prior)
 set('prepare',prior?.id?'查询上次批量交易':'预检目录')
 el('send').disabled=locked||!ready||!connected||!!prior
}
async function run(id,job){
 if(locked)return
 locked=true;enable()
 try{await job()}catch(e){reset();set(id,'未完成 · '+(e.pending&&!e.id?'钱包未返回编号，请核对活动记录。':e.message))}
 finally{locked=false;enable()}
}
function display(){
 const mode=el('mode').value,filter=el('filter').value,match=el('find').value.trim().toLowerCase()
 const list=el('rows');list.replaceChildren()
 const rows=mode==='design'?catalog.templates.map(t=>({c:t.collection,design:t.design})):snapshot?.rows||[]
 const rendered=[]
 for(const r of rows){
  const t=catalog.templates.find(t=>t.collection===r.c&&t.design===r.design)
  if(filter&&filter!==r.c||mode==='missing'&&!r.missing?.includes('image'))continue
  const label=r.c+' #'+(r.id??r.design)+' · '+(t?.name||r.json?.name||'未识别')
  if(match&&!label.toLowerCase().includes(match))continue
  const box=document.createElement('details'),line=document.createElement('summary')
  if(t){
   const img=document.createElement('img');img.loading='lazy';img.alt=t.name;img.src='./'+t.image;line.append(img)
  }
  line.append(text('span',label))
  if(r.id!==undefined){
   const info=r.error||(r.json.attributes.length+' 项属性 · '+(r.json.image?'有图址':'无图址')+' · '+(r.json.description?'有描述':'无描述'))
   line.append(text(r.error||r.missing?.includes('image')?'strong':'small',info))
  }else line.append(text('small',t.standard+' · 款式模板'))
  box.append(line)
  if(t){
   const a=text('a','查看定稿 JSON');a.href='./'+t.path;a.target='_blank';a.rel='noopener';box.append(a)
  }
  if(r.id!==undefined){
   const a=text('a','　查看 BaseScan');a.href='https://sepolia.basescan.org/nft/'+catalog.addresses[r.c]+'/'+r.id;a.target='_blank';a.rel='noopener';box.append(a)
   if(r.rendered&&r.uri===typeURL(catalog,r.c,r.id)){
    const path=text('a','　标准 URI');path.href=r.uri;path.target='_blank';path.rel='noopener';box.append(path)
   }
   if(r.uri?.startsWith('data:application/json;base64,')){
    const raw=document.createElement('details')
    raw.append(text('summary',(t?.standard==='ERC-721'?'tokenURI':'uri')+'('+r.id+') · 原始链上返回值'),text('pre',r.uri))
    box.append(raw)
   }
   if(r.error)box.append(text('p',r.error))
   box.append(text('pre',r.json?JSON.stringify(r.json,null,2):r.uri||r.error))
  }
  rendered.push(box)
 }
 list.append(...rendered)
 if(!rendered.length)list.append(text('p','当前筛选条件下没有记录。'))
}
async function refresh(fromWallet=false){
 reset();snapshot=null;showDirectories();set('summary','');set('detail','');el('rows').replaceChildren()
 reader=null;connected=false
 set('network','')
 const nodes=sources.map(url=>({name:new URL(url).hostname,send:rpc(url)}))
 if(fromWallet)nodes.push({name:'钱包节点',send:backedOffRead(walletRPC)})
 let source
 try{
  status('检测 Base Sepolia 读取节点…')
  const result=await chooseReadSource(nodes,send=>inspect(catalog,send,status),name=>status('正在核验 '+name+' 的合约和集合…'))
  snapshot=result.snapshot;reader=result.send;source=result.name
 }catch(e){
  el('mode').value='design';display()
  throw Error('链上读取失败，当前显示定稿模板。'+e.message)
 }
 showDirectories()
 const {block,owner,rows}=snapshot
 status('Base Sepolia　·　区块 '+block+'　·　'+rows.length+' 份 URI　·　'+source)
 set('summary','可解析 '+rows.filter(r=>r.json).length+'　缺图 '+rows.filter(r=>r.missing?.includes('image')).length+'　缺描述 '+rows.filter(r=>r.missing?.includes('description')).length+'　异常 '+rows.filter(r=>r.error).length)
 set('detail','Genesis '+catalog.addresses.Genesis+'　所有者 '+owner)
 el('mode').value='live';display()
 if(fromWallet&&account)await testWallet()
}
async function testWallet(){
 reset();connected=false
 const previous=account
 set('network','正在比对钱包节点与读链结果…')
 try{
  const code=await checkWallet(walletRPC,previous,catalog.addresses.Genesis,snapshot)
  checkGenesis(catalog,code)
  requireOk(previous===account,'钱包已切换')
  connected=true
  set('network','钱包节点正常，区块哈希和 Genesis 合约均匹配。')
 }catch{
  set('network','钱包节点不可用或区块不一致。公开读链仍可用。检查 MetaMask 的 Base Sepolia 连接后点击「检测钱包节点」。')
 }
}
async function releaseUnknown(){
 reset()
 const original=account
 requireOk(original&&original.toLowerCase()===snapshot.owner.toLowerCase(),'仅限当前 Genesis 所有者')
 await reviewUnknown({account:original,send:walletRPC,pending:pendingBatch,acknowledge:acknowledgeUnknown,confirmed:el('checked').checked})
 el('checked').checked=false
 plan('已解除本地等待。正在重新读取链上数据，没有发送交易。')
 await refresh(true)
 plan('已重新读取。需重新预检目录并由钱包确认。')
}
async function connect(){
 reset();connected=false;el('checked').checked=false;plan('')
 wallet=providers.get('io.metamask')||window.ethereum
 requireOk(wallet,'请在安装钱包的浏览器中打开本页')
 requireOk(BigInt(await walletRPC('eth_chainId'))===84532n,'请切换到 Base Sepolia')
 ;[account]=await walletRPC('eth_requestAccounts')
 const resetAccount=()=>{reset();account=null;connected=false;el('checked').checked=false;set('network','');set('account','账户或网络已改变，请重新连接');enable()}
 wallet.on?.('accountsChanged',resetAccount);wallet.on?.('chainChanged',resetAccount)
 set('account',account+' · 正在验证所有者')
 await refresh(true)
 const ok=account?.toLowerCase()===snapshot.owner.toLowerCase()
 set('account',account+(ok?' · Genesis 所有者':' · 只读，当前不是 Genesis 所有者'))
 if(ok&&pendingBatch(account)?.id===null)plan('请先核对上次请求，未进行重发。')
}
function describe(list,result){
 return '区块 '+result.block+' · '+result.count+' 份 JSON 和图片验证通过，'+list.length+' 次 setBaseURI 模拟成功。\n'+
  list.map(c=>c+'  '+catalog.addresses[c]+'\n'+directory(catalog,c)).join('\n')
}
async function dryRun(){
 reset()
 const list=targets()
 const result=await preflight(catalog,reader,snapshot.owner,list,plan)
 plan(describe(list,result)+'\n仅执行只读检查，未发起交易。')
}
async function simulate(list,owner){
 const active=async()=>requireOk(account===owner&&(await walletRPC('eth_accounts'))[0]===owner&&
  BigInt(await walletRPC('eth_chainId'))===84532n&&!pendingBatch(owner),'账户、网络或待处理请求已变化')
 await active()
 const result=await preflight(catalog,reader,owner,list,plan)
 checkGenesis(catalog,await checkWallet(walletRPC,owner,catalog.addresses.Genesis,result))
 await active()
 return result
}
async function prepare(){
 reset()
 const owner=account,previous=pendingBatch(owner)
 if(previous){
  requireOk(previous.id,'请核对上次钱包请求，勿重复发送')
  await resumeBatch(wallet,owner,previous.id,{onStatus:plan})
  await refresh(true);plan('钱包已确认上次批次，请对照当前目录和 URI。');return
 }
 const list=targets()
 requireOk(list.length,'没有待设置目录')
 if(list.length>1&&await capability(wallet,owner)!=='supported')list.splice(1)
 const result=await simulate(list,owner)
 ready={account:owner,list,...result}
 set('send',list.length===2?'一次确认两个目录':'确认设置 '+list[0]+' 目录')
 plan(describe(list,result)+'\n目标 Genesis '+catalog.addresses.Genesis+' · 0 ETH。'+(list.length===2?'两个集合在同一批原子写入。':'只设置本集合。'))
}
async function submit(){
 const current=ready;reset()
 requireOk(current&&account===current.account,'请重新预检')
 const {list,calls,account:owner}=current
 const again=await simulate(list,owner)
 requireOk(JSON.stringify(calls)===JSON.stringify(again.calls),'目录有变化，请重新确认')
 let receipt,covered
 const verify=async receipts=>{
  receipt=matchingChanges(catalog,list,receipts)
  plan('已收到目录事件，正在逐个检查确认区块的标准 URI 与实际文件。交易 '+receipt.transactionHash)
  // Check the receipt against the independent provider as well as the wallet.
  for(const hash of new Set(receipts.map(r=>r.transactionHash))){
   const other=await backedOffRead(reader)('eth_getTransactionReceipt',[hash])
   requireOk(other?.status==='0x1'&&other.blockHash===receipt.blockHash&&other.transactionHash===hash,'公共节点暂未确认交易，请先核对回执')
  }
  covered=await verifyReceipt(catalog,reader,list,receipt)
 }
 if(calls.length>1){
  await sendBatch(wallet,owner,calls,{expectedCapability:'supported',onStatus:plan,onMined:verify})
 }else{
  const hash=await walletRPC('eth_sendTransaction',[{from:owner,chainId:'0x14a34',...calls[0]}])
  requireOk(/^0x[0-9a-f]{64}$/i.test(hash),'钱包未返回交易哈希，请检查活动记录')
  plan('等待确认 '+hash)
  for(let i=0;i<60&&!receipt;i++){
   receipt=await walletRPC('eth_getTransactionReceipt',[hash])
   if(!receipt)await new Promise(r=>setTimeout(r,2000))
  }
  requireOk(receipt?.transactionHash===hash,'交易待确认，请先查交易记录 '+hash)
  await verify([receipt])
 }
 requireOk(receipt&&covered,'未验证回执，请核对交易活动')
 const confirmed=Number(BigInt(receipt.blockNumber))
 const proof=text('p','区块 '+confirmed+' · '+list.join('、')+' 的 '+covered+' 份 URI、JSON 和默认图已核对。')
 const link=text('a','查看交易 '+receipt.transactionHash)
 link.href='https://sepolia.basescan.org/tx/'+receipt.transactionHash
 link.target='_blank';link.rel='noopener';proof.append(link);el('verified').prepend(proof)
 plan('重新读取当前区块…')
 await refresh(true)
 requireOk(snapshot.block>=confirmed,'节点尚未追上确认区块，请稍后重新读链')
 requireOk(list.every(c=>snapshot.directories[c]===directory(catalog,c))&&
  snapshot.rows.filter(r=>list.includes(r.c)&&!r.error&&r.json?.image===r.expected&&r.json?.description).length===covered,'当前元数据不一致，请重新读链')
 if(targets().length&&connected&&account===owner)await prepare()
 else plan('已核对当前目录。BaseScan 的索引进度另外验证。')
}
const bind=(id,action,target='plan')=>el(id).onclick=()=>run(target,action)
bind('dry',dryRun)
bind('connect',connect);bind('read',()=>{plan('');return refresh(!!account)},'status')
el('checked').onchange=enable
bind('test',testWallet);bind('release',releaseUnknown)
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
