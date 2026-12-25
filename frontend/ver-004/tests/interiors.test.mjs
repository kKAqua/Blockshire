import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {HOMES,FURNITURE,background,bedroom,basics,pack,unpack,objects} from '../game/furniture.mjs'
import {placement,localHomes,readInterior,arrangePlan,furnitureBag,resetRoom} from '../game/interior.mjs'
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
  const p={x:767,y:511,flip:true,starter:false,room:4,id:64}
  assert.deepEqual(unpack(pack(p)),p)
  const token=2n**32n+2n
  const blank=await readInterior({layout:()=>[0n,[]]},token,{})
  assert.equal(blank.decor.length,2)
  const emptied=await readInterior({layout:()=>[9n,[]]},token,{})
  assert.deepEqual(emptied.decor,[])
  assert.deepEqual(resetRoom(2,3,[pack(p)]),[pack(p),...basics(2)])
  const plan=arrangePlan(emptied,[pack(p),...basics(2)])
  assert.deepEqual(plan.steps[0].args,[token,[pack(p),...basics(2)],9n])
  assert.equal(validPlan({Wardrobe:'room'},plan.steps),true)
})

test('placed copies in other houses are not available and a basic fixture never consumes inventory',async()=>{
  const homes=localHomes(),n=pack({id:2,room:0,x:400,y:343})
  homes.save(0,[...basics(0),n])
  assert.equal(homes.inventory(1,{2:1},false)[2],0)
  assert.equal(homes.inventory(0,{2:1},false)[2],1)
  const c={Wardrobe:{
    balanceOfBatch:(_,ids)=>ids.map(i=>i===1002?3n:0n),worn:()=>2n
  }}
  const counts=await furnitureBag({c,account:'owner',provider:{getBlockNumber:()=>10}},{decor:homes.decor(0,0)})
  assert.equal(counts[2],2)
})
