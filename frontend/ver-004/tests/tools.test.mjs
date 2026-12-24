import test from 'node:test'
import assert from 'node:assert/strict'
import {renderToolRack,renderErrands} from '../game/errands.mjs'

function setup(t){
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const make=tag=>({
    tag,style:{},children:[],attrs:{},
    setAttribute(key,value){this.attrs[key]=String(value)},
    append(el){this.children.push(el);el.parentNode=this},
    replaceChildren(...children){this.children=[];for(const child of children)this.append(child)},
    all(){return [this,...this.children.flatMap(c=>c.all())]}
  })
  globalThis.document={createElement:make,createDocumentFragment:()=>make('fragment')}
  const host=make('main')
  const rows=['Watering Can','Bucket','Hoe','Hammer','Sickle'].map((name,i)=>({
    collection:'Items',id:7002+i,name,image:'icon-'+i+'.png'
  }))
  const tools=rows.map(({id})=>({id,limit:id===7005?1n:100n,held:0n,price:20n*10n**18n,wear:0n,uses:0n,claimed:false}))
  const state={
    playing:true,active:true,day:0n,offers:[],tasks:[],tools,
    npcs:[{id:2n,name:'Workshop',categories:0xf800n,enabled:true,actions:1n}],
    gearRules:{can:{uses:3},bucket:{uses:1}},rules:{wear:{7002:1n,7003:1n,7006:2n}}
  }
  const ctx={state,rows,section:'npc',detail:{npcId:2,site:'market'},send:assert.fail}
  const text=()=>host.all().map(n=>n.textContent).filter(Boolean).join(' ')
  const slots=()=>host.all().filter(n=>n.tag==='button'&&n.className?.includes('kit-slot'))
  return {host,ctx,tools,state,text,slots}
}

test('the five tool slots show the active copy, fractional wear, new water cap and last-use warning',t=>{
  const {host,ctx,tools,text,slots}=setup(t)
  Object.assign(tools[0],{held:1n,wear:22500n,uses:4n,claimed:true})
  Object.assign(tools[1],{held:1n,claimed:true})
  Object.assign(tools[4],{held:2n,wear:98n,claimed:true})
  renderToolRack(host,ctx)
  assert.equal(slots().length,5)
  assert.equal(host.all().filter(n=>n.tag==='button').length,5)
  assert.match(text(),/3 \/ 5 in bag/)
  assert.match(text(),/Durability · 97.75 \/ 100/)
  assert.match(text(),/Water units · 4 \/ 3/)
  assert.match(text(),/Stored water is still usable/)
  const water=host.all().find(n=>n.attrs['aria-label']==='Watering Can water')
  assert.equal(water.value,3)
  slots()[1].onclick()
  assert.match(text(),/Empty · Refill at the farm well/)
  slots()[2].onclick()
  assert.match(text(),/Free claim at the Workshop/)
  slots()[3].onclick()
  assert.match(text(),/One use breaks this hammer/)
  slots()[4].onclick()
  assert.match(text(),/2 owned · Showing active tool/)
  assert.match(text(),/Workshop replacement · 20 SEED/)
  assert.match(text(),/next use breaks this sickle/)
  assert.deepEqual(slots().map(b=>b.attrs['aria-pressed']),['false','false','false','false','true'])
})

test('the bag and Workshop respect revoked service, mint pause and trading pause',t=>{
  const {host,ctx,tools,state,text,slots}=setup(t)
  state.npcs[0].categories&=~(1n<<11n)
  state.trade=true
  tools[4].claimed=true
  renderToolRack(host,ctx)
  assert.match(text(),/No tool seller/)
  slots()[4].onclick()
  assert.match(text(),/purchases paused/)
  renderErrands(host,ctx)
  assert.match(text(),/Claim 3 free tools/)
  assert.doesNotMatch(text(),/Buy ·|Next one ·/)
  state.mint=true
  renderErrands(host,ctx)
  assert.match(text(),/minting is paused/)
  assert.doesNotMatch(text(),/Claim free|Claim 3 free tools|Buy ·/)
  state.mint=state.trade=false
  ctx.detail.site='farm'
  renderErrands(host,ctx)
  assert.doesNotMatch(text(),/Claim free|Claim 3 free tools|Buy ·/)
})

test('the bag uses singular labels for the last water unit and bucket charge',async()=>{
  const {toolStatus}=await import('../game/errands.mjs')
  const tool={limit:100n,wear:0n,uses:1n}
  assert.match(toolStatus({...tool,id:7002}),/1 water unit$/)
  assert.match(toolStatus({...tool,id:7003}),/1 bucket charge$/)
  assert.match(toolStatus({...tool,id:7002,uses:2n}),/2 water units$/)
})

test('only a livestock buyer with live animal quotes offers the tavern shortcut',async t=>{
  const {host,ctx,state,text}=setup(t),opened=[]
  const npc={id:1n,name:'Tavern Maid',categories:192n,enabled:true,actions:3n}
  state.npcs=[npc]
  ctx.detail={npcId:1,site:'tavern'}
  ctx.open=(...args)=>opened.push(args)
  ctx.c={RoundPolicy:{animalView(){}},OfficialStore:{}}
  renderErrands(host,ctx)
  assert.doesNotMatch(text(),/Sell animals/)
  ctx.c.OfficialStore.animalQuote=()=>{}
  renderErrands(host,ctx)
  await host.all().find(n=>n.textContent==='Sell animals').onclick()
  assert.deepEqual(opened,[['store',{npcId:1,animalTab:'buyback'}]])
  npc.categories=128n
  renderErrands(host,ctx)
  assert.doesNotMatch(text(),/Sell animals/)
  npc.categories=192n
  npc.actions=1n
  renderErrands(host,ctx)
  assert.doesNotMatch(text(),/Sell animals/)
})

test('tavern service reads the recipe and latest UTC totals from one block without using a transaction',async t=>{
  const {host,ctx,state,text}=setup(t)
  state.npcs=[{id:1n,name:'Tavern Maid',categories:192n,enabled:true,actions:3n}]
  state.blockTag=72
  ctx.detail={npcId:1,site:'tavern'}
  const calls=[]
  const read=value=>at=>{calls.push(at.blockTag);return value}
  ctx.c={Monetary:{kitchen:read([3n,2n,1n,1n]),lastMealDay:read(20400n),lastMeals:read(2n)}}
  renderErrands(host,ctx)
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(calls,[72,72,72])
  assert.match(text(),/Tavern kitchen/)
  assert.match(text(),/2 wheat, 1 egg and 1 milk/)
  assert.match(text(),/UTC · 2 meals served/)
})

test('Tavern menu shows active effects and ingredient prices, allows review only once and handles unavailable items',async t=>{
  const {host,text}=setup(t)
  const {renderMenu}=await import('../game/tavern.mjs')
  const {createMarket,mealQuote}=await import('../game/monetary.mjs')
  const m=createMarket()
  m.pools[6001].stock=40
  const menu=m.menu.map((_,i)=>mealQuote(m,i))
  let reviewed=0
  const onBuy=q=>{reviewed++;assert.equal(q.id,0)}
  renderMenu(host,{menu,onBuy})
  assert.match(text(),/Bread · 1h · 20% less can/)
  assert.match(text(),/Ingredients 4.01 .*0.41 = 4.42 SEED/)
  const order=host.all().find(n=>n.textContent==='Review · 4.42 SEED')
  const dishes=host.all().filter(n=>n.className==='dish-row')
  assert.equal(dishes.length,5)
  await order.onclick()
  assert.equal(reviewed,1)
  dishes[2].onclick()
  assert.match(text(),/Insufficient market stock/)
  assert.equal(order.disabled,true)
  await order.onclick()
  assert.equal(reviewed,1)
  host.replaceChildren()
  renderMenu(host,{menu,onBuy,meal:{id:1,buffs:[0,2000,0,0],until:Math.floor(Date.now()/1000)+500}})
  assert.match(text(),/Omelette · 20% less well water/)
  assert.ok(host.all().find(n=>n.textContent==='Meal active').disabled)
})

test('A paused offer shows the pinned stock reason, while an older accepted one can still be delivered',async t=>{
  const {explainPausedOrders}=await import('../game/commodity.mjs')
  const {host,ctx,state,text}=setup(t)
  const at={blockTag:97},calls=[]
  const c={Village:{demandRules:tag=>{assert.equal(tag,at);return [100n,100n,1n]}},
    Monetary:{
      terms:(id,tag)=>{calls.push(id);assert.equal(tag,at);return [1600n]},
      pools:(id,tag)=>{calls.push(id);assert.equal(tag,at);return [1616n]}
    }}
  ctx.rows.push({collection:'Farm',id:4000,name:'Wheat'})
  const offer={npcId:2n,day:1n,item:4000,expiresDay:8n,reward:0n,units:5n,progress:0n}
  const prior={...offer,day:0n,reward:2n*10n**18n,progress:5n}
  const rows=[offer,{...offer,npcId:3n},prior,{...offer,taken:true},{...offer,item:7001},{...offer,item:0,water:true}]
  await explainPausedOrders(c,rows,at)
  assert.deepEqual(calls,[4000,4000])
  assert.equal(rows[1].stockPause,offer.stockPause)
  assert.ok(rows.slice(2).every(t=>!t.stockPause))
  Object.assign(state,{day:1n,offers:[offer],tasks:[prior],available:100n*10n**18n})
  renderErrands(host,ctx)
  assert.match(text(),/Village stock is 1616/)
  assert.doesNotMatch(text(),/Could you help|Reward · 0 SEED/)
  assert.ok(!host.all().some(n=>n.textContent==='Accept'))
  assert.ok(host.all().some(n=>n.textContent==='Deliver'))
  const other={...offer,stockPause:undefined}
  await explainPausedOrders({},[other],at)
  c.Village.demandRules=()=>{throw Error('Previous release')}
  await explainPausedOrders(c,[other],at)
  assert.equal(other.stockPause,undefined)
  assert.equal(other.reward,0n)
})
