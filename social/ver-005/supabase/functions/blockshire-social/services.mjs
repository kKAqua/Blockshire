import {chainId} from '../_shared/social-config.mjs'

export function database(url,secret,send=fetch){
  return async (p_scope,p_actor,p_action,p_data)=>{
    const res=await send(url+'/rest/v1/rpc/blockshire_social',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(5500),
      headers:{'Content-Type':'application/json',apikey:secret,
        ...(secret.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+secret})},
      body:JSON.stringify({p_scope,p_actor,p_action,p_data})
    })
    const payload=await res.json()
    if(!res.ok)throw Error(payload?.code==='P0001'?payload.message:'offline')
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('offline')
    return payload
  }
}
// Only the deployment operator chooses the read-only RPC and Genesis address.
// Query both roles at the same height. Neither message data nor session material
// reaches the RPC. Readers remain available during temporary chain outages.
export function permissions(rpc,genesis,ethers,send=fetch){
  const abi=new ethers.Interface(['function owner() view returns(address)','function active(address) view returns(bool)'])
  return async(actor,peer)=>{
    const signal=AbortSignal.timeout(6000)
    async function read(method,params=[]){
      const res=await send(rpc,{method:'POST',headers:{'Content-Type':'application/json'},signal,
        redirect:'error',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
      const result=await res.json()
      if(!res.ok||result.error||typeof result.result!=='string')throw Error('offline')
      return result.result
    }
    const [id,height]=await Promise.all([read('eth_chainId'),read('eth_blockNumber')])
    if(Number(id)!==chainId||!/^0x[0-9a-f]+$/i.test(height))throw Error('offline')
    async function call(method,args=[]){
      const data=abi.encodeFunctionData(method,args)
      return abi.decodeFunctionResult(method,await read('eth_call',[{to:genesis,data},height]))[0]
    }
    const [owner,active,receiving]=await Promise.all([call('owner'),call('active',[actor]),peer&&call('active',[peer])])
    const official=actor===owner.toLowerCase()
    return {official,sender:official||active,recipient:!!peer&&(peer===owner.toLowerCase()||receiving)}
  }
}
