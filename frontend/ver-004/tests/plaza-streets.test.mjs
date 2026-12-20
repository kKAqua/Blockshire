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
  const targets=[[20,540],[212,512],[356,638],[487,1043],[1810,960],[2058,530],[1928,654],[1684,1294],[1412,359],[2190,484]]
  for(const point of targets){
    walk([1030,861],point)
    walk(point,[1282,889])
  }
  walk([1420,279],[1090,1300])
  walk([1930,667],[1835,963])
})

test('the west flagstones run from the tavern steps to the forest edge, past the board',()=>{
  for(const p of [[356,552],[131,779],[173,852]])assert.ok(!can(...p),'inside the board or trees '+p)
  walk([20,540],[212,512])
  walk([356,638],[20,540])
  walk([20,540],[487,1043])
  walk([221,631],[386,694])
  assert.equal(walk([20,540],[144,552]).length,1)
})

test('the market bin has a solid base and free approaches from the fountain and trading counter',()=>{
  for(const point of [[1629,851],[1655,856],[1681,851]])assert.ok(!can(...point))
  walk([1156,868],[1655,891])
  walk([1621,867],[1810,960])
})

test('the trading post meets the east bank and leaves the fountain ring open',()=>{
  for(const p of [[1696,832],[1829,859],[1810,731],[1885,918],[1985,854],[2070,862]])assert.ok(!can(...p))
  assert.equal(walk([1510,550],[1510,930]).length,1)
  walk([2058,530],[1810,960])
  walk([1810,960],[2190,484])
})

test('the awning, workshop door and notice board have distinct tap and keyboard actions',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const controls=walkCode.slice(walkCode.indexOf('const points='),walkCode.indexOf('const dir='))
  const proximity=walkCode.slice(walkCode.indexOf('function nearest(){'),walkCode.indexOf('function interact(){'))
  const {hit,points,at}=runInNewContext(controls+'\nconst spots=points\n'+
    'function at(x,y){const player={x,y}\n'+proximity+'\nreturn nearest()}\n({hit,points,at})',
    {streets:{can},hypot:Math.hypot,square:{nearBin:p=>Math.hypot(p.x-1655,p.y-856)<80,nextTo:()=>false}})
  assert.deepEqual([...points.forge],[2058,530,'back'])
  assert.deepEqual([...points.smith],[1928,654,'back'])
  assert.deepEqual([...points.trade],[1810,960,'back'])
  assert.deepEqual([...points.news],[356,638,'back'])
  for(const p of [[1814,172],[1975,382],[2058,450]])assert.equal(hit(...p,[]),'forge','door or forge '+p)
  for(const p of [[1908,521],[1919,580],[1850,501],[1934,489]])assert.equal(hit(...p,[]),'smith','awning '+p)
  for(const p of [[319,536],[358,508],[400,554]])assert.equal(hit(...p,[]),'news','board '+p)
  assert.equal(at(356,638),'news')
  assert.equal(at(212,512),'inn')
  assert.equal(hit(212,495,[]),'inn')
  assert.equal(hit(20,540,[]),undefined)
  assert.equal(at(1655,891),'discard')
  assert.equal(at(2058,530),'forge')
  assert.equal(at(1930,667),'smith')
  assert.equal(at(1810,960),'trade')
  assert.equal(at(1100,1449),'home')
  for(const p of [[1100,1380],[925,1410],[1240,1410]])assert.notEqual(at(...p),'home')
  for(const [name,x,y] of [['trade',1833,829],['seeds',287,1100],['camp',1765,1243]]){
    assert.equal(hit(x,y,[]),name)
    const [u,v]=points[name]
    assert.equal(at(u,v),name)
    walk([285,931],[u,v])
  }
  for(const p of [[325,790],[664,1051],[1668,624]])assert.equal(hit(...p,[]),undefined)
  assert.equal(hit(1412,290,[]),'home')
  assert.equal(hit(2190,484,[]),'river')
})

test('north seats hug the fence and previous seats and extra booths are clear',()=>{
  for(const x of [943,1147]){
    assert.ok(!can(x,324))
    walk([x,350],[1045,420])
  }
  for(const point of [[2058,530],[1745,649],[285,931],[1045,420],[1810,978],[1930,667],
    [640,825],[1490,966],[325,810],[664,1071]]){
    walk(point,[1156,863])
    walk(point,[212,512])
  }
  assert.equal(walk([500,825],[790,825]).length,1)
  assert.equal(walk([1370,966],[1660,966]).length,1)
  walk([325,810],[487,1043])
  walk([487,1043],[664,1071])
  walk([664,1071],[1810,960])
})
test('service roles are independent of the player collection',()=>{
  const source=runtime.slice(runtime.indexOf('"npc.mjs":()=>{'),runtime.indexOf('"walk.mjs":()=>{'))
  const npc=runInNewContext(source.slice(source.indexOf('const npc='),source.indexOf('function residentVisible'))+';npc')
  assert.deepEqual(Object.keys(npc),['seeds','trade','camp'])
  for(const p of Object.values(npc))assert.ok(!('actor' in p))
  assert.doesNotMatch(runtime,/paintLocals|Honey Bakery|Flower Stall/)
})
test('the south road runs uninterrupted from the produce stall to the caravan',()=>{
  for(const point of [[2010,780],[98,742],[1110,280],[450,1405],[1100,1480],[1700,1430]])assert.ok(!can(...point))
  for(const point of [[359,1270],[1684,1294],[451,1250],[1636,1280],[855,1250],[1380,1260],[1100,1380]]){
    walk(point,[1100,1449])
  }
  assert.equal(walk([450,1334],[1650,1334]).length,1)
  assert.equal(walk([605,1384],[1500,1384]).length,1)
  assert.equal(walk([1090,1450],[1090,880]).length,1)
})
