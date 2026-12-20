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

test('pool and both garden benches block straight walks and project taps to their rims',()=>{
  for(const [x,y,rx,ry] of [[1156,680,238,132],[640,825,144,58],[1490,966,141,54]]){
    assert.ok(!can(x,y))
    const [u,v]=nearest(x,y)
    assert.ok(can(u,v))
    assert.ok(Math.hypot(u-x,v-y)>ry*.98)
    assert.ok(walk([x-rx-20,y],[x+rx+20,y]).length>1)
    assert.ok(walk([x,y-ry-20],[x,y+ry+20]).length>1)
  }
})

test('both ends of the arrival strip can reach every shop, gate and the river bridge',()=>{
  const targets=[[212,512],[487,1043],[1660,830],[2045,441],[1684,1294],[1492,359],[2190,484]]
  for(const point of targets){
    walk([1030,861],point)
    walk(point,[1282,889])
  }
  walk([1500,279],[1090,1300])
  walk([1932,590],[1890,880])
})

test('the market bin has a solid base and free approaches from the fountain and trading counter',()=>{
  for(const point of [[1479,731],[1505,735],[1531,731]])assert.ok(!can(...point))
  walk([1156,868],[1505,770])
  walk([1471,746],[1660,830])
})

test('the relocated market is an island with walkable lanes on every side',()=>{
  for(const p of [[1546,711],[1679,738],[1650,610],[1754,798],[1846,733]])assert.ok(!can(...p))
  const lanes=[[1450,515],[1900,515],[1900,850],[1450,850]]
  for(const [i,p] of lanes.entries())assert.equal(walk(p,lanes[(i+1)%4]).length,1)
  assert.ok(walk([1450,690],[1900,690]).length>1)
  walk([2045,441],[1660,830])
})

test('clicking the roof, door or stairs and pressing E at the threshold target the workshop',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const controls=walkCode.slice(walkCode.indexOf('const points='),walkCode.indexOf('const dir='))
  const proximity=walkCode.slice(walkCode.indexOf('function nearest(){'),walkCode.indexOf('function interact(){'))
  const {hit,points,at}=runInNewContext(controls+'\nconst spots=points\n'+
    'function at(x,y){const player={x,y}\n'+proximity+'\nreturn nearest()}\n({hit,points,at})',
    {streets:{can},hypot:Math.hypot,square:{nearBin:p=>Math.hypot(p.x-1505,p.y-735)<80,nextTo:()=>false}})
  assert.deepEqual([...points.forge],[2045,441,'back'])
  assert.deepEqual([...points.trade],[1660,830,'back'])
  for(const p of [[1810,79],[1690,328],[1960,310],[1996,381],[2094,438]])assert.equal(hit(...p,[]),'forge')
  assert.equal(at(1505,770),'discard')
  assert.equal(at(2045,441),'forge')
  assert.equal(at(1660,830),'trade')
  assert.equal(hit(1679,738,[]),'trade')
  for(const [name,x,y] of [['herbs',240,790],['baker',664,1051],['seeds',287,1100]]){
    assert.equal(hit(x,y,[]),name)
    const [u,v]=points[name]
    assert.equal(at(u,v),name)
    walk([438,932],[u,v])
  }
  assert.equal(hit(1668,520,[]),undefined)
  assert.equal(hit(1492,290,[]),'home')
  assert.equal(hit(2190,484,[]),'river')
})

test('vendors have clear approaches and both Editor arrival points lead back to the square',()=>{
  for(const point of [[2016,468],[1882,498],[438,932],[244,901],[672,1154]]){
    walk(point,[1156,863])
    walk(point,[212,512])
  }
  assert.ok(!can(240,810))
  assert.ok(!can(664,1071))
  walk([244,901],[487,1043])
  walk([487,1043],[672,1154])
  walk([672,1154],[1660,830])
})
test('south fences keep the exit open and the side paths connected around both gardens',()=>{
  for(const point of [[855,1250],[1380,1260],[2010,780],[98,742],[1110,280]])assert.ok(!can(...point))
  walk([450,1290],[1090,1300])
  walk([1090,1300],[1684,1294])
  assert.equal(walk([1090,1300],[1090,880]).length,1)
})
