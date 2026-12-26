import {funded,balanced} from './helpers/equipped.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {playerAction} from '../game/actions.mjs'
import {act,createPractice,syncPracticeRepair} from '../game/practice.mjs'
import {practiceQuote,practiceWish,wishRewards,walletQuote,wishPlan,showWish,bindWish} from '../game/plaza-wish.mjs'

const unit=10n**18n
test('strict practice age and finite stock, no charge on failure or per-farm leakage',()=>{
  const s=funded(true)
  s.tick=27000
  assert.throws(()=>practiceWish(s,1,0n),/30 game days/)
  s.tick++
  assert.throws(()=>practiceWish(s,2,0n),/Choose/)
  assert.equal(s.seed,1000)
  const q=practiceQuote(s,1)
  assert.equal(q.count,32n)
  assert.equal(q.available,32n)
  assert.equal(q.globalLimit,13n)
  assert.equal(q.value,(16n*8n+9n*20n+5n*50n+2n*92n)*unit)
  const top=practiceWish(s,10,practiceQuote(s,10).total-1n)
  assert.equal(top.id,6010)
  assert.deepEqual(wishRewards(s),[{id:6010,count:1}])
  const after=practiceQuote(s,1)
  assert.equal(after.value,q.value-92n*unit)
  assert.equal(after.reserve,q.reserve+10n*unit)
  assert.equal(after.count,q.count-1n)
  assert.equal(after.playerUsed,1n)
  assert.equal(after.ticksLeft,26999n)
  s.tick=53999
  for(const n of [1,5,10])assert.throws(()=>practiceWish(s,n,0n),/this game month/)
  assert.equal(practiceQuote(s,1).count,after.count)
  assert.equal(practiceQuote(s,1).reserve,after.reserve)
  assert.equal(s.seed,990)
  s.tick=54000
  assert.equal(practiceQuote(s,1).ticksLeft,27000n)
  const balance=s.seed
  s.seed=0
  assert.throws(()=>practiceWish(s,1,0n),/more SEED/)
  s.seed=balance
  for(let i=0;i<31;i++){
    practiceWish(s,1,0n)
    s.tick+=27000
  }
  assert.equal(s.wheat,16)
  assert.equal(s.eggs,9)
  assert.deepEqual(wishRewards(s),[{id:6010,count:2},{id:4005,count:5}])
  assert.throws(()=>practiceWish(s,1,0n),/empty/)
  assert.equal(s.seed,959)
  assert.equal(practiceQuote(s,1).value,0n)
  assert.equal(practiceQuote(s,1).count,0n)
  assert.equal(practiceQuote(s,1).available,0n)
  assert.equal(practiceQuote(s,1).playerUsed,0n)
  assert.equal(practiceQuote(createPractice(true),1).count,32n)
})

test('price lowers unit odds, increasing donation improves expensive-item odds at all tiers',()=>{
  const s=funded(true)
  let previous=0
  for(const amount of [1,5,10]){
    const {total,entries}=practiceQuote(s,amount)
    const perUnit=entries.map(e=>e.weight/BigInt(e.count))
    assert.ok(perUnit.every((weight,i)=>i===0||weight<perUnit[i-1]))
    const chance=Number(entries.at(-1).weight)/Number(total)
    assert.ok(chance>previous)
    previous=chance
  }
})

function fixture(){
  const account='player',a={Genesis:'genesis',Seed:'seed',OfficialStore:'store',Homestead:'home',WishingPool:'pool',Farm:'farm'}
  const pinned=value=>(...args)=>{assert.deepEqual(args.at(-1),{blockTag:999});return value}
  const c={
    Genesis:{wishingPool:pinned(a.WishingPool)},
    WishingPool:{
      target:a.WishingPool,game:pinned(a.Genesis),home:pinned(a.Homestead),seed:pinned(a.Seed),store:pinned(a.OfficialStore),
      treasury:pinned([160000n*unit,9n,123n*unit,8n]),status:pinned([true,27001n,0n,false]),latest:pinned(0n),requested:pinned(0n),
      quota:(player,at)=>{assert.equal(player,account);return pinned([1n,26999n,0n,1n,7n,0n])(at)}
    },
    RoundPolicy:{paused:pinned(false)},
    Seed:{balanceOf:pinned(10n*unit),allowance:pinned(0n)}
  }
  return {a,c,account,provider:{send:async method=>{assert.equal(method,'eth_blockNumber');return '0x3e7'}},identity:async()=>{}}
}
test('wallet plans require verified registration, an active account, available inventory, exact approval and reconfirmation',async()=>{
  const s=fixture(), q=await walletQuote(s)
  for(const amount of [1,5,10]){
    const {steps,validate}=wishPlan(s,q,amount)
    assert.deepEqual(steps,[{target:'Seed',method:'approve',args:[s.a.WishingPool,BigInt(amount)*unit]},
      {target:'WishingPool',method:'wish',args:[amount]}])
    assert.ok(steps.every(step=>playerAction(s.a,step,s.account)))
    await validate()
    assert.equal(wishPlan(s,{...q,allowance:10n*unit},amount).steps.length,1)
  }
  for(const patch of [{age:27000n},{active:false},{available:0n},{wallet:unit-1n},{paused:true},{pending:2n}]){
    assert.throws(()=>wishPlan(s,{...q,...patch},1))
  }
  const plan=wishPlan(s,q,1)
  s.c.WishingPool.status=()=>[true,27000n,0n,false]
  await assert.rejects(plan.validate,/30 game days/)
  s.c.Genesis.wishingPool=()=> 'other'
  await assert.rejects(walletQuote(s),/unavailable/)
  delete s.c.WishingPool
  await assert.rejects(walletQuote(s),/unavailable/)
  for(const x of [0,2,11,100,1.01,'10',5n])assert.equal(playerAction(s.a,{target:'WishingPool',method:'wish',args:[x]}),false)
  for(const x of [0n,2n*unit,unit+1n,11n*unit])assert.equal(playerAction(s.a,{target:'Seed',method:'approve',args:[s.a.WishingPool,x]}),false)
  for(const x of [0n,-1n,1n<<255n])assert.equal(playerAction(s.a,{target:'WishingPool',method:'claim',args:[x]}),false)
})
test('one shared quota per month across tiers, rechecked before wallet confirmation',async()=>{
  const s=fixture(),p=s.c.WishingPool
  const q=await walletQuote(s)
  const plan=wishPlan(s,q,1)
  assert.match(plan.summary,/only after the inventory check/)
  for(const n of [1,5,10]){
    assert.throws(()=>wishPlan(s,{...q,playerUsed:1n},n),/this game month/)
    assert.throws(()=>wishPlan(s,{...q,globalLimit:7n},n),/reserved/)
  }
  p.quota=()=>[1n,26998n,0n,1n,8n,8n]
  await assert.rejects(plan.validate,/reserved/)
  p.quota=()=>[1n,26997n,1n,2n,8n,9n]
  await assert.rejects(plan.validate,/Monthly wishes changed/)
  await wishPlan(s,await walletQuote(s),5).validate()
  p.quota=()=>[2n,27000n,0n,1n,0n,0n]
  await assert.rejects(plan.validate,/Monthly wishes changed/)
  p.quota=()=>[2n,27000n]
  await assert.rejects(walletQuote(s),/unavailable/)
  delete p.quota
  await assert.rejects(plan.validate,/unavailable/)
  assert.throws(()=>wishPlan(s,{...q,playerLimit:undefined},5),/unavailable/)
})
test('fallback reads paginated treasury at a fixed block',async()=>{
  const s=fixture()
  Object.assign(s.c.WishingPool,{
    treasury:()=>{throw Error('RPC cap')},
    reserveBalance:()=>150n*unit,reserved:()=>1n,
    inventoryPage:(cursor,limit,at)=>{
      assert.equal(limit,32)
      assert.equal(at.blockTag,999)
      return cursor===0n?[1n,8n*unit,32n]:[2n,40n*unit,0n]
    }
  })
  const q=await walletQuote(s)
  assert.deepEqual([q.reserve,q.count,q.value,q.available],[150n*unit,3n,48n*unit,2n])
})
test('queued, relay retry, collection and delivery never prompt for a second donation',async()=>{
  const s=fixture(),p=s.c.WishingPool
  let resolved=1n,stage=1n
  Object.assign(p,{
    quota:()=>[1n,26998n,1n,1n,8n,8n],
    status:()=>[true,27002n,stage===3n?0n:3n,stage===2n],latest:()=>3n,
    wishes:()=>[s.account,5n,stage,s.a.Farm,6000n,0n],
    resolved:()=>resolved,received:()=>resolved===1n,expired:()=>false,needsSnapshot:()=>false
  })
  s.c.RoundRandomness={
    vrfId:(consumer,local)=>{assert.equal(consumer,s.a.Genesis);assert.equal(local,(1n<<255n)|3n);return 123n},
    requests:()=>[s.a.Genesis,2n,(1n<<255n)|3n,0n]
  }
  for(const [method,args] of [['settle',[]],['deliver',[123n]],['claim',[3n]]]){
    const q=await walletQuote(s)
    const {steps,validate}=wishPlan(s,q,1)
    assert.equal(steps.length,1)
    assert.equal(steps[0].method,method)
    assert.deepEqual(steps[0].args,args)
    assert.ok(playerAction(s.a,steps[0]))
    await validate()
    if(resolved===1n)resolved++
    else stage++
    await assert.rejects(validate,/wish changed/)
  }
  const q=await walletQuote(s)
  assert.equal(q.pending,0n)
  assert.deepEqual(q.reward,{collection:'Farm',id:6000n,token:6000n})
  assert.throws(()=>wishPlan(s,q,10),/this game month/)
})

function mockDocument(t){
  class Element {
    isConnected=true
    children=[]
    append(el){this.children.push(el)}
    setAttribute(k,v){this[k]=v}
    removeAttribute(k){delete this[k]}
    replaceChildren(){this.children=[]}
    closest(){return {open:true}}
    focus(){}
    flat(){return [this,...this.children.flatMap(el=>el.flat())]}
    querySelector(){return this.flat().find(el=>el['aria-pressed']==='true')}
  }
  const before=globalThis.document
  globalThis.document={createElement:()=>new Element()}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  return Element
}

test('only the Editor can simulate a mature account, without aging the farm or calling a wallet',async t=>{
  const Element=mockDocument(t)
  const s=funded(true)
  let refreshed=0
  for(const editorMode of [false,true]){
    const host=new Element()
    const find=text=>host.flat().find(el=>el.textContent?.startsWith(text))
    const click=async text=>{
      const currentTarget=find(text)
      assert.ok(currentTarget&&!currentTarget.disabled)
      await currentTarget.onclick({currentTarget})
    }
    await showWish({host,design:{rows:[]},practice:s,editorMode,repaint:()=>refreshed++,send:()=>assert.fail()})
    assert.ok(find('3,742 SEED'))
    assert.equal(find('Make a wish').disabled,true)
    assert.equal(!!find('Simulate'),editorMode)
    if(!editorMode)continue
    await click('Simulate')
    await click('+5 SEED')
    await click('Make a wish · 5 SEED')
    assert.ok(find('Last wish'))
    assert.ok(find('31'))
    assert.equal(s.tick,0)
    assert.equal(s.seed,995)
    assert.equal(refreshed,1)
    assert.equal(practiceQuote(s,5).count,31n)
    assert.ok(find('Monthly wishes · 1 / 1 used'))
    assert.ok(find('All players · 1 / 13'))
    assert.equal(find('Make a wish').disabled,true)
    await click('+10 SEED')
    assert.equal(find('Make a wish').disabled,true)
    await click('Use actual practice age')
    assert.equal(find('Make a wish').disabled,true)
    await click('Simulate an account')
    assert.equal(find('Make a wish').disabled,true)
    await click('Simulate next month')
    assert.ok(find('Monthly wishes · 0 / 1 used'))
    assert.ok(find('All players · 0 / 13'))
    await click('Make a wish · 10 SEED')
    assert.equal(s.tick,0)
    assert.equal(s.seed,985)
    assert.equal(practiceQuote(s,1).count,30n)
  }
})

test('only Editor practice imports valid Dashboard limits, with no reset of previous usage',async t=>{
  const Element=mockDocument(t)
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let saved='[3,2]'
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(key){assert.equal(key,'blockshire:wish-limits:1');return saved}
  }})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage})
  const s=funded(true)
  s.tick=27001
  const open=async editorMode=>{
    const host=new Element()
    await showWish({host,design:{rows:[]},practice:s,editorMode})
    return host.flat().map(el=>el.textContent).join(' ')
  }
  assert.match(await open(false),/Monthly wishes · 0 \/ 1 used/)
  assert.match(await open(true),/All players · 0 \/ 2/)
  practiceWish(s,1,0n)
  practiceWish(s,5,0n)
  assert.throws(()=>practiceWish(s,10,0n),/reserved/)
  saved='[3,0]'
  assert.match(await open(true),/Monthly wishes · 2 \/ 3 used/)
  for(const value of ['[0,5]','[4294967296,0]','[1,-1]','[1,2.2]','{}','oops']){
    saved=value
    assert.match(await open(true),/Monthly wishes · 2 \/ 1 used/)
  }
})

test('an unpaid inventory cancellation is never labelled as a refund',async t=>{
  const Element=mockDocument(t),host=new Element(),session=fixture()
  Object.assign(session.c.WishingPool,{latest:()=>1n,wishes:()=>[session.account,0n,4n,null,0n]})
  await showWish({host,design:{rows:[]},session})
  const copy=host.flat().map(el=>el.textContent).join(' ')
  assert.match(copy,/cancelled. No SEED charged/)
  assert.equal(copy.includes('refunded'),false)
})

test('only a nonempty, mutually bound pool in this session may become a wallet target',async()=>{
  const s=fixture(),pool=s.c.WishingPool
  delete s.a.WishingPool
  delete s.c.WishingPool
  let installed=false,code='0x'
  s.c.Genesis.interface={hasFunction:name=>installed&&name==='wishingPool'}
  s.provider.getCode=(address,block)=>{
    assert.equal(block,999)
    assert.equal(address,'pool')
    return code
  }
  function Contract(address,abi,provider){
    assert.equal(address,'pool')
    assert.equal(provider,s.provider)
    assert.ok(abi.includes('function claim(uint256)'))
    assert.ok(abi.includes('function escrowedSeed() view returns (uint256)'))
    assert.ok(abi.some(method=>method.startsWith('function quota(address)')))
    return pool
  }
  s.discoverWish=at=>bindWish(s,Contract,at)
  await assert.rejects(walletQuote(s),/unavailable/)
  installed=true
  await assert.rejects(walletQuote(s),/unavailable/)
  code='0x1234'
  pool.home=()=> 'different farm'
  await assert.rejects(walletQuote(s),/unavailable/)
  assert.equal(s.a.WishingPool,undefined)
  assert.equal(s.c.WishingPool,undefined)
  pool.home=()=>s.a.Homestead
  const plan=wishPlan(s,await walletQuote(s),10)
  assert.equal(s.a.WishingPool,'pool')
  assert.equal(plan.steps[0].args[0],'pool')
  s.c.Genesis.wishingPool=()=> 'stale deployment'
  await assert.rejects(plan.validate,/unavailable/)
})

test('commodity reserves and wishing inventory remain independent',()=>{
  const s=funded(true)
  s.tick=27001
  const q=()=>practiceQuote(s,1)
  const start=q()
  act(s,'buyWheat')
  assert.equal(q().count,start.count)
  assert.equal(q().value,start.value)
  assert.equal(q().reserve,start.reserve+5n*unit/100n)
  act(s,'sellWheat')
  practiceWish(s,1,0n)
  assert.equal(s.market.pools[4000].stock,1600)
  assert.equal(q().available,start.count-1n)
  act(s,'sellWheat')
  assert.equal(q().available,start.count-1n)
  assert.throws(()=>practiceWish(s,1,0n),/this game month/)
  balanced(s)
})

test('large inventories and late draws advance without another payment',async()=>{
  const s=fixture(),pool=s.c.WishingPool
  let mode='inventory'
  Object.assign(pool,{
    quota:()=>[1n,26000n,mode==='refunded'?0n:1n,1n,mode==='refunded'?0n:1n,1n],
    requested:()=>1n,status:()=>[true,28000n,mode==='refunded'?0n:1n,false],latest:()=>1n,
    wishes:()=>[s.account,10n,mode==='refunded'?4n:1n,null,0n],
    resolved:()=>0n,needsSnapshot:()=>mode==='inventory',expired:()=>mode==='timeout'
  })
  for(const state of ['inventory','timeout']){
    mode=state
    const plan=wishPlan(s,await walletQuote(s),5)
    assert.deepEqual(plan.steps,[{target:'WishingPool',method:'settle',args:[]}])
    await plan.validate()
    mode='refunded'
    await assert.rejects(plan.validate,/wish changed/)
  }
  const refunded=await walletQuote(s)
  assert.equal(refunded.refunded,10n)
  assert.equal(refunded.reward,undefined)
  await wishPlan(s,refunded,1).validate()
  pool.wishes=()=>[s.account,0n,4n,null,0n]
  const cancelled=await walletQuote(s)
  assert.equal(cancelled.cancelled,true)
  assert.equal(cancelled.refunded,undefined)
  await wishPlan(s,cancelled,1).validate()
})

test('any player can complete another outstanding inventory scan without a pledge',async()=>{
  const s=fixture(),pool=s.c.WishingPool
  Object.assign(pool,{requested:()=>2n,needsSnapshot:n=>n===2n,expired:()=>false})
  const q=await walletQuote(s)
  assert.equal(q.scanId,2n)
  assert.equal(q.pending,0n)
  const plan=wishPlan(s,q,10)
  assert.deepEqual(plan.steps,[{target:'WishingPool',method:'settle',args:[]}])
  await plan.validate()
  pool.needsSnapshot=()=>false
  await assert.rejects(plan.validate,/wish changed/)
})

test('reversible repair escrow remains outside spendable treasury',()=>{
  const s=funded(true)
  const quote=()=>practiceQuote(s,1).reserve
  const start=quote()
  balanced(s)
  let charged=syncPracticeRepair(s,100,0)
  charged=syncPracticeRepair(s,100,charged)
  assert.equal(quote(),start)
  assert.equal(s.seed,900)
  act(s,'buyChicken')
  assert.equal(quote(),start+45n*unit)
  assert.equal(s.seed,855)
  syncPracticeRepair(s,0,charged)
  assert.equal(quote(),start+45n*unit)
  assert.equal(s.seed,955)
})

function fiscalFixture(){
  const s=fixture(),{a,c}=s
  Object.assign(a,{Monetary:'policy',MonetaryPolicy:'policy',Treasury:'vault'})
  const values={cash:77000n*unit,escrow:0n,usdc:1000000n,custody:0n,liquidity:7300000n,
    npc:200000n,strategy:150000n,ops:50000n,market:0n}
  const reads=[]
  const read=(key,at)=>{
    assert.deepEqual(at,{blockTag:999})
    reads.push(key)
    return values[key]
  }
  c.MonetaryPolicy={target:a.MonetaryPolicy}
  for(const key of ['liquidity','npc','strategy','ops','market'])c.MonetaryPolicy[key]=at=>read(key,at)
  c.Seed.balanceOf=(who,at)=>{
    if(who===s.account)return 10n*unit
    assert.equal(who,a.MonetaryPolicy)
    return read('cash',at)
  }
  c.USDC={balanceOf:(who,at)=>{assert.equal(who,a.Treasury);return read('usdc',at)}}
  c.WishingPool.escrowedSeed=at=>read('escrow',at)
  c.WishingPool.treasury=()=>[values.custody,0n,0n,0n]
  return {session:s,values,reads}
}
async function vaultUI(t,options){
  const Element=mockDocument(t),host=new Element()
  await showWish({host,design:{rows:[]},send:()=>assert.fail('view-only'),...options})
  const find=text=>host.flat().find(el=>el.textContent===text)
  const click=text=>find(text).onclick()
  const row=label=>host.flat().find(e=>e.children[0]?.textContent===label)?.children[1]?.textContent
  return {find,click,row}
}
test('an empty prize pool still shows on-chain fiscal funds, market principal and test USDC at the quote block',async t=>{
  const {session,reads}=fiscalFixture()
  const {row,click,find}=await vaultUI(t,{session})
  assert.equal(reads.length,0)
  await click('Treasury')
  assert.ok(find('Block 999'))
  assert.equal(row('Total SEED'),'77,000')
  assert.equal(row('Treasury funds'),'4,000 SEED')
  assert.equal(row('Public budget'),'2,000')
  assert.equal(row('Strategic reserve'),'1,500')
  assert.equal(row('Operations'),'500')
  assert.equal(row('Commodity pools'),'73,000 SEED')
  assert.equal(row('Test USDC'),'1 USDC')
  assert.equal(row('Treasury NFTs'),'0')
  assert.equal(row('Available to win'),'0')
  assert.equal(row('Treasury funds + NFTs at official prices'),'4,000 SEED')
  const n=reads.length
  await click('Rules')
  await click('Treasury')
  assert.equal(reads.length,n)
})
test('deduct escrow once, separate reserved stock, and keep six USDC decimals and sub-cent SEED exact',async t=>{
  const {session,values}=fiscalFixture()
  Object.assign(values,{usdc:1010001n,escrow:10n*unit,custody:13n*unit,cash:77001n*unit+1n,market:25n})
  session.c.WishingPool.treasury=()=>[values.custody,9n,123n*unit,8n]
  const {row,click}=await vaultUI(t,{session})
  await click('Treasury')
  assert.equal(row('Total SEED'),'77,004.000000000000000001')
  assert.equal(row('Market budget'),'0.25')
  assert.equal(row('Unallocated funds'),'3.750000000000000001')
  assert.equal(row('Wish escrow · excluded'),'10 SEED')
  assert.equal(row('Test USDC'),'1.010001 USDC')
  assert.equal(row('Treasury NFTs'),'9')
  assert.equal(row('Available to win'),'8')
  assert.equal(row('NFT value · SEED'),'123')
  assert.equal(row('Treasury funds + NFTs at official prices'),'4,127.000000000000000001 SEED')
})
test('isolated failures, missing bindings and underfunded accounts never substitute zero or hide prize inventory',async t=>{
  const {session,values}=fiscalFixture()
  session.c.USDC.balanceOf=()=>{throw Error('RPC busy')}
  const {row,find,click}=await vaultUI(t,{session})
  await click('Treasury')
  assert.equal(row('Test USDC'),'Unavailable')
  assert.equal(row('Treasury funds'),'4,000 SEED')
  session.c.USDC.balanceOf=()=>0n
  for(const fail of [()=>values.escrow=unit,()=>{values.escrow=0n;values.cash=0n},
    ()=>{values.cash=77000n*unit;session.a.Monetary='unrelated'}]){
    fail()
    await click('Refresh treasury')
    await new Promise(resolve=>setImmediate(resolve))
    assert.ok(find('SEED balances unavailable. Refresh to retry.'))
    assert.equal(row('Total SEED'),undefined)
    assert.equal(row('Treasury NFTs'),'0')
    assert.equal(row('Test USDC'),'0 USDC')
  }
})
test('late results from a previous refresh cannot replace a newer treasury',async t=>{
  const {session,values}=fiscalFixture()
  let finish
  values.cash=new Promise(resolve=>{finish=resolve})
  const {row,click}=await vaultUI(t,{session})
  const old=click('Treasury')
  values.cash=77000n*unit
  await click('Refresh treasury')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(row('Total SEED'),'77,000')
  finish(79000n*unit)
  await old
  assert.equal(row('Total SEED'),'77,000')
})
test('Editor reads only the practice ledger, including local USDC receipts and actual commodity reserves',async t=>{
  const practice=createPractice(true)
  practice.drawReceipts.usdc=1250000
  const {row,click,find}=await vaultUI(t,{practice,editorMode:true})
  await click('Treasury')
  assert.ok(find('Editor practice'))
  assert.equal(row('Public budget'),'2,000')
  assert.equal(row('Total SEED'),'77,000')
  assert.equal(row('Test USDC'),'1.25 USDC')
  assert.equal(row('Treasury funds'),'4,000 SEED')
  assert.equal(row('Available to win'),'32')
  practice.market.pools[4000].reserve+=1.05
  await click('Refresh treasury')
  assert.equal(row('Commodity pools'),'73,001.05 SEED')
})
