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
    renderErrands(host,ctx)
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
