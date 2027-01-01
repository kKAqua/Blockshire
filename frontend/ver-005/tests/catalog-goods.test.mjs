import test from 'node:test'
import assert from 'node:assert/strict'
import {installDesigns} from '../game/catalog-definitions.mjs'
import {styleRows,readStyleStock,stylePlan} from '../game/catalog-goods.mjs'
import {validPlan} from '../game/actions.mjs'
import {voucherStep} from '../game/livestock.mjs'

const account='0x'+'1'.repeat(40),a={Farm:'0x'+'2'.repeat(40),RoundPolicy:'0x'+'3'.repeat(40)}
const designs=[
  {kind:10,id:'8000',base:3001,name:'New seeds'},
  {kind:11,id:'8000',base:7000,name:'New item'},
  {kind:12,id:'8001',base:5000,name:'Blue hen'}]
test('Farm and Items retain separate holdings for equal type numbers',async()=>{
  installDesigns([])
  assert.deepEqual(await readStyleStock({},account,{}),{})
  installDesigns(designs)
  const rows=styleRows([])
  assert.equal(rows.length,3)
  const library=new URL('../../nft/',import.meta.url).href
  assert.deepEqual(rows.map(row=>row.image),['Farm/images/8000.png','Items/images/8000.png','Farm/images/8001.png'].map(file=>library+file))
  assert.equal(styleRows(rows).length,3)
  const at={blockTag:37}
  function token(units){
    return {async balanceOfBatch(wallets,ids,block){
      assert.equal(block,at)
      assert.deepEqual(wallets,ids.map(()=>account))
      return ids.map(()=>units)
    }}
  }
  assert.deepEqual(await readStyleStock({Farm:token(7n),Items:token(4n)},account,at),
    {'Farm:8000':7n,'Farm:8001':7n,'Items:8000':4n})
  for(const restore of [false,true]){
    const plan=stylePlan(8000,restore)
    assert.ok(validPlan(a,plan.steps,account))
    assert.ok(!validPlan(a,[...plan.steps,...plan.steps],account))
    assert.ok(!validPlan(a,[{...plan.steps[0],target:'Items'}],account))
    assert.ok(!validPlan(a,[{...plan.steps[0],args:[8000n,0n,restore]}],account))
  }
  assert.throws(()=>stylePlan(8100,true))
})
test('An adoption consumes the exact voucher and quotes the inherited lifespan',async()=>{
  installDesigns(designs)
  const ctx={account,a,c:{RoundPolicy:{maxLifespan:async id=>{assert.equal(id,5000);return 1200n}}}}
  const {step}=await voucherStep(ctx,0,1,0,8001)
  assert.equal(step.args[2],8001)
  assert.ok(validPlan(a,[step],account))
  await assert.rejects(voucherStep(ctx,0,1,1,8001))
  await assert.rejects(voucherStep(ctx,0,1,0,8000))
  installDesigns([])
  assert.ok(!validPlan(a,[step],account))
})

test('styled vouchers retain the exact uint64 ID through adoption approval',async t=>{
  const id=(1n<<64n)-1n
  installDesigns([...designs,{kind:12,id:String(id),base:5000,name:'Golden hen'}])
  t.after(()=>installDesigns([]))
  const ctx={account,a,c:{RoundPolicy:{maxLifespan:async()=>1200n}}}
  const {step}=await voucherStep(ctx,0,1,0,id)
  assert.equal(step.args[2],id)
  const accepted=value=>validPlan(a,[{...step,args:[account,a.RoundPolicy,value,...step.args.slice(3)]}],account)
  for(const valid of [id,8001n,8001,5000,5010])assert.ok(accepted(valid))
  for(const unknown of [String(id),id-1n,id+1n,Number(id),8000n,5000n,-1,5011])assert.equal(accepted(unknown),false)
})
