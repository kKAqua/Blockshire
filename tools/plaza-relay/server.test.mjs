import net from 'node:net'
import {duplexPair} from 'node:stream'
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import WS from 'faye-websocket'
import {createRelay} from './server.mjs'
import {createPlazaNetwork,PLAZA_PATH} from '../../frontend/ver-004/game/plaza-network.mjs'

const url = 'ws://127.0.0.1:8787'+PLAZA_PATH
const origin = 'https://kkaqua.github.io'
const pose = {x:4,y:2,dir:'left',moving:false}
const profile = {hero:1,house:0,farm:0,pets:[7],repaired:false}

async function until(ok) {
  for(let i=0;i<250;i++) {
    if(ok()) return
    await wait(10)
  }
  assert.fail('Timed out waiting for relay')
}

// Run full HTTP upgrade and masked WebSocket framing in memory without opening a port.
function fixture(t) {
  const server = createRelay()
  const streams = []
  t.mock.method(net,'connect',(_options,open)=>{
    const [client,remote] = duplexPair()
    for(const stream of [client,remote]) {
      streams.push(stream)
      stream.setTimeout = stream.setNoDelay = ()=>stream
    }
    server.emit('connection',remote)
    queueMicrotask(open)
    return client
  })
  const original = globalThis.WebSocket
  const sockets = []
  globalThis.WebSocket = class extends WS.Client {
    constructor(endpoint) {
      super(endpoint,null,{headers:{Origin:origin}})
      sockets.push(this)
    }
  }
  t.after(()=>{
    globalThis.WebSocket = original
    for(const stream of streams) stream.destroy()
    server.close()
  })
  return sockets
}

test('real WebSocket clients join, move, chat, disconnect and resync with fresh IDs',async t=>{
  const sockets = fixture(t)
  const peers = new Map(), chat = []
  function connect(who,hero,realm='practice') {
    const n = createPlazaNetwork({
      realm,url,onPeer:(id,s)=>peers.set(who+id,s),onLeave:id=>peers.delete(who+id),
      onChat:(id,text)=>chat.push([who,id,text])
    })
    t.after(()=>n.close())
    n.update({...pose,profile:{...profile,hero}})
    return n
  }
  const a = connect('A',0)
  await until(()=>sockets[0]?.readyState === 1)
  const b = connect('B',1)
  connect('C',12,'wallet')
  await until(()=>peers.size === 2)
  assert.equal(peers.get('A'+b.id).profile.hero,1)
  assert.equal(peers.get('B'+a.id).profile.hero,0)
  a.update({...pose,x:101,moving:true,profile:{...profile,hero:0}})
  await until(()=>peers.get('B'+a.id)?.x === 101)
  assert.deepEqual(peers.get('B'+a.id).profile.pets,[7])
  assert.ok(b.say('许愿池边见'))
  await until(()=>chat.length === 2)
  assert.deepEqual(chat.sort(),[['A',b.id,'许愿池边见'],['B',b.id,'许愿池边见']])
  // A client cannot send another player's departure, identity or arbitrary profile fields.
  sockets[0].send(JSON.stringify({type:'leave',id:b.id}))
  sockets[0].send(JSON.stringify({type:'state',id:b.id,state:{...pose,x:12,profile:{...profile,balance:999}}}))
  await until(()=>peers.get('B'+a.id)?.x === 12)
  assert.equal(peers.get('B'+a.id).profile.balance,undefined)
  assert.equal(peers.size,2)
  const old = a.id
  sockets[0].close()
  await until(()=>peers.size === 0)
  await until(()=>a.id !== old && peers.size === 2)
  assert.equal(peers.get('B'+a.id).x,101)
  assert.equal(chat.length,2)
  b.close()
  await until(()=>peers.size === 0)
})

test('rejects non-project origins and arbitrary room names',async t=>{
  fixture(t)
  for(const [room,src] of [['practice','https://unexpected.test'],['private',origin]]) {
    const client = new WS.Client(url+'/'+room,null,{headers:{Origin:src}})
    await until(()=>client.readyState === 3)
    assert.equal(client.statusCode,403)
  }
})
