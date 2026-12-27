// No client can call the private tables or choose an RPC actor, scope or badge.
// Wallet login is separate from both Supabase user JWTs and game transactions.
import {chainId,loginMessage} from '../_shared/social-config.mjs'

const status={invalid:400,unauthorized:401,denied:403,conflict:409,cooldown:429,rate_limited:429,offline:503}
const encoder=new TextEncoder()
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
const digest=async token=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token))))
const validAddress=a=>typeof a==='string'&&/^0x[0-9a-f]{40}$/.test(a)&&!/^0x0{40}$/.test(a)
const letter=(s,max)=>typeof s==='string'&&/[^\s\u200b-\u200f\u2060]/u.test(s)&&
  !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)&&encoder.encode(s).length<=max
function check(ok,code='invalid'){if(!ok)throw Error(code)}
async function payload(req){
  check(req.headers.get('content-type')?.split(';')[0]==='application/json'&&req.body)
  const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
  let size=0,text=''
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.length
      if(size>8192){await reader.cancel();throw Error()}
      text+=decoder.decode(value,{stream:true})
    }
    return JSON.parse(text+decoder.decode())
  }catch{throw Error('invalid')}
}
export function createHandler({origin,genesis,db,roles,ethers}){
  check(validAddress(genesis)&&/^https:\/\/[a-z0-9.-]+$/.test(origin),'offline')
  const scope=chainId+':'+genesis
  return async request=>{
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
      'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type, X-BlockShire-Session'}
    const reply=(body,code=200)=>new Response(JSON.stringify(body),{status:code,headers})
    try{
      check(request.headers.get('Origin')===origin,'denied')
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
      check(request.method==='POST')
      const input=await payload(request)
      const {action,account:actor,genesis:round,data:d}=input||{}
      check(round===genesis&&validAddress(actor)&&d&&typeof d==='object'&&!Array.isArray(d))
      const call=(name,data={})=>db(scope,actor,name,data)
      if(action==='challenge'){
        const nonce=random(16),address=ethers.getAddress(actor),issuedAt=new Date().toISOString()
        await call('challenge',{nonce,message:loginMessage(origin,address,genesis,nonce,issuedAt)})
        return reply({nonce,address,issuedAt})
      }
      if(action==='verify'){
        check(typeof d.nonce==='string'&&/^[a-f0-9]{32}$/.test(d.nonce)&&
          typeof d.signature==='string'&&/^0x[0-9a-fA-F]{130}$/.test(d.signature))
        const {message}=await call('consume',{nonce:d.nonce})
        let signer
        try{signer=ethers.verifyMessage(message,d.signature).toLowerCase()}catch{}
        check(signer===actor,'unauthorized')
        const permit=await roles(actor)
        check(permit.sender,'denied')
        const token=random(32)
        await call('issue',{hash:await digest(token)})
        return reply({token})
      }
      const token=request.headers.get('X-BlockShire-Session')
      check(/^[0-9a-f]{64}$/.test(token||''),'unauthorized')
      const hash=await digest(token)
      if(action==='logout')return reply(await call('logout',{hash}))
      await call('check',{hash})
      switch(action){
        case 'refresh': return reply(await call(action))
        case 'page':
          check(['inbox','sent'].includes(d.folder)&&Number.isInteger(d.limit)&&
            (d.before===null||typeof d.before==='string'))
          return reply(await call(action,{folder:d.folder,before:d.before,limit:d.limit}))
        case 'markAll':
        case 'markRead':
          check(typeof d.id==='string')
          return reply(await call(action,{id:d.id}))
        case 'removeFriend':
          check(validAddress(d.address))
          return reply(await call(action,{address:d.address}))
        case 'addFriend': {
          const {address,name,hero,characterId}=d
          check(validAddress(address)&&address!==actor&&typeof name==='string'&&
            (hero===null||Number.isInteger(hero))&&(characterId===null||typeof characterId==='string'))
          const permit=await roles(actor,address)
          check(permit.sender&&permit.recipient,'denied')
          return reply(await call(action,{address,name,hero,characterId}))
        }
        case 'send': {
          const {to,subject,body,requestId}=d
          check(validAddress(to)&&to!==actor&&letter(subject,96)&&letter(body,512)&&
            !/[\t\n\u2028\u2029]/.test(subject)&&typeof requestId==='string')
          const permit=await roles(actor,to)
          check(permit.sender&&permit.recipient,'denied')
          return reply(await call(action,{to,subject,body,requestId,official:permit.official===true}))
        }
        case 'setCooldown':
          check(Number.isInteger(d.seconds))
          check((await roles(actor)).official===true,'denied')
          return reply(await call(action,{seconds:d.seconds,official:true}))
        default: throw Error('invalid')
      }
    }catch(e){
      // Do not echo input, upstream responses, database details or tokens.
      const error=Object.hasOwn(status,e?.message)?e.message:'offline'
      return reply({error},status[error])
    }
  }
}
