// The first browser to register the room ID hosts it. Separate both the
// signaling IDs and the accepted links. Neither room authenticates visitors.
const practice = {room:'blockshire-ver005-practice-plaza-1',guest:'blockshire-v005-',label:'blockshire-v005-plaza-1'}
const wallet = {room:'blockshire-ver005-wallet-plaza-1',guest:'blockshire-wallet-v005-',label:'blockshire-wallet-v005-plaza-1'}
const MAX_GUESTS = 23
const STALE = 25000

export function publicRoom(Peer,{realm,id,peers,receive,ready,offline,announce}) {
  if(realm !== 'practice' && realm !== 'wallet') throw Error('Invalid public plaza realm')
  const {room:ROOM,guest:GUEST,label:LABEL} = realm === 'wallet' ? wallet : practice
  let peer, host, closed = false, attempts = 0, retry, deadline, lastRx
  const guests = new Map()
  function dispose() {
    clearTimeout(deadline)
    clearTimeout(retry)
    const previous = peer
    peer = host = null
    guests.clear()
    previous?.destroy()
  }
  function reset() {
    if(closed || !peer) return
    dispose()
    offline()
    if(!closed) retry = setTimeout(()=>start(true),Math.min(16000,500*2**attempts++)+Math.random()*500)
  }
  function send(link,packet) {
    if(!link?.open) return
    if(link.dataChannel?.bufferedAmount > 131072) return link.close()
    link.send(JSON.stringify(packet))
  }
  function forward(packet,except) {
    for(const {link} of guests.values()) if(link !== except) send(link,packet)
  }
  function decode(data) {
    if(typeof data !== 'string' || data.length > 4096) return
    try { return JSON.parse(data) } catch { return }
  }
  function accept(link) {
    const key = link.peer.slice(GUEST.length)
    if(link.label !== LABEL || link.serialization !== 'raw' || !link.peer.startsWith(GUEST) ||
       !/^[0-9a-f-]{36}$/.test(key) || key === id || guests.size >= MAX_GUESTS || guests.has(key)) {
      link.close()
      return
    }
    const client = {link,seen:performance.now(),count:0,start:performance.now()}
    guests.set(key,client)
    const current = ()=>guests.get(key) === client
    function drop() {
      if(!current()) return
      guests.delete(key)
      const leave = {type:'leave',id:key}
      receive(leave)
      forward(leave)
      link.close()
    }
    client.drop = drop
    link.on('close',drop)
    link.on('error',drop)
    link.on('open',()=>{
      if(!current()) return
      for(const [other,entry] of peers) send(link,{type:'state',id:other,state:entry.state})
      announce()
    })
    link.on('data',data=>{
      if(!current() || !link.open) return
      const stamp = performance.now()
      if(stamp-client.start >= 1000) { client.start = stamp; client.count = 0 }
      if(++client.count > 24) return drop()
      const packet = decode(data)
      if(!['state','chat'].includes(packet?.type)) return
      // Discard caller-provided IDs. Forward only sanitized, rate-limited fields.
      const clean = receive({...packet,id:key})
      if(!clean) return
      if(clean.type === 'state') client.seen = stamp
      forward(clean,link)
    })
  }
  function connected() {
    clearTimeout(deadline)
    attempts = 0
    ready()
  }
  function join(active) {
    const link = active.connect(ROOM,{label:LABEL,reliable:true,serialization:'raw'})
    if(!link) return reset()
    host = link
    const current = ()=>host === link && peer === active
    link.on('open',()=>{
      if(!current()) return
      lastRx = performance.now()
      connected()
    })
    link.on('data',data=>{
      if(!current()) return
      const packet = decode(data)
      if(!['state','chat','leave'].includes(packet?.type)) return
      if(receive(packet)) lastRx = performance.now()
    })
    link.on('error',()=>{if(current()) reset()})
    link.on('close',()=>{if(current()) reset()})
  }
  function start(leader) {
    if(closed) return
    let active
    try {
      // Explicit IDs avoid a preliminary HTTP request for a random ID.
      active = peer = new Peer(leader ? ROOM : GUEST+id,{host:'0.peerjs.com',secure:true,port:443,debug:0})
    } catch { offline(); return }
    deadline = setTimeout(reset,16000)
    active.on('call',call=>call.close())
    active.on('connection',link=>{
      if(leader && peer === active) accept(link)
      else link.close()
    })
    active.on('open',()=>{
      if(peer !== active) return
      if(leader) connected()
      else join(active)
    })
    active.on('error',error=>{
      if(peer !== active) return
      if(leader && error.type === 'unavailable-id') {
        dispose()
        start(false)
      } else if(!leader || !['peer-unavailable','webrtc'].includes(error.type)) reset()
    })
    active.on('disconnected',()=>{if(peer === active) reset()})
    active.on('close',()=>{if(peer === active) reset()})
  }
  const timer = setInterval(()=>{
    const stamp = performance.now()
    if(host?.open && stamp-lastRx > STALE) reset()
    for(const guest of guests.values()) if(stamp-guest.seen > STALE) guest.drop()
  },2500)
  queueMicrotask(()=>start(true))
  return {
    postMessage(packet) {
      if(host) send(host,packet)
      else forward(packet)
    },
    close() {
      closed = true
      clearInterval(timer)
      dispose()
    }
  }
}
