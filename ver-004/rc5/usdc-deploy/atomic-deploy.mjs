// The last transaction deploys both collections and binds them in the same
// atomic batch as funding and activation. The base journal still has 22 rows.
// The only permitted CREATE2 proxy is the exact, stateless Base Sepolia code
// checked below. No addresses, initcode or calldata come from imported JSON.
import {ContractFactory,Interface,ZeroAddress,concat,getAddress,getCreateAddress,getCreate2Address,
  isHexString,keccak256} from '../ethers.min.js'
import {check,circleUSDC,fundIndex,publicActions,releaseTag,atomicGroups,publicCreations} from '../deploy-core.mjs?v=01f0d0cc1dc39976-cad4a6003f90'

export const proxy=getAddress('0x4e59b44847b379578588920ca78fbf26c0b4956c')
export const proxyCode='0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe03601600081602082378035828234f58015156039578182fd5b8082525050506014600cf3'
const chain='0x14a34'
const names=['Furniture','WishingPool','bindWishingPool']
const same=(a,b)=>a?.toLowerCase()===b?.toLowerCase()
const checkedBase=m=>m.tag===releaseTag&&m.profile==='sepolia'&&m.chainId===84532&&
  isHexString(m.roundId,32)&&m.addresses.USDC===circleUSDC&&m.addresses.Genesis!==ZeroAddress

export async function extensionCalls(m,abi,artifacts){
  check(checkedBase(m),'当前部署记录与测试网不匹配')
  const a=m.addresses,calls=[]
  async function deploy(name,args){
    const artifact=artifacts[name]
    const {data}=await new ContractFactory(artifact.abi,artifact.bytecode.object).getDeployTransaction(...args)
    const address=getCreate2Address(proxy,m.roundId,keccak256(data))
    calls.push({to:proxy,value:'0x0',data:concat([m.roundId,data])})
    return address
  }
  const furniture=await deploy('Furniture',[a.Houses,a.Genesis])
  const pool=await deploy('WishingPool',[a.Genesis,furniture])
  const apparel=getCreateAddress({from:pool,nonce:1})
  const existing=[m.deployer,ZeroAddress,proxy,...Object.values(a)].map(getAddress)
  const unique=new Set([furniture,pool,apparel])
  check(unique.size===3&&existing.every(x=>!unique.has(x)),'新合约地址冲突')
  calls.push({to:a.Genesis,value:'0x0',data:new Interface(abi.Genesis).encodeFunctionData('bindWishingPool',[pool])})
  return {furniture,pool,apparel,calls}
}

// The original sendBatch path already validates the two base targets. Check
// them here again before extending the exact reviewed request.
export async function prepareFinal(provider,m,abi,artifacts,request){
  const a=m.addresses, [fund,open]=request.calls??[]
  check(request.version==='2.0.0'&&request.chainId===chain&&request.atomicRequired===true&&
    request.from===m.deployer&&request.calls?.length===2&&m.receipts?.length===fundIndex&&
    m.receipts.every((r,i)=>r.action===publicActions[i]&&r.block>0)&&
    fund.to===a.RoundRandomness&&fund.data===undefined&&BigInt(fund.value)===BigInt(m.budgetWei)&&
    open.to===a.Genesis&&BigInt(open.value)===0n&&open.data===new Interface(abi.Genesis)
      .encodeFunctionData('setPrice',[circleUSDC,1_000_000n]),'最后一组的账户、交易或预算不符')
  const plan=await extensionCalls(m,abi,artifacts)
  const at=await provider.getBlockNumber()
  const [code,...empty]=await Promise.all([proxy,plan.furniture,plan.pool,plan.apparel].map(x=>provider.getCode(x,at)))
  check(code===proxyCode,'部署工厂代码未通过核验。已停止，请核对网络及节点。')
  check(empty.every(x=>x==='0x'),'目标地址已有合约。请先检查已发送的交易，禁止重复部署。')
  return {...request,calls:[fund,open,...plan.calls]}
}

export function combined(m,rows){
  const last=m.receipts.at(-1)?.hash
  return !!last&&m.receipts.length===publicActions.length&&m.receipts[fundIndex]?.hash===last&&
    rows.length===3&&rows.every((row,i)=>row.action===names[i]&&same(row.hash,last))
}

// Recovery from an interruption after the wallet returned, including a file
// containing only the base manifest. Always re-verify the receipt afterwards.
export async function recoverFinal(provider,m,abi){
  const hash=m.receipts.at(-1)?.hash
  if(!hash||m.receipts[fundIndex]?.hash!==hash)return []
  const r=await provider.getTransactionReceipt(hash)
  const event=new Interface(abi.Genesis).getEvent('WishingPoolBound')
  if(!r?.logs?.some(l=>same(l.address,m.addresses.Genesis)&&l.topics?.[0]===event.topicHash))return []
  return names.map(action=>({action,hash}))
}

export async function verifyFinal(provider,m,abi,artifacts,rows,receipt){
  check(combined(m,rows)&&receipt?.hash===rows[0].hash&&receipt.status===1&&
    receipt.contractAddress==null,'批量部署回执不匹配')
  const {hash,blockNumber:block,blockHash}=receipt
  const [plan,tx,canonical,code]=await Promise.all([
    extensionCalls(m,abi,artifacts),provider.getTransaction(hash),provider.getBlock(block),provider.getCode(proxy,block)])
  check(tx?.hash===hash&&tx.chainId===84532n&&tx.blockNumber===block&&tx.blockHash===blockHash&&
    tx.from===receipt.from&&tx.to===receipt.to&&isHexString(tx.from,20)&&isHexString(tx.to,20)&&
    tx.to!==ZeroAddress&&tx.from!==ZeroAddress&&tx.data!=='0x'&&tx.value===0n&&
    canonical?.hash===blockHash&&canonical.transactions[receipt.index]===hash&&code===proxyCode,'批量部署交易或工厂代码不匹配')
  const iface=new Interface(abi.Genesis)
  const bound=iface.encodeEventLog(iface.getEvent('WishingPoolBound'),[plan.pool])
  const price=iface.encodeEventLog(iface.getEvent('QuoteChanged'),[circleUSDC,1_000_000n,1n])
  const logMatches=(event,l)=>l&&!l.removed&&l.data===event.data&&l.topics.length===event.topics.length&&
    l.topics.every((topic,i)=>topic===event.topics[i])&&(!l.transactionHash||l.transactionHash===hash)&&
    (!l.blockHash||l.blockHash===blockHash)
  const events=receipt.logs.filter(l=>same(l.address,m.addresses.Genesis))
  check(events.length===2&&logMatches(price,events[0])&&logMatches(bound,events[1]),'激活或绑定事件不匹配')
  const receipts=rows.map(row=>{
    const result={action:row.action,hash,block,blockHash,sender:tx.from,gas:'0'}
    for(const key of ['block','blockHash','sender','gas'])
      check(row[key]===undefined||row[key]===result[key],'批量部署回执已改变。')
    return result
  })
  // Runtime, immutable references and binding getters are still checked by
  // verifyExtension, exactly as for three individual transactions.
  return {furniture:plan.furniture,pool:plan.pool,apparel:plan.apparel,receipts}
}

// Persist a marker *before* invoking the wallet. A reload while signing, or
// between receiving a direct hash and ethers fetching its TransactionResponse,
// must not submit the same creation again. Only a definite refusal unlocks it.
export async function sendRecorded(wallet,request,base,store,restore){
  const sending={index:base.receipts.length,group:request.method==='wallet_sendCalls'}
  store({...base,sending})
  let result
  try { result=await wallet.request(request) }
  catch(e){
    if(e.code==='ACTION_REJECTED'||[4001,4100,4200,5700,5710,5740,5750,5760,-32601,-32602].includes(Number(e.code)))restore()
    throw e
  }
  if(!sending.group&&isHexString(result,32))store({...base,sending:{...sending,hash:result.toLowerCase()}})
  return result
}

export async function recoverBase(provider,record,hash){
  if(!record.sending)return record
  const {sending,...prior}=record
  const i=prior.receipts.length
  check(!prior.pendingBatch&&!prior.extension&&sending.index===i&&i<publicActions.length&&
    typeof sending.group==='boolean','本轮钱包请求和部署进度不符')
  hash=hash?.trim().toLowerCase()||sending.hash
  check(isHexString(hash,32)&&(!sending.hash||sending.hash===hash)&&!prior.receipts.some(r=>same(r.hash,hash)),
    '原请求状态未知。在「继续本版部署」填入钱包里这次提交的交易哈希。不会自动重发。')
  const action=publicActions[i]
  const group=sending.group?atomicGroups.find(g=>g[0]===action):[action]
  check(group,'未知批次')
  const r=await provider.getTransactionReceipt(hash)
  check(r?.hash===hash&&r.status===1,'原交易还没有成功回执。请保留进度，等待确认后重新核对。')
  // This is an untrusted candidate. The caller must restorePrefix over every
  // receipt, including exact constructor, owner, creation input and effects.
  if(publicCreations[action]) {
    check(r.from===prior.deployer&&r.to===null&&isHexString(r.contractAddress,20),'创建交易与当前账户不符')
    prior.addresses={...prior.addresses,[action]:r.contractAddress}
  }
  prior.receipts=[...prior.receipts,...group.map(action=>({action,hash}))]
  return prior
}
