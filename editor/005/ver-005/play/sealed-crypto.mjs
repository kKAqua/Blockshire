// BlockShire sealed-letter profile 1. ERC-7627 transports opaque bytes.
// All primitives and random values come from the platform Web Crypto API.
import {validLetter} from './mail-core.mjs?v=d04b8ba9a86d74f4'

const utf8=new TextEncoder(),text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
const magic=Uint8Array.of(0x42,0x53,0x4c,1)
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const subtle=()=>globalThis.crypto.subtle
const check=ok=>{if(!ok)throw Error('Invalid sealed letter or key.')}
export const hex=bytes=>'0x'+[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('')
const bytes=(h,n)=>{
  check(typeof h==='string'&&/^0x(?:[a-fA-F0-9]{2})+$/.test(h)&&(!n||h.length===2+n*2))
  return Uint8Array.from(h.slice(2).match(/../g),x=>parseInt(x,16))
}
function join(...arrays){
  const out=new Uint8Array(arrays.reduce((n,b)=>n+b.length,0))
  let pos=0
  for(const b of arrays){out.set(b,pos);pos+=b.length}
  return out
}
const digest=async b=>hex(new Uint8Array(await subtle().digest('SHA-256',b)))
const aes=(raw,usage)=>subtle().importKey('raw',raw,'AES-GCM',false,[usage])
const params=(iv,aad)=>({name:'AES-GCM',iv,additionalData:aad,tagLength:128})
const crypt=async(key,method,iv,aad,b)=>new Uint8Array(await subtle()[method](params(iv,aad),key,b))
const aad=(...fields)=>utf8.encode(JSON.stringify(fields))
const xPair=extractable=>subtle().generateKey('X25519',extractable,['deriveBits'])
const rawPublic=async key=>new Uint8Array(await subtle().exportKey('raw',key))
const xImport=(raw,exportable=false)=>subtle().importKey('pkcs8',raw,'X25519',exportable,['deriveBits'])
const keyAAD=(scope,id)=>aad('BlockShire/key/v1',scope,id)

// Backup and code are two separate artifacts. The code contains 256 random
// bits and is never derived from a wallet signature or a human password.
export async function generateBackup(scope){
  const pair=await xPair(true)
  const pub=await rawPublic(pair.publicKey)
  const keyIndex=await digest(pub)
  const secret=random(32),iv=random(12)
  const raw=new Uint8Array(await subtle().exportKey('pkcs8',pair.privateKey))
  try{
    const encrypted=await crypt(await aes(secret,'encrypt'),'encrypt',iv,keyAAD(scope,keyIndex),raw)
    return {keyIndex,publicKey:hex(pub),privateKey:await xImport(raw),
      code:hex(secret).slice(2).match(/.{8}/g).join('-'),
      backup:JSON.stringify({v:1,scope,keyIndex,iv:hex(iv),encrypted:hex(encrypted)})}
  }finally{raw.fill(0);secret.fill(0)}
}
export async function recoverBackup(scope,backup,code){
  check(typeof backup==='string'&&backup.length<=4096&&typeof code==='string'&&code.length<=200)
  const item=JSON.parse(backup)
  check(item.v===1&&item.scope===scope)
  bytes(item.keyIndex,32)
  const secret=bytes('0x'+code.replace(/[\s-]/g,''),32)
  let raw
  try{
    raw=await crypt(await aes(secret,'decrypt'),'decrypt',bytes(item.iv,12),keyAAD(scope,item.keyIndex),bytes(item.encrypted))
    // Recompute the public key from the authenticated PKCS#8 material.
    const jwk=await subtle().exportKey('jwk',await xImport(raw,true))
    const pub=Uint8Array.from(atob(jwk.x.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
    check(pub.length===32&&await digest(pub)===item.keyIndex)
    return {keyIndex:item.keyIndex,privateKey:await xImport(raw)}
  }finally{raw?.fill(0);secret.fill(0)}
}

function pack(to,subject,body,from){
  check(validLetter([to,subject,body],from))
  const title=utf8.encode(subject),content=utf8.encode(body)
  const packet=random(Math.ceil((4+title.length+content.length)/64)*64)
  const lens=new DataView(packet.buffer)
  lens.setUint16(0,title.length);lens.setUint16(2,content.length)
  packet.set(title,4);packet.set(content,4+title.length)
  return packet
}
function unpack(to,payload,from){
  const lens=new DataView(payload.buffer,payload.byteOffset,payload.length)
  const n=lens.getUint16(0),m=lens.getUint16(2)
  check(n<=96&&m<=512&&4+n+m<=payload.length)
  const subject=text.decode(payload.subarray(4,4+n)),body=text.decode(payload.subarray(4+n,4+n+m))
  check(validLetter([to,subject,body],from))
  return {subject,body}
}
function context(meta,head){
  const {scope,from,to,keyIndex,sessionId}=meta
  bytes(sessionId,32);bytes(keyIndex,32)
  // A feedback envelope cannot be re-labelled as a normal player letter.
  const purpose=meta.feedback?'BlockShire/feedback/v1':'BlockShire/letter/v1'
  return aad(purpose,scope,from.toLowerCase(),to.toLowerCase(),keyIndex,sessionId,hex(head))
}
// The recipient and sender each get an independently wrapped copy of one
// random content key. The role label separates keys even for the same public key.
async function wrappingKey(privateKey,peer,sessionId,header,role,usage){
  const publicKey=await subtle().importKey('raw',peer,'X25519',false,[])
  const shared=new Uint8Array(await subtle().deriveBits({name:'X25519',public:publicKey},privateKey,256))
  try{
    check(shared.some(b=>b!==0))
    const material=await subtle().importKey('raw',shared,'HKDF',false,['deriveKey'])
    return await subtle().deriveKey({name:'HKDF',hash:'SHA-256',salt:bytes(sessionId,32),
      info:join(utf8.encode('BlockShire/wrap/v1/'+role+'/'),header)},material,
      {name:'AES-GCM',length:256},false,[usage])
  }finally{shared.fill(0)}
}
export function senderIndex(envelope){
  check(typeof envelope==='string'&&envelope.length>=514&&envelope.length<=1666&&
    (envelope.length-2)%128===0&&envelope.startsWith('0x42534c01'))
  return '0x'+envelope.slice(10,74)
}
export async function seal(meta,sender,recipient,subject,body){
  const senderRaw=bytes(sender.publicKey,32),recipientRaw=bytes(recipient.publicKey,32)
  check(await digest(senderRaw)===sender.keyIndex&&await digest(recipientRaw)===meta.keyIndex)
  const pair=await xPair(false)
  const iv=random(12),head=join(magic,bytes(sender.keyIndex,32),await rawPublic(pair.publicKey),iv)
  const header=context(meta,head)
  const packet=pack(meta.to,subject,body,meta.from),contentKey=random(32)
  try{
    const wrap=async(peer,role)=>crypt(await wrappingKey(pair.privateKey,peer,meta.sessionId,header,role,'encrypt'),
      'encrypt',iv,header,contentKey)
    const [incoming,outgoing]=await Promise.all([wrap(recipientRaw,'to'),wrap(senderRaw,'from')])
    const bodyCipher=await crypt(await aes(contentKey,'encrypt'),'encrypt',iv,join(header,incoming,outgoing),packet)
    return hex(join(head,incoming,outgoing,bodyCipher))
  }finally{packet.fill(0);contentKey.fill(0)}
}
export async function unseal(meta,envelope,privateKey,outgoing){
  senderIndex(envelope)
  const buf=bytes(envelope),head=buf.subarray(0,80),header=context(meta,head),iv=head.subarray(68)
  const key=await wrappingKey(privateKey,head.subarray(36,68),meta.sessionId,header,outgoing?'from':'to','decrypt')
  const raw=await crypt(key,'decrypt',iv,header,outgoing?buf.subarray(128,176):buf.subarray(80,128))
  let payload
  try{
    payload=await crypt(await aes(raw,'decrypt'),'decrypt',iv,join(header,buf.subarray(80,176)),buf.subarray(176))
    return unpack(meta.to,payload,meta.from)
  }finally{raw.fill(0);payload?.fill(0)}
}
