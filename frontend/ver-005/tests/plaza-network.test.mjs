import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {plazaState,plazaText,createPlazaNetwork} from '../game/plaza-network.mjs'

const profile = {
  hero:0,house:0,farm:2,pets:[0,7],repaired:true,
  beds:[{kind:1,phase:3,dead:false,locked:false}],
  pens:[{count:2,species:5,locked:false}]
}
const state = {x:80,y:72,dir:'right',moving:true,profile}
async function until(predicate) {
  for(let i=0;i<160;i++) {
    if(predicate()) return
    await wait(10)
  }
  assert.fail('Timed out waiting for presence')
}

test('only public avatar and visit fields cross the network',()=>{
  const wallet = '0x'+'a'.repeat(40)
  const data = {...state,balance:123,profile:{...profile,wallet,privateInventory:[123]}}
  assert.deepEqual(plazaState(data,'practice'),state)
  assert.equal(plazaState(data,'wallet').profile.wallet,wallet)
  assert.equal(plazaState({...state,x:NaN},'practice'),null)
  assert.equal(plazaState({...state,dir:'bad'},'practice'),null)
  assert.equal(plazaState({...state,profile:{...profile,house:-1}},'practice'),null)
  assert.equal(plazaState({...state,profile:undefined},'practice'),null)
  const p = plazaState({...state,profile:{
    ...profile,name:'Character'.repeat(30),pets:[0,1,2,3,4,5],
    pens:Array(30).fill({count:100}),beds:Array(20).fill({phase:100})
  }},'practice').profile
  assert.equal(p.name.length,24)
  assert.equal(p.pets.length,5)
  assert.equal(p.pens.length,3)
  assert.equal(p.pens[0].count,0)
  assert.equal(p.beds.length,9)
  assert.equal(p.beds[0].phase,0)
  assert.equal(plazaText('   hello\n  许愿池 \u202e\u0000 '),'hello 许愿池')
  assert.equal(plazaText('🦉'.repeat(121)),'🦉'.repeat(120))
})

test('practice look previews cannot carry inventory, override race or dress wallet players',()=>{
  const look={outfit:9,headwear:5,hair:7,dye:0,iris:2}
  const received=(extra,realm='practice',hero=0)=>plazaState({...state,
    profile:{...profile,hero,look:{...look,...extra}}},realm).profile
  const preview=received({bindOutfit:true,race:9,hero:10,inventory:{9:200}})
  assert.deepEqual(preview,{...profile,look})
  assert.equal(received({},'wallet').look,undefined)
  for(const bad of [{hair:0},{iris:9},{outfit:12},{headwear:101},{dye:0x1000000},{iris:'3'}]){
    assert.equal(received(bad).look,undefined)
  }
  assert.equal(received({},'practice',10).look,undefined)
  const robot={...look,hair:0,dye:0,iris:0}
  assert.deepEqual(received(robot,'practice',10).look,robot)
})

test('two tabs see late joins, movement, Unicode speech and departure while realms stay separate',async t=>{
  const peers = new Map(), chats = [], status = []
  function join(realm,player) {
    const n = createPlazaNetwork({
      realm,onStatus:mode=>status.push([player,mode]),
      onPeer:(key,s)=>peers.set(player+key,s),
      onLeave:key=>peers.delete(player+key),
      onChat:(key,text)=>chats.push([player,key,text])
    })
    t.after(()=>n.close())
    n.update(state)
    return n
  }
  const a = join('practice','a')
  await until(()=>status.some(([,s])=>s === 'local'))
  const b = join('practice','b'), c = join('wallet','c')
  await until(()=>peers.size === 2)
  assert.deepEqual(peers.get('a'+b.id),state)
  assert.deepEqual(peers.get('b'+a.id),state)
  assert.equal(peers.has('a'+c.id),false)
  a.update({...state,y:87})
  a.update({...state,y:97,moving:false})
  await until(()=>peers.get('b'+a.id)?.moving === false)
  assert.equal(peers.get('b'+a.id).y,97)
  assert.deepEqual(peers.get('b'+a.id).profile,profile)
  assert.equal(a.say(' '),false)
  assert.equal(a.say(' Hello   广场! '),true)
  assert.equal(a.say('too fast'),false)
  await until(()=>chats.length === 2)
  assert.deepEqual(chats,[['a',a.id,'Hello 广场!'],['b',a.id,'Hello 广场!']])
  a.close()
  await until(()=>peers.size === 0)
  assert.equal(a.say('closed'),false)
})

test('rejects insecure external relays before connecting',async t=>{
  for(const url of ['ws://outside.test','wss://outside.test?forward=1','https://outside.test']) {
    let mode
    const n = createPlazaNetwork({url,onStatus:s=>mode=s})
    t.after(()=>n.close())
    await until(()=>mode==='offline')
    n.update(state)
    assert.equal(n.say('never sent'),false)
  }
})

test('stale tabs are removed and a full heartbeat repairs missed movement snapshots',async t=>{
  let stamp = 0
  t.mock.method(performance,'now',()=>stamp)
  const peers = new Map()
  const a = createPlazaNetwork({onPeer:(id,s)=>peers.set(id,s),onLeave:id=>peers.delete(id)})
  const raw = new BroadcastChannel('blockshire:005:plaza:practice')
  const id = crypto.randomUUID()
  t.after(()=>{a.close();raw.close()})
  const packets = []
  raw.onmessage = e=>{ if(e.data?.type === 'state') packets.push(e.data.state) }
  a.update(state)
  await until(()=>packets.length === 1)
  raw.postMessage({type:'state',id,state})
  await until(()=>peers.size === 1)
  stamp = 4800
  a.update({...state,x:21})
  await until(()=>packets.length === 2)
  assert.equal(packets[1].profile,undefined)
  stamp = 5100
  a.update({...state,x:25})
  await until(()=>packets.length === 3)
  assert.deepEqual(packets[2].profile,profile)
  stamp = 23000
  await until(()=>peers.size === 0)
})

test('relay discovery accepts the 005 handshake and keeps 004 players separate',async t=>{
  const {location,WebSocket}=globalThis
  t.after(()=>Object.assign(globalThis,{location,WebSocket}))
  globalThis.location=new URL('https://game.example.test/')
  const sockets=[]
  globalThis.WebSocket=class{
    constructor(url){sockets.push(url)}
    close(){}
  }
  let version='004'
  t.mock.method(globalThis,'fetch',async path=>{
    assert.equal(path,'/Blockshire/plaza/health')
    return {ok:true,text:async()=>'blockshire-plaza-'+version}
  })
  let mode
  const local=createPlazaNetwork({onStatus:s=>mode=s})
  t.after(()=>local.close())
  await until(()=>mode==='local')
  assert.deepEqual(sockets,[])
  version='005'
  const current=createPlazaNetwork({realm:'wallet'})
  t.after(()=>current.close())
  await until(()=>sockets.length>0)
  assert.deepEqual(sockets,['wss://game.example.test/Blockshire/plaza/wallet'])
})
