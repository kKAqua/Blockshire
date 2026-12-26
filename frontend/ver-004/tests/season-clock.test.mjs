import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {farmOptions,farmSky} from '../game/welcome-farm.mjs'
import {mountWorld} from '../game/world/index.mjs'
import {advance,createPractice} from '../game/practice.mjs'

test('staged wallet farms, refreshes and clock updates share the on-chain season',()=>{
  const frame=season=>({calendar:{season:BigInt(season),dayBlock:0n,night:false},weather:1n})
  const state={...frame(3),journey:{draws:[0,1,2].map(equipped=>({equipped})),garden:{plots:[]}},
    items:[],ranch:{pens:[]}}
  assert.equal(farmOptions(state,{}).season,3)
  for(const season of [0,1,2,3,0]){
    state.live=frame(season)
    assert.deepEqual(farmSky(state.live),{night:false,dayBlock:0,season,weather:'rain'})
    assert.equal(farmOptions(state,{}).season,season)
  }
})

test('season changes update the current frame and visits even when the daylight tick is unchanged',t=>{
  const log=[],sky=[],listeners={},noop=()=>{}
  const globals={
    document:{createElement:()=>({style:{},contentWindow:{focus:noop,postMessage:m=>log.push(m)},
      addEventListener:(k,v)=>listeners[k]=v,setAttribute:noop,remove:noop})},
    addEventListener:(k,v)=>listeners[k]=v,removeEventListener:noop
  }
  let world,frame
  t.after(()=>world?.destroy())
  for(const [name,value] of Object.entries(globals)){
    const old=globalThis[name]
    globalThis[name]=value
    t.after(()=>{if(old===undefined)delete globalThis[name];else globalThis[name]=old})
  }
  const container={replaceChildren:f=>{frame=f}}
  const scenes=[{id:'farm-0-0',kind:'farm'},{id:'market',kind:'market'},{id:'ranch-0',kind:'ranch'}]
  const options={project:{scenes},hero:0,house:0,region:0,dayBlock:225,cast:[{}]}
  const plaza={syncLight:patch=>sky.push(patch),join:noop,leave:noop,destroy:noop}
  world=mountWorld(container,options,noop)
  function boot(){
    listeners.load()
    listeners.message({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type:'ready'}})
    assert.equal(log.at(-1).type,'boot')
    return log.at(-1).state.season
  }
  assert.equal(boot(),1)
  const original=frame
  world.adopt({plaza,season:0},noop)
  for(const season of [0,1,2,3,0]){
    world.update({season})
    assert.equal(frame,original)
    assert.equal(log.at(-1).type,'update')
    assert.equal(log.at(-1).state.season,season)
    assert.equal(sky.at(-1).season,season)
  }
  assert.equal(log.length,6)
  assert.equal(sky.length,5)
  world.travel('market')
  assert.equal(boot(),0)
  world.update({season:3})
  world.travel('ranch')
  assert.equal(boot(),3)
  world.update({season:8})
  assert.equal(log.at(-1).state.season,1)
  assert.equal(sky.at(-1).season,1)
})

test('only practice and same-origin Editor previews can override the foliage calendar',()=>{
  const src=readFileSync(new URL('../game/game.mjs',import.meta.url),'utf8')
  const picker=src.slice(src.indexOf('function previewSeason()'),src.indexOf('const startSeason=previewSeason()'))
  const seasons=['Spring','Summer','Autumn','Winter']
  const preview=(practiceOnly,search,host='',origin='https://game.example')=>
    runInNewContext(picker+'\npreviewSeason()',{
      seasons,practiceOnly,previewLocation:new URLSearchParams(search),editorMode:true,URLSearchParams,
      window:{},location:{origin:'https://game.example'},parent:{location:{search:host,origin}}
    })
  for(const [i,s] of seasons.entries()){
    const query='?season='+s.toLowerCase()
    assert.equal(preview(false,query),-1)
    assert.equal(preview(true,query),i)
    assert.equal(preview(true,'',query),i)
    assert.equal(preview(true,'',query,'https://other.example'),-1)
  }
  assert.equal(preview(true,'?season=invalid'),-1)
})

test('the practice calendar advances every 90 days and wraps at the new year',()=>{
  const s=createPractice()
  for(let season=0;season<4;season++){
    advance(s,90*900-1)
    assert.equal(s.market.season,season)
    advance(s,1)
    assert.equal(s.market.season,(season+1)%4)
  }
})
