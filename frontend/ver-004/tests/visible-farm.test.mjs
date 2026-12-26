import test from 'node:test'
import assert from 'node:assert/strict'
import {createVisibleFarm} from '../game/visible-farm.mjs'

function fixture(readers){
  const plots=Array.from({length:9},()=>({used:true,percent:1}))
  const pens=[0,1,2].map(slot=>({slot,level:10,animals:[]}))
  const s={blockTag:10,tick:9n,journey:{garden:{plots,unlockedPens:2}},ranch:{pens}}
  const c={account:'owner',c:{}},updates=[],hydrate=createVisibleFarm(readers)
  const run=(blockTag,scene='farm',valid=()=>true)=>hydrate({...c},s,{blockTag,tick:BigInt(blockTag)},scene,valid,p=>updates.push(p))
  return {s,c,plots,pens,updates,run}
}

test('rotates through visible crops at pinned blocks, skipping locked, dead and empty beds',async()=>{
  const reads=[]
  const {plots,c,updates,run}=fixture({readPlot:async(contract,account,i,at)=>{
    reads.push([contract,account,i,at.blockTag])
    return {used:true,percent:at.blockTag}
  }})
  plots[0].locked=true;plots[1].used=false;plots[2].dead=true;plots[3].mature=true
  await run(10,'room')
  for(const b of [11,11,10,12,13])await run(b)
  assert.deepEqual(reads,[3,4,5,6,7,8].map(i=>[c.c,c.account,i,i<6?11:13]))
  assert.deepEqual(updates[1].plots.map(p=>p.percent),[1,1,1,11,11,11,13,13,13])
  assert.ok(plots.every(p=>p.percent===1))
})

test('only inspect overdue occupants, one pen per pass, keeping earlier results and drafts separate',async()=>{
  const reads=[]
  const {pens,s,updates,run}=fixture({readPens:async({at,state},changed)=>{
    reads.push([at.blockTag,state.tick,...changed])
    return {pens:state.ranch.pens.map(p=>changed.has(p.slot)?{...p,animals:[],level:5}:p)}
  }})
  pens[0].animals=[{occupied:true,ready:13}]
  pens[1].animals=[{occupied:true,lastFed:10,stage:0}]
  pens[1].care={hungryAfter:3}
  pens[2].animals=[{occupied:true,nextMeal:10}]
  for(const n of [11,12,13,15,17])await run(n,'ranch')
  assert.deepEqual(reads,[[11,11n],[13,13n,0],[15,15n,1],[17,17n]])
  assert.deepEqual(updates.at(-1).pens.map(p=>p.level),[5,5,10])
  assert.equal(s.tick,9n)
  assert.equal(pens[0].animals[0].ready,13)
})

test('no overlapping reads or stale writes after lock, scene change or replacement',async()=>{
  for(const reason of ['locked','room','replaced','newer']){
    let done,valid=true,reads=0
    const gate=new Promise(resolve=>done=resolve)
    const {s,run,updates}=fixture({readPlot:async()=>{reads++;await gate;return {used:true}}})
    const pending=run(11,'farm',()=>valid)
    await run(14)
    assert.equal(reads,3)
    if(reason==='locked')valid=false
    if(reason==='room')await run(15,'room')
    if(reason==='replaced')s.journey.garden.plots=[]
    if(reason==='newer')s.blockTag=15
    done()
    await pending
    assert.equal(updates.length,0)
  }
})

test('failed batches do not publish partial data and retry after backoff',async()=>{
  const {updates,run}=fixture({readPlot:async(c,who,i,at)=>{
    if(at.blockTag===11&&i===1)throw Error('offline')
    return {used:true,percent:at.blockTag}
  }})
  await run(11)
  await run(13)
  assert.equal(updates.length,0)
  await run(15)
  assert.deepEqual(updates[0].plots.slice(0,3).map(p=>p.percent),[15,15,15])
})

test('travelling does not roll untouched rows back to the initial snapshot',async()=>{
  const {run,updates}=fixture({
    readPlot:async(c,who,i,at)=>({used:true,percent:at.blockTag}),
    readPens:async({state})=>state.ranch
  })
  await run(11)
  await run(12,'ranch')
  await run(13)
  assert.deepEqual(updates.at(-1).plots.map(p=>p.percent),[11,11,11,13,13,13,1,1,1])
})

test('many fast blocks within one game tick do not trigger repeated crop reads',async()=>{
  let requests=0
  const hydrate=createVisibleFarm({readPlot:async()=>{requests++;return {used:true}}})
  const {s,c}=fixture({})
  const run=(blockTag,tick)=>hydrate(c,s,{blockTag,tick},'farm',()=>true,()=>{})
  for(let n=11;n<22;n++)await run(n,11n)
  assert.equal(requests,3)
  await run(22,12n)
  assert.equal(requests,6)
})
