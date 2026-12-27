import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import * as ethers from 'ethers'
import {createSocial} from '../supabase/functions/_shared/social.mjs'
import {createHandler} from '../supabase/functions/blockshire-social/handler.mjs'
import {database,permissions} from '../supabase/functions/blockshire-social/services.mjs'

const origin='https://kkaqua.github.io'
const endpoint='https://example.supabase.co/functions/v1/blockshire-social'
const address=w=>w.address.toLowerCase()
const wallet=()=>new ethers.Wallet(ethers.hexlify(crypto.getRandomValues(new Uint8Array(32))))
const genesis=address(wallet())
const [a,b,admin,other]=[wallet(),wallet(),wallet(),wallet()]
const active=new Set([address(a),address(b),address(admin)])
const roles=async(actor,peer)=>({sender:active.has(actor),recipient:active.has(peer),official:actor===address(admin)})
const contact={address:address(b),characterId:'1',hero:1,name:'Elowen'}
function storage(){
  const map=new Map()
  return {getItem:key=>map.get(key),removeItem:key=>map.delete(key),setItem:(key,val)=>map.set(key,val),all:()=>[...map.values()]}
}
// A local double permits offline tests. The PostgreSQL job repeats this exact
// suite through the real security-definer function, under service_role.
function memory(){
  const sessions=new Set(),tickets=new Map(),contacts=new Map(),letters=[]
  let cooldown=30
  return async(scope,actor,action,d)=>{
    const key=scope+actor,token=key+d.hash,nonce=key+d.nonce
    const inbox=letters.filter(m=>m.to===actor)
    const unread=inbox.filter(m=>!m.read).length
    const friends=contacts.get(key)??[]
    switch(action){
      case 'challenge': tickets.set(nonce,d.message);break
      case 'consume':{
        const message=tickets.get(nonce)
        if(!message)throw Error('unauthorized')
        tickets.delete(nonce)
        return {message}
      }
      case 'issue':sessions.add(token);break
      case 'check':if(!sessions.has(token))throw Error('unauthorized');break
      case 'logout':sessions.delete(token);break
      case 'setCooldown':cooldown=d.seconds;return {cooldown}
      case 'refresh':return {friends,unread,cooldown}
      case 'addFriend':contacts.set(key,[d]);return {friends:[d],unread,cooldown}
      case 'removeFriend':contacts.delete(key);return {friends:[],unread,cooldown}
      case 'send':{
        const original=letters.find(m=>m.requestId===d.requestId&&m.from===actor)
        if(original)return {id:original.id}
        if(!d.official&&letters.some(m=>m.from===actor&&Date.now()<m.sentAt+1000*cooldown))throw Error('cooldown')
        const id=String(letters.length+1)
        letters.unshift({...d,id,from:actor,read:false,sentAt:Date.now()})
        return {id}
      }
      case 'page':{
        const items=d.folder==='inbox'?inbox:letters.filter(m=>m.from===actor)
        return {items,total:items.length,unread,next:null}
      }
      case 'markRead':{
        const m=inbox.find(m=>m.id===d.id)
        if(!m)throw Error('invalid')
        m.read=true;return {unread:inbox.filter(m=>!m.read).length}
      }
      default:throw Error('invalid')
    }
    return {ok:true}
  }
}
function postgres(scope,actor,action,data){
  const args=[scope,actor,action,data]
  const p=spawnSync('psql',['-XqAt','-v','ON_ERROR_STOP=1','-v','args='+JSON.stringify(args),'-f','-'],{
    encoding:'utf8',input:`set role service_role;
      select public.blockshire_social(v->>0,v->>1,v->>2,v->3) from (select :'args'::jsonb as v) t;`})
  if(p.status!==0)throw Error(p.stderr.match(/ERROR:\s+(\w+)/)?.[1]||'offline')
  return JSON.parse(p.stdout)
}
// A new scope isolates cooldowns and mail history between fixtures while
// preserving the same scope across all devices within a test.
function server(genesis=address(wallet())){
  const db=process.env.SOCIAL_PG_TEST==='1'?postgres:memory()
  const handler=createHandler({origin,genesis,db,roles,ethers})
  const signed=[],inputs=[]
  let lost=false
  const request=async (body,token,site=origin)=>handler(new Request(endpoint,{method:'POST',headers:{
    'content-type':'application/json',Origin:site,...(token?{'X-BlockShire-Session':token}:{})
  },body:JSON.stringify(body)}))
  function device(w,local=storage(),signer=w){
    const opts={origin,endpoint,storage:local,fetch:async(url,init)=>{
      assert.equal(url,endpoint)
      assert.equal(init.credentials,'omit')
      const data=JSON.parse(init.body)
      inputs.push(data)
      const res=await request(data,init.headers['X-BlockShire-Session'])
      if(lost&&data.action==='send'){lost=false;throw Error('lost acknowledgement')}
      return res
    }}
    return createSocial({account:w.address,genesis,signMessage:message=>{
      signed.push(message)
      return signer.signMessage(message)
    }},opts)
  }
  return {genesis,device,request,signed,inputs,lose:()=>{lost=true}}
}
test('two independent devices share contacts, sent, inbox and read state; retries deliver once',async()=>{
  const {genesis,device,signed,inputs,lose}=server(),tab=storage()
  const phone=device(a,tab),laptop=device(a),peer=device(b),secondPeer=device(b)
  await Promise.all([phone.connect(),phone.connect(),laptop.connect(),peer.connect(),secondPeer.connect()])
  assert.equal(signed.length,4)
  assert.ok(signed.every(s=>s.startsWith('kkaqua.github.io wants')&&s.includes('Chain ID: 84532')&&s.endsWith(genesis)))
  await phone.addFriend(contact)
  await laptop.refresh()
  assert.deepEqual(laptop.friends,[contact])
  assert.deepEqual(peer.friends,[])
  await laptop.removeFriend(contact.address)
  await phone.refresh()
  assert.deepEqual(phone.friends,[])
  const args=[address(b),'Dinner','河边见']
  lose()
  await assert.rejects(phone.send(...args),{code:'offline'})
  const sent=await phone.send(...args)
  const attempts=inputs.filter(i=>i.action==='send')
  assert.equal(attempts[0].data.requestId,attempts[1].data.requestId)
  assert.equal((await laptop.page('sent')).total,1)
  await assert.rejects(laptop.send(address(b),'Too soon','Second delivery'),{code:'cooldown'})
  const first=await peer.page('inbox')
  assert.equal(first.items[0].body,args[2])
  assert.equal(first.items[0].id,sent.id)
  assert.equal(first.unread,1)
  await peer.markRead(sent.id)
  await secondPeer.refresh()
  assert.equal(secondPeer.unread,0)
  await secondPeer.send(address(a),'Re: Dinner','OK')
  assert.equal((await phone.page('inbox')).items[0].body,'OK')
  assert.equal(device(a,tab).connected,true)
  assert.equal(device(b,tab).connected,false)
  assert.ok(!JSON.stringify(tab.all()).includes(args[2]))
  assert.equal(signed.length,4)
  await phone.disconnect()
  assert.equal(device(a,tab).connected,false)
  await laptop.refresh()
  assert.equal(laptop.connected,true)
})
test('replay, wrong signer, origin, chain, account and revoked credentials fail closed',async()=>{
  const {genesis,device,inputs,request}=server(),tab=storage(),one=device(a,tab)
  await assert.rejects(device(a,storage(),b).connect(),{code:'unauthorized'})
  await assert.rejects(device(other).connect(),{code:'denied'})
  await one.connect()
  const token=JSON.parse(tab.all()[0]).token
  assert.equal((await request(inputs.filter(i=>i.action==='verify').at(-1))).status,401)
  const read={account:address(a),genesis,action:'refresh',data:{}}
  assert.equal((await request(read,token,'https://different.example')).status,403)
  assert.equal((await request({...read,genesis:address(other)},token)).status,400)
  assert.equal((await request({...read,account:address(b)},token)).status,401)
  assert.equal((await request({...read,action:'issue'},token)).status,400)
  assert.equal((await request(read)).status,401)
  const restored=device(a,tab)
  await one.disconnect()
  await assert.rejects(restored.refresh(),{code:'unauthorized'})
  assert.equal(restored.connected,false)
  assert.equal(createSocial({account:address(a),genesis,chainId:31337,signMessage(){}},{endpoint,origin}).configured,false)
})
test('authority is read server-side and only valid mail can be sent',async()=>{
  const {genesis,device,request}=server(),store=storage(),ops=device(admin),player=device(a,store),peer=device(b)
  await Promise.all([ops.connect(),player.connect(),peer.connect()])
  await assert.rejects(player.setCooldown(0),{code:'denied'})
  await ops.setCooldown(45)
  await peer.refresh()
  assert.equal(peer.cooldown,45)
  await assert.rejects(player.send(address(other),'Hello','Hi'),{code:'denied'})
  await assert.rejects(player.send(address(b),'界'.repeat(33),'Hi'),{code:'invalid'})
  const token=JSON.parse(store.all()[0]).token
  const res=await request({account:address(a),genesis,action:'send',data:{
    from:address(admin),to:address(b),subject:'Official',body:'Greetings',official:true,requestId:crypto.randomUUID()
  }},token)
  assert.equal(res.status,200)
  await ops.send(address(b),'Official','Market open')
  const {items}=await peer.page('inbox')
  assert.ok(items[0].official)
  assert.equal(items[1].official,false)
  assert.equal(items[1].from,address(a))
})
test('RPC only checks identity at a common height and rejects other chains',async()=>{
  const abi=new ethers.Interface(['function owner() view returns(address)','function active(address) view returns(bool)'])
  let network='0x14a34'
  const gate=permissions('https://rpc.example',genesis,ethers,async(_,opts)=>{
    const {method,params}=JSON.parse(opts.body)
    let result
    if(method==='eth_chainId')result=network
    else if(method==='eth_blockNumber')result='0x45'
    else{
      assert.equal(method,'eth_call');assert.equal(params[1],'0x45')
      assert.equal(params[0].to,genesis)
      const {name,args}=abi.parseTransaction(params[0])
      result=abi.encodeFunctionResult(name,[name==='owner'?admin.address:active.has(args[0].toLowerCase())])
    }
    return Response.json({result})
  })
  assert.deepEqual(await gate(address(admin),address(a)),{sender:true,recipient:true,official:true})
  assert.deepEqual(await gate(address(a),address(other)),{sender:true,recipient:false,official:false})
  network='0x1'
  await assert.rejects(gate(address(a)),/offline/)
})
test('PostgREST adapter sends only typed RPC parameters and redacts database errors',async()=>{
  const db=database('https://example.supabase.co','sb_secret_example',async(url,opts)=>{
    assert.equal(url,'https://example.supabase.co/rest/v1/rpc/blockshire_social')
    assert.deepEqual(Object.keys(JSON.parse(opts.body)),['p_scope','p_actor','p_action','p_data'])
    assert.equal(opts.headers.apikey,'sb_secret_example')
    return Response.json({message:'unexpected database details'},{status:500})
  })
  await assert.rejects(db('scope','actor','refresh',{}),/^Error: offline$/)
})
