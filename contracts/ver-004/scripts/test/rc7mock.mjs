// Local rehearsal only. The only RPC endpoint is the child Anvil process.
import {spawn} from 'node:child_process'
import {readFileSync,existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {id,toBeHex,toQuantity} from 'ethers'
import {wrapper,circleUSDC} from '../deploy-core.mjs'
const resolve=rel=>fileURLToPath(new URL(rel,import.meta.url))
const rpcPort=Number(process.env.RC7_PORT||19849)
if(!Number.isInteger(rpcPort)||rpcPort<1024||rpcPort>65535)throw Error('Invalid local port')
const base=5000000n,price=6000000n,priority=1000000n
const child=spawn('anvil',['--silent','--chain-id','84532','--host','127.0.0.1','--port',String(rpcPort),
 '--block-time','0.2','--base-fee',String(base),'--gas-price',String(price),'--gas-limit','60000000'],{stdio:['ignore','ignore','inherit']})
let next=0,admin,submitted=false,raw=0
const calls=new Set(['eth_getCode','eth_call','eth_getBlockByNumber','eth_getBlockByHash','eth_estimateGas','eth_getBalance',
  'eth_getTransactionByHash','eth_getTransactionCount','eth_getTransactionReceipt','eth_getBlockReceipts','eth_getLogs',
  'eth_feeHistory','eth_blockNumber','eth_chainId','eth_getStorageAt','eth_getProof','web3_clientVersion','net_version'])
const l1=id('getL1FeeUpperBound(uint256)').slice(0,10)
const codeOf=name=>{
  for(const out of ['out','out-qa']){
    const path=resolve('../../'+out+'/'+name+'.sol/'+name+'.json')
    if(existsSync(path))return JSON.parse(readFileSync(path)).deployedBytecode.object
  }
  throw Error('Missing '+name+' artifact')
}
async function rpc(method,params=[]){
  if(child.exitCode!==null)throw Error('Anvil stopped')
  const resp=await fetch('http://127.0.0.1:'+rpcPort,{method:'POST',redirect:'error',headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:++next,method,params})})
  const msg=await resp.json()
  if(msg.error)throw Error(msg.error.message)
  return msg.result
}
async function request({method,params=[]}){
  if(method==='eth_accounts'||method==='eth_requestAccounts')return [admin]
  if(method==='wallet_getCapabilities')return {'0x14a34':{atomic:{status:'supported'}}}
  if(method==='eth_gasPrice')return toQuantity(price)
  if(method==='eth_maxPriorityFeePerGas')return toQuantity(priority)
  if(method==='eth_getBlockByNumber'&&['safe','finalized'].includes(params[0]))params=['latest',!!params[1]]
  if(method==='eth_call'&&(params[0]?.data??params[0]?.input??'').slice(0,10).toLowerCase()===l1){
    const bytes=BigInt((params[0].data??params[0].input).slice(10).replace(/^/,'0x'))
    return toBeHex((bytes+140n)*1000000n,32)
  }
  if(method==='eth_sendTransaction'){
    const tx={...params[0]}
    if(submitted||tx.from?.toLowerCase()!==admin.toLowerCase()||tx.to!=null||!(tx.data??tx.input)?.length||
      BigInt(tx.chainId??84532)!==84532n)throw Error('Only one admin contract creation is allowed')
    if(!tx.gasPrice&&!tx.maxFeePerGas)tx.gasPrice=toQuantity(price)
    if(!tx.gas)tx.gas=toQuantity(BigInt(await rpc('eth_estimateGas',[tx]))*120n/100n)
    const result=await rpc(method,[tx])
    submitted=true
    console.error('admin creation',result)
    return result
  }
  if(method==='eth_sendRawTransaction'){
    const result=await rpc(method,params)
    console.error('raw',++raw,result)
    return result
  }
  if(!calls.has(method))throw Error('Unsupported local method '+method)
  return rpc(method,params)
}
const stop=()=>{if(child.exitCode===null)child.kill()}
process.on('exit',stop)
process.on('SIGINT',()=>process.exit(130));process.on('SIGTERM',()=>process.exit(143))
try {
  for(let i=0;i<70;i++){
    await delay(40)
    if(child.exitCode!==null)throw Error('Local Anvil startup failed')
    const version=await rpc('web3_clientVersion').catch(()=>null)
    if(/anvil/i.test(version))break
    if(i===69)throw Error('Failed to start Anvil')
  }
  if(BigInt(await rpc('eth_chainId'))!==84532n)throw Error('Wrong local chain')
  ;[admin]=await rpc('eth_accounts')
  await rpc('anvil_setCode',[wrapper,codeOf('RehearsalWrapper')])
  await rpc('anvil_setCode',[circleUSDC,codeOf('RehearsalUSDC')])
  await rpc('anvil_mine',['0x1'])
  console.error('ready',admin,'port',rpcPort)
  const lines=createInterface({input:process.stdin,crlfDelay:Infinity})
  for await(const line of lines){
    if(!line.trim())continue
    try{console.log(JSON.stringify({result:await request(JSON.parse(line))}))}
    catch(e){console.log(JSON.stringify({error:e.message.slice(0,300)}))}
  }
}finally{stop()}
