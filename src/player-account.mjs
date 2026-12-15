// Browser-local Base Sepolia only. No text seed inputs, key export or remote signer.
import {Wallet,encryptKeystoreJson,decryptKeystoreJson,randomBytes,hexlify,getAddress,keccak256} from '../public/ethers.min.js'
import {buildTx,chainId,roundId,rpc,check,same} from './chain.mjs'

const prefix='BlockShire/qa-001/v1'
export const nodes=[rpc,'https://base-sepolia-rpc.publicnode.com']
const limits={N:131072,r:8,p:1}
export function inspectSave(raw){
  check(typeof raw==='string'&&raw.length<5000,'请选择本游戏保存的测试账户文件。')
  let record
  try{record=JSON.parse(raw)}catch{throw Error('账户文件格式有误。')}
  const k=record?.keystore,c=k?.Crypto,p=c?.kdfparams
  const ok=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/i.test(s)
  check(record?.type===prefix&&record?.round===roundId&&record?.network===chainId&&k?.version===3&&
    ok(k.address,40)&&c?.cipher==='aes-128-ctr'&&c.kdf==='scrypt'&&p?.n===limits.N&&p.r===8&&p.p===1&&p.dklen===32&&
    ok(p.salt,64)&&ok(c.cipherparams?.iv,32)&&ok(c.ciphertext,64)&&ok(c.mac,64),
    '只支持本轮游戏创建的加密备份。请勿导入其他钱包。')
  // Canonicalize to avoid duplicate case-insensitive keys or unknown KDF options.
  const canonical={version:3,address:k.address,Crypto:{cipher:'aes-128-ctr',cipherparams:{iv:c.cipherparams.iv},
    ciphertext:c.ciphertext,mac:c.mac,kdf:'scrypt',kdfparams:{n:limits.N,r:8,p:1,dklen:32,salt:p.salt}}}
  return {address:getAddress('0x'+k.address),json:JSON.stringify(canonical)}
}
export async function newPlayer(password){
  check(password.length>=10 && password.trim().length>=10,'请设置至少 10 位、只用于本次测试的密码。')
  const w=new Wallet(hexlify(randomBytes(32)))
  const keystore=JSON.parse(await encryptKeystoreJson({address:w.address,privateKey:w.privateKey},password,{scrypt:limits}))
  const raw=JSON.stringify({type:prefix,network:chainId,round:roundId,keystore})
  inspectSave(raw)
  return {raw,address:w.address}
}
export async function unlock(raw,password){
  const {address,json}=inspectSave(raw)
  let result
  try{result=await decryptKeystoreJson(json,password)}catch{throw Error('密码不正确或备份已损坏。')}
  const wallet=new Wallet(result.privateKey)
  check(same(address,wallet.address),'账户与备份不匹配。')
  return wallet
}
export function backup(raw){
  const {address}=inspectSave(raw)
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  a.download='BlockShire-qa-001-'+address.slice(-8)+'.json'
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
export function keep(raw){
  inspectSave(raw)
  try{localStorage.setItem(prefix,raw);return localStorage.getItem(prefix)===raw}catch{return false}
}
export function saved(){
  try{const raw=localStorage.getItem(prefix);return {raw,...inspectSave(raw)}}catch{return null}
}
export function transport(endpoint){
  check(nodes.includes(endpoint),'未知节点')
  let seq=0
  return async function send(method,params=[]){
    const id=++seq
    const sendTx=method==='eth_sendRawTransaction'
    for(let i=0;i<3;i++){
      let res
      try{
        res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
          headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer',
          body:JSON.stringify({id,method,params,jsonrpc:'2.0'})})
      }catch{throw Error('无法连接测试网节点，请检查网络或切换节点。')}
      if(res.status===429&&!sendTx&&i<2){await new Promise(r=>setTimeout(r,800*(i+1)));continue}
      if(!res.ok)throw Error('节点 HTTP '+res.status+'，请稍后再试。')
      const payload=await res.json()
      check(payload.id===id,'节点请求编号不匹配。')
      if(payload.error){
        const err=new Error(String(payload.error.message||'节点请求失败').slice(0,130))
        err.code=payload.error.code;err.data=payload.error.data;err.rpcRejection=true;throw err
      }
      check('result' in payload,'节点返回内容不完整。')
      return payload.result
    }
  }
}
// Keep the key in a private closure. Every signed call must be part of the
// verified round, be rebuilt from the allow list, contain zero ETH and pass
// the same review displayed for an injected wallet.
export function gameWallet(signer,registry,abi,interfaces,requestRpc,approve){
  const account=signer.address
  const context={account,addresses:registry.addresses,contracts:interfaces}
  const lock=()=>{signer=null}
  let busy=false
  async function request({method,params=[]}){
    check(signer,'游戏账户已锁定，请重新解锁。')
    if(['eth_accounts','eth_requestAccounts'].includes(method))return [account]
    if(method!=='eth_sendTransaction'){
      check(/^eth_(chainId|call|getCode|blockNumber|getBalance|gasPrice|getTransactionCount|getTransactionReceipt|estimateGas|getBlockByNumber|getLogs)$/.test(method),'不支持此请求。')
      return requestRpc(method,params)
    }
    check(!busy,'请先完成上一笔操作。')
    busy=true
    try{
      const [tx]=params
      check(registry.roundId===roundId&&registry.chainId===chainId&&Number(tx.chainId)===chainId&&same(tx.from,account)&&BigInt(tx.value)===0n,'账户或网络不匹配。')
      const name=Object.keys(registry.addresses).find(k=>same(registry.addresses[k],tx.to))
      check(name&&abi[name],'仅允许调用本轮游戏合约。')
      const action=interfaces[name].interface.parseTransaction({data:tx.data})
      check(action,'无法识别此操作。')
      const expected=buildTx(context,{name,method:action.name,args:[...action.args]})
      check(expected.data===tx.data&&same(tx.to,expected.to),'交易参数不匹配。')
      const gasLimit=BigInt(tx.gas)
      check(gasLimit>0n&&gasLimit<=3000000n,'Gas 用量异常，请稍后重试。')
      const [chain,nonce,gas,eth]=await Promise.all([requestRpc('eth_chainId'),requestRpc('eth_getTransactionCount',[account,'pending']),
        requestRpc('eth_gasPrice'),requestRpc('eth_getBalance',[account,'latest'])])
      check(Number(chain)===chainId,'请使用 Base Sepolia 节点。')
      const price=BigInt(gas)*12n/10n+1n
      const fee=price*gasLimit
      check(fee<=1000000000000000n,'本次执行费上限超过 0.001 测试 ETH，请稍后再试。')
      check(BigInt(eth)>fee,'请先补充 Base Sepolia 测试 ETH 支付 Gas。')
      if(!(await approve({name,method:action.name,account,fee,to:tx.to,args:[...action.args]})))throw Error('已取消，没有发送交易。')
      check(signer,'账户已锁定。')
      const signed=await signer.signTransaction({type:0,chainId,nonce:Number(nonce),to:expected.to,data:expected.data,gasLimit,gasPrice:price,value:0n})
      const hash=keccak256(signed)
      check(signer,'账户已锁定。')
      try{
        const received=await requestRpc('eth_sendRawTransaction',[signed])
        check(same(received,hash),'节点未确认交易编号。')
        return hash
      }catch(e){
        if(e.rpcRejection&&!/already known|known transaction/i.test(e.message))throw e
        // Transport may have timed out after accepting a signed transaction.
        // Preserve its exact hash for receipt reconciliation; never resubmit.
        return hash
      }
    }finally{busy=false}
  }
  return {request,lock,localGame:true}
}
