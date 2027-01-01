import {Interface,Contract,ContractFactory,AbiCoder,ZeroAddress,keccak256,getCreateAddress,getAddress,zeroPadValue,
  toQuantity,parseEther,Transaction,sha256,toUtf8Bytes} from '../ethers.min.js'
import {publicActions,check,circleUSDC,wrapper,verifyLive,verifyEffect,codeHashes,gameAddresses,
  factoryAddresses,homeAddresses,marketAddresses,economyAddresses,verifyInitialOwners} from '../deploy-core.mjs'
import {predict} from './solo-addresses.mjs'
import {bindPlan,decodeKit} from './release-check.mjs'
import {poolHash,checkLinks} from './verify-extension.mjs'
import release from './release.mjs'
import coordinator from './coordinator.mjs'

export const actions=[...publicActions,'Furniture','WishingPool','bindWishingPool']
const abi=new Interface(coordinator.abi), coder=AbiCoder.defaultAbiCoder()
export const cap=16777216n,chain=84532n
const nap=ms=>new Promise(done=>setTimeout(done,ms))
export async function loadKit(read) {
  const data=JSON.parse(await read('../data.json'))
  const kit=await decodeKit(release,data,name=>read('contracts/'+name+'.json'))
  check(sha256(toUtf8Bytes(JSON.stringify(coordinator)))===release.coordinator,'执行合约摘要不符')
  return kit
}
export function build(kit,record){
  const {admin,session,payer,preset,nonce,created}=record
  const {bytecode,...plan}=bindPlan(kit,admin,preset,1)
  check(getCreateAddress({from:admin,nonce})===session&&payer!==admin&&payer!==session,'会话地址不符')
  const m={...plan,roundId:zeroPadValue(session,32),budgetWei:record.budget,maxFeeWei:record.limit,
    created,receipts:[],addresses:{Wrapper:wrapper}}
  const a=predict(session),{artifacts,extensions}=kit
  const calls=[]
  const create=(name,args=[])=>{
    const artifact=artifacts[name]??extensions[name]
    const code=artifact.bytecode.object
    const data=code+(args.length?new Interface(artifact.abi).encodeDeploy(args).slice(2):'')
    check(actions[calls.length]===name,'部署顺序错误')
    calls.push([ZeroAddress,data,a[name]])
  }
  const call=(name,method,args=[],to=a[name])=>calls.push([to,
    new Interface(artifacts[name].abi).encodeFunctionData(method,args),to])
  create('EstateFactory')
  create('FarmSupport',[a.EstateFactory])
  create('BalanceFactory',[a.FarmSupport])
  create('RoundFactory',[a.BalanceFactory])
  create('RoundRandomness',[wrapper,m.roundId,BigInt(m.maxFeeWei),a.RoundFactory])
  create('Genesis',[session,a.RoundRandomness])
  call('GenesisPlan','prepare',[m.genesis],a.Genesis)
  call('Genesis','finalizeGenesis',[m.genesisDigest])
  create('Homestead')
  create('Wildlife',[a.Homestead,a.RoundRandomness])
  call('Genesis','linkHomestead',[a.Homestead])
  call('Homestead','linkWildlife',[a.Wildlife])
  call('RoundRandomness','bind',[a.Genesis,a.Wildlife])
  create('Marketplace',[a.Genesis,1])
  create('MintController',[a.Genesis])
  call('AttributeRegistry','bindEconomy',[a.MintController])
  call('Genesis','configureRound',[a.RoundPolicy,a.NpcBoard])
  create('MonetaryPolicy')
  call('Seed','bindMonetary',[a.MonetaryPolicy],a.Genesis)
  call('MonetaryPolicy','initialize')
  calls.push([a.RoundRandomness,'0x',a.RoundRandomness])
  call('Genesis','setPrice',[circleUSDC,1000000n])
  create('Furniture',[a.Houses,a.Genesis])
  create('WishingPool',[a.Genesis,a.Furniture])
  call('Genesis','bindWishingPool',[a.WishingPool])
  const hashes=calls.map(([to,data],i)=>keccak256(coder.encode(['uint8','address','bytes32'],[i,to,keccak256(data)])))
  const init=coordinator.bytecode+abi.encodeDeploy([session,payer,hashes,m.budgetWei]).slice(2)
  const value=BigInt(record.allowance)+BigInt(m.budgetWei)
  check(value>0n&&value<=parseEther('0.06')&&BigInt(m.budgetWei)<=parseEther('0.01'),'预算不符')
  return {m,a,hashes,init,value,calls,encoded:calls.map(([to,data],i)=>abi.encodeFunctionData('execute',[i,to,data]))}
}
export async function precheck(p,record,kit){
  const b=build(kit,record)
  const tx={from:record.admin,value:toQuantity(b.value),data:b.init}
  const [id,count,code,bal,usdc,vrf,gas]=await Promise.all([p.send('eth_chainId',[]),
    p.send('eth_getTransactionCount',[record.admin,'pending']),p.getCode(record.session),p.getBalance(record.admin),
    p.getCode(circleUSDC),p.getCode(wrapper),p.send('eth_estimateGas',[tx])])
  check(BigInt(id)===chain&&usdc!=='0x'&&vrf!=='0x','网络或测试 USDC、随机数合约不匹配')
  check(Number(count)===record.nonce&&code==='0x','账户交易序号已变化，请重新预检')
  check(bal>b.value+parseEther('0.0002'),'测试 ETH 余额不足，请保留启动交易的 Gas')
  return {...tx,chainId:toQuantity(chain),gas:toQuantity(BigInt(gas)*12n/10n)}
}
export async function l1Upper(p,size){
  const fee=new Interface(['function getL1FeeUpperBound(uint256) view returns(uint256)'])
  return BigInt(await p.call({to:'0x420000000000000000000000000000000000000F',
    data:fee.encodeFunctionData('getL1FeeUpperBound',[size])}))
}
export async function gasPrice(p){
  const price=BigInt(await p.send('eth_gasPrice',[]))
  check(price>0n&&price<=100000000n,'当前 Gas 过高，请稍后继续')
  return price
}
export async function quote(p) {
  const [price,l1]=await Promise.all([gasPrice(p),l1Upper(p,51000)])
  const unit=10n**14n, amount=(price*200000000n+l1*26n)*2n
  const reserve=((amount+unit-1n)/unit)*unit
  check(reserve>0n&&reserve<=parseEther('0.03'),'网络报价较高，请稍后再试')
  return {price,l1,amount:reserve<30n*unit?30n*unit:reserve}
}
function step(r,session,i){
  const event=r.logs.filter(l=>l.address===session&&l.topics[0]===abi.getEvent('Step').topicHash)
  check(r.status===1&&r.to===session&&event.length===1,'部署回执不符')
  const v=abi.parseLog(event[0])
  check(v.args.index===BigInt(i),'执行顺序不匹配')
  return v.args.target
}
async function authenticate(p,r,b){
  const [tx,receipt,net]=await Promise.all([p.getTransaction(r.root),p.getTransactionReceipt(r.root),p.send('eth_chainId',[])])
  check(BigInt(net)===chain,'网络已变化')
  if(!receipt||!tx)return null
  check(tx.from===r.admin&&tx.chainId===chain&&!tx.to&&tx.value===b.value&&tx.data===b.init&&
    receipt.status===1&&receipt.contractAddress===r.session&&receipt.blockHash===tx.blockHash,'首次交易与已审阅的部署计划不一致，已停止')
  const sc=new Contract(r.session,abi,p)
  const [admin,payer,cursor,amount]=await Promise.all([sc.admin(),sc.gasPayer(),sc.cursor(),sc.funding()])
  check(admin===r.admin&&payer===r.payer&&amount===BigInt(r.budget)&&cursor<=25n,'部署会话不匹配')
  return Number(cursor)
}
// Persist the exact signed bytes before broadcast. A timeout can only cause a replay
// of those same bytes, never another transfer or a second wallet prompt.
async function mined(p,r,i,raw,notify){
  const hash=keccak256(raw)
  for(let n=0;n<120;n++){
    const receipt=await p.getTransactionReceipt(hash)
    if(receipt){
      check(receipt.from===r.payer&&receipt.status===1,'自动执行交易回退，请保留进度和交易哈希')
      return receipt
    }
    if(n%8===0&&!(await p.getTransaction(hash))){
      try{check(await p.send('eth_sendRawTransaction',[raw])===hash,'节点返回的交易哈希不一致')}
      catch(e){
        if(!/known transaction|already known|nonce too low|already imported/i.test(e.shortMessage+' '+e.message+' '+e.error?.message))throw e
      }
    }
    if(n===8)notify(i,'等待测试网出块，已保存交易，无需签名')
    await nap(950)
  }
  throw Error('交易仍在确认，保留原进度稍后自动核对')
}
export async function run(p,r,kit,signer,save,notify){
  const b=build(kit,r)
  const cursor=await authenticate(p,r,b)
  check(cursor!==null,'等待首次交易上链')
  check(cursor<=r.hashes.length+1,'本机记录缺失，请回到原浏览器')
  if(cursor<r.hashes.length){
    check(r.raw&&r.hashes.length===cursor+1&&keccak256(r.raw)===r.hashes[cursor],'链上进度暂时落后，等待节点同步')
    r.hashes.pop()
  }
  for(let i=r.hashes.length;i<25;i++){
    notify(i,'正在自动执行')
    if(r.raw){
      const t=Transaction.from(r.raw)
      check(t.chainId===chain&&t.to===r.session&&t.from===r.payer&&t.data===b.encoded[i]&&t.value===0n&&t.nonce===i,'本地交易记录不符')
    }else{
      check(signer?.address===r.payer,'未找到本机的临时 Gas 账户')
      const [nonce,price,available]=await Promise.all([p.getTransactionCount(r.payer,'pending'),gasPrice(p),p.getBalance(r.payer)])
      check(nonce===i,'正在同步临时账户交易序号')
      const tx={from:r.payer,to:r.session,data:b.encoded[i],gas:toQuantity(cap)}
      const estimate=BigInt(await p.send('eth_estimateGas',[tx]))
      check(estimate<=cap,'执行 Gas 超出单笔上限')
      const max=estimate*112n/100n+12000n
      const gasLimit=max<cap?max:cap
      const gasPriceBid=price*125n/100n
      check(available>gasLimit*gasPriceBid,'当前 Gas 高于剩余预算，请稍后重试或给本轮临时地址补充测试 ETH')
      r.raw=await signer.signTransaction({chainId:chain,type:0,nonce,to:r.session,data:tx.data,gasLimit,gasPrice:gasPriceBid})
      await save(r)
    }
    const receipt=await mined(p,r,i,r.raw,notify)
    const target=step(receipt,r.session,i)
    if(![6,18].includes(i))check(target===b.calls[i][2],'实际目标不匹配 · '+actions[i])
    r.hashes.push(receipt.hash)
    delete r.raw
    await save(r)
  }
  notify(25,'正在核验全部收据、合约、装配关系及四项管理员权限')
  return verify(p,r,kit,b)
}

export async function verify(p,r,kit,b=build(kit,r)){
  const {m,a}=b,{artifacts,extensions}=kit
  check(await authenticate(p,r,b)===25&&new Set(r.hashes).size===25,'尚未全部执行或交易记录重复')
  const at=name=>new Contract(a[name],artifacts[name].abi,p)
  const address=m.addresses
  const abis=JSON.parse(kit.abiText)
  for(const name of actions.slice(0,22))if(a[name])address[name]=a[name]
  await factoryAddresses(address,at('RoundFactory'))
  await gameAddresses(address,at('Genesis'))
  await homeAddresses(address,at('Homestead'))
  await marketAddresses(address,at('Marketplace'))
  await economyAddresses(address,at('MintController'),artifacts,p)
  for(const [k,v] of Object.entries(address))if(k in a)check(a[k]===v,'实际部署地址有误 · '+k)
  const clients={game:at('Genesis'),relay:at('RoundRandomness'),home:at('Homestead'),
    plan:new Contract(address.GenesisPlan,abis.GenesisPlan,p),registry:at('AttributeRegistry'),
    seed:new Contract(address.Seed,abis.Seed,p),monetary:at('MonetaryPolicy')}
  const rows=[]
  for(let j=0;j<25;j+=4){
    const receipts=await Promise.all(r.hashes.slice(j,j+4).map(h=>p.getTransactionReceipt(h)))
    for(const [k,rec] of receipts.entries()){
      const i=j+k,action=actions[i],expected=i===6?address.GenesisPlan:i===18?address.Seed:b.calls[i][2]
      check(rec?.from===r.payer&&rec.hash===r.hashes[i]&&step(rec,r.session,i)===expected&&
        (!i||rec.blockNumber>=rows.at(-1).block),'回执验证未通过 · '+action)
      if(i<22&&b.calls[i][0]!==ZeroAddress)
        await verifyEffect(action,rec,{...m,deployer:r.session},clients)
      rows.push({action,hash:rec.hash,block:rec.blockNumber,blockHash:rec.blockHash,gas:String(rec.gasUsed),sender:rec.from})
    }
  }
  m.receipts=rows.slice(0,22)
  await verifyInitialOwners(p,artifacts,address,m.deployer)
  m.codeHashes=await codeHashes(p,address,false,false,m.tag,'monetary')
  await verifyLive(p,'sepolia',m,abis)
  const {block:blockTag,blockHash}=rows.at(-1)
  const expected=[a.WishingPool,a.Apparel,a.Furniture]
  await checkLinks(p,m,abis,blockTag,expected)
  const [pool,clothes,decor]=await Promise.all(expected.map(addr=>p.getCode(addr,blockTag)))
  const codeHash=poolHash(extensions.WishingPool,pool,address)
  check(clothes===extensions.Apparel.deployedBytecode.object&&decor===extensions.Furniture.deployedBytecode.object,
    '服装或家具合约代码不符')
  for(const [name,links] of Object.entries({WishingPool:{game:a.Genesis,home:a.Homestead,store:a.OfficialStore,
    seed:address.Seed,wardrobe:a.Apparel,furniture:a.Furniture},Apparel:{game:a.Genesis,characters:a.GenesisCharacters},
    Furniture:{game:a.Genesis,houses:a.Houses}})){
    const c=new Contract(a[name],extensions[name].abi,p)
    await Promise.all(Object.entries(links).map(async([k,v])=>check(await c[k]({blockTag})===v,'绑定核验失败 · '+name+'.'+k)))
  }
  check((await p.getBlock(blockTag))?.hash===blockHash,'核验区块有变化，请重新核对')
  m.wishingPool={address:a.WishingPool,codeHash}
  m.extension={digest:release.extensionsSha256,receipts:rows.slice(22),furniture:a.Furniture,pool:a.WishingPool,
    apparel:a.Apparel,blockTag,blockHash,animalNFT:getCreateAddress({from:a.RoundPolicy,nonce:1}),
    codeHashes:{Apparel:keccak256(clothes),Furniture:keccak256(decor),WishingPool:codeHash}}
  return m
}

// Sweep only to the authenticated wallet, reserving L1 data cost and L2 gas.
// No further setup is possible after cursor 25, even if the payer later leaks.
export async function refund(p,r,kit,signer,save){
  check(await authenticate(p,r,build(kit,r))===25,'只可在交接后退回 Gas 余额')
  if(r.refunded)return
  if(!r.refundRaw){
    check(signer?.address===r.payer,'临时 Gas 账户不可用')
    const [balance,price,l1,nonce]=await Promise.all([p.getBalance(r.payer),gasPrice(p),l1Upper(p,180),p.getTransactionCount(r.payer)])
    check(nonce===25,'等待临时账户余额同步')
    const tx={from:r.payer,to:r.admin,value:'0x1'}
    const gas=BigInt(await p.send('eth_estimateGas',[tx]))
    check(gas<=100000n,'钱包收款需要额外 Gas，已暂停退回')
    const gasLimit=gas===21000n?gas:gas*12n/10n, bid=price*125n/100n
    const value=balance-gasLimit*bid-2n*l1-100000000n
    if(value<1000000000n){r.refunded='dust';return save(r)}
    r.refundRaw=await signer.signTransaction({chainId:chain,nonce,type:0,to:r.admin,value,gasLimit,gasPrice:bid})
    await save(r)
  }
  const t=Transaction.from(r.refundRaw)
  check(t.to===r.admin&&t.from===r.payer&&t.nonce===25&&t.chainId===chain&&t.data==='0x','退回地址核验失败')
  const receipt=await mined(p,r,25,r.refundRaw,()=>{})
  r.refunded=receipt.hash
  r.returned=String(t.value)
  delete r.refundRaw
  await save(r)
}
