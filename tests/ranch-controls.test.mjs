import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEstate} from '../web/src/estate/controller.mjs'
import {newBeds} from '../web/src/estate/demo-state.mjs'
import {dist,startFor,walkable} from '../web/src/estate/geometry.mjs'
import {backGate,onTrail,ranches,ranchWalkable} from '../web/src/estate/ranch.mjs'

// Exercise the real input listeners, movement loop and scene loader. The
// zero-sized canvas skips painting without bypassing collision or pathfinding.
function session(t,hooks={}){
  const win=new EventTarget()
  let tick,time=0,game
  t.after(()=>game?.dispose())
  const dummy=()=>({getContext:()=>({})})
  const canvas=Object.assign(new EventTarget(),dummy(),{style:{},clientWidth:0,clientHeight:0})
  const globals={
    window:win,document:{createElement:dummy},matchMedia:()=>({matches:true}),
    Image:class {async decode(){}},
    requestAnimationFrame:fn=>{tick=fn;return 1},cancelAnimationFrame:()=>{}
  }
  for(const [key,value] of Object.entries(globals)){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]})
  }
  game=createEstate(canvas,hooks)
  const key=(code,repeat=false)=>win.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}))
  const release=code=>win.dispatchEvent(Object.assign(new Event('keyup'),{code}))
  async function advance(frames){
    for(let i=0;i<frames;i++){tick(time+=50);await Promise.resolve()}
  }
  return {game,s:game.state,key,release,advance}
}

const xy=({x,y})=>[x,y]

test('a failed ranch image can be retried and a cancelled transition stays on the farm',async t=>{
  const events=[]
  const {game,s}=session(t,{onRanch:inside=>events.push(inside),onRanchError:()=>events.push('error')})
  assert.ok(await game.load(0,0,9,newBeds(0)))
  const actor=s.actor
  t.mock.method(Image.prototype,'decode',async()=>{throw new Error('offline')},{times:1})
  assert.equal(await game.enterRanch(),false)
  assert.deepEqual(events,['error'])
  assert.equal(s.actor,actor)
  const pending=game.enterRanch()
  game.pause(true)
  assert.equal(await pending,false)
  game.pause(false)
  assert.equal(s.ranch,false)
  assert.equal(s.actor,actor)
  assert.ok(await game.enterRanch())
  assert.deepEqual(events,['error',true])
  assert.ok(await game.exitRanch())
  const again=game.enterRanch()
  const reload=game.load(2,1,4,newBeds(2))
  assert.equal(await again,false)
  assert.ok(await reload)
  assert.deepEqual([s.region,s.house,s.character,s.ranch],[2,1,4,false])
  assert.deepEqual(events,['error',true,false])
})

test('walk through the riverside gate and return outside the fence in all nine farms',async t=>{
  const transitions=[]
  const {game,s,key,release,advance}=session(t,{onRanch:inside=>transitions.push(inside)})
  for(const region of [0,1,2])for(const house of [0,1,2]){
    transitions.length=0
    const beds=newBeds(region)
    beds[0].phase=1
    const snapshot=structuredClone(beds)
    assert.ok(await game.load(region,house,9,beds))
    const {bg,sprite}=s.art
    s.weather='rain';s.night=true
    assert.deepEqual(xy(s.actor),xy(startFor(house)))
    assert.ok(!onTrail(s,s.actor))
    key('KeyW');await advance(43);release('KeyW')
    assert.ok(s.actor.y<startFor(house).y&&!s.ranch)
    const {at}=backGate(s)
    assert.ok(game.previewAt({x:at.x,y:at.y+34}))
    const from=s.actor
    key('KeyW');await advance(22)
    assert.deepEqual(transitions,[true],`house ${1000+house}, farm ${2000+region}`)
    assert.ok(s.ranch&&!s.indoor)
    assert.ok(onTrail({...s,ranch:false},from))
    assert.ok(new URL(s.art.ranch.src).pathname.endsWith('/estate/'+ranches[region].file))
    assert.deepEqual(xy(s.actor),xy(ranches[region].start))
    assert.ok(ranchWalkable(region)(s.actor.x,s.actor.y))
    assert.equal(await game.enterHouse(),false)
    key('KeyW',true);await advance(8)
    assert.deepEqual(xy(s.actor),xy(ranches[region].start))
    key('Escape');release('Escape')
    key('KeyW',true);await advance(15);release('KeyW')
    assert.deepEqual(transitions,[true,false])
    assert.ok(!s.ranch&&!s.indoor)
    assert.deepEqual(xy(s.actor),xy(backGate(s).landing))
    assert.ok(walkable(s)(s.actor.x,s.actor.y)&&!onTrail(s,s.actor))
    assert.equal(s.art.bg,bg)
    assert.equal(s.art.sprite,sprite)
    assert.equal(s.beds,beds)
    assert.deepEqual(beds,snapshot)
    assert.deepEqual([s.region,s.house,s.character,s.weather,s.night],[region,house,9,'rain',true])
  }
})

test('each pen is approached on foot before firing its interaction',async t=>{
  const actions=[]
  const {game,s,advance,key,release}=session(t,{onRanch(){},onAction:hit=>actions.push(hit)})
  for(const region of [0,1,2]){
    assert.ok(await game.load(region,2,9,newBeds(region)))
    assert.ok(await game.enterRanch())
    for(const index of [0,1,2]){
      const {at}=ranches[region].pens[index]
      game.approachPen(index)
      assert.ok(s.route.length)
      assert.deepEqual(actions,[])
      await advance(140)
      assert.equal(actions.length,1)
      assert.equal(actions[0].kind,'pen')
      assert.equal(actions.pop().pen,index)
      assert.ok(dist(s.actor,at)<1e-6)
      assert.ok(s.ranch)
      key('KeyE');release('KeyE')
      assert.equal(actions.pop()?.pen,index)
    }
    assert.ok(await game.exitRanch())
  }
})

test('walking down the southern lane exits the ranch without a button or menu',async t=>{
  const transitions=[]
  const {game,s,advance,key,release}=session(t,{onRanch:inside=>transitions.push(inside)})
  for(const region of [0,1,2]){
    transitions.length=0
    assert.ok(await game.load(region,2,9,newBeds(region)))
    assert.ok(await game.enterRanch())
    key('ArrowDown')
    await advance(55)
    release('ArrowDown')
    assert.deepEqual(transitions,[true,false])
    assert.deepEqual(xy(s.actor),xy(backGate(s).landing))
  }
})

test('the shared controller does not open preview ranches in a wallet-backed farm',async t=>{
  const {game,s,key,advance}=session(t)
  assert.ok(await game.load(1,1,0,newBeds(1)))
  const {at}=backGate(s)
  assert.ok(game.previewAt({x:at.x,y:at.y+34}))
  key('KeyW');await advance(45)
  assert.ok(!s.indoor&&!s.ranch)
  assert.equal(await game.enterRanch(),false)
})
