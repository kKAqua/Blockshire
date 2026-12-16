import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEstate} from '../web/src/estate/controller.mjs'
import {newBeds} from '../web/src/estate/demo-state.mjs'
import {dist,entrances,fields,frameFor,furniture,routePlanner,startFor,walkable} from '../web/src/estate/geometry.mjs'
import {backGate,gateHit,onTrail,ranches,ranchWalkable} from '../web/src/estate/ranch.mjs'

// Run the actual movement loop, pathfinder, input handlers and hit testing.
// Rasterization is irrelevant to the controller; use a fixed DPR and an inert
// canvas that still produces a real camera frame and client coordinates.
function session(t){
  const win=new EventTarget(),events=[],actions=[]
  const noop=()=>{}
  const context=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(target,k)=>target[k]??noop})
  const surface=()=>({getContext:()=>context})
  const box={left:7,top:11,width:1312,height:640}
  const canvas=Object.assign(new EventTarget(),surface(),{
    getBoundingClientRect:()=>box,style:{},clientWidth:box.width,clientHeight:box.height,
    setPointerCapture:noop,focus:noop
  })
  let tick,ms=0,game
  t.after(()=>game?.dispose())
  const globals={
    window:win,document:{createElement:surface},Image:class {async decode(){}},
    matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>{tick=fn;return 1},cancelAnimationFrame:noop
  }
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]})
  }
  game=createEstate(canvas,{onAction:h=>actions.push(h.kind),onRanch:flag=>events.push(flag)})
  const s=game.state
  const key=(code,repeat=false)=>win.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}))
  const up=code=>win.dispatchEvent(Object.assign(new Event('keyup'),{code}))
  async function frames(n){
    // Don't repaint hundreds of frames of foliage while simulating a long walk.
    canvas.clientWidth=0
    try{for(let i=0;i<n;i++){tick(ms+=50);await Promise.resolve()}}
    finally{canvas.clientWidth=box.width}
    tick(ms+=1)
  }
  function tap(p,kind,input='mouse'){
    assert.equal(s.ranch,false)
    const f=frameFor(s.actor,box.width/box.height,false,s.house,s.zoom,null,0)
    const u=(p.x-Math.round(2*f.x)/2)/f.w,v=(p.y-Math.round(2*f.y)/2)/f.h
    assert.ok(u>=0&&u<1&&v>=0&&v<1,'target in frame')
    const send=type=>canvas.dispatchEvent(Object.assign(new Event(type),{
      button:0,isPrimary:true,pointerId:1,pointerType:input,clientX:box.left+box.width*u,clientY:box.top+box.height*v
    }))
    if(input==='mouse'){send('pointermove');assert.equal(s.hover?.kind,kind)}
    send('pointerdown');send('pointerup')
    assert.ok(s.route.length,'a click should start walking, not teleport')
  }
  return {game,s,key,up,frames,tap,events,actions}
}

function expectRoute(plan,free,from,target){
  const list=plan(from,target)
  assert.ok(list.length&&dist(list.at(-1),target)<.01,'exact destination, not nearest cell')
  for(const to of list){
    const n=Math.ceil(dist(from,to)*4)
    for(let k=1;k<=n;k++){
      const x=from.x+(to.x-from.x)*k/n,y=from.y+(to.y-from.y)*k/n
      assert.ok(free(x,y),'clear segment at '+x+', '+y)
    }
    from=to
  }
}

for(let region=0;region<3;region++)for(let house=0;house<3;house++){
  const id='farm '+(region+2000)+', house '+(house+1000)
  const state={region,house},start=startFor(house),gate=backGate(state),old={x:start.x,y:108}
  const [,wx,wy]=furniture(region,house).find(([kind])=>kind==='well')
  test(id+' — only the riverside opening leads to the ranch',()=>{
    const free=walkable(state),plan=routePlanner(state,free)
    const {at,landing}=gate
    assert.ok(at.x>550&&at.x<628&&at.y>86&&at.y<148,'gateway in the riverside fence')
    assert.ok(landing.y>at.y&&dist(landing,at)<90,'return inside the farm')
    assert.ok(free(at.x,at.y)&&onTrail(state,at)&&gateHit(state,at))
    // Independently sampled from each 1536 × 1024 board at the open gate's
    // cross brace and at the middle of the dirt track between its posts.
    const leaf={x:575,y:105},opening={x:583,y:125}
    assert.ok(gateHit(state,leaf),'the painted gate leaf is clickable')
    assert.ok(gateHit(state,opening),'the gap between the posts is clickable')
    assert.ok(free(landing.x,landing.y)&&!onTrail(state,landing)&&!gateHit(state,landing))
    for(const off of [{indoor:true},{ranch:true},{house:-1}])assert.equal(onTrail({...state,...off},at),false)
    assert.ok(dist(old,{x:wx,y:wy})<60,'well beside the house at the old transition')
    const stumpX=house===0?366:417
    assert.deepEqual(furniture(region,house).filter(([type])=>type!=='well'),[
      house===2?['mailbox',302,290,11,7]:['mailbox',298,283,11,7],
      house===2?['cart',143,342,25,10]:['cart',147,340,25,10],
      ['scarecrow',556,222,6,4],['sign',363,348,9,6],['lantern',618,306,7,5],
      region===2?['snowman',stumpX,157,14,6]:['stump',stumpX,163,11,6],['lantern',191,395,7,4]
    ],'all other farm props retain their exact position and collision footprint')
    assert.equal(free(wx,wy-2),false)
    assert.ok(free(536,161),'the former well no longer blocks the farm')
    const approach={x:wx,y:wy+16}
    const protectedSites=[old,{x:536,y:161},approach,start,...fields,...entrances(state).map(h=>h.at),
      ...furniture(region,house).map(([,x,y])=>({x,y}))]
    for(const p of protectedSites)assert.ok(!onTrail(state,p)&&!gateHit(state,p),'no false gate at '+JSON.stringify(p))
    for(const dx of [-44,44])assert.equal(onTrail(state,{x:at.x+dx,y:at.y+.45*dx}),false)
    for(const [a,b] of [[start,at],[landing,start],[start,approach],[approach,at],[landing,at],[landing,approach]])
      expectRoute(plan,free,a,b)
  })

  test(id+' — well click, gate tap, south exit, keyboard reentry and Escape',async t=>{
    const {game,s,key,up,frames,tap,events,actions}=session(t)
    const beds=newBeds(region),copy=structuredClone(beds)
    assert.ok(await game.load(region,house,9,beds))
    const art=s.art.bg
    key('KeyW');await frames(45);up('KeyW')
    assert.equal(s.ranch,false,'walking north from spawn must no longer visit the ranch')
    assert.deepEqual(events,[])
    assert.ok(game.previewAt(start))
    tap({x:wx,y:wy-23},'well')
    await frames(70)
    assert.deepEqual(actions,['well'])
    assert.ok(!s.indoor&&!s.ranch)
    key('KeyE');up('KeyE')
    assert.deepEqual(actions,['well','well'])
    key('KeyW');await frames(45);up('KeyW')
    assert.deepEqual(events,[])
    assert.equal(s.ranch,false)
    // A gate target reached from the opposite side of a well must still
    // dispatch only the intended action. Stand beside the house for touch.
    if(house!==1)assert.ok(game.previewAt(start))
    tap(gate.at,'ranch',house===1?'touch':'mouse')
    assert.equal(s.ranch,false)
    await frames(125)
    assert.deepEqual(events,[true])
    assert.ok(s.ranch&&!s.indoor&&dist(s.actor,ranches[region].start)<.01)
    assert.ok(ranchWalkable(region)(s.actor.x,s.actor.y))
    assert.ok(new URL(s.art.ranch.src).pathname.endsWith('/estate/'+ranches[region].file))
    key('ArrowDown');await frames(58);up('ArrowDown')
    assert.deepEqual(events,[true,false])
    assert.ok(dist(s.actor,gate.landing)<.01&&!onTrail(s,s.actor))
    assert.ok(game.previewAt({x:gate.at.x,y:gate.at.y+34}))
    key('KeyW');await frames(20)
    assert.deepEqual(events,[true,false,true])
    key('KeyW',true);await frames(5)
    assert.ok(dist(s.actor,ranches[region].start)<.01)
    key('Escape');up('Escape');key('KeyW',true);await frames(12);up('KeyW')
    assert.deepEqual(events,[true,false,true,false])
    assert.ok(!s.indoor&&!s.ranch&&dist(s.actor,gate.landing)<.01)
    assert.equal(s.art.bg,art)
    assert.equal(s.beds,beds)
    assert.deepEqual(beds,copy)
    assert.deepEqual([s.region,s.house,s.character],[region,house,9])
  })

  test(id+' — gate leaf and forest bends respond, rails on both sides block movement',async t=>{
    const {game,s,key,up,frames,tap,events,actions}=session(t)
    assert.ok(await game.load(region,house,9,newBeds(region)))
    // Click the horizontal rails beside each post. Walk north beside both
    // jambs as well, even when running; only the path itself is a threshold.
    for(const [rail,near] of [[{x:541,y:98},{x:561,y:172}],[{x:626,y:135},{x:606,y:182}]]){
      assert.ok(game.previewAt(gate.landing))
      assert.ok(!gateHit(s,rail))
      tap(rail,undefined)
      await frames(44)
      assert.deepEqual(events,[],'a click on adjacent fence rails must stay on the farm')
      assert.equal(s.ranch,false)
      assert.ok(game.previewAt(near))
      key('ShiftLeft');key('ArrowUp');await frames(18);up('ArrowUp');up('ShiftLeft')
      assert.ok(s.actor.y<near.y&&walkable(s)(s.actor.x,s.actor.y))
      assert.equal(onTrail(s,s.actor),false)
      assert.deepEqual(events,[],'walking against a fence post must stay on the farm')
    }
    // The first bend is sandy on the coast, fading into snow in the highlands.
    // Coordinates come from the paintings rather than the click polygon.
    for(const [p,input] of [[{x:575,y:105},'mouse'],[{x:610,y:87},'touch'],[{x:600,y:69},'mouse']]){
      assert.ok(game.previewAt(gate.landing))
      assert.equal(gateHit(s,p),true)
      tap(p,'ranch',input)
      assert.ok(dist(s.route.at(-1),gate.at)<.01,'the route should head through the actual opening')
      assert.equal(s.ranch,false)
      await frames(25)
      assert.equal(s.ranch,true)
      assert.deepEqual(events,[true])
      key('Escape');up('Escape');await frames(2)
      assert.deepEqual(events,[true,false])
      assert.ok(dist(s.actor,gate.landing)<.01)
      events.length=0
    }
    assert.deepEqual(actions,[])
  })
}
