import {test} from 'node:test'
import assert from 'node:assert/strict'
import {snapshotContracts,disableSnapshotBatch} from '../game/snapshot-reads.mjs'

const at={blockTag:123}
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0')
function fixture(){
  const f={calls:[],groups:[]}
  const provider={async call(tx){
    f.calls.push(tx)
    if(f.revert===tx.data)throw Error('individual revert')
    return word(17)
  }}
  function contract(target,runner=provider){
    const c={runner,target,connect:r=>contract(target,r),
      interface:{getFunction:name=>({inputs:[{}],constant:name!=='paused',outputs:[{}]})}}
    for(const name of ['balanceOf','sensitive','paused','preview','houseOf','cropRule']){
      const fn=async (id,overrides)=>BigInt(await runner.call({to:target,data:name+id,...overrides}))
      fn.staticCall=fn
      c[name]=fn
    }
    return c
  }
  f.provider=provider
  f.c={Seed:contract('A'),Farm:contract('B'),RoundPolicy:contract('C'),FarmRoster:contract('D'),
    Unknown:contract('E'),FarmBalance:contract('F'),Items:contract('G',{call:async()=>word(31)})}
  f.aggregate=async(r,txs,block)=>{
    assert.equal(r,provider)
    assert.equal(block,at.blockTag)
    assert.ok(txs.every(tx=>tx.blockTag===block&&Object.keys(tx).length===3))
    f.groups.push(txs)
    if(f.error)throw f.error
    return f.reply??txs.map(()=>word(9))
  }
  f.create=()=>snapshotContracts(f.c,provider,at.blockTag,f.aggregate)
  return f
}
const wave=views=>Promise.all([views.Seed.balanceOf(1,at),views.Farm.balanceOf(1,at)])
test('one pinned snapshot coalesces calls, deduplicates only matching targets and respects 20 per group',async()=>{
  const f=fixture(),v=f.create()
  assert.notEqual(v,f.c)
  const result=await Promise.all([...Array.from({length:39},(_,i)=>v.Seed.balanceOf(i,at)),
    v.Farm.balanceOf(1,at),v.Seed.balanceOf(1,at)])
  assert.deepEqual(result,Array(41).fill(9n))
  assert.deepEqual(f.groups.map(g=>g.length),[20,20])
  assert.equal(await v.Seed.balanceOf(1,at),9n)
  assert.equal(f.calls.length,0)
  await wave(f.create())
  assert.deepEqual(f.groups.map(g=>g.length),[20,20,2])
  assert.equal(await f.c.Seed.balanceOf(1,at),17n)
  assert.equal(f.calls.length,1)
})
test('unscoped calls, simulations, writes, overrides, other providers and farm preview never enter batches',async()=>{
  const f=fixture(),v=f.create()
  const result=await Promise.all([
    v.Seed.balanceOf(2),v.Seed.balanceOf(2,{blockTag:122}),v.Seed.balanceOf(2,{...at,from:'owner'}),
    v.Seed.balanceOf(2,{...at,gasLimit:50000}),v.Seed.balanceOf.staticCall(2,at),
    v.Seed.sensitive(2,at),v.Unknown.balanceOf(2,at),v.RoundPolicy.paused(2,at),
    v.FarmRoster.preview.staticCall(2,{...at,from:'owner'}),v.FarmBalance.cropRule(2,at),
    v.Items.balanceOf(2,at)
  ])
  assert.deepEqual(result,[...Array(10).fill(17n),31n])
  assert.equal(f.groups.length,0)
  assert.equal(v.FarmRoster.runner,f.provider)
  assert.equal(v.FarmBalance.connect(f.provider).runner,f.provider)
  assert.equal(f.calls.at(-2).from,'owner')
})
test('constructor unsupported or previously disabled stays on individual reads per provider',async()=>{
  const f=fixture()
  f.error=Object.assign(Error('unsupported'),{code:4200})
  assert.deepEqual(await wave(f.create()),[17n,17n])
  assert.deepEqual(await wave(f.create()),[17n,17n])
  assert.equal(f.calls.length,4)
  assert.equal(f.groups.length,1)
  const g=fixture()
  disableSnapshotBatch(g.provider)
  assert.deepEqual(await wave(g.create()),[17n,17n])
  assert.equal(g.groups.length,0)
  assert.deepEqual(await wave(fixture().create()),[9n,9n])
})
test('reverting aggregate isolates original getter errors without disabling other batches',async()=>{
  const f=fixture()
  f.error=Object.assign(Error('execution reverted'),{code:'CALL_EXCEPTION'})
  f.revert='balanceOf2'
  const v=f.create()
  const result=await Promise.allSettled([v.Seed.balanceOf(1,at),v.Farm.balanceOf(2,at)])
  assert.equal(result[0].value,17n)
  assert.match(result[1].reason.message,/individual revert/)
  assert.equal(f.calls.length,2)
  f.error=null
  assert.deepEqual(await wave(f.create()),[9n,9n])
})
test('wallet rejection, rate limiting and malformed responses never fan out or poison the next snapshot',async()=>{
  for(const failure of [{code:4001},{code:429},{code:'CALL_EXCEPTION',info:{error:{code:-32005}}},
    Error('Invalid verification response.'),null]){
    const f=fixture()
    if(failure)f.error=failure
    else f.reply=['0x','0x']
    const v=f.create()
    await assert.rejects(Promise.all(Array.from({length:30},(_,i)=>v.Seed.balanceOf(i,at))))
    assert.equal(f.groups.length,1)
    assert.equal(f.calls.length,0)
    f.error=f.reply=null
    assert.deepEqual(await wave(f.create()),[9n,9n])
  }
})
