// Read-only reconciliation of the final extension hash only. The caller constructs
// expectedTx from verified addresses and then validates the entire resulting prefix.
import { getCreateAddress, isHexString } from '../ops/ethers.min.js'
import { check, publicActions, releaseTag } from '../ops/deploy-core.mjs?v=c00495a95b7447d0-5f6ad596551a'

const actions=['Furniture','WishingPool','bindWishingPool']
const chain=async provider=>check(Number(await provider.send('eth_chainId',[]))===84532,'请连接 Base Sepolia')
const index=n=>Number.isSafeInteger(n) && n>=0
async function canonical(provider,r,hash) {
  check(r?.hash===hash && index(r.blockNumber) && r.blockNumber>0 && isHexString(r.blockHash,32) &&
    index(r.index),'交易回执缺失或区块位置不符，请先核对原交易。')
  const b=await provider.getBlock(r.blockNumber)
  check(b?.number===r.blockNumber && b.hash===r.blockHash && b.transactions[r.index]===hash,
    '交易不在当前链上，请检查钱包记录。')
}

export async function recoverReceipt(provider,m,rows,actionHash,expectedTx) {
  check(m.tag===releaseTag && m.profile==='sepolia' && m.chainId===84532 &&
    m.receipts.length===publicActions.length && Array.isArray(rows) && rows.length>=1 && rows.length<=actions.length &&
    rows.every((r,i)=>r?.action===actions[i] && isHexString(r.hash,32)),'请核验本轮基础交易和扩展顺序。')
  const last=rows.at(-1), old=last.hash.toLowerCase(), prefix=rows.slice(0,-1)
  check(actionHash==null || actionHash==='' || isHexString(actionHash,32),'请填写有效的交易哈希。')
  const hash=actionHash?.toLowerCase() || old, replace=hash!==old
  const to=expectedTx.to??null
  check(to===(rows.length===3?m.addresses.Genesis:null) && isHexString(expectedTx.data,true) &&
    expectedTx.data!=='0x','预期交易不符。')
  const prior=[...m.receipts,...prefix]
  const used=new Set(prior.map(r=>r.hash.toLowerCase()))
  check(!used.has(old) && !used.has(hash),'交易已用于其他步骤。')
  const sameIntent=tx=>tx.to===to && tx.data===expectedTx.data
  const valid=(tx,key)=>tx?.hash===key && tx.chainId===84532n && tx.from===m.deployer &&
    tx.value===0n && index(tx.nonce)

  await chain(provider)
  let original
  if(replace) {
    check(last.block===undefined && last.blockHash===undefined &&
      !(await provider.getTransactionReceipt(old)),'原交易已有回执或确认记录，禁止替换。')
    original=await provider.getTransaction(old)
    if(original)check(valid(original,old) && sameIntent(original) &&
      original.blockNumber==null && original.blockHash==null,'原交易与本步骤不符或已经上链。')
  }
  const prev=prior.at(-1)
  const [tx,r,before,tip]=await Promise.all([provider.getTransaction(hash),provider.getTransactionReceipt(hash),
    provider.getTransactionReceipt(prev.hash),provider.getBlockNumber()])
  check(valid(tx,hash) && r && r.from===m.deployer && r.to===tx.to && r.blockHash===tx.blockHash &&
    r.blockNumber===tx.blockNumber && (r.status===0 || r.status===1),
    '未查到匹配的链上交易，请核对哈希、账户、金额与网络，切勿重发。')
  if(original)check(original.nonce===tx.nonce,'替换交易的 nonce 与原交易不同。')
  const cancelled=!!original && tx.to===m.deployer && tx.data==='0x' && r.status===1
  check(sameIntent(tx) || cancelled,'交易目标或调用数据与本步骤不符。')
  check(!replace || r.status===1,'替换哈希必须对应成功的链上交易。')
  check(index(tip) && tip>r.blockNumber,'请等待交易至少两次确认后再核验。')
  await canonical(provider,before,prev.hash)
  check(before.status===1 && (prev.block===undefined || before.blockNumber===prev.block) &&
    (prev.blockHash===undefined || before.blockHash===prev.blockHash) &&
    (r.blockNumber>before.blockNumber || (r.blockNumber===before.blockNumber && r.index>before.index)),
    '交易顺序或上一步回执不符。')
  if(prefix.length) {
    const previous=await provider.getTransaction(prev.hash)
    check(valid(previous,prev.hash) && previous.blockHash===before.blockHash && previous.nonce<tx.nonce,
      '扩展交易 nonce 顺序不符。')
  }
  check((last.block===undefined || last.block===r.blockNumber) &&
    (last.blockHash===undefined || last.blockHash===r.blockHash),'原进度与当前链上记录不符。')
  const failed=r.status===0 || cancelled
  if(failed) {
    // An unknown hash, an unconfirmed failure or an unrelated self-transfer
    // must never release the next wallet request.
    const final=await provider.getBlock('finalized')
    check(index(final?.number) && final.number>=r.blockNumber && isHexString(final.hash,32) &&
      (await provider.getBlock(final.number))?.hash===final.hash,
      '请等待失败或取消交易最终确认，再检查已有连接。')
  } else {
    check(r.contractAddress===(to===null?getCreateAddress(tx):null),'合约创建地址与本步骤不符。')
  }
  if(replace)check(!(await provider.getTransactionReceipt(old)),'原交易已有回执，禁止替换。')
  await canonical(provider,r,hash)
  await chain(provider)
  if(failed)return {rows:prefix,failed:true}
  return {rows:[...prefix,{action:last.action,hash}]}
}
