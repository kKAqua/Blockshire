import test from 'node:test'
import assert from 'node:assert/strict'
import {expansionQuote,planExpansion,renderExpansion} from '../game/expansion.mjs'
import {canRecordRain,rainPlan,toolStatus} from '../game/errands.mjs'
import {albumOwns} from '../game/album.mjs'
import {realSeconds} from '../game/clock.mjs'

const unit=10n**18n
const context=(patch={})=>{
  const state={plot:1,pen:0,hoes:[0n],hammers:[0n],trade:false,balance:1000n*unit,
    allowance:0n,account:'player',playing:true,blockTag:100,...patch}
  const cost=(pen,i)=>BigInt((pen?[120,800,2000]:[0,250,500,1200,1800,2500,3400,4500,6000])[i])*unit
  const wear=(pen,i)=>pen?1n:[0n,5n,10n,15n,20n,25n,30n,40n,55n][i]
  const tools=id=>id===7004?state.hoes:state.hammers
  const blocks=[]
  const check=(fn)=>(...args)=>{
    const {blockTag}=args.pop()
    blocks.push(blockTag)
    return fn(...args)
  }
  const c={
    TalentLogic:{durability:check(id=>id===7005?state.hammerLimit??1n:state.hoeLimit??100n)},
    Workshop:{
      unlockedPlots:check(()=>BigInt(state.plot)),unlockedPens:check(()=>BigInt(state.pen)),
      expansionCost:check((pen,i)=>[cost(pen,i),wear(pen,i)]),
    },
    Items:{balanceOf:check((who,id)=>BigInt(tools(id).length)),toolWear:check((who,id,i)=>tools(id)[i])},
    Seed:{balanceOf:check(()=>state.balance),allowance:check(()=>state.allowance)},
    RoundPolicy:{paused:check(flag=>{assert.equal(flag,4);return state.trade})},
    Homestead:{canPlay:check(()=>state.playing)},
  }
  return {state,c,heldItem:()=>7004,account:state.account,blocks,a:{Workshop:'shop'},rows:[],
    provider:{send:async op=>{assert.equal(op,'eth_blockNumber');return '0x65'}}}
}
test('second plot costs 250 SEED and 5 hoe points, pinned at review and checked again at submission',async()=>{
  const ctx=context()
  const shown=await expansionQuote(ctx,false,1,100)
  assert.equal(shown.cost,250n*unit)
  assert.equal(shown.wearCost,5n)
  assert.equal(shown.reason,'')
  assert.ok(ctx.blocks.every(b=>b===100))
  ctx.blocks.length=0
  const plan=await planExpansion(ctx,shown)
  assert.deepEqual(plan.steps,[
    {target:'Seed',method:'approve',args:['shop',250n*unit]},
    {target:'Workshop',method:'unlockChecked',args:[false,1,250n*unit,5n]},
  ])
  assert.ok(ctx.blocks.every(b=>b===101))
  await plan.validate()
  ctx.state.hoes=[4n]
  await assert.rejects(plan.validate(),/changed/)
  ctx.state.hoes=[]
  await assert.rejects(plan.validate(),/Workshop/)
  ctx.state.hoes=[0n]
  ctx.state.plot=2
  await assert.rejects(plan.validate(),/changed/)
})
test('all expansions respect level boundaries, balance, pause state and exact quoted amount',async()=>{
  const ctx=context()
  for(const [pen,i] of [[false,0],[false,9],[true,-1],[true,3],[false,1.5]])
    await assert.rejects(expansionQuote(ctx,pen,i))
  for(const [pen,i] of [[false,2],[true,1]]){
    ctx.heldItem=()=>pen?7005:7004
    const later=await expansionQuote(ctx,pen,i)
    assert.match(later.reason,/first/)
    await assert.rejects(planExpansion(ctx,later),/first/)
  }
  ctx.heldItem=()=>7004
  const q=await expansionQuote(ctx,false,1)
  await assert.rejects(planExpansion(ctx,{...q,cost:1n}))
  await assert.rejects(planExpansion(ctx,{...q,wearCost:1n}))
  ctx.state.balance=249n*unit
  await assert.rejects(planExpansion(ctx,q),/1 SEED more/)
  ctx.state.trade=true
  await assert.rejects(planExpansion(ctx,q),/paused/)
  ctx.state.playing=false
  await assert.rejects(planExpansion(ctx,q))
})
test('oldest hoes are combined across NFT transfers, one hammer is spent per pen',async()=>{
  const ctx=context({balance:8000n*unit,allowance:8000n*unit,plot:8,hoes:[98n,48n]})
  const q=await expansionQuote(ctx,false,8)
  assert.equal(q.available,54n)
  assert.match(q.reason,/Workshop/)
  ctx.state.hoes.push(97n)
  const enough=await expansionQuote(ctx,false,8)
  assert.equal(enough.available,57n)
  assert.equal(enough.count,3)
  assert.deepEqual((await planExpansion(ctx,enough)).steps,[{target:'Workshop',method:'unlockChecked',args:[false,8,6000n*unit,55n]}])
  ctx.heldItem=()=>7005
  for(const pen of [0,1,2]){
    ctx.state.pen=pen
    const q=await expansionQuote(ctx,true,pen)
    assert.equal(q.wearCost,1n)
    const plan=await planExpansion(ctx,q)
    assert.match(plan.summary,/break one hammer/)
    assert.deepEqual(plan.steps,[{target:'Workshop',method:'unlockChecked',args:[true,pen,[120n,800n,2000n][pen]*unit,1n]}])
    ctx.state.hammers=[]
    await assert.rejects(plan.validate(),/Workshop/)
    ctx.state.hammers=[0n]
  }
})
test('locked space presents price and tool cost but only the next space is actionable',async t=>{
  const prior=globalThis.document
  t.after(()=>{globalThis.document=prior})
  const make=tag=>({tag,children:[],append(node){this.children.push(node)},setAttribute(){},contains(node){return this.children.includes(node)}})
  globalThis.document={createElement:make}
  const ctx=context(),sent=[]
  ctx.send=plan=>sent.push(plan)
  for(const index of [1,2]){
    const panel=make('article')
    await renderExpansion(panel,ctx,false,index)
    const text=panel.children.map(n=>n.textContent).join(' ')
    assert.match(text,index===1?/250 SEED \+ 5 hoe durability/:/500 SEED \+ 10 hoe durability/)
    const button=panel.children.find(n=>n.tag==='button')
    if(index===1){
      await button.onclick()
      assert.equal(sent[0].steps.at(-1).method,'unlockChecked')
    }else assert.equal(button,undefined)
  }
})
test('plot 7 prices one missing hoe at the board offer, without buying it or adding it to the allowance',async t=>{
  const prior=globalThis.document
  t.after(()=>{globalThis.document=prior})
  globalThis.document={createElement:tag=>({tag,setAttribute(){}})}
  const panel={children:[],append(row){this.children.push(row)},contains(row){return this.children.includes(row)}}
  const tool={id:7004,claimed:true,price:117n*unit}
  const ctx=context({plot:6,hoes:[75n],balance:3500n*unit,tools:[tool],
    npcs:[{enabled:true,actions:1n,categories:1n<<13n}]})
  await renderExpansion(panel,ctx,false,6)
  const text=panel.children.map(n=>n.textContent).join(' ')
  assert.match(text,/Plot 7 \/ 9/)
  assert.match(text,/Need 5 more hoe durability/)
  assert.match(text,/117 SEED.*Total · 3,517 SEED · 17 SEED short/)
  assert.equal(panel.children.some(n=>n.tag==='button'),false)
  const reason=async()=> (await expansionQuote(ctx,false,6)).reason
  tool.claimed=false
  assert.match(await reason(),/free hoe.*Total · 3,400 SEED/)
  tool.claimed=true
  tool.price=0n
  assert.match(await reason(),/No Workshop offer/)
  ctx.state.hoes.push(0n)
  const plan=await planExpansion(ctx,await expansionQuote(ctx,false,6))
  assert.equal(plan.steps[0].args[1],3400n*unit)
  assert.deepEqual(plan.steps.map(x=>x.method),['approve','unlockChecked'])
})
test('tools appear in Collection by current ownership, with independent durability units',()=>{
  const state={items:[0n,0n,0n,0n,1n,0n]}
  assert.equal(albumOwns({collection:'Items',id:7004},state),true)
  assert.equal(albumOwns({collection:'Items',id:7005},state),false)
  state.items[6]=1n
  assert.equal(albumOwns({collection:'Items',id:7006},state),true)
  assert.equal(toolStatus({id:7006,limit:100n,wear:99n}),'1 / 100 durability')
  assert.equal(toolStatus({id:7005,limit:1n,wear:0n}),'1 / 1 durability')
  assert.equal(toolStatus({id:7004,limit:100n,wear:95n}),'5 / 100 durability')
  assert.match(toolStatus({id:7002,limit:100n,wear:20000n,uses:3n}),/^98 \/ 100/)
})
test('1× game days and rainy quests require a living growing crop and an uncredited day',async()=>{
  assert.equal(realSeconds(900n),1800)
  assert.equal(realSeconds(1n),2)
  const p={used:true},s={journey:{garden:{plots:[p]}},weather:1,day:2n}
  const task={expiresDay:7n,water:true,progress:1n,units:3n,lastWaterDay:1n}
  const board={currentDay:async()=>2n,recordRain:{staticCall:async options=>assert.equal(options.from,'player')}}
  const plan=rainPlan({state:s,account:'player',c:{NpcBoard:board}},task)
  assert.deepEqual(plan.steps,[{target:'NpcBoard',method:'recordRain',args:[]}])
  await plan.validate()
  for(const weather of [0,1,2,3]){
    s.weather=weather
    assert.equal(canRecordRain(s,task),[1,2].includes(weather))
  }
  s.weather=2
  for(const patch of [{water:false},{expiresDay:s.day},{progress:3n},{lastWaterDay:s.day}])
    assert.equal(canRecordRain(s,{...task,...patch}),false)
  p.mature=true
  await assert.rejects(plan.validate())
  p.mature=false
  p.dead=true
  assert.equal(canRecordRain(s,task),false)
  p.dead=false
  board.currentDay=async()=>3n
  await assert.rejects(plan.validate())
})

test('Workshop groups free claims, shows the correct gear and quotes one replacement at a time',async t=>{
  const {renderErrands}=await import('../game/errands.mjs')
  const {vendors}=await import('../game/tool-actions.mjs')
  const original=globalThis.document
  t.after(()=>{globalThis.document=original})
  const make=tag=>({tag,style:{},children:[],setAttribute(){},append(el){this.children.push(el);el.parentNode=this},
    replaceChildren(el){this.children=[];if(el)this.append(el)},all(){return [this,...this.children.flatMap(n=>n.all())]}})
  globalThis.document={createElement:make,createDocumentFragment:()=>make('fragment')}
  const host=make('main'),npc={id:2n,name:'Workshop',categories:0xff00n,actions:1n,enabled:true}
  const rows=['Watering can','Bucket','Hoe','Hammer','Sickle'].map((name,i)=>({collection:'Items',name,id:7002+i,image:name+'.svg'}))
  const tools=rows.map(({id},i)=>({id,price:[20n,20n,120n,80n,20n][i]*unit,version:3n,limit:id===7005?1n:100n,claimed:false,held:0n,wear:0n,uses:0n}))
  const state={playing:true,active:true,npcs:[npc],offers:[],tasks:[],tools,day:0n,allowance:0n,balance:1000n*unit}
  const sent=[],ctx={state,rows,section:'npc',detail:{site:'market',npcId:2},send:p=>sent.push(p),a:{Workshop:'shop'}}
  const control=text=>host.all().find(b=>b.tag==='button'&&b.textContent===text)
  for(const [i,tool] of tools.entries()){
    const seller={...npc,categories:1n<<BigInt(11+i)}
    for(const t of tools)assert.equal(vendors([seller],t.id).length,Number(tool===t))
  }
  renderErrands(host,ctx)
  await control('Claim 5 free tools').onclick()
  assert.deepEqual(sent[0].steps,tools.map(t=>({target:'Workshop',method:'claimToolAt',args:[2n,t.id]})))
  assert.equal(control('Buy · 80 SEED'),undefined)
  tools[3].claimed=true
  renderErrands(host,ctx)
  await control('Claim 4 free tools').onclick()
  assert.equal(sent[1].steps.length,4)
  await control('Buy · 80 SEED').onclick()
  assert.deepEqual(sent[2].steps,[{target:'Seed',method:'approve',args:['shop',80n*unit]},
    {target:'Workshop',method:'buyToolAt',args:[2n,7005,80n*unit,3n]}])
  state.allowance=120n*unit
  tools[2].claimed=true
  renderErrands(host,ctx)
  await control('Buy · 120 SEED').onclick()
  assert.deepEqual(sent[3].steps,[{target:'Workshop',method:'buyToolAt',args:[2n,7004,120n*unit,3n]}])
  assert.equal(control('Buy · 20 SEED'),undefined)
  state.allowance=0n
  tools[4].claimed=true
  renderErrands(host,ctx)
  await control('Buy · 20 SEED').onclick()
  assert.deepEqual(sent[4].steps,[{target:'Seed',method:'approve',args:['shop',20n*unit]},
    {target:'Workshop',method:'buyToolAt',args:[2n,7006,20n*unit,3n]}])
})

test('expansion revisits the current full tool life and allows a last point after a cap cut',async()=>{
  const ctx=context({hammerLimit:5n,hoeLimit:55n,hoes:[99n,51n]})
  const q=await expansionQuote(ctx,false,1)
  assert.equal(q.available,5n)
  assert.equal(q.count,2)
  ctx.heldItem=()=>7005
  const quote=await expansionQuote(ctx,true,0)
  const plan=await planExpansion(ctx,quote)
  assert.match(plan.summary,/use 1 hammer durability/)
  ctx.state.hammerLimit=1n
  await assert.rejects(plan.validate(),/changed/)
})

test('Expansion checks discounted durability while the transaction pins the full rule price. Exhaustion prevents approval.',async()=>{
  const {vitalityDefaults}=await import('../game/vitality.mjs')
  const ctx=context({balance:8000n*unit,plot:8,hoes:[47n],vitals:{}})
  let energy=9000n
  ctx.c.Village={staminaVersion:()=>5n,routineClock:()=>[0n,0n,0n],vitalityRules:()=>[vitalityDefaults.map(BigInt),1n],satietyClock:()=>[true,2000n,20n,10000n,90n],vitals:()=>[energy,10000n,false,0n,0n,1n]}
  const q=await expansionQuote(ctx,false,8)
  assert.equal(q.wear,53n)
  assert.equal(q.reason,'')
  const plan=await planExpansion(ctx,q)
  assert.equal(plan.steps.at(-1).args.at(-1),55n)
  energy=999n
  await assert.rejects(plan.validate(),/Exhausted/)
})

test('both expansion panels and wallet checks require the matching selected tool',async t=>{
  const prior=globalThis.document
  t.after(()=>{globalThis.document=prior})
  const make=tag=>({tag,children:[],append(node){this.children.push(node)},setAttribute(){},contains(node){return this.children.includes(node)}})
  globalThis.document={createElement:make}
  for(const [pen,index,id] of [[false,1,7004],[true,0,7005]]){
    const ctx=context(),sent=[]
    ctx.send=plan=>sent.push(plan)
    const q=await expansionQuote(ctx,pen,index)
    for(const hand of [null,7002,pen?7004:7005]){
      ctx.heldItem=()=>hand
      const host=make('article')
      await renderExpansion(host,ctx,pen,index)
      assert.ok(!host.children.some(n=>n.tag==='button'))
      assert.match(host.children.at(-1).textContent,pen?/Select the hammer/:/Select the hoe/)
      await assert.rejects(planExpansion(ctx,q),/hotbar/)
    }
    ctx.heldItem=()=>id
    const host=make('article')
    await renderExpansion(host,ctx,pen,index)
    const button=host.children.find(n=>n.tag==='button')
    await button.onclick()
    assert.equal(sent.length,1)
    await sent[0].validate()
    ctx.heldItem=()=>null
    await button.onclick()
    assert.equal(sent.length,1)
    await assert.rejects(sent[0].validate(),/hotbar/)
    ctx.heldItem=()=>id
    const pending=sent[0].validate()
    ctx.heldItem=()=>null
    await assert.rejects(pending,/hotbar/)
  }
})
