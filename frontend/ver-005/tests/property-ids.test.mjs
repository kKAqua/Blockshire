import test from 'node:test'
import assert from 'node:assert/strict'
import {practiceFarms} from '../game/practice-farms.mjs'
import {funded} from './helpers/equipped.mjs'
import {act} from '../game/practice.mjs'
import {firstEquip} from '../game/first-equip.mjs'
import {rosterFarms,atlasPlan} from '../game/atlas.mjs'
import {installDesigns} from '../game/catalog-definitions.mjs'
import {view} from '../game/draw/pools.mjs'
import {validPlan} from '../game/actions.mjs'
import {basics,hasBed} from '../game/furniture.mjs'
import {arrangePlan,localHomes} from '../game/interior.mjs'
import {readRelease} from '../game/release.mjs'
import {readFarmRoster} from '../game/farm-wallet.mjs'
import {roomId} from '../game/vitality.mjs'

test('independent practice sequences, same design siblings, climate, resale and later mints',()=>{
  const state=funded(true),interiors=localHomes()
  const f=practiceFarms(state,{region:2,house:1,interiors})
  assert.equal(f.active,0)
  assert.deepEqual([f.region,f.house,state.climate],[2,1,2])
  assert.deepEqual(f.roster().bindings,[{key:0,house:0}])
  assert.equal(roomId(f.house),'room-1-2')
  assert.ok(hasBed(interiors.decor(0),f.house))
  assert.deepEqual([f.grant(0),f.grant(2),f.grant(1)],[1,2,3])
  assert.deepEqual([f.grantHouse(2),f.grantHouse(1)],[1,2])
  f.equip(3,1)
  f.select(3)
  assert.deepEqual([f.region,f.house,state.climate],[1,2,1])
  assert.ok(hasBed(interiors.decor(1),f.house))
  assert.throws(()=>f.equip(2,2),/type/)
  const farms=rosterFarms(f.roster())
  assert.deepEqual(farms[2].tokens,[0,2])
  assert.deepEqual(farms[1].equipped,[3])
  act(state,'invite')
  f.trade(f.quote(1,0,10))
  assert.equal(f.grantHouse(0),3)
  f.trade(f.quote(1,0,10,true))
  assert.equal(f.houseDesign(0),1)
  f.bind(0,0)
  f.select(0)
  assert.deepEqual([f.region,f.house],[2,1])
})

test('wallet mapping and ownership control equip, not a matching design on a different token',async()=>{
  const c={
    Homestead:{farmKey:()=>0n,propertyInfo:(_,i)=>({climate:BigInt(i+1)})},
    FarmRoster:{limits:()=>[3n,1n],typeName:()=>'',list:()=>[0n],houseOf:()=>4n}
  }
  const home={pool:1,request:1n,state:4,held:[1n],tokens:[4n,5n],designs:{4:1n,5:1n},mintedToken:5n,tokenId:1n,managed:true}
  const farm={pool:2,request:2n,state:4,held:[2n],tokens:[0n],designs:{0:2n},mintedToken:0n,tokenId:2n,quantities:[0n,0n,1n]}
  const draws=[{pool:0,held:[],state:4},home,farm]
  const read=()=>readFarmRoster(c,'me',{blockTag:7},farm,[],undefined,draws)
  const r=await read()
  assert.deepEqual([r.active,farm.equipped,home.equippedToken,home.equipped],[0,2n,4n,1n])
  assert.deepEqual(r.houses.map(h=>h.design),[1,1])
  assert.notEqual(view(home,true).status,'Equipped')
  c.FarmRoster.houseOf=()=>2n**256n-1n
  const state={active:true,journey:{draws},farmRoster:await read()}
  assert.deepEqual(firstEquip(state).steps,[{target:'FarmRoster',method:'changeHouse',args:[0n,5n]}])
  home.tokens=[4n]
  assert.equal(firstEquip(state),null)
  delete farm.designs[0]
  await assert.rejects(read,/farm changed/)
})

test('house #4 uses the Treehouse layout only when its wallet snapshot reports that design',()=>{
  const a={Furniture:'f'},steps=arrangePlan({token:4n,version:1n},basics(2)).steps
  assert.equal(steps[0].args[0],4n)
  assert.equal(validPlan(a,steps,'me',{4:2n}),true)
  assert.equal(validPlan(a,steps,'me',{4:1n}),false)
  assert.equal(validPlan(a,steps,'me',{}),false)
})

test('paid receipt looks up design on the previous batch collection at the very same block',async()=>{
  const account='0x'+'a'.repeat(40),address='0x'+'b'.repeat(40),calls=[]
  const c={
    PaidDraw:{currentBatch:()=>2n,paidRequest:()=>4n,batch:id=>[id,address,10n**18n,1n,1n,0n,false,[1n,1n,1n]],
      tickets:()=>[account,1n,4n,17n]},
    Houses:{designOf:(...args)=>{calls.push(args);return 0n}},
    Seed:{balanceOf:()=>0n,allowance:()=>0n},Genesis:{active:()=>true},RoundPolicy:{paused:()=>false},
    AttributeRegistry:{genesisAvailability:()=>[{},[1n,1n,1n]]}
  }
  const {ticket}=await readRelease({c,a:{Seed:address},account,provider:{getBlockNumber:()=>123}})
  assert.deepEqual([ticket.category,ticket.tokenId,ticket.design],[1,17n,0n])
  assert.deepEqual(calls,[[17n,{blockTag:123}]])
})

test('a registered edition keeps its own serial, name and inherited map artwork',t=>{
  installDesigns([{kind:7,id:5,name:'Hill House',base:2}])
  t.after(()=>installDesigns([]))
  const farmRoster={active:9,equipped:[9],owned:[{id:1,quantity:1,tokens:[9]}],
    bindings:[{key:9,house:0}],houses:[{id:0,design:5,quantity:1,name:'Hill House'}]}
  const {layers,places}=atlasPlan({state:{farmRoster},sceneKind:'farm'})
  assert.equal(layers[0],'estate/tree-coast.webp')
  assert.match(places.find(p=>p.current).hint,/Hill House #0/)
})
