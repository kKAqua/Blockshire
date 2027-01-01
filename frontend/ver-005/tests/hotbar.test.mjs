import test from 'node:test'
import assert from 'node:assert/strict'
import {quickSlots,hotbarStock,walletStock,mountHotbar} from '../game/hotbar.mjs'
import {createPractice,act,planting} from '../game/practice.mjs'

function rack(uses=3n){
  return {tools:[7002,7003,7004,7005,7006].map(id=>({id,uses:id===7002?uses:0n,limit:80n,held:1n,wear:0n})),
    gearRules:{can:{uses:3},bucket:{uses:1}}}
}
const stock=(uses=3n,seeds=[])=>hotbarStock([],rack(uses),seeds,()=>0)

test('nine stable slots start empty-handed, select tools and wrap both ways',()=>{
  const bar=quickSlots()
  bar.sync(stock())
  assert.equal(bar.heldItem(),null)
  assert.equal(bar.slots().length,9)
  bar.select('prev')
  assert.equal(bar.active,8)
  bar.select('next')
  assert.deepEqual(bar.projection(),{hand:'can',canUses:3})
  bar.select(0)
  assert.equal(bar.heldItem(),null)
  for(const [i,hand] of ['can','emptyBucket','hoe','hammer','sickle','none'].entries()){
    bar.select(i)
    assert.equal(bar.projection().hand,hand)
  }
  for(const id of [null,9,-1,7002,'water',1.5])bar.select(id)
  assert.equal(bar.active,5)
})

test('partial watering wear is visible even on the first use',()=>{
  const kit=rack(2n),can=kit.tools[0]
  can.limit=100n
  const life=()=>hotbarStock([],kit,[],()=>0).get(7002).life
  assert.equal(life(),100)
  can.wear=9500n
  assert.equal(life(),99.05)
  can.wear=999999n
  assert.equal(life(),0.0001)
})

test('wallet sync never equips an item just received, lost or replaced',()=>{
  const bar=quickSlots(),kit=rack()
  const state={...kit,items:[2n,0n],journey:{garden:{stock:[1n,0n,88n,97n]}}}
  const sync=()=>bar.sync(walletStock([],state))
  kit.tools[0].held=0n
  sync()
  assert.deepEqual(bar.slots().map(i=>i?.id),[undefined,7003,7004,7005,7006,3000,7000,4000,4001])
  bar.select(0)
  kit.tools[0].held=1n
  sync()
  assert.equal(bar.active,-1)
  bar.select(0)
  kit.tools[0].uses=0n
  sync()
  assert.equal(bar.projection().hand,'emptyCan')
  kit.tools[0].uses=2n
  kit.tools[0].wear=400000n
  sync()
  assert.equal(bar.projection().canUses,2)
  assert.equal(bar.slots()[0].life,50)
  kit.tools[0].held=0n
  sync()
  assert.equal(bar.heldItem(),null)
  bar.select(5)
  state.journey.garden.stock=[0n,1n,88n,97n]
  sync()
  assert.equal(bar.slots()[5].id,3001)
  assert.equal(bar.active,-1)
})

test('the held item is exact across crops, tools, vouchers and food and clears on depletion',()=>{
  const bar=quickSlots(),kit=rack(),goods=Array(22).fill(0n)
  const state={...kit,goods,items:[1n,2n],beer:{units:1n},journey:{garden:{stock:Array(32).fill(0n)}}}
  state.journey.garden.stock[16+4]=3n
  goods[2]=goods[12]=1n
  kit.tools[1].uses=1n
  bar.sync(walletStock([],state))
  for(const [id,hand] of [[7003,'bucket'],[7005,'hammer'],[7000,'fertilizer'],[7001,'feed'],
    [5002,'voucher'],[6100,'other'],[6001,'other'],[4004,'crop']]){
    const slot=id===7003?1:id===7005?3:8
    assert.equal(bar.pin(id,slot),true)
    assert.equal(bar.heldItem(),id)
    assert.equal(bar.projection().hand,hand)
  }
  state.journey.garden.stock[16+4]=0n
  bar.sync(walletStock([],state))
  assert.equal(bar.heldItem(),null)
  assert.equal(bar.active,-1)
  assert.equal(bar.pin(5001,8),false)
})

test('the bag swaps hotbar assignments without duplicating or spending items',()=>{
  const bar=quickSlots(),seeds=[1n,2n,3n,4n,5n]
  bar.sync(stock(3n,seeds))
  assert.equal(bar.pin(7002,4),true)
  assert.equal(bar.slots()[0].id,7006)
  assert.equal(bar.heldItem(),7002)
  assert.equal(bar.pin(3004,4),false)
  assert.equal(bar.pin(3004,7),true)
  assert.equal(bar.pin(3999,6),false)
  assert.equal(bar.pin(3004,9),false)
  bar.sync(stock(3n,seeds))
  assert.equal(bar.heldItem(),3004)
  assert.equal(new Set(bar.slots().map(s=>s.id)).size,9)
  assert.equal(bar.slots()[7].count,'5')
  assert.deepEqual(seeds,[1n,2n,3n,4n,5n])
})

test('free plantings and water charges reflect the practice state after each action',()=>{
  const s=createPractice(),bar=quickSlots()
  const sync=()=>bar.sync(hotbarStock([],rack(BigInt(s.can)),s.seeds,i=>s.crops.some(c=>c.crop===i)?planting(s,i).free:0))
  act(s,'claim')
  act(s,'fillCan')
  sync()
  const n=planting(s,0).free
  assert.equal(bar.slots()[5].starter,true)
  assert.equal(bar.slots()[5].count,String(n))
  act(s,'plant',0,0)
  bar.select(0)
  act(s,'water',0)
  sync()
  assert.equal(bar.projection().canUses,s.can)
  assert.equal(bar.slots()[5].count,String(n-1))
})

test('click, wheel and keyboard change only selection, respect modal focus and detach cleanly',t=>{
  class Element extends EventTarget{
    children=[];dataset={};style={};attrs={}
    append(x){this.children.push(x)}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this.attrs[k]=v}
    getAttribute(k){return this.attrs[k]??null}
    get firstElementChild(){return this.children[0]}
  }
  const before=globalThis.document
  t.after(()=>{globalThis.document=before})
  globalThis.document=Object.assign(new EventTarget(),{createElement:()=>new Element()})
  const host=new Element(),calls=[]
  let enabled=true,focus=0
  const bar=mountHotbar(host,{enabled:()=>enabled,changed:h=>calls.push(h.hand),focus:()=>focus++})
  const press=code=>document.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code}))
  bar.update(stock())
  const [can,bucket]=host.children
  can.onclick()
  assert.equal(focus,1)
  assert.equal(can.attrs['aria-pressed'],'true')
  host.dispatchEvent(Object.assign(new Event('wheel',{cancelable:true}),{deltaY:100}))
  assert.equal(bucket.attrs['aria-pressed'],'true')
  press('Digit3')
  enabled=false
  press('Digit4')
  bar.onSlot(4)
  assert.equal(bar.heldItem(),7004)
  enabled=true
  press('Numpad5')
  bar.update(null)
  press('Digit1')
  bar.destroy()
  press('Digit1')
  assert.equal(host.children.length,0)
  assert.deepEqual(calls,['can','emptyBucket','hoe','sickle'])
})

test('catalog voucher shortcuts preserve uint64 identity and release on redemption',()=>{
  const ids=[9007199254740992n,9007199254740993n]
  const rows=ids.map(id=>({collection:'Farm',kind:12,base:5000,id:String(id),name:'Chicken '+id}))
  const state={...rack(),styleStock:Object.fromEntries(ids.map(id=>['Farm:'+id,1n])),
    items:[0n,0n],journey:{garden:{stock:Array(32).fill(0n)}}}
  const bar=quickSlots()
  bar.sync(walletStock(rows,state))
  for(const id of ids){
    assert.ok(bar.pin(id,8))
    assert.equal(bar.heldItem(),id)
    assert.equal(bar.projection().hand,'voucher')
  }
  state.styleStock['Farm:'+ids[1]]=0n
  bar.sync(walletStock(rows,state))
  assert.equal(bar.heldItem(),null)
})
