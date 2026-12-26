// A single queue covers the handshakes, deployment checks and player snapshots.
// Permission prompts, network changes and every write stay outside this transport.
const repeatable=new Set(['eth_accounts','eth_chainId','eth_getCode','eth_call','eth_blockNumber',
  'eth_getBlockByNumber','eth_getBlockByHash','eth_getTransactionByHash','eth_getTransactionReceipt',
  'eth_getBalance','eth_getLogs','eth_getStorageAt'])
const temporary=/too many requests|rate[ -]?limit|overload|temporar(?:y|ily)|timeout|timed out|failed to fetch|network error|network request failed|gateway|header not found|unknown block|block (?:not found|is not available|out of range)|missing trie node|limit exceeded|(?:^|\D)(?:429|502|503|504)\b/i
export function readFailure(error){
  // Wallets often put the actual node response under data.originalError.
  const parts=[],seen=new Set()
  function collect(e){
    if(!e||seen.has(e)||seen.size>14)return
    seen.add(e)
    if(typeof e==='string'){parts.push({message:e});return}
    parts.push(e)
    for(const key of ['cause','error','originalError','info','data'])collect(e[key])
  }
  collect(error)
  const codes=parts.map(e=>Number(e.code??e.status))
  const reasons=parts.map(e=>e.message||'').join(' ')
  if(parts.some(e=>e.code==='ACTION_REJECTED')||codes.some(c=>[4001,4100,4900,4901,4902,-32002].includes(c))||
     /denied|reject(?:ed|ion)|user cancel|unauthori[sz]ed|disconnected/i.test(reasons))return 'wallet'
  if(codes.some(c=>[3,-32601,-32602,4200].includes(c))||
     /revert|invalid (?:argument|params)|unsupported|insufficient funds/i.test(reasons)||
     parts.some(e=>typeof e.data==='string'&&/^0x[\da-f]{8}/i.test(e.data)))return 'permanent'
  if(codes.some(c=>[408,429,500,502,503,504,-32005].includes(c))||temporary.test(reasons)||
     codes.includes(-32603)&&/internal json-rpc error/i.test(reasons))return 'temporary'
  return 'unknown'
}
const closedError=()=>Error('Wallet session closed.')
export function walletReads(wallet,{onRetry,timeout=10000,backoff=300,retries=3}={}){
  const queue=[]
  let active=0,closed=false,pauseUntil=0
  async function read(input){
    // A stuck blockNumber method must not strand login or a manual
    // refresh. The HUD already probes independently on a separate lane.
    const height=input.method==='eth_blockNumber'&&retries>0
    for(let n=0;;n++){
      while(!closed&&pauseUntil>Date.now())await new Promise(r=>setTimeout(r,pauseUntil-Date.now()))
      if(closed)throw closedError()
      let timer
      try{
        const timedOut=new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Node request timed out.')),height?Math.min(timeout,1200):timeout)
        })
        const value=await Promise.race([wallet.request(input),timedOut])
        if(closed)throw closedError()
        return value
      }catch(error){
        if(closed)throw closedError()
        // An opaque error on a no-destination eth_call may be a wallet
        // without simulation support. Let verification try ordinary reads.
        if(input.method==='eth_call'&&!input.params?.[0]?.to&&Number(error?.code)===-32603&&
          !error?.data?.originalError&&!temporary.test(error?.message||''))
          throw Error('Batched reads unavailable.')
        if(height&&readFailure(error)!=='wallet'&&
          ([-32601,4200].includes(Number(error?.code))||/timed out|unsupported/i.test(error?.message??''))){
          const head=await read({method:'eth_getBlockByNumber',params:['latest',false]})
          if(!/^0x[0-9a-f]+$/i.test(head?.number))throw Error('Missing Base Sepolia height.')
          return head.number
        }
        if(readFailure(error)!=='temporary')throw error
        if(n===retries)throw Object.assign(Error('Base Sepolia is busy. Please reconnect in a moment.'),{code:429})
        pauseUntil=Math.max(pauseUntil,Date.now()+Math.round(backoff*2**n*(1+Math.random()*.3)))
        onRetry?.()
      }finally{clearTimeout(timer)}
    }
  }
  function run(){
    while(!closed&&active<4&&queue.length){
      const {input,resolve,reject}=queue.shift()
      active++
      read(input).then(resolve,reject).finally(()=>{active--;run()})
    }
  }
  function request(input){
    if(closed)return Promise.reject(closedError())
    // Optional capability checks are already time limited in batch.mjs.
    if(input.method==='wallet_getCapabilities')return wallet.request(input)
    if(!repeatable.has(input.method))return Promise.reject(Error('Not a read request.'))
    return new Promise((resolve,reject)=>{
      const job={input,resolve,reject}
      if(['eth_accounts','eth_chainId','eth_getTransactionReceipt','eth_getTransactionByHash'].includes(input.method))queue.unshift(job)
      else queue.push(job)
      run()
    })
  }
  return {request,close(){
    closed=true
    for(const job of queue.splice(0))job.reject(closedError())
  }}
}
export async function authorize(wallet,reads,chain){
  const req=method=>reads.request({method,params:[]})
  if(Number(await req('eth_chainId'))!==Number(chain)){
    await wallet.request({method:'wallet_switchEthereumChain',params:[{chainId:chain}]})
    for(let n=0;Number(await req('eth_chainId'))!==Number(chain);n++){
      if(n>=4)throw Error('Switch to Base Sepolia in your wallet.')
      await new Promise(r=>setTimeout(r,150*(n+1)))
    }
  }
  let accounts
  try{accounts=await req('eth_accounts')}
  catch(error){if(Number(error?.code)!==4100)throw error}
  if(accounts?.length)return accounts[0]
  const [first]=await wallet.request({method:'eth_requestAccounts',params:[]})
  return first
}
