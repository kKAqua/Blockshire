// Public climate only. Never send a wallet address, account query, signature
// or transaction to this endpoint. Never install this response as player state.
const endpoint='https://sepolia.base.org'
export function createWorldFeed(home,request=globalThis.fetch){
  const {target,interface:abi}=home
  let verified=false,sequence=0
  return async function read(farm,after){
    if(!/^0x[0-9a-f]{40}$/i.test(target))throw Error('Missing world contract.')
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),3200)
    async function rpc(method,params){
      const id=++sequence
      const result=await request(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
        cache:'no-store',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
      if(!result.ok)throw Error('Base Sepolia unavailable.')
      const reply=await result.json()
      if(reply.id!==id||reply.jsonrpc!=='2.0'||reply.error||typeof reply.result!=='string')
        throw Error('Invalid Base Sepolia response.')
      return reply.result
    }
    try{
      const [chain,height]=await Promise.all([verified?'0x14a34':rpc('eth_chainId',[]),rpc('eth_blockNumber',[])])
      if(Number(chain)!==84532||!/^0x[0-9a-f]+$/i.test(height))throw Error('Wrong network.')
      verified=true
      const blockTag=Number(height)
      if(!Number.isSafeInteger(blockTag)||blockTag<=after)return null
      const data=abi.encodeFunctionData('currentWorld',[farm])
      const output=await rpc('eth_call',[{to:target,data},height])
      const [calendar,weather]=abi.decodeFunctionResult('currentWorld',output)
      return {blockTag,calendar,weather}
    }finally{clearTimeout(timer)}
  }
}
