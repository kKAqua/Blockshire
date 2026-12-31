// Single writer, dedicated Base Sepolia sponsor. Put behind an HTTPS rate-limited proxy.
// The gateway verifies both EIP-712 signatures and all action limits during simulation
// and again at execution. No client-supplied transaction fields or allowance requests.
import {createServer} from 'node:http'
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Interface,JsonRpcProvider,Wallet,ZeroAddress,getAddress,keccak256} from 'ethers'

export const relayABI=[
  'function execute((address player,address key,uint256 farm,uint256 permissions,uint256 seedLimit,uint256 itemLimit,uint256 actionLimit,uint256 validAfter,uint256 validUntil,uint256 epoch,uint256 revision) grant,bytes approval,uint256 nonce,uint256 deadline,(address target,bytes data)[] calls,bytes signature)'
]
const abi=new Interface(relayABI), chainId=84532n, day=86400000
const digest=/^0x[0-9a-f]{64}$/
class Refusal extends Error{
  constructor(status,message){super(message);this.status=status}
}
function enforce(ok,status,message){if(!ok)throw new Refusal(status,message)}
function decode(data){
  if(typeof data==='string'&&data.length<=24576&&/^0x[0-9a-f]+$/i.test(data)){
    try{
      const args=abi.decodeFunctionData('execute',data)
      if(args.calls.length>=1&&args.calls.length<=9&&args.grant.player!==ZeroAddress&&
         abi.encodeFunctionData('execute',args)===data.toLowerCase())return args.grant.player
    }catch{/* Discard malformed or noncanonical ABI. */}
  }
  throw new Refusal(400,'Expected a canonical signed game batch')
}

export function createRelay({provider,sponsor,gateway,codeHash,file,now=Date.now,
  walletGas=30000000,dailyGas=300000000,maxGas=4000000,cooldownMs=1000,maxFeeWei=1000000000}){
  const to=getAddress(gateway),from=getAddress(sponsor.address)
  const scope=[chainId,to,codeHash,from].join('/')
  enforce(to!==ZeroAddress&&to!==from&&isAbsolute(file)&&digest.test(codeHash)&&codeHash!==keccak256('0x')&&
    [walletGas,dailyGas,maxGas,cooldownMs,maxFeeWei].every(x=>Number.isSafeInteger(x)&&x>0),500,'Check relay configuration')
  let state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{scope,next:0,rows:[]}
  enforce(state.scope===scope&&Number.isSafeInteger(state.next)&&Array.isArray(state.rows)&&
    state.rows.every(x=>digest.test(x.id)&&digest.test(x.hash)&&Number.isSafeInteger(x.time)&&
      Number.isSafeInteger(x.gas)&&x.gas>0&&getAddress(x.player)===x.player),500,'Check relay state')
  function lookup(id){
    const row=state.rows.find(x=>x.id===id)
    return row?{id,hash:row.hash}:null
  }
  async function send(data){
    const player=decode(data)
    enforce(player!==from,400,'Sponsor is not a player')
    const id=keccak256(data),known=lookup(id)
    if(known)return known
    const time=now(),start=Math.floor(time/day)*day
    const rows=state.rows.filter(x=>x.time>=start-day)
    const last=rows.findLast(x=>x.player===player)
    enforce(!last||time-last.time>=cooldownMs&&await provider.getTransactionReceipt(last.hash),429,
      'Wait for your previous game action')
    const network=await provider.getNetwork()
    enforce(network.chainId===chainId&&keccak256(await provider.getCode(to))===codeHash,503,'Check deployment')
    const tx={to,from,value:0n,data,gasLimit:BigInt(maxGas)}
    let estimate
    try{
      await provider.call(tx)
      estimate=await provider.estimateGas(tx)
    }catch(error){
      if(error.code==='CALL_EXCEPTION')throw new Refusal(422,'Game batch failed simulation')
      throw error
    }
    const gas=Number((estimate*12n+9n)/10n)
    const today=rows.filter(x=>x.time>=start)
    const total=who=>today.reduce((sum,x)=>sum+(!who||x.player===who?x.gas:0),0)
    enforce(gas>0&&gas<=maxGas&&total(player)+gas<=walletGas&&total()+gas<=dailyGas,429,'Sponsor gas limit')
    const {maxFeePerGas,maxPriorityFeePerGas}=await provider.getFeeData()
    enforce(maxFeePerGas>0n&&maxFeePerGas<=BigInt(maxFeeWei)&&maxPriorityFeePerGas!=null&&
      maxPriorityFeePerGas<=maxFeePerGas,503,'Sponsor fee limit')
    const nonce=await provider.getTransactionCount(from,'pending')
    enforce(nonce>=state.next,503,'Unresolved sponsor transaction')
    const raw=await sponsor.signTransaction({to,data,chainId,nonce,gasLimit:BigInt(gas),
      type:2,value:0n,maxFeePerGas,maxPriorityFeePerGas})
    const hash=keccak256(raw)
    // Persist only the reservation and deterministic hash before the network call.
    // A lost response can be reconciled by hash. Never reuse an uncertain nonce.
    rows.push({player,id,time,gas,hash})
    const updated={scope,rows,next:nonce+1}
    writeFileSync(file+'.new',JSON.stringify(updated),{mode:0o600,flush:true})
    renameSync(file+'.new',file)
    state=updated
    const sent=await provider.broadcastTransaction(raw)
    enforce(sent.hash===hash,503,'Check transaction status')
    return {id,hash}
  }
  let queue=Promise.resolve(),depth=0
  async function submit(data){
    enforce(depth<16,429,'Relay busy')
    depth++
    const pending=queue.then(()=>send(data))
    queue=pending.catch(()=>{})
    try{return await pending}finally{depth--}
  }
  return {submit,lookup}
}

export function sessionServer(relay,origin){
  enforce(new URL(origin).origin===origin&&origin.startsWith('https://'),500,'Check game origin')
  const server=createServer({headersTimeout:5000,requestTimeout:10000},async(req,res)=>{
    const reply=(status,body)=>{res.writeHead(status);res.end(JSON.stringify(body))}
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    try{
      enforce(req.headers.origin===origin,403,'Unexpected origin')
      res.setHeader('Access-Control-Allow-Origin',origin)
      res.setHeader('Access-Control-Allow-Headers','Content-Type')
      res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS')
      const route=new URL(req.url,'http://localhost')
      enforce(route.pathname==='/session',404,'Unknown endpoint')
      if(req.method==='OPTIONS')return reply(204)
      if(req.method==='GET'){
        const id=route.searchParams.get('id')
        enforce(digest.test(id),400,'Invalid batch ID')
        const result=relay.lookup(id)
        enforce(result,404,'Unknown batch')
        return reply(200,result)
      }
      enforce(req.method==='POST'&&/^application\/json(?:;|$)/i.test(req.headers['content-type']),400,'Expected JSON')
      const parts=[]
      let bytes=0
      for await(const part of req){
        bytes+=part.length
        enforce(bytes<=25000,413,'Oversized batch')
        parts.push(part)
      }
      let payload
      try{payload=JSON.parse(Buffer.concat(parts).toString())}catch{}
      enforce(payload&&Object.keys(payload).length===1&&Object.hasOwn(payload,'data'),400,'Expected data')
      return reply(200,await relay.submit(payload.data))
    }catch(error){
      if(error instanceof Refusal)return reply(error.status,{error:error.message})
      return reply(503,{error:'Check transaction status before continuing'})
    }
  })
  server.maxConnections=64
  return server
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const env=key=>process.env['BLOCKSHIRE_RELAY_'+key]
    const num=key=>env(key)==null?undefined:Number(env(key))
    if(new URL(env('RPC')).protocol!=='https:')throw Error()
    const provider=new JsonRpcProvider(env('RPC'),Number(chainId),{cacheTimeout:-1})
    const relay=createRelay({provider,sponsor:new Wallet(env('KEY')),gateway:env('GATEWAY'),
      codeHash:env('HASH'),file:env('STATE'),walletGas:num('WALLET_GAS'),dailyGas:num('DAILY_GAS'),
      maxGas:num('MAX_GAS'),cooldownMs:num('COOLDOWN_MS'),maxFeeWei:num('MAX_FEE_WEI')})
    sessionServer(relay,env('ORIGIN')).listen(8787,'127.0.0.1')
  }catch{
    console.error('Check BLOCKSHIRE_RELAY_* configuration and private state file')
    process.exitCode=1
  }
}
