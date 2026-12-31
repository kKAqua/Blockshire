import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createWorkQueue} from '../game/game-session-queue.mjs'

const plan=(method,plot,target='Homestead')=>({steps:[{target,method,args:method==='plant'?[plot,12]:[plot]}]})
const empty=Array(9).fill(0)

test('queued work follows its grant until the atomic submission settles',async()=>{
  const q=createWorkQueue(1),plot=Object.freeze({used:false}),stock=Object.freeze({seeds:6n})
  let release,entered
  const running=new Promise(resolve=>{entered=resolve})
  const send=async batch=>{
    entered(batch.steps.length)
    return new Promise(resolve=>{release=resolve})
  }
  const add=(method,i)=>q.enqueue({...plan(method,i),plot,stock},'grant',send,()=>{})
  const first=add('plant',0),second=add('plant',8)
  assert.deepEqual(q.plotWork('grant'),empty.with(0,1).with(8,1))
  assert.deepEqual(q.plotWork('other'),empty)
  assert.equal(await add('plant',0),false)
  assert.equal(await running,2)
  const later=add('water',3)
  assert.deepEqual(q.plotWork('grant'),empty.with(0,1).with(8,1).with(3,2))
  release(false)
  assert.deepEqual(await Promise.all([first,second,later]),[false,false,false])
  assert.deepEqual(q.plotWork('grant'),empty)
  assert.deepEqual(plot,{used:false})
  assert.equal(stock.seeds,6n)
  const success=q.enqueue(plan('harvest',4),'grant',async()=>true,()=>{})
  assert.deepEqual(q.plotWork('grant'),empty.with(4,3))
  assert.equal(await success,true)
  assert.deepEqual(q.plotWork('grant'),empty)
})

test('only nine action codes leave the queue, including unresolved sponsored work',async()=>{
  const q=createWorkQueue(1000)
  const tasks=[plan('fertilize',2),plan('water',4,'Workshop'),plan('activate',1),plan('plant',9)]
    .map(action=>q.enqueue(action,'id',()=>{},()=>{}))
  assert.deepEqual(q.plotWork('id'),empty.with(2,4))
  q.cancel()
  assert.deepEqual(await Promise.all(tasks),[false,false,false,false])
  assert.deepEqual(q.plotWork('id'),empty)
  assert.deepEqual(q.plotWork('id',plan('water',5).steps),empty.with(5,2))
})

test('the runtime and player source agree on the transient tag, including reduced motion',()=>{
  const read=file=>readFileSync(new URL('../game/world/'+file,import.meta.url),'utf8')
  const source=read('player.js')
  const marker=source.slice(source.indexOf('function drawPlotWork('),source.indexOf('function drawBedTag('))
  assert.ok(marker.length>200)
  assert.ok(read('runtime.js').includes(marker))
  const paint=(op,t,reduced)=>{
    const pixels=[]
    const c={save(){},restore(){},translate(){},fillRect(...rect){pixels.push([this.fillStyle,...rect])}}
    runInNewContext(marker+'\ndrawPlotWork(c,10,20,op,t)',{c,op,t,reduced})
    return pixels
  }
  for(const op of [1,2,3,4]){
    assert.ok(paint(op,0,true).length>6)
    assert.deepEqual(paint(op,0,true),paint(op,.5,true))
    assert.notDeepEqual(paint(op,0,false),paint(op,.5,false))
  }
})

test('a farm frame only receives bounded display codes and never reloads on feedback',async t=>{
  const {mountWorld}=await import('../game/world/index.mjs')
  const events={},messages=[],frames=[]
  const globals={document:{createElement:()=>({style:{},setAttribute(){},remove(){},
    contentWindow:{focus(){},postMessage:m=>messages.push(m)},addEventListener:(k,v)=>events[k]=v})},
    addEventListener:(k,v)=>events[k]=v,removeEventListener(){}}
  let world
  t.after(()=>world?.destroy())
  for(const [name,value] of Object.entries(globals)){
    const old=globalThis[name]
    globalThis[name]=value
    t.after(()=>{if(old===undefined)delete globalThis[name];else globalThis[name]=old})
  }
  const channel='blockshire:world:3'
  world=mountWorld({replaceChildren:f=>frames.push(f)},{project:{scenes:[{id:'farm-0-0',kind:'farm'}]},
    cast:[{}],hero:0,region:0,house:0,plots:[{used:false}],account:'private'},()=>{})
  events.load()
  events.message({source:frames[0].contentWindow,origin:'null',data:{channel,type:'ready'}})
  world.plotWork([1,2,3,4,5,'2',{wallet:true},null,-2,1])
  world.plotWork([])
  assert.deepEqual(messages.map(m=>m.type),['boot','plotWork','plotWork'])
  assert.deepEqual(messages[1],{channel,type:'plotWork',hints:[1,2,3,4,0,0,0,0,0]})
  assert.deepEqual(messages[2].hints,empty)
  assert.equal(frames.length,1)
  world.update({visiting:true})
  const count=messages.length
  world.plotWork([4])
  assert.equal(messages.length,count)
})
