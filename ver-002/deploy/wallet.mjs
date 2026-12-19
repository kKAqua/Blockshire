import {BrowserProvider, Contract, getAddress, hexlify, parseEther, randomBytes, sha256, toUtf8Bytes} from '../ethers.min.js'
import {check, checkSpeed, deployContracts, network, wrapper, restorePrefix, publicActions} from '../deploy-core.mjs'

export const actions = publicActions
const destinations = {prepareGenesis:'GenesisPlan',finalizeGenesis:'Genesis',bindEconomy:'AttributeRegistry',linkHomestead:'Genesis',linkWildlife:'Homestead', bind:'RoundRandomness', configureRound:'Genesis',fund:'RoundRandomness',
  'open MockUSDC':'Genesis','open MockUSDT':'Genesis'}
const digest = text => sha256(toUtf8Bytes(text)).slice(2)

// Approximate L2 gas, in thousands, with room for execution above code and storage costs.
// On recovery, only include the transactions still awaiting signatures.
const gasThousands = {
  RoundFactory:8500,RoundRandomness:10000,MockUSDC:1000,MockUSDT:1000,Genesis:16500,
  prepareGenesis:2000,finalizeGenesis:10000,Homestead:13500,linkHomestead:250,Wildlife:13000,
  linkWildlife:250,bind:250,Marketplace:2000,MintController:16500,bindEconomy:750,
  RoundPolicy:500,NpcBoard:3000,configureRound:250,fund:250,'open MockUSDC':250,'open MockUSDT':250
}
export function remainingGas(confirmed) {
  return actions.slice(confirmed).reduce((gas,name)=>gas+BigInt(gasThousands[name])*1000n,0n)
}

export function unpack(plan, abiText) {
  check(plan.schema === 1 && plan.chainId === 84532 && plan.profile === 'sepolia', 'Wrong package network')
  checkSpeed(plan)
  check(plan.abiSha256 === digest(abiText), 'ABI file checksum mismatch')
  check(plan.buildSha256 === digest(JSON.stringify(Object.entries(plan.bytecode))), 'Bytecode checksum mismatch')
  const abi = JSON.parse(abiText)
  return Object.fromEntries(Object.entries(plan.bytecode).map(([k,object]) => [k,{abi:abi[k],bytecode:{object}}]))
}

export async function identity(wallet, deployer) {
  check(Number(await wallet.request({method:'eth_chainId'})) === 84532, '请在钱包中切换到 Base Sepolia (84532)')
  const [account] = await wallet.request({method:'eth_accounts'})
  check(account && getAddress(account) === deployer, '请在钱包中选择指定的部署地址')
}

export function guardedWallet(wallet, m, beforeSend) {
  return {async request({method,params}) {
    if (method === 'eth_sendTransaction') {
      const [tx] = params
      const action = actions[m.receipts.length]
      check(action && getAddress(tx.from) === m.deployer, 'Unknown sender or transaction')
      const target = destinations[action]
      check(target ? tx.to && getAddress(tx.to) === m.addresses[target] : !tx.to, 'Unexpected destination')
      const funding = action === 'fund'
      check(BigInt(tx.value || 0) === (funding ? BigInt(m.budgetWei) : 0n), 'Unexpected transfer amount')
      check(funding ? !tx.data || tx.data === '0x' : tx.data?.length > 2, 'Unexpected transaction data')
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
    const vrf = new Contract(wrapper,
      ['function estimateRequestPriceNative(uint32,uint32,uint256) view returns(uint256)'],provider)
    const price = BigInt(await provider.send('eth_gasPrice',[]))
    const word = await vrf.estimateRequestPriceNative(2250000,1,price)
    const balance = await provider.getBalance(m.deployer)
    // Base L1 data charges are variable and excluded.
    const indicativeGas = price * remainingGas(m.receipts.length)
    return {balance,word,price,indicativeGas}
  }
  let reviewed=false
  return {m,provider,quote,async review(artifacts,prior) {
    check(!m.receipts.length,'Session already in use')
    await identity(wallet,m.deployer)
    if(checkpoint) {
      check(prior.roundId===checkpoint.roundId && prior.budgetWei===checkpoint.budgetWei &&
        prior.maxFeeWei===checkpoint.maxFeeWei && checkpoint.receipts.every((r,i)=>r.hash===prior.receipts[i]?.hash),
        '进度与恢复包不一致，请先核对交易。')
    }
    const live=await restorePrefix(provider,artifacts,meta,prior,hooks.onCheck)
    Object.assign(m,live)
    reviewed=true
    return m
  },async resume(artifacts) {
    check(reviewed && m.receipts.length>=10 && m.receipts.length<actions.length,'Verify progress before resuming')
    reviewed=false
    check(BigInt(m.budgetWei)<=parseEther('0.01'),'Invalid relay budget')
    await identity(wallet,m.deployer)
    const signer=await provider.getSigner(m.deployer)
    return deployContracts(signer,artifacts,m,{save:hooks.save,verifiedResume:true})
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
    const signer = await provider.getSigner(m.deployer)
    return deployContracts(signer,artifacts,m,{save:hooks.save})
  }}
}

