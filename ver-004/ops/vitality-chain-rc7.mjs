import {Interface, ZeroAddress, getAddress, getCreateAddress, keccak256} from './ethers.min.js'
import {villageAbi, vitalityArgs} from './fiscal.mjs?v=79cc90090156'
import {validateCode} from './token-rc7.mjs?v=79cc90090156'
import {prepareTransport} from './token-transport.mjs?v=79cc90090156'
export {manifest as readVitalityRound} from './quest-rc7.mjs?v=79cc90090156'

const chainId=84532
const abi=new Interface([
  'function owner() view returns(address)',
  'function village() view returns(address)',
  ...villageAbi,
])
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])

// RC7 pins the policy bytecode. Its first CREATE deploys the immutable village
// ledger, which is not a separate entry in the players' deployment manifest.
export async function snapshotVitality(m,send,block){
  check(m?.chainId===chainId&&m.tag==='ver-004-rc7','RC7 轮次不匹配')
  check(BigInt(await send('eth_chainId'))===BigInt(chainId),'请切换至 Base Sepolia')
  block??=await send('eth_blockNumber')
  const policy=getAddress(m.addresses.MonetaryPolicy)
  const read=async(to,name)=>abi.decodeFunctionResult(name,
    await send('eth_call',[{to,data:abi.encodeFunctionData(name)},block]))
  const [,[owner],[village]]=await Promise.all([
    validateCode(send,m,block,['MonetaryPolicy']),read(policy,'owner'),read(policy,'village')
  ])
  check(owner!==ZeroAddress,'本轮没有可用的经济管理员')
  check(village===getCreateAddress({from:policy,nonce:1}),'RC7 村庄经济合约来源不符')
  const [code,[parent],[raw,revision]]=await Promise.all([
    send('eth_getCode',[village,block]),read(village,'policy'),read(village,'vitalityRules')
  ])
  check(code!=='0x'&&parent===policy,'RC7 村庄经济合约绑定不符')
  check(revision>0n,'人物状态版本无效，请刷新')
  const [values]=vitalityArgs(raw,revision)
  return {block,owner,village,villageHash:keccak256(code),values,revision}
}

export async function prepareVitality(m,provider,prior,next,signal){
  const {owner,village:to,villageHash,revision}=prior
  const [old]=vitalityArgs(prior.values,revision)
  const args=vitalityArgs(next,revision)
  check(!equal(old,args[0]),'人物状态参数未变化，无需签名')
  const data=abi.encodeFunctionData('setVitalityRules',args)
  const event=abi.encodeEventLog(abi.getEvent('VitalityChanged'),[revision+1n])
  const send=(method,params=[])=>provider.request({method,params})
  const sameLedger=s=>s.village===to&&s.villageHash===villageHash
  const step={to,data,
    matches:log=>log.address?.toLowerCase()===to.toLowerCase()&&log.topics?.length===1&&
      log.topics[0]?.toLowerCase()===event.topics[0]&&log.data?.toLowerCase()===event.data,
    async verify(receipt){
      const view=await snapshotVitality(m,send,receipt.blockNumber)
      check(sameLedger(view)&&view.revision===revision+1n&&equal(view.values,args[0]),
        '交易已提交，但人物状态版本或参数回读不符')
    }}
  return prepareTransport({provider,chainId,owner,signal,steps:[step],authority:'MonetaryPolicy',async recheck(){
    const live=await snapshotVitality(m,send)
    check(sameLedger(live)&&live.owner===owner&&live.revision===revision&&equal(live.values,old),
      '合约、管理员或人物状态参数已变化，请刷新')
    const result=await send('eth_call',[{to,from:owner,data},'latest'])
    check(result==='0x','模拟结果异常，请刷新后再试')
  }})
}
