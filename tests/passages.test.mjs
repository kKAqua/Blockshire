import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEstate} from '../web/src/estate/controller.mjs'
import {homes} from '../web/src/estate/rooms.mjs'
import {doorFor,footprint,frameFor,routePlanner,walkable} from '../web/src/estate/geometry.mjs'
import {drawPassages,nearestPassage,pickPassage,thresholdAt} from '../web/src/estate/passage.mjs'

for(const [house,list] of homes.entries()){
  test(list[0].name+' connects every room both ways without fast travel',()=>{
    const reached=new Set([0])
    for(const room of reached){
      const s={house,room,indoor:true}
      const {spawn,paths}=list[room]
      const free=walkable(s),route=routePlanner(s)
      assert.ok(!thresholdAt(s,spawn))
      for(const p of paths){
        assert.ok(p.destination)
        assert.equal(thresholdAt(s,p.at),p)
        assert.equal(pickPassage(s,p.at),p)
        assert.equal(nearestPassage({...s,actor:p.at}),p)
        assert.ok(free(p.landing.x,p.landing.y))
        assert.ok(!thresholdAt(s,p.landing),'arriving must never send the actor back')
        // Every destination can be reached on foot from every arrival point.
        for(const start of [spawn,...paths.map(q=>q.landing)]){
          assert.deepEqual(route(start,p.at).at(-1),p.at)
        }
        if(p.to===-1){assert.equal(room,0);continue}
        assert.equal(list[p.to].paths.filter(r=>r.to===room).length,1)
        reached.add(p.to)
      }
    }
    assert.equal(reached.size,list.length)
    assert.ok(list[0].paths.some(path=>path.to===-1))
  })
}

test('all markers including offscreen door cues are visible and tappable on phone and desktop',()=>{
  for(const [house,list] of homes.entries())for(const [room,r] of list.entries()){
    const s={house,room,indoor:true}
    for(const aspect of [390/844,1,16/9,21/9])for(const start of [r.spawn,...r.paths.map(p=>p.landing)]){
      const v=frameFor(start,aspect,true,house,1,null,0)
      const pins=[]
      const c={
        globalAlpha:1,save(){},restore(){},rotate(){},scale(){},fillRect(){},
        createRadialGradient(){return {addColorStop(){}}},
        translate(x,y){if(y>0)pins.push({x,y})}
      }
      drawPassages(c,s,v,0)
      assert.equal(pins.length,r.paths.length)
      for(const [i,p] of pins.entries()){
        assert.ok(p.x>=v.x&&p.y>=v.y&&p.x<=v.x+v.w&&p.y<=v.y+v.h)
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
      const up=path.style==='stair'||path.style==='curtain'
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
    await engine.exitHouse()
    assert.ok(walkable(s)(s.actor.x,s.actor.y))
  }
})
