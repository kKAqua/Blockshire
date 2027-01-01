import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasHit,atlasPlan,farmPoint,renderAtlas,renderFarmBag,rosterFarms} from '../game/atlas.mjs'

const stride=2**32
const owned=(...ids)=>ids.map(id=>({id,quantity:1}))
const roster=patch=>({limit:3,perType:1,active:1,equipped:[0,1,2],owned:owned(0,1,2),...patch})
const plan=patch=>atlasPlan({
  state:{farmRoster:roster(patch),journey:{draws:[{},{equipped:1n},{equipped:0n,held:[0n]}]}},sceneKind:'ranch'
})

test('one selected farm, three open destinations and matching terrain previews',()=>{
  const {places,layers}=plan()
  const farms=places.filter(p=>p.access)
  assert.deepEqual(farms.map(p=>p.access),['equipped','equipped','equipped'])
  assert.deepEqual(farms.filter(p=>p.current).map(p=>p.id),['coast'])
  assert.deepEqual(layers,['estate/hall-coast.webp','estate/ranch-palm.webp'])
  assert.deepEqual(farms.map(p=>p.layers[1]),['estate/ranch-windmill.webp','estate/ranch-snowpine.webp','estate/ranch-palm.webp'])
  const unavailable=plan({owned:owned(0,2),equipped:[0,1]})
  assert.deepEqual(unavailable.places.slice(0,3).map(p=>p.access),['equipped','held','locked'])
  assert.deepEqual(unavailable.layers,[])
  assert.equal(unavailable.places.some(p=>p.current),false)
})

test('extra farm types reuse scene art without taking over existing hit areas',()=>{
  const types=[{id:3,name:'Volcano',region:2,x:1080,y:244},{id:4,name:'Cove',region:1,x:584,y:525}]
  const {places}=plan({owned:owned(0,3),equipped:[0,3],active:3,types})
  const extra=places.filter(p=>p.extra)
  assert.equal(extra.length,2)
  assert.equal(extra[0].label,'Volcano')
  assert.equal(extra[0].current,true)
  assert.equal(extra[0].layers[1],'estate/ranch-snowpine.webp')
  assert.equal(places.find(p=>p.id==='highlands').access,'locked')
  assert.equal(extra[1].access,'locked')
  assert.equal(atlasHit(1080,244,0,places),'farm-3')
  assert.equal(atlasHit(584,525,0,places),'market')
  for(const p of places)assert.equal(atlasHit(p.x,p.y,0,places),p.id)
})

test('copy ownership is verified for each unique key, even before a stale map closes',()=>{
  const input=roster({owned:[{id:1,quantity:2,tokens:[1,stride+1]}],equipped:[1,stride+1,stride+1,-1,2*stride+1,'1',null,0,2]})
  const farms=rosterFarms(input)
  assert.deepEqual(farms.map(f=>f.equipped),[[],[1,stride+1],[]])
  input.owned[0].quantity--
  input.owned[0].tokens.pop()
  assert.deepEqual(rosterFarms(input)[1].equipped,[1])
})

function mount(t,patch={}){
  const old=globalThis.document
  t.after(()=>{globalThis.document=old})
  const element=tag=>({
    tag,style:{setProperty(){}},dataset:{},children:[],
    append(...nodes){this.children.push(...nodes)},
    setAttribute(k,v){this[k]=String(v)},
    replaceChildren(){this.children=[]},
    focus(){this.onfocus?.()},
    click(){this.onclick({detail:0})}
  })
  globalThis.document={createElement:element}
  const farmRoster=roster(patch)
  const calls=[]
  const ctx={state:{farmRoster,playing:true},sceneKind:'farm'}
  for(const fn of ['open','visitFarm','equipFarm','replaceFarm','removeFarm','travel','houseFarm','detachHouse'])
    ctx[fn]=(...args)=>calls.push([fn,...args])
  const host=element('div')
  renderAtlas(host,ctx)
  const [map]=host.children,footer=host.children.at(-1)
  const more=host.children.find(el=>el.className==='atlas-rest')
  const pin=id=>map.children.find(p=>p.dataset.place===id)
  const buttons=footer.children.filter(p=>p.tag==='button')
  const copy=footer.children.find(p=>p.tag==='select')
  function bagElements(){
    const panel=element('div')
    renderFarmBag(panel,ctx)
    const flatten=e=>[e,...e.children.flatMap(flatten)]
    return flatten(panel)
  }
  const bag=()=>bagElements().filter(p=>p.tag==='button')
  return {ctx,farmRoster,pin,buttons,copy,calls,bag,more,bagElements}
}

test('new collections beyond the clearings remain reachable by name',t=>{
  const types=Array.from({length:45},(_,id)=>({id,region:1,name:'Field '+id}))
  const patch={types,equipped:[44],active:44,owned:owned(44)}
  const {places,unplaced}=plan(patch)
  for(const p of places.filter(p=>p.access))assert.deepEqual(farmPoint(p.farmId),[p.x,p.y])
  assert.equal(unplaced.at(-1).current,true)
  assert.equal(places.filter(p=>p.access).length+unplaced.length,types.length)
  const {more,buttons,calls}=mount(t,patch)
  more.selectedIndex=more.children.length-1
  more.onchange()
  buttons[0].click()
  assert.deepEqual(calls,[['visitFarm',44,'farm']])
})

test('map changes navigation only, and never travels after a farm leaves the roster',t=>{
  const {pin,buttons,calls,farmRoster}=mount(t)
  pin('highlands').click()
  buttons[1].click()
  pin('plains').click()
  buttons[0].click()
  farmRoster.owned=owned(1,2)
  buttons[1].click()
  assert.deepEqual(calls,[['visitFarm',2,'ranch'],['visitFarm',0,'farm']])
})

test('held landmarks open their card in Wardrobe → Farms, and locked pins clear the action',t=>{
  const {pin,buttons,calls}=mount(t,{owned:owned(0,1),equipped:[1]})
  assert.match(pin('plains')['aria-description'],/Equip in Wardrobe/)
  pin('plains').onclick({detail:1,pointerType:'touch'})
  assert.equal(buttons[0].textContent,'Equip farm ›')
  assert.deepEqual(calls,[])
  buttons[0].click()
  pin('highlands').click()
  assert.ok(buttons.every(b=>b.hidden))
  buttons[0].click()
  assert.deepEqual(calls,[['open','wardrobe',{wardrobeTab:'farms',farmId:0}]])
})

test('shared landmark selects a specific copy and resets on another landmark',t=>{
  const {pin,buttons,copy,calls}=mount(t,{active:stride+1,perType:2,
    equipped:[1,stride+1,0],owned:[{id:1,quantity:2,tokens:[1,stride+1]},...owned(0)]})
  pin('coast').click()
  assert.equal(copy.hidden,false)
  assert.equal(copy.value,String(stride+1))
  buttons[0].click()
  copy.value='1'
  copy.onchange()
  buttons[1].click()
  pin('plains').click()
  assert.equal(copy.hidden,true)
  buttons[1].click()
  assert.deepEqual(calls,[['visitFarm',stride+1,'farm'],['visitFarm',1,'ranch'],['visitFarm',0,'ranch']])
})

test('Wardrobe distinguishes farm management from travel and respects slot and per-type limits',t=>{
  const {ctx,farmRoster,bag,calls}=mount(t,{owned:[{id:1,quantity:2},...owned(0,2)],equipped:[1,2]})
  ctx.lockedReason=key=>key===1?'Clear crops first':''
  const find=label=>bag().filter(b=>b.textContent===label)
  const [busy,idle]=find('Remove')
  assert.equal(busy.disabled,true)
  busy.click()
  idle.click()
  find('Farm')[1].click()
  find('Equip')[0].click()
  assert.equal(find('Equip another').length,0)
  farmRoster.perType=2
  find('Equip another')[0].click()
  farmRoster.limit=2
  assert.equal(find('Equip').length,0)
  assert.equal(find('Equip another').length,0)
  assert.deepEqual(calls,[['removeFarm',2],['visitFarm',2,'farm'],['equipFarm',0],['equipFarm',1]])
})

test('a one-slot configuration can exchange its only idle farm',t=>{
  const {ctx,bag,calls}=mount(t,{limit:1,equipped:[1],owned:owned(0,1)})
  const replacement=()=>bag().find(b=>b.textContent==='Replace selected farm')
  ctx.lockedReason=()=>'Busy'
  assert.equal(replacement(),undefined)
  ctx.lockedReason=()=>''
  replacement().click()
  assert.deepEqual(calls,[['replaceFarm',0]])
})

test('only housed estates are open and each preview uses its own house',()=>{
  const {places,layers}=plan({houses:owned(0,2),bindings:[{key:0,house:0},{key:1,house:2},{key:2,house:null}]})
  const [plains,snow,coast]=places
  assert.equal(plains.layers[0],'estate/cabin-plains.webp')
  assert.equal(coast.layers[0],'estate/tree-coast.webp')
  assert.equal(layers[0],coast.layers[0])
  assert.equal(snow.access,'unbound')
  assert.match(snow.hint,/Assign a house in Wardrobe/)
  assert.equal(snow.current,false)
})

test('one house cannot cover two farms but a second copy can',t=>{
  const {pin,buttons,calls,farmRoster}=mount(t,{houses:owned(0),equipped:[0,1],
    bindings:[{key:0,house:0},{key:1,house:0}]})
  pin('coast').click()
  assert.equal(buttons[0].textContent,'Assign house ›')
  assert.equal(buttons[1].hidden,true)
  buttons[0].click()
  assert.deepEqual(calls,[['open','wardrobe',{wardrobeTab:'farms',farmId:1}]])
  farmRoster.houses[0].quantity=2
  assert.deepEqual(rosterFarms(farmRoster).map(f=>f.ready),[[0],[1],[]])
})

test('a bare farm can be equipped first, even without a character or free house',t=>{
  const {bagElements,calls,ctx,farmRoster}=mount(t,{equipped:[],active:undefined,character:null,
    owned:owned(0),houses:[],bindings:[]})
  ctx.state.playing=false
  const button=name=>bagElements().find(el=>el.tag==='button'&&el.textContent===name)
  button('Equip farm').click()
  assert.deepEqual(calls,[['equipFarm',0]])
  farmRoster.equipped.push(0)
  farmRoster.bindings.push({key:0,house:null})
  assert.equal(button('Farm'),undefined)
  assert.equal(button('Assign house'),undefined)
  assert.ok(bagElements().some(el=>el.textContent?.includes('No house available')))
  farmRoster.houses.push({id:2,quantity:1})
  button('Assign house').click()
  assert.deepEqual(calls.at(-1),['houseFarm',0,2])
})

test('Wardrobe shows unassigned houses even without a farm and lists only spare copies',t=>{
  const {ctx,farmRoster,bagElements}=mount(t,{equipped:[],active:undefined,owned:[],houses:[],bindings:[]})
  ctx.rows=[{collection:'Houses',id:'2',name:'Treehouse',image:'tree.webp'}]
  assert.ok(bagElements().some(el=>el.textContent==='No farms owned.'))
  farmRoster.houses.push({id:2,design:2,quantity:1},{id:1,quantity:2})
  let cards=bagElements()
  assert.equal(cards.find(el=>el.tag==='details').open,true)
  assert.ok(cards.some(el=>el.textContent==='Available houses · 3'))
  assert.ok(cards.some(el=>el.textContent==='Treehouse #2'))
  assert.ok(cards.some(el=>el.src==='tree.webp'))
  assert.ok(cards.some(el=>el.textContent==='×2'))
  Object.assign(farmRoster,{equipped:[0,1],active:0,owned:owned(0,1),bindings:[{key:0,house:2},{key:1,house:1}]})
  cards=bagElements()
  assert.ok(cards.some(el=>el.textContent==='Available houses · 1'))
  assert.equal(cards.filter(el=>el.textContent==='Treehouse #2').length,1)
  assert.equal(cards.filter(el=>el.className==='tile').length,1)
  farmRoster.houses[1].quantity=1
  assert.ok(!bagElements().some(el=>el.textContent?.startsWith('Available houses')))
})

test('Wardrobe only offers available copies, can equip the pair or change one house',t=>{
  const {bagElements,calls,ctx}=mount(t,{equipped:[0],active:0,owned:owned(0,1),
    houses:owned(0,1,2),bindings:[{key:0,house:0}]})
  ctx.state.playing=true
  const entries=bagElements()
  const select=entries.filter(e=>e.tag==='select')
  assert.equal(select.length,2)
  for(const field of select){
    assert.deepEqual(field.children.map(el=>el.value),['1','2'])
    field.value='2'
  }
  const button=name=>entries.find(el=>el.tag==='button'&&el.textContent===name)
  button('Change house').click()
  button('Equip with house').click()
  button('Unassign and leave world').click()
  assert.deepEqual(calls,[['houseFarm',0,2],['equipFarm',1,2],['detachHouse',0]])
  ctx.practice=true
  assert.ok(!bagElements().some(el=>el.textContent?.startsWith('Unassign')))
})

test('an idle farm can pass its single house to a replacement',t=>{
  const {bag,calls}=mount(t,{equipped:[0],active:0,owned:owned(0,2),houses:owned(1),bindings:[{key:0,house:1}]})
  bag().find(el=>el.textContent==='Replace selected farm').click()
  assert.deepEqual(calls,[['replaceFarm',2,1]])
})

test('losing a binding invalidates an armed shortcut without changing destination',t=>{
  const {pin,buttons,calls,farmRoster}=mount(t,{equipped:[0,stride],active:0,owned:[{id:0,quantity:2}],
    houses:owned(0,1),bindings:[{key:0,house:0},{key:stride,house:1}]})
  pin('plains').click()
  farmRoster.bindings[0].house=null
  buttons[0].click()
  assert.deepEqual(calls,[])
})

test('nonconsecutive token IDs stay exact in map, house picker and a three-farm swap',t=>{
  const active=9*stride+1,next=11*stride+1,home=2*stride+2
  const patch={limit:3,perType:1,active,equipped:[0,active,2],
    owned:[{id:0,quantity:1,tokens:[0]},{id:1,quantity:2,tokens:[active,next]},{id:2,quantity:1,tokens:[2]}],
    houses:[{id:0,design:0,quantity:1},{id:1,design:1,quantity:1},{id:home,design:2,quantity:1}],
    bindings:[{key:0,house:0},{key:active,house:home},{key:2,house:1}]}
  const ui=mount(t,patch)
  assert.equal(plan(patch).layers[0],'estate/tree-coast.webp')
  assert.deepEqual(rosterFarms({...patch,equipped:[1,active]})[1].equipped,[active])
  const controls=ui.bagElements()
  assert.ok(controls.some(x=>x.textContent==='Farm #'+next))
  const swaps=controls.filter(x=>x.textContent==='Replace farm')
  assert.equal(swaps.length,1)
  swaps[0].click()
  assert.deepEqual(ui.calls,[['replaceFarm',next,home,active]])
  ui.farmRoster.limit=2
  assert.equal(ui.bag().some(x=>x.textContent==='Replace farm'),false)
  assert.equal(ui.bag().filter(x=>x.textContent==='Remove').length,3)
  ui.ctx.practice=true
  ui.ctx.allowLastRemoval=true
  ui.farmRoster.equipped=[active]
  assert.ok(ui.bag().some(x=>x.textContent==='Remove'&&!x.disabled))
  assert.ok(ui.bag().some(x=>x.textContent.startsWith('Unassign')))
})
