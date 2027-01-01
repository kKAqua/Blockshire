import test from 'node:test'
import assert from 'node:assert/strict'
import {shopItems,listing,practicePurchase,practiceOffer,purchasePlan,orderable} from '../game/boutique-catalog.mjs'
import {validPlan} from '../game/actions.mjs'
import {createMarket,advance} from '../game/monetary.mjs'
import {outfits,headwear,paintLook,initialLook} from '../game/wardrobe-art.mjs'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const goods=shopItems(outfits,headwear),a={Seed:'coin',Furniture:'shop',Apparel:'clothes',Marketplace:'other'}
const fixture=goods.find(r=>r.id===1002)
const unit=10n**18n
const at={blockTag:127}

test('the clothing and furniture shops use disjoint authored IDs and positive whole SEED',()=>{
  assert.equal(goods.filter(item=>item.id<1000).length,16)
  assert.equal(new Set(goods.map(r=>r.id)).size,goods.length)
  for(const item of goods){
    assert(item.name&&item.kind)
    if(item.id>1000)assert(item.art)
    assert(item.price>0&&Number.isSafeInteger(item.price))
  }
  assert(fixture)
})

test('the wallet checks listing, funds and allowance together, then rechecks the reviewed purchase',async()=>{
  let terms=[36n,20n,0n,true],allowance=0n,balance=100n*unit
  const session={account:'player',a,provider:{getBlockNumber:()=>at.blockTag},c:{
    Furniture:{listings:(id,pin)=>{assert.equal(id,1002n);assert.deepEqual(pin,at);return terms}},
    Seed:{
      balanceOf:(wallet,pin)=>{assert.equal(wallet,'player');assert.deepEqual(pin,at);return balance},
      allowance:(wallet,spender,pin)=>{
        assert.equal(wallet,'player');assert.equal(spender,'shop');assert.deepEqual(pin,at)
        return allowance
      }
    }
  }}
  const offer=listing(terms)
  const quote=()=>purchasePlan(session,fixture,offer)
  const {steps,validate}=await quote()
  assert.deepEqual(steps,[{target:'Seed',method:'approve',args:['shop',36n*unit]},
    {target:'Furniture',method:'buy',args:[1002n,36n]}])
  assert(validPlan(a,steps))
  await validate()
  allowance=36n*unit
  await assert.rejects(validate,/changed/)
  assert.equal((await quote()).steps.length,1)
  balance=35n*unit
  await assert.rejects(quote,/enough/)
  balance=100n*unit
  for(const bad of [[37n,20n,0n,true],[36n,20n,20n,true],[36n,20n,0n,false]]){
    terms=bad
    await assert.rejects(quote,/changed/)
  }
})

test('no naked approvals, unreviewed quantities, administrator methods or cross-contract purchases',()=>{
  const [grant,buy]=[{target:'Seed',method:'approve',args:['shop',36n*unit]},
    {target:'Furniture',method:'buy',args:[1002n,36n]}]
  for(const args of [[0n,36n],[106n,36n],[1000n,36n],[1256n,36n],[1n,0n],[1n,240001n],[1n,36n,2n]])assert(!validPlan(a,[{...buy,args}]))
  for(const plan of [[grant],[grant,grant,buy],[buy,buy],[buy,grant],[{...grant,args:['other',36n*unit]},buy],
    [{...grant,args:['shop',37n*unit]},buy],[{...buy,method:'configure'}]])assert(!validPlan(a,plan))
  assert(validPlan(a,[buy]))
  assert(!validPlan({...a,Furniture:null},[buy]))
})

test('arrangement checks house, bound inventory, per-house room ranges and packet widths',()=>{
  const designs={0:0n,1:1n,2:2n,23:2n}
  const arrange=(house,props,revision=1n)=>validPlan(a,[{target:'Furniture',method:'arrange',args:[house,props,revision]}],undefined,designs)
  assert(!arrange(0n,[],0n))
  assert(arrange(23n,[0x98000021,0x98000002]))
  assert(!arrange(23n,[0x80000021]))
  assert(arrange(0n,[]))
  assert(arrange(1n,[0x90000001n,0x90000002n,4n]))
  assert(arrange(2n,[0x98000001,0x98000002,0x20000002]))
  assert(arrange(0n,[0x80000003,0x80000001,0x80000001]))
  for(const props of [[0],[3<<27|1],[0x80000000],[1<<18|768<<8|1],[-1],[1n<<32n],Array(65).fill(1)])
    assert(!arrange(0n,props))
  assert(!arrange(3n,[1]))
})

test('practice holds separate inventory and sale counts, honors live editor changes and never writes the listing',()=>{
  const v={price:24,sold:0,cap:1,active:true}
  const demo={state:{seed:80,market:createMarket(null,0)},bridge:{read:()=>v},wardrobe:{acquire(id){assert.equal(id,1)}}}
  const offer=practiceOffer(demo,fixture)
  practicePurchase(demo,fixture,offer)
  assert.equal(demo.state.furniture[2],1)
  assert.equal(demo.state.seed,56)
  assert.equal(v.sold,0)
  assert(!orderable(practiceOffer(demo,fixture)))
  assert.throws(()=>practicePurchase(demo,fixture,offer))
  v.active=false
  assert.throws(()=>practicePurchase(demo,goods[0],offer))
  v.active=true;v.price=90
  assert.throws(()=>practicePurchase(demo,goods[0],offer))
  assert.throws(()=>practicePurchase(demo,goods[0],practiceOffer(demo,goods[0])))
  assert.equal(demo.state.seed,56)
  assert.equal(demo.state.market.unallocated,24)
  v.price=24
  practicePurchase(demo,goods[0],offer)
  assert.equal(demo.state.shopReceipts,48)
  assert.equal(demo.state.market.unallocated,48)
})

test('both shops use the same UTC close as other receipts, with public overflow and no double spend',()=>{
  for(const full of [false,true]){
    const m=createMarket(null,50)
    if(!full){m.npc-=6;m.livestock-=3;m.events-=1}
    m.ops-=full?100:90
    const ops=m.ops
    const demo={state:{seed:100,market:m},wardrobe:{acquire(id){assert.equal(id,101)}},
      bridge:{read:(_,id)=>({price:id==='101'?28:72,sold:0,cap:1,active:true})}}
    for(const item of [goods.find(g=>g.id===101),fixture]){
      practicePurchase(demo,item,practiceOffer(demo,item))
    }
    assert.deepEqual([demo.state.seed,m.unallocated,m.ops,m.burned],[0,100,ops,0])
    advance(m,0,50,0,3)
    assert.equal(m.unallocated,100)
    for(const day of [51,51,52]){
      advance(m,0,day,0,0)
      assert.deepEqual([m.market,m.npc,m.livestock,m.events,m.strategy,m.ops,m.burned,m.supply,m.unallocated],
        [full?85:75,1400,400,200,1505,ops+5,5,76995,0])
    }
  }
})

test('shop honors custom weights and carries cents, failed delivery never credits the treasury',()=>{
  const m=createMarket({shares:[5000,0,0,2500,2500]},30)
  const demo={state:{seed:36.01,market:m},wardrobe:{acquire(){throw Error('Delivery failed')}}}
  const offer=practiceOffer(demo,goods[0])
  assert.throws(()=>practicePurchase(demo,goods[0],offer),/Delivery failed/)
  assert.deepEqual([demo.state.seed,demo.state.shopReceipts,m.unallocated],[36.01,undefined,0])
  demo.wardrobe.acquire=()=>{}
  m.unallocated=.01
  practicePurchase(demo,goods[0],offer)
  assert.deepEqual([demo.state.seed,m.unallocated],[.01,36.01])
  advance(m,0,31,0,0)
  assert.deepEqual([m.market,m.ops,m.burned,m.unallocated],[18,509,9,.01])
})

test('both south storefronts handle taps and have solid counters, walkable signs and clear approaches',()=>{
  const plaza=readFileSync(new URL('../game/world/plaza.js',import.meta.url),'utf8')
  const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
  const {can,route}=runInNewContext(runtime.match(/const streets=[\s\S]*?\n\}\)\(\);/)[0]+'\nstreets')
  const square=runInNewContext(plaza+'\ncreateSquare({BS:{}})',{document:{body:{}},addEventListener(){},
    makeWishingPool(){},makePlazaBin:()=>({contains:()=>false})})
  for(const [id,x] of [['tailor',892],['furnisher',1310]]){
    assert.equal(square.pick(x,1080),id)
    assert.equal(square.pick(x,1200),id)
    assert(!can(x,1200))
    assert(can(x,1265))
    assert(route(1100,880,x,1265).length>0)
  }
  assert.equal(route(1100,880,1100,1430).length,1)
})

function fittingHarness(t){
  class Node {
    children=[]
    isConnected=true
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this[k]=v}
    getContext(){
      const frame=this.pixels=[]
      return {fillRect(x,y){frame[y*32+x]=this.fillStyle}}
    }
    all(){return [this,...this.children.flatMap(c=>c.all())]}
    querySelector(selector){return this.all().find(el=>el.className===selector.slice(1))}
  }
  const host=new Node()
  globalThis.document={createElement:()=>new Node()}
  t.after(()=>{delete globalThis.document})
  return {host,view:{sheet(){host.replaceChildren();return host},active:()=>true,back(){},toast(){}},
    click:text=>host.all().find(el=>el.textContent===text).onclick(),
    card:name=>host.querySelector('.bt-grid').children.find(b=>b.children[1].textContent===name)}
}

test('the mirror layers unowned apparel over the equipped token, compares, turns and resets without a transaction',async t=>{
  const {showBoutique}=await import('../game/boutiques.mjs')
  const {host,view,click,card}=fittingHarness(t)
  const hero=7,original={...initialLook(hero),outfit:2,headwear:3,dye:0x534926}
  const token=Object.freeze({...original,id:739n,hero,issued:true})
  const journey={draws:[{equipped:739n}],hasWardrobe:false,wardrobe:{characters:[{id:7n,hero:0},token]}}
  let calls=0,offline=false
  const session={state:{journey},account:'player',provider:{getBlockNumber(){if(offline)throw Error();return 22}},
    c:{Seed:{balanceOf:()=>0n},Apparel:{balanceOfBatch:()=>goods.map(()=>0n),listings:()=>[20n,2n,0n,false]}}}
  Object.assign(view,{profile:()=>({hero}),session,sendShop:()=>{calls++}})
  const same=(gear,face='front')=>{
    const canvas=document.createElement('canvas')
    paintLook(canvas,hero,gear,face)
    assert.deepEqual(host.querySelector('.wd-sprite').pixels,canvas.pixels)
  }
  const shop=showBoutique('tailor',view)
  same(original)
  assert.equal(host.querySelector('.bt-grid').children.filter(i=>!i.hidden).length,11)
  card('Snow Robe').onclick()
  same({...original,outfit:11})
  await shop
  click('Headwear')
  assert.equal(host.querySelector('.bt-grid').children.filter(i=>!i.hidden).length,5)
  card('Golden Eggshell').onclick()
  const draft={...original,outfit:11,headwear:1}
  same(draft)
  assert(host.querySelector('.bt-buy').disabled)
  click('Original')
  same(original)
  assert(host.querySelector('.bt-buy').hidden)
  click('Try-on')
  for(const face of ['right','back','left','front']){
    host.all().find(el=>el['aria-label']==='Turn right').onclick()
    same(draft,face)
  }
  offline=true
  await click('Refresh')
  same(draft)
  assert(host.querySelector('.bt-buy').disabled)
  click('Reset')
  same(original)
  card('Halo').onclick()
  await showBoutique('tailor',view)
  same(original)
  assert.equal(calls,0)
})

test('unissued Automata can try on sold-out items, only explicit buy sends the selected quote',async t=>{
  const {showBoutique}=await import('../game/boutiques.mjs')
  const {host,view,card,click}=fittingHarness(t)
  const journey={draws:[{equipped:0n}],wardrobe:{characters:[{id:0n,hero:10,issued:false}]}}
  const sent=[]
  const session={state:{journey},account:'player',a,provider:{getBlockNumber:()=>22},
    c:{Seed:{balanceOf:()=>100n*unit,allowance:()=>100n*unit},Apparel:{balanceOfBatch:()=>goods.map(()=>0n),
      listings:id=>[20n,2n,Number(id)===4?2n:0n,true]}}}
  await showBoutique('tailor',{...view,profile:()=>({hero:10}),session,sendShop:plan=>sent.push(plan.steps)})
  card('Fairy Dress').onclick()
  assert.equal(host.querySelector('.bt-buy').textContent,'Sold out')
  assert(host.querySelector('.bt-buy').disabled)
  const canvas=document.createElement('canvas')
  paintLook(canvas,10,{outfit:4,headwear:0})
  assert.deepEqual(host.querySelector('.wd-sprite').pixels,canvas.pixels)
  click('Headwear')
  card('Halo').onclick()
  assert.equal(sent.length,0)
  await host.querySelector('.bt-buy').onclick()
  assert.deepEqual(sent,[[{target:'Apparel',method:'buy',args:[104n,20n]}]])
})

test('practice panel confirms both item types and displays the new balance and inventory',async t=>{
  const {showBoutique}=await import('../game/boutiques.mjs')
  const {practiceWardrobe}=await import('../game/wardrobe.mjs')
  const {host,view,card,click}=fittingHarness(t)
  const state={seed:200,market:createMarket(null,0)}
  const wardrobe=practiceWardrobe({rows:[]})
  const look=Object.freeze({...initialLook(0),outfit:5,headwear:0})
  Object.assign(view,{profile:()=>({hero:0,look}),shopDemo:{state,wardrobe,changed(){}}})
  await showBoutique('tailor',view)
  card('Maid Dress').onclick()
  click('Walk')
  click('Walk')
  assert.equal(state.seed,200)
  assert.equal(wardrobe.inventory[1],1)
  assert.equal(look.outfit,5)
  await host.querySelector('.bt-buy').onclick()
  assert.equal(state.seed,164)
  assert.equal(wardrobe.inventory[1],2)
  await showBoutique('furnisher',view)
  host.querySelector('.bt-grid').children[1].onclick()
  await host.querySelector('.bt-buy').onclick()
  assert.equal(state.seed,164-fixture.price)
  assert.equal(state.market.ops,500)
  assert.equal(state.market.unallocated,36+fixture.price)
  assert.equal(state.furniture[2],1)
  assert(host.all().some(el=>el.textContent?.includes('#1002')&&el.textContent.includes('Owned 1')))
})

test('an Apparel approval cannot fund Furniture and vice versa',()=>{
  for(const item of goods){
    const furniture=item.id>1000
    const target=furniture?'Furniture':'Apparel',other=furniture?'Apparel':'Furniture'
    assert.equal(item.collection,target)
    const permit=key=>({target:'Seed',method:'approve',args:[a[key],unit]})
    const buy={target,method:'buy',args:[BigInt(item.id),1n]}
    assert(validPlan(a,[permit(target),buy]))
    assert(!validPlan(a,[permit(other),buy]))
    assert(!validPlan(a,[permit(other),{...buy,target:other}]))
  }
  assert(!validPlan(a,[{target:'Apparel',method:'arrange',args:[0n,[],1n]}]))
  assert(!validPlan(a,[{target:'Furniture',method:'arrange',args:[1n,[0x80000011],1n]}],undefined,{1:1n}))
})

test('fitting room keeps catalog slot 100 and headwear slot 255 separate through preview and purchase',async t=>{
  const {showBoutique}=await import('../game/boutiques.mjs')
  const {installDesigns}=await import('../game/catalog-definitions.mjs')
  installDesigns([{kind:1,id:100,base:2,name:'Silk overalls',pixels:'0x000000e12345'},
    {kind:2,id:255,base:3,name:'New crown',pixels:'0x800001123456'}])
  t.after(()=>installDesigns([]))
  const {host,view,click,card}=fittingHarness(t)
  const original=initialLook(0),sent=[]
  const journey={draws:[{equipped:18n}],wardrobe:{characters:[{id:18n,hero:0,issued:true,...original}]}}
  const session={state:{journey},account:'player',a,provider:{getBlockNumber:()=>28},
    c:{Seed:{balanceOf:()=>100n*unit,allowance:()=>100n*unit},
      Apparel:{balanceOfBatch:(_,ids)=>ids.map(()=>0n),listings:()=>[20n,2n,0n,true]}}}
  await showBoutique('tailor',{...view,profile:()=>({hero:0}),session,sendShop:plan=>sent.push(plan.steps)})
  card('Silk overalls').onclick()
  click('Headwear')
  card('New crown').onclick()
  const sprite=host.querySelector('.wd-sprite')
  assert.match(sprite['aria-label'],/Silk overalls · New crown/)
  const canvas=document.createElement('canvas')
  paintLook(canvas,0,{...original,outfit:100,headwear:255})
  assert.deepEqual(sprite.pixels,canvas.pixels)
  assert.equal(sent.length,0)
  await host.querySelector('.bt-buy').onclick()
  click('Outfits')
  await host.querySelector('.bt-buy').onclick()
  assert.deepEqual(sent.map(([step])=>step.args),[[355n,20n],[100n,20n]])
  assert.ok(sent.every(steps=>validPlan(a,steps)))
})
