import {isAddress,validLetter} from './mail-core.mjs?v=d04b8ba9a86d74f4'
import {generateBackup,recoverBackup,hex,seal,senderIndex,unseal} from './sealed-crypto.mjs?v=d04b8ba9a86d74f4'

const key='(bytes public_key,uint64 valid_before,uint8 algorithm)'
const letter='(address from,address to,bytes32 keyIndex,bytes32 sessionId,uint64 sentAt,bool official,bytes encryptedMessage,bool feedback)'
export const sealedABI=[
  'function genesis() view returns(address)',
  'function currentKeyIndex(address) view returns(bytes32)',
  'function getUserPublicKey(address,bytes32) view returns('+key+')',
  'function updatePublicKey(bytes32,'+key+')',
  'function revokeKey(bytes32)',
  'function sendMessage(address,bytes32,bytes32,bytes)',
  'function feedbackTarget() view returns(address)',
  'function sendFeedback(address,bytes32,bytes32,bytes)',
  ...['inbox','sent','feedback'].flatMap(name=>['function '+name+'Count(address) view returns(uint256)',
    'function '+name+'At(address,uint256) view returns'+letter])
]
const check=(ok,message)=>{if(!ok)throw Object.assign(Error(message),{sealed:true})}
const version=id=>typeof id==='string'&&/^0x[0-9a-f]{64}$/.test(id)&&!/^0x0{64}$/.test(id)
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase()
const storageError='Local key storage is unavailable. Allow site storage or use a different browser.'
const unavailable='Sealed mail is unavailable for this game.'
const networkError='Could not verify sealed mail. Check your connection and retry.'
const missing='Restore this letter key from its backup on this device.'
const invalidLetter='The sealed letter could not be authenticated.'
const txError='Transaction not confirmed. Check your wallet and refresh before retrying.'
const unsupported='This browser needs Web Crypto with X25519 support in a secure context.'
const isLocalKey=k=>k?.type==='private'&&!k.extractable&&k.algorithm?.name==='X25519'&&k.usages?.includes('deriveBits')

// Never serialize an unwrapped private key to Web Storage. IndexedDB supports
// structured cloning of non-extractable CryptoKeys, including their usage flags.
export function deviceKeys(){
  const run=(mode,operation)=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('blockshire-sealed-v1',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('keys')
    open.onerror=open.onblocked=()=>reject(Error(storageError))
    open.onsuccess=()=>{
      const db=open.result
      try{
        const tx=db.transaction('keys',mode)
        const req=operation(tx.objectStore('keys'))
        tx.oncomplete=()=>resolve(req.result)
        tx.onerror=tx.onabort=()=>reject(Error(storageError))
      }catch(e){reject(e)}
      finally{db.close()}
    }
  })
  return {
    get:k=>run('readonly',s=>s.get(k)),
    put:(k,v)=>run('readwrite',s=>s.put(v,k)),
    delete:k=>run('readwrite',s=>s.delete(k)),
    keys:prefix=>run('readonly',s=>s.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff')))
  }
}

export function createSealed({account,genesis,provider,ethers,identity,transact,config,store=deviceKeys()}){
  const {address,codeHash}=config??{}
  if(!isAddress(address)||!version(codeHash)||!isAddress(account)||!isAddress(genesis)||
     same(address,genesis)||same(address,account))return {configured:false,account}
  const actor=ethers.getAddress(account),post=ethers.getAddress(address)
  const scope=['blockshire','sealed','v1','84532',genesis.toLowerCase(),post.toLowerCase()].join(':')
  const ownerScope=scope+':'+actor.toLowerCase(),prefix=ownerScope+':'
  const c=new ethers.Contract(post,sealedABI,provider)
  let prepared,busy=false

  async function verify(){
    await identity()
    const [network,blockTag]=await Promise.all([provider.getNetwork(),provider.getBlockNumber()])
    check(network.chainId===84532n,unavailable)
    const at={blockTag}
    const [code,round]=await Promise.all([provider.getCode(post,blockTag),c.genesis(at)])
    check(code!=='0x'&&ethers.keccak256(code)===codeHash&&same(round,genesis),unavailable)
    return at
  }
  async function guarded(fn,msg=networkError){
    try{return await fn()}
    catch(e){
      if(e?.sealed)throw e
      if(e?.code===4001||e?.code==='ACTION_REJECTED')throw Error('Cancelled in wallet.')
      if(e?.name==='NotSupportedError')throw Error(unsupported)
      throw Error(msg)
    }
  }
  async function local(fn){
    try{return await fn()}catch{check(false,storageError)}
  }
  async function save(id,privateKey){
    check(version(id)&&isLocalKey(privateKey),storageError)
    await local(()=>store.put(prefix+id,privateKey))
    check(isLocalKey(await local(()=>store.get(prefix+id))),storageError)
  }
  async function ids(){
    const names=await local(()=>store.keys(prefix))
    return names.filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)).filter(version)
  }
  async function mutate(fn){
    check(!busy,'Finish the previous action first.')
    busy=true
    try{return await fn()}finally{busy=false}
  }
  async function submit(method,args,title){
    const data=c.interface.encodeFunctionData(method,args)
    await identity()
    check(await transact({to:post,data,title})===true,txError)
    return true
  }
  async function pub(wallet,keyIndex,at){
    const [publicKey,,algo]=await c.getUserPublicKey(wallet,keyIndex,at)
    check(algo===2n&&ethers.isHexString(publicKey,32)&&ethers.sha256(publicKey)===keyIndex,
      'Invalid letter key. Ask the player to register a new key.')
    return {keyIndex,publicKey}
  }
  function parse(folder,id,row){
    const [from,to,index,sessionId,when,official,envelope,feedback]=row
    check(typeof feedback==='boolean'&&(folder!=='feedback'||feedback),invalidLetter)
    check(same(folder==='sent'?from:to,actor)&&isAddress(from)&&isAddress(to)&&version(index)&&version(sessionId),
      invalidLetter)
    const keyIndex=folder==='sent'?senderIndex(envelope):index
    return {info:{from,to,sentAt:Number(when),official,feedback,id:String(id),keyIndex},envelope,
      meta:{scope,from,to,keyIndex:index,sessionId,feedback}}
  }
  const folderOk=f=>check(f==='sent'||f==='inbox'||f==='feedback','Unknown mailbox.')
  const registered='Register your letter key before sending.'
  const changedAdmin='The administrator has changed. Reopen Feedback and review the new address.'
  const deliver=(feedback,to,subject,body)=>mutate(()=>guarded(async()=>{
      check(validLetter([to,subject,body],actor),'Check the recipient, subject and message.')
      const receiver=ethers.getAddress(to)
      const at=await verify()
      if(feedback)check(same(await c.feedbackTarget(at),receiver),changedAdmin)
      const [mine,theirs]=await Promise.all([c.currentKeyIndex(actor,at),c.currentKeyIndex(receiver,at)])
      check(version(mine),registered)
      check(version(theirs),feedback?'The administrator has not enabled encrypted feedback.':'This player has no active letter key. Nothing was sent.')
      check(isLocalKey(await local(()=>store.get(prefix+mine))),missing)
      const [sender,recipient]=await Promise.all([pub(actor,mine,at),pub(receiver,theirs,at)])
      const sessionId=hex(crypto.getRandomValues(new Uint8Array(32)))
      const meta={scope,from:actor,to:receiver,keyIndex:theirs,sessionId,feedback}
      const envelope=await seal(meta,sender,recipient,subject,body)
      // No subject, message or key material may enter the transaction adapter.
      if(feedback){
        check(same(await c.feedbackTarget(),receiver),changedAdmin)
        return submit('sendFeedback',[receiver,theirs,sessionId,envelope],'Send encrypted feedback to the administrator')
      }
      return submit('sendMessage',[receiver,theirs,sessionId,envelope],'Send sealed letter')
    },txError))
  return {
    configured:true,account:actor,
    status:()=>guarded(async()=>{
      const at=await verify()
      const [index,localKeys]=await Promise.all([c.currentKeyIndex(actor,at),ids()])
      const keyIndex=version(index)?index:null
      const ready=!!keyIndex&&localKeys.includes(keyIndex)&&isLocalKey(await local(()=>store.get(prefix+index)))
      return {keyIndex,ready,localKeys}
    }),
    prepareKey:()=>mutate(()=>guarded(async()=>{
      prepared=null
      check(globalThis.crypto?.subtle,unsupported)
      const previous=await c.currentKeyIndex(actor,await verify())
      const {keyIndex,publicKey,privateKey,backup,code}=await generateBackup(ownerScope)
      prepared={keyIndex,publicKey,privateKey,previous}
      return {keyIndex,backup,code}
    })),
    discardKey(index){if(!busy&&prepared?.keyIndex===index)prepared=null},
    publishKey:index=>mutate(()=>guarded(async()=>{
      const next=prepared
      check(next&&next.keyIndex===index,'Create and save a new backup first.')
      const prior=await c.currentKeyIndex(actor,await verify())
      check(prior===next.previous,'Your key changed on another device. Refresh Keys first.')
      // Commit locally before submitting. A failed storage write must never
      // leave a player with a newly published but inaccessible key.
      await save(index,next.privateKey)
      await submit('updatePublicKey',[index,[next.publicKey,2n**64n-1n,2]],'Register sealed mail key')
      prepared=null
      return true
    },txError)),
    restore:(backup,code)=>mutate(()=>guarded(async()=>{
      const message='Check your wallet, backup file and recovery code.'
      let recovered
      try{recovered=await recoverBackup(ownerScope,backup,code)}
      catch(e){check(false,e?.name==='NotSupportedError'?unsupported:message)}
      const at=await verify()
      await pub(actor,recovered.keyIndex,at)
      await identity()
      await save(recovered.keyIndex,recovered.privateKey)
      return recovered.keyIndex
    })),
    forgetKey:index=>mutate(()=>guarded(async()=>{
      check(version(index),missing)
      await identity()
      await local(()=>store.delete(prefix+index))
      return true
    })),
    revokeKey:index=>mutate(()=>guarded(async()=>{
      check(version(index)&&index===await c.currentKeyIndex(actor,await verify()),
        'Your key has changed. Refresh Keys first.')
      return submit('revokeKey',[index],'Revoke sealed mail key')
    },txError)),
    // Never infer an official destination from a friend, profile or local config.
    feedbackTarget:()=>guarded(async()=>{
      const at=await verify()
      const address=await c.feedbackTarget(at)
      check(isAddress(address),'There is no administrator available for feedback.')
      const current=await c.currentKeyIndex(address,at)
      const ready=version(current)
      if(ready)await pub(address,current,at)
      await identity()
      return {address,ready}
    }),
    send:(to,subject,body)=>deliver(false,to,subject,body),
    sendFeedback:(expectedAdmin,subject,body)=>deliver(true,expectedAdmin,subject,body),
    page:(folder,before=null,limit=5)=>guarded(async()=>{
      folderOk(folder)
      const at=await verify()
      const total=Number(await c[folder+'Count'](actor,at))
      const cursor=before===null?total:Number(before)
      check(Number.isSafeInteger(total)&&Number.isSafeInteger(cursor)&&cursor>=0&&cursor<=total&&
        Number.isInteger(limit)&&limit>=1&&limit<=10,'Refresh the letter list.')
      const keys=new Set(await ids()),start=Math.max(0,cursor-limit)
      const items=await Promise.all(Array.from({length:cursor-start},async(_,n)=>{
        const i=cursor-1-n
        const {info}=parse(folder,i,await c[folder+'At'](actor,i,at))
        return {...info,locked:!keys.has(info.keyIndex)}
      }))
      await identity()
      return {items,next:start?String(start):null,total}
    }),
    open:(folder,id)=>guarded(async()=>{
      folderOk(folder)
      check(typeof id==='string'&&/^(0|[1-9]\d{0,15})$/.test(id),invalidLetter)
      const at=await verify()
      const {info,envelope,meta}=parse(folder,id,await c[folder+'At'](actor,BigInt(id),at))
      const key=await local(()=>store.get(prefix+info.keyIndex))
      check(isLocalKey(key),missing)
      const contents=await unseal(meta,envelope,key,folder==='sent')
      await identity()
      return {...info,...contents}
    },invalidLetter)
  }
}
