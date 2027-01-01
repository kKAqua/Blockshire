import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,careTime,createPractice,planting,watchPracticeRules} from '../game/practice.mjs'
import {practiceWater,drawPracticeWater,cropCareSnapshot} from '../game/practice-water.mjs'

function plant(repeat=false){
  const s=createPractice()
  if(repeat)s.regrowth=[2,10000]
  for(const action of ['claim','fillCan','plant'])act(s,action)
  return s
}
function status(s){
  const p=s.plots[0]
  return practiceWater(s,p,careTime(p))
}
function blocked(s){
  const before=JSON.stringify(s)
  assert.throws(()=>act(s,'water'))
  assert.equal(JSON.stringify(s),before)
}
function button(s,selected=true){
  const p=s.plots[0],noop=()=>{}
  let result
  drawPracticeWater({s,p,selected,spec:planting(s,p.crop),i:0,care:careTime(p),host:{},node:noop,
    line:noop,time:t=>t+' ticks',doIt:(_,label,action,i,j,disabled)=>{
      assert.equal(action,'water')
      result={label,disabled}
    },store:noop,nav:noop,boost:10})
  return result
}

test('practice locks repeat watering without charging water, wear or effort',()=>{
  const s=plant(),p=s.plots[0]
  assert.equal(status(s).state,'first')
  assert.equal(button(s).disabled,false)
  act(s,'water')
  assert.equal(p.ready,1620)
  blocked(s)
  advance(s,449)
  blocked(s)
  assert.deepEqual(button(s),{label:'Watered · 1 ticks',disabled:true})
  advance(s,1)
  assert.equal(status(s).state,'due')
  assert.equal(button(s).disabled,false)
  act(s,'water')
  assert.equal(p.ready,1620)
  advance(s,450)
  act(s,'water')
  assert.deepEqual(button(s),{label:'Fully watered',disabled:true})
  act(s,'fillCan')
  advance(s,450)
  blocked(s)
  advance(s,270)
  assert.ok(p.mature&&!p.damaged)
})

test('rain protects the plot, restarts the wait and preserves the first manual boost',()=>{
  const s=plant()
  act(s,'rain')
  advance(s,100)
  assert.deepEqual(button(s),{label:'Rain · Watered',disabled:true})
  blocked(s)
  act(s,'rain')
  assert.equal(status(s).state,'first')
  act(s,'water')
  assert.equal(s.plots[0].ready,1620)
  advance(s,300)
  act(s,'rain')
  advance(s,100)
  act(s,'rain')
  advance(s,449)
  blocked(s)
  advance(s,1)
  assert.equal(status(s).state,'due')
  act(s,'water')
  assert.equal(status(s).state,'safe')
})

test('damage at maturity counts and a new harvest restores the first watering',()=>{
  const s=plant(true)
  act(s,'water')
  advance(s,720)
  act(s,'water')
  advance(s,450)
  assert.equal(status(s).state,'due')
  act(s,'water')
  advance(s,450)
  assert.ok(s.plots[0].mature&&!s.plots[0].damaged)
  act(s,'harvest')
  assert.equal(status(s).state,'first')
  assert.equal(button(s).disabled,true)
  act(s,'fillCan')
  act(s,'water')
  assert.equal(s.plots[0].percent,10)
})

test('late watering only prevents withering, existing damage remains',()=>{
  const s=plant()
  act(s,'water')
  advance(s,900)
  assert.equal(status(s).state,'urgent')
  assert.match(button(s).label,/^Water now/)
  act(s,'water')
  assert.equal(status(s).state,'safe')
  advance(s,450)
  blocked(s)
  advance(s,270)
  assert.ok(s.plots[0].mature&&s.plots[0].damaged)
  assert.equal(s.plots[0].units,3)
})

const table=()=>Array.from({length:16},()=>[2500,5000,7500,0])
async function operating(s,cropCare){
  let emit,release
  const record={schema:1,savedAt:12,lifespans:{3000:12345,5000:20000},regrowth:[[2,12500]],
    animalCare:[[3600,7200,9000,15000,5]],animalTerms:[{rates:[6000,4000,3000,0],units:3,budget:80}],
    animalCategoryBudget:100,ranchPrices:[90],voucherPrices:[40],feederPrice:99,cropCare}
  const bridge={ready:Promise.resolve(),on(fn){emit=fn},
    read(topic,key){
      if(topic==='operating'){release=key;return {...record,release}}
    }}
  watchPracticeRules(s,bridge,()=>{})
  await bridge.ready
  assert.equal(s.operatingAt,12)
  return next=>{record.cropCare=next;emit({topic:'operating',key:release})}
}

test('Editor locks care at planting and rounds each threshold for every harvest',async()=>{
  const s=createPractice(),p=s.plots[0],rows=table()
  rows[0]=[1112,4445,7778,7]
  const publish=await operating(s,rows)
  rows[0][0]=1234
  act(s,'claim')
  act(s,'fillCan')
  act(s,'plant')
  publish(table())
  assert.deepEqual(careTime(p),{reminder:201,damage:801,wither:1401})
  act(s,'water')
  advance(s,200)
  blocked(s)
  advance(s,1)
  act(s,'water')
  act(s,'rain')
  advance(s,p.ready-s.tick)
  act(s,'harvest')
  assert.deepEqual(careTime(p),{reminder:251,damage:1001,wither:1751})
  advance(s,p.ready-s.tick)
  act(s,'harvest')
  act(s,'plant')
  assert.deepEqual(careTime(p),{reminder:450,damage:900,wither:1350})
})

test('a legacy snapshot retains default care on regrowth and the next seed uses its own species',async()=>{
  const s=createPractice(),p=s.plots[0],rows=table()
  const publish=await operating(s)
  act(s,'claim')
  act(s,'plant')
  rows[0]=[1112,4445,7778,7]
  rows[2]=[1001,2001,3001,0]
  publish(rows)
  act(s,'rain')
  advance(s,p.ready)
  act(s,'harvest')
  assert.deepEqual(careTime(p),{reminder:563,damage:1125,wither:1688})
  advance(s,p.ready-s.tick)
  act(s,'harvest')
  act(s,'rain')
  s.climate=2
  s.seed=12
  act(s,'plant',0,2)
  assert.deepEqual(careTime(p),{reminder:361,damage:721,wither:1081})
  advance(s,720)
  assert.equal(p.damaged,false)
  advance(s,1)
  assert.equal(p.damaged,true)
  advance(s,360)
  assert.equal(p.dead,true)
})

test('snapshot validation rejects incomplete rows, wrong ordering, invalid BPS and tags',()=>{
  assert.equal(cropCareSnapshot(table().slice(1)),null)
  assert.equal(cropCareSnapshot(null),null)
  for(const row of [null,[1,2,3],[0,2,3,7],[1,1,3,0],[1,2,2,0],[1,2,10001,0],
    [1,2,3.5,0],[1,2,3,-1],[1,2,3,8],[1,2,3,0.5],['1',2,3,0]]){
    const rows=table()
    rows[15]=row
    assert.equal(cropCareSnapshot(rows),null)
  }
})


test('practice exposes no watering control with empty hands, including after rain',()=>{
  const s=plant()
  for(const raining of [false,true,false]){
    if(!!s.rain!==raining)act(s,'rain')
    const before=JSON.stringify(s)
    assert.equal(button(s,false),undefined)
    assert.equal(button(s,true).disabled,raining)
    assert.equal(JSON.stringify(s),before)
  }
})
