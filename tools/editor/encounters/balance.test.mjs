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
test('15 profiles, cross-region meals, relative talents and five-slot growth cap',()=>{
  for(let id=1;id<=15;id++){
    const t=(id-1)%5,p=profile(bs,id,0)
    assert.equal(p.ticks,[900,600,450,375,300][t])
    assert.equal(p.cost,[20,60,165,680,1035,25,90,270,840,1220,35,80,300,740,1135][id-1])
    assert.deepEqual(p.food.map(a=>a.count),t===4?[25,5]:[[5],[10],[15],[20]][t])
    assert.equal(profile(bs,id,4).rate,2200)
  }
  assert.equal(profile(bs,15,8).percent,12)
  assert.ok(Math.abs(profile(bs,5,0).three-.271)<1e-9)
  assert.equal(slots,5)
  assert.equal(growth(Array(slots).fill(300)),1500)
  assert.equal(growth(Array(slots).fill(2500)),7500)
})