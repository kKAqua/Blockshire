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

test('both ends of the arrival strip can reach every shop, gate and the quay',()=>{
  const targets=[[20,580],[322,530],[466,656],[653,957],[1745,958],[1996,542],[1866,666],[1592,1224],[1352,359],[2040,615]]
  for(const point of targets){
    walk([1030,861],point)
    walk(point,[1282,889])
  }
  walk([1360,279],[1090,1300])
  walk([1868,679],[1770,961])
})

test('the west flagstones run from the tavern steps to the forest edge, past the board',()=>{
  for(const p of [[466,570],[131,779],[173,852]])assert.ok(!can(...p),'inside the board or trees '+p)
  walk([20,580],[322,530])
  walk([466,656],[20,580])
  walk([20,580],[653,957])
  walk([260,606],[496,712])
  for(const y of [555,580,610])assert.equal(walk([10,y],[280,y]).length,1)
})

test('the river quay ends on dry land and the old bridge is no longer walkable',()=>{
  for(const p of [[2060,500],[2090,548],[2190,484],[2240,505],[2130,610],[2050,657],[2068,650],[2020,658],[2050,900],[2160,1130]]){
    assert.ok(!can(...p),'water or boat '+p)
  }
  for(const point of [[1996,542],[1866,666],[1745,958],[1156,863]]){
    walk(point,[2040,615])
    walk([2093,600],point)
  }
  assert.deepEqual([...nearest(2300,600)],[2093,600])
  assert.equal(walk([1730,666],[1985,666]).length,1)
})

test('the market bin has a solid base and free approaches from the fountain and trading counter',()=>{
  for(const point of [[1564,849],[1590,854],[1616,849]])assert.ok(!can(...point))
  walk([1156,868],[1590,889])
  walk([1556,865],[1745,958])
})

test('the trading post meets the east bank and leaves the fountain ring open',()=>{
  for(const p of [[1631,830],[1764,857],[1745,729],[1820,916],[1920,852],[2005,860]])assert.ok(!can(...p))
  assert.equal(walk([1510,550],[1510,930]).length,1)
  walk([1996,542],[1745,958])
  walk([1745,958],[2040,615])
})

test('the awning, workshop door and notice board have distinct tap and keyboard actions',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const controls=walkCode.slice(walkCode.indexOf('const points='),walkCode.indexOf('const dir='))
  const proximity=walkCode.slice(walkCode.indexOf('function nearest(){'),walkCode.indexOf('function interact(){'))
  const {hit,points,at}=runInNewContext(controls+'\nconst spots=points\n'+
    'function at(x,y){const player={x,y}\n'+proximity+'\nreturn nearest()}\n({hit,points,at})',
    {streets:{can},hypot:Math.hypot,square:{nearBin:p=>Math.hypot(p.x-1590,p.y-854)<80,nextTo:()=>false}})
  assert.deepEqual([...points.forge],[1996,542,'back'])
  assert.deepEqual([...points.smith],[1866,666,'back'])
  assert.deepEqual([...points.trade],[1745,958,'back'])
  assert.deepEqual([...points.news],[466,656,'back'])
  for(const p of [[1752,184],[1913,394],[1996,462]])assert.equal(hit(...p,[]),'forge','door or forge '+p)
  for(const p of [[1846,533],[1857,592],[1788,513],[1872,501]])assert.equal(hit(...p,[]),'smith','awning '+p)
  for(const p of [[429,554],[468,526],[510,572]])assert.equal(hit(...p,[]),'news','board '+p)
  assert.equal(at(466,656),'news')
  assert.equal(at(322,530),'inn')
  assert.equal(hit(322,513,[]),'inn')
  assert.equal(hit(20,580,[]),undefined)
  assert.equal(at(1590,889),'discard')
  assert.equal(at(1996,542),'forge')
  assert.equal(at(1868,679),'smith')
  assert.equal(at(1745,958),'trade')
  assert.equal(at(1100,1449),'home')
  for(const p of [[1100,1380],[925,1410],[1240,1410]])assert.notEqual(at(...p),'home')
  for(const [name,x,y] of [['trade',1768,827],['seeds',453,1014],['camp',1673,1173]]){
    assert.equal(hit(x,y,[]),name)
    const [u,v]=points[name]
    assert.equal(at(u,v),name)
    walk([451,845],[u,v])
  }
  for(const p of [[491,704],[830,965],[1606,636]])assert.equal(hit(...p,[]),undefined)
  assert.equal(hit(1352,290,[]),'home')
  assert.equal(hit(2160,615,[]),'river')
  assert.equal(at(2040,615),'river')
  assert.equal(hit(2190,484,[]),undefined)
  assert.equal(hit(2040,615,[]),undefined)
  assert.equal(hit(215,493,[]),undefined)
  assert.equal(hit(356,570,[]),undefined)
})

test('north seats hug the fence and previous seats and extra booths are clear',()=>{
  for(const x of [943,1147]){
    assert.ok(!can(x,324))
    walk([x,350],[1045,420])
  }
  for(const point of [[1996,542],[1683,661],[451,845],[1045,420],[1745,976],[1868,679],
    [640,825],[1490,966],[491,724],[830,985]]){
    walk(point,[1156,863])
    walk(point,[322,530])
  }
  assert.equal(walk([500,825],[790,825]).length,1)
  assert.equal(walk([1370,966],[1660,966]).length,1)
  walk([491,724],[653,957])
  walk([653,957],[830,985])
  walk([830,985],[1745,958])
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
  for(const point of [[525,1184],[1592,1224],[617,1164],[1544,1210],[855,1250],[1380,1260],[1100,1380]]){
    walk(point,[1100,1449])
  }
  assert.equal(walk([492,1334],[1630,1334]).length,1)
  assert.equal(walk([685,1384],[1500,1384]).length,1)
  assert.equal(walk([1090,1450],[1090,880]).length,1)
})

test('all Editor arrivals are on the street before nearest-point correction',()=>{
  const plaza=readFileSync(new URL('../game/world/plaza.js',import.meta.url),'utf8')
  const BS={query:''}
  const square=runInNewContext(plaza+'\ncreateSquare({BS})',{
    BS,URLSearchParams,addEventListener(){},document:{body:{}},makeWishingPool(){},makePlazaBin(){return {}}
  })
  for(const spot of ['workshop','forge','counter','benches','trade','west','news','stalls','camp','north','east','south']){
    BS.query='?arrival='+spot
    const [x,y]=square.arrival()
    assert.ok(can(x,y),spot+' off street at '+[x,y])
    if(spot==='east')assert.deepEqual([x,y],[2040,615])
    if(spot==='west')assert.deepEqual([x,y],[260,606])
  }
})

test('plaza daylight uses the new river and warms the relocated doors, windows and fire',()=>{
  const source=runtime.slice(runtime.indexOf('var drawPlazaAir ='),runtime.indexOf('const streets='))
  const glow=[],water=[]
  const gradient=()=>({addColorStop(){}})
  function context(){
    return {
      save(){},restore(){},translate(){},scale(){},fillRect(){},
      createLinearGradient:gradient,createRadialGradient:gradient,
      drawImage(_image,x,y,w,h){glow.push([x+w/2,y+h/2])}
    }
  }
  const draw=runInNewContext(source+'\ndrawPlazaAir',{
    OffscreenCanvas:class{getContext(){return context()}},
    paintSky(){},plazaRipples(_ctx,t,dark){water.push([t,dark])}
  })
  for(const dark of [0,.5,1])draw(context(),3,{dark,lamps:dark,fireflies:dark},false)
  assert.deepEqual(water,[[3,0],[3,.5],[3,1]])
  for(const [x,y] of [[169,253],[341,473],[1602,750],[363,1010],[1616,1154],[1568,426],[2076,496]]){
    assert.ok(glow.some(([u,v])=>u===x&&v===y),'missing light at '+[x,y])
  }
})
