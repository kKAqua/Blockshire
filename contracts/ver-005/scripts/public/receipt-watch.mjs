// Read only. A missing receipt, a timeout or a cancelled wait never authorizes
// a replacement transaction. The caller owns the original transaction journal.
const retryLimit=4
class NodeFailure extends Error {}

// Bound individual reads as well as polling delays. Wallet providers cannot
// reliably cancel a pending RPC. Ignore a late response and clean up listeners.
function bounded(ctx,ms,request,guard,slow){
  let timer,poll,prompt,onAbort
  const limit=new Promise((resolve,reject)=>{
    const check=()=>{
      try { guard() } catch(e){ reject(e) }
    }
    onAbort=check
    ctx.signal?.addEventListener('abort',onAbort,{once:true})
    if(ms>200 && ctx.paused)poll=setInterval(check,200)
    if(slow && ms>700)prompt=setTimeout(()=>{
      try { guard(); slow() } catch(e){ reject(e) }
    },700)
    timer=setTimeout(()=>{
      check()
      if(request)reject(new NodeFailure())
      else resolve()
    },ms)
  })
  const result=request ? Promise.race([limit,Promise.resolve().then(request)
    .catch(()=>{throw new NodeFailure()})]) : limit
  return result.finally(()=>{
    clearTimeout(timer)
    clearTimeout(prompt)
    clearInterval(poll)
    ctx.signal?.removeEventListener('abort',onAbort)
  })
}

async function watch(ctx,n,final,probe){
  const interval=ctx.intervalMs ?? (final?12000:2400)
  const timeout=final ? (ctx.finalTimeoutMs ?? 1800000) : (ctx.receiptTimeoutMs ?? 120000)
  const start=Date.now(), deadline=start+timeout
  const title='第 '+n+' 项'
  const resume='请保留原交易哈希，稍后用原钱包点击「检查已有连接」继续核验，请勿重发。'
  const failure=(code,reason)=>Object.assign(Error(title+reason+'。'+resume),{code})
  let waiting=false,errors=0
  function guard(){
    if(ctx.signal?.aborted || ctx.paused?.())throw failure('WAIT_PAUSED','已暂停核验，链上交易仍会继续处理')
    ctx.unchanged()
    if(Date.now()>=deadline)throw failure('WAIT_TIMEOUT',final?'等待最终确认超时':'等待交易确认超时')
  }
  function report(message){
    if(!waiting){
      waiting=true
      ctx.waiting?.(true)
    }
    const seconds=Math.max(0,Math.floor((Date.now()-start)/1000))
    const elapsed=(seconds>=60?Math.floor(seconds/60)+' 分 ':'')+(seconds%60)+' 秒'
    ctx.status(title+message+'。已等 '+elapsed+'，无需重复签名，可暂停。')
  }
  const read=async request=>{
    guard()
    const ms=Math.min(ctx.rpcTimeoutMs ?? 12000,deadline-Date.now())
    const value=await bounded(ctx,ms,request,guard,()=>report(final?'正在读取最终确认区块':'正在查询交易状态'))
    guard()
    return value
  }
  try {
    for(;;){
      guard()
      let delay=interval
      try {
        const result=await probe(read,report)
        guard()
        if(result)return result
        errors=0
      } catch(error) {
        if(!(error instanceof NodeFailure))throw error
        guard()
        if(++errors>retryLimit)throw failure('WAIT_RPC','多次无法读取链上数据，请检查 Base Sepolia 节点连接')
        delay=Math.min(15000,Math.min(interval,1500)*2**(errors-1))
        report('节点暂时无响应或限流，正在重试读取（'+errors+' / '+retryLimit+'）')
      }
      guard()
      await bounded(ctx,Math.min(delay,deadline-Date.now()),null,guard)
    }
  } finally {
    if(waiting)ctx.waiting?.(false)
  }
}

const height=n=>Number.isSafeInteger(n) && n>=0
export async function waitReceipt(ctx,row,n){
  const {provider}=ctx
  return watch(ctx,n,false,async(read,report)=>{
    // Refresh the receipt on every poll, including after a block reorganization.
    const mined=await read(()=>provider.getTransactionReceipt(row.hash))
    if(!mined){
      const tx=await read(()=>provider.getTransaction(row.hash))
      if(!tx)report('节点暂未找到这笔交易，正在等待网络同步')
      else if(tx.blockNumber==null)report('交易在等待打包')
      else report('交易已打包，正在等待节点同步回执')
      return
    }
    if(mined.hash!==row.hash || !height(mined.blockNumber))throw new NodeFailure()
    const head=await read(()=>provider.getBlockNumber())
    if(!height(head))throw new NodeFailure()
    if(head>mined.blockNumber)return mined
    report('交易已打包至区块 '+mined.blockNumber+'，正在等待下一个区块')
  })
}

export async function waitFinal(ctx,mined,n,onLag){
  let reported=false
  // An explicit opt-in can advance only the pre-bind check. The final
  // binding and any reverted transaction always wait for finality.
  let canProbeSafe=n===24 && mined.status!==0
  return watch(ctx,n,true,async(read,report)=>{
    const final=await read(()=>ctx.provider.getBlock('finalized'))
    if(!height(final?.number))throw new NodeFailure()
    if(final.number>=mined.blockNumber)return final
    if(n===25 && mined.status===1 && onLag && !reported){
      await onLag()
      reported=true
    }
    if(canProbeSafe && ctx.allowSafe?.()===true){
      let safe
      try {
        safe=await read(()=>ctx.provider.getBlock('safe'))
      } catch(error) {
        if(!(error instanceof NodeFailure))throw error
      }
      if(!height(safe?.number))canProbeSafe=false
      else if(safe.number>=mined.blockNumber && ctx.allowSafe?.()===true)
        return {...safe,prebindSafe:true}
    }
    if(reported)report('签名已完成。后台等待网络最终确认，已确认至 '+final.number+'，绑定区块 '+mined.blockNumber)
    else report('已上链，等待网络最终确认。当前区块 '+final.number+'，目标 '+mined.blockNumber)
  })
}
