// A separate, zero-value transaction path. It only accepts the four sealed
// mail writes and never uses token approvals or a social-service credential.
import * as ethers from '../ethers.min.js'
import {verifyMinedCall} from './receipt.mjs?v=d04b8ba9a86d74f4'
import {createSealed,sealedABI} from './sealed-service.mjs?v=d04b8ba9a86d74f4'
import {sealedDeployment} from './sealed-config.mjs?v=d04b8ba9a86d74f4'

const inFlight=new Set(),pending=new Map()
const check=(ok,msg)=>{if(!ok)throw Object.assign(Error(msg),{sealed:true})}
const wrong='Sealed mail deployment or wallet changed. Reconnect first.'
const waiting='A previous sealed transaction is still pending. Check your wallet before retrying.'
const methods=['updatePublicKey','revokeKey','sendMessage','sendFeedback']

function record(key,value){
  if(value)pending.set(key,value)
  else pending.delete(key)
  try{
    if(value)sessionStorage.setItem(key,JSON.stringify(value))
    else sessionStorage.removeItem(key)
  }catch{}
}
function previous(key){
  if(pending.has(key))return pending.get(key)
  try{
    const tx=JSON.parse(sessionStorage.getItem(key))
    if(tx&&ethers.isHexString(tx.hash,32)&&ethers.isHexString(tx.digest,32))return tx
  }catch{}
}
export function walletDelivery({wallet,account,genesis,provider,identity,config,allowed,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
  const key=['blockshire','sealed-pending',84532,genesis,config.address,account].join(':').toLowerCase()
  const abi=new ethers.Interface(sealedABI)
  async function confirmed(saved){
    const {hash,digest}=saved
    const receipt=await provider.getTransactionReceipt(hash)
    if(!receipt)return false
    const [tx,block]=await Promise.all([provider.getTransaction(hash),provider.getBlock(receipt.blockNumber)])
    if(!tx||!block||block.hash!==receipt.blockHash)return false
    await identity()
    record(key,null)
    check(receipt.status===1,'The transaction reverted. Refresh keys before trying again.')
    verifyMinedCall({transaction:tx,receipt,hash,account,expected:{to:config.address,digest}})
    return true
  }
  return async({to,data})=>{
    check(!inFlight.has(key),waiting)
    inFlight.add(key)
    try{
      await identity()
      check(allowed()&&ethers.getAddress(to)===ethers.getAddress(config.address),wrong)
      const op=abi.parseTransaction({data})
      check(methods.includes(op?.name)&&abi.encodeFunctionData(op.fragment,op.args)===data,wrong)
      const old=previous(key)
      if(old){
        check(await confirmed(old),waiting)
        check(false,'Previous action confirmed. Refresh your letters and keys before continuing.')
      }
      const at=await provider.getBlockNumber()
      const [network,code,bound]=await Promise.all([
        provider.getNetwork(),provider.getCode(to,at),
        provider.call({to,data:abi.encodeFunctionData('genesis'),blockTag:at})
      ])
      check(network.chainId===84532n&&code!=='0x'&&ethers.keccak256(code)===config.codeHash&&
        abi.decodeFunctionResult('genesis',bound)[0]===ethers.getAddress(genesis),wrong)
      try{await provider.call({from:account,to,data})}
      catch{check(false,'Cannot submit. Check player eligibility, current keys and the 30 second sending interval.')}
      await identity()
      check(allowed(),wrong)
      const hash=await wallet.request({method:'eth_sendTransaction',params:[{chainId:'0x14a34',from:account,to,data}]})
      check(ethers.isHexString(hash,32),waiting)
      const saved={hash,digest:ethers.keccak256(data)}
      record(key,saved)
      for(let i=0;i<22;i++){
        if(i)await delay(1200)
        if(await confirmed(saved))return true
      }
      check(false,waiting)
    }finally{inFlight.delete(key)}
  }
}
export function createWalletSealed(opts){
  const config=sealedDeployment
  if(!config||opts.chainId!==84532)return {account:opts.account,configured:false}
  return createSealed({...opts,config,ethers,transact:walletDelivery({...opts,config})})
}
