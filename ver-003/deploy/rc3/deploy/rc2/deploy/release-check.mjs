import { getAddress, ZeroAddress, sha256, parseEther } from '../ethers.min.js'
import { check, checkDeploymentTag, releaseTag, genesisInput, roundSpeed, fundingPlan, publicActions } from '../deploy-core.mjs'
import { validatePlan } from '../model.mjs'
import { unpack } from './wallet.mjs'

export async function decodeKit(release, parts) {
  check(parts.length === release.chunks,'部署文件数量不符')
  const bytes = Uint8Array.from(atob(parts.join('')),c=>c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw = new Uint8Array(await new Response(stream).arrayBuffer())
  check(sha256(raw)===release.sha256,'部署文件校验失败，请刷新')
  const kit = JSON.parse(new TextDecoder().decode(raw))
  const {plan,abiText}=kit
  check(plan.buildSha256===release.buildSha256 && plan.abiSha256===release.abiSha256 &&
    plan.tag===releaseTag && plan.speed===10 && plan.randomness==='chainlink-v2.5-native' && !plan.deployer,'发布信息不符')
  const artifacts=unpack(plan,abiText)
  check(genesisInput(artifacts.GenesisPlan.abi,plan.genesis).genesisDigest===plan.genesisDigest,'初始配置摘要不符')
  return {...kit,artifacts}
}
export function checkedDigest(kit, genesis){
  validatePlan(genesis,kit.plan.genesis)
  return genesisInput(kit.artifacts.GenesisPlan.abi,genesis).genesisDigest
}
export function bindPlan(kit, account, preset, speed) {
  check(roundSpeed(speed)===10, '本轮锁定 10×，每个游戏日约 3 分钟')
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
  check(Array.isArray(m.receipts) && m.receipts.length>=1 && m.receipts.length<=publicActions.length &&
    m.receipts.every((r,i)=>r.action===publicActions[i] && /^0x[0-9a-f]{64}$/.test(r.hash)), '交易进度格式有误')
  check(BigInt(m.budgetWei)<=parseEther('0.01'),'随机数预算超过上限')
  fundingPlan(BigInt(m.budgetWei),BigInt(m.maxFeeWei))
  return m
}
export function fees(budget,cap){
  const total=parseEther(budget),single=parseEther(cap)
  check(total>0n && total<=parseEther('0.01') && single>0n && single<=total,'单次上限应为正数且不高于预算，预算最多 0.01 测试 ETH。')
  return {total,single,...fundingPlan(total,single)}
}
