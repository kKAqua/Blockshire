import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {equippedFarm} from '../game/welcome-farm.mjs'
import {unopenedBundle} from '../game/draw/index.mjs'

const source=readFileSync(new URL('../game/game.mjs',import.meta.url),'utf8')
const functions=source.match(/^(?:async )?function (?:syncWelcome|enterWallet|refresh|render)\([^\n]*\{[\s\S]*?^\}/gm)
assert.equal(functions.length,4)
function state(playing=true,status=4){
  const draws=[0,1,2].map(pool=>({pool,state:status,bundled:true,request:1n,
    held:status===4?[0n]:[],tokenId:status===4?0n:null,equipped:playing?0n:null}))
  return {active:true,playing,journey:{draws}}
}

// Run the real title, routing and refresh functions without a wallet or DOM.
async function login(initial){
  const noop=()=>{},fail=e=>assert.fail(String(e)),screens=[]
  const wallet={account:'alice',state:initial,c:{Genesis:{}},identity:noop,pending:()=>null}
  const ctx={
    waitingWallet:{wallet,entry:{}},session:null,connecting:false,play:{},packs:true,
    equippedFarm,unopenedBundle,playLabel:noop,farmOptions:noop,baseDesign:{},
    farmMemory:{save:noop,clear:noop},connectionError:(_,e)=>fail(e),walletDesign:()=>({}),
    arrival:{defaults:noop,stage:()=>true,show:name=>screens.push(name),enter:()=>screens.push('game')},
    $:()=>({querySelector:noop}),units:noop,starterChoice:noop,showStarter:noop,
    hotbar:{update:noop},walletStock:noop,showClock:noop,dispose:null,world:null,
    renderWorld:noop,showTrail:noop,renderAdmission:noop,button:noop,renderDraw:noop,
    talents:{},formatEther:noop,perform:noop,performMany:noop,send:fail,
    refreshing:null,submitting:false,revision:0,starterUpdate:noop,close:noop,dialog:null,
    toast:fail,message:e=>e,practiceOnly:false,statusHud:noop,
    hudClock:{prime:noop,pulse:noop,reset:noop},accountWatch:{applied:noop}
  }
  await runInNewContext(functions.join('\n')+'\n;(async()=>{if(await syncWelcome(waitingWallet))await enterWallet()})()',ctx)
  return {screens,async refresh(next){wallet.reload=async()=>next;await ctx.refresh()}}
}

test('a verified loadout opens the farm without reading local pack history',async t=>{
  let reads=0
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){reads++;throw Error('denied')}})
  t.after(()=>delete globalThis.localStorage)
  for(const adminSupply of [false,true]){
    const ready=state()
    ready.journey.adminSupply=adminSupply
    const device=await login(ready)
    await device.refresh(state())
    assert.deepEqual(device.screens,['game','game'])
  }
  assert.equal(reads,0)
})

test('a pending repeat draw does not block an already playable account',async()=>{
  const ready=state()
  ready.journey.adminSupply=true
  ready.journey.draws[0].state=2
  assert.deepEqual((await login(ready)).screens,['game'])
})

test('inactive and incomplete accounts keep onboarding, inconsistent equipment fails closed',async()=>{
  assert.deepEqual((await login({...state(false,1),active:false})).screens,['activation'])
  for(const status of [1,2,3,4])assert.deepEqual((await login(state(false,status))).screens,['draw'])
  const invalid=state()
  invalid.journey.draws[2].equipped=null
  await assert.rejects(login(invalid),/equipped character, house and farm/)
})

test('only a fresh delivery keeps the reveal screen when play unlocks',async()=>{
  const first=await login(state(false,2))
  await first.refresh(state())
  assert.deepEqual(first.screens,['draw','draw'])
  const returning=await login(state(false))
  await returning.refresh(state())
  assert.deepEqual(returning.screens,['draw','game'])
})
