import test from 'node:test'
import assert from 'node:assert/strict'
import {firstEquip,isFirstEquipBatch,starterKit,isStarterBatch,sameKit} from '../game/first-equip.mjs'
import {playerAction,validPlan} from '../game/actions.mjs'

const wardrobe={target:'Apparel',method:'claim',args:[12n]}
const equip={target:'Homestead',method:'equip',args:[0,12n]}
const farmId=5n,houseId=3n
const pair={target:'FarmRoster',method:'addWithHouse',args:[farmId,houseId]}
const claim=pool=>({target:'Genesis',method:'claim',args:[pool]})
function fresh(){
  const draws=[12n,0n,1n].map((tokenId,pool)=>({
    pool,state:4,tokenId,held:[tokenId],request:BigInt(1+pool),bundled:true
  }))
  Object.assign(draws[1],{mintedToken:houseId,tokens:[0n,houseId],designs:{0:0n,3:0n}})
  Object.assign(draws[2],{mintedToken:farmId,tokens:[1n,farmId],designs:{0:0n,1:1n,2:2n,5:1n}})
  const wardrobe={characters:[{id:12n,hero:12,issued:false}]}
  return {active:true,journey:{draws,wardrobe},farmRoster:{equipped:[],bindings:[],character:null}}
}

test('empty slots use the exact serialized copies and one paired farm call',()=>{
  const state=fresh(),before=structuredClone(state)
  const plan=firstEquip(state)
  assert.equal(plan.title,'Equip all')
  assert.deepEqual(plan.steps,[wardrobe,equip,pair])
  assert.ok(isFirstEquipBatch(plan.steps))
  assert.ok(plan.steps.every(step=>playerAction({Apparel:'apparel',FarmRoster:'roster'},step)))
  assert.deepEqual(state,before)
  state.journey.wardrobe.characters[0].issued=true
  assert.deepEqual(firstEquip(state).steps,[equip,pair])
})

test('already playing as #12 with house #0 and farm #1 needs only the unissued original outfit',()=>{
  const state=fresh(), [c,h,f]=state.journey.draws
  state.playing=true
  c.equipped=12n
  Object.assign(h,{equipped:0n,equippedToken:0n,mintedToken:0n,tokens:[0n]})
  Object.assign(f,{equipped:1n,equippedToken:1n,mintedToken:1n,tokens:[1n]})
  state.farmRoster={active:1,character:12,equipped:[1],bindings:[{key:1,house:0}]}
  assert.deepEqual(firstEquip(state).steps,[wardrobe])
  state.journey.wardrobe.characters[0].issued=true
  assert.equal(firstEquip(state),null)
  Object.assign(state.journey.wardrobe.characters[0],{outfit:0,revision:4n})
  assert.equal(firstEquip(state),null)
  Object.assign(state.journey.wardrobe.characters[0],{issued:false,hero:10})
  assert.equal(firstEquip(state),null)
})

test('complete a partial bundle without replacing or moving gear',()=>{
  const state=fresh(), [c,h,f]=state.journey.draws
  c.equipped=12n
  f.equipped=1n
  f.equippedToken=farmId
  const key=Number(farmId)
  state.farmRoster={active:key,character:12,equipped:[key],bindings:[{key,house:null}]}
  assert.deepEqual(firstEquip(state).steps,[wardrobe,{...pair,method:'changeHouse'}])
  state.farmRoster.bindings[0].house=0
  assert.deepEqual(firstEquip(state).steps,[wardrobe])
  state.farmRoster.bindings[0].house=null
  state.farmRoster.bindings.push({key:1,house:Number(houseId)})
  assert.deepEqual(firstEquip(state).steps,[wardrobe])
  state.farmRoster.bindings.pop()
  h.tokens=[0n]
  assert.deepEqual(firstEquip(state).steps,[wardrobe])
  h.tokens=[houseId]
  c.equipped=4n
  f.equippedToken=1n
  assert.equal(firstEquip(state),null)
})

test('zero ids work, and no unowned or pending card gets an equip call',()=>{
  const state=fresh(),[c,h,f]=state.journey.draws
  c.tokenId=0n
  c.held=[0n]
  h.mintedToken=0n
  f.tokenId=0n
  f.held=[0n]
  f.mintedToken=0n
  f.tokens=[0n]
  assert.deepEqual(firstEquip(state).steps,[{...equip,args:[0,0n]},{...pair,args:[0n,0n]}])
  h.transferred=true
  c.held=[]
  assert.equal(firstEquip(state),null)
  c.held=[0n]
  f.state=2
  assert.equal(firstEquip(state),null)
  assert.equal(firstEquip({active:false}),null)
})

test('reserved cards are claimed in dependency order without guessing token serials',()=>{
  const state=fresh()
  for(const e of state.journey.draws)e.state=3
  assert.deepEqual(firstEquip(state).steps,[claim(0),claim(2),claim(1)])
  state.journey.draws[0].state=4
  assert.deepEqual(firstEquip(state).steps,[wardrobe,claim(2),claim(1)])
})

test('batch exception rejects arbitrary calls, duplicate claims, wrong ids, approvals and reconfiguration',()=>{
  for(const valid of [[wardrobe,equip,pair],[wardrobe,equip],[equip,pair],[wardrobe,pair],
    [claim(0),claim(2),claim(1)],[wardrobe,claim(2),claim(1)],[claim(0),claim(1)]])
    assert.equal(isFirstEquipBatch(valid),true)
  for(const bad of [null,[],[wardrobe],[pair,equip],[wardrobe,pair,pair],[wardrobe,{...equip,args:[0,0n]}],
    [wardrobe,{...equip,method:'unequip'}],[wardrobe,{...pair,method:'replaceWithHouse'}],
    [wardrobe,{...pair,args:[1n,2n,3n]}],[equip,{...pair,args:[1n,2n**53n]}],
    [{...wardrobe,method:'save'},pair],[{...wardrobe,target:'Furniture'},equip],
    [{...wardrobe,args:[13n]},pair],[{...wardrobe,farmKey:0},pair],
    [{target:'Seed',method:'approve',args:['x',1n]},equip],[claim(0),claim(0)],
    [claim(1),claim(2)],[wardrobe,claim(0)],[claim(2),pair],[null,pair]])
    assert.equal(isFirstEquipBatch(bad),false)
})

const addresses={Apparel:'closet',Furniture:'furniture',Workshop:'workshop',FarmRoster:'roster',Homestead:'home',Seed:'seed'}
const furnishings=id=>({target:'Furniture',method:'claim',args:[id]})
const tool=id=>({target:'Workshop',method:'claimToolAt',args:[2n,id]})
const toolIds=[7002,7003,7004,7005,7006]
function starterState(){
  const state=fresh()
  const [c,h,f]=state.journey.draws
  c.equipped=12n
  Object.assign(h,{equipped:0n,equippedToken:0n,mintedToken:0n,tokens:[0n]})
  Object.assign(f,{equipped:1n,equippedToken:1n,mintedToken:1n,tokens:[1n]})
  state.journey.unclaimedFurniture=[0]
  state.farmRoster={active:1,character:12,equipped:[1],bindings:[{key:1,house:0}]}
  state.mint=false
  state.playing=true
  state.npcs=[{id:2n,enabled:true,categories:65535n,actions:1n}]
  state.tools=toolIds.map(id=>({id,claimed:false,held:0n}))
  return state
}

test('the current smart wallet can collect original clothes, bed and wardrobe, and five tools in one plan',()=>{
  const state=starterState(), before=structuredClone(state)
  const {steps}=starterKit(state)
  assert.deepEqual(steps,[wardrobe,furnishings(0n),...toolIds.map(tool)])
  assert.equal(isStarterBatch(steps),true)
  assert.equal(validPlan(addresses,steps),true)
  assert.deepEqual(state,before)
  state.journey.wardrobe.characters[0].issued=true
  state.journey.unclaimedFurniture=[]
  for(const t of state.tools)t.claimed=true
  assert.equal(starterKit(state),null)
})

test('fill missing slots before claiming untouched furnishings and free tools in serial order',()=>{
  const state=fresh()
  const {npcs,tools}=starterState()
  Object.assign(state,{mint:false,npcs,tools})
  state.journey.unclaimedFurniture=[0,Number(houseId)]
  const expected=[wardrobe,equip,pair,furnishings(houseId),...toolIds.map(tool)]
  assert.deepEqual(starterKit(state).steps,expected)
  assert.ok(isStarterBatch(expected))
  assert.ok(validPlan(addresses,expected))
})

test('an interrupted claim only offers remaining eligible items, never paid replacements',()=>{
  const state=starterState()
  state.journey.wardrobe.characters[0].issued=true
  state.tools[0].claimed=true
  state.tools[3].claimed=true
  state.tools.reverse()
  const expected=[furnishings(0n),tool(7003),tool(7004),tool(7006)]
  assert.deepEqual(starterKit(state).steps,expected)
  assert.ok(isStarterBatch(expected))
  assert.ok(validPlan(addresses,expected))
  state.journey.unclaimedFurniture=[]
  assert.deepEqual(starterKit(state).steps,expected.slice(1))
  state.mint=true
  assert.equal(starterKit(state),null)
})

test('starter kit requires current claim rights, an enabled service and affirmative unclaimed status',()=>{
  for(const update of [
    s=>{s.npcs[0].enabled=false},
    s=>{s.npcs[0].categories=0n},
    s=>{s.npcs[0].actions=0n},
    s=>{s.tools=[]},
    s=>{s.tools.forEach(t=>delete t.claimed)},
    s=>{delete s.tools},
    s=>{delete s.npcs},
  ]){
    const state=starterState()
    update(state)
    assert.deepEqual(starterKit(state).steps,[wardrobe,furnishings(0n)])
  }
  const state=starterState()
  state.journey.draws[0].held=[]
  const house=state.journey.draws[1]
  house.transferred=true
  house.tokens=[houseId]
  state.journey.unclaimedFurniture=[0,Number(houseId)]
  const steps=starterKit(state)?.steps??[]
  assert.equal(steps.some(s=>s.target==='Apparel'||s.target==='Furniture'),false)
  assert.equal(starterKit(null),null)
  assert.equal(starterKit({active:true,journey:{}}),null)
  assert.equal(starterKit({active:false}),null)
})

test('starter exceptions cannot duplicate, reorder, buy, authorize spending or redirect equipment',()=>{
  const room=furnishings(0n),can=tool(7002),bucket=tool(7003)
  for(const steps of [
    [wardrobe,wardrobe,room],[room,room,can],[room,can,can],[room,bucket,can],
    [room,can,{...bucket,args:[2n,7007]}],[room,{...can,args:[2n,7002,1n]}],
    [room,{...can,method:'buyToolAt',args:[2n,7002,1n,1n]}],
    [room,{target:'Seed',method:'approve',args:[addresses.Workshop,1n]},can],
    [room,{...wardrobe,method:'buy',args:[1n,1n]}],[room,wardrobe],
    [wardrobe,pair,furnishings(0n),bucket],
    [wardrobe,{...room,args:[2n**53n]},bucket]
  ]){
    assert.equal(isStarterBatch(steps),false)
    assert.equal(validPlan(addresses,steps),false)
  }
})

test('starter eligibility is rechecked across pending draws and changed tool rights',()=>{
  const state=starterState()
  const reviewed=structuredClone(starterKit(state).steps)
  assert.equal(sameKit(state,reviewed),true)
  assert.equal(sameKit(state,reviewed.slice(1)),false)
  state.npcs[0].categories&=~(1n<<12n)
  assert.equal(sameKit(state,reviewed),false)
  assert.deepEqual(starterKit(state).steps,[wardrobe,furnishings(0n),tool(7002),tool(7004),tool(7005),tool(7006)])
  state.journey.draws[1].state=3
  assert.deepEqual(starterKit(state).steps,[wardrobe,claim(1)])
  state.journey.draws[1].state=2
  assert.equal(starterKit(state),null)
  assert.equal(sameKit(state,reviewed),false)
})
import {redrawKit,repeatTrio,isRedrawBatch,verifyRedraw} from '../game/first-equip.mjs'
function owner(){
  const s=starterState()
  s.journey.adminSupply=[12n,0n,0n]
  s.journey.adminStock=[12n,12n,12n]
  return s
}
const again=pool=>({target:'Genesis',method:'requestAdminDraw',args:[pool]})
test('one atomic owner draw requests only character, house and farm in order',()=>{
  const s=owner(),plan=redrawKit(s)
  const expected=[0,1,2].map(again)
  assert.deepEqual(plan.steps,expected)
  assert.match(plan.notice,/equipment stays unchanged/)
  assert.ok(isRedrawBatch(expected))
  assert.ok(validPlan(addresses,expected))
  assert.ok(sameKit(s,expected,true))
  assert.equal(sameKit(s,expected),false)
  s.tools[0].claimed=true
  assert.ok(sameKit(s,expected,true))
  const routed={...again(0),farmKey:0}
  assert.ok(!playerAction(addresses,routed))
  assert.ok(!validPlan(addresses,[routed]))
  assert.ok(!validPlan(addresses,[{target:'Genesis',method:'requestAdminBundle',args:[]}]))
  for(const bad of [[again(1),again(0),again(2)], [again(0),again(1),again(1)], expected.slice(1),
     [routed,again(1),again(2)], [...expected,again(1)], [equip,...expected],
     [wardrobe,...expected],[furnishings(0n),...expected],[tool(7002),...expected],
     [claim(0),...expected],[...expected,pair],[{target:'Seed',method:'approve',args:['x',1n]},...expected]]){
    assert.ok(!isRedrawBatch(bad))
    assert.ok(!validPlan(addresses,bad))
  }
  assert.ok(!isRedrawBatch([again(0),,again(2)]))
})
test('a fresh review is mandatory if owner, eligibility, previous draws, or supply change',async()=>{
  const s=owner(),plan=redrawKit(s)
  const p={send:async()=>100},c={Genesis:{owner:async()=>'owner',active:async()=>true,requestOf:async(_,i)=>BigInt(i+1),
    status:async()=>4n},RoundPolicy:{paused:async()=>false},PaidDraw:{starterLeft:async()=>12n}}
  await verifyRedraw(c,'owner',p,plan)
  await assert.rejects(verifyRedraw(c,'other',p,plan))
  c.Genesis.requestOf=async()=>5n
  await assert.rejects(verifyRedraw(c,'owner',p,plan))
  for(const change of [x=>x.mint=true,x=>x.journey.adminStock[1]=0n,x=>delete x.journey.adminSupply,
    x=>x.journey.draws[2].state=2,x=>x.journey.draws[1].state=3]){
    const t=owner()
    change(t)
    assert.equal(redrawKit(t),null)
  }
})
function returned(){
  const s=owner()
  for(const d of s.journey.draws){d.request+=3n;d.bundled=false}
  Object.assign(s.farmRoster,{limit:3,perType:1,equipped:[2],active:2,bindings:[{key:2,house:0}]})
  const [c,h,f]=s.journey.draws
  c.equipped=11n
  h.mintedToken=houseId;h.tokens.push(houseId)
  f.mintedToken=farmId;f.tokens.push(farmId)
  s.journey.unclaimedFurniture=[Number(houseId)]
  for(const t of s.tools)t.claimed=true
  return s
}
test('a complete administrator repeat never proposes a new character, house or farm',()=>{
  const s=returned(),before=structuredClone(s)
  assert.ok(repeatTrio(s.journey.draws))
  assert.equal(firstEquip(s),null)
  assert.equal(starterKit(s),null)
  assert.ok(!sameKit(s,[wardrobe,equip,pair,furnishings(houseId)]))
  assert.deepEqual(s,before)
  s.journey.draws[2].request++
  assert.equal(repeatTrio(s.journey.draws),false)
  assert.equal(starterKit(s),null)
})
test('any owner repeat skips starter grants and leaves even empty slots for manual selection',()=>{
  for(const pool of [0,1,2]){
    const s=fresh()
    const {npcs,tools,journey}=owner()
    Object.assign(s,{mint:false,npcs,tools})
    Object.assign(s.journey,{adminSupply:journey.adminSupply,unclaimedFurniture:[Number(houseId)]})
    assert.deepEqual(starterKit(s).steps,[wardrobe,equip,pair,furnishings(houseId),...toolIds.map(tool)])
    const d=s.journey.draws[pool]
    Object.assign(d,{bundled:false,request:99n})
    assert.equal(firstEquip(s),null)
    assert.equal(starterKit(s),null)
    d.state=3
    assert.deepEqual(starterKit(s).steps,[claim(pool)])
    assert.ok(sameKit(s,[claim(pool)]))
    d.state=4
    assert.equal(sameKit(s,[claim(pool)]),false)
    delete s.journey.adminSupply
    assert.deepEqual(firstEquip(s).steps,[wardrobe,equip,pair])
  }
})
test('pending administrator awards only claim reserved cards and never append equipment',()=>{
  const s=returned()
  for(const d of s.journey.draws)d.state=3
  const claims=[claim(0),claim(2),claim(1)]
  assert.deepEqual(starterKit(s).steps,claims)
  assert.ok(validPlan(addresses,claims))
  s.journey.draws[0].state=4
  assert.deepEqual(starterKit(s).steps,claims.slice(1))
  s.journey.draws[1].bundled=true
  assert.deepEqual(starterKit(s).steps,[claim(2)])
})
test('a duplicate farm type requires a separate manual replacement',()=>{
  const s=returned()
  Object.assign(s.farmRoster,{equipped:[1,2],bindings:[{key:1,house:1},{key:2,house:0}]})
  assert.equal(starterKit(s),null)
  const replace={target:'FarmRoster',method:'replaceWithHouse',args:[1n,farmId,houseId]}
  assert.ok(validPlan(addresses,[replace]))
  for(const plan of [[wardrobe,equip,replace,furnishings(houseId)],[equip,replace],[replace,tool(7002)]]){
    assert.ok(!isStarterBatch(plan))
    assert.ok(!validPlan(addresses,plan))
    assert.ok(!sameKit(s,plan))
  }
})
