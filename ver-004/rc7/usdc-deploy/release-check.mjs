import { getAddress, ZeroAddress, sha256, toUtf8Bytes, parseEther } from '../ethers.min.js'
import { check, checkDeploymentTag, publicCreations, files, releaseTag, genesisInput, roundSpeed, fundingPlan, circleUSDC } from '../deploy-core.mjs?v=86b23dc66629b6cc-364c8938a513'
import { validatePlan } from '../model.mjs?v=86b23dc66629b6cc-364c8938a513'
import { unpack, checkUSDCProgress } from './wallet.mjs?v=86b23dc66629b6cc-364c8938a513'

export const actionLabels = {
  EstateFactory:'部署农场资产与地块工厂',
  FarmSupport:'部署农场管理与宠物属性支持合约',
  BalanceFactory:'部署规则工厂',
  RoundFactory:'部署游戏工厂并核对 USDC',
  RoundRandomness:'部署随机数适配器',
  Genesis:'部署 Genesis、SEED 和金库',
  prepareGenesis:'提交创世配置',
  finalizeGenesis:'确认配置并部署引擎',
  Homestead:'部署家园、农牧参数表与 NFT',
  Wildlife:'部署牧场与宠物',
  linkHomestead:'关联家园',
  linkWildlife:'关联牧场',
  bind:'授权随机数调用',
  Marketplace:'部署玩家市场、时钟和 NPC 委托板',
  MintController:'部署铸造与官方商城',
  bindEconomy:'绑定发行规则',
  configureRound:'绑定时钟和委托板',
  MonetaryPolicy:'部署财政和商品市场合约',
  bindMonetary:'绑定 SEED 发行权限',
  initializeMarket:'初始化 27 个商品池和 77,000 SEED',
  fund:'拨付随机数预算',
  'open USDC':'开放 USDC 激活（每次 1 USDC）'
}
export const extensionLabels = {
  Furniture:'部署家具集合',
  WishingPool:'部署许愿池并创建服装集合',
  bindWishingPool:'绑定许愿池、服装和家具集合'
}

function decodeExtensions(release,text){
  check(sha256(toUtf8Bytes(text)).slice(2)===release.extensionsSha256,'扩展合约摘要不符')
  const {schema,tag,buildSha256,abiSha256,artifacts}=JSON.parse(text)
  check(schema===1 && tag===releaseTag && buildSha256===release.buildSha256 &&
    abiSha256===release.abiSha256,'扩展合约与基础版本不符')
  const getters={Furniture:['game','houses'],WishingPool:['game','home','store','seed','wardrobe','furniture'],
    Apparel:['game','characters']}
  check(artifacts && Object.keys(artifacts).length===3,'扩展合约数量不符')
  for(const [name,methods] of Object.entries(getters)){
    const a=artifacts[name]
    const ctor=a?.abi?.find(f=>f.type==='constructor')
    check(ctor?.stateMutability==='nonpayable' && ctor.inputs.map(i=>i.type).join(',')==='address,address' &&
      methods.every(method=>a.abi.some(f=>f.type==='function' && f.name===method && f.inputs.length===0 &&
        f.outputs.length===1 && f.outputs[0].type==='address' && f.stateMutability==='view')),
      '扩展合约接口不符 '+name)
    const init=a.bytecode.object, runtime=a.deployedBytecode.object
    check([init,runtime].every(code=>/^0x(?:[0-9a-f]{2})+$/.test(code)) &&
      (init.length-2)/2+64<=49152 && (runtime.length-2)/2<=24576 &&
      Object.keys(a.deployedBytecode.immutableReferences).length===(name==='WishingPool'?5:0),
      '扩展合约代码不符 '+name)
  }
  return artifacts
}

// Resolve only the fixed public artifact names. Neither a user nor a downloaded
// configuration can supply URLs, target addresses, method names or transaction data.
export async function decodeKit(release, data, readArtifact) {
  check(release.tag===releaseTag && Object.keys(release.contracts).length===Object.keys(publicCreations).length,
    '构建版本或合约数量不符')
  check(release.usdc===circleUSDC,'部署包的 Base Sepolia USDC 地址不符')
  const expectedNames=[...Object.keys(files),'Wrapper']
  check(JSON.stringify(Object.keys(data.abi))===JSON.stringify(expectedNames),'接口列表不符')
  const abiText=JSON.stringify(data.abi,null,2)+'\n'
  check(sha256(toUtf8Bytes(abiText)).slice(2)===release.abiSha256,'接口文件与候选版本不符')
  const base=genesisInput(data.abi.GenesisPlan,data.plan,releaseTag)
  const original=genesisInput(data.abi.GenesisPlan,data.original,releaseTag)
  check(base.genesisDigest===release.genesisDigest && original.genesisDigest===release.originalDigest,
    '初始配置不符')
  const bytecode=Object.fromEntries(expectedNames.map(name=>[name,'0x']))
  await Promise.all(Object.entries(publicCreations).map(async ([name,[source,contract]])=>{
    const entry=release.contracts[name]
    check(entry?.source===source && entry.contract===contract,'合约来源不符 '+name)
    const text=await readArtifact(contract)
    check(sha256(toUtf8Bytes(text))===entry.sha256,'合约摘要不符 '+name)
    const a=JSON.parse(text)
    check(a.sourceName===source && a.contractName===contract && /^0x(?:[0-9a-f]{2})+$/.test(a.bytecode)
      && a.bytecode.length<=98306 && a.compiler.startsWith('0.8.30+') && a.evmVersion==='cancun'
      && a.viaIR===true && a.optimizer.enabled===true && a.optimizer.runs===1,'编译参数不符 '+name)
    bytecode[name]=a.bytecode
  }))
  const plan={...base,schema:1,chainId:84532,profile:'sepolia',tag:releaseTag,speed:1,
    randomness:'chainlink-v2.5-native',buildSha256:release.buildSha256,abiSha256:release.abiSha256,
    abiPath:releaseTag+'/abi.json',bytecode}
  const artifacts=unpack(plan,abiText)
  const extensions=decodeExtensions(release,await readArtifact('extensions'))
  return {plan,abiText,original:data.original,artifacts,extensions}
}
export function checkedDigest(kit, genesis){
  validatePlan(genesis,kit.plan.genesis)
  return genesisInput(kit.artifacts.GenesisPlan.abi,genesis,releaseTag).genesisDigest
}
export function bindPlan(kit, account, preset, speed) {
  check(roundSpeed(speed)===1, '本轮初始倍率为 1×，每个游戏日约 30 分钟')
  const deployer=getAddress(account)
  check(deployer!==ZeroAddress,'不能使用零地址')
  check(['dashboard','original','toolbox','resume'].includes(preset),'未知配置')
  const genesis=preset==='dashboard' ? kit.plan.genesis : kit[preset]
  const genesisDigest=checkedDigest(kit,genesis)
  return {...kit.plan,deployer,speed:roundSpeed(speed),genesis,genesisDigest}
}
export function checkPrior(m,plan,kit){
  checkDeploymentTag(m.tag)
  for(const k of ['schema','profile','chainId','tag','deployer','genesisDigest','speed','buildSha256','abiSha256','randomness'])check(m[k]===plan[k],'进度不匹配 · '+k)
  check(checkedDigest(kit,m.genesis)===plan.genesisDigest,'进度中的 Genesis 配置与原摘要不符')
  if(!(m.sending?.index===0&&m.sending.group===false&&m.receipts?.length===0))checkUSDCProgress(m)
  check(BigInt(m.budgetWei)<=parseEther('0.01'),'随机数预算超过上限')
  fundingPlan(BigInt(m.budgetWei),BigInt(m.maxFeeWei))
  return m
}
export function fees(budget,cap){
  const total=parseEther(budget),single=parseEther(cap)
  check(total>0n && total<=parseEther('0.01') && single>0n && single<=total,'单次上限应为正数且不高于预算，预算最多 0.01 测试 ETH。')
  return {total,single,...fundingPlan(total,single)}
}
