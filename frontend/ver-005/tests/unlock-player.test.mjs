import test from 'node:test'
import assert from 'node:assert/strict'
import {validPlan,verifyTargets} from '../game/actions.mjs'
import {sessionRoute} from '../game/game-session.mjs'
import {checkUnlockIntent,unlockPlan,readRoute,repairPlan,regionGate,renderUnlocks} from '../game/unlock-player.mjs'
import {routeKeys} from '../game/unlock-catalog.mjs'

const a={Seed:'seed',UnlockCatalog:'book',Habitat:'old',Farms:'farms',Homestead:'home',Genesis:'genesis',RoundPolicy:'policy'}
const account='player',price=1234567890123456789n
function fixture(){
  const area={id:4n,key:'pine-ridge',title:'Pine Ridge',scope:1n,kind:0n,price,revision:1n,prerequisite:0n,open:true}
  const items=[...routeKeys.map((key,i)=>({...area,id:BigInt(i+1),key,title:key})),area]
  const access=new Set(),pauses=new Set()
  const book={
    target:a.UnlockCatalog,count:async()=>BigInt(items.length),
    idOf:async key=>items.find(x=>x.key===key)?.id??0n,get:async id=>items[Number(id)-1],
    applicable:async(id,player,farm)=>player===account&&farm===0n&&(id>3n||id===2n),
    hasAccess:async(id,player,farm)=>await book.applicable(id,player,farm)&&access.has(id)
  }
  const c={UnlockCatalog:book,Seed:{balanceOf:async()=>100n*price,allowance:async()=>0n},
    RoundPolicy:{paused:async group=>pauses.has(group)},Genesis:{active:async()=>true}}
  const session={c,account,identity:async()=>{},provider:{getBlockNumber:async()=>119},
    state:{playing:true,farmRoster:{active:0},ranch:{camp:{region:1}}}}
  const check=steps=>checkUnlockIntent(c,account,session.state.farmRoster,steps,session.provider)
  return {area,items,book,access,pauses,session,check}
}
function sheet(session,detail={}){
  const text=[],buttons={}
  const node=(_,tag,value)=>{
    const el={textContent:value,style:{},setAttribute(){}}
    text.push(el)
    return el
  }
  const button=(_,name,click)=>{buttons[name]=click}
  const props={session,detail,valid:()=>true,close:()=>{},message:e=>e.message,node,button,send:p=>p}
  return {draw:()=>renderUnlocks(props),labels:()=>text.map(el=>el.textContent),buttons}
}

test('manual unlock is one reviewed purchase with at most one exact SEED approval',async()=>{
  const {area}=fixture()
  const plan=unlockPlan(area,0,a.UnlockCatalog,0n)
  const [approve,order]=plan.steps
  assert.deepEqual(approve.args,[a.UnlockCatalog,price])
  assert.deepEqual(order.args,[4n,0n,price,1n])
  assert.match(plan.summary,/1\.234567890123456789 SEED/)
  assert.match(plan.summary,/Farm #0/)
  for(const steps of [plan.steps,[order]]){
    assert(validPlan(a,steps,account))
    assert.equal(sessionRoute({steps},127,0,[],a),null)
  }
  for(const steps of [[approve],[order,order],[order,approve],[{...order,method:'grant'}],
    [{...approve,args:[a.Habitat,price]},order],[{...approve,args:[a.UnlockCatalog,price+1n]},order],
    [{...order,args:[4n,0n,1n<<128n,1n]}],[{...order,farmKey:1}],[{...order,args:[0n,0n,0n,1n]}],
    [{target:'Habitat',method:'repair',args:[2,100n]}]]){
    assert.equal(validPlan(a,steps,account),false)
  }
  const m={addresses:a,codeHashes:Object.fromEntries(Object.keys(a).map(k=>[k,'expected'])),
    unlockCatalog:{address:a.UnlockCatalog,codeHash:'expected'}}
  const provider={getBlockNumber:async()=>12,getCode:async address=>address===a.UnlockCatalog?'changed':'expected'}
  await assert.rejects(verifyTargets(a,m,plan.steps,provider,v=>v),/Contract changed/)
})

test('wallet grants are independent of Farm #0 and a zero price still requires explicit confirmation',async()=>{
  const {area,check,session}=fixture()
  Object.assign(area,{scope:0n,price:0n})
  session.state.farmRoster=undefined
  const plan=unlockPlan(area,undefined,a.UnlockCatalog,0n)
  assert.equal(plan.steps.length,1)
  assert.equal(plan.steps[0].farmKey,undefined)
  assert.match(plan.summary,/Free/)
  assert(validPlan(a,plan.steps,account))
  await check(plan.steps)
  await assert.rejects(check([{...plan.steps[0],farmKey:0}]),/changed/)
})

test('rechecks assignment, prerequisite, sale, revision, pause and duplicate before approval',async()=>{
  const {area,check,access,pauses,session}=fixture()
  area.prerequisite=2n
  const {steps}=unlockPlan(area,0,a.UnlockCatalog,0n)
  await assert.rejects(check(steps))
  access.add(2n)
  await check(steps)
  session.state.farmRoster.active=1
  await assert.rejects(check(steps))
  session.state.farmRoster.active=0
  pauses.add(4)
  await assert.rejects(check(steps))
  pauses.clear()
  area.open=false
  await assert.rejects(check(steps))
  area.open=true
  access.add(4n)
  await assert.rejects(check(steps))
  access.clear()
  access.add(2n)
  area.revision++
  await assert.rejects(check(steps))
})

test('native repair and wallet use the same exact price, token, visibility and pause group',async()=>{
  const {session,items,check,pauses,access}=fixture()
  const {camp}=session.state.ranch
  Object.assign(camp,await readRoute(session.c,account,1,0,{blockTag:119}))
  assert.equal(camp.repairPrice,'1.234567890123456789')
  const {steps}=await repairPlan(session)
  assert.deepEqual(steps[0].args,[a.UnlockCatalog,price])
  assert.deepEqual(steps[1].args,[2n,0n,price,1n])
  pauses.add(4)
  await check(steps)
  const panel=sheet(session)
  await panel.draw()
  assert(panel.labels().includes('coast-skiff'))
  assert(!panel.labels().includes('plains-bridge'))
  assert(!panel.labels().includes('highlands-bridge'))
  assert.deepEqual(panel.buttons['Review unlock']().steps,steps)
  pauses.add(6)
  await assert.rejects(check(steps))
  items[1].open=false
  await assert.rejects(repairPlan(session))
  access.add(2n)
  const after=await readRoute(session.c,account,1,0,{blockTag:122})
  assert(after.repaired&&after.repairPaused&&!after.repairOpen)
})

test('a frontend scene unlocks by key and enters only after a fresh on-chain read',async()=>{
  const {session,area,access}=fixture()
  let entered=0,panel
  const gate=regionGate(session,()=>true,(section,detail)=>{
    assert.equal(section,'unlocks')
    panel=sheet(session,detail)
    return panel.draw()
  })
  assert.equal(await gate.regionAccess(area.key),false)
  await gate.enterRegion(area.key,()=>entered++)
  const plan=panel.buttons['Review unlock']()
  assert.equal(plan.steps.at(-1).args[0],4n)
  assert.equal(entered,0)
  access.add(4n)
  area.open=false
  await panel.draw()
  assert.equal(entered,1)
  assert.equal(await gate.regionAccess(area.key),true)
  assert.equal(await gate.regionAccess('unregistered'),false)
  assert.equal(await gate.regionAccess('plains-bridge'),false)
  session.state.farmRoster.active=1
  await panel.draw()
  assert.equal(entered,1)
  assert.equal(await gate.regionAccess(area.key),false)
  session.state.farmRoster.active=0
  area.kind=1n
  assert.equal(await gate.regionAccess(area.key),false)
  await gate.enterRegion(area.key,()=>entered++)
  assert.equal(entered,1)
})
