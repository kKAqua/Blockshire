import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEstate} from '../web/src/estate/controller.mjs'
import {homes} from '../web/src/estate/rooms.mjs'
import {doorFor,entrances,footprint,frameFor,routePlanner,walkable} from '../web/src/estate/geometry.mjs'
import {drawPassages,nearestPassage,pickPassage,thresholdAt} from '../web/src/estate/passage.mjs'

for(const [house,list] of homes.entries()){
  test(list[0].name+' connects every room both ways without fast travel',()=>{
    const reached=new Set([0]),exits=[]
    for(const room of reached){
      const s={house,room,indoor:true}
      const {spawn,paths}=list[room]
      const free=walkable(s),route=routePlanner(s)
      assert.ok(!thresholdAt(s,spawn))
      for(const p of paths){
        assert.ok(p.destination)
        assert.equal(thresholdAt(s,p.at),p)
        assert.equal(pickPassage(s,p.at),p)
        const [l,t,r,b]=p.rect
        assert.equal(pickPassage(s,{x:(l+r)/2,y:(t+b)/2}),p)
        assert.equal(nearestPassage({...s,actor:p.at}),p)
        assert.ok(free(p.landing.x,p.landing.y))
        assert.ok(!thresholdAt(s,p.landing),'arriving must never send the actor back')
        // Every destination can be reached on foot from every arrival point.
        for(const start of [spawn,...paths.map(q=>q.landing)]){
          assert.deepEqual(route(start,p.at).at(-1),p.at)
        }
        if(p.to===-1){
          assert.equal(p.style,'front')
          exits.push(room)
          continue
        }
        const difference=list[p.to].floor-list[room].floor
        assert.equal(p.style,difference>0?'stair':difference<0?'down':'arch')
        assert.equal(list[p.to].paths.filter(r=>r.to===room).length,1)
        reached.add(p.to)
      }
    }
    assert.equal(reached.size,list.length)
    assert.deepEqual(exits.sort(),entrances({house,region:0}).map(entry=>entry.to??0).sort())
  })
}

test('a hidden HUD leaves only the painted floor, stairs and thresholds',()=>{
  for(const [house,list] of homes.entries())for(const [room,r] of list.entries()){
    const s={house,room,actor:r.spawn,indoor:true,hideControls:true}
    drawPassages({},s,frameFor(r.spawn,16/9,true,house,1,null,0),0)
    for(const p of r.paths)assert.equal(pickPassage(s,p.at),p)
  }
})

test('all markers including offscreen door cues are visible and tappable on phone and desktop',()=>{
  for(const [house,list] of homes.entries())for(const [room,r] of list.entries()){
    const s={house,room,indoor:true}
    const sizes=[[320,568],[390,844],[844,390],[720,720],[1280,720],[1680,720]]
    for(const [cssWidth,cssHeight] of sizes)for(const start of [r.spawn,...r.paths.map(p=>p.landing)]){
      const v={...frameFor(start,cssWidth/cssHeight,true,house,1,null,0),cssWidth,cssHeight}
      const pins=[]
      const c={
        globalAlpha:1,save(){},restore(){},rotate(){},scale(){},fillRect(){},
        translate(x,y){if(y>0)pins.push({x,y})}
      }
      drawPassages(c,s,v,0)
      assert.equal(pins.length,r.paths.length)
      for(const [i,p] of pins.entries()){
        assert.ok(p.x>=v.x+16&&p.x<=v.x+v.w-16)
        const small=cssWidth<=650||cssHeight<=490
        assert.ok((p.y-v.y-10)*cssHeight/v.h>=(small?60:90))
        const x=(p.x-v.x)*cssWidth/v.w
        const clearance=(v.y+v.h-p.y-10)*cssHeight/v.h
        assert.ok(clearance>0)
        if(x<(cssWidth<=570||cssHeight<=490?254:332))assert.ok(clearance>=(small?64:90))
        if(cssWidth-x<(small?48:78))assert.ok(clearance>=(small&&cssHeight>490?108:55))
        for(const q of pins.slice(0,i))assert.ok(Math.abs(p.x-q.x)>32||Math.abs(p.y-q.y)>34)
        assert.equal(pickPassage(s,p,v),r.paths[i])
      }
    }
  }
})

test('walking onto all thresholds changes scenes once, including both farm directions',async t=>{
  // Drive the controller with actual key events and a deterministic frame clock.
  // No rendering is needed for the navigation checks.
  const win=new EventTarget()
  let tick,time=0,engine
  t.after(()=>engine?.dispose())
  const dummy=()=>({getContext:()=>({})})
  const dependencies={
    window:win,document:{createElement:dummy},Image:class {async decode(){}},
    matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>{tick=fn;return 1},
    cancelAnimationFrame:()=>{}
  }
  for(const [key,value] of Object.entries(dependencies)){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]})
  }
  const canvas=Object.assign(new EventTarget(),dummy(),{style:{},clientWidth:0,clientHeight:0})
  let transitions=0
  engine=createEstate(canvas,{onIndoor:()=>transitions++})
  function key(code,repeat=false){win.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}))}
  const advance=async frames=>{
    for(let i=0;i<frames;i++){tick(time+=50);await Promise.resolve()}
  }
  const s=engine.state
  for(const [house,list] of homes.entries()){
    await engine.load(0,house,0,[])
    const door=doorFor(s)
    assert.ok(engine.previewAt({x:door.x,y:door.y+10}))
    key('KeyW');await advance(12)
    assert.ok(s.indoor)
    assert.equal(s.room,0)
    for(const [i,r] of list.entries())for(const path of r.paths){
      await engine.enterHouse(i)
      const up=path.style==='stair'||path.style==='arch'
      const code=up?'ArrowUp':'ArrowDown'
      const {x,y}=path.at
      const start={x,y:y+(up?22:-23)}
      assert.ok(walkable(s)(start.x,start.y))
      assert.ok(!thresholdAt(s,start))
      Object.assign(s.actor,start)
      const n=transitions
      key(code);await advance(10)
      assert.equal(transitions,n+1,r.name+' to '+path.destination)
      assert.equal(s.indoor,path.to>=0)
      if(s.indoor){
        assert.equal(s.room,path.to)
        const reverse=list[path.to].paths.find(q=>q.to===i)
        assert.equal(s.actor.x,reverse.landing.x)
        assert.equal(s.actor.y,reverse.landing.y)
      }else{
        const outside=footprint(house,s.region)
        const at=i===0?outside.stone:outside.flight[0]
        assert.deepEqual([s.actor.x,s.actor.y],[at.x,at.y])
        assert.ok(walkable(s)(s.actor.x,s.actor.y))
      }
      const {x:ax,y:ay}=s.actor
      key(code,true);await advance(10)
      assert.equal(transitions,n+1)
      assert.deepEqual([s.actor.x,s.actor.y],[ax,ay])
      win.dispatchEvent(Object.assign(new Event('keyup'),{code}))
    }
  }
  for(const region of [0,1,2]){
    await engine.load(region,2,0,[])
    const [base,...steps]=footprint(2,region).flight
    s.reduced=false
    assert.ok(engine.previewAt({x:base.x,y:base.y+8}))
    key('KeyW');await advance(4)
    assert.equal(s.climbing,base)
    assert.ok(!s.indoor)
    const climbed=[]
    for(let f=0;f<75&&!s.indoor;f++){
      climbed.push({...s.actor})
      await advance(1)
    }
    for(const p of steps)assert.ok(climbed.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<5))
    assert.ok(s.indoor)
    assert.equal(s.room,1,'the outdoor stairs arrive in the Alchemy Study')
    const balcony=homes[2][1].paths.find(p=>p.to===-1)
    assert.deepEqual([s.actor.x,s.actor.y],[balcony.landing.x,balcony.landing.y])
    Object.assign(s.actor,{x:balcony.at.x,y:balcony.at.y-23})
    key('ArrowDown');await advance(10)
    assert.equal(s.indoor,false)
    assert.deepEqual([s.actor.x,s.actor.y],[base.x,base.y])
    win.dispatchEvent(Object.assign(new Event('keyup'),{code:'ArrowDown'}))
    s.reduced=true
    assert.ok(engine.previewAt({x:base.x,y:base.y+8}))
    key('KeyW');await advance(10)
    assert.ok(s.indoor)
    assert.equal(s.room,1)
    assert.deepEqual([s.actor.x,s.actor.y],[balcony.landing.x,balcony.landing.y])
    await engine.exitHouse()
    assert.ok(walkable(s)(s.actor.x,s.actor.y))
    const stone=footprint(2,region).stone
    assert.deepEqual([s.actor.x,s.actor.y],[stone.x,stone.y])
    engine.approachDoor()
    await advance(12)
    assert.equal(s.indoor,true)
    assert.equal(s.room,0)
  }
})
