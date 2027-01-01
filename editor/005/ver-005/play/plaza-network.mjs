import {validSlot} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
// A release may pin a project-operated relay base here, e.g. wss://host/Blockshire/plaza.
// With no pin, use a same-origin relay if present. GitHub Pages is static.
export const PLAZA_RELAY = ''
export const PLAZA_PATH = '/Blockshire/plaza'
export const CHAT_LIMIT = 120
export const PLAYER_LIMIT = 64
const HEARTBEAT = 5000
const TIMEOUT = 22000
const STEP = 100

const integer = (n,max) => Number.isInteger(n) && n >= 0 && n <= max
const byte = n => integer(n,255) ? n : 0
const array = (a,n) => Array.isArray(a) ? a.slice(0,n) : []
const coord = n => Number.isFinite(n) && Math.abs(n) <= 65535
const uuid = s => typeof s === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s)
const address = s => typeof s === 'string' && /^0x[\da-f]{40}$/i.test(s)
const now = () => performance.now()

export function plazaText(value,limit=CHAT_LIMIT) {
  if(typeof value !== 'string') return ''
  const line = value.slice(0,512).replace(/[\p{Cc}\p{Bidi_Control}\u200b\ufeff]/gu,' ').replace(/\s+/gu,' ').trim()
  return Array.from(line).slice(0,limit).join('')
}

// Keep only public *display* data. Never serialize a session, inventory or entire player.
// Client reports (including wallet addresses) are untrusted and grant no permissions.
function snapshot(p,realm) {
  // Wallet visits and outfits come from chain reads. Never broadcast a farm,
  // inventory or session to a player-hosted room, even on a full heartbeat.
  if(realm === 'public-wallet') {
    if(!integer(p?.hero,12) || !address(p.wallet)) return null
    const profile = {hero:p.hero, wallet:p.wallet}
    if(p.name) profile.name = plazaText(p.name,24)
    return profile
  }
  if(!integer(p?.hero,12) || !integer(p.house,2) || !integer(p.farm,2)) return null
  const profile = {
    hero:p.hero, house:p.house, farm:p.farm, repaired:p.repaired === true,
    pets:array(p.pets,5).filter(id => integer(id,255)),
    beds:array(p.beds,9).map(b => ({
      kind:byte(b?.kind), phase:integer(b?.phase,3) ? b.phase : 0,
      locked:b?.locked === true, dead:b?.dead === true
    })),
    pens:array(p.pens,3).map(a => ({
      species:byte(a?.species), count:integer(a?.count,3) ? a.count : 0, locked:a?.locked === true
    }))
  }
  if(realm === 'wallet' && address(p.wallet)) profile.wallet = p.wallet
  // A practice preview carries only bounded cosmetic choices. Wallet profiles
  // discard peer-supplied looks and resolve the equipped token on chain.
  if(realm==='practice'&&p.look){
    const {outfit,headwear,hair,dye,iris}=p.look
    const face=p.hero===10?hair===0&&dye===0&&iris===0:
      validSlot(3,hair)&&hair>0&&integer(dye,0xffffff)&&validSlot(4,iris)&&iris>0
    if(face&&validSlot(1,outfit)&&validSlot(2,headwear))profile.look={outfit,headwear,hair,dye,iris}
  }
  if(realm==='practice'&&Array.isArray(p.decor))profile.decor=array(p.decor,64).filter(v=>integer(v,4294967295))
  if(p.name) profile.name = plazaText(p.name,24)
  return profile
}

export function plazaState(data,realm,previous) {
  if(!coord(data?.x) || !coord(data.y) || !['up','right','down','left'].includes(data.dir)) return null
  const profile = data.profile === undefined ? previous?.profile : snapshot(data.profile,realm)
  if(!profile) return null
  return {
    x:Math.round(data.x*10)/10, y:Math.round(data.y*10)/10, dir:data.dir,
    moving:data.moving === true, profile
  }
}

async function discover() {
  const page = globalThis.location
  if(!page || /(^|\.)github\.io$/i.test(page.hostname) || !/^https?:$/.test(page.protocol)) return ''
  try {
    const res = await fetch(PLAZA_PATH+'/health',{
      credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(1500)
    })
    if(res.ok && await res.text() === 'blockshire-plaza-005') {
      return (page.protocol === 'https:' ? 'wss://' : 'ws://') + page.host + PLAZA_PATH
    }
  } catch { /* static preview */ }
  return ''
}

function relayURL(base,realm) {
  const url = new URL(base)
  const dev = ['127.0.0.1','localhost','[::1]'].includes(url.hostname)
  if((url.protocol !== 'wss:' && !(dev && url.protocol === 'ws:')) ||
    url.search || url.hash || url.username || url.password) throw Error('Invalid plaza relay')
  url.pathname = url.pathname.replace(/\/$/,'') + '/' + realm
  return url.href
}

// The caller owns one connection for the lifetime of a market visit.
// Updates are coalesced, including the last step before a character stops.
export function createPlazaNetwork({
  onPeer=()=>{}, onLeave=()=>{}, onChat=()=>{}, onStatus=()=>{},
  realm='practice', url=PLAZA_RELAY, publicPractice=false, publicWallet=false
}={}) {
  if(publicPractice && realm !== 'practice') throw Error('Public rooms are for practice only')
  if(publicWallet && realm !== 'wallet') throw Error('Wallet room requires a wallet session')
  if(!['practice','wallet'].includes(realm)) throw Error('Invalid plaza realm')
  const view = publicWallet === true ? 'public-wallet' : realm
  // Local HTTP previews may have getRandomValues but no secure-context randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const hex = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  let id = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
  let channel, socket, retry, stopped = false, attempts = 0
  let mode, latest, sent, lastProfile, lastSent = -Infinity, lastFull = -Infinity, lastChat = -Infinity, lastRx
  const peers = new Map()

  function status(next) {
    if(mode !== next) { mode = next; onStatus(next) }
  }
  function remove(key) {
    if(peers.delete(key)) onLeave(key)
  }
  function clear() {
    for(const key of peers.keys()) remove(key)
    sent = lastProfile = null
    lastSent = -Infinity
  }
  function emit(message) {
    if(stopped) return false
    if(channel) channel.postMessage({...message,id})
    else if(socket?.readyState === 1 && socket.bufferedAmount < 32768 && mode === 'online') {
      socket.send(JSON.stringify(message))
    } else return false
    return true
  }
  function flush(force=false) {
    if(!latest || !['online','local','public'].includes(mode)) return
    const stamp = now()
    if(!force && stamp-lastSent < STEP-1) return
    const state = plazaState(latest,view)
    if(!state) return
    const {profile,...pose} = state
    const signature = JSON.stringify(profile)
    const full = force || signature !== lastProfile || stamp-lastFull >= HEARTBEAT
    if(!full && sent && pose.x === sent.x && pose.y === sent.y && pose.dir === sent.dir && pose.moving === sent.moving) return
    if(emit({type:'state',state:full ? state : pose})) {
      sent = pose
      lastProfile = signature
      if(full) lastFull = stamp
      lastSent = stamp
    }
  }
  function receive(message) {
    if(stopped || !uuid(message?.id) || message.id === id) return
    const key = message.id
    const peer = peers.get(key)
    switch(message.type) {
      case 'hello':
        if(channel) flush(true)
        break
      case 'state': {
        if(!peer && peers.size >= PLAYER_LIMIT-1) return
        const state = plazaState(message.state,view,peer?.state)
        if(!state) return
        peers.set(key,{state,seen:now(),chat:peer?.chat ?? -Infinity})
        onPeer(key,state)
        if(message.state.profile) return {type:'state',id:key,state}
        const {profile,...pose} = state
        return {type:'state',id:key,state:pose}
      }
      case 'chat': {
        const line = plazaText(message.text)
        if(!line || !peer || (channel && now()-peer.chat < 750)) return
        peer.chat = now()
        onChat(key,line)
        return {type:'chat',id:key,text:line}
      }
      case 'leave':
        remove(key)
    }
  }

  function local() {
    try {
      channel = new BroadcastChannel('blockshire:005:plaza:'+realm)
    } catch { status('offline'); return }
    channel.onmessage = event => receive(event.data)
    status('local')
    emit({type:'hello'})
    flush(true)
  }
  function connect(endpoint) {
    if(stopped) return
    status('connecting')
    try { socket = new WebSocket(endpoint) }
    catch { status('offline'); return }
    const active = socket
    lastRx = now()
    active.onmessage = event => {
      if(stopped || socket !== active || typeof event.data !== 'string' || event.data.length > 4096) return
      let message
      try { message = JSON.parse(event.data) } catch { return }
      lastRx = now()
      if(mode !== 'online') {
        if(message?.type !== 'welcome' || !uuid(message.id)) return
        id = message.id
        attempts = 0
        status('online')
        flush(true)
      } else receive(message)
    }
    active.onclose = () => {
      if(stopped || socket !== active) return
      socket = null
      clear()
      status('offline')
      retry = setTimeout(()=>connect(endpoint), Math.min(16000,500*2**attempts++) + Math.random()*300)
    }
  }
  const timer = setInterval(()=>{
    const stamp = now()
    if(socket && stamp-lastRx > TIMEOUT) socket.close()
    for(const [key,peer] of peers) if(stamp-peer.seen > TIMEOUT) remove(key)
    flush()
  },STEP)

  function close() {
    if(stopped) return
    if(channel && mode !== 'offline') emit({type:'leave'})
    stopped = true
    clearInterval(timer)
    clearTimeout(retry)
    channel?.close()
    socket?.close()
    clear()
    globalThis.removeEventListener?.('pagehide',hide)
  }
  function hide(event) {
    if(!event.persisted) close()
  }
  globalThis.addEventListener?.('pagehide',hide)
  queueMicrotask(async()=>{
    if(stopped) return
    status('connecting')
    if(publicPractice === true || publicWallet === true) {
      try {
        if(!globalThis.RTCPeerConnection) throw Error('WebRTC unavailable')
        const {publicRoom} = await import('./plaza-public.mjs?v=d04b8ba9a86d74f4')
        await import('./vendor/peerjs-1.5.5.min.js')
        if(stopped) return
        channel = publicRoom(window.peerjs.Peer,{
          realm,id,peers,receive,announce:()=>flush(true),
          ready:()=>{status('public');flush(true)},
          offline:()=>{clear();status('offline')}
        })
      } catch { if(!stopped) status('offline') }
      return
    }
    const base = url || await discover()
    if(stopped) return
    if(!base) return local()
    let endpoint
    try { endpoint = relayURL(base,realm) }
    catch { status('offline'); return }
    connect(endpoint)
  })
  return {
    get id(){return id},
    update(state) {
      if(stopped) return
      latest = state
      if(!sent) flush()
    },
    say(value) {
      const text = plazaText(value)
      if(!sent || !text || now()-lastChat < 1000 || !emit({type:'chat',text})) return false
      lastChat = now()
      onChat(id,text)
      return true
    },
    close
  }
}
