import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createPlazaNetwork} from '../game/plaza-network.mjs'

async function until(ok) {
  for(let i=0;i<270;i++) {
    if(ok()) return
    await wait(10)
  }
  assert.fail('Timed out waiting for public room')
}

// Exercise the vendored PeerJS package, not the public service. The signaling socket
// and RTC transport are local test doubles. No IP address or session leaves the test.
function inMemoryRTC(t) {
  const registry = new Map(), offers = new Map(), frames = []
  function replace(name,value) {
    const original = globalThis[name]
    globalThis[name] = value
    t.after(()=>{globalThis[name] = original})
  }
  replace('window',{location:{protocol:'https:',hostname:'example.test'}})
  replace('fetch',()=>{throw Error('Unexpected HTTP call')})
  replace('WebSocket',class {
    constructor(url) {
      const target = new URL(url)
      assert.equal(target.origin,'wss://0.peerjs.com')
      this.id = target.searchParams.get('id')
      queueMicrotask(()=>{
        const busy = registry.has(this.id)
        if(!busy) registry.set(this.id,this)
        this.readyState = 1
        this.onopen?.()
        this.deliver({type:busy ? 'ID-TAKEN' : 'OPEN'})
      })
    }
    deliver(packet) {
      queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(packet)}))
    }
    send(raw) {
      const packet = JSON.parse(raw)
      registry.get(packet.dst)?.deliver({...packet,src:this.id})
    }
    close() {
      if(registry.get(this.id) === this) registry.delete(this.id)
      this.readyState = 3
      this.onclose?.()
    }
  })
  class Channel extends EventTarget {
    ordered = true
    bufferedAmount = 0
    send(data) {
      frames.push(data)
      queueMicrotask(()=>this.other?.dispatchEvent(new MessageEvent('message',{data})))
    }
    close() {
      if(this.readyState === 'closed') return
      this.readyState = 'closed'
      queueMicrotask(()=>this.other?.onclose?.())
    }
  }
  replace('RTCSessionDescription',class {constructor(data){Object.assign(this,data)}})
  replace('RTCPeerConnection',class {
    createDataChannel() {return this.dc = new Channel()}
    createOffer() {
      this.key = crypto.randomUUID()
      offers.set(this.key,this)
      return {type:'offer',sdp:this.key}
    }
    createAnswer() {return {type:'answer',sdp:this.key}}
    setLocalDescription() {}
    setRemoteDescription({type,sdp}) {
      if(type === 'offer') {
        this.key = sdp
        const other = offers.get(sdp)
        this.dc = new Channel()
        this.dc.other = other.dc
        other.dc.other = this.dc
        queueMicrotask(()=>this.ondatachannel({channel:this.dc}))
      } else {
        this.dc.other.onopen()
        this.dc.onopen()
      }
    }
    close() {this.dc?.close()}
  })
  return {registry,frames}
}

test('public rooms require matching opt-ins and pin the reviewed browser package',async()=>{
  assert.throws(()=>createPlazaNetwork({realm:'wallet',publicPractice:true}),/practice only/)
  assert.throws(()=>createPlazaNetwork({realm:'practice',publicWallet:true}),/wallet session/)
  const vendor = await readFile(new URL('../game/vendor/peerjs-1.5.5.min.js',import.meta.url))
  assert.equal(createHash('sha256').update(vendor).digest('hex'),'7604d8c31bec4f134b0d15c2d80b1d095ea18af005354f439f14291fcd7b4168')
})

test('public practice and wallet clients exchange movement and chat only within their room',async t=>{
  const {registry,frames} = inMemoryRTC(t)
  const peers = new Map(), speech = [], mode = {}
  const wallet = '0x'+'a'.repeat(40)
  const state = {x:400,y:250,dir:'up',profile:{hero:2,farm:1,house:2,repaired:true,wallet}}
  function join(who) {
    const n = createPlazaNetwork({
      publicPractice:true,onStatus:s=>mode[who]=s,
      onPeer:(id,s)=>peers.set(who+id,s),onLeave:id=>peers.delete(who+id),
      onChat:(id,text)=>speech.push([who,id,text])
    })
    t.after(()=>n.close())
    n.update(state)
    return n
  }
  const a = join('A')
  await until(()=>mode.A === 'public')
  const b = join('B'), c = join('C')
  await until(()=>peers.size === 6)
  assert.equal(registry.size,3)
  assert.ok(registry.has('blockshire-ver005-practice-plaza-1'))
  assert.ok(registry.has('blockshire-v005-'+b.id))
  b.update({...state,x:401})
  await until(()=>peers.get('C'+b.id)?.x === 401)
  assert.equal(peers.get('C'+b.id).profile.repaired,true)
  assert.equal(frames.some(f=>f.includes(wallet)),false)
  assert.ok(c.say('See you at the fountain!'))
  await until(()=>speech.length === 3)
  assert.ok(speech.every(([,id,text])=>id === c.id && text === 'See you at the fountain!'))

  // Run both rooms concurrently, using the same signaling registry.
  function joinWallet(who,address) {
    const n = createPlazaNetwork({
      realm:'wallet',publicWallet:true,onStatus:s=>mode[who]=s,
      onPeer:(id,s)=>peers.set(who+id,s),onLeave:id=>peers.delete(who+id),
      onChat:(id,text)=>speech.push([who,id,text])
    })
    t.after(()=>n.close())
    const profile = {...state.profile,wallet:address,name:who,beds:[{kind:1}],privateInventory:[123],look:{hair:1}}
    n.update({...state,profile})
    return {n,profile}
  }
  const d = joinWallet('D',wallet)
  await until(()=>mode.D === 'public')
  const e = joinWallet('E','0x'+'b'.repeat(40))
  await until(()=>peers.has('D'+e.n.id) && peers.has('E'+d.n.id))
  assert.equal(registry.size,5)
  assert.ok(registry.has('blockshire-ver005-wallet-plaza-1'))
  assert.ok(registry.has('blockshire-wallet-v005-'+e.n.id))
  assert.equal(peers.size,8)
  assert.deepEqual(peers.get('E'+d.n.id).profile,{hero:2,name:'D',wallet})
  assert.deepEqual(peers.get('D'+e.n.id).profile,{hero:2,name:'E',wallet:e.profile.wallet})
  d.n.update({...state,x:450,profile:d.profile})
  await until(()=>peers.get('E'+d.n.id)?.x === 450)
  assert.ok(e.n.say('广场见'))
  await until(()=>speech.length === 5)
  assert.deepEqual(speech.slice(3).map(([who])=>who).sort(),['D','E'])
  assert.ok(speech.slice(3).every(([,id,text])=>id === e.n.id && text === '广场见'))
  assert.ok(frames.filter(f=>f.includes(wallet)).every(f=>!/(privateInventory|beds|house|farm|look)/.test(f)))
  e.n.close()
  await until(()=>peers.size === 6)
  d.n.close()

  // Practice still re-elects its own host and never replays chat.
  a.close()
  await until(()=>peers.size === 0)
  await until(()=>peers.size === 2)
  assert.equal(peers.get('C'+b.id).x,401)
  assert.equal(speech.length,5)
  b.close()
  c.close()
  assert.equal(registry.size,0)
})
