// One transient room per game mode. No persistence, signing or game authority.
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import WebSocket from 'faye-websocket'
import {PLAZA_PATH,PLAYER_LIMIT,plazaState,plazaText} from '../../frontend/ver-004/game/plaza-network.mjs'

export function createRelay({origins=['https://kkaqua.github.io']}={}) {
  const rooms = new Map(['practice','wallet'].map(realm => [PLAZA_PATH+'/'+realm,{realm,users:new Map()}]))
  const server = createServer((req,res)=>{
    if(req.method === 'GET' && req.url === PLAZA_PATH+'/health') {
      res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'})
      res.end('blockshire-plaza-004')
    } else res.writeHead(404).end()
  })
  server.on('upgrade',(req,stream,head)=>{
    const room = rooms.get(req.url)
    if(!room || !origins.includes(req.headers.origin) || req.headers['sec-websocket-version'] !== '13' ||
       !WebSocket.isWebSocket(req) || room.users.size >= PLAYER_LIMIT) {
      stream.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      return
    }
    const {users,realm} = room
    const id = randomUUID()
    const ws = new WebSocket(req,stream,head,null,{maxLength:4096})
    const user = {
      send(data) {
        if(stream.writableLength > 65536) stream.destroy()
        else if(ws.readyState === 1) ws.send(data)
      }
    }
    users.set(id,user)
    function tellOthers(message) {
      const data = JSON.stringify({...message,id})
      for(const peer of users.values()) if(peer !== user && peer.state) peer.send(data)
    }
    let windowStart = performance.now(), count = 0, chat = -Infinity, lastSeen = windowStart
    const interval = setInterval(()=>{
      if(performance.now()-lastSeen > 20000) stream.destroy()
      else user.send('{"type":"pulse"}')
    },5000)
    ws.on('open',()=>user.send(JSON.stringify({type:'welcome',id})))
    ws.on('message',event=>{
      const stamp = performance.now()
      if(stamp-windowStart >= 1000) { count = 0; windowStart = stamp }
      if(++count > 24 || typeof event.data !== 'string') return stream.destroy()
      let message
      try { message = JSON.parse(event.data) } catch { return }
      if(message?.type === 'state') {
        const state = plazaState(message.state,realm,user.state)
        if(!state) return
        lastSeen = stamp
        if(!user.state) {
          for(const [key,peer] of users) if(peer.state) {
            user.send(JSON.stringify({type:'state',id:key,state:peer.state}))
          }
        }
        user.state = state
        const {profile,...pose} = state
        tellOthers({type:'state',state:message.state.profile ? state : pose})
      } else if(message?.type === 'chat' && user.state && stamp-chat >= 900) {
        const text = plazaText(message.text)
        if(!text) return
        chat = stamp
        tellOthers({type:'chat',text})
      }
    })
    ws.on('close',()=>{
      clearInterval(interval)
      users.delete(id)
      if(user.state) tellOthers({type:'leave'})
    })
  })
  return server
}

if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origins = process.env.PLAZA_ORIGINS?.split(',').map(s=>s.trim()).filter(Boolean)
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || 8787)
  createRelay({origins}).listen(port,host,()=>console.log('BlockShire plaza relay listening on',host,port))
}
