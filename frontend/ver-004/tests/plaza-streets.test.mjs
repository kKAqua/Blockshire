import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Exercise the shipped solver, without loading the rest of the browser scene.
const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
const {can,nearest,route}=runInNewContext(
  runtime.match(/const streets=[\s\S]*?\n\}\)\(\);/)[0]+'\nstreets',{Math,Number}
)
function walk(from,to){
  assert.ok(can(...from),'invalid departure '+from)
  assert.ok(can(...to),'blocked destination '+to)
  const path=route(...from,...to)
  assert.ok(path.length,'unreachable '+to+' from '+from)
  assert.deepEqual([...path.at(-1)],to)
  let [x,y]=from
  for(const [u,v] of path){
    const steps=Math.ceil(Math.hypot(u-x,v-y)/3)
    for(let i=1;i<=steps;i++){
      const a=x+(u-x)*i/steps,b=y+(v-y)*i/steps
      assert.ok(can(a,b),'route through scenery at '+[a,b])
    }
    x=u;y=v
  }
  return path
}

test('the pool still blocks straight walks and projects taps to its rim',()=>{
  for(const [x,y,rx,ry] of [[1156,680,238,132]]){
    assert.ok(!can(x,y))
    const [u,v]=nearest(x,y)
    assert.ok(can(u,v))
    assert.ok(Math.hypot(u-x,v-y)>ry*.98)
    assert.ok(walk([x-rx-20,y],[x+rx+20,y]).length>1)
    assert.ok(walk([x,y-ry-20],[x,y+ry+20]).length>1)
  }
})

test('both ends of the arrival strip can reach every shop, gate and the river bridge',()=>{
  const targets=[[212,512],[487,1043],[1790,886],[2094,410],[1982,507],[1684,1294],[1492,359],[2190,484]]
  for(const point of targets){
    walk([1030,861],point)
    walk(point,[1282,889])
  }
  walk([1500,279],[1090,1300])
  walk([1932,590],[1835,898])
})

test('the market bin has a solid base and free approaches from the fountain and trading counter',()=>{
  for(const point of [[1609,786],[1635,791],[1661,786]])assert.ok(!can(...point))
  walk([1156,868],[1635,826])
  walk([1601,802],[1790,886])
})

test('the trading post meets the east bank and leaves the fountain ring open',()=>{
  for(const p of [[1676,767],[1809,794],[1790,666],[1865,853],[1965,789],[2050,797]])assert.ok(!can(...p))
  assert.equal(walk([1510,550],[1510,930]).length,1)
  walk([2094,410],[1790,886])
  walk([1790,886],[2190,484])
})

test('the awning opens the service and the wooden door leads inside by click or E',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const controls=walkCode.slice(walkCode.indexOf('const points='),walkCode.indexOf('const dir='))
  const proximity=walkCode.slice(walkCode.indexOf('function nearest(){'),walkCode.indexOf('function interact(){'))
  const {hit,points,at}=runInNewContext(controls+'\nconst spots=points\n'+
    'function at(x,y){const player={x,y}\n'+proximity+'\nreturn nearest()}\n({hit,points,at})',
    {streets:{can},hypot:Math.hypot,square:{nearBin:p=>Math.hypot(p.x-1635,p.y-791)<80,nextTo:()=>false}})
  assert.deepEqual([...points.forge],[2094,410,'back'])
  assert.deepEqual([...points.smith],[1982,507,'back'])
  assert.deepEqual([...points.trade],[1790,886,'back'])
  for(const p of [[1895,135],[2019,320],[2094,377],[2094,410]])assert.equal(hit(...p,[]),'forge')
  for(const p of [[1970,423],[1993,453],[1890,385],[1958,486],[2018,391]])assert.equal(hit(...p,[]),'smith')
  assert.equal(at(1635,826),'discard')
  assert.equal(at(2094,432),'forge')
  assert.equal(at(1982,534),'smith')
  assert.equal(at(1790,886),'trade')
  for(const [name,x,y] of [['trade',1813,764],['seeds',287,1100],['camp',1765,1243]]){
    assert.equal(hit(x,y,[]),name)
    const [u,v]=points[name]
    assert.equal(at(u,v),name)
    walk([285,931],[u,v])
  }
  for(const p of [[240,790],[664,1051],[1668,520]])assert.equal(hit(...p,[]),undefined)
  assert.equal(hit(1492,290,[]),'home')
  assert.equal(hit(2190,484,[]),'river')
})

test('north seats hug the fence and previous seats and extra booths are clear',()=>{
  for(const x of [984,1188]){
    assert.ok(!can(x,324))
    walk([x,350],[1084,420])
  }
  for(const point of [[2094,432],[1868,540],[285,931],[1084,420],[1810,933],[1982,534],
    [640,825],[1490,966],[240,810],[664,1071]]){
    walk(point,[1156,863])
    walk(point,[212,512])
  }
  assert.equal(walk([500,825],[790,825]).length,1)
  assert.equal(walk([1370,966],[1660,966]).length,1)
  walk([240,810],[487,1043])
  walk([487,1043],[664,1071])
  walk([664,1071],[1790,886])
})
test('service roles are independent of the player collection',()=>{
  const source=runtime.slice(runtime.indexOf('"npc.mjs":()=>{'),runtime.indexOf('"walk.mjs":()=>{'))
  const npc=runInNewContext(source.slice(source.indexOf('const npc='),source.indexOf('function residentVisible'))+';npc')
  assert.deepEqual(Object.keys(npc),['seeds','trade','camp'])
  for(const p of Object.values(npc))assert.ok(!('actor' in p))
  assert.doesNotMatch(runtime,/paintLocals|Honey Bakery|Flower Stall/)
})
test('south fences keep the exit open and the side paths connected around both gardens',()=>{
  for(const point of [[855,1250],[1380,1260],[2010,780],[98,742],[1110,280]])assert.ok(!can(...point))
  walk([450,1290],[1090,1300])
  walk([1090,1300],[1684,1294])
  assert.equal(walk([1090,1300],[1090,880]).length,1)
})
