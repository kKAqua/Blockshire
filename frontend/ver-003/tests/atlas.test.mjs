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
  assert.equal(atlasHit(900,445),'market')
  assert.equal(atlasHit(120,789),'market')
  assert.equal(atlasHit(551,282),undefined)
  assert.equal(atlasHit(1280,479),undefined)
})
test('six landmarks stay usable during image loads and trigger only navigation',async t=>{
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
  await renderAtlas(host,{sceneKind:'tavern',travel:id=>calls.push('go '+id),open:id=>calls.push('open '+id)})
  const [map]=host.children
  const [canvas,...pins]=map.children
  assert.equal(pins.length,6)
  assert.equal(pins.find(p=>p['aria-current']==='location').dataset.place,'tavern')
  pins[0].onkeydown({key:'ArrowRight',preventDefault(){}})
  assert.equal(focused,pins[1])
  pins.forEach(pin=>pin.click())
  assert.deepEqual(calls,['go farm','go ranch','go tavern','go market','open market','open camp'])
  canvas.getBoundingClientRect=()=>({left:10,top:100,width:300,height:225})
  canvas.onclick({clientX:246,clientY:303})
  assert.equal(calls.at(-1),'open camp')
})
