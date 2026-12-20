// Run on the staged Pages tree alongside smoke.cjs. Only PeerServer signaling
// is simulated. Chrome negotiates and carries actual WebRTC data channels.
const assert = require('node:assert/strict')
const {chromium} = require('playwright-core')
const origin = 'http://127.0.0.1:8731'
const editor = origin+'/Blockshire/editor/?view=play&version=004&plaza=1'
const peers = new Map(), signals = [], failures = []
let attempts = 0

// Playwright opens a local WebSocketRoute and never connects it to the network.
function signal(ws) {
  const url = new URL(ws.url()), id = url.searchParams.get('id')
  if (url.origin !== 'wss://0.peerjs.com' || url.pathname !== '/peerjs' || !id) {
    failures.push('Unexpected WebSocket endpoint')
    return ws.close()
  }
  attempts++
  const taken = peers.has(id)
  if (!taken) peers.set(id,ws)
  ws.onClose(()=>{ if (peers.get(id) === ws) peers.delete(id) })
  ws.onMessage(raw=>{
    const msg = JSON.parse(raw)
    if (msg.type === 'HEARTBEAT') return
    if (peers.get(id) !== ws || !['OFFER','ANSWER','CANDIDATE'].includes(msg.type)) {
      failures.push('Non-signaling traffic on WebSocket')
      return
    }
    signals.push(msg.type)
    peers.get(msg.dst)?.send(JSON.stringify({...msg,src:id}))
  })
  setImmediate(()=>ws.send(JSON.stringify({type:taken ? 'ID-TAKEN' : 'OPEN'})))
}

async function open(browser,label) {
  const ctx = await browser.newContext({viewport:{width:1360,height:860},serviceWorkers:'block'})
  await ctx.routeWebSocket('**/*',signal)
  await ctx.route(/^https?:\/\//,r=>new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
  await ctx.addInitScript(()=>{
    // Both isolated browsers run on one host. Never contact a public STUN/TURN service.
    const Native = globalThis.RTCPeerConnection
    if (!Native) return
    const pcs = globalThis.__plazaRTC = []
    globalThis.RTCPeerConnection = class extends Native {
      constructor(config) { super({...config,iceServers:[]}); pcs.push(this) }
      setConfiguration(config) { super.setConfiguration({...config,iceServers:[]}) }
    }
  })
  const page = await ctx.newPage()
  page.on('pageerror',e=>failures.push(label+' '+e.message))
  page.setDefaultTimeout(25000)
  await page.goto(editor,{waitUntil:'domcontentloaded'})
  const game = page.frameLocator('#play iframe')
  const scene = game.frameLocator('#world iframe')
  const chat = game.locator('.plaza-chat')
  const button = (root,name)=>root.getByRole('button',{name,exact:true})
  const status = name=>button(chat,name).waitFor()
  const bubble = text=>scene.locator('.speech').filter({hasText:text})
  await status('Local · 1')
  return {
    status,
    async join() {
      await page.bringToFront()
      const before = attempts
      await button(chat,'Join online').click()
      const dialog = game.locator('#panel[open]')
      await dialog.getByText(/IP address/).waitFor()
      assert.equal(attempts,before,'signaling requires consent')
      await button(dialog,'Join online').click()
    },
    async say(text) {
      await page.bringToFront()
      const field = chat.locator('input')
      await field.fill(text)
      await field.press('Enter')
      await bubble(text).waitFor({state:'visible',timeout:5000})
    },
    async see(text) {
      await page.bringToFront()
      const speech = bubble(text)
      await speech.waitFor({state:'visible',timeout:5000})
      assert.equal(await speech.textContent(),text)
      assert.equal(await speech.locator('*').count(),0)
    },
    async verifyRTC() {
      const result = await chat.evaluate(async()=>{
        const connected = globalThis.__plazaRTC.filter(pc=>pc.connectionState === 'connected')
        const reports = await Promise.all(connected.map(pc=>pc.getStats()))
        const stats = reports.flatMap(report=>Array.from(report.values()))
        return {
          privateICE:connected.every(pc=>pc.getConfiguration().iceServers.length === 0),
          twoWay:stats.some(s=>s.type === 'data-channel' && s.state === 'open' && s.messagesSent>0 && s.messagesReceived>0)
        }
      })
      assert.deepEqual(result,{privateICE:true,twoWay:true},label+' must exchange native RTC messages')
    },
    async leave() {
      await page.bringToFront()
      await button(chat,'Leave online').click()
      await status('Local · 1')
    }
  }
}

;(async()=>{
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',
    headless:true,
    args:['--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling',
      '--host-resolver-rules=MAP *.peerjs.com ~NOTFOUND, MAP stun.l.google.com ~NOTFOUND']
  })
  try {
    const a = await open(browser,'A'), b = await open(browser,'B')
    assert.equal(attempts,0)
    await a.join()
    await a.status('Online · 1')
    await b.join()
    await Promise.all([a.status('Online · 2'),b.status('Online · 2')])
    assert(signals.includes('OFFER') && signals.includes('ANSWER'))
    const hello = 'Meet by the fountain 🌱', reply = '许愿池见 <b>OK</b>'
    await b.say(hello)
    await a.see(hello)
    await a.say(reply)
    await b.see(reply)
    await Promise.all([a.verifyRTC(),b.verifyRTC()])
    await b.leave()
    await a.status('Online · 1')
    await a.leave()
    assert.deepEqual(failures,[])
    console.log('WebRTC passed: separate contexts, consent, Online · 2, two-way speech bubbles, departure')
  } finally {
    await browser.close()
    if(failures.length) console.error(failures)
  }
})().catch(error=>{console.error(error);process.exitCode=1})
