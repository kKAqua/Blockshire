import test from 'node:test'
import assert from 'node:assert/strict'
import {readOnboarding, prepareStart, startOperation, onboardingView} from './onboarding.mjs'

const a = {Genesis:'g',MockUSDC:'c',MockUSDT:'t'}
const at = {blockTag:27}
const state = (journey,active=true) => ({active, journey, playing:false, mint:false})
const mock = (balance,allowance=0n,claimed=false) => ({claimed:()=>claimed,balanceOf:()=>balance,allowance:()=>allowance})
const gate = {
  Genesis:{active:()=>false,quotes:()=>({price:1000000n,version:3n}),seatsLeft:()=>4n},
  AttributeRegistry:{genesisAvailability:i=>({available:i===1?5n:0n})},
  RoundPolicy:{paused:()=>false,checkOpen:()=>{}},
  MockUSDC:mock(0n), MockUSDT:mock(1000000n),
}
test('a verified inactive wallet chooses one mock faucet, exact Genesis approval or versioned activation',async()=>{
  const read = c => readOnboarding(c,a,'player',at,false)
  const s = await read(gate)
  const screen = onboardingView(state(s,false),[])
  assert.match(screen.html,/Character · 4 left.*Farm · 0 left/)
  assert.match(screen.html,/pool has sold out/)
  const [faucet,approve]=screen.ops
  assert.deepEqual(await prepareStart(faucet,gate,a,'player'), {target:'MockUSDC',method:'faucet',args:[]})
  assert.deepEqual(await prepareStart(approve,gate,a,'player'), {target:'MockUSDT',method:'approve',args:['g',1000000n]})
  const funded={...gate,MockUSDT:mock(1000000n,1000000n,true),MockUSDC:mock(0n,0n,true)}
  const next=onboardingView(state(await read(funded),false),[])
  assert.equal(next.ops.length,1)
  assert.deepEqual(await prepareStart(next.ops[0],funded,a,'player'), {target:'Genesis',method:'activate',args:['t',1000000n,3n]})
  await assert.rejects(prepareStart(approve,funded,a,'player'))
  await assert.rejects(prepareStart({...next.ops[0],version:2n},funded,a,'player'))
  assert.throws(()=>startOperation({...approve,token:'Seed'},a))
  assert.throws(()=>startOperation({...approve,price:1000001n},a))
  assert.deepEqual(onboardingView(state({...s,paused:true},false),[]).ops,[])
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
