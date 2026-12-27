import {batchReceipt,groupStatus} from './wallet-recovery.mjs?v=75f639fd9461a9c9'
// Base Sepolia. EIP-5792 v2 only. A rejected or ambiguous write is never
// replayed as individual transactions. Only read requests may be repeated.
// https://eips.ethereum.org/EIPS/eip-5792
const CHAIN = '0x14a34'
const address = x => typeof x === 'string' && /^0x[0-9a-f]{40}$/i.test(x) && !/^0x0+$/i.test(x)
const hash = x => typeof x === 'string' && /^0x[0-9a-f]{64}$/i.test(x) && !/^0x0+$/i.test(x)
const validId = x => typeof x === 'string' && x.length > 0 && x.length <= 8194 && !/[\s\x00-\x1f]/.test(x)
const key = account => 'blockshire:ver-004-rc7:84532:batch:v1:' + account.toLowerCase()
const error = (message, fields = {}) => Object.assign(new Error(message), fields)
const pendingError = (id, message) => error(message || 'Check the pending request in your wallet before continuing.', {pending:true, id})
const tell = (fn, value) => {
  // A rendering error must never affect a submitted call.
  try { fn?.(value) } catch {}
}
const readTimeout = 12000
function timed(promise, ms) {
  let timer
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(error('Wallet response timed out.')), ms)
  })
  return Promise.race([promise,limit]).finally(() => clearTimeout(timer))
}
const read = (wallet,method,params=[],ms=readTimeout) => timed(wallet.request({method,params}),ms)

async function verifyAccount(wallet, account) {
  if (!address(account)) throw error('Invalid wallet address.')
  const [chain, accounts] = await Promise.all([read(wallet,'eth_chainId'),read(wallet,'eth_accounts')])
  if (chain?.toLowerCase() !== CHAIN) throw error('Switch to Base Sepolia before continuing.')
  if (!Array.isArray(accounts) || accounts[0]?.toLowerCase() !== account.toLowerCase())
    throw error('The active wallet changed. Connect the original account.')
}

export async function capability(wallet, account) {
  await verifyAccount(wallet, account)
  try {
    const response = await read(wallet,'wallet_getCapabilities',[account,[CHAIN]],4500)
    const entry = Object.entries(response).find(([k]) => k.toLowerCase() === CHAIN)
    const status = (entry?.[1]?.atomic ?? response['0x0']?.atomic)?.status
    if (status === 'supported' || status === 'ready') return status
  } catch { /* An older wallet may not expose capability discovery. */ }
  return 'unsupported'
}

// Keep only an opaque wallet ID. Never store the calldata or any credentials.
// A missing ID means the request may already be in the wallet. Require a
// deliberate review before clearing this marker, including after a reload.
const memory = new Map()
const active = new Set()
function save(account, record) {
  const k = key(account)
  if (record) memory.set(k,record)
  else memory.delete(k)
  try {
    if (record) globalThis.localStorage?.setItem(k,JSON.stringify(record))
    else globalThis.localStorage?.removeItem(k)
    if (globalThis.localStorage) memory.delete(k)
  } catch { /* Private browsing may only allow in-page recovery. */ }
}
export function pendingBatch(account) {
  if (!address(account)) return null
  const k = key(account)
  let record = memory.get(k)
  try { record ??= JSON.parse(globalThis.localStorage?.getItem(k) ?? 'null') } catch {}
  if (!record) return null
  return {id:validId(record.id) ? record.id : null}
}

async function exclusive(account, action) {
  if (!address(account)) throw error('Invalid wallet address.')
  const k = key(account)
  const busy = () => pendingError(pendingBatch(account)?.id ?? null, 'A wallet request is already open. Check it before continuing.')
  if (active.has(k)) throw busy()
  active.add(k)
  try {
    const locks = globalThis.navigator?.locks
    if (!locks) return await action()
    return await locks.request(k,{ifAvailable:true},lock => {
      if (!lock) throw busy()
      return action()
    })
  } finally { active.delete(k) }
}

// Call only after the user has checked wallet activity and explicitly
// confirmed no outstanding request. A known ID must be polled instead.
export async function acknowledgeUnknown(account) {
  return exclusive(account, () => {
    if (pendingBatch(account)?.id !== null) return false
    save(account,null)
    return true
  })
}

function normalize({to,data,value=0n}) {
  if (!address(to) || typeof data !== 'string' || !/^0x(?:[a-fA-F0-9]{2}){4,}$/.test(data))
    throw error('Invalid contract call.')
  // The game does not request native asset transfers. Gas is set by the wallet.
  if (![0n, 0, '0x0', '0'].includes(value)) throw error('Unexpected native payment.')
  return {to, data, value:'0x0'}
}

async function included(wallet, receipt, blocks) {
  if (receipt?.status !== '0x1' || !hash(receipt.transactionHash) || !hash(receipt.blockHash))
    throw error('An incomplete or failed receipt was returned.')
  const mined = await batchReceipt((method,params)=>read(wallet,method,params),receipt,blocks)
  if (mined == null) return false // The RPC node can be behind the wallet.
  if (mined.status !== '0x1' || mined.transactionHash?.toLowerCase() !== receipt.transactionHash.toLowerCase() ||
    mined.blockHash?.toLowerCase() !== receipt.blockHash.toLowerCase())
    throw error('The wallet receipt could not be matched to the chain.')
  return mined
}

async function track(wallet, account, id, {onStatus, onMined, timeoutMs=120000, pollMs=2100}) {
  const deadline = Date.now() + timeoutMs
  const blocks=new Map()
  let failure,attempt=0
  tell(onStatus,'Waiting for confirmation on Base Sepolia…')
  try {
    while (Date.now() < deadline) {
      const started=Date.now()
      await verifyAccount(wallet,account)
      const result = groupStatus(await read(wallet,'wallet_getCallsStatus',[id],Math.min(readTimeout,Math.max(1,deadline-Date.now()))))
      if (result?.id !== id || result.chainId?.toLowerCase() !== CHAIN ||
          result.version !== '2.0.0' || !Number.isInteger(result.status))
        throw error('Unexpected wallet response. Check your wallet activity.')
      const {status, receipts} = result
      if (status >= 400 && status < 600) {
        // EIP-5792 classes 4xx and 5xx are definite failures. Class 6xx can
        // have partial effects, so must never unlock a retry automatically.
        if (receipts?.some(r => r?.status === '0x1')) throw error('Some wallet calls may have completed. Check your inventory.')
        // A switch while wallet_getCallsStatus was in flight must not
        // release the original account's retry lock.
        await verifyAccount(wallet,account)
        failure = error(status < 500 ? 'The wallet did not submit the batch.' : 'The batch reverted. Check your wallet for gas charges.',
          {terminal:true,code:status,id})
        throw failure
      }
      if (status >= 200 && status < 300) {
        if (result.atomic !== true || !Array.isArray(receipts) || !receipts.length)
          throw error('Missing atomic confirmation. Check wallet activity before continuing.')
        const checks = await Promise.all(receipts.map(r => included(wallet,r,blocks)))
        if (checks.every(Boolean)) {
          if(onMined)await onMined(checks)
          await verifyAccount(wallet,account)
          save(account,null)
          tell(onStatus,'Confirmed on Base Sepolia.')
          return {id,receipts}
        }
      } else if (status < 100 || status >= 300) {
        throw error('The batch may have partial effects. Check your wallet and game state.')
      }
      // Check early for fast inclusion. Measure from the start of the
      // last read so wallet latency is not added to every polling interval.
      // Slow nodes still get a quiet period. Only status reads are repeated.
      const interval=Math.min(pollMs,attempt===0?450:attempt===1?800:pollMs)
      attempt++
      const delay=Math.max(Math.min(interval,200),interval-(Date.now()-started))
      await new Promise(resolve=>setTimeout(resolve,Math.min(delay,Math.max(0,deadline-Date.now()))))
    }
    throw error('Confirmation is still pending. Check status again without resending.')
  } catch (e) {
    if (failure && e === failure) { save(account,null); throw e }
    throw pendingError(id, e?.message || 'Check the original wallet for the pending request.')
  }
}

// Manual review is separate from track(). A completed review never submits
// calls, never reports success and never changes another account's record.
export async function reviewStored(account,prior,action){
  return exclusive(account,async()=>{
    const checkCurrent=()=>{
      const current=pendingBatch(account)
      if(prior?.hash?!hash(prior.hash)||current:!validId(prior?.id)||current?.id!==prior.id)
        throw error('Review the current wallet request.')
    }
    checkCurrent()
    return action(()=>{
      checkCurrent()
      try{
        const record=prior.hash?{hash:prior.hash}:{id:prior.id}
        globalThis.localStorage?.setItem(key(account)+':last-reviewed',JSON.stringify(record))
      }catch{} // Private browsing may disable history.
      if(prior.id)save(account,null)
    })
  })
}

export async function resumeBatch(wallet,account,id,options={}) {
  return exclusive(account, async () => {
    const prior = pendingBatch(account)
    if (!validId(id) || (prior && prior.id !== id)) throw pendingError(prior?.id ?? null,'Check the original wallet request.')
    await verifyAccount(wallet,account).catch(e => { throw pendingError(id,e.message) })
    if (!prior && options.requireExisting) throw error('This wallet request is no longer pending.')
    if (!prior) save(account,{id})
    return track(wallet,account,id,options)
  })
}

export async function sendBatch(wallet, account, calls, options={}) {
  if (!Array.isArray(calls) || !calls.length) throw error('No game actions selected.')
  const request = {version:'2.0.0', chainId:CHAIN, from:account, atomicRequired:true, calls:calls.map(normalize)}
  return exclusive(account, async () => {
    const prior = pendingBatch(account)
    if (prior) throw pendingError(prior.id)
    const mode = await capability(wallet,account)
    if (mode === 'unsupported') throw error('This wallet requires individual confirmations.',{code:5760})
    if (options.expectedCapability === 'supported' && mode === 'ready')
      throw error('The wallet now requires a smart account upgrade. Review your choices again.')
    await verifyAccount(wallet,account)
    save(account,{id:null})
    tell(options.onStatus, mode === 'ready' ? 'Review the smart account upgrade and calls in your wallet.' : 'Review the calls in your wallet.')
    let result
    try {
      // Never race the user's signing dialog with a timer. A late submission
      // could otherwise leave an orphaned transaction without its ID.
      result = await wallet.request({method:'wallet_sendCalls',params:[request]})
    } catch (e) {
      const code = Number(e?.code)
      if ([4001,4100,4200,5700,5710,5740,5750,5760,-32601,-32602].includes(code)) {
        save(account,null)
        throw error(code === 4001 || code === 5750 ? 'Wallet request declined.' : 'The wallet could not accept this batch.',{code})
      }
      throw pendingError(null,'Submission status is unknown. Check wallet activity before trying again.')
    }
    if (!validId(result?.id)) throw pendingError(null,'No batch ID was returned. Check wallet activity before trying again.')
    const {id} = result
    save(account,{id})
    tell(options.onId,id)
    return track(wallet,account,id,options)
  })
}
