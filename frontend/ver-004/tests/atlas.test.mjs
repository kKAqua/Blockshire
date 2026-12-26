import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasPlan,atlasHit,renderAtlas} from '../game/atlas.mjs'
import {publishedDesign} from '../game/design.mjs'

// Asset IDs follow the collection, not the order of the spots on the map.
const estates=['plains','coast','highlands']
const ranches=['windmill','palm','snowpine']
const stateFor=(farm,house=0)=>({journey:{draws:[{},{equipped:house},farm]}})
const index=places=>Object.fromEntries(places.map(p=>[p.id,p]))

test('one marker covers the equipped farm, house and ranch in every Editor layout',()=>{
  const {art}=publishedDesign([])
  const layouts=new Set()
  for(let house=0;house<3;house++)for(const [region,id] of estates.entries()){
    const state=stateFor({equipped:region},house)
    for(const sceneKind of ['farm','room','ranch']){
      const {places,layers}=atlasPlan({state,sceneKind})
      for(const path of layers)assert.ok(art[path],path)
      assert.equal(layers[1],'estate/ranch-'+ranches[region]+'.webp')
      layouts.add(layers[0])
      assert.deepEqual(places.filter(p=>p.current).map(p=>p.id),[id])
      const at=index(places)
      for(const [i,key] of estates.entries()){
        assert.equal(at[key].region,i)
        assert.equal(at[key].access,i===region?'equipped':'locked')
      }
    }
  }
  assert.equal(layouts.size,9)
})

test('wallet access uses current holdings independently of draw history or the selected terrain',()=>{
  const access=farm=>{
    const at=index(atlasPlan({state:stateFor(farm)}).places)
    return estates.map(id=>at[id].access)
  }
  assert.deepEqual(access({equipped:0n,held:[0n,2n],tokenId:1n}),['equipped','locked','held'])
  assert.deepEqual(access({equipped:1n,held:[1n,0n]}),['held','equipped','locked'])
  assert.deepEqual(access({equipped:2n,held:[1n,2n]}),['locked','held','equipped'])
  assert.deepEqual(access({equipped:1n,held:[2n]}),['locked','locked','held'])
  for(const farm of [undefined,{},{equipped:0n,held:[]},{equipped:3n},{equipped:0n,held:null}]){
    assert.deepEqual(access(farm),['locked','locked','locked'])
  }
  const stale=atlasPlan({state:stateFor({equipped:2n,held:[]}),sceneKind:'ranch'})
  assert.equal(stale.places.some(p=>p.current),false)
})

test('Studio names update each estate without granting travel or changing its location',()=>{
  const rows=[{collection:'Houses',id:'1',name:'Villa'},{collection:'Farms',id:'1',name:'Summer Bay'}]
  const {places}=atlasPlan({state:stateFor({equipped:0}),sceneKind:'farm',rows})
  const {coast,plains}=index(places)
  assert.equal(coast.label,'Summer Bay')
  assert.equal(coast.access,'locked')
  assert.equal(atlasHit(coast.x,coast.y),'coast')
  assert.equal(plains.current,true)
})

test('each estate covers its cottage, fields and animal pen with one shared hit area',()=>{
  const {places}=atlasPlan({})
  assert.equal(places.length,14)
  for(const p of places)assert.equal(atlasHit(p.x,p.y,0),p.id)
  const samples={
    plains:[[184,809],[281,842],[375,839]],
    highlands:[[766,160],[875,145],[825,193],[918,193]],
    coast:[[1273,426],[1341,474],[1428,460]],
    tavern:[[405,394]],market:[[583,527]],forge:[[678,448],[729,385]],
    stalls:[[639,634]],trade:[[628,579]],camp:[[745,627]],
    bridge:[[849,545]],fishery:[[967,509],[1012,467]],
    tailor:[[366,567]],furnisher:[[507,575]],smithyard:[[735,500]]
  }
  for(const [id,points] of Object.entries(samples)){
    for(const [x,y] of points)assert.equal(atlasHit(x,y,0),id,id+' at '+x+','+y)
  }
  // Roads, river, open sea and mountain peaks are scenery.
  for(const [x,y] of [[239,328],[280,477],[560,378],[1084,687],[990,392],[1521,418],[476,766],[472,665],[628,436],[1094,552],[506,772],[558,685],[863,618],
    [746,48],[0,0],[-1,125],[1536,1024],[NaN,55]]){
    assert.equal(atlasHit(x,y),undefined,x+','+y)
  }
})

test('three routes connect the square to the southwest field, northeast pass and east coast',()=>{
  const at=index(atlasPlan({sceneKind:'workshop'}).places)
  assert.equal(at.forge.current,true)
  assert.ok(at.plains.x<at.market.x&&at.plains.y>at.stalls.y&&at.plains.y>at.camp.y)
  assert.ok(at.highlands.y<at.forge.y&&at.highlands.x>at.market.x&&at.highlands.x<at.fishery.x)
  assert.ok(at.tavern.x<at.market.x&&at.tavern.y<at.market.y)
  assert.ok(at.stalls.x>at.market.x&&at.stalls.y>at.trade.y)
  assert.ok(at.tailor.x<at.furnisher.x&&at.furnisher.x<at.market.x)
  assert.ok(at.furnisher.y>at.market.y&&at.tailor.y>at.market.y)
  assert.ok(at.smithyard.y>at.forge.y&&at.smithyard.x<at.bridge.x)
  assert.ok(at.forge.x>at.market.x&&at.forge.y<at.trade.y&&at.trade.y<at.camp.y)
  assert.ok(at.bridge.x>Math.max(at.forge.x,at.trade.x,at.camp.x))
  assert.ok(at.bridge.x<at.fishery.x&&at.fishery.x<at.coast.x)
})

// Exercise both native landmark buttons and the scaled canvas without loading images.
async function mount(t,farm){
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const calls=[]
  const element=tag=>({
    tagName:tag.toUpperCase(),style:{setProperty(){}},dataset:{},children:[],
    append(...nodes){this.children.push(...nodes)},
    setAttribute(k,v){this[k]=String(v)},
    click(){this.onclick({detail:0})},
    focus(){globalThis.document.activeElement=this;this.onfocus?.()}
  })
  globalThis.document={createElement:element}
  const host=element('div')
  await renderAtlas(host,{sceneKind:'tavern',state:stateFor(farm),
    travel:(...args)=>calls.push(['travel',...args]),open:(...args)=>calls.push(['open',...args])})
  const [map,footer]=host.children
  const [canvas,...buttons]=map.children
  const pins=Object.fromEntries(buttons.map(p=>[p.dataset.place,p]))
  const visibleActions=()=>footer.children.filter(el=>el.tagName==='BUTTON'&&!el.hidden)
  canvas.getBoundingClientRect=()=>({left:10,top:100,width:384,height:256})
  function point(x,y,pointerType='mouse'){
    return {clientX:10+x/4,clientY:100+y/4,pointerType,detail:1}
  }
  function click(x,y,type){
    const event=point(x,y,type)
    map.onpointerdown(event)
    canvas.onclick(event)
  }
  return {map,canvas,pins,calls,visibleActions,point,click}
}

test('the old northwest clearing is now forest, and the south gate leads to plains',async t=>{
  const {pins,visibleActions,click,calls}=await mount(t,{equipped:0n,held:[0n]})
  click(239,328)
  assert.deepEqual(visibleActions(),[])
  click(180,818,'touch')
  assert.equal(pins.plains.dataset.show,'yes')
  assert.equal(visibleActions().length,2)
  visibleActions()[0].click()
  assert.deepEqual(calls,[['travel','farm']])
})

test('locked estates can be previewed but never entered by keyboard, mouse or repeated taps',async t=>{
  const {pins,calls,visibleActions,click}=await mount(t,{equipped:0n,held:[0n]})
  for(const [id,x,y] of [['coast',1275,432],['highlands',764,169]]){
    const pin=pins[id]
    assert.equal(pin['aria-disabled'],'true')
    pin.focus()
    pin.click()
    click(x,y)
    click(x,y,'touch')
    click(x,y,'touch')
    assert.equal(pin.dataset.show,'yes')
    assert.deepEqual(visibleActions(),[])
    assert.deepEqual(calls,[])
  }
})

test('a held but inactive farm opens Wardrobe → Farms with its farm ID even without a roster',async t=>{
  const {pins,calls,click}=await mount(t,{equipped:2n,held:[1n,2n]})
  const target=['open','wardrobe',{wardrobeTab:'farms',farmId:1}]
  pins.coast.click()
  assert.deepEqual(calls,[target])
  click(1421,460)
  assert.deepEqual(calls,[target,target])
})

test('the equipped marker offers separate farm and ranch destinations after selection',async t=>{
  const {pins,calls,visibleActions,click,map}=await mount(t,{equipped:1})
  pins.coast.click()
  map.onpointerleave({pointerType:'mouse'})
  const [farm,ranch]=visibleActions()
  assert.match(farm.textContent,/Farm/)
  assert.match(ranch.textContent,/Ranch/)
  assert.deepEqual(calls,[])
  farm.click()
  assert.deepEqual(calls,[['travel','farm']])
  click(1421,460,'touch')
  assert.equal(visibleActions().length,2)
  visibleActions()[1].click()
  assert.deepEqual(calls,[['travel','farm'],['travel','ranch']])
  click(763,168,'touch')
  assert.deepEqual(visibleActions(),[],'a locked preview must clear earlier travel choices')
})

test('town landmarks preserve existing routes, directional focus and touch confirmation',async t=>{
  const {map,canvas,pins,calls,point,click}=await mount(t,{equipped:0})
  assert.equal(pins.tavern['aria-current'],'location')
  pins.bridge.onkeydown({key:'ArrowRight',preventDefault(){}})
  assert.equal(document.activeElement,pins.fishery)
  for(const id of ['tavern','market','trade','camp','forge','stalls','bridge','fishery','tailor','furnisher','smithyard'])pins[id].click()
  assert.deepEqual(calls,[['travel','tavern'],['travel','market'],['open','market'],['open','camp'],
    ['travel','market','forge'],['travel','market','stalls'],['travel','market','bridge'],['travel','market','fishery'],
    ['travel','market','tailor'],['travel','market','furnisher'],['travel','market','counter']])
  canvas.onpointermove(point(741,630))
  assert.equal(pins.camp.dataset.show,'yes')
  map.onpointerleave({pointerType:'mouse'})
  assert.equal(pins.camp.dataset.show,'no')
  click(741,630)
  assert.deepEqual(calls.at(-1),['open','camp'])
  click(965,497,'touch')
  assert.equal(pins.fishery.dataset.show,'yes')
  assert.equal(calls.length,12)
  click(965,497,'touch')
  assert.deepEqual(calls.at(-1),['travel','market','fishery'])
  click(1522,400)
  assert.equal(calls.length,13)
})

test('an open atlas follows the live season, keeping the ranch preview and highlighted route',async t=>{
  await import('../game/world/farm-paint.mjs')
  const element=()=>({
    style:{setProperty(){}},dataset:{},children:[],isConnected:true,
    append(...nodes){this.children.push(...nodes)},setAttribute(){},
    getContext(){
      return new Proxy({
        canvas:this,drawImage:source=>{this.first??=source;this.last=source},
        createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
        createRadialGradient:()=>({addColorStop(){}}),
        getImageData:()=>({width:16,height:16,data:new Uint8ClampedArray(16*16*4)}),
        createLinearGradient:()=>({addColorStop(){}})
      },{get:(o,key)=>o[key]??(()=>{})})
    }
  })
  for(const [key,value] of Object.entries({document:{createElement:element},Path2D:class{rect(){}},
    Image:class{width=16;height=16;async decode(){}}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
    Object.defineProperty(globalThis,key,{configurable:true,value})
  }
  const host=element(),frame=season=>({calendar:{season}}),settle=()=>new Promise(setImmediate)
  const state={...frame(1n),live:frame(0n),farmRoster:{active:0,equipped:[0,1,2],owned:[0,1,2].map(id=>({id,quantity:1}))}}
  let tick
  await renderAtlas(host,{state,sceneKind:'farm',onClock:fn=>{tick=fn}})
  const [map,footer]=host.children,[canvas,plains,highlands,coast]=map.children,[thumb]=footer.children
  await settle()
  const spring=canvas.last
  assert.match(spring.last.src,/woodlands-/)
  assert.equal(thumb.last.width,832)
  assert.match(thumb.last.first.last.src,/cabin-plains/)
  plains.onclick({detail:1})
  footer.children.at(-1).onpointerenter()
  coast.onpointerenter({pointerType:'mouse'})
  await settle()
  assert.match(thumb.last.last.src,/ranch-windmill/)
  tick(frame(1n))
  await settle()
  assert.equal(canvas.last,spring.last)
  assert.match(thumb.last.src,/ranch-windmill/)
  assert.equal(coast.dataset.show,'yes')
  tick(frame(3n))
  await settle()
  assert.equal(canvas.last.last,spring.last)
  assert.match(thumb.last.last.src,/ranch-windmill/)
  for(const [pin,id] of [[highlands,'highlands'],[coast,'coast']]){
    pin.onclick({detail:1})
    await settle()
    assert.equal(thumb.last.width,832)
    assert.match(thumb.last.first.src,new RegExp('cabin-'+id))
  }
})
