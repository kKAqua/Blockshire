import {createAccountWatch} from '../game/account-changes.mjs'
// Exercise the wallet player with controlled Base responses and a monotonic test clock.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {setImmediate as turn} from 'node:timers/promises'
import * as clock from '../game/clock.mjs'
import * as hud from '../game/rc7-hud-clock.mjs'
const src=readFileSync(new URL('../game/game.mjs',import.meta.url),'utf8')

const extract=(f)=>{
  const begin=src.search(new RegExp('^(?:async )?function '+f+'\\(','m'))
  assert.ok(begin>=0,'missing '+f)
  const end=src.indexOf('\n}',begin)
  assert.ok(end>begin)
  return src.slice(begin,end+2)
}
const after=async()=>{await turn();await turn()}
function deferred(){
  let resolve,reject
  const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail})
  return {resolve,reject,promise}
}
function node(parent,name,content,cls=''){
  const obj={name,cls,children:[],attrs:{},style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},
    set textContent(s){this._content=s??'';this.children=[]},
    get textContent(){return this._content+this.children.map(k=>k.textContent).join('')},
    setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},
    querySelector(k){return this.children.find(c=>c.name===k||'.'+c.cls===k)},
    replaceChildren(...nodes){this.textContent='';this.children=nodes}}
  obj.textContent=content
  if(parent)parent.children.push(obj)
  return obj
}
function calendar(tick){
  const dayBlock=BigInt(tick)%900n,dayIndex=BigInt(tick)/900n
  return {dayBlock,dayIndex,dayOfSeason:dayIndex%90n+1n,season:dayIndex/90n%4n,
    year:dayIndex/360n+1n,dayOfYear:dayIndex%360n+1n,night:dayBlock>=450n,
    phase:dayBlock/75n,minuteOfDay:(360n+dayBlock*1440n/900n)%1440n}
}
function account(name,block=100,tick=2200){
  const a={account:name,height:block,tick,clockReads:[],headers:0,sky:0,speed:1}
  a.state={playing:true,active:true,speed:1,calendar:calendar(tick),blockTag:block,tick:BigInt(tick),
    journey:{draws:[{},{equippedToken:0},{equipped:name==='A'?0:1}],garden:{plots:[]}},
    rules:{revision:1n},gearRules:{revision:1n},mail:false,weather:0,ranch:{camp:{visit:{stage:0},until:0}},
    vitals:{satiety:98,revision:1n,house:0,sleeping:false}}
  a.provider={async send(method,args){
    if(method==='eth_getBlockByNumber')return {number:'0x'+a.height.toString(16)}
    assert.equal(method,'eth_blockNumber')
    a.headers++
    if(a.headerBlock)return a.headerBlock
    return '0x'+a.height.toString(16)
  }}
  a.c={
    Homestead:{async currentWorld(farm,at){
      a.clockReads.push([farm,at.blockTag])
      if(a.skyBlock)return a.skyBlock
      return [calendar(a.tick+at.blockTag-block),BigInt(a.sky)]
    }},
    RoundPolicy:{speed:async()=>BigInt(a.speed)},
    FarmBalance:{balanceRevision:async()=>1n},
    TalentLogic:{itemRevision:async()=>1n},
    PaidDraw:{}
  }
  a.pending=()=>false
  a.close=()=>{}
  return a
}
const WEATHER=['Clear','Rain','Storm','Snow']
const SEASONS=['Spring','Summer','Autumn','Winter']
function game(t){
  const now={ms:1750000000000},actor=account('A')
  t.mock.method(Date,'now',()=>now.ms)
  const document={hidden:false},panel={open:false},review={open:false}
  const controls={clock:node(null,'button'),sync:node(null,'button'),draw:node(null,'div')}
  node(controls.clock,'img');const span=node(controls.clock,'span')
  const events=[],fx={readV:async()=>({...actor.state.vitals}),scout:async()=>false,mail:async()=>false}
  const skip=()=>{}
  const bindings={...clock,...hud,actor,accountWatch:createAccountWatch(),hydrateVisible:skip,$:id=>controls[id]??={},node,weather:WEATHER,seasons:SEASONS,document,panel,review,skip,
    practiceOnly:false,editorMode:false,statusHud:skip,weatherIcon:(w,night)=>String(w)+'/'+night,
    toast:x=>events.push('error '+x),showTrail:()=>events.push('trail'),
    readVitals:(...args)=>{events.push('vitals');return fx.readV(...args)},
    hasMail:(...args)=>{events.push('mail');return fx.mail(...args)},
    scoutChanged:(...args)=>{events.push('scout');return fx.scout(...args)},
    refresh:async()=>{events.push('refresh')},
    farmSky:f=>f,
    world:{update:f=>events.push('world '+f.blockTag),destroy:skip},
    events,showStarter:skip,stopDecorating:skip,lastFarm:skip,close:skip,arrival:{home:skip},playText:{},
  }
  t.mock.method(performance,'now',()=>now.ms)
  const body=`
    'use strict'
    let session=actor,dialog,submitting=false,refreshing,revision=0,maintenance,lastVitals=0,waiting=0,lastMail=0,lastScout=0,packs=false
    let retryTimer,retryCount,pendingPool,waitingWallet,paintedState,cardBook,baseDesign,design,sceneId,sceneKind,selectedWallet,badge,routeGate,walkOnArrival,dispose
    ${extract('disconnect')}
    ${extract('showClock')}
    ${src.slice(src.indexOf('const hudClock='),src.indexOf("$('sync').onclick"))}
    return {pulse,change(mode,value){
      if(mode==='transaction')submitting=value
      if(mode==='confirm')review.open=value
      if(mode==='refresh')refreshing=value
    },switchTo(other){disconnect();session=other}}
  `
  const run=new Function(...Object.keys(bindings),body)(...Object.values(bindings))
  const text=()=>span.textContent
  const pump=async(ms=2200,force=false)=>{now.ms+=ms;run.pulse(force);await after()}
  async function next(a=actor,ms=2200){
    a.height++
    await pump(ms)
    const {minuteOfDay,dayBlock}=calendar(a.tick+a.height-100)
    const expected=[minuteOfDay/60n,minuteOfDay%60n].map(x=>String(x).padStart(2,'0')).join(':')
    assert.ok(text().includes('Base #'+a.height),text())
    assert.ok(text().includes('Day ticks '+dayBlock+' / 900'),text())
    assert.ok(text().includes(expected),text())
  }
  return {run,panel,review,document,events,fx,text,actor,pump,next,title:()=>controls.clock.title}
}
for(const mode of ['transaction','confirm','refresh']){
 test('HUD progresses during '+mode+' without forcing an inventory refresh',async t=>{
  const g=game(t)
  await g.pump(0,true)
  g.run.change(mode,true)
  await g.next()
  await g.next()
  assert.ok(!g.events.includes('refresh'),g.events)
  assert.equal(g.actor.state.live,undefined)
 })
}
test('HUD remains live with pending vitals',async t=>{
 const g=game(t),hold=deferred()
 g.fx.readV=()=>hold.promise
 await g.pump(0,true)
 await g.next()
 assert.ok(g.events.includes('vitals'),g.events)
 await g.next()
 const mark=g.text()
 hold.resolve(g.actor.state.vitals)
 await after()
 assert.ok(g.text().includes('Base #102'),[mark,g.text()])
})
test('failed ancillary reads never pause clock',async t=>{
 const g=game(t)
 g.fx.readV=async()=>{throw Error('vitality network down')}
 await g.pump(0,true)
 await g.next()
 assert.ok(g.events.includes('vitals'),g.events)
 await g.next()
 assert.ok(!g.events.some(e=>String(e).includes('Time sync paused')),g.events)
})
test('hidden tab pauses, focus immediately catches up',async t=>{
 const g=game(t)
 await g.pump(0,true)
 g.document.hidden=true
 const count=g.actor.headers
 g.actor.height++
 await g.pump(4000)
 assert.equal(g.actor.headers,count)
 g.document.hidden=false
 await g.next(g.actor,1)
})
test('old account cannot stall or overwrite the new account',async t=>{
 const g=game(t),hold=deferred()
 await g.pump(0,true)
 g.actor.height=111
 g.actor.skyBlock=hold.promise
 await g.pump(2300)
 assert.ok(g.actor.clockReads.some(([_,k])=>k===111),g.actor.clockReads)
 const b=account('B',100,4000)
 b.sky=1
 g.run.switchTo(b)
 await g.pump(0,true)
 await g.next(b)
 const fresh=g.text()
 hold.resolve([calendar(2211),0n])
 await after()
 assert.equal(g.text(),fresh)
 assert.ok(fresh.includes('Rain'),fresh)
})

test('same confirmed head never becomes a fake new block or action state',async t=>{
 const g=game(t)
 await g.pump(0,true)
 await g.pump(3000)
 assert.match(g.text(),/16:40/)
 assert.doesNotMatch(g.text(),/undefined|NaN|~/)
 assert.match(g.text(),/Day ticks 400 \/ 900/)
 assert.match(g.text(),/Base #100/)
 assert.equal(g.actor.state.live,undefined)
 assert.equal(g.actor.state.calendar.dayBlock,400n)
 await g.pump(10000)
 assert.match(g.text(),/Syncing/)
 assert.match(g.title(),/Base #100/)
 assert.equal(g.actor.state.live,undefined)
 g.actor.height=106
 await g.pump(2200)
 assert.match(g.text(),/Day ticks 406 \/ 900/)
 assert.match(g.text(),/Base #106/)
 assert.equal(g.actor.state.live.blockTag,106)
})
test('recovery probe wins even when the older head finally returns',async t=>{
 const g=game(t),block=deferred()
 g.actor.headerBlock=block.promise
 await g.pump(0,true)
 await g.pump(2450)
 assert.equal(g.actor.headers,1)
 g.actor.headerBlock=null
 g.actor.height=104
 await g.pump(100)
 assert.equal(g.actor.headers,2)
 assert.match(g.text(),/Base #104/)
 const fresh=g.text()
 block.resolve('0x67')
 await after()
 assert.equal(g.text(),fresh)
 assert.equal(g.actor.state.live.blockTag,104)
})
test('a rejected world read leaves the last head intact, then auto-recovers',async t=>{
 const g=game(t),gate=deferred()
 await g.pump(0,true)
 g.actor.skyBlock=gate.promise
 g.actor.height=101
 await g.pump(2100)
 gate.reject(Error('RPC offline'))
 await after()
 assert.match(g.text(),/Base #100/)
 assert.equal(g.actor.state.live,undefined)
 g.actor.skyBlock=undefined
 await g.next()
 assert.equal(g.actor.state.live.blockTag,102)
})
test('weather does not carry over into unverified game day',async t=>{
 const g=game(t),other=account('B',100,2699)
 g.run.switchTo(other)
 await g.pump(0,true)
 await g.pump(3500)
 assert.match(g.text(),/05:58 · Clear/)
 await g.pump(1500)
 assert.match(g.text(),/Syncing/)
 assert.match(g.text(),/Spring 3/)
 assert.equal(other.state.live,undefined)
 other.sky=1
 await g.next(other)
 assert.match(g.text(),/Spring 4 · 06:00 · Rain/)
})
for(const mode of ['mail','scout','policy']){
 test('HUD advances during pending '+mode+' read',async t=>{
  const g=game(t),gate=deferred()
  let count=0
  const pending=()=>{count++;return gate.promise}
  if(mode==='policy')g.actor.c.RoundPolicy.speed=pending
  else g.fx[mode]=pending
  await g.pump(0,true)
  await g.next()
  assert.equal(count,1)
  await g.next()
  assert.equal(count,1)
  if(mode==='policy')assert.equal(g.actor.state.live,undefined)
  else assert.equal(g.actor.state.live.blockTag,102)
  gate.reject(Error('auxiliary reader offline'))
  await after()
  assert.match(g.text(),/Base #102/)
  assert.ok(!g.events.includes('refresh'))
 })
}


test('clock reader bypasses the snapshot queue',async()=>{
  const a=account('A')
  a.clockSource={provider:a.provider,home:a.c.Homestead}
  a.provider={send:()=>assert.fail('used snapshot provider')}
  a.c.Homestead=null
  a.height++
  const f=await hud.sampleClock(a,a.state,100)
  assert.equal(f.blockTag,101)
  assert.deepEqual(a.clockReads,[[0,101]])
  assert.equal(f.calendar.dayBlock,401n)
})
// The actual ethers Result exposes names through a Proxy. Object spread
// loses those names; a plain calendar fixture would miss the regression.
function encoded(tick,w=1){
  const c=calendar(tick)
  const names=['dayIndex','year','dayOfYear','season','dayOfSeason','dayBlock','night','phase','minuteOfDay']
  const tuple=Object.freeze(names.map(name=>c[name]))
  return [new Proxy(tuple,{get(target,key){
    return names.includes(key)?target[names.indexOf(key)]:Reflect.get(target,key)
  }}),w,false]
}

test('proxy tuple retains date and year through a delayed block at 09:29',async t=>{
 const g=game(t),a=account('A',76980138,2830)
 g.run.switchTo(a)
 a.skyBlock=encoded(2831)
 assert.equal(({...a.skyBlock[0]}).season,undefined)
 a.height++
 await g.pump(0,true)
 for(const elapsed of [0,2401,1500,3000]){
   await g.pump(elapsed)
   assert.match(g.text(),/Spring 4 · 09:29 · Rain/)
   assert.match(g.text(),/Day ticks 131 \/ 900/)
   assert.match(g.title(),/Year 1 .*Base #76,980,139/)
   assert.doesNotMatch(g.text()+g.title(),/undefined|NaN|~/)
 }
 assert.match(g.text(),/Syncing/)
 a.skyBlock=encoded(2835)
 a.height+=4
 await g.pump(1,true)
 assert.match(g.text(),/09:36 · Rain/)
 assert.match(g.text(),/Base #76,980,143/)
})
test('midnight, season and year only roll over with a verified block',async t=>{
 const g=game(t)
 for(const [from,expected] of [[674,'Spring 1 · 00:00'],[80999,'Summer 1 · 06:00'],[323999,'Spring 1 · 06:00']]){
   const a=account('A',100,from)
   g.run.switchTo(a)
   await g.pump(0,true)
   const before=g.text()
   await g.pump(3000)
   assert.equal(g.text(),before)
   a.height++
   a.skyBlock=encoded(from+1,3)
   await g.pump(1200)
   assert.ok(g.text().includes(expected+' · Snow'),g.text())
   if(from===323999)assert.match(g.title(),/Year 2/)
 }
})
test('reject incomplete, inconsistent and backward samples, recover on the next good block',async t=>{
 const g=game(t),a=g.actor
 await g.pump(0,true)
 for(const reply of [[{...calendar(2201),season:undefined},0],[calendar(2202),7],
   [{...calendar(2203),minuteOfDay:0n},1],[calendar(2199),0]]){
   a.height++
   a.skyBlock=reply
   await g.pump(1000)
   assert.match(g.text(),/Spring 3 · 16:40 · Clear/)
   assert.equal(a.state.live,undefined)
 }
 a.skyBlock=undefined
 await g.next()
})

function subscription(){
 const requests=[],handlers=new Set()
 return {requests,handlers,on:(_,fn)=>handlers.add(fn),removeListener:(_,fn)=>handlers.delete(fn),
   async request(input){requests.push(input);return 's1'},
   announce(height,key='s1'){
     for(const handle of handlers)handle({type:'eth_subscription',data:{subscription:key,
       result:{number:'0x'+height.toString(16)}}})
   }}
}

test('push reads the pinned world immediately, coalesces bursts and stops on close',async()=>{
 const a=account('A'),wallet=subscription(),painted=[]
 let ms=0,visible=true
 const clock=hud.createHudClock({now:()=>ms,paint:(_,f)=>painted.push(f.blockTag),confirmed(){},
   getWallet:()=>wallet,visible:()=>visible})
 await clock.pulse(a)
 assert.deepEqual(wallet.requests,[{method:'eth_subscribe',params:['newHeads']}])
 wallet.announce(107,'other')
 wallet.announce(100)
 assert.equal(a.clockReads.length,0)
 const gate=deferred()
 a.skyBlock=gate.promise
 wallet.announce(101)
 wallet.announce(102)
 wallet.announce(103)
 wallet.announce(103)
 assert.deepEqual(a.clockReads,[[0,101]])
 a.skyBlock=null
 gate.resolve(encoded(2201))
 await after()
 assert.deepEqual(a.clockReads,[[0,101]])
 ms=800
 await clock.pulse(a)
 assert.deepEqual(a.clockReads,[[0,101],[0,103]])
 assert.deepEqual(painted,[100,101,103])
 assert.equal(a.headers,1)
 visible=false
 wallet.announce(104)
 await after()
 assert.equal(a.clockReads.length,2)
 visible=true
 a.height=110
 ms=4000
 await clock.pulse(a,true)
 assert.equal(painted.at(-1),110)
 clock.reset()
 wallet.announce(111)
 assert.equal(wallet.handlers.size,0)
 assert.deepEqual(wallet.requests.at(-1),{method:'eth_unsubscribe',params:['s1']})
 assert.equal(a.clockReads.length,3)
})
test('late subscription is cancelled and unsupported wallets fall back without blocking play',async()=>{
 const wallet=subscription(),gate=deferred(),a=account('A')
 wallet.request=async input=>{wallet.requests.push(input);return gate.promise}
 const stop=hud.watchHeads(wallet,()=>assert.fail('released subscription'))
 stop()
 gate.resolve('s2')
 await after()
 assert.deepEqual(wallet.requests.at(-1),{method:'eth_unsubscribe',params:['s2']})
 assert.equal(wallet.handlers.size,0)
 let ms=0,tries=0,last
 wallet.request=async()=>{tries++;throw Error('unsupported')}
 const clock=hud.createHudClock({now:()=>ms,getWallet:()=>wallet,confirmed(){},paint:(_,f)=>last=f.blockTag})
 await clock.pulse(a)
 a.height++
 ms=999
 await clock.pulse(a)
 assert.equal(last,100)
 ms=1000
 await clock.pulse(a)
 assert.equal(last,101)
 assert.equal(tries,1)
 clock.reset()
})
test('staging warms the first visible frame without entering the game or sharing accounts',async()=>{
 const a=account('A'),b=account('B'),painted=[],audits=[]
 const clock=hud.createHudClock({now:()=>6000,paint:(s,f)=>painted.push([s,f.blockTag]),confirmed:(_,s)=>audits.push(s)})
 a.height=103
 await clock.prime(a)
 assert.deepEqual([painted,audits],[[],[]])
 await clock.pulse(a,true)
 assert.deepEqual(painted,[[a.state,103]])
 assert.equal(a.headers,1)
 await clock.pulse(b)
 assert.equal(painted.at(-1)[1],100)
 assert.equal(painted.at(-1)[0],b.state)
})
test('older reload or a slow wallet cannot move the same farm clock backward',async()=>{
 const a=account('A'),shown=[]
 let ms=0
 const clock=hud.createHudClock({now:()=>ms,confirmed(){},paint:(_s,f,q)=>shown.push([f.blockTag,q])})
 a.height=108
 await clock.pulse(a)
 a.state={...a.state,blockTag:104}
 a.height=105
 ms=1200
 await clock.pulse(a,true)
 assert.equal(shown.at(-1)[0],108)
 a.state={...a.state,farmRoster:{active:9}}
 a.height=104
 await clock.pulse(a,true)
 assert.equal(shown.at(-1)[0],104)
})

test('cached block numbers get a bounded header check, never an inferred height',async()=>{
 const a=account('A')
 let ms=0,head=100,probes=0
 a.provider.send=async(method,params)=>{
   if(method==='eth_blockNumber')return '0x64'
   assert.equal(method,'eth_getBlockByNumber')
   assert.deepEqual(params,['latest',false])
   probes++
   return {number:'0x'+head.toString(16)}
 }
 const clock=hud.createHudClock({now:()=>ms,confirmed(){},paint(){}})
 await clock.pulse(a)
 for(ms=1000;ms<8000;ms+=1000)await clock.pulse(a)
 assert.equal(probes,1)
 assert.deepEqual(a.clockReads,[])
 head=104
 await clock.pulse(a)
 assert.equal(probes,2)
 assert.deepEqual(a.clockReads,[[0,104]])
 assert.equal(clock.latest(a.state).blockTag,104)
})

test('608/900 recovers on a real header even with two stuck number calls',async t=>{
  const g=game(t),a=account('A',100,4208)
  a.state.weather=1
  a.sky=1
  g.run.switchTo(a)
  let probes=0
  a.provider.send=async method=>{
    if(method==='eth_blockNumber')return new Promise(()=>{})
    assert.equal(method,'eth_getBlockByNumber')
    probes++
    return {number:'0x68'}
  }
  await g.pump(0,true)
  assert.match(g.text(),/Spring 5 · 22:12 · RainDay ticks 608/)
  await g.pump(2550)
  await g.pump(1000)
  assert.equal(probes,1)
  assert.match(g.text(),/Day ticks 612 .*Base #104/)
  assert.equal(a.state.live.blockTag,104)
})
test('a lagging eth_call replica can read the preceding block without replaying old data',async()=>{
  const a=account('A')
  a.c.Homestead.currentWorld=async(farm,at)=>{
    if(at.blockTag===104)throw Error('header not found')
    return encoded(2203)
  }
  assert.equal((await hud.sampleClock(a,a.state,100,104)).blockTag,103)
  await assert.rejects(hud.sampleClock(a,a.state,103,104),/header not found/)
})
test('independent world read bypasses all wallet stalls and never authorizes a player action',async t=>{
  const g=game(t),a=g.actor
  const held=deferred()
  let blockTag=105
  a.clockSource={provider:{send:()=>held.promise},home:a.c.Homestead,readPublic:async farm=>{
    assert.equal(farm,0)
    return {blockTag,calendar:calendar(2200+blockTag-100),weather:1}
  }}
  await g.pump(0,true)
  await g.pump(2600)
  await g.pump(2500)
  assert.match(g.text(),/Day ticks 405 .*Base #105/)
  assert.equal(a.state.live,undefined)
  assert.match(g.title(),/Public world read/)
  blockTag=106
  await g.pump(2200)
  assert.match(g.text(),/Base #106/)
  held.resolve('0x67')
  await after()
  assert.match(g.text(),/Base #106/)
  assert.equal(a.state.live.blockTag,103)
  a.clockSource.provider=a.provider
  a.height=107
  await g.pump(1200,true)
  assert.match(g.text(),/Base #107/)
  assert.equal(a.state.live.blockTag,107)
  assert.doesNotMatch(g.title(),/Public world read/)
})
test('rejected numbers trigger recovery without an extension subscription',async t=>{
  const g=game(t),a=g.actor
  a.provider.send=async method=>{
    if(method==='eth_blockNumber')throw Error('unsupported')
    return {number:'0x67'}
  }
  await g.pump(0,true)
  await g.pump(1000)
  assert.match(g.text(),/Base #103/)
})
test('a public reply for a previous farm cannot paint into a replacement state',async t=>{
  const g=game(t),a=g.actor,gate=deferred()
  a.clockSource={provider:a.provider,home:a.c.Homestead,readPublic:()=>gate.promise}
  await g.pump(0,true)
  await g.pump(3001)
  g.run.switchTo(account('B',100,4000))
  await g.pump(0,true)
  const text=g.text()
  gate.resolve({blockTag:121,calendar:calendar(2221),weather:3})
  await after()
  assert.equal(g.text(),text)
})

