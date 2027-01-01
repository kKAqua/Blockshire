import test from 'node:test'
import assert from 'node:assert/strict'
import {readOnboarding, prepareStart, startOperation, onboardingView} from './onboarding.mjs'

const a = {Genesis:'g',USDC:'c'}
const at = {blockTag:27}
const state = (journey,active=true) => ({active, journey, playing:false, mint:false})
const mock = (balance,allowance=0n) => ({balanceOf:()=>balance,allowance:()=>allowance})
const gate = {
  Genesis:{active:()=>false,quotes:()=>({price:1000000n,version:3n}),seatsLeft:()=>4n},
  AttributeRegistry:{genesisAvailability:i=>({available:i===1?5n:0n})},
  RoundPolicy:{paused:()=>false,checkOpen:()=>{}},
  USDC:mock(0n),
}
test('a low USDC balance offers Circle on Base Sepolia only, without a wallet transaction',async()=>{
  const read = (c,chain=84532) => readOnboarding(c,a,'player',at,false,chain)
  const s = await read(gate)
  const screen = onboardingView(state(s,false),[])
  assert.match(screen.html,/Character · 4 left.*Farm · 0 left/)
  assert.match(screen.html,/pool has sold out/)
  assert.deepEqual(screen.ops,[])
  assert.ok(screen.html.includes('href="https://faucet.circle.com/" target="_blank" rel="noopener noreferrer"'))
  assert.match(screen.html,/Base Sepolia/)
  const local = onboardingView(state(await read(gate,31337),false),[])
  assert.deepEqual(local.ops,[])
  assert.doesNotMatch(local.html,/https:/)
  const paused = onboardingView(state({...s,paused:true},false),[])
  assert.deepEqual(paused.ops,[])
  assert.doesNotMatch(paused.html,/https:/)
  assert.throws(()=>startOperation({...s.payment,action:'faucet'},a))
})
test('one exact USDC approval, then versioned Genesis activation when funded',async()=>{
  const read = async c => onboardingView(state(await readOnboarding(c,a,'player',at,false),false),[])
  const funded = {...gate,USDC:mock(1000000n)}
  const [approve]=(await read(funded)).ops
  assert.deepEqual(await prepareStart(approve,funded,a,'player'), {target:'USDC',method:'approve',args:['g',1000000n]})
  await assert.rejects(prepareStart(approve,gate,a,'player'))
  const approved={...gate,USDC:mock(1000000n,1000000n)}
  const next=await read(approved)
  assert.equal(next.ops.length,1)
  assert.deepEqual(await prepareStart(next.ops[0],approved,a,'player'), {target:'Genesis',method:'activate',args:['c',1000000n,3n]})
  await assert.rejects(prepareStart(approve,approved,a,'player'))
  await assert.rejects(prepareStart({...next.ops[0],version:2n},approved,a,'player'))
  assert.throws(()=>startOperation({...approve,token:'Seed'},a))
  assert.throws(()=>startOperation({...approve,price:1000000001n},a))
})
test('activation is independent of reserve balances and obsolete grant calls are rejected',async()=>{
  const c={...gate,USDC:mock(1000000n,1000000n),
    Seed:{availableReserve:()=>assert.fail('activation must not query the reserve')}}
  const ready=onboardingView(state(await readOnboarding(c,a,'player',at,false),false),[])
  assert.deepEqual(ready.ops.map(op=>op.action),['activate'])
  assert.equal((await prepareStart(ready.ops[0],c,a,'player')).method,'activate')
  assert.match(ready.html,/direct sowing only/)
  assert.doesNotMatch(ready.html,/grant|1,000 SEED|Collect /)
  assert.throws(()=>startOperation({action:'claimGrant',amount:1000n*10n**18n},a))
})
function inventory() {
  return {
    Genesis:{
      status:(who,i,block)=>{assert.deepEqual(block,at);return [4n,3n,2n][i]},
      requestOf:(_who,i)=>BigInt(i+1),
      draws:i=>({player:'player',category:i-1n,state:5n-i,tokenId:0n,received:false}),
    },
    Homestead:{equipped:()=>({hasCharacter:true,character:0n,hasHouse:false,hasFarm:false})},
    GenesisCharacters:{balanceOf:()=>1n,ownerOf:()=>'player'},
    Houses:{balanceOfBatch:()=>[0n,0n,0n]}, Farms:{balanceOfBatch:()=>[1n,0n,0n]},
    RoundRandomness:{vrfId:()=>42n,requests:()=>({state:2n,consumer:a.Genesis,localId:3n}),stale:()=>true},
  }
}
test('token zero stays equipped, deferred mint and cached random delivery stay bound to the original pool',async()=>{
  const c=inventory(), j=await readOnboarding(c,a,'player',at,true)
  const screen=onboardingView(state(j),[{collection:'GenesisCharacters',id:'0',name:'<Aqua>',image:'x" alt="bad'}])
  assert.match(screen.html,/1 \/ 3 equipped/)
  assert.match(screen.html,/&lt;Aqua&gt; #0/)
  assert.doesNotMatch(screen.html,/alt="bad/)
  const [claim,retry,equip]=screen.ops
  assert.deepEqual(await prepareStart(claim,c,a,'player'),{target:'Genesis',method:'claim',args:[1]})
  assert.deepEqual(await prepareStart(retry,c,a,'player'),{target:'RoundRandomness',method:'deliver',args:[42n]})
  assert.deepEqual(startOperation(equip,a),{target:'Homestead',method:'equip',args:[2,0n]})
  await assert.rejects(prepareStart({...retry,key:43n},c,a,'player'))
  assert.throws(()=>startOperation({...equip,pool:3},a))
  assert.throws(()=>startOperation({...equip,id:3n},a))
  assert.throws(()=>startOperation({action:'send',pool:0},a))
})
test('unrequested draws honor pause and sold-out states and do not create wallet actions in preview',()=>{
  assert.equal(onboardingView(undefined,[]).ops.length,0)
  const draws=[0,1,2].map(pool=>({pool,state:pool===2?0:1,held:[]}))
  const s=state({draws})
  const result=onboardingView(s,[])
  assert.deepEqual(result.ops.map(o=>startOperation(o,a).args),[[0],[1]])
  assert.match(result.html,/No free draws left/)
  assert.deepEqual(onboardingView({...s,mint:true},[]).ops,[])
})
test('a transferred founder is not offered for equip, a received founder is discovered',async()=>{
  const c=inventory()
  c.GenesisCharacters.ownerOf = id => {
    if (id===0n) return 'other'
    if (id===12n) return 'player'
    throw Object.assign(new Error(),{revert:{name:'ERC721NonexistentToken'}})
  }
  c.Homestead.equipped=()=>({hasCharacter:false,hasHouse:false,hasFarm:false})
  const j=await readOnboarding(c,a,'player',at,true)
  assert.deepEqual(j.draws[0].held,[12n])
  assert.deepEqual(startOperation(onboardingView(state(j),[]).ops[0],a).args,[0,12n])
})

test('repeat requests bind the live owner, previous mint, availability and pause state',async()=>{
  const c=inventory(),who='player',op={action:'repeat',pool:0,request:1n,remaining:3n}
  const prepare=()=>prepareStart(op,c,a,who)
  let owner=who,remaining=3n,last=1n,paused=false,ready=4n
  Object.assign(c.Genesis,{interface:{hasFunction:s=>s==='requestAdminDraw(uint8)'},owner:()=>owner,
    seatsLeft:()=>remaining,status:()=>ready,requestOf:()=>last})
  c.AttributeRegistry={genesisAvailability:i=>({available:BigInt(i+1)})}
  c.RoundPolicy={paused:()=>paused}
  assert.deepEqual(await prepare(),{target:'Genesis',method:'requestAdminDraw',args:[0]})
  last=4n
  await assert.rejects(prepare())
  last=1n;remaining=2n
  await assert.rejects(prepare())
  remaining=3n;paused=true
  await assert.rejects(prepare())
  paused=false;ready=3n
  await assert.rejects(prepare())
  ready=4n;owner='other'
  await assert.rejects(prepare())
  owner=who;delete c.Genesis.interface
  await assert.rejects(prepare())
})

test('an RPC with no revert bytes cannot hide a minted founder',async()=>{
  const c=inventory()
  c.GenesisCharacters.balanceOf=()=>2n
  c.GenesisCharacters.ownerOf=id=>{
    if(id===0n||id===3n)return 'player'
    throw Error('Missing revert data')
  }
  c.AttributeRegistry={minted:(category,generation,id,block)=>{
    assert.equal(category,0)
    assert.equal(generation,1)
    assert.deepEqual(block,at)
    return id===0n||id===3n
  }}
  const j=await readOnboarding(c,a,'player',at,true)
  assert.deepEqual(j.draws[0].held,[0n,3n])
  c.AttributeRegistry.minted=()=>true
  await assert.rejects(readOnboarding(c,a,'player',at,true),/Missing revert data/)
})

test('USDC supports six-decimal prices, price changes and a disabled quote',async()=>{
  let price=5250001n
  const c={...gate,USDC:mock(price,price),
    Genesis:{...gate.Genesis,quotes:token=>{assert.equal(token,a.USDC);return {version:6n,price}}}}
  const view=async()=>onboardingView(state(await readOnboarding(c,a,'player',at,false),false),[])
  const page=await view()
  assert.match(page.html,/Activate with 5.250001 test USDC/)
  assert.equal(page.ops.length,1)
  assert.deepEqual((await prepareStart(page.ops[0],c,a,'player')).args,[a.USDC,price,6n])
  price+=1n
  await assert.rejects(prepareStart(page.ops[0],c,a,'player'))
  price=0n
  const disabled=await view()
  assert.deepEqual(disabled.ops,[])
  assert.match(disabled.html,/Payment disabled/)
})

test('bundle validates the actual mask, rejects stale eligibility and never substitutes another pool',async()=>{
  const c=inventory()
  let stock=[1n,1n,1n],owned=0n,paused=false
  Object.assign(c.Genesis,{active:()=>true,interface:{hasFunction:s=>s==='drawGenesisBundle(uint8)'},
    status:(_,pool)=>stock[pool],requestOf:()=>0n})
  c.RoundPolicy={paused:()=>paused}
  c.Homestead.equipped=()=>({})
  c.GenesisCharacters.balanceOf=()=>0n
  c.Farms.balanceOfBatch=()=>[owned,0n,0n]
  const plan=mask=>prepareStart({action:'bundle',mask},c,a,'player')
  for(const mask of [7,6,5,4,3,2,1])assert.deepEqual(await plan(mask),{target:'Genesis',method:'drawGenesisBundle',args:[mask]})
  for(const mask of [0,8,-1,2.5,'7',7n])await assert.rejects(plan(mask))
  stock[0]=0n
  await assert.rejects(plan(7))
  assert.deepEqual((await plan(6)).args,[6])
  owned=1n
  await assert.rejects(plan(6))
  paused=true
  await assert.rejects(plan(2))
})

test('managed starter rights use the free quota and prospective owners must include a founder',async()=>{
  const c=inventory()
  c.PaidDraw={starterLeft:i=>13n-BigInt(i),canStart:()=>true}
  c.RoundPolicy={paused:()=>false}
  c.FarmRoster={}
  c.GenesisCharacters.balanceOf=()=>0n
  c.Homestead.equipped=()=>({})
  c.Houses=c.Farms={tokensOf:()=>[],balanceOf:()=>0n}
  Object.assign(c.Genesis,{active:()=>true,interface:{hasFunction:k=>k==='drawGenesisBundle(uint8)'},status:()=>1n,requestOf:()=>0n})
  assert.deepEqual((await readOnboarding({...gate,PaidDraw:c.PaidDraw},a,'player',at,false)).supply,[4n,12n,11n])
  const first=await readOnboarding(c,a,'player',at,true)
  assert.deepEqual(onboardingView(state(first),[]).ops.map(x=>x.pool),[0])
  await assert.rejects(prepareStart({action:'draw',pool:1},c,a,'player'),/founder/)
  await assert.rejects(prepareStart({action:'bundle',mask:6},c,a,'player'),/founder/)
  assert.deepEqual(await prepareStart({action:'bundle',mask:7},c,a,'player'),
    {target:'Genesis',method:'drawGenesisBundle',args:[7]})
})

test('a transferred starter cannot be redisplayed as owned merely because its design is still held',async()=>{
  const c=inventory()
  const house=11n,farm=4n
  c.FarmRoster={houseOf:()=>house}
  c.Homestead={farmKey:()=>farm,equipped:()=>({hasCharacter:false,hasFarm:true,farm:0n,hasHouse:true,house:1n})}
  c.Houses={tokensOf:()=>[house],balanceOf:()=>1n,
    designOf:(id,b)=>{assert.equal(b,at);assert.ok([1n,house].includes(id));return 1n}}
  c.Farms={tokensOf:()=>[farm,0n],balanceOf:()=>2n,designOf:(id,b)=>{assert.equal(b,at);return 0n}}
  c.Genesis.status=()=>4n
  c.Genesis.draws=i=>({player:'player',category:i-1n,state:4n,tokenId:[0n,1n,farm][Number(i)-1]})
  const j=await readOnboarding(c,a,'player',at,true)
  const [,h,f]=j.draws
  assert.deepEqual(h.designs,{1:1n,11:1n})
  assert.deepEqual(f.designs,{0:0n,4:0n})
  assert.deepEqual(f.tokens,[0n,4n])
  assert.match(onboardingView(state(j),[]).html,/Minted · Farm #4/)
  assert.equal(h.transferred,true)
  assert.equal(h.equippedToken,house)
  assert.equal(h.equipped,1n)
  assert.equal(f.transferred,false)
  assert.equal(f.mintedToken,farm)
  assert.equal(f.equippedToken,farm)
  assert.deepEqual(f.held,[0n])
  assert.deepEqual(f.quantities,[2n,0n,0n])
  assert.match(onboardingView(state(j),[]).html,/drawn asset left this wallet/)
  c.Farms.tokensOf=()=>[farm,farm]
  await assert.rejects(readOnboarding(c,a,'player',at,true),/changed/)
})

test('first-use history is shown without a cash claim on an unequipped character',async()=>{
  const c=inventory()
  c.Homestead.equipped=()=>({})
  const seen=[]
  c.PaidDraw={
    characterName:(id,b)=>{assert.equal(id,0n);seen.push(b);return ''},
    everEquipped:(id,b)=>{assert.equal(id,0n);seen.push(b);return true},
  }
  const page=onboardingView(state(await readOnboarding(c,a,'player',at,true)),[])
  assert.deepEqual(seen,[at,at])
  assert.match(page.html,/Previously equipped/)
  assert.doesNotMatch(page.html,/grant|Pending rewards|Collect /)
  assert.ok(!page.ops.some(x=>x.action==='claimGrant'))
})

test('later character IDs are discovered beyond sparse founders and support one name regardless of equip history',async()=>{
  const c=inventory()
  let name='',equipped=45n
  c.GenesisCharacters={
    balanceOf:()=>2n,ownerOf:id=>[0n,45n].includes(id)?'player':'other',
    nextCharacter:b=>{assert.equal(b,at);return 46n},
    identity:(id,b)=>{assert.equal(b,at);assert.equal(id,45n);return [2n,4n]},
    designOf:(id,b)=>{assert.equal(b,at);assert.equal(id,45n);return [2n,7n]},
  }
  c.Homestead.equipped=()=>({hasCharacter:true,character:equipped})
  c.PaidDraw={everEquipped:id=>id===45n,
    characterName:id=>id===45n?name:''}
  const j=await readOnboarding(c,a,'player',at,true)
  assert.deepEqual(j.draws[0].held,[0n,45n])
  assert.deepEqual(j.usedCharacters,[45n])
  assert.deepEqual(j.characterProfiles[45],{generation:2,race:4,design:7})
  assert.equal((await prepareStart({action:'equip',pool:0,id:45n},c,a,'player')).method,'equip')
  const view=onboardingView(state(j),[])
  assert.match(view.html,/Unnamed · Renamed No/)
  const action={...view.ops.find(x=>x.action==='renameCharacter'),name:'Aqua'}
  for(const value of ['', '12345678901','😀','汉字','A-1',' A','A b','a_','\n'])assert.throws(()=>startOperation({...action,name:value},a))
  assert.deepEqual(await prepareStart(action,c,a,'player'),{target:'PaidDraw',method:'renameCharacter',args:[45n,'Aqua']})
  equipped=0n
  await assert.rejects(prepareStart(action,c,a,'player'),/Equip/)
  equipped=45n;name='Aqua'
  await assert.rejects(prepareStart(action,c,a,'player'),/Equip/)
  const named=onboardingView(state(await readOnboarding(c,a,'player',at,true)),[])
  assert.match(named.html,/Named · Renamed Yes/)
  assert.equal(named.ops.filter(x=>x.action==='renameCharacter').length,0)
})
