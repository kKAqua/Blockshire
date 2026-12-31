// Admin writes always use the connected wallet's normal preview and receipt checks.
// No player grant, ephemeral key or signed request ever enters this module.
import {Contract, ZeroAddress, keccak256, getAddress, parseEther, formatEther} from 'ethers'

export const gameSessionAbi=[
  'event PolicyChanged(uint256 indexed revision,uint256 maxDuration,uint256 maxSeed,uint256 maxItems,uint256 maxActions,uint256 permissions)',
  'function owner() view returns(address)',
  'function modules(uint256) view returns(address)',
  'function policy() view returns(uint256,uint256,uint256,uint256,uint256,uint256)',
  'function setPolicy(uint256,uint256,uint256,uint256,uint256,uint256)',
  'function epoch(address) view returns(uint256)',
  'function usage(bytes32) view returns(uint256,uint256,uint256,uint256)'
]
const roles=['Homestead','Workshop','Wildlife','Habitat','VillageEconomy','NpcBoard','MonetaryPolicy','WishingPool','OfficialStore']
export const defaultPolicy=Object.freeze([86400n,parseEther('100'),500n,500n,127n,1n])
export const permissions=[
  [1,'农田与打水'],[2,'牧场照料与宠物跟随'],[4,'进食、睡眠与酿造'],[8,'接取委托与浇水任务'],
  [16,'SEED 消费与秘境侦察'],[32,'许愿捐赠'],[64,'物资交付与材料加工']
]
const fields=['最长时限 · 现实秒','消费上限 · SEED','材料消耗上限 · 份','操作上限 · 次','允许的权限','规则版本']
export const grantNames=mask=>permissions.filter(([bit])=>Number(mask)&bit).map(([,label])=>label).join('、')||'已暂停'
const seed=x=>formatEther(x).replace(/\.0$/,'')
const wallet=x=>{
  const address=getAddress(x)
  if(address===ZeroAddress)throw Error('不能使用零地址')
  return address
}

function validate(args){
  if(args.length!==6||args.some(v=>typeof v!=='bigint'||v<0n))throw Error('会话参数格式有误')
  const [seconds,limit,items,actions,mask]=args
  if(seconds<1800n||seconds>86400n)throw Error('授权时长须为 1,800 至 86,400 秒')
  if(limit>parseEther('1000'))throw Error('消费上限不能超过 1,000 SEED')
  if(items<1n||items>10000n||actions<1n||actions>2000n)throw Error('材料须为 1 至 10,000 份，操作须为 1 至 2,000 次')
  if(mask>127n||(mask&32n)&&!(mask&16n))throw Error('请检查权限范围。允许许愿捐赠时须同时允许 SEED 消费')
  return args
}
export function policyArgs(values,mask,revision){
  const [s,n,i,a]=values
  if(![s,i,a].every(v=>/^\d{1,5}$/.test(v))||!/^\d{1,4}(\.\d{1,18})?$/.test(n))throw Error('请输入有效数值，只有 SEED 支持小数')
  return validate([BigInt(s),parseEther(n),BigInt(i),BigInt(a),BigInt(mask),revision])
}
export function policyRows([s,n,i,a,mask,revision]){
  return [s,seed(n),i,a,grantNames(mask),revision].map((v,index)=>[fields[index],String(v)])
}
export function policyChange(current,args){
  validate(args)
  if(args[5]!==current[5])throw Error('规则版本已变化，请刷新')
  const previous=policyRows(current)
  const diff=policyRows(args).flatMap(([key,v],i)=>v===previous[i][1]?[]:[[key,previous[i][1],v]])
  if(!diff.length)throw Error('规则未变化')
  return {target:'GameSessions',method:'setPolicy',args,diff,title:'调整游戏会话规则',
    impact:'提交成功后，所有玩家的现有会话立即失效。手动签名仍可用。'+
      (args[4]?'玩家需重新授权，实际权限和额度由本人选择。':'所有新会话将暂停。'),warning:true}
}
export function policyReadback(args,actual){
  const expected=args.with(5,args[5]+1n)
  if(!actual||actual.length!==6||expected.some((v,i)=>actual[i]!==v))throw Error('未读回本次会话规则，请核对交易收据和新版本')
  return actual
}

// Settings are pinned by the deployment build. Never accept a target or hash from a form.
export async function bindGateway({gateway,gatewayHash},addresses,provider,at,Reader=Contract){
  if(!gateway&&!gatewayHash)return null
  const address=wallet(gateway)
  const code=await provider.getCode(address,at.blockTag)
  if(code==='0x'||keccak256(code)!==gatewayHash)throw Error('会话合约代码与发布记录不符')
  const contract=new Reader(address,gameSessionAbi,provider)
  const [owner,values,...links]=await Promise.all([
    contract.owner(at),contract.policy(at),...roles.map((_,i)=>contract.modules(i,at))
  ])
  if(roles.some((name,i)=>!addresses[name]||wallet(addresses[name])!==wallet(links[i])))throw Error('会话合约与本轮次不符')
  return {contract,owner:wallet(owner),policy:validate(Array.from(values))}
}

// A usage record alone proves neither which player owns it nor whether it is still active.
export async function inspectSession(contract,at,player,id){
  if(Boolean(player)===Boolean(id))throw Error('请仅填写钱包地址或授权摘要中的一项')
  if(player){
    player=wallet(player)
    return {player,epoch:await contract.epoch(player,at)}
  }
  if(!/^0x[a-fA-F0-9]{64}$/.test(id))throw Error('授权摘要应为 32 字节十六进制值')
  const [nonce,spent,items,actions]=await contract.usage(id,at)
  return {id,nonce,spent:seed(spent),items,actions}
}
