import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {equippedFarm} from '../game/welcome-farm.mjs'
import {unopenedBundle} from '../game/draw/index.mjs'

const source=readFileSync(new URL('../game/game.mjs',import.meta.url),'utf8')
const functions=source.match(/^(?:async )?function (?:syncWelcome|watchWelcome|welcomeCollection|farmActions|open|start|enterWallet|refresh|render)\([^\n]*\{[\s\S]*?^\}/gm)
assert.equal(functions.length,9)
function state(playing=true,status=4){
  const draws=[0,1,2].map(pool=>({pool,state:status,bundled:true,request:1n,
    held:status===4?[0n]:[],tokenId:status===4?0n:null,equipped:playing?0n:null}))
  return {active:true,playing,journey:{draws}}
}

const settle=()=>new Promise(resolve=>setImmediate(resolve))
function deferred(){
  let resolve
  const promise=new Promise(done=>{resolve=done})
  return {promise,resolve}
}

// Run the title and session routing with a controllable wallet and clock.
function title(initial=state()){
  const noop=()=>{},fail=e=>assert.fail(String(e)),screens=[]
  const timers=new Map(),document=new EventTarget(),window=new EventTarget()
  let now=1000,checks=0,stages=0,reads=0,changed
  const wallet={account:'alice',state:initial,c:{Genesis:{}},identity:()=>{checks++},pending:()=>null,
    reload:async()=>{reads++;return state()}}
  const ctx={
    document,window,assets:{},Date:{now:()=>now},
    setTimeout:(fn,ms)=>{timers.set(fn,now+ms);return fn},clearTimeout:fn=>timers.delete(fn),
    connect:async(provider,assets,report,onChange)=>{changed=onChange;return wallet},
    disconnect:()=>{ctx.waitingWallet?.stop?.();ctx.waitingWallet=null},
    waitingWallet:null,session:null,connecting:false,play:{},packs:true,
    equippedFarm,unopenedBundle,playLabel:(text,disabled=false)=>Object.assign(ctx.play,{text,disabled}),
    farmOptions:s=>({region:s.journey.draws[2].equipped}),baseDesign:{},
    farmMemory:{save:noop,clear:noop},connectionError:(_,e)=>fail(e),walletDesign:()=>({}),
    arrival:{defaults:()=>({}),paint:noop,stage:()=>{stages++;return true},
      show:name=>screens.push(name),enter:()=>screens.push('game')},
    $:()=>({querySelector:noop}),units:noop,starterChoice:noop,showStarter:noop,
    hotbar:{update:noop},walletStock:noop,showClock:noop,dispose:null,world:null,
    renderWorld:noop,showTrail:noop,renderAdmission:noop,button:noop,renderDraw:noop,
    talents:{},formatEther:noop,perform:noop,performMany:noop,send:fail,
    refreshing:null,submitting:false,revision:0,starterUpdate:noop,close:noop,dialog:null,
    toast:noop,message:e=>e,practiceOnly:false,statusHud:noop,
    hudClock:{prime:noop,pulse:noop,reset:noop},accountWatch:{applied:noop}
  }
  runInNewContext(functions.join('\n'),ctx)
  return {ctx,wallet,screens,timers,play:ctx.play,changed:()=>changed(),
    connect:(provider={on:noop})=>ctx.start({provider}),enter:()=>ctx.enterWallet(),
    counts:()=>({checks,stages,reads}),
    visibility:hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'))},
    async advance(ms){
      now+=ms
      for(const [fn,due] of [...timers])if(due<=now&&timers.delete(fn))void fn()
      await settle()
    },
    async refresh(next){wallet.reload=async()=>next;await ctx.refresh()}}
}
async function login(initial){
  const device=title(initial)
  await device.connect()
  await device.enter()
  return device
}

test('Enter waits for the farm frame and wallet verification, then opens synchronously',async()=>{
  const d=title(),frame=deferred(),account=deferred()
  d.ctx.arrival.stage=()=>frame.promise
  d.wallet.identity=()=>account.promise
  const connecting=d.connect()
  await settle()
  assert.deepEqual(d.play,{text:'Syncing farm…',disabled:true})
  frame.resolve(true)
  await settle()
  assert.equal(d.play.disabled,true)
  account.resolve()
  await connecting
  assert.deepEqual(d.play,{text:'Enter',disabled:false})
  d.wallet.identity=()=>assert.fail('second identity read')
  const entered=d.enter()
  assert.deepEqual(d.screens,['game'])
  await Promise.all([entered,d.enter()])
  assert.deepEqual(d.screens,['game'])
  assert.equal(d.timers.size,0)
})

test('a minute on the title renews before the tap and reuses the loaded scene',async()=>{
  const d=title()
  await d.connect()
  await d.advance(35000)
  assert.deepEqual(d.counts(),{checks:1,stages:1,reads:1})
  await d.advance(25000)
  assert.equal(d.play.disabled,false)
  await d.enter()
  assert.deepEqual(d.screens,['game'])
  assert.deepEqual(d.counts(),{checks:1,stages:1,reads:1})
})

test('a slow read cannot block a fresh tap or overwrite the active session',async()=>{
  const d=title(),read=deferred(),original=d.wallet.state
  await d.connect()
  d.wallet.reload=()=>read.promise
  await d.advance(35000)
  await d.enter()
  assert.deepEqual(d.screens,['game'])
  read.resolve(state(false))
  await settle()
  assert.equal(d.ctx.session.state,original)
  assert.equal(d.timers.size,0)
})

test('at expiry a slow renewal holds Enter through a changed farm frame',async()=>{
  const d=title(),read=deferred(),frame=deferred()
  let calls=0
  await d.connect()
  d.wallet.reload=()=>{calls++;return read.promise}
  await d.advance(35000)
  assert.equal(d.play.disabled,false)
  await d.advance(10000)
  assert.deepEqual(d.play,{text:'Syncing farm…',disabled:true})
  await d.enter()
  assert.equal(calls,1)
  const next=state()
  next.journey.draws[2].equipped=1n
  d.ctx.arrival.stage=()=>frame.promise
  read.resolve(next)
  await settle()
  assert.equal(d.play.disabled,true)
  assert.equal(d.ctx.session,null)
  frame.resolve(true)
  await settle()
  assert.deepEqual(d.play,{text:'Enter',disabled:false})
  await d.enter()
  assert.equal(d.ctx.session.state,next)
})

test('resume checks the account, coalesces wake events and ignores a disconnected wallet',async()=>{
  const d=title(),read=deferred()
  await d.connect()
  d.visibility(true)
  await d.advance(2000)
  d.visibility(false)
  await settle()
  assert.deepEqual(d.counts(),{checks:2,stages:1,reads:0})
  d.visibility(true)
  await d.advance(60000)
  assert.equal(d.counts().reads,0)
  let calls=0
  d.wallet.reload=()=>{calls++;return read.promise}
  d.visibility(false)
  d.ctx.window.dispatchEvent(new Event('pageshow'))
  assert.equal(calls,1)
  assert.equal(d.play.disabled,true)
  d.changed()
  read.resolve(state(false))
  await settle()
  assert.equal(d.timers.size,0)
  assert.equal(d.ctx.waitingWallet,null)
  assert.equal(d.ctx.session,null)
  assert.equal(d.wallet.state.playing,true)
})

test('providers without change notifications keep a final identity check',async()=>{
  const d=title()
  await d.connect({})
  d.wallet.identity=()=>{throw Error('Wallet changed')}
  await assert.rejects(d.enter(),/Wallet changed/)
  assert.equal(d.ctx.session,null)
})

test('a verified loadout opens the farm without reading local pack history',async t=>{
  let reads=0
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){reads++;throw Error('denied')}})
  t.after(()=>delete globalThis.localStorage)
  for(const adminSupply of [false,true]){
    const ready=state()
    ready.journey.adminSupply=adminSupply
    const device=await login(ready)
    await device.refresh(state())
    assert.deepEqual(device.screens,['game','game'])
  }
  assert.equal(reads,0)
})

test('a pending repeat draw does not block an already playable account',async()=>{
  const ready=state()
  ready.journey.adminSupply=true
  ready.journey.draws[0].state=2
  assert.deepEqual((await login(ready)).screens,['game'])
})

test('inactive and incomplete accounts keep onboarding, inconsistent equipment fails closed',async()=>{
  assert.deepEqual((await login({...state(false,1),active:false})).screens,['activation'])
  for(const status of [1,2,3,4])assert.deepEqual((await login(state(false,status))).screens,['draw'])
  const invalid=state()
  invalid.journey.draws[2].equipped=null
  await assert.rejects(login(invalid),/equipped character, house and farm/)
})

test('only a fresh delivery keeps the reveal screen when play unlocks',async()=>{
  const first=await login(state(false,2))
  await first.refresh(state())
  assert.deepEqual(first.screens,['draw','draw'])
  const returning=await login(state(false))
  await returning.refresh(state())
  assert.deepEqual(returning.screens,['draw','game'])
})


test('title Collection borrows the verified wallet, rechecks the current card and never enters',async()=>{
  const d=title(),{ctx,wallet}=d
  const original=wallet.state
  const details={collection:'GenesisCharacters',id:'1'}
  let album,review,applied
  const panel=ctx.panel={open:true,scrollTop:75}
  const received={blockNumber:50}
  Object.assign(ctx,{design:{rows:[]},arranging:()=>false,lesson:null,sceneKind:null,
    heading:()=>'',sheet:()=>({isConnected:true}),editorMode:false,
    review:{open:false},travel:()=>assert.fail('entered by travel'),
    renderPanel:async(host,context)=>{album=context},characterStarter:()=>'',prepareStart:op=>op,
    checkout:async(w,plan,update,valid)=>{
      assert.equal(w,wallet)
      assert.ok(valid())
      assert.equal(ctx.play.disabled,true)
      review=plan
      await update(undefined,received)
      return false
    }})
  const next=state()
  wallet.reload=async(key,change)=>{
    assert.equal(key,undefined)
    assert.equal(change,received)
    return next
  }
  wallet.applied=change=>{applied=change}
  ctx.open('album')
  assert.equal(album.state,undefined)
  ctx.dialog=null
  await d.connect()
  ctx.open('album',details)
  const prior=album
  assert.equal(album.state,original)
  assert.equal(album.c,wallet.c)
  assert.equal(review,undefined)
  const op={action:'equip',pool:0,id:1n,heading:'Switch',summary:'Equip'}
  await album.perform(op)
  assert.equal(review.steps[0],op)
  assert.equal(applied,received)
  assert.equal(album.state,next)
  assert.equal(album.detail,details)
  assert.equal(panel.scrollTop,75)
  assert.equal(d.ctx.session,null)
  assert.equal(ctx.play.disabled,false)
  review=undefined
  await prior.perform(op)
  assert.equal(review,undefined)
  const after=state()
  wallet.reload=async()=>after
  await d.advance(35000)
  assert.equal(album.state,after)
  d.changed()
  await album.perform(op)
  assert.equal(review,undefined)
  assert.deepEqual(d.screens,[])
})

test('title review excludes background renewals, resumes after cancellation and ignores old wallets',async()=>{
  const d=title(),{ctx,wallet}=d
  await d.connect()
  const pending=deferred(),ticket=ctx.waitingWallet
  const messages=[]
  const first=ticket.manage(()=>pending.promise,text=>messages.push(text))
  await settle()
  await d.advance(50000)
  await d.enter()
  assert.equal(ctx.session,null)
  assert.equal(d.counts().reads,0)
  await ticket.manage(()=>assert.fail('second request'),text=>messages.push(text))
  assert.equal(messages.length,1)
  pending.resolve()
  await first
  await settle()
  assert.equal(d.counts().reads,1)
  assert.equal(ctx.play.disabled,false)
  const stale=deferred()
  wallet.identity=()=>stale.promise
  const last=ticket.manage(()=>{},()=>assert.fail('stale notice'))
  d.changed()
  stale.resolve()
  await last
  assert.equal(d.timers.size,0)
  assert.equal(ctx.session,null)
})
