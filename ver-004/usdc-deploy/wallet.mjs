import {BrowserProvider, Contract, Interface, getAddress, hexlify, parseEther, randomBytes, sha256, toUtf8Bytes, toQuantity} from '../ops/ethers.min.js'
import {check, checkCircleUSDC, circleUSDC, checkDeploymentTag, checkReleaseInterface, checkSpeed, deployContracts,
  network, wrapper, restorePrefix, publicActions, atomicGroups, creationGasCeiling, files, validateGroups} from '../ops/deploy-core.mjs?v=45653ac013b6d3d2-a556c24ea8d0'

export const actions = publicActions
const destinations = {prepareGenesis:'GenesisPlan',finalizeGenesis:'Genesis',bindEconomy:'AttributeRegistry',linkHomestead:'Genesis',linkWildlife:'Homestead', bind:'RoundRandomness', configureRound:'Genesis',bindMonetary:'Seed',initializeMarket:'MonetaryPolicy',fund:'RoundRandomness',
  'open USDC':'Genesis'}
const openingData = new Interface(['function setPrice(address,uint256)'])
  .encodeFunctionData('setPrice',[circleUSDC,1_000_000n])
const digest = text => sha256(toUtf8Bytes(text)).slice(2)

// Approximate L2 gas, in thousands, with room for execution above code and storage costs.
// On recovery, only include the transactions still awaiting signatures.
const gasThousands = {
  EstateFactory:6500,FarmSupport:9500,BalanceFactory:10500,RoundFactory:11000,RoundRandomness:11000,Genesis:16500,
  prepareGenesis:2000,finalizeGenesis:10000,Homestead:15000,linkHomestead:10500,Wildlife:15500,
  linkWildlife:250,bind:250,Marketplace:12000,MintController:15000,bindEconomy:3500,
  configureRound:250,MonetaryPolicy:6500,bindMonetary:250,initializeMarket:7500,fund:250,'open USDC':250
}
export function remainingGas(confirmed) {
  const units=actions.slice(confirmed).reduce((gas,name)=>gas+BigInt(gasThousands[name])*1000n,0n)
  // Only the balance preview uses this margin. Never increase a signed limit or a payment.
  return units*115n/100n
}

// An interruption can leave only the creation hash before RoundFactory.usdc()
// was read. restorePrefix reconstructs that address from the confirmed receipt.
export function checkUSDCProgress(m) {
  const {addresses,receipts}=m
  check(Array.isArray(receipts) && receipts.length>=1 && receipts.length<=actions.length,
    'Recovery requires 1–'+actions.length+' deployment records')
  validateGroups(receipts)
  const known=k=>k==='Wrapper' || Object.hasOwn(files,k)
  check(addresses && Object.keys(addresses).every(known) && Object.keys(m.codeHashes||{}).every(known),
    '仅可恢复本版 USDC 轮次，请使用原部署包核对旧记录。')
  if(Object.hasOwn(addresses,'USDC') || receipts.length>actions.indexOf('RoundFactory')+1)
    check(addresses.USDC===circleUSDC,'Unexpected USDC address')
}

export function unpack(plan, abiText) {
  check(plan.schema === 1 && plan.chainId === 84532 && plan.profile === 'sepolia', 'Wrong package network')
  checkDeploymentTag(plan.tag)
  checkSpeed(plan)
  check(plan.abiSha256 === digest(abiText), 'ABI file checksum mismatch')
  check(plan.buildSha256 === digest(JSON.stringify(Object.entries(plan.bytecode))), 'Bytecode checksum mismatch')
  const abi = JSON.parse(abiText)
  checkReleaseInterface(plan.tag,abi)
  check(plan.bytecode.USDC==='0x','USDC must be an external token')
  if(plan.checkpoint)checkUSDCProgress(plan.checkpoint)
  return Object.fromEntries(Object.entries(plan.bytecode).map(([k,object]) => [k,{abi:abi[k],bytecode:{object}}]))
}

export async function identity(wallet, deployer) {
  check(Number(await wallet.request({method:'eth_chainId'})) === 84532, '请在钱包中切换到 Base Sepolia (84532)')
  const [account] = await wallet.request({method:'eth_accounts'})
  check(account && getAddress(account) === deployer, '请在钱包中选择指定的部署地址')
}

function checkTarget(m,action,tx) {
  const target=destinations[action]
  check(target ? tx.to && getAddress(tx.to)===m.addresses[target] : !tx.to,'Unexpected destination')
  const funding=action==='fund'
  check(BigInt(tx.value||0)===(funding ? BigInt(m.budgetWei) : 0n),'Unexpected transfer amount')
  check(funding ? !tx.data || tx.data==='0x' : tx.data?.length>2,'Unexpected transaction data')
  if(action==='bindMonetary'||action==='initializeMarket'){
    const expected=action==='bindMonetary'
      ? new Interface(['function bindMonetary(address)']).encodeFunctionData('bindMonetary',[m.addresses.MonetaryPolicy])
      : new Interface(['function initialize()']).encodeFunctionData('initialize')
    check(tx.data===expected,'Unexpected monetary call')
  }
  if(action==='open USDC') {
    check(m.addresses.USDC===circleUSDC,'Unexpected USDC address')
    check(tx.data===openingData,'Unexpected USDC call')
  }
}

// Never ask a wallet to upgrade or switch the deployment account. Atomic
// support must already be enabled on that address for this exact network.
export async function supportsAtomic(wallet,deployer) {
  let timer
  try {
    const caps=await Promise.race([
      wallet.request({method:'wallet_getCapabilities',params:[deployer,['0x14a34']]}),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5000)})
    ])
    return caps?.['0x14a34']?.atomic?.status==='supported'
  } catch {return false}
  finally {clearTimeout(timer)}
}
const groupAt=n=>atomicGroups.find(g=>g[0]===actions[n])
const validId=id=>typeof id==='string' && /^0x[0-9a-fA-F]{2,1024}$/.test(id)
export async function batchHash(wallet,id,interval=1800,recoveryProvider=null) {
  check(validId(id),'钱包批次编号无效，请核对交易历史。')
  const deadline=Date.now()+180000
  do {
    const result=await wallet.request({method:'wallet_getCallsStatus',params:[id]})
    check(result?.id===id && Number(result.chainId)===84532,'批次编号或网络不符。')
    if (result.status===200) {
      const tx=result.receipts?.[0]
      check(result.atomic===true && result.receipts?.length===1 &&
        Number(tx.status)===1 && /^0x[0-9a-f]{64}$/.test(tx.transactionHash),'批次未按约定一次完成，请核对钱包。')
      return tx.transactionHash
    }
    // An explicit new review may leave a failed, all-or-nothing batch behind.
    // An unknown result, pending request or partial success is never retried.
    if(recoveryProvider) {
      if(result.status===400 && (!result.receipts || result.receipts.length===0)) return null
      if(result.status===500 && result.atomic===true && result.receipts?.length===1) {
        const tx=result.receipts[0]
        if(Number(tx.status)===0 && /^0x[0-9a-f]{64}$/.test(tx.transactionHash)) {
          const mined=await recoveryProvider.getTransactionReceipt(tx.transactionHash)
          if(mined?.status===0 && await recoveryProvider.getBlockNumber()>mined.blockNumber) return null
        }
      }
    }
    check(result.status===100,'批次未成功，请先核对钱包记录。不会自动重发。')
    await new Promise(resolve=>setTimeout(resolve,interval))
  } while(Date.now()<deadline)
  throw Error('批次仍在等待确认，请保存进度后重新核对。')
}
export async function submitBatch(wallet,m,group,requests,hooks) {
  const expected=groupAt(m.receipts.length)
  check(!m.pendingBatch && expected && expected.length===requests.length && expected.length===group.length &&
    expected.every((action,i)=>action===group[i]),'Unexpected atomic batch')
  const calls=requests.map((tx,i)=>{
    checkTarget(m,group[i],tx)
    // The relay receives native ETH with no calldata. MetaMask rejects an
    // explicit empty hex string for wallet_sendCalls. Never pad it with a byte.
    const call={to:tx.to,value:toQuantity(tx.value || 0)}
    if(group[i]!=='fund')call.data=tx.data
    return call
  })
  await identity(wallet,m.deployer)
  hooks.beforeSend?.(group[0],{calls})
  const result=await wallet.request({method:'wallet_sendCalls',params:[{
    version:'2.0.0',chainId:'0x14a34',from:m.deployer,atomicRequired:true,calls
  }]})
  check(validId(result?.id),'钱包未返回批次编号，请先核对交易历史。')
  m.pendingBatch=result.id
  hooks.save(m)
  return batchHash(wallet,result.id,hooks.interval)
}

export function guardedWallet(wallet, m, beforeSend) {
  return {async request({method,params}) {
    if (method === 'eth_sendTransaction') {
      const [tx] = params
      const action = actions[m.receipts.length]
      check(action && getAddress(tx.from) === m.deployer, 'Unknown sender or transaction')
      checkTarget(m,action,tx)
      if(tx.gas!==undefined) check(BigInt(tx.gas)>0n && BigInt(tx.gas)<=creationGasCeiling,'Gas limit out of range')
      check(!tx.chainId || Number(tx.chainId) === 84532, 'Wrong transaction chain')
      await identity(wallet,m.deployer)
      beforeSend?.(action,tx)
      return wallet.request({method,params:[{...tx,chainId:'0x14a34'}]})
    }
    check(['eth_accounts','eth_chainId','eth_blockNumber','eth_getCode','eth_getBalance',
      'eth_feeHistory','eth_maxPriorityFeePerGas','eth_gasPrice','eth_call','eth_estimateGas',
      'eth_getTransactionCount','eth_getTransactionByHash','eth_getTransactionReceipt',
      'eth_getBlockByNumber','eth_getBlockByHash'].includes(method), 'Unsupported wallet method ' + method)
    return wallet.request({method,params})
  }}
}

export function session(wallet, plan, hooks = {}) {
  checkDeploymentTag(plan.tag)
  checkSpeed(plan)
  const {bytecode, checkpoint, ...meta} = plan
  const m = {...meta, created:new Date().toISOString(), roundId:hexlify(randomBytes(32)),
    addresses:{},receipts:[]}
  check(m.chainId === 84532 && m.profile === 'sepolia', 'Base Sepolia only')
  const provider = new BrowserProvider(guardedWallet(wallet,m,hooks.beforeSend),84532,
    {cacheTimeout:-1,pollingInterval:hooks.interval || 1800})
  const quote = async () => {
    await identity(wallet,m.deployer)
    await network(provider,'sepolia')
    await checkCircleUSDC(provider)
    const vrf = new Contract(wrapper,
      ['function estimateRequestPriceNative(uint32,uint32,uint256) view returns(uint256)'],provider)
    const price = BigInt(await provider.send('eth_gasPrice',[]))
    const word = await vrf.estimateRequestPriceNative(2250000,1,price)
    const balance = await provider.getBalance(m.deployer)
    // Base L1 data charges are variable and excluded.
    const indicativeGas = price * remainingGas(m.receipts.length)
    return {balance,word,price,indicativeGas}
  }
  const execute=async(artifacts,verifiedResume=false)=>{
    if(hooks.atomic) check(await supportsAtomic(wallet,m.deployer),'钱包未开启原子批量，请取消勾选后重新预检。')
    const signer=await provider.getSigner(m.deployer)
    const batch=hooks.atomic ? (group,calls)=>submitBatch(wallet,m,group,calls,hooks) : null
    return deployContracts(signer,artifacts,m,{save:hooks.save,verifiedResume,batch})
  }
  let reviewed=false
  return {m,provider,quote,async review(artifacts,prior) {
    checkDeploymentTag(prior.tag)
    check(!m.receipts.length,'Session already in use')
    checkUSDCProgress(prior)
    await identity(wallet,m.deployer)
    if(checkpoint) {
      check(prior.roundId===checkpoint.roundId && prior.budgetWei===checkpoint.budgetWei &&
        prior.maxFeeWei===checkpoint.maxFeeWei && checkpoint.receipts.every((r,i)=>r.hash===prior.receipts[i]?.hash),
        '进度与恢复包不一致，请先核对交易。')
    }
    if(prior.pendingBatch!==undefined) {
      const group=groupAt(prior.receipts.length)
      check(group,'批次与部署进度不符。')
      const hash=await batchHash(wallet,prior.pendingBatch,hooks.interval,provider)
      if(hash) prior={...prior,receipts:[...prior.receipts,...group.map(action=>({action,hash}))]}
    }
    const live=await restorePrefix(provider,artifacts,meta,prior,hooks.onCheck)
    Object.assign(m,live)
    reviewed=true
    return m
  },async resume(artifacts) {
    check(reviewed && m.receipts.length>=1 && m.receipts.length<actions.length,'Verify progress before resuming')
    reviewed=false
    check(BigInt(m.budgetWei)<=parseEther('0.01'),'Invalid relay budget')
    await identity(wallet,m.deployer)
    return execute(artifacts,true)
  },async deploy(artifacts,budgetETH,capETH) {
    check(!checkpoint,'Recovery package cannot start another round')
    check(!m.receipts.length, 'Round already started')
    const budget = parseEther(budgetETH), cap = parseEther(capETH)
    check(budget >= cap && cap > 0n && budget <= parseEther('0.01'), '预算需为正且最多 0.01 测试 ETH，单次限额不能超过总预算')
    const q = await quote()
    check(q.word <= cap, '随机数报价高于单次上限')
    check(q.balance > budget + q.indicativeGas, '测试 ETH 不足以覆盖本轮预算与估计 Gas')
    m.budgetWei = budget.toString()
    m.maxFeeWei = cap.toString()
    return execute(artifacts)
  }}
}

