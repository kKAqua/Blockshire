import test from 'node:test'
import assert from 'node:assert/strict'
import {addFriend,listFriends,removeFriend,renderFriendAction,renderFriends} from '../game/friends.mjs'

const wallet=n=>'0x'+n.repeat(40)
const peer={address:wallet('b'),name:'River',characterId:'0',hero:0}
const profile={...peer,wallet:peer.address,blockTag:50}
const session={account:wallet('a'),a:{Genesis:wallet('d')},c:{Apparel:{}}}
function browser(t){
  const store=new Map()
  const createElement=tag=>({
    tag,isConnected:true,children:[],append(el){this.children.push(el)},
    replaceChildren(){this.children=[];this.textContent=''},setAttribute(k,v){this[k]=v},
    all(){return [this,...this.children.flatMap(e=>e.all())]},
    find(label){return this.all().find(e=>e.textContent===label)},
    click(){return this.onclick()}
  })
  for(const [key,value] of Object.entries({
    document:{createElement},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
  })){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
    t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key])
  }
  return {store,host:createElement('section')}
}

function cloud(t){
  const contacts=new Map()
  function device(){
    return {configured:true,connected:false,friends:[],logins:0,
      async connect(){this.logins++;this.connected=true;await this.refresh()},
      async refresh(){this.friends=[...contacts.values()]},
      async addFriend(data){contacts.set(data.address,data);await this.refresh()},
      async removeFriend(address){contacts.delete(address);await this.refresh()},
      async disconnect(){this.connected=false;this.friends=[]}
    }
  }
  return [device(),device()]
}

test('contacts sync across devices, discard extra fields and never enter local storage',async t=>{
  const {store}=browser(t)
  const [first,second]=cloud(t)
  const a={...session,social:first}
  const b={...session,social:second}
  assert.equal(await addFriend(a,peer),false)
  await first.connect()
  for(const address of [session.account,wallet('0'),'0x1234',null])assert.equal(await addFriend(a,{address}),false)
  assert.equal(await addFriend(a,{...peer,secret:'private'}),true)
  assert.deepEqual(listFriends(a),[peer])
  assert.deepEqual(listFriends(b),[])
  await second.connect()
  assert.deepEqual(second.friends,[peer])
  assert.equal(await removeFriend(b,wallet('B')),true)
  await first.refresh()
  assert.deepEqual(listFriends(a),[])
  assert.equal(store.size,0)
})

test('plaza requires a verified profile, sign-in is explicit, and friend removal needs confirmation',async t=>{
  const {host,store}=browser(t)
  const [social]=cloud(t)
  const ctx={...session,social}
  for(const p of [{...profile,wallet:session.account},{...profile,blockTag:undefined},{...profile,wallet:undefined}])
    assert.equal(renderFriendAction(host,ctx,p),undefined)
  assert.equal(renderFriendAction(host,{...ctx,practice:true},profile),undefined)
  assert.equal(renderFriendAction(host,{...ctx,c:{}},profile),undefined)
  const b=renderFriendAction(host,ctx,profile)
  assert.ok(host.find(peer.address))
  assert.equal(social.logins,0)
  assert.equal(b.textContent,'Sign in & add')
  await b.click()
  assert.equal(b.disabled,true)
  assert.deepEqual(listFriends(ctx),[peer])
  let to
  host.replaceChildren()
  await renderFriends(host,ctx,address=>{to=address})
  host.find('Write').click()
  assert.equal(to,peer.address)
  host.find('Remove').click()
  host.find('Cancel').click()
  assert.deepEqual(listFriends(ctx),[peer])
  host.find('Remove').click()
  await host.find('Remove friend').click()
  assert.deepEqual(listFriends(ctx),[])
  await host.find('Sign out of sync').click()
  assert.ok(host.find('Sign in to sync'))
  assert.equal(social.logins,1)
  assert.equal(store.size,0)
})

test('offline changes do not produce phantom friends, expired sign-in does not trigger a wallet prompt',async t=>{
  const {host,store}=browser(t)
  const [social]=cloud(t)
  const ctx={...session,social}
  await social.connect()
  const save=social.addFriend
  social.addFriend=()=>{throw Error()}
  const control=renderFriendAction(host,ctx,profile)
  await control.click()
  assert.equal(control.disabled,false)
  assert.deepEqual(listFriends(ctx),[])
  social.addFriend=save
  await control.click()
  assert.equal(control.disabled,true)
  assert.equal(store.size,0)
  host.replaceChildren()
  const sync=social.refresh
  social.refresh=()=>{throw Error()}
  await renderFriends(host,ctx)
  assert.ok(host.find('Retry'))
  assert.ok(!host.find('Remove'))
  social.refresh=sync
  await host.find('Retry').click()
  social.connected=false
  host.find('Remove').click()
  await host.find('Remove friend').click()
  assert.ok(host.find('Sign in to sync'))
  assert.equal(social.logins,1)
  assert.deepEqual(listFriends(ctx),[])
})

test('preview stays local and does not invoke the signed-in service',async t=>{
  const {host}=browser(t)
  const [social]=cloud(t)
  await social.connect()
  const preview={...session,social,practice:true,demoFriends:[]}
  await renderFriendAction(host,preview,profile).click()
  assert.deepEqual(listFriends(preview),[peer])
  assert.deepEqual(social.friends,[])
  await removeFriend(preview,peer.address)
  assert.deepEqual(listFriends(preview),[])
  const ctx={...session,social:{configured:false}}
  host.replaceChildren()
  await renderFriends(host,ctx)
  assert.ok(!host.find('Sign in to sync'))
  assert.ok(host.all().some(e=>e.textContent?.includes('unavailable')))
  assert.equal(renderFriendAction(host,ctx,profile).disabled,true)
})

test('wallet lookup requires activation and a matching owner at one block before explicit addition',async t=>{
  const {host}=browser(t)
  const view=value=>(_,at)=>{assert.deepEqual(at,{blockTag:50});return value}
  const [social]=cloud(t)
  await social.connect()
  const ctx={...session,social,getAddress:v=>v,provider:{getBlockNumber:()=>50},c:{
    Genesis:{active:view(false)},Homestead:{equipped:view({hasCharacter:true,character:0n})},
    GenesisCharacters:{ownerOf:view(wallet('c')),identity:view([1n,0n])},PaidDraw:{characterName:view('River')}
  }}
  await renderFriends(host,ctx,()=>{})
  const input=host.all().find(e=>e.tag==='input')
  input.value=peer.address
  await host.find('Look up').click()
  assert.ok(!host.find('Add friend'))
  ctx.c.Genesis.active=view(true)
  await host.find('Look up').click()
  assert.ok(!host.find('Add friend'))
  ctx.c.GenesisCharacters.ownerOf=view(peer.address)
  await host.find('Look up').click()
  assert.deepEqual(listFriends(ctx),[])
  await host.find('Add friend').click()
  assert.deepEqual(listFriends(ctx),[peer])
})
test('open contact lists absorb heartbeat changes while keeping the lookup field intact',async t=>{
  const {host}=browser(t),[social]=cloud(t)
  await social.connect()
  let callback
  const view={setTimeout:fn=>{callback=fn}}
  const create=document.createElement
  document.createElement=tag=>({...create(tag),ownerDocument:{defaultView:view}})
  let refreshCount=0
  const refresh=social.refresh
  social.refresh=async()=>{refreshCount++;await refresh.call(social)}
  await renderFriends(host,{...session,social,getAddress:v=>v,provider:{}})
  const input=host.all().find(e=>e.tag==='input')
  input.value='0xabc'
  social.friends=[peer]
  callback()
  assert.ok(host.find('River'))
  assert.equal(input.value,'0xabc')
  social.friends=[]
  callback()
  assert.ok(!host.find('River'))
  assert.equal(refreshCount,1)
})
