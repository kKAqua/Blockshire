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
  const bindings={...clock,...hud,actor,$:id=>controls[id]??={},node,weather:WEATHER,seasons:SEASONS,document,panel,review,skip,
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
 assert.match(g.text(),/~16:41/)
 assert.match(g.text(),/~Day ticks 401 \/ 900/)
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
 await g.pump(7100)
 assert.equal(g.actor.headers,1)
 g.actor.headerBlock=null
 g.actor.height=104
 await g.pump(1100)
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
  assert.equal(g.actor.state.live,undefined)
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
test('speed, midnight and day boundary follow the game calendar without advancing Base',()=>{
  const anchor={blockTag:100,calendar:calendar(2200)}
  const d=hud.clockDisplay(anchor,3000,1)
  assert.equal(d.frame.calendar.dayBlock,401n)
  assert.equal(d.frame.calendar.minuteOfDay,1001n)
  assert.equal(d.frame.blockTag,100)
  assert.equal(hud.clockDisplay(anchor,3000,10).frame.calendar.dayBlock,415n)
  const midnight=hud.clockDisplay({...anchor,calendar:calendar(674)},3000,1)
  assert.equal(midnight.frame.calendar.minuteOfDay,0n)
  assert.equal(midnight.frame.calendar.night,true)
  assert.equal(hud.clockDisplay(anchor,5000,100).quality,'estimate')
  assert.equal(hud.clockDisplay(anchor,10000,100).quality,'stale')
  assert.equal(hud.clockDisplay(anchor,12000,1).quality,'stale')
  assert.equal(anchor.calendar.dayBlock,400n)
})
