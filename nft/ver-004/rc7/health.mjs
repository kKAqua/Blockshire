// Read-only probes. Neither switching RPCs here nor confirming the status of
// a previous request can ever replay a call or change wallet preferences.
export const sources=['https://sepolia.base.org','https://base-sepolia-rpc.publicnode.com']
const check=(ok,message)=>{if(!ok)throw Error(message)}
export async function limitedRead(send,method,params=[],timeout=7500){
 check(['eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_chainId','eth_accounts'].includes(method),'仅限节点检测')
 let timer
 try{
  const deadline=new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('读取超时')),timeout)})
  return await Promise.race([send(method,params),deadline])
 }finally{clearTimeout(timer)}
}
export async function chooseReadSource(nodes,read,report){
 // The first responsive source gets the entire check at one block.
 // On failure, discard that result and start again on another node.
 const pending=new Map(nodes.map(({send,name})=>[name,(async()=>{
  try{
   const [network,height]=await Promise.all(['eth_chainId','eth_blockNumber'].map(method=>limitedRead(send,method)))
   check(BigInt(network)===84532n&&BigInt(height)>0n,'网络或区块高度异常')
   return {send,name}
  }catch(error){return {name,error}}
 })()]))
 const issues=[]
 while(pending.size){
  const {send,name,error}=await Promise.race(pending.values())
  pending.delete(name)
  try{
   if(error)throw error
   report(name)
   const snapshot=await read(send)
   return {snapshot,send,name}
  }catch(e){issues.push(name+' '+String(e.message).slice(-130))}
 }
 throw Error(issues.join(' / '))
}
export async function checkWallet(send,account,genesis,reference){
 const failure='钱包节点未连接到相同的 Base Sepolia 记录，请检查钱包网络后再检测。'
 const [network,addresses]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>limitedRead(send,method)))
 check(BigInt(network)===84532n&&account&&account.toLowerCase()===addresses?.[0]?.toLowerCase(),'账户或网络已变化')
 const block='0x'+reference.block.toString(16)
 const head=await limitedRead(send,'eth_getBlockByNumber',[block,false])
 check(reference.hash&&head?.hash===reference.hash,failure)
 const code=await limitedRead(send,'eth_getCode',[genesis,block])
 check(typeof code==='string'&&/^0x[0-9a-f]+$/i.test(code),failure)
 return code
}
export async function reviewUnknown({account,send,pending,acknowledge,confirmed}){
 check(confirmed===true&&account&&pending(account)?.id===null,'请先核对钱包活动')
 const [network,accounts]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>limitedRead(send,method)))
 check(BigInt(network)===84532n&&accounts?.[0]?.toLowerCase()===account.toLowerCase(),'账户或网络已变化')
 check(pending(account)?.id===null&&await acknowledge(account),'请求状态已变化，请重新查看钱包。')
}
