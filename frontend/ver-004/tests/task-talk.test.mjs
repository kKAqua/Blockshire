import test from 'node:test'
import assert from 'node:assert/strict'
import {renderErrands} from '../game/errands.mjs'

function setup(t){
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const make=tag=>({
    tag,style:{},children:[],setAttribute(){},
    append(child){this.children.push(child);child.parentNode=this},
    replaceChildren(child){
      for(const previous of this.children)previous.parentNode=null
      this.children=[]
      this.append(child)
    },
    visible(){return this.hidden?[]:[this,...this.children.flatMap(c=>c.visible())]}
  })
  globalThis.document={createElement:make,createDocumentFragment:()=>make('fragment')}
  const host=make('main'),walks=[],opened=[],sent=[]
  const npcs=['Tavern Maid','Workshop','Produce Stall'].map((name,i)=>({
    id:BigInt(i+1),name,enabled:true,categories:128n,actions:1n
  }))
  const offers=npcs.map(({id})=>({
    npcId:id,day:2n,expiresDay:9n,item:4000,units:5n,progress:0n,reward:20n*10n**18n
  }))
  const state={playing:true,day:2n,npcs,offers,tools:[],tasks:[],available:100n*10n**18n}
  const ctx={state,rows:[],section:'tasks',detail:{},sceneKind:'farm',
    walkToNpc:id=>{walks.push(id);return true},
    open:(...args)=>opened.push(args),send:plan=>sent.push(plan)}
  const buttons=label=>host.visible().filter(n=>n.tag==='button'&&n.textContent===label)
  const show=id=>{
    if(id!=null){
      ctx.section='npc'
      ctx.sceneKind=id===1?'tavern':'market'
      ctx.detail={site:ctx.sceneKind,npcId:id,npcPage:'tasks'}
    }
    return renderErrands(host,ctx)
  }
  return {ctx,state,walks,opened,sent,show,buttons,text:()=>host.visible().map(n=>n.textContent).join(' ')}
}

test('Talk on every daily offer starts walking without opening services or requesting a signature',async t=>{
  const {walks,opened,sent,show,buttons}=setup(t)
  show()
  for(const b of buttons('Talk'))await b.onclick()
  assert.deepEqual(walks,[1,2,3])
  assert.deepEqual(opened,[])
  assert.deepEqual(sent,[])
  assert.equal(buttons('Accept').length,0)
})

test('active and ready tasks route to their owners, who alone accept and receive requests',async t=>{
  const {state,walks,opened,sent,show,buttons}=setup(t)
  state.tasks=state.offers.map((o,i)=>({...o,day:1n,progress:i===1?1n:5n}))
  show()
  assert.equal(buttons('Deliver').length,0)
  for(const b of buttons('Talk'))await b.onclick()
  assert.deepEqual(walks,[1,2,3])
  assert.deepEqual(opened,[])
  assert.deepEqual(sent,[])
  show(2)
  assert.equal(buttons('Deliver').length,0)
  await buttons('Accept')[0].onclick()
  assert.deepEqual(sent[0].steps,[{target:'NpcBoard',method:'acceptAtTerms',args:[2n,2n,5n,state.offers[1].reward]}])
  show(3)
  assert.equal(buttons('Deliver').length,1)
  await buttons('Deliver')[0].onclick()
  assert.deepEqual(sent[1].steps,[{target:'NpcBoard',method:'deliver',args:[3n,1n]}])
})

test('a retired resident keeps only deliveries for their unexpired tasks at their counter',async t=>{
  const {ctx,state,walks,show,buttons,sent}=setup(t)
  const ready={...state.offers[0],day:1n,progress:5n}
  state.tasks=[ready,{...ready,day:0n,expiresDay:state.day}]
  state.npcs.shift()
  ctx.c={Monetary:{kitchen:assert.fail},Village:{}}
  state.beer={}
  show()
  assert.equal(buttons('Deliver').length,0)
  assert.equal(buttons('Talk').length,1)
  await buttons('Talk')[0].onclick()
  assert.deepEqual(walks,[1])
  show(1)
  for(const name of ['Accept','Trade','Menu','Brew'])assert.equal(buttons(name).length,0)
  assert.equal(buttons('Deliver').length,1)
  await buttons('Deliver')[0].onclick()
  assert.deepEqual(sent[0].steps,[{target:'NpcBoard',method:'deliver',args:[1n,1n]}])
})

test('recording rain stays available independently of walking',async t=>{
  const {state,walks,sent,show,buttons}=setup(t)
  state.weather=1
  state.journey={garden:{plots:[{used:true}]}}
  state.tasks=[{...state.offers[0],water:true}]
  show()
  assert.equal(buttons('Talk').length,1)
  await buttons('Record rain')[0].onclick()
  assert.deepEqual(walks,[])
  assert.deepEqual(sent[0].steps,[{target:'NpcBoard',method:'recordRain',args:[]}])
})

test('a stale or unavailable route never falls back to a remote conversation',async t=>{
  const {ctx,walks,opened,sent,show,buttons,text}=setup(t)
  show()
  const stale=buttons('Talk')[0]
  show()
  await stale.onclick()
  assert.deepEqual(walks,[])
  ctx.walkToNpc=()=>false
  await buttons('Talk')[0].onclick()
  assert.match(text(),/route is unavailable/)
  assert.deepEqual(opened,[])
  assert.deepEqual(sent,[])
})

const seed=n=>BigInt(n)*10n**18n
function wallet(t){
  const ui=setup(t),{ctx,state}=ui
  const limits={walletLimit:seed(36),walletSpent:seed(20),globalLimit:seed(65),globalSpent:seed(20)}
  const room={walletReserved:seed(14),walletAvailable:seed(2),globalReserved:seed(14),globalAvailable:seed(31)}
  const calls=[]
  const read=(name,value)=>(account,at)=>{calls.push([name,account,at.blockTag]);return value}
  ctx.account='player'
  ctx.provider={getBlockNumber:async()=>105}
  ctx.c={NpcBoard:{budget:read('budget',limits),availability:read('room',room),
    currentDay:at=>{assert.equal(at.blockTag,105);return 2n}}}
  state.blockTag=100
  state.offers[1].reward=seed(6)
  state.offers[2].reward=seed(2)
  state.available=seed(100) // stale minimum from a previous full board read
  return {...ui,limits,room,calls}
}

test('20 paid + 14 reserved leaves 2 of 36 for new rewards before walking and at the counter',async t=>{
  const {show,buttons,walks,text,calls,sent}=wallet(t)
  const loading=show()
  assert.equal(buttons('Talk').length,0)
  await loading
  assert.deepEqual(calls,[['budget','player',105],['room','player',105]])
  assert.match(text(),/Personal · 2 SEED left/)
  assert.match(text(),/World · 31 SEED left/)
  assert.match(text(),/20 SEED paid · 14 SEED reserved/)
  assert.match(text(),/00:00 UTC/)
  assert.match(text(),/Personal limit · 18 SEED short/)
  assert.match(text(),/Personal limit · 4 SEED short/)
  assert.equal(buttons('Talk').length,1)
  await buttons('Talk')[0].onclick()
  assert.deepEqual(walks,[3])
  await show(1)
  assert.equal(buttons('Accept').length,0)
  assert.match(text(),/Personal limit · 18 SEED short/)
  await show(3)
  await buttons('Accept')[0].onclick()
  assert.equal(sent[0].steps[0].args[3],seed(2))
})

test('new limits come from the board, and a low world cap differs from low task funds',async t=>{
  const {show,limits,room,buttons,text}=wallet(t)
  Object.assign(limits,{walletLimit:seed(72),globalLimit:seed(78)})
  Object.assign(room,{walletAvailable:seed(38),globalAvailable:seed(44)})
  await show()
  assert.equal(buttons('Talk').length,3)
  assert.match(text(),/Personal · 38 SEED left/)
  assert.match(text(),/World · 44 SEED left/)
  limits.globalSpent=seed(241)
  room.globalAvailable=seed(5)
  await show()
  assert.match(text(),/World limit · 15 SEED short/)
  assert.doesNotMatch(text(),/Task funds ·/)
  limits.globalSpent=seed(20)
  room.globalAvailable=seed(5)-10n**16n
  await show(2)
  assert.match(text(),/Task funds · 1.01 SEED short/)
  assert.equal(buttons('Accept').length,0)
})

test('locked rewards remain deliverable when the new request is unfunded or budget reads fail',async t=>{
  const {show,ctx,state,buttons,text,walks,sent}=wallet(t)
  state.tasks=[{...state.offers[0],day:1n,progress:5n}]
  await show()
  await buttons('Talk')[0].onclick()
  assert.deepEqual(walks,[1])
  ctx.c.NpcBoard.budget=async()=>{throw Error('offline')}
  await show(1)
  assert.match(text(),/Could not check rewards/)
  assert.equal(buttons('Accept').length,0)
  await buttons('Deliver')[0].onclick()
  assert.equal(sent[0].steps[0].method,'deliver')
})

test('stale game days and paused requests never route a new acceptance',async t=>{
  const {ctx,state,show,buttons,text}=wallet(t)
  state.jobs=true
  await show()
  assert.equal(buttons('Talk').length,0)
  assert.match(text(),/New tasks are paused/)
  state.jobs=false
  ctx.c.NpcBoard.currentDay=()=>3n
  await show()
  assert.equal(buttons('Talk').length,0)
  assert.match(text(),/Refresh for today/)
})

test('only the Tasks tab initiates a read and a late answer cannot overwrite another panel',async t=>{
  const {ctx,show,calls,buttons,text}=wallet(t)
  ctx.section='npc'
  ctx.detail={npcId:1,site:'tavern',npcPage:'trade'}
  await show()
  assert.equal(calls.length,0)
  const pending=buttons('Tasks')[0].onclick()
  const newer=show(3)
  await Promise.all([pending,newer])
  assert.equal(buttons('Accept').length,1)
  assert.doesNotMatch(text(),/18 SEED short/)
})

test('equal personal and shared shortages are shown together and completed offers do not send you back',async t=>{
  const {room,state,show,buttons,text}=wallet(t)
  room.globalAvailable=room.walletAvailable
  state.offers[2].taken=true
  await show()
  assert.match(text(),/Personal limit & task funds · 4 SEED short/)
  assert.match(text(),/Completed today/)
  assert.equal(buttons('Talk').length,0)
})
