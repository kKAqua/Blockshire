// A separate journal keeps the original 22-receipt manifest byte-compatible.
// Only transaction hashes and their order can be imported. Every address used
// for a signature is derived again from the verified base or on-chain receipts.
import { ContractFactory, Interface, getAddress, getCreateAddress, isHexString, keccak256, toQuantity } from '../ops/ethers.min.js'
import { check, estimateCreation, publicActions } from '../ops/deploy-core.mjs?v=c00495a95b7447d0-5f6ad596551a'
import { verifyEmptyLinks, verifyExtension } from './verify-extension.mjs?v=c00495a95b7447d0-5f6ad596551a'
import { waitReceipt, waitFinal } from './receipt-watch.mjs?v=c00495a95b7447d0-5f6ad596551a'
import { recoverReceipt } from './recover-receipt.mjs?v=c00495a95b7447d0-5f6ad596551a'

export const extraActions=Object.freeze(['Furniture','WishingPool','bindWishingPool'])
const chainId='0x14a34'
export function extraGas(count) {
  return [6500000n,12000000n,500000n].slice(count).reduce((a,b)=>a+b,0n)*115n/100n
}
export function baseOnly(record) {
  const {extension,wishingPool,...base}=record
  return base
}
export const allReceipts=m=>[...(m?.receipts||[]),...(m?.extension?.receipts||[])]
export function readExtension(m,digest) {
  const extra=m.extension
  if(extra===undefined) {
    check(!Object.hasOwn(m,'wishingPool'),'请载入含三笔扩展回执的完整记录')
    return []
  }
  const rows=extra?.receipts
  check(m.receipts?.length===publicActions.length && !m.pendingBatch &&
    extra?.digest===digest && Array.isArray(rows) && rows.length<=extraActions.length &&
    rows.every((r,i)=>r?.action===extraActions[i] && isHexString(r.hash,32)) &&
    new Set(allReceipts(m).map(r=>r.hash.toLowerCase())).size===
      new Set(m.receipts.map(r=>r.hash.toLowerCase())).size+rows.length &&
    (!Object.hasOwn(m,'wishingPool') || rows.length===extraActions.length) &&
    (!Object.hasOwn(extra,'pending') || (rows.length<3 && extra.pending===extraActions[rows.length])),
    '扩展部署版本、步骤或交易不符。请使用同一轮次的最新记录。')
  return rows.map(({action,hash,block,blockHash})=>({action,hash:hash.toLowerCase(),block,blockHash}))
}

export function compatibleProgress(previous,imported) {
  const prior=allReceipts(previous),next=allReceipts(imported)
  return imported.roundId===previous.roundId &&
    (!previous.pendingBatch || imported.pendingBatch===previous.pendingBatch || next.length>prior.length) &&
    (!previous.extension?.pending || imported.extension?.pending===previous.extension.pending ||
      next.length>prior.length) && prior.every((r,i)=>r.hash===next[i]?.hash)
}

// A recovery link contains only a pair of public transaction hashes. Never
// accept addresses, transaction data or a new deployment from a recovery URL.
export function resumePair(fragment) {
  if(!fragment?.startsWith('#resume='))return null
  const hashes=fragment.slice(8).toLowerCase().split(',')
  check(hashes.length===2 && hashes.every(h=>isHexString(h,32)) && hashes[0]!==hashes[1],
    '恢复链接不完整。请使用原链接或导入最新进度。')
  return hashes
}

async function identity(wallet,m) {
  check(Number(await wallet.request({method:'eth_chainId'}))===84532,'请选择 Base Sepolia')
  const [who]=await wallet.request({method:'eth_accounts'})
  check(who && getAddress(who)===m.deployer,'请切回原部署钱包')
}

async function requestFor(m,abi,artifacts,action,previous) {
  const a=m.addresses
  if(action==='bindWishingPool') {
    const data=new Interface(abi.Genesis).encodeFunctionData('bindWishingPool',[previous.pool])
    return {to:a.Genesis,data}
  }
  const artifact=artifacts[action]
  const factory=new ContractFactory(artifact.abi,artifact.bytecode.object)
  const args=action==='Furniture'?[a.Houses,a.Genesis]:[a.Genesis,previous.furniture]
  return factory.getDeployTransaction(...args)
}

function guard(ctx) {
  ctx.unchanged()
  check(!ctx.paused?.() && !ctx.signal?.aborted,'核验已暂停，已保存的交易不会重发。')
}

// Bound a group of read-only checks. No sign, broadcast or journal write can
// happen inside the timer. Late replies cannot advance a discarded operation.
async function boundedRead(ctx,read) {
  guard(ctx)
  let timer,onAbort
  const limit=new Promise((_,reject)=>{
    onAbort=()=>reject(Error('已暂停核验。点击「检查已有连接」继续。'))
    ctx.signal?.addEventListener('abort',onAbort,{once:true})
    timer=setTimeout(()=>reject(Error('链上核验响应超时。请检查节点连接，保留原交易并重新核验。')),ctx.checkTimeoutMs??90000)
  })
  try {
    const result=await Promise.race([limit,Promise.resolve().then(read)])
    guard(ctx)
    return result
  } finally {
    clearTimeout(timer)
    ctx.signal?.removeEventListener('abort',onAbort)
  }
}
async function reconcile(ctx,base,rows,replacement) {
  const {provider,abi,artifacts}=ctx
  // These addresses are used only for read-only transaction comparison.
  // verifyExtension will independently derive them before any signing.
  const prior=rows.length>1?await provider.getTransactionReceipt(rows.at(-2).hash):null
  const expected=await requestFor(base,abi,artifacts,rows.at(-1).action,
    {furniture:prior?.contractAddress,pool:prior?.contractAddress})
  return recoverReceipt(provider,base,rows,replacement,expected)
}

async function verifySaved(ctx,base,rows) {
  const {provider,abi,artifacts,status}=ctx
  const n=publicActions.length+rows.length
  if(!rows.length) {
    await boundedRead(ctx,()=>verifyEmptyLinks(provider,base,abi))
    return null
  }
  const last=rows.at(-1)
  const mined=await waitReceipt(ctx,last,n)
  guard(ctx)
  if(mined.status===0)throw Object.assign(Error('第 '+n+' 项执行失败。用原账户点击「检查已有连接」核验失败回执，页面不会自动重试。'),{code:'REVERT_RECEIPT'})
  check(mined.status===1,'交易回执状态未确定，禁止重发。')
  ctx.onMined?.(n,mined)
  const final=rows.length>=2 ? await waitFinal(ctx,mined,n) : null
  guard(ctx)
  const prebindSafe=!!final?.prebindSafe
  check(!prebindSafe || (rows.length===2 && ctx.allowSafe?.()),'提前预演已取消，请重新核验。')
  status(rows.length===2?'核对三个合约及关联地址，正在模拟绑定…':'正在核验第 '+n+' 项交易、代码及关联地址…')
  const result=await boundedRead(ctx,()=>verifyExtension(provider,base,abi,artifacts,rows,{prebindSafe}))
  check(result.receipts.at(-1).blockHash===mined.blockHash,'等待期间回执区块发生变化，请重新核验。')
  return result
}

// Signing is possible only inside the page's deployment lock. Reconnecting
// always enters with readOnly=true, even if the last receipt was unconfirmed.
export async function runExtensions(ctx,record,readOnly=true) {
  const {provider,wallet,abi,artifacts,digest,save,review,unchanged,status}=ctx
  const base=baseOnly(record)
  check(base.profile==='sepolia' && base.chainId===84532 && base.receipts.length===publicActions.length &&
    base.receipts.every((r,i)=>r.action===publicActions[i] && r.block>0),'请核验前 22 项')
  const rows=readExtension(record,digest)
  const supplied=ctx.resumeHashes
  let hydrated=false
  if(supplied) {
    check(supplied.length===2 && supplied.every((hash,i)=>isHexString(hash,32) &&
      (!rows[i] || rows[i].hash===hash)),'恢复链接与已保存的交易不一致，已停止。')
    if(rows.length<2) {
      check(readOnly,'请先用原账户核验恢复链接。')
      while(rows.length<2)rows.push({action:extraActions[rows.length],hash:supplied[rows.length]})
      hydrated=true
    }
  }
  const pending=hydrated?undefined:record.extension?.pending
  if(pending) {
    check(readOnly && isHexString(ctx.recoverHash,32),'钱包请求结果未知，请在「继续本版部署」填入原交易哈希，核验前不会重发。')
    rows.push({action:pending,hash:ctx.recoverHash.toLowerCase()})
  }
  await identity(wallet,base)
  const audit=structuredClone(record.extension?.reconciled??[])
  check(Array.isArray(audit) && audit.every(x=>extraActions.includes(x?.action) &&
    isHexString(x.hash,32) && isHexString(x.checked,32) && typeof x.failed==='boolean'),'历史核验记录无效')
  let state,rollback=false
  async function recover(hash) {
    const old=rows.at(-1)
    const result=await boundedRead(ctx,()=>reconcile(ctx,base,rows,hash))
    rows.splice(0,rows.length,...result.rows)
    rollback=!!result.failed
    audit.push({action:old.action,hash:old.hash,checked:hash||old.hash,failed:rollback})
  }
  const replacement=ctx.recoverHash?.toLowerCase()
  let appended=hydrated
  if(!pending && !hydrated && readOnly && replacement && rows.at(-1)?.hash!==replacement){
    if(!rows.length || rows.at(-1).block) {
      // An old checkpoint can lack the next hash even though a transaction was
      // signed. Its full calldata, sender, effects and order must be replayed.
      check(rows.length<extraActions.length && isHexString(replacement,32) &&
        !allReceipts(record).some(r=>r.hash.toLowerCase()===replacement),'补录的交易哈希无效或已在进度中。')
      rows.push({action:extraActions[rows.length],hash:replacement})
      appended=true
    } else await recover(replacement)
  }
  try {
    state=await verifySaved(ctx,base,rows)
  } catch(e) {
    if(!readOnly || pending || appended || rollback || e.code!=='REVERT_RECEIPT')throw e
    await recover()
    state=await verifySaved(ctx,base,rows)
  }
  guard(ctx)
  function checkpoint(pending) {
    const extension={digest,receipts:rows.map(r=>({...r}))}
    if(audit.length)extension.reconciled=audit
    if(pending)extension.pending=pending
    const next={...base,extension}
    if(state && state.receipts.length===rows.length) {
      const {furniture,pool,apparel,blockTag,blockHash,codeHash}=state
      Object.assign(extension,{furniture,pool,apparel,blockTag,blockHash})
      if(state.prebindSafe)extension.prebindSafe=true
      if(rows.length===3) {
        next.wishingPool={address:pool,codeHash}
        extension.codeHashes={Furniture:keccak256(artifacts.Furniture.deployedBytecode.object),
          Apparel:keccak256(artifacts.Apparel.deployedBytecode.object),WishingPool:codeHash}
        extension.animalNFT=getCreateAddress({from:base.addresses.RoundPolicy,nonce:1})
      }
    }
    save(next)
    return next
  }
  for(;;) {
    if(state)rows.splice(0,rows.length,...state.receipts)
    unchanged()
    await identity(wallet,base)
    guard(ctx)
    const verified=checkpoint()
    if(rollback)throw Error('已核实原交易失败或取消，并保留之前成功的进度。请再次检查已有连接，确认后再签这一项。')
    if(readOnly || rows.length===extraActions.length)return verified
    const action=extraActions[rows.length]
    check(!supplied || action==='bindWishingPool','恢复链接仅允许最后一步绑定。')
    const request=await requestFor(base,abi,artifacts,action,state)
    status('正在预估第 '+(publicActions.length+rows.length+1)+' 项 Gas，尚未请求钱包签名。')
    const gas=await boundedRead(ctx,()=>estimateCreation(provider,request,base.deployer))
    const tx={from:base.deployer,chainId,gas:toQuantity(gas),value:'0x0',data:request.data}
    if(request.to)tx.to=request.to
    unchanged()
    check(await review(action,{...tx},state),'已停止。')
    await identity(wallet,base)
    if(action==='bindWishingPool'){
      check(!state.prebindSafe || ctx.allowSafe?.(),'提前预演已取消，请再检查已有连接。')
      const anchor=await boundedRead(ctx,()=>provider.getBlock(state.blockTag))
      check(anchor?.hash===state.blockHash,'预演区块发生变化，已停止签名。请重新核验。')
    }
    await boundedRead(ctx,()=>verifyEmptyLinks(provider,base,abi))
    await identity(wallet,base)
    guard(ctx)
    checkpoint(action)
    status('等待钱包确认第 '+(publicActions.length+rows.length+1)+' 项。')
    let hash
    try {
      hash=await wallet.request({method:'eth_sendTransaction',params:[tx]})
    } catch(error) {
      // A definite rejection is safe to re-review. Keep an ambiguous request
      // locked until its original transaction is reconciled.
      if(Number(error.code)===4001 || error.code==='ACTION_REJECTED')checkpoint()
      throw error
    }
    check(isHexString(hash,32),'钱包未返回有效的交易哈希，请核对交易历史。')
    rows.push({action,hash:hash.toLowerCase()})
    checkpoint()
    state=await verifySaved(ctx,base,rows)
  }
}
