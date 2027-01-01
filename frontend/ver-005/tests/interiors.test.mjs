import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {HOMES,FURNITURE,background,bedroom,basics,pack,unpack,objects,placementWord,hasBed,isBound,bundleSummary} from '../game/furniture.mjs'
import {placement,localHomes,readInterior,arrangePlan,furnitureBag,resetRoom,claimHomePlan} from '../game/interior.mjs'
import {roomScene} from '../game/world/index.mjs'
import {validPlan} from '../game/actions.mjs'
import {PORTALS} from '../game/room-plans.mjs'

test('all 64 sprites, empty plates, walk areas, bedroom anchors and visitor isolation',()=>{
  assert.equal(FURNITURE.length,64)
  for(const p of FURNITURE)assert.ok(existsSync(new URL(p.art))&&Number.isSafeInteger(p.price)&&p.price>0)
  HOMES.forEach((names,house)=>names.forEach((name,room)=>{
    const scene={house,room,kind:'room',id:'room-'+house+'-'+room,layers:[],links:[],settings:{}}
    assert.ok(existsSync(new URL(background(name))))
    const data={house,restAvailable:true}
    const result=roomScene(scene,data),guest=roomScene(scene,{...data,visiting:true})
    const expected=room===bedroom(house)
    assert.equal(result.interior.props.length,expected?2:0)
    assert.deepEqual(guest.interior.props,result.interior.props)
    assert.equal(guest.links.length,0)
    assert.equal(roomScene(scene,{...data,decor:[]}).layers.length,0)
    if(expected){
      const pieces=objects(basics(house),house)
      for(const p of pieces)assert.equal(placement(name,p,pieces),'',name+' '+p.name)
      const hot=result.layers.find(p=>p.name==='Dressing Room')
      assert.equal(hot.x,65.5+pieces[1].x*470/512)
      assert.ok(result.layers.some(p=>p.name==='Use bed'))
      for(const [x,y] of PORTALS[name])assert.ok(placement(name,{...pieces[1],x,y},[]))
      assert.ok(placement(name,{...pieces[0]},pieces))
      assert.deepEqual(resetRoom(house,room,[]),basics(house))
    }
  }))
})

test('position words round trip, saved empty differs from new home, partial redecorating preserves adjacent rooms',async()=>{
  const p={x:767,y:511,flip:true,bound:true,room:4,id:64}
  assert.deepEqual(unpack(pack(p)),p)
  const token=29n
  const blank=await readInterior({layout:()=>[0n,[]],issued:()=>false},token,{})
  assert.equal(blank.decor.length,0)
  assert.equal(blank.issued,false)
  const emptied=await readInterior({layout:()=>[9n,[]],issued:()=>true},token,{})
  assert.deepEqual(emptied.decor,[])
  assert.deepEqual(resetRoom(2,3,[pack(p)]),[pack(p),...basics(2)])
  const plan=arrangePlan(emptied,[pack(p),...basics(2)])
  assert.deepEqual(plan.steps[0].args,[token,[pack(p),...basics(2)],9n])
  assert.equal(validPlan({Furniture:'room'},plan.steps,undefined,{[token]:2n}),true)
})

test('all placed copies including house grants reserve real inventory',async()=>{
  const homes=localHomes(),n=pack({id:2,room:0,x:400,y:343})
  homes.save(0,[...basics(0),n])
  assert.equal(homes.inventory(1,{2:2})[2],0)
  assert.equal(homes.inventory(0,{2:2})[2],2)
  const c={Furniture:{
    balanceOfBatch:(_,ids)=>ids.map(i=>i===1002?3n:0n),worn:()=>2n
  }}
  const counts=await furnitureBag({c,account:'owner',provider:{getBlockNumber:()=>10}},{decor:homes.decor(0,0)})
  assert.equal(counts[2],3)
})

test('the three house grants use the exact two ERC-1155 IDs, anchors and binding words',()=>{
  const expected=[[2189646849,2181264898],[2458080785,3593694722],[2594418209,3734226434]]
  for(const [design,pair] of expected.entries()){
    assert.deepEqual(basics(design),pair)
    assert.deepEqual(pair.map(n=>unpack(n).id),[1+16*design,2])
    assert(pair.every(isBound))
    assert(hasBed(pair,design))
    assert(!hasBed([pair[1]],design))
    assert(validPlan({Furniture:'f'},claimHomePlan(20+design).steps))
  }
  for(let id=1;id<=64;++id)for(let turn=0;turn<4;++turn){
    const word=pack({id,turn,room:0,x:360,y:256})
    assert(isBound(word))
    const loose=word&0x7fffffff
    assert.equal(placementWord(loose),word)
    const plan=arrangePlan({token:8,version:1},[loose])
    assert.deepEqual(plan.steps[0].args[1],[word])
    assert(validPlan({Furniture:'f'},plan.steps,undefined,{8:0n}))
  }
})

test('house sales transfer every saved placement, leave stored pieces behind and reject stale quotes',async()=>{
  const {practiceFarms}=await import('../game/practice-farms.mjs')
  const {funded}=await import('./helpers/equipped.mjs')
  const {act}=await import('../game/practice.mjs')
  const s=funded(true),homes=localHomes()
  const f=practiceFarms(s,{interiors:homes,house:1})
  act(s,'invite')
  const token=f.roster().houses[0].id
  assert.equal(token,0)
  assert.equal(f.houseDesign(token),1)
  assert.equal(s.furniture[17],1)
  assert.equal(s.furniture[2],1)
  assert.throws(()=>homes.issue(s,token,1),/already/)
  assert(homes.hasWardrobe())
  const prior=f.quote(1,token,80)
  const [,closet]=homes.decor(token)
  s.furniture[9]=2
  const stool=pack({id:9,room:1,x:400,y:302,turn:3})
  // Store the bed and leave one of two stools in the bag.
  homes.save(token,[closet,stool&0x7fffffff])
  assert.deepEqual(homes.decor(token),[closet,stool])
  assert.throws(()=>f.trade(prior),/changed/)
  f.trade(f.quote(1,token,80))
  assert(!homes.hasWardrobe())
  assert.equal(s.furniture[9],1)
  assert.equal(s.furniture[2],0)
  assert.equal(s.furniture[17],1)
  assert.deepEqual(homes.decor(token),[closet,stool])
  assert.doesNotMatch(bundleSummary(homes.decor(token)),/1017/)
  f.trade(f.quote(1,token,80,true))
  assert.deepEqual(homes.decor(token),[closet,stool])
  assert.equal(s.furniture[9],2)
  assert.equal(s.furniture[2],1)
  assert.equal(s.furniture[17],1)
  assert(homes.hasWardrobe())
  assert(!hasBed(homes.decor(token),f.houseDesign(token)))
  homes.save(token,[])
  assert(!homes.hasWardrobe())
  assert.deepEqual(homes.decor(token),[])
  const other=f.grantHouse(1)
  assert.equal(other,1)
  assert(homes.hasWardrobe())
  assert.deepEqual(homes.decor(other),basics(1))
  assert.equal(homes.inventory(token,s.furniture)[2],1)
})
