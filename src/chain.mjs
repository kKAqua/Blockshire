import {BrowserProvider, Contract, Interface, ZeroAddress, getAddress, keccak256, sha256, toUtf8Bytes, toQuantity} from '../public/ethers.min.js'
import {timeout} from './connect.mjs'

export const chainId = 84532
export const rpc = 'https://sepolia.base.org'
export const explorer = 'https://sepolia.basescan.org'
export const roundId = '0x8b792d1eb389bee06826c1c9e84a59ba9e20917ba2f955773d428fc0687c5b15'
const registryHash='207becdb0fca4116756c6dea8e1439f35b1c1a7393cc38680980199e00e2694e'
const artHash='014808f74cf04b92cf58db5d4bd276e9a528d786f85407fc9f1814c0563f0961'
const digest=s=>sha256(toUtf8Bytes(s)).slice(2)
export function check(ok,msg){if(!ok)throw new Error(msg)}
export const same=(a,b)=>!!a && !!b && a.toLowerCase()===b.toLowerCase()
export function unpack(meta,text,art){
  check(digest(meta)===registryHash,'部署清单校验失败，请使用原版测试包。')
  const registry=JSON.parse(meta)
  check(registry.roundId===roundId && registry.chainId===chainId && registry.tag==='qa-001','轮次或链不匹配')
  check(digest(text)===registry.abiSha256,'ABI 文件不匹配，请重新解压。')
  check(digest(art)===artHash,'美术索引与测试包版本不符')
  const manifest=JSON.parse(art)
  check(manifest.nft.roundId===roundId && manifest.nft.chainId===chainId,'素材轮次不匹配')
  for(const [k,v] of Object.entries(manifest.nft.addresses))check(same(v,registry.addresses[k]),'资产地址不匹配')
  return {registry,abi:JSON.parse(text),manifest}
}
export function readers(wallet,registry,abi){
  // Throttle concurrent reads to keep wallet RPCs responsive on large inventories.
  let inflight=0
  const queue=[]
  function drain(){
    while(inflight<5 && queue.length){
      const {arg,resolve,reject}=queue.shift()
      inflight++
      timeout(Promise.resolve().then(()=>wallet.request(arg)),15000,'节点读取超时，请刷新。')
        .then(resolve,reject).finally(()=>{inflight--;drain()})
    }
  }
  const provider=new BrowserProvider({request(arg){
    if(!['eth_chainId','eth_getCode','eth_getBalance','eth_blockNumber','eth_call','eth_getBlockByNumber','eth_gasPrice','eth_getLogs'].includes(arg.method))throw Error('只读通道禁止此操作')
    return new Promise((resolve,reject)=>{queue.push({arg,resolve,reject});drain()})
  }},chainId,{cacheTimeout:-1,staticNetwork:true})
  const contracts=Object.fromEntries(Object.entries(registry.addresses).map(([k,v])=>[k,new Contract(v,abi[k],provider)]))
  return {provider,contracts,addresses:registry.addresses,registry,abi}
}

const links={
  Genesis:{source:'RoundRandomness',homestead:'Homestead',characters:'GenesisCharacters',properties:'GenesisProperties',treasury:'Treasury',seed:'Seed'},
  Homestead:{admission:'Genesis',wildlife:'Wildlife',items:'FarmItems',currency:'Seed',characters:'GenesisCharacters',properties:'GenesisProperties',shop:'Treasury'},
  Wildlife:{home:'Homestead',source:'RoundRandomness'},
  RoundRandomness:{genesis:'Genesis',wildlife:'Wildlife',i_vrfV2PlusWrapper:'Wrapper'},
  Marketplace:{game:'Genesis',pets:'Wildlife',items:'FarmItems',seed:'Seed',treasury:'Treasury',characters:'GenesisCharacters',properties:'GenesisProperties'},
  Seed:{issuer:'Genesis'},FarmItems:{issuer:'Homestead'},GenesisProperties:{issuer:'Homestead'},GenesisCharacters:{issuer:'Homestead'}
}
export async function verify(ctx){
  const {provider,contracts:c,addresses:a,registry:r}=ctx
  check(Number(await provider.send('eth_chainId',[]))===chainId,'请切换到 Base Sepolia')
  const blockTag=await provider.getBlockNumber()
  check(blockTag>=72037210,'节点区块早于本轮部署，请更换 Base Sepolia 节点。')
  const opt={blockTag}
  check(await c.RoundRandomness.roundId(opt)===roundId,'当前轮次无法通过校验')
  await Promise.all(Object.entries(a).map(async([k,v])=>{
    const code=await provider.getCode(v,blockTag)
    check(code!=='0x' && keccak256(code)===r.codeHashes[k],k+' 的运行代码不匹配，已停用交易。')
  }))
  await Promise.all(Object.entries(links).flatMap(([k,list])=>Object.entries(list).map(async([method,target])=>{
    check(same(await c[k][method](opt),a[target]),k+'.'+method+' 合约绑定不匹配')
  })))
  await Promise.all(['MockUSDC','MockUSDT'].map(async k=>{
    const [symbol,decimals]=await Promise.all([c[k].symbol(opt),c[k].decimals(opt)])
    check(symbol===k && decimals===6n,'测试币无法识别')
  }))
  check(await c.RoundRandomness.maxFee(opt)===BigInt(r.maxFeeWei),'随机数限额不匹配')
  return blockTag
}
export async function identity(wallet,account){
  const [network,accounts]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>wallet.request({method})))
  check(Number(network)===chainId,'网络已变化，请切换回 Base Sepolia。')
  check(same(accounts[0],account),'账户已切换，请重新确认当前钱包。')
}
export async function switchNetwork(wallet){
  try{await wallet.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x14a34'}]})}
  catch(e){
    if(Number(e.code)!==4902)throw e
    await wallet.request({method:'wallet_addEthereumChain',params:[{
      chainId:'0x14a34',chainName:'Base Sepolia',rpcUrls:[rpc],nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},blockExplorerUrls:[explorer]
    }]})
  }
  check(Number(await wallet.request({method:'eth_chainId'}))===chainId,'请在钱包中选择 Base Sepolia 后重试。')
}
export function publicReader(){
  let id=0
  return {async request({method,params=[]}){
    check(/^eth_(chainId|call|getCode|blockNumber|getBalance|gasPrice)$/.test(method),'只读连接')
    const res=await fetch(rpc,{method:'POST',credentials:'omit',signal:AbortSignal.timeout(11000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({method,params,id:++id,jsonrpc:'2.0'})})
    if(!res.ok)throw Error('公共节点 HTTP '+res.status)
    const obj=await res.json()
    if(obj.error)throw Error('公共节点返回 '+obj.error.code)
    return obj.result
  }}
}
const methods={
  MockUSDC:'faucet approve',MockUSDT:'faucet approve',Genesis:'activate requestDraw settleCharacters claim',
  Seed:'approve',RoundRandomness:'deliver',Homestead:'equip unequip buy plant water fertilize harvest redeem',
  Wildlife:'buyAnimal stableAnimal removeAnimal feedAnimal collect scout feed expire claimPet recycle retry approve',
  Marketplace:'list buy cancel',GenesisCharacters:'approve',GenesisProperties:'setApprovalForAll',FarmItems:'setApprovalForAll'
}
export function buildTx(ctx,{name,method,args}){
  const {addresses:a,contracts,account}=ctx
  check(methods[name]?.split(' ').includes(method),'不支持该合约操作')
  const valid=(who,...names)=>names.some(k=>same(who,a[k]))
  if(name.startsWith('Mock') && method==='approve')check(valid(args[0],'Genesis') && (BigInt(args[1])===1000000n || BigInt(args[1])===0n),'入场授权金额或地址错误')
  if(method==='activate')check(valid(args[0],'MockUSDC','MockUSDT') && BigInt(args[1])===1000000n,'仅允许本轮 1 枚测试币入场')
  if(name==='Seed')check(valid(args[0],'Homestead','Wildlife','Marketplace') && BigInt(args[1])>=0n && BigInt(args[1])<2n**128n,'SEED 授权超出范围')
  if(method==='setApprovalForAll'||(method==='approve' && ['GenesisCharacters','Wildlife'].includes(name)))check(valid(args[0],'Marketplace') || (method==='approve' && same(args[0],ZeroAddress)),'市场授权地址不正确')
  if(name==='Marketplace' && method==='buy')check(same(args[3],account),'仅允许本人收货')
  if(name==='Marketplace' && method==='list')check(valid(args[0],'GenesisCharacters','GenesisProperties','FarmItems','Wildlife'),'挂单资产不匹配')
  if(method==='expire')check(same(args[0],account),'只能操作本人的奇遇')
  return {from:getAddress(account),to:a[name],data:contracts[name].interface.encodeFunctionData(method,args),value:'0x0'}
}
export async function sendAction(ctx,action,isCurrent=()=>true){
  const {wallet,account,contracts:c,addresses:a}=ctx
  const {name,method,args}=action
  check(ctx.verified && isCurrent(),'钱包或轮次已变更，请重新连接。')
  const tx=buildTx(ctx,action)
  await identity(wallet,account)
  const [id,code]=await Promise.all([c.RoundRandomness.roundId(),ctx.provider.getCode(tx.to)])
  check(id===roundId && keccak256(code)===ctx.registry.codeHashes[name],'合约已变化，已暂停交易。')
  if((method==='approve' && name.startsWith('Mock') && BigInt(args[1])>0n) || method==='activate'){
    const token=method==='activate'?args[0]:a[name]
    const [quote,left,active]=await Promise.all([c.Genesis.quotes(token),c.Genesis.seatsLeft(),c.Genesis.active(account)])
    check(!active && left>0n,'已激活或席位已满，请刷新。')
    check(quote.price===1000000n && (method!=='activate'||quote.version===BigInt(args[2])),'入场报价已更新，请刷新核对。')
  }
  const request=(method,params)=>wallet.request({method,params})
  const [result,estimate]=await Promise.all([request('eth_call',[tx,'latest']),request('eth_estimateGas',[tx])])
  if(method==='deliver')check(c.RoundRandomness.interface.decodeFunctionResult(method,result)[0],'该随机结果暂时无法投递。请稍后刷新。')
  let gas=BigInt(estimate)*125n/100n+5000n
  if(method==='deliver' && gas<380000n)gas=380000n
  await identity(wallet,account)
  check(isCurrent(),'页面状态已更改，请重新核对。')
  const hash=await request('eth_sendTransaction',[{...tx,chainId:'0x14a34',gas:toQuantity(gas)}])
  check(/^0x[0-9a-f]{64}$/i.test(hash),'未获取到有效交易哈希，请检查钱包活动，勿重复提交。')
  return hash
}
const reasons={
  OutsideWindow:'投喂时段已结束，请刷新。',NoSlot:'宠物栏已满，请先腾出栏位。',Busy:'当前奇遇尚未结束。',PenUnavailable:'该栏位暂不可用。',Ineligible:'尚未达到本轮侦察条件。',CyclePending:'生产周期仍在进行中。',WrongClimate:'这里的气候不适合该作物。',AlreadyTended:'本轮已完成该项照料。',AlreadyMature:'作物已成熟，可以直接采摘。',Occupied:'该田地已经播种。',WrongHabitat:'该动物不适合当前气候。',AlreadyListed:'此物品已有有效挂单。',PriceLimit:'成交金额超出确认的上限。',
  OverBudget:'随机数预算不足或费用超过单次上限。请等费用回落，或联系本轮运营者补充测试预算。',FarmInUse:'农场尚有作物、动物或进行中的奇遇。',StaleQuote:'报价已变化，请刷新。',SoldOut:'本轮席位已满。',AlreadyActive:'当前钱包已经激活。',Unavailable:'该类别已请求过，请刷新查看抽卡进度。',MissingAsset:'钱包未持有该资产。',NotMature:'还没成熟，请稍后刷新。',NotReady:'结果尚未就绪。',NoFarm:'请先装配农场。',NotOpen:'挂单已失效，请刷新。',InsufficientInventory:'可售库存不足。',ERC20InsufficientAllowance:'可用授权不足，请重新核对授权。',ERC20InsufficientBalance:'测试币或 SEED 余额不足。',BudgetExhausted:'作物回收池余额不足。',Unfunded:'宠物回收池余额不足。',InvalidRecipient:'当前收货地址不符合合约条件。'}
export function readable(e,abi={}){
  const code=Number(e?.code??e?.error?.code)
  if(code===4001||e?.code==='ACTION_REJECTED')return '你已取消钱包操作。'
  if(code===-32002)return '钱包中有待确认的请求，请先打开钱包。'
  const hex=[e?.data,e?.data?.data,e?.data?.originalError?.data,e?.info?.error?.data,e?.error?.data].find(v=>typeof v==='string'&&/^0x[0-9a-f]{8}/i.test(v))
  if(hex)for(const entries of Object.values(abi)){
    try{const err=new Interface(entries).parseError(hex);if(err)return reasons[err.name]||'合约未接受操作 · '+err.name}catch{}
  }
  let s=String(e?.shortMessage||e?.message||'连接失败，请稍后刷新。')
  if(/insufficient funds|gas required exceeds/i.test(s))return '测试 ETH 不足以支付 Gas，请先领取 Base Sepolia 测试 ETH。'
  if(/rate limit|too many requests|429|请求过于频繁/i.test(s))return '节点限流，请稍后刷新。'
  if(/fetch|network error|could not coalesce|missing response|timeout/i.test(s))return '节点连接异常，请检查网络或切换 Base Sepolia 节点。'
  return s.slice(0,170)
}
