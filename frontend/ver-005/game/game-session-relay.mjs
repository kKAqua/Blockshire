import {isHexString,keccak256} from '../ethers.min.js'

const hash=value=>isHexString(value,32)
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const waiting=()=>Object.assign(Error('Confirming sponsored actions. No need to submit again.'),{pending:true})
const mismatch='The sponsored receipt did not match this farm action.'

// The relay is a transport, never the source of truth. A return value, log
// substring or another transaction signed by this sponsor cannot mark success.
export function verifySessionReceipt({record,tx,receipt,gateway,account,abi}){
  check(tx?.chainId===84532n&&tx.value===0n&&same(tx.hash,record.hash)&&same(receipt.hash,record.hash)&&
    same(tx.to,gateway)&&same(receipt.to,gateway)&&same(receipt.from,tx.from)&&
    tx.blockNumber===receipt.blockNumber&&same(tx.blockHash,receipt.blockHash)&&
    same(keccak256(tx.data),record.id),mismatch)
  if(receipt.status===0)return false
  const logs=receipt.logs.filter(log=>same(log.address,gateway)&&!log.removed&&
    same(log.topics[0],abi.getEvent('Executed').topicHash))
  check(receipt.status===1&&logs.length===1,mismatch)
  const event=abi.parseLog(logs[0])?.args
  check(event&&same(event.player,account)&&same(event.grantId,record.grantId)&&
    event.nonce===BigInt(record.nonce)&&event.count===BigInt(record.count),mismatch)
  return true
}

// Only the public commitment and receipt coordinates survive a reload in
// this tab. Never store the signed payload, the grant or the temporary key.
export function sessionRelay({gateway,relayURL,account,provider,abi,identity,canonical,finish,
    transport=globalThis.fetch}){
  const key='bs:84532:005-dev:session:'+gateway.toLowerCase()+':'+account.toLowerCase()
  let record,steps,issue
  try{
    const r=JSON.parse(sessionStorage.getItem(key))
    if(hash(r?.id)&&hash(r.grantId)&&(!r.hash||hash(r.hash))&&Number.isSafeInteger(r.nonce)&&r.nonce>=0&&
        Number.isInteger(r.count)&&r.count>=1&&r.count<=9&&Number.isSafeInteger(r.deadline)&&
        r.deadline>0&&r.deadline<Math.floor(Date.now()/1000)+3600)record=r
  }catch{}
  function save(value){
    record=value
    try{
      if(value)sessionStorage.setItem(key,JSON.stringify(value))
      else sessionStorage.removeItem(key)
    }catch{}
  }
  const pending=()=>record&&{id:record.id,session:true,issue}
  async function request(r,data){
    const options={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(12000)}
    if(data)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})})
    const res=await transport(data?relayURL:relayURL+'?id='+r.id,options)
    if(!res.ok)return res.status
    const body=await res.json()
    if(record===r&&same(body.id,r.id)&&hash(body.hash)){
      r.hash=body.hash
      save(r)
    }
    return res.status
  }
  async function reconcile(){
    const r=record
    if(!r)return
    await identity()
    if(!r.hash)await request(r).catch(()=>{})
    const receipt=r.hash&&await provider.getTransactionReceipt(r.hash)
    let mismatchFound=false
    if(receipt){
      const [tx]=await Promise.all([provider.getTransaction(r.hash),canonical(receipt.blockNumber,receipt.blockHash)])
      await identity()
      if(r!==record)throw waiting()
      if(tx){
        let ok
        try{ok=verifySessionReceipt({record:r,tx,receipt,gateway,account,abi})}
        catch{
          // A wrong hash does not prove that the signed intent failed.
          delete r.hash
          save(r)
          mismatchFound=true
        }
        if(!mismatchFound){
          save(null)
          check(ok,'Sponsored actions reverted together. Check your supplies and refresh.')
          finish(r,steps,receipt.blockNumber,true)
          steps=null
          return
        }
      }
    }
    // If a POST was interrupted we cannot infer rejection from a 404. Once
    // the signed deadline has elapsed, force a full snapshot before any write.
    const latest=await provider.getBlock('latest')
    if(latest&&latest.timestamp>r.deadline){
      await canonical(latest.number,latest.hash)
      await identity()
      if(record===r){
        save(null)
        steps=null
        finish(r,null,latest.number,false)
        throw Error('Session result unverified. Check your updated farm before another action.')
      }
    }
    if(mismatchFound)throw Error(mismatch)
    throw waiting()
  }
  async function submit({data,grantId,nonce,deadline,work},notify){
    check(!record,'Check the previous game session request.')
    const r={id:keccak256(data),grantId,nonce:Number(nonce),deadline:Number(deadline),count:work.length}
    steps=work
    issue=undefined
    save(r)
    notify('Sending '+work.length+' sponsored action'+(work.length===1?'':'s')+'…')
    const status=await request(r,data).catch(()=>0)
    if(!r.hash){
      issue=status===429?'Sponsor limit reached. Checking until the signed request expires.':
        status===422?'Simulation declined. Checking until the signed request expires.':'Checking the relay. Do not resubmit.'
      notify(issue)
      throw waiting()
    }
    notify('Confirming sponsored actions on Base Sepolia…')
    // Keep accepting clicks into the local queue while awaiting this receipt.
    for(let i=0;i<6;i++){
      if(i)await new Promise(resolve=>setTimeout(resolve,1150))
      try{return await reconcile()}
      catch(error){if(!error.pending||i===5)throw error}
    }
  }
  // Recovery may outlive the local queue. Retain only in-memory steps for this grant.
  return {pending,submit,reconcile,submitted:id=>record?.grantId===id&&steps?steps:[]}
}
