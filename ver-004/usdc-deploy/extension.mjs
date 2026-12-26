// A separate journal keeps the original 22-receipt manifest byte-compatible.
// Only transaction hashes and their order can be imported. Every address used
// for a signature is derived again from the verified base or on-chain receipts.
import { ContractFactory, Interface, getAddress, getCreateAddress, isHexString, keccak256, toQuantity } from '../ops/ethers.min.js'
import { check, estimateCreation, publicActions } from '../ops/deploy-core.mjs?v=c00495a95b7447d0-eb15736ace92'
import { verifyEmptyLinks, verifyExtension } from './verify-extension.mjs?v=c00495a95b7447d0-eb15736ace92'

export const extraActions=Object.freeze(['Furniture','WishingPool','bindWishingPool'])
const chainId='0x14a34'
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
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

// A wait never sends or resends a transaction. Closing the page or pausing
// during finality leaves the transaction hash available for read-only recovery.
async function verifySaved(ctx,base,rows) {
  const {provider,abi,artifacts,waiting,status,unchanged}=ctx
  const n=publicActions.length+rows.length
  if(!rows.length) {
    await verifyEmptyLinks(provider,base,abi)
    return null
  }
  const last=rows.at(-1)
  try {
    let mined
    for(;;) {
      unchanged()
      check(!ctx.paused?.(),'已暂停，已提交的交易仍会在链上处理。')
      mined=await provider.getTransactionReceipt(last.hash)
      if(mined && await provider.getBlockNumber()>mined.blockNumber)break
      waiting?.(true)
      status('等待第 '+n+' 项交易确认。已保存交易哈希，请勿重发。')
      await delay(2400)
    }
    check(mined.status===1,'第 '+n+' 项交易执行失败，请核对钱包中的回执。')
    for(;;) {
      unchanged()
      check(!ctx.paused?.(),'已暂停核验，进度已保存。')
      try {
        if(rows.length>=2) {
          const final=await provider.getBlock('finalized')
          check(final?.number>0,'无法读取最终确认区块，请检查 Base Sepolia RPC。')
          if(final.number<mined.blockNumber) {
            waiting?.(true)
            status('第 '+n+' 项已上链，等待 Base Sepolia 最终确认。当前区块 '+final.number+
              '，目标 '+mined.blockNumber+'。可暂停并稍后检查已有连接，无需重发。')
            await delay(12000)
            continue
          }
        }
        waiting?.(false)
        status(rows.length===2?'正在核对三个合约并只读模拟绑定…':'正在核验第 '+n+' 项交易、代码及关联地址…')
        return await verifyExtension(provider,base,abi,artifacts,rows)
      } catch(e) {
        if(e.code!=='WAIT_FINALITY')throw e
        waiting?.(true)
        status(e.message)
        await delay(12000)
      }
    }
  } finally { waiting?.(false) }
}

// Signing is possible only inside the page's deployment lock. Reconnecting
// always enters with readOnly=true, even if the last receipt was unconfirmed.
export async function runExtensions(ctx,record,readOnly=true) {
  const {provider,wallet,abi,artifacts,digest,save,review,unchanged,status}=ctx
  const base=baseOnly(record)
  check(base.profile==='sepolia' && base.chainId===84532 && base.receipts.length===publicActions.length &&
    base.receipts.every((r,i)=>r.action===publicActions[i] && r.block>0),'请核验前 22 项')
  const rows=readExtension(record,digest)
  const pending=record.extension?.pending
  if(pending) {
    check(readOnly && isHexString(ctx.recoverHash,32),'钱包请求结果未知，请在「继续本版部署」填入原交易哈希，核验前不会重发。')
    rows.push({action:pending,hash:ctx.recoverHash.toLowerCase()})
  }
  await identity(wallet,base)
  let state=await verifySaved(ctx,base,rows)
  function checkpoint(pending) {
    const extension={digest,receipts:rows.map(r=>({...r}))}
    if(pending)extension.pending=pending
    const next={...base,extension}
    if(state && state.receipts.length===rows.length) {
      const {furniture,pool,apparel,blockTag,blockHash,codeHash}=state
      Object.assign(extension,{furniture,pool,apparel,blockTag,blockHash})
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
    const verified=checkpoint()
    if(readOnly || rows.length===extraActions.length)return verified
    const action=extraActions[rows.length]
    const request=await requestFor(base,abi,artifacts,action,state)
    const gas=await estimateCreation(provider,request,base.deployer)
    const tx={from:base.deployer,chainId,gas:toQuantity(gas),value:'0x0',data:request.data}
    if(request.to)tx.to=request.to
    unchanged()
    check(await review(action,{...tx},state),'已停止。')
    await identity(wallet,base)
    await verifyEmptyLinks(provider,base,abi)
    unchanged()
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
