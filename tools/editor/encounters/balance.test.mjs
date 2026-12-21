import {presetFor,scoutPlan,validateRule,ruleTraits,draft,saveCandidate,rulesFor,trialFor,saveTrial,saveParty,practiceParty,resizeParty} from '../../toolbox/pet-rules.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {encounterPlan,profile,harvests,growth,slots,sample} from './balance.mjs'
const bs={get:name=>({name}),talent:key=>({list:[
  {name:'Taming',bps:({'GenesisCharacters/1/8':1500,'Farms/1/2':500})[key]||0},
  {name:'Encounter',bps:key==='GenesisCharacters/1/4'?1000:0}
]})}
const max={count:2000,kinds:5,phase:0,mature:true,clear:true}
test('every regional harvest, crop, weather and time boundary',()=>{
  for(let i=0;i<3;i++){
    const tier=opts=>encounterPlan(i,{...max,...opts}).eligible
    harvests[i].forEach((count,j)=>{
      assert.equal(tier({count:count-1}),j)
      assert.equal(tier({count}),j+1)
      assert.equal(tier({kinds:j}),j)
    })
    assert.equal(tier({phase:1,clear:false}),5)
    assert.equal(tier({phase:2,clear:false}),4)
    assert.equal(tier({phase:3}),5)
    assert.equal(tier({phase:4}),3)
    assert.equal(tier({phase:5}),3)
    assert.equal(tier({phase:6}),2)
    assert.equal(tier({mature:false}),4)
    assert.equal(encounterPlan(i,{...max,clear:false},2000,true).eligible,4)
  }
})
test('all pools conserve total rate and never draw locked tiers',()=>{
  for(const old of [true,false])for(let k=0;k<=5;k++){
    const {eligible,odds}=encounterPlan(0,{...max,kinds:k},2000,old)
    assert.equal(eligible,k)
    assert.ok(Math.abs(odds.reduce((a,b)=>a+b,0)-(k?0.2:0))<1e-10)
    assert.ok(odds.slice(k).every(x=>!x))
    for(let i=0;i<10000;i++){
      const t=sample(odds,(i+.5)/10000)
      assert.ok(t<=k)
      assert.equal(t===0,!k||i>=2000)
    }
  }
  assert.equal(encounterPlan(0,max).odds[4],.006)
  assert.equal(encounterPlan(0,max,2000,true).odds[4],.002)
})
test('15 profiles, cross-region meals, relative talents and three-slot growth cap',()=>{
  for(let id=1;id<=15;id++){
    const t=(id-1)%5,p=profile(bs,id,0)
    assert.equal(p.ticks,[900,600,450,450,450][t])
    assert.equal(p.cost,[20,60,165,680,1035,25,90,270,840,1220,35,80,300,740,1135][id-1])
    assert.deepEqual(p.food.map(a=>a.count),t===4?[25,5]:[[5],[10],[15],[20]][t])
    assert.equal(profile(bs,id,4).rate,2200)
  }
  assert.equal(profile(bs,15,8).percent,12)
  assert.ok(Math.abs(profile(bs,5,0).three-.271)<1e-9)
  assert.equal(slots,3)
  assert.equal(growth(Array(slots).fill(300)),900)
  assert.equal(growth(Array(slots).fill(2500)),7500)
})
test('a missing low tier cannot lock another species and only eligible weights count',()=>{
  const config={rate:2000,rules:{1:{...presetFor(1),enabled:false},5:{...presetFor(5),weight:31}}}
  const p=scoutPlan(0,max,undefined,config)
  assert.equal(p.eligible,4)
  assert.equal(p.odds[0],0)
  assert.ok(Math.abs(p.odds[4]-.2*31/(25+12+6+31))<1e-10)
  assert.equal(scoutPlan(0,{...max,full:true},2000,config).eligible,4)
  assert.equal(scoutPlan(0,max,0,config).eligible,0)
})
test('time, season, local crop, weather and clear hours can be changed independently',()=>{
  const config={rate:2000,rules:{1:{...presetFor(1),phases:0,clearPhases:1<<11,seasons:2,weather:1,matureCrop:3}}}
  const input={...max,phase:11,clear:true,weather:0,season:1,matureMask:8}
  const can=change=>scoutPlan(1,{...input,...change},2000,{...config,rules:{6:config.rules[1]}}).odds[0]>0
  assert.ok(can({}))
  for(const change of [{season:0},{weather:1},{clear:false},{phase:10},{matureMask:1}])assert.ok(!can(change))
  assert.equal(scoutPlan(1,{...input,weather:3}).eligible,0)
  for(const change of [{phases:0,clearPhases:0},{matureCrop:20},{chance:10001},{weight:0},{maxFeeds:6},
    {seasons:0},{weather:16},{window:0},{units:0},{extra:0,extraUnits:3}])assert.throws(()=>validateRule({...presetFor(1),...change}))
})
test('saving and resetting a Dashboard draft reaches the album and scout calculator, never the wallet',async t=>{
  const browser=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{
    request:async (name,fn)=>{assert.equal(name,'blockshire:toolbox:pet-rules:v1');return fn()}
  }}})
  t.after(()=>{if(browser)Object.defineProperty(globalThis,'navigator',browser);else delete globalThis.navigator})
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const map=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage})
  const record=await saveCandidate(5,{...presetFor(5),maxFeeds:5,window:555,chance:2300,units:7},3300,0,440)
  assert.equal(record.version,1)
  assert.equal(draft().cooldown,440)
  assert.equal(profile(bs,5,0).maxFeeds,5)
  assert.equal(profile(bs,5,0).percent,23)
  assert.equal(profile(bs,5,0).rate,3300)
  assert.equal(profile(bs,5,0).food[0].count,7)
  assert.equal(profile(bs,5,0,true).rate,2000)
  assert.equal(Object.fromEntries(ruleTraits(5,undefined))['Visit duration'],'555 ticks · 1110 s at 1×')
  assert.equal(rulesFor(2).window,600)
  await assert.rejects(saveCandidate(5,null,2000,0))
  await saveCandidate(5,null,2000,record.version,300)
  assert.equal(profile(bs,5,0).ticks,450)
  saveTrial(0,{count:10,kinds:1,phase:5})
  assert.equal(scoutPlan(0,trialFor(0)).eligible,1)
  saveParty([1,2,3,4,5],1)
  assert.equal(scoutPlan(0,trialFor(0)).eligible,1)
  assert.equal(practiceParty().collection.length,5)
  assert.deepEqual(practiceParty().members,[1,2,3])
  resizeParty(1)
  resizeParty(5)
  assert.deepEqual(practiceParty().members,[1,0,0,0,0])
  assert.equal(practiceParty().collection.length,5)
  assert.throws(()=>resizeParty(6))
})
