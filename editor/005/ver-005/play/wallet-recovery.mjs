// Only the connected wallet may supply account-specific reads. Read the
// fields needed by the receipt verifier without decoding gas, signature,
// blob or authorization fields that some mobile RPC responses omit.
import {readFailure} from './wallet-reads.mjs?v=d04b8ba9a86d74f4'

const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)
const word=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)
const bytes=x=>typeof x==='string'&&/^0x([0-9a-f]{2})*$/i.test(x)
const hex=n=>'0x'+n.toString(16)
function requireRead(ok){
  if(!ok)throw Error('Waiting for matching transaction details from Base Sepolia.')
}
function quantity(x){
  if(Number.isSafeInteger(x)&&x>=0)return BigInt(x)
  if(typeof x==='string'&&/^0x[0-9a-f]{1,64}$/i.test(x))return BigInt(x)
  return null
}
function heightOf(x){
  const n=quantity(x)
  requireRead(n!==null&&n>0n&&n<=BigInt(Number.MAX_SAFE_INTEGER))
  return Number(n)
}
export async function getHeader(provider,height,full=false){
  requireRead(Number.isSafeInteger(height)&&height>0)
  const header=await provider.send('eth_getBlockByNumber',[hex(height),full])
  requireRead(heightOf(header?.number)===height&&word(header.hash))
  return header
}

async function lookup(provider,method,hash){
  try{return await provider.send(method,[hash])}
  catch(e){
    // Allow a missing index to use a different read on this wallet.
    // Respect disconnects, denials and the existing rate-limit backoff.
    if(['wallet','temporary'].includes(readFailure(e)))throw e
    return null
  }
}
function byHash(list,key,hash){
  requireRead(Array.isArray(list))
  const matches=list.filter(item=>equal(item?.[key],hash))
  requireRead(matches.length===1)
  return matches[0]
}
function complete(tx){
  return tx&&word(tx.hash)&&word(tx.blockHash)&&quantity(tx.blockNumber)!==null&&
    address(tx.from)&&address(tx.to)&&bytes(tx.input??tx.data)&&(tx.input??tx.data).length>=10&&
    quantity(tx.chainId)!==null&&quantity(tx.value)!==null
}

// A verified receipt and the reviewed call are distinct requirements. A
// block or a wallet "success" label alone cannot acknowledge a request.
export async function readMined(provider,hash,identity,tryBlockReceipts=false){
  requireRead(word(hash))
  let raw=await lookup(provider,'eth_getTransactionReceipt',hash),tx
  if(!raw){
    if(!tryBlockReceipts)return null
    tx=await lookup(provider,'eth_getTransactionByHash',hash)
    if(!tx?.blockHash)return null
    requireRead(equal(tx.hash,hash)&&word(tx.blockHash))
    const height=heightOf(tx.blockNumber)
    const receipts=await provider.send('eth_getBlockReceipts',[hex(height)])
    raw=byHash(receipts,'transactionHash',hash)
  }
  const height=heightOf(raw.blockNumber),status=quantity(raw.status)
  requireRead(equal(raw.transactionHash,hash)&&word(raw.blockHash)&&
    address(raw.from)&&address(raw.to)&&(status===0n||status===1n)&&Array.isArray(raw.logs))
  for(const log of raw.logs){
    requireRead(address(log?.address)&&bytes(log.data)&&Array.isArray(log.topics)&&log.topics.every(word)&&
      !log.removed&&(log.transactionHash==null||equal(log.transactionHash,hash))&&
      (log.blockNumber==null||heightOf(log.blockNumber)===height)&&
      (log.blockHash==null||equal(log.blockHash,raw.blockHash)))
  }
  const [indexed,header]=await Promise.all([
    tx??lookup(provider,'eth_getTransactionByHash',hash),getHeader(provider,height)
  ])
  requireRead(equal(header.hash,raw.blockHash))
  tx=indexed
  // A slow transaction index can lag behind an already mined receipt.
  // Match only the requested hash inside the exact canonical block.
  if(!complete(tx)){
    const block=await getHeader(provider,height,true)
    requireRead(equal(block.hash,raw.blockHash))
    tx=byHash(block.transactions,'hash',hash)
  }
  requireRead(complete(tx)&&equal(tx.hash,hash)&&heightOf(tx.blockNumber)===height&&
    equal(tx.blockHash,raw.blockHash)&&equal(tx.from,raw.from)&&equal(tx.to,raw.to)&&
    quantity(tx.chainId)===84532n&&(tx.input==null||tx.data==null||equal(tx.input,tx.data)))
  await identity()
  return {
    transaction:{hash,blockNumber:height,blockHash:tx.blockHash,from:tx.from,to:tx.to,
      chainId:quantity(tx.chainId),value:quantity(tx.value),data:tx.input??tx.data},
    receipt:{hash,blockNumber:height,blockHash:raw.blockHash,from:raw.from,to:raw.to,
      status:Number(status),logs:raw.logs}
  }
}

// A partial inventory reader may be the reason the previous attempt failed.
// On retry, request a fresh complete snapshot and retain the receipt proofs.
export function fastRefresh(change,height){
  if(!change?.proofs)return false
  if(change.attempted)change.full=true
  change.attempted=true
  return !change.full&&change.proofs.has(height)
}

// For an atomic batch the wallet already supplied a successful receipt.
// If its transaction index is behind, read that exact block once per check
// cycle, sharing the result across calls. The session verifies it again.
export async function batchReceipt(read,receipt,blocks){
  const {transactionHash:hash,blockHash}=receipt
  requireRead(word(hash)&&word(blockHash)&&receipt.status==='0x1')
  const direct=await read('eth_getTransactionReceipt',[hash])
  if(direct!=null||receipt.blockNumber==null)return direct
  const height=heightOf(receipt.blockNumber)
  if(!blocks.has(height))blocks.set(height,read('eth_getBlockReceipts',[hex(height)]))
  const found=byHash(await blocks.get(height),'transactionHash',hash)
  requireRead(heightOf(found.blockNumber)===height&&equal(found.blockHash,blockHash)&&found.status==='0x1')
  return found
}

// The review screen must refer to precisely the request still on this device.
// A different request (including an unknown-ID marker) needs its own review.
export function sameRequest(a,b){
  if(!a||!b||a.sync||b.sync||a.session||b.session)return false
  if(a.hash)return word(a.hash)&&equal(a.hash,b.hash)&&
    a.expected?.to===b.expected?.to&&a.expected?.digest===b.expected?.digest
  return typeof a.id==='string'&&a.id.length>0&&a.id===b.id
}

// Wallets can encode the same quantity with leading zeroes or return one
// receipt for the whole atomic group. Keep all receipt inclusion checks.
export function groupStatus(result){
  if(!result||typeof result!=='object')return result
  let entries=result.receipts
  if(result.atomic===true&&entries?.transactionHash)entries=[entries]
  if(Array.isArray(entries))entries=entries.map(r=>r&&quantity(r.status)===1n?{...r,status:'0x1'}:r)
  const code=typeof result.status==='string'&&/^[1-6][0-9]{2}$/.test(result.status)?
    Number(result.status):result.status
  return {...result,chainId:quantity(result.chainId)===84532n?'0x14a34':result.chainId,status:code,receipts:entries}
}

const stopReview=(reason,message)=>{throw Object.assign(Error(message),{review:reason})}
const activeRequest=()=>stopReview('pending','Your wallet still reports a pending request. Do not repeat it.')
const conflict=()=>stopReview('conflict','Wallet details changed. Check the account and Base Sepolia.')

// Manual reconciliation never returns a confirmation. The only source of
// inventory is a full on-chain read, at or above every known inclusion block.
export async function inspectRequest(provider,wallet,prior){
  const proofs=new Map()
  function include(r){
    if(r?.blockNumber==null)return
    const height=heightOf(r.blockNumber)
    if(!word(r.blockHash)||proofs.has(height)&&!equal(proofs.get(height),r.blockHash))conflict()
    proofs.set(height,r.blockHash)
  }
  if(prior.hash){
    const [receipt,tx]=await Promise.all([
      provider.send('eth_getTransactionReceipt',[prior.hash]),
      provider.send('eth_getTransactionByHash',[prior.hash])])
    if(receipt&&(!equal(receipt.transactionHash,prior.hash)||!receipt.blockNumber))conflict()
    if(tx&&!equal(tx.hash,prior.hash))conflict()
    if(tx&&(!tx.blockNumber||!tx.blockHash))activeRequest()
    if(receipt&&tx&&heightOf(receipt.blockNumber)!==heightOf(tx.blockNumber))conflict()
    include(receipt)
    include(tx)
    return proofs
  }
  requireRead(sameRequest(prior,prior))
  let result,timer
  try{
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Object.assign(Error('Group status timed out.'),{groupTimeout:true})),8000)
    })
    result=groupStatus(await Promise.race([
      wallet.request({method:'wallet_getCallsStatus',params:[prior.id]}),timeout]))
  }catch(e){
    const code=Number(e?.data?.originalError?.code??e?.code)
    if(readFailure(e)==='wallet')throw e
    // Expired/unsupported IDs are not evidence of success or failure.
    if(e?.groupTimeout||[5730,4200,-32601,-32602].includes(code)||
       /unknown (?:bundle|calls?|request)|(?:bundle|calls?|request).{0,48}(?:not found|expired|unknown)|method (?:not found|not supported)/i.test(e?.message))return proofs
    if(code===-32603&&!e?.data?.originalError&&/internal json-rpc error/i.test(e.message))return proofs
    throw e
  }finally{clearTimeout(timer)}
  if(result==null)return proofs
  if(typeof result!=='object'||Array.isArray(result)||(result.id!=null&&result.id!==prior.id)||
     (result.chainId!=null&&result.chainId!=='0x14a34'))conflict()
  const code=result.status
  if(code>=100&&code<200||/^(?:pending|queued|submitted|processing)$/i.test(code))activeRequest()
  if(Array.isArray(result.receipts))for(const r of result.receipts)include(r)
  return proofs
}

// Explicit local recovery only. A verified full read can replace the view,
// but never supplies a receipt or authorizes a replay of the old request.
export async function reconcileRequest(prior,{provider,wallet,identity,current,reload,canonical,verifyTransaction}){
  const unchanged=()=>{if(!sameRequest(prior,current()))conflict()}
  unchanged()
  await identity()
  unchanged()
  const proofs=await inspectRequest(provider,wallet,prior)
  const next=await reload(undefined,{blockNumber:Math.max(0,...proofs.keys()),full:true})
  unchanged()
  // A wallet can discover a pending call or a later block during the read.
  const latest=await inspectRequest(provider,wallet,prior)
  for(const [height,hash] of latest){
    if(proofs.has(height)&&!equal(proofs.get(height),hash))conflict()
    proofs.set(height,hash)
  }
  requireRead(Number.isSafeInteger(next?.blockTag)&&next.blockTag>0)
  for(const [height,hash] of proofs){
    requireRead(next.blockTag>=height)
    await canonical(height,hash)
  }
  if(prior.hash&&proofs.size)await verifyTransaction(prior)
  await identity()
  unchanged()
  return next
}
