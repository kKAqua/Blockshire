import {endpoint,chainId as network,loginMessage,sessionSeconds} from './social-config.mjs?v=d04b8ba9a86d74f4'

const errors={
  unconfigured:'Social sync is not available for this game.',
  unauthorized:'Your social session expired. Sign in again.',
  offline:'Social sync is unavailable. Check your connection and retry.',
  denied:'Wallet sign-in was cancelled or the account changed.',
  invalid:'Check the player wallet and letter.',
  forbidden:'This wallet cannot perform that action.',
  cooldown:'Please wait before sending another letter.',
  rate_limited:'Too many attempts. Try again in a few minutes.',
  conflict:'This request has already been processed.'
}
function failure(code){
  if(!Object.hasOwn(errors,code))code='offline'
  return Object.assign(Error(errors[code]),{code})
}
const wallet=a=>typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a)&&!/^0x0{40}$/i.test(a)
const tokenPattern=/^[0-9a-f]{64}$/
export function createSocial({account,genesis,signMessage,chainId=network},env={}){
  const url=env.endpoint??endpoint,origin=env.origin??globalThis.location?.origin
  const actor=account?.toLowerCase(),game=genesis?.toLowerCase()
  const configured=!!(wallet(actor)&&wallet(game)&&Number(chainId)===network&&signMessage&&
    /^https:\/\/[a-z0-9.-]+\/functions\/v1\/blockshire-social$/.test(url)&&origin)
  const key=['blockshire','005','social',url,network,game,actor].join(':')
  let session,friends=[],unread=0,cooldown=30,epoch=0,login,queue=Promise.resolve()
  // No address book or letter body in browser storage. Scope the credential
  // to this tab, deployment and wallet. A storage-denied tab can still sign in.
  function store(value){
    try{
      const storage=env.storage??globalThis.sessionStorage
      if(value)storage.setItem(key,JSON.stringify(value))
      else storage.removeItem(key)
    }catch{}
  }
  if(configured)try{
    const value=JSON.parse((env.storage??globalThis.sessionStorage).getItem(key))
    if(value&&tokenPattern.test(value.token)&&value.until>Date.now())session=value
  }catch{}
  const retries=new Map()
  function clear(){
    ++epoch
    session=undefined;friends=[];unread=0;cooldown=30;retries.clear()
    store(null)
  }
  function connected(){
    if(session&&session.until<=Date.now())clear()
    return !!session
  }
  async function post(action,data,token){
    if(!configured)throw failure('unconfigured')
    const current=epoch
    let body,res
    try{
      res=await (env.fetch??globalThis.fetch)(url,{
        method:'POST',redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json',...(token?{'X-BlockShire-Session':token}:{})},
        body:JSON.stringify({action,account:actor,genesis:game,data}),signal:AbortSignal.timeout(12000)
      })
      body=await res.json()
    }catch{throw failure('offline')}
    if(current!==epoch)throw failure('unauthorized')
    if(!res.ok||!body||body.error){
      if(res.status===401&&token&&session?.token===token)clear()
      throw failure(body?.error)
    }
    return body
  }
  // Serialize reads with mutations so a slow refresh cannot overwrite a newer
  // successful add, removal or read receipt in the same tab.
  function run(action,data={}){
    const attempt=epoch
    const result=queue.then(async()=>{
      if(attempt!==epoch||!connected())throw failure('unauthorized')
      const reply=await post(action,data,session.token)
      if(Array.isArray(reply.friends))friends=reply.friends.map(f=>Object.freeze({...f}))
      if(Number.isSafeInteger(reply.unread))unread=reply.unread
      if(Number.isSafeInteger(reply.cooldown))cooldown=reply.cooldown
      return reply
    })
    queue=result.catch(()=>{})
    return result
  }
  async function authorize(){
    if(!connected()){
      const attempt=epoch
      const ticket=await post('challenge',{})
      const {address,nonce,issuedAt}=ticket
      const time=Date.parse(issuedAt)
      if(!wallet(address)||address.toLowerCase()!==actor||!/^[a-f0-9]{32}$/.test(nonce)||
        !Number.isFinite(time)||new Date(time).toISOString()!==issuedAt||Math.abs(time-Date.now())>300000)
        throw failure('invalid')
      // Never sign arbitrary server text. Rebuild exactly the allowed SIWE message.
      let signature
      try{signature=await signMessage(loginMessage(origin,address,game,nonce,issuedAt))}
      catch{throw failure('denied')}
      if(attempt!==epoch)throw failure('unauthorized')
      const {token}=await post('verify',{nonce,signature})
      if(!tokenPattern.test(token))throw failure('unauthorized')
      session={token,until:Date.now()+(sessionSeconds-30)*1000}
      store(session)
    }
    return run('refresh')
  }
  return {
    configured,get connected(){return connected()},
    get friends(){return connected()?friends.slice():[]},get unread(){return connected()?unread:0},
    get cooldown(){return cooldown},
    connect(){return login??=authorize().finally(()=>{login=undefined})},
    async disconnect(){
      const token=session?.token
      clear()
      if(token)await post('logout',{},token).catch(()=>{})
    },
    refresh:()=>run('refresh'),
    addFriend:({address,name,hero,characterId})=>run('addFriend',{address:address.toLowerCase(),name:name||'',hero:hero??null,
      characterId:characterId==null?null:String(characterId)}),
    removeFriend:address=>run('removeFriend',{address:address.toLowerCase()}),
    page:(folder,before=null,limit=5)=>run('page',{folder,before,limit}),
    markRead:id=>run('markRead',{id}),
    markAll:id=>run('markAll',{id}),
    setCooldown:seconds=>run('setCooldown',{seconds}),
    async send(to,subject,body){
      to=to.toLowerCase()
      const fingerprint=JSON.stringify([to,subject,body])
      const requestId=retries.get(fingerprint)??crypto.randomUUID()
      if(retries.size>=32)retries.delete(retries.keys().next().value)
      retries.set(fingerprint,requestId)
      try{
        const result=await run('send',{to,subject,body,requestId})
        retries.delete(fingerprint)
        return result
      }catch(e){
        if(e.code!=='offline')retries.delete(fingerprint)
        throw e
      }
    }
  }
}
