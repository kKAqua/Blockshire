import {AbiCoder,keccak256,id,isHexString,zeroPadValue,ZeroHash} from '../ops/ethers.min.js'

// MetaMask DelegationManager on Base Sepolia. The outer transaction is sent
// by a relayer. Accept one reverting, zero-value call, never a best-effort
// execution, batch, or substring match against other bytes in the envelope.
const manager='0xdb9b1e94b5b69df7e401ddbede43491141047db3'
const redeem=id('redeemDelegations(bytes[],bytes32[],bytes[])').slice(0,10)
const delegation='(address,address,bytes32,(address,bytes,bytes)[],uint256,bytes)'
const redeemed=id('RedeemedDelegation(address,address,'+delegation+')')
const abi=AbiCoder.defaultAbiCoder()
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
function requireMatch(ok){
  if(!ok)throw Object.assign(Error('Wallet activity differs from the reviewed transaction. Check your wallet.'),{code:'CALL_MISMATCH'})
}
function decode(types,data){
  const result=abi.decode(types,data)
  requireMatch(same(abi.encode(types,result),data))
  return result
}
function innerCall(tx,receipt,account){
  requireMatch(same(tx.to,manager)&&same(tx.data.slice(0,10),redeem))
  const [proofs,modes,executions]=decode(['bytes[]','bytes32[]','bytes[]'],'0x'+tx.data.slice(10))
  requireMatch(proofs.length===1&&modes.length===1&&executions.length===1&&modes[0]===ZeroHash)
  const [chain]=decode([delegation+'[]'],proofs[0])
  requireMatch(chain.length===1&&same(chain[0][1],account))
  const events=receipt.logs.filter(log=>same(log.address,manager)&&same(log.topics[0],redeemed))
  const event=events[0]
  requireMatch(events.length===1&&!event.removed&&event.topics.length===3&&
    same(event.topics[1],zeroPadValue(account,32))&&same(event.topics[2],zeroPadValue(tx.from,32))&&
    same(event.data,abi.encode([delegation],[chain[0]])))
  // ERC-7579 single execution = 20-byte destination, 32-byte value, calldata.
  const packed=executions[0]
  requireMatch('0x'+packed.slice(42,106)===ZeroHash)
  return {to:packed.slice(0,42),data:'0x'+packed.slice(106)}
}

// The caller checks the canonical block before applying this result. A prior
// release retained only the hash. In that case verify the actor, but never
// infer that the receipt fulfilled any newly requested action.
export function verifyMinedCall({transaction:tx,receipt,hash,account,expected}){
  try{
    requireMatch(isHexString(hash,32)&&isHexString(account,20)&&same(hash,tx.hash)&&same(hash,receipt.hash)&&
      isHexString(tx.blockHash,32)&&same(tx.blockHash,receipt.blockHash)&&tx.blockNumber===receipt.blockNumber&&
      tx.chainId===84532n&&tx.value===0n&&receipt.status===1&&same(tx.from,receipt.from)&&same(tx.to,receipt.to))
    const call=same(tx.from,account)?tx:innerCall(tx,receipt,account)
    requireMatch(isHexString(call.to,20)&&isHexString(call.data,true)&&call.data.length>=10)
    if(expected!=null)requireMatch(same(call.to,expected.to)&&(expected.digest?same(keccak256(call.data),expected.digest):same(call.data,expected.data))&&(expected.value??0n)===0n)
    return true
  }catch(error){
    if(error?.code==='CALL_MISMATCH')throw error
    requireMatch(false)
  }
}
