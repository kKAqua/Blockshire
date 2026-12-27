import {test} from 'node:test'
import assert from 'node:assert/strict'
import {listPlan,orderPlan,shopQuote,shopPlan,craftPlan,parsePrice,renderMarket} from '../game/market.mjs'
import {quoteBlock,simulateTrade} from '../game/commodity.mjs'

const unit = 10n**18n
const addr = i=>'0x'+String(i).repeat(40)
const a = {Farm:addr(1),Items:addr(2),Wildlife:addr(3),GenesisCharacters:addr(4),Houses:addr(5),Farms:addr(6),
  Marketplace:addr(7),OfficialStore:addr(8),BuybackTreasury:addr(9)}
const account = addr('a'), seller = addr('b')
const rows = [{collection:'Farm',name:'Wheat',id:'4000',category:'Crop'},
  {collection:'Wildlife',name:'Clover Bunny',id:'2',category:'Pet'}]
function setup() {
  const npc = {name:'Produce <Vendor>',id:3n,enabled:true,categories:1n<<5n,actions:3n}
  const order = {seller,asset:a.Farm,tokenId:4000n,quantity:9n,remaining:7n,expiry:1200n,version:1n,unitPrice:5n*unit}
  const terms = {sale:7n*unit,buyback:4n*unit,dailyUnits:12n,dailyBudget:50n*unit,enabled:true,version:2n}
  const m = {npc,order,terms,status:1n,prior:0n,stock:4n,held:10n,balance:200n*unit,allowance:0n,
    reserve:30n*unit,used:1n,spent:4n*unit,groupSpent:20n*unit,budget:44n*unit,approved:false}
  const c = {
    Seed:{availableReserve:()=>m.reserve,balanceOf:()=>m.balance,allowance:()=>m.allowance},
    Marketplace:{orderFeeBps:()=>200n,FEE_BPS:()=>m.fee??200n,runner:{getBlockNumber:()=>100},status:()=>m.status,order:()=>m.order,latest:()=>m.prior,
      orderCount:()=>1n,page:()=>[[m.order],[m.status]],quote:(id,n)=>[n*5n*unit,n*unit/10n,n*49n*unit/10n]},
    Genesis:{checkOpen:()=>{},requireService:()=>{},active:()=>true,
      assetTraits:(asset,id)=>asset===a.Wildlife?{typeId:2n,generation:1n,category:3n}:
        {typeId:id,generation:1n,category:5n}},
    Farm:{isApprovedForAll:()=>m.approved,balanceOf:()=>m.held},
    Wildlife:{isApprovedForAll:()=>false,getApproved:()=>addr(0),ownerOf:()=>account},
    NpcBoard:{npcs:()=>m.npc},
    OfficialStore:{quote:()=>['key',5n,{...m.terms}],stock:()=>[m.stock,4n,'key'],
      pricing:()=>[m.terms,m.budget,m.used,m.spent,m.groupSpent]},
    TalentLogic:{itemRevision:()=>0n,materialCost:id=>id===4000n?2n:0n},
    Workshop:{recipe:()=>[7001n,2n]}, Homestead:{canPlay:()=>true}
  }
  const sent=[]
  return {m,c,a,account,rows,state:{active:true,playing:true,npcs:[npc],balance:m.balance,blockTag:100,goods:Array(22).fill(10n),journey:{garden:{stock:Array(32).fill(10n)}}},
    detail:{npcId:3},send:x=>sent.push(x),sent,refresh:async()=>{}}
}

test('exact SEED pricing rejects exponent notation, rounding, zero and uint128 overflow',()=>{
  assert.equal(parsePrice('1'),unit)
  assert.equal(parsePrice('1000'),1000n*unit)
  for(const v of ['1.000000000000000001','0.000000000000000001','2.5','1.0','0','-1','00','1.0000000000000000001','1e7','1,000','Infinity','0x12','',String(1n<<69n)])
    assert.throws(()=>parsePrice(v))
})

test('listings approve the market, bind exact terms and reject stale or excessive inventory',async()=>{
  const ctx=setup(), list=()=>listPlan(ctx,'Farm',4000,'4','2',1800)
  const offer=await list()
  assert.deepEqual(offer.steps,[
    {target:'Farm',method:'setApprovalForAll',args:[a.Marketplace,true]},
    {target:'Marketplace',method:'listAtFee',args:[a.Farm,4000n,4n,2n*unit,1900n,200n]}
  ])
  assert.match(offer.summary,/7.84 SEED.*0.16 SEED/)
  assert.match(offer.summary,/ongoing transfer permission/)
  ctx.m.approved=true
  assert.equal((await list()).steps.length,1)
  ctx.m.held=2n
  await assert.rejects(list(),/do not own/)
  ctx.m.held=5n
  ctx.m.prior=7n
  await assert.rejects(list(),/Cancel listing/)
  ctx.m.status=6n
  await assert.rejects(list(),/Cancel listing/)
  await assert.rejects(listPlan(ctx,'Seed',4000,2,'4',1800))
  await assert.rejects(listPlan(ctx,'Farm',4000,'2.5','4',1800))
})

test('ERC721 permission is restricted to the held token, artwork uses design ID',async()=>{
  const ctx=setup()
  const offer=await listPlan(ctx,'Wildlife',91,1,'20',43200)
  assert.match(offer.title,/Clover Bunny #91/)
  assert.deepEqual(offer.steps[0],{target:'Wildlife',method:'approve',args:[a.Marketplace,91n]})
  assert.equal(offer.steps[1].args[1],91n)
  await assert.rejects(listPlan(ctx,'Wildlife',91,2,'20',43200))
  ctx.c.Wildlife.ownerOf=()=>seller
  await assert.rejects(listPlan(ctx,'Wildlife',91,1,'20',43200))
})

test('partial purchases pin recipient and exact spend, reject self-trades or changed orders',async()=>{
  const ctx=setup(), shown={...ctx.m.order}
  const buy=(count=2)=>orderPlan(ctx,1,shown,count,'buy')
  assert.deepEqual((await buy()).steps,[
    {target:'Seed',method:'approve',args:[a.Marketplace,10n*unit]},
    {target:'Marketplace',method:'buy',args:[1n,2n,10n*unit,account]}
  ])
  ctx.m.allowance=10n*unit
  assert.equal((await buy()).steps.length,1)
  await assert.rejects(buy(8))
  await assert.rejects(buy(-1))
  ctx.account=seller
  await assert.rejects(buy())
  ctx.account=account
  ctx.m.order.version++
  await assert.rejects(buy())
  ctx.m.order.version--
  ctx.m.balance=1n
  await assert.rejects(buy(),/need/)
  ctx.m.balance=500n*unit
  ctx.c.Marketplace.quote=()=>[9n*unit,1n*unit,8n*unit]
  await assert.rejects(buy())
})

test('only sellers can cancel open and unapproved orders, even while trading is paused',async()=>{
  const ctx=setup(), cancel=()=>orderPlan(ctx,1,ctx.m.order,null,'cancel')
  ctx.c.Genesis.checkOpen=()=>{throw Error('Paused')}
  await assert.rejects(cancel())
  ctx.account=seller
  for(const status of [1n,6n]){
    ctx.m.status=status
    assert.deepEqual((await cancel()).steps,[{target:'Marketplace',method:'cancel',args:[1n]}])
  }
  for(const status of [0n,2n,3n,4n,5n]){
    ctx.m.status=status
    await assert.rejects(cancel())
  }
})

test('official purchases cover only current stock and the displayed price version',async()=>{
  const ctx=setup(), shown=await shopQuote(ctx,3,'Farm',4000)
  const buy=()=>shopPlan(ctx,shown,2,'buy')
  assert.deepEqual((await buy()).steps,[
    {target:'Seed',method:'approve',args:[a.OfficialStore,14n*unit]},
    {target:'OfficialStore',method:'buyAt',args:[3n,a.Farm,4000n,2n,14n*unit,2n]}
  ])
  ctx.m.stock=1n
  await assert.rejects(buy(),/stock/)
  ctx.m.stock=4n
  ctx.m.terms.version++
  await assert.rejects(buy(),/changed/)
  ctx.m.terms.version--
  ctx.m.npc.enabled=false
  await assert.rejects(buy())
})

test('buyback observes individual, category, daily, treasury and player limits',async()=>{
  const ctx=setup(), shown=await shopQuote(ctx,3,'Farm',4000)
  const sell=()=>shopPlan(ctx,shown,4,'sell')
  assert.equal(shown.capacity,6n)
  assert.deepEqual((await sell()).steps,[
    {target:'Farm',method:'setApprovalForAll',args:[a.OfficialStore,true]},
    {target:'OfficialStore',method:'sellAt',args:[3n,a.Farm,4000n,4n,16n*unit,2n]}
  ])
  for (const [field,value] of [['used',9n],['spent',44n*unit],['groupSpent',35n*unit],['reserve',14n*unit],['held',3n]]) {
    const old=ctx.m[field]
    ctx.m[field]=value
    await assert.rejects(sell())
    ctx.m[field]=old
  }
  ctx.m.terms.enabled=false
  await assert.rejects(sell())
  const closed=await shopQuote(ctx,3,'Farm',4000)
  assert.equal(closed.capacity,0n)
  assert.equal((await shopPlan(ctx,closed,1,'buy')).steps.at(-1).method,'buyAt')
})

test('the official shop only relists crops and animal products, and rechecks the approved trade',async()=>{
  for(const [id,category,restocks] of [[4000,5n,true],[6000,7n,true],[3000,4n,false],[5000,6n,false]]){
    const ctx=setup(),{m,c}=ctx
    m.npc.categories=1n<<category
    c.Genesis.assetTraits=(_,id)=>({typeId:id,generation:1n,category})
    c.OfficialStore.quote=()=>['key',category,{...m.terms}]
    const q=await shopQuote(ctx,3,'Farm',id)
    assert.equal(q.restocks,restocks)
    const sell=await shopPlan(ctx,q,1,'sell')
    assert.equal(sell.summary.includes('for resale'),restocks)
    assert.deepEqual(sell.steps.map(step=>step.method),['setApprovalForAll','sellAt'])
    await sell.validate()
    m.approved=true
    await assert.rejects(sell.validate(),/Permissions changed/)
    m.approved=false
    m.reserve=0n
    await assert.rejects(sell.validate(),/limit/)
    const buy=await shopPlan(ctx,q,1,'buy')
    await buy.validate()
    m.stock=0n
    await assert.rejects(buy.validate(),/stock/)
  }
})

test('sale quantity never exceeds listed or held inventory, even with an unlisted reserve',async()=>{
  const ctx=setup()
  for(const [held,listed,expected] of [[5n,1n,1n],[0n,4n,0n],[6n,0n,0n]]){
    ctx.c.OfficialStore.stock=()=>[held,listed,'key']
    const q=await shopQuote(ctx,3,'Farm',4000)
    assert.equal(q.stock,expected)
    await assert.rejects(shopPlan(ctx,q,expected+1n,'buy'),/stock/)
  }
})

test('crafting requires current recipe, stock, playable state and merchant service',async()=>{
  const ctx=setup(), recipe={input:4000n,amount:2n,output:7001n}
  const make=()=>craftPlan(ctx,2,recipe)
  assert.deepEqual((await make()).steps,[{target:'Workshop',method:'craftAtCost',args:[2n,4000n,2n]}])
  ctx.m.held=1n
  await assert.rejects(make())
  ctx.m.held=5n
  await assert.rejects(craftPlan(ctx,2,{...recipe,input:7002n}))
  await assert.rejects(craftPlan(ctx,2,{...recipe,output:7000n}))
  ctx.c.Homestead.canPlay=()=>false
  await assert.rejects(make())
  ctx.c.Homestead.canPlay=()=>true
  ctx.c.Genesis.requireService=()=>{throw Error('Not offered')}
  await assert.rejects(make(),/Not offered/)
})

function marketHost(t){
  const prior=globalThis.document
  const make=tag=>({tag,children:[],style:{},value:tag==='select'?'0':'',
    append(el){this.children.push(el)},replaceChildren(){this.children=[]},setAttribute(){},addEventListener(){},
    all(){return [this,...this.children.flatMap(n=>n.all())]},contains(node){return this.all().includes(node)},
    querySelectorAll(){return this.all().filter(n=>['button','input','select'].includes(n.tag) && !n.disabled)},
    set innerHTML(x){assert.fail('Unexpected markup '+x)}})
  globalThis.document={createElement:make}
  t.after(()=>{globalThis.document=prior})
  const ctx=setup(), host=make('main'), byText=label=>host.all().find(el=>el.textContent===label)
  const click=async label=>{const node=byText(label);assert.ok(node && !node.disabled,label);await node.onclick()}
  return {ctx,host,byText,click}
}

test('market, store and crafting UI route only selected actions, NPC names remain plain text',async t=>{
  const {ctx,host,byText,click}=marketHost(t)
  await renderMarket(host,{...ctx,section:'market'})
  await click('Buy')
  assert.equal(ctx.sent.at(-1).steps.at(-1).method,'buy')
  await click('Sell')
  assert.ok(byText('Create listing'))
  await renderMarket(host,{...ctx,section:'store'})
  assert.ok(byText('Produce <Vendor> · Shop'))
  assert.ok(byText('The shop puts produce sold by players straight back on sale.'))
  assert.ok(byText('10 in your wallet · 4 for sale'))
  await click('Sell')
  assert.equal(ctx.sent.at(-1).steps.at(-1).method,'sellAt')
  // Newer stock can include simultaneous purchases. Re-read the selected
  // item even after it drops below the remaining owned crop in the picker.
  ctx.rows=[...rows,{collection:'Farm',name:'Corn',id:'4001',category:'Crop'}]
  ctx.state.journey.garden.stock[16]=0n
  ctx.c.OfficialStore.stock=(_,id)=>[ctx.m.stock,id===4000n?3n:1n,'key']
  ctx.m.held=0n
  await renderMarket(host,{...ctx,section:'store'})
  assert.ok(byText('Wheat'))
  assert.ok(byText('0 in your wallet · 3 for sale'))
  assert.ok(byText('Sell').disabled)
  await click('Buy')
  assert.equal(ctx.sent.at(-1).steps.at(-1).args[2],4000n)
  ctx.m.terms.enabled=false
  ctx.m.stock=0n
  await renderMarket(host,{...ctx,section:'store'})
  assert.ok(byText('Out of stock').disabled)
  assert.ok(byText('Buyback is closed for this item.'))
  const workshop=setup()
  workshop.m.npc.actions=7n
  workshop.m.npc.categories=1n<<10n
  await renderMarket(host,{...workshop,section:'craft'})
  await click('Craft')
  assert.equal(workshop.sent.at(-1).steps.at(-1).method,'craftAtCost')
})

async function tomatoes(t){
  const ui=marketHost(t),{ctx,host}=ui
  ctx.rows=[{collection:'Farm',name:'Tomato',id:'4003',category:'Crop'}]
  ctx.a={...a,Monetary:addr('c')}
  ctx.section='store'
  ctx.embedded=true
  Object.assign(ctx.m,{held:5n,approved:true})
  ctx.c.NpcBoard.requireService=()=>{}
  const cent=unit/100n
  ctx.c.Monetary={
    pools:()=>[240n,216000n],
    quote:(_,buy)=>buy?[904n*cent,10n*cent,914n*cent]:[896n*cent,9n*cent,887n*cent]
  }
  await renderMarket(host,ctx)
  assert.ok(ui.byText('5 in your wallet · 240 in pool · 2160 SEED reserve'))
  return ui
}

test('Produce Vendor uses one block and one pool read per sale, then rechecks before signing',async t=>{
  const {ctx,click}=await tomatoes(t)
  let height=101,pools=0
  ctx.provider={getBlockNumber:()=>height}
  ctx.readAt=block=>{
    assert.equal(block,height)
    return Object.fromEntries(['Monetary','Genesis','Farm','NpcBoard'].map(key=>[key,
      Object.fromEntries(Object.entries(ctx.c[key]).map(([name,fn])=>[name,(...args)=>{
        assert.deepEqual(args.pop(),{blockTag:height},name)
        if(name==='pools')pools++
        if(name==='requireService')assert.deepEqual(args,[0,5n,1])
        if(name==='quote')assert.deepEqual(args,[4003n,false,1n])
        return fn(...args)
      }]))]))
  }
  await click('Review sale')
  assert.equal(ctx.sent.length,1)
  const [plan]=ctx.sent
  assert.equal(plan.title,'Sell Tomato')
  assert.match(plan.summary,/Receive 8\.87 SEED.*Gross 8\.96 SEED.*tax 0\.09 SEED.*0\.41%.*Minimum receipt 8\.69 SEED/)
  assert.equal(plan.steps.length,1)
  const [step]=plan.steps
  assert.equal(step.target,'Monetary')
  assert.equal(step.method,'trade')
  assert.deepEqual(step.args.slice(0,4),[4003n,false,1n,869n*unit/100n])
  height++
  await plan.validate()
  assert.equal(pools,2)
  ctx.m.approved=false
  await assert.rejects(plan.validate,/Permissions changed/)
  ctx.m.held=0n
  await assert.rejects(plan.validate,/wallet/)
  assert.equal(ctx.sent.length,1)
})

test('a delayed quote unlocks the same form, retry opens one review, late result does nothing',async t=>{
  const {ctx,host,byText,click}=await tomatoes(t)
  const button=byText('Review sale'),input=host.all().find(n=>n.tag==='input')
  const quote=ctx.c.Monetary.quote
  let expire,finish,reads=0
  const timeout=setTimeout
  t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{
    if(ms!==12000)return timeout(fn,ms,...args)
    expire=fn
  })
  ctx.c.Monetary.quote=async(...args)=>{
    if(++reads===1)await new Promise(resolve=>{finish=resolve})
    return quote(...args)
  }
  const first=button.onclick()
  assert.equal(button.textContent,'Checking sale…')
  assert.ok(button.disabled&&input.disabled)
  await button.onclick()
  assert.equal(reads,1)
  expire()
  await first
  assert.ok(byText('Price check timed out. Nothing sent. Try again.'))
  assert.ok(!button.disabled&&!input.disabled)
  assert.equal(ctx.sent.length,0)
  await click('Review sale')
  finish()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(ctx.sent.length,1)
  assert.equal(reads,2)
})

test('sell one tomato then all four without Refresh, even with a lagging RPC and a fast device clock',async t=>{
  const {ctx,click}=await tomatoes(t)
  const now=Math.floor(Date.now()/1000),cent=unit/100n
  t.mock.method(Date,'now',()=>now*1000)
  const tags=[]
  ctx.provider={send:async(method,[tag,full])=>{
    assert.equal(method,'eth_getBlockByNumber')
    assert.equal(full,false)
    tags.push(tag)
    const number=tag==='latest'?'0x64':tag
    return {number,timestamp:'0x'+(now-(number==='0x64'?6:4)).toString(16)}
  }}
  await click('Review sale')
  const first=ctx.sent[0]
  await first.validate()
  assert.equal(first.steps[0].args[4],BigInt(now-6+115))
  // The latest node is still at block 100 after the receipt at 101.
  ctx.state.blockTag=101
  ctx.m.held=4n
  ctx.c.Monetary.pools=(_,at)=>{
    assert.deepEqual(at,{blockTag:101})
    return [241n,215104n]
  }
  ctx.c.Monetary.quote=(_,buy,n,at)=>{
    assert.deepEqual([buy,n,at],[false,4n,{blockTag:101}])
    return [3511n*cent,36n*cent,3475n*cent]
  }
  const shown=await shopQuote(ctx,3,'Farm',4003)
  assert.equal(shown.owned,4n)
  const second=await shopPlan(ctx,shown,4,'sell')
  await second.validate()
  assert.match(second.summary,/Receive 34\.75 SEED/)
  assert.deepEqual(second.steps[0].args,[4003n,false,4n,3405n*cent,BigInt(now-4+115)])
  assert.deepEqual(tags.slice(-6),Array(3).fill(['latest','0x65']).flat())
  ctx.provider.send=async()=>({number:'0x64',timestamp:'0x1'})
  await assert.rejects(second.validate,/current market block/)
  ctx.provider.send=async()=>({number:'0x65'})
  await assert.rejects(quoteBlock(ctx),/current market block/)
})

test('only the failed read-only trade simulation can repeat, with identical terms and an explicit block',async()=>{
  const account=addr('d'),calls=[],now=Math.floor(Date.now()/1000)
  const args=[4003n,false,4n,3405n*unit/100n,BigInt(now+100)]
  const provider={send:async method=>{
    assert.equal(method,'eth_getBlockByNumber')
    return {number:'0x65',timestamp:'0x'+now.toString(16)}
  }}
  const trade={staticCall:async(...params)=>{
    calls.push(params)
    if(!params.at(-1).blockTag)throw Object.assign(Error('stale'),{code:'CALL_EXCEPTION'})
    return true
  }}
  assert.equal(await simulateTrade({trade},args,{from:account},provider,{blockTag:101}),true)
  assert.deepEqual(calls,[[...args,{from:account}],[...args,{from:account,blockTag:101}]])
  let attempts=0
  trade.staticCall=async()=>{attempts++;throw Object.assign(Error('revert'),{code:'CALL_EXCEPTION'})}
  await assert.rejects(simulateTrade({trade},args,{from:account},provider),/unavailable after sync/)
  assert.equal(attempts,2)
  trade.staticCall=async()=>{attempts++;throw Object.assign(Error('declined'),{code:4001})}
  await assert.rejects(simulateTrade({trade},args,{from:account},provider),/declined/)
  assert.equal(attempts,3)
})

test('quote failures stay next to Trade, hidden panels and expired counters cannot open checkout',async t=>{
  const {ctx,host,byText,click}=await tomatoes(t)
  const quote=ctx.c.Monetary.quote
  ctx.c.Monetary.quote=()=>{throw Object.assign(Error('revert'),{code:'CALL_EXCEPTION'})}
  await click('Review sale')
  const feedback=byText('No quote available. Check the quantity or refresh the shop.')
  assert.ok(feedback&&!feedback.hidden)
  assert.ok(host.all().indexOf(feedback)>host.all().indexOf(byText('Review sale')))
  ctx.c.Monetary.quote=quote
  host.closest=()=>({})
  await click('Review sale')
  host.closest=()=>null
  ctx.checkCounter=()=>{throw Error('Reopen Trade.')}
  await click('Review sale')
  assert.ok(byText('Reopen Trade.'))
  assert.equal(ctx.sent.length,0)
  ctx.checkCounter=()=>{}
  await click('Review purchase')
  assert.equal(ctx.sent.length,1)
  assert.equal(ctx.sent[0].title,'Buy Tomato')
  assert.deepEqual(ctx.sent[0].steps.map(s=>s.method),['approve','trade'])
})

test('new recipes name and bind the exact material cost in the wallet',async()=>{
  const ctx=setup()
  ctx.c.Workshop.recipe=()=>[7000n,3n]
  const plan=await craftPlan(ctx,2n,{input:6010n,amount:3n,output:7000n})
  assert.deepEqual(plan.steps[0].args,[2n,6010n,3n])
  ctx.c.Workshop.recipe=()=>[7000n,4n]
  await assert.rejects(plan.validate(),/recipe/)
})

test('the listing fee shown to a seller is bound in calldata and checked at review',async()=>{
  const ctx=setup()
  ctx.m.fee=759n
  const tx=await listPlan(ctx,'Farm',4000,'4','25',1800)
  assert.match(tx.summary,/92.41 SEED.*7.59% fee/)
  assert.equal(tx.steps.at(-1).args[5],759n)
  await tx.validate()
  ctx.m.fee=0n
  await assert.rejects(tx.validate(),/fee changed/)
  await assert.rejects(listPlan(ctx,'Farm',4000,'4','25',1800),/Invalid marketplace fee/)
  ctx.m.fee=200n
  await assert.rejects(listPlan(ctx,'Farm',4000,'4','0.000000000000000049',1800),/whole SEED/)
  assert.match((await listPlan(ctx,'Farm',4000,'4','1',1800)).summary,/3.92 SEED/)
  const min=await listPlan(ctx,'Farm',4000,'1','2',1800)
  assert.match(min.summary,/treasury receives 0.04 SEED/)
  const normal=await listPlan(ctx,'Farm',4000,'4','25',1800)
  assert.match(normal.summary,/98 SEED.*2% fee.*treasury receives 2 SEED/)
  const buy=await orderPlan(ctx,1,ctx.m.order,'2','buy')
  assert.match(buy.summary,/Total 10 SEED.*Seller receives 9.8 SEED.*Treasury receives 0.2 SEED/)
  ctx.c.Marketplace.quote=()=>[10n*unit,0n,10n*unit]
  await assert.rejects(orderPlan(ctx,1,ctx.m.order,'2','buy'))
})

test('each partial sale must leave positive proceeds and pay the exact rounded fee',async()=>{
  const ctx=setup()
  ctx.m.fee=5001n
  await listPlan(ctx,'Farm',4000,'4','2',1800)
  assert.match((await listPlan(ctx,'Farm',4000,'4','3',1800)).summary,/Receive 5.99 SEED.*one by one.*5.96 SEED/)
  ctx.m.fee=9999n
  await assert.rejects(listPlan(ctx,'Farm',4000,'4','99',1800),/100 SEED/)
  await listPlan(ctx,'Farm',4000,'4','100',1800)
  ctx.m.fee=10000n
  await assert.rejects(listPlan(ctx,'Farm',4000,'4','10000',1800),/Invalid marketplace fee/)
  const plan=await orderPlan(ctx,1,ctx.m.order,2,'buy')
  await plan.validate()
  ctx.m.allowance=10n*unit
  await assert.rejects(plan.validate)
  ctx.m.allowance=0n
  for(const fee of [unit/2n,2n*unit]){
    ctx.c.Marketplace.quote=()=>[10n*unit,fee,10n*unit-fee]
    await assert.rejects(orderPlan(ctx,1,ctx.m.order,2,'buy'))
  }
  ctx.m.terms.sale+=1n
  await assert.rejects(shopQuote(ctx,3,'Farm',4000))
})

test('farm listings approve exactly one serial and show its live transferable progress before review',async()=>{
  const ctx=setup(),id=9n*2n**32n+2n
  ctx.rows=[{name:'Snow field',id:'2',collection:'Farms'}]
  let planted=4n
  Object.assign(ctx.c,{FarmRoster:{},Farms:ctx.c.Wildlife,Habitat:{repairedFarm:n=>n===id}})
  ctx.c.Workshop.expansionOf=n=>{assert.equal(n,id);return [8n,3n]}
  ctx.c.Homestead.plantedOn=()=>planted
  ctx.c.Genesis.assetTraits=()=>({typeId:2n,generation:1n,category:2n})
  const offer=await listPlan(ctx,'Farms',id,1,1800,1800)
  assert.equal(offer.title,'List Snow field #'+id)
  assert.match(offer.summary,/8\/9 plots · 3\/3 pens · 4 planted · Crossing repaired/)
  assert.deepEqual(offer.steps[0],{target:'Farms',method:'approve',args:[a.Marketplace,id]})
  assert.equal(offer.steps[1].args[1],id)
  await offer.validate()
  planted=3n
  await assert.rejects(offer.validate(),/Farm progress changed/)
  await assert.rejects(listPlan(ctx,'Farms',id,2,1800,1800),/unique token/)
})
test('listed characters disclose their starter eligibility, even for character zero',async()=>{
  const ctx=setup()
  let granted=false,name=''
  Object.assign(ctx.c,{FarmRoster:{},GenesisCharacters:ctx.c.Wildlife,
    PaidDraw:{characterName:()=>name,everEquipped:id=>{assert.equal(id,0n);return granted}}})
  ctx.c.Genesis.assetTraits=()=>({typeId:0n,generation:1n,category:0n})
  const quote=()=>listPlan(ctx,'GenesisCharacters',0n,1,1800,1800)
  const offer=await quote()
  assert.match(offer.summary,/First equip enables starter planting/)
  assert.match(offer.summary,/Unnamed · Renamed · No/)
  await offer.validate()
  granted=true
  await assert.rejects(offer.validate(),/Character status changed/)
  const used=await quote()
  assert.match(used.summary,/cannot be transferred/)
  name='Aqua'
  await assert.rejects(used.validate(),/Character status changed/)
  assert.match((await quote()).summary,/Named · Renamed · Yes · Aqua stays with the NFT/)
})

test('Wheat Beer goes through player listings and partial purchases only',async()=>{
  const ctx=setup()
  ctx.rows=[...ctx.rows,{collection:'Farm',id:'6100',name:'Wheat Beer',category:'Product'}]
  ctx.state.beer={units:10n}
  const plan=await listPlan(ctx,'Farm',6100,'3','12',1800)
  assert.match(plan.title,/Wheat Beer/)
  assert.deepEqual(plan.steps.at(-1).args,[a.Farm,6100n,3n,12n*unit,1900n,200n])
  ctx.m.order.tokenId=6100n
  const buy=await orderPlan(ctx,1,ctx.m.order,'1','buy')
  assert.match(buy.title,/Wheat Beer/)
  assert.equal(buy.steps.at(-1).method,'buy')
  await assert.rejects(shopQuote(ctx,3,'Farm',6100),/player market/)
})

test('house orders show only bound furnishings and revalidate the layout revision before payment',async()=>{
  const ctx=setup()
  ctx.provider={getBlockNumber:()=>120}
  Object.assign(ctx.m.order,{asset:a.Houses,tokenId:0n,remaining:1n,quantity:1n})
  let version=2n
  ctx.c.Furniture={layout:(id,at)=>{
    assert.equal(id,0n);assert.equal(at.blockTag,120)
    return [version,[2189646849n,2n]]
  },issued:()=>true}
  const plan=await orderPlan(ctx,1,ctx.m.order,'1','buy')
  assert.match(plan.summary,/Hearth bed #1001/)
  assert.doesNotMatch(plan.summary,/1002/)
  await plan.validate()
  version++
  await assert.rejects(plan.validate(),/changed/)
})
