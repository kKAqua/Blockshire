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
  const targets=[[20,580],[322,530],[466,656],[653,957],[1665,958],[1936,474],[1788,676],[1592,1292],[1352,359],[2040,615]]
  for(const point of targets){
    walk([1030,861],point)
    walk(point,[1282,889])
  }
  walk([1360,279],[1090,1300])
  walk([1788,688],[1770,961])
})

test('the west flagstones run from the tavern steps to the forest edge, past the board',()=>{
  for(const p of [[466,570],[131,779],[173,852]])assert.ok(!can(...p),'inside the board or trees '+p)
  walk([20,580],[322,530])
  walk([466,656],[20,580])
  walk([20,580],[653,957])
  walk([260,606],[496,712])
  for(const y of [555,580,610])assert.equal(walk([10,y],[280,y]).length,1)
})

test('the quay opens onto the workshop steps, keeping the river and retaining wall solid',()=>{
  for(const p of [[2060,466],[2114,548],[2190,484],[2240,505],[2130,610],[2050,657],[2068,650],[2020,645],[2050,900],[2160,1130]]){
    assert.ok(!can(...p),'water or bank '+p)
  }
  for(const point of [[1936,474],[1788,676],[1665,958],[1156,863]]){
    walk(point,[2040,615])
    walk([2093,600],point)
  }
  for(const p of [[2060,500],[2090,548],[2060,525],[1996,542],[1960,505],[1910,596]]){
    walk([2040,615],p)
    walk(p,[1936,474])
  }
  for(const x of [1926,1936,1946,1956]){
    assert.equal(walk([x,650],[x,478]).length,1,'clear aisle at '+x)
  }
  walk([1936,474],[1788,676])
  walk([1936,474],[2700,755])
  for(const p of [[1778,537],[1844,560],[1914,405],[2660,645]])assert.ok(!can(...p))
  assert.deepEqual([...nearest(2120,605)],[2093,605])
  assert.equal(walk([1730,666],[1985,666]).length,1)
})

test('taps cross both ways between the landing and fishery without entering the river',()=>{
  for(let x=2050;x<=2470;x+=5){
    const t=(x-2050)/420,y=728-96*t*(1-t)
    for(const side of [-1,1]){
      assert.ok(can(x,y+37*side),'deck too narrow at '+x)
      assert.ok(!can(x,y+39*side),'walk beyond railing at '+x)
    }
  }
  for(const p of [[2040,615],[2093,605],[2040,728],[1665,958],[1592,1292],[1788,688]]){
    walk(p,[2700,755])
    walk([2700,755],p)
  }
  walk([2040,728],[2480,728])
  walk([2700,755],[2880,755])
  for(const p of [[2510,683],[2600,850],[2880,775]])assert.ok(!can(...p))
})

test('the fish trays and door share a paved approach but keep separate footprints',()=>{
  const steps=[2930,672],trays=[2670,699]
  for(const a of [[2260,704],[1936,474],trays,[2838,743],[2700,755]]){
    walk(a,steps)
    walk(steps,a)
  }
  for(const a of [[2660,645],[2740,671],[2924,650],[2968,672],[2950,748]])assert.ok(!can(...a))
  for(const a of [[2924,674],[2888,694],[2926,694],[2870,712],[2907,712],[2850,731]])assert.ok(can(...a))
  const [x,y]=nearest(2930,605)
  assert.ok(Math.abs(x-2930)<8&&y>=664&&y<673&&can(x,y))
})

test('the short forest walk curves beyond the fishery and stops before the future exit',()=>{
  const end=[3300,846]
  for(const p of [[2260,704],[2670,699],[2930,672],[2990,738],[3050,775],[3150,803],[3288,850]]){
    walk(p,end);walk(end,p)
  }
  for(const p of [[2980,677],[3070,740],[3070,817],[3160,767],[3266,903],[3301,846]])assert.ok(!can(...p))
  assert.deepEqual([...nearest(3430,846)],end)
  assert.ok(walk([2990,738],end).length>1)
})

test('touch paths follow the crest symmetrically, including taps from the deck itself',()=>{
  for(const offset of [-37,0,37]){
    const west=[2050,728+offset],east=[2470,728+offset]
    const forward=[west,...walk(west,east)],back=[east,...walk(east,west)]
    assert.equal(forward.length,15)
    for(let i=0;i<forward.length;i++){
      const [x,y]=forward[i],t=(x-2050)/420
      assert.ok(Math.abs(y-(728-96*t*(1-t)+offset))<.001)
      assert.deepEqual([...forward[i]],[...back[14-i]])
    }
    assert.deepEqual([...forward[7]],[2260,704+offset])
  }
  const approach=[[1930,670],[1995,694],[2050,728]]
  const forecourt=[[2470,728],[2570,754],[2696,765],[2840,738],[2880,755]]
  for(const points of [approach,forecourt]){
    for(let i=1;i<points.length;i++)assert.equal(walk(points[i-1],points[i]).length,1)
  }
  for(const [a,b] of [[[2093,605],[2880,755]],[[2840,738],[1665,958]]]){
    assert.ok(walk(a,b).some(([x,y])=>x===2260&&y===704))
  }
})

test('holding left or right follows the arch, with room to steer across the deck',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const input=walkCode.slice(walkCode.indexOf('const bridgeHeight='),walkCode.indexOf('}else if(path.length){'))+'}}'
  const held=new Set(),player={x:2040,y:728}
  const advance=runInNewContext(input+'\nadvance',{
    held,player,stick:null,max:Math.max,hypot:Math.hypot,river:null,roads:{can,nearest},dir:()=>''
  })
  function hold(key,steps){
    held.add(key)
    for(let i=0;i<steps;i++){
      advance(5/278)
      assert.ok(can(player.x,player.y))
    }
    held.clear()
  }
  hold('KeyD',88)
  assert.ok(Math.hypot(player.x-2480,player.y-728)<.01)
  hold('KeyA',88)
  assert.ok(Math.hypot(player.x-2040,player.y-728)<.01)
  Object.assign(player,{x:2260,y:704})
  hold('KeyW',6)
  assert.equal(player.y,674)
  hold('KeyS',12)
  assert.equal(player.y,734)
})

test('riverside shortcuts connect the bridge, market and caravan in either direction',()=>{
  const lane=[[2040,728],[1995,694],[1968,757],[1944,855],[1927,922],[1870,972],[1714,981],[1665,958]]
  for(let i=1;i<lane.length;i++){
    assert.equal(walk(lane[i-1],lane[i]).length,1)
    assert.equal(walk(lane[i],lane[i-1]).length,1)
  }
  const path=walk(lane[0],lane.at(-1))
  assert.ok(path.length>1&&path.some(([x,y])=>x>=1880&&y>800))
  walk(lane.at(-1),[1592,1292])
  walk([1592,1292],lane.at(-1))
  assert.equal(walk([1455,664],[1990,676]).length,1)
  for(const y of [964,981,1010])assert.equal(walk([1600,y],[1860,y]).length,1)
  for(let x=1400;x<=1475;x+=5)assert.ok(can(x,715))
})

test('the market bin has a solid base and free approaches from the fountain and trading counter',()=>{
  for(const point of [[1484,849],[1510,854],[1536,849]])assert.ok(!can(...point))
  walk([1156,868],[1510,889])
  walk([1476,865],[1665,958])
})

test('the market has a solid footprint with a clear path around all four sides',()=>{
  for(const p of [[1551,830],[1684,857],[1665,729],[1740,916],[1870,852],[2005,860]])assert.ok(!can(...p))
  assert.equal(walk([1440,550],[1440,930]).length,1)
  walk([1936,474],[1665,958])
  walk([1665,958],[2040,615])
})

test('the awning, workshop door and notice board have distinct tap and keyboard actions',()=>{
  const walkCode=runtime.slice(runtime.indexOf('"walk.mjs":()=>{'))
  const controls=walkCode.slice(walkCode.indexOf('const points='),walkCode.indexOf('const dir='))
  const proximity=walkCode.slice(walkCode.indexOf('function nearest(){'),walkCode.indexOf('function interact(){'))
  const {hit,points,at}=runInNewContext(controls+'\nconst spots=points\n'+
    'function at(x,y){const player={x,y}\n'+proximity+'\nreturn nearest()}\n({hit,points,at})',
    {streets:{can},hypot:Math.hypot,square:{nearBin:p=>Math.hypot(p.x-1510,p.y-854)<80,nextTo:()=>false}})
  assert.deepEqual([...points.forge],[1936,474,'back'])
  assert.deepEqual([...points.smith],[1788,676,'back'])
  assert.deepEqual([...points.trade],[1665,958,'back'])
  assert.deepEqual([...points.news],[466,656,'back'])
  for(const p of [[1752,184],[1913,394],[1914,402],[1996,462],[1965,478]])assert.equal(hit(...p,[]),'forge','door or forge '+p)
  for(const p of [[1768,543],[1779,602],[1710,523],[1794,511]])assert.equal(hit(...p,[]),'smith','awning '+p)
  for(const p of [[429,554],[468,526],[510,572]])assert.equal(hit(...p,[]),'news','board '+p)
  assert.equal(at(466,656),'news')
  assert.equal(at(322,530),'inn')
  assert.equal(hit(322,513,[]),'inn')
  assert.equal(hit(20,580,[]),undefined)
  assert.equal(at(1510,889),'discard')
  assert.equal(at(1936,474),'forge')
  assert.equal(at(1788,688),'smith')
  assert.equal(at(1665,958),'trade')
  assert.equal(at(1100,1449),'home')
  for(const p of [[1100,1380],[925,1410],[1240,1410]])assert.notEqual(at(...p),'home')
  for(const [name,x,y] of [['trade',1688,827],['seeds',453,1014],['camp',1673,1241]]){
    assert.equal(hit(x,y,[]),name)
    const [u,v]=points[name]
    assert.equal(at(u,v),name)
    walk([451,845],[u,v])
  }
  for(const p of [[491,704],[830,965],[1606,636]])assert.equal(hit(...p,[]),undefined)
  assert.equal(hit(1352,290,[]),'home')
  for(const p of [[2090,516],[2060,525],[2090,548],[1905,557],[1890,609],[1996,542]]){
    assert.equal(hit(...p,[]),undefined,'clear steps or quay '+p)
  }
  assert.equal(hit(2170,606,[]),'river')
  assert.equal(hit(2160,615,[]),'river')
  assert.equal(hit(2160,645,[]),undefined)
  assert.equal(at(2093,605),'river')
  for(const p of [[1968,757],[1944,855],[2040,728],[2260,704],[2700,755]]){
    assert.equal(hit(...p,[]),undefined)
    assert.notEqual(at(...p),'river')
  }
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
  for(const point of [[1936,474],[1910,596],[451,845],[1045,420],[1665,976],[1788,688],
    [640,825],[1490,966],[491,724],[830,985]]){
    walk(point,[1156,863])
    walk(point,[322,530])
  }
  assert.equal(walk([500,825],[790,825]).length,1)
  assert.equal(walk([1370,966],[1660,966]).length,1)
  walk([491,724],[653,957])
  walk([653,957],[830,985])
  walk([830,985],[1665,958])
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
  for(const point of [[525,1184],[1592,1292],[617,1164],[1544,1278],[855,1250],[1380,1260],[1100,1380]]){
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
  for(const spot of ['workshop','forge','counter','benches','trade','west','news','stalls','camp','north','east','bridge','riverfront','fishery','woodpath','south']){
    BS.query='?arrival='+spot
    const [x,y]=square.arrival()
    assert.ok(can(x,y),spot+' off street at '+[x,y])
    if(spot==='east')assert.deepEqual([x,y],[2040,615])
    if(spot==='bridge')assert.deepEqual([x,y],[2260,704])
    if(spot==='riverfront')assert.deepEqual([x,y],[2110,716])
    if(spot==='woodpath')assert.deepEqual([x,y],[2990,738])
    if(spot==='fishery')assert.deepEqual([x,y],[2700,755])
    if(spot==='trade')assert.deepEqual([x,y],[1665,976])
    if(spot==='camp')assert.deepEqual([x,y],[1592,1292])
    if(spot==='west')assert.deepEqual([x,y],[260,606])
  }
})

test('plaza daylight uses the new river and warms the relocated doors, windows and fire',()=>{
  const source=runtime.slice(runtime.indexOf('var drawPlazaAir ='),runtime.indexOf('const streets='))
  const glow=[],water=[],maps=[]
  const gradient=()=>({addColorStop(){}})
  function context(){
    return {
      save(){},restore(){},translate(){},scale(){},fillRect(){},
      createLinearGradient:gradient,createRadialGradient:gradient,
      drawImage(_image,x,y,w,h){glow.push([x+w/2,y+h/2])}
    }
  }
  const draw=runInNewContext(source+'\ndrawPlazaAir',{
    OffscreenCanvas:class{constructor(w,h){maps.push([w,h])}getContext(){return context()}},
    paintSky(){},plazaRipples(_ctx,t,dark){water.push([t,dark])}
  })
  for(const dark of [0,.5,1])draw(context(),3,{dark,lamps:dark,fireflies:dark},false)
  assert.deepEqual(maps.slice(-2),[[2512,1360],[2512,1360]])
  assert.deepEqual(water,[[3,0],[3,.5],[3,1]])
  for(const [x,y] of [[169,253],[341,473],[1522,750],[363,1010],[1616,1222],[1568,426],[1842,499],[2042,430],[2072,639],[2448,639],[2978,543],[2920,386]]){
    assert.ok(glow.some(([u,v])=>u===x&&v===y),'missing light at '+[x,y])
  }
})
