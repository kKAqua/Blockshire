import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {cropCare,soilState,readPlot} from '../game/soil.mjs'

const rules={intervalBps:2500n,damageBps:5000n,deathBps:7500n}
const care=cropCare(100n,rules)
test('the moisture gauge counts down to the next loss, not the first manual bonus',()=>{
  const gauge=(elapsed,extra={})=>soilState({elapsed,remaining:21n,care,...extra})
  assert.deepEqual(gauge(0n),{percent:100,safe:true,damaged:false,low:false})
  assert.deepEqual(gauge(25n),{percent:50,safe:true,damaged:false,low:true})
  assert.equal(gauge(29n).safe,false,'a tie at maturity is unsafe')
  assert.equal(gauge(28n).safe,true)
  assert.equal(gauge(28n,{expiresIn:21n}).safe,false)
  assert.equal(gauge(49n).percent,2)
  assert.equal(gauge(50n).percent,0)
  assert.deepEqual(gauge(50n,{damaged:true}),{percent:34,safe:true,damaged:true,low:true})
  assert.deepEqual(gauge(0n,{damaged:true}),{percent:100,safe:true,damaged:true,low:false})
  assert.equal(gauge(54n,{damaged:true}).safe,false)
  assert.equal(gauge(50n,{rain:true,remaining:50n}).safe,false)
  assert.deepEqual(gauge(55n,{rain:true,damaged:true}),gauge(0n,{damaged:true}))
  assert.deepEqual(gauge(25n),soilState({elapsed:25,remaining:21,care:{reminder:25,damage:50,death:75}}))
  assert.equal(gauge(0n,{remaining:0n}),undefined)
})

function setup(){
  const at={blockTag:900},calls={epoch:0,rates:0,expiry:0}
  const bed={...rules,clock:{duration:100n,progress:400000n,lastBlock:100n},crop:0n,plantedAt:60n,
    hydratedAt:90n,watered:true,waterCost:1n,droughtDamaged:false,dead:false,weatherDead:false,tags:2n,talentVersion:5n}
  let ripe=false
  const c={Homestead:{
    inspect:async(w,i,block)=>{assert.equal(block,at);return [bed,ripe]},
    epochBlock:async block=>{calls.epoch++;assert.equal(block,at);return 0n},
    cropExpiresAt:async(w,i,block)=>{calls.expiry++;assert.equal(block,at);return 990n}},
    TalentLogic:{ratesForTags:async(w,t,v,block)=>{
      calls.rates++
      assert.deepEqual([w,t,v,block],['A',2n,5n,at])
      return [20000n,20000n]
    }}}
  return {at,c,bed,calls,ripen:()=>{ripe=true},read:i=>readPlot(c,'A',i,at)}
}
test('the wallet counts growth bonuses, shares reads per block and checks expiry',async()=>{
  const {at,read,calls,c,bed}=setup()
  const [a,b]=await Promise.all([read(0),read(1)])
  assert.deepEqual(a.soil,{percent:80,low:false,safe:true,damaged:false})
  assert.deepEqual(b.soil,a.soil)
  assert.deepEqual(calls,{epoch:1,rates:1,expiry:2})
  c.Homestead.cropExpiresAt=async()=>130n
  assert.equal((await read(1)).soil.safe,false)
  at.blockTag++
  c.TalentLogic.ratesForTags=async()=>{throw Error('offline')}
  assert.equal((await read(1)).soil.safe,false)
  assert.equal(calls.epoch,2)
  bed.clock.progress=990000n
  bed.hydratedAt=100n
  bed.droughtDamaged=true
  assert.deepEqual((await read(0)).soil,{percent:100,low:false,safe:true,damaged:true})
  c.Homestead.cropExpiresAt=async()=>{throw Error('offline')}
  assert.equal((await read(0)).soil.safe,false)
})
test('no moisture estimate for older records, empty plots, dead crops or a harvest',async()=>{
  const {bed,ripen,read,calls}=setup()
  bed.intervalBps=undefined
  assert.equal((await read(0)).soil,undefined)
  bed.intervalBps=2500n
  bed.dead=true
  assert.equal((await read(0)).soil,undefined)
  bed.dead=false
  bed.weatherDead=true
  assert.equal((await read(0)).soil,undefined)
  bed.weatherDead=false
  ripen()
  assert.equal((await read(0)).soil,undefined)
  bed.clock.duration=bed.clock.progress=0n
  assert.equal((await read(0)).soil,undefined)
  assert.deepEqual(calls,{epoch:0,rates:0,expiry:0})
})

test('the built scene renders two rows, the safe check and the damage mark together',()=>{
  const source=name=>readFileSync(new URL('../game/world/'+name,import.meta.url),'utf8')
  const player=source('player.js')
  const draw=player.slice(player.indexOf('function drawBedTag('),player.indexOf('function droplet('))
  assert.ok(source('runtime.js').includes(draw))
  const tag=runInNewContext(draw+'\ndrawBedTag',{pendingPlots:[],clamp:(n,a,b)=>Math.min(b,Math.max(a,n)),isRaining:()=>false})
  function colors(bed){
    const result=new Set()
    tag({save(){},restore(){},translate(){},fillRect(){result.add(this.fillStyle)}},1,2,bed,0,0)
    return result
  }
  const bed={phase:2,percent:70,soil:{percent:55,safe:true,damaged:true}}
  const palette=colors(bed)
  for(const color of ['#d3ff78','#57dfff','#97ffb2','#ff644c'])assert.ok(palette.has(color))
  assert.ok(colors({...bed,soil:{percent:45,low:true}}).has('#ffda54'))
  assert.ok(colors({...bed,soil:{percent:10,low:true}}).has('#ff8550'))
  for(const patch of [{phase:0},{dead:true},{phase:3},{soil:undefined}])
    assert.ok(!colors({...bed,...patch}).has('#57dfff'))
})
