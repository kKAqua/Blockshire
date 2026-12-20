import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasPlan,atlasHit,renderAtlas} from '../game/atlas.mjs'
import {publishedDesign} from '../game/design.mjs'

const journey=(house,region)=>({draws:[{},{equipped:house},{equipped:region}]})
test('all equipped house and farm layouts use the same Editor scenes as the world',()=>{
  const {art}=publishedDesign([])
  const layouts=new Set()
  for(let house=0n;house<3n;house++)for(let region=0n;region<3n;region++){
    const {layers,places}=atlasPlan({state:{journey:journey(house,region)},sceneKind:'room'})
    for(const path of layers)assert.ok(art[path],path)
    assert.match(layers[1],['windmill','palm','snowpine'].map(x=>new RegExp(x))[Number(region)])
    layouts.add(layers[0])
    assert.deepEqual(places.filter(p=>p.current).map(p=>p.id),['farm'])
  }
  assert.equal(layouts.size,9)
})
test('each illustrated destination matches its keyboard landmark',()=>{
  for(const p of atlasPlan({}).places)assert.equal(atlasHit(p.x,p.y),p.id)
  // The hearth, the counter and the canvas roof belong to different stops.
  for(const [x,y,id] of [[646,538,'forge'],[719,591,'forge'],[738,693,'trade'],[642,885,'camp'],
    [334,772,'stalls'],[965,648,'bridge'],[1147,603,'fishery'],[390,332,'farm'],[698,166,'ranch']]){
    assert.equal(atlasHit(x,y),id)
  }
  for(const [x,y] of [[-10,4],[0,0],[900,445],[946,551],[1474,452],[1196,664],[100,591],[1536,1024],[NaN,55]]){
    assert.equal(atlasHit(x,y),undefined)
  }
})
test('the farm exits, west bank shops and eastern landing keep their relative positions',()=>{
  const {places}=atlasPlan({sceneKind:'workshop'})
  const at=Object.fromEntries(places.map(p=>[p.id,p]))
  assert.equal(at.forge.current,true)
  assert.ok(at.farm.x<at.ranch.x&&at.farm.y>at.ranch.y&&at.farm.y<at.market.y)
  assert.ok(at.tavern.x<at.market.x&&at.tavern.y<at.market.y)
  assert.ok(at.stalls.x<at.market.x&&at.stalls.y>at.market.y)
  assert.ok(at.forge.x>at.market.x&&at.forge.y<at.trade.y&&at.trade.y<at.camp.y)
  assert.ok(at.bridge.x>Math.max(at.forge.x,at.trade.x,at.camp.x)&&at.bridge.x<at.fishery.x)
})
test('landmarks stay usable during image loads and trigger only navigation',async t=>{
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  let focused
  const element=()=>({
    style:{},dataset:{},children:[],
    append(el){this.children.push(el)},
    setAttribute(k,v){this[k]=v},
    click(){this.onclick()},
    focus(){focused=this}
  })
  globalThis.document={createElement:element}
  const host=element(),calls=[]
  await renderAtlas(host,{sceneKind:'tavern',travel:(...args)=>calls.push('go '+args.join(' ')),open:id=>calls.push('open '+id)})
  const [map]=host.children
  const [canvas,...pins]=map.children
  assert.equal(pins.length,10)
  assert.equal(pins.find(p=>p['aria-current']==='location').dataset.place,'tavern')
  pins[0].onkeydown({key:'ArrowRight',preventDefault(){}})
  assert.equal(focused,pins[1])
  pins.forEach(pin=>pin.click())
  assert.deepEqual(calls,['go farm','go ranch','go tavern','go market','open market','open camp',
    'go market counter','go market stalls','go market bridge','go market fishery'])
  canvas.getBoundingClientRect=()=>({left:10,top:100,width:384,height:256})
  const e={clientX:185,clientY:314,pointerType:'mouse',detail:1}
  canvas.onpointermove(e)
  assert.equal(pins[5].dataset.show,'yes')
  map.onpointerleave(e)
  assert.equal(pins[5].dataset.show,'no')
  canvas.onclick(e)
  assert.equal(calls.at(-1),'open camp')
  const tap={clientX:281,clientY:241,pointerType:'touch',detail:1}
  map.onpointerdown(tap)
  canvas.onclick(tap)
  assert.equal(pins.at(-1).dataset.show,'yes')
  assert.equal(calls.length,11,'touch previews the destination before traveling')
  canvas.onclick(tap)
  assert.equal(calls.at(-1),'go market fishery')
  canvas.onclick({clientX:380,clientY:200})
  assert.equal(calls.length,12,'sea is scenery')
})
