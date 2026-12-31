import test from 'node:test'
import assert from 'node:assert/strict'
import {farmUnlockPanel} from './farm-unlock-panel.mjs'

const player='0x'+'a'.repeat(40), id=(2n**64n+3n).toString()
const farms=[
  {id:'0',plots:9,pens:3,feeders:[true,true,true],region:3,repaired:true},
  {id,plots:2,pens:2,feeders:[true,false],region:2,repaired:false},
  {id:'5',plots:9,pens:0,feeders:[],region:1,repaired:false}
]
import {grantChoices} from './farm-unlocks.mjs'
function setup(overrides={}) {
  const reviews=[],nodes=new Map()
  const get=selector=>{
    if(!nodes.has(selector))nodes.set(selector,{isConnected:true,focus(){}})
    return nodes.get(selector)
  }
  const dialog={querySelector:get,open:true,childNodes:[]}
  farmUnlockPanel({
    live:{contracts:{}},dialog,show(){nodes.clear()},btn:()=>'',esc:String,getAddress:String,
    readFarmUnlocks:async()=>farms,grantChoices,current:()=>true,canGrant:true,formOp:(...args)=>args,
    review:op=>reviews.push(op),...overrides,
  })
  const click=name=>get('[data-act="'+name+'"]').onclick({stopPropagation(){}})
  const input=(name,value)=>{const node=get('[name="'+name+'"]');node.value=value;node.onchange?.()}
  const query=(wallet=player)=>{input('plotPlayer',wallet);return click('lookupGrant')}
  return {query,get,input,click,reviews}
}

test('panel selects by exact NFT number and previews an absolute total, including the shortcut',async()=>{
  const {query,get,input,click,reviews}=setup()
  await query()
  await click('grantAll')
  input('grantFarm','0')
  assert.match(get('#plotStatus').textContent,/全部解锁/)
  await click('grantAll')
  assert.equal(reviews.length,0)
  input('grantFarm',id)
  input('grantTarget','4')
  await click('previewGrant')
  await click('grantAll')
  assert.deepEqual(reviews.map(op=>op.slice(0,3)),[4,9].map(total=>['Homestead','grantUnlock',[player,id,1,0,2,total]]))
})

test('pen totals, individual feeder slots, and the correct regional route go to separate reviews',async()=>{
  const {query,get,input,click,reviews}=setup()
  await query()
  input('grantFarm',id)
  input('grantItem','2-0')
  assert.match(get('[data-act="grantAll"]').textContent,/3 栏/)
  await click('grantAll')
  input('grantItem','3-0')
  await click('previewGrant')
  assert.equal(reviews.length,1)
  input('grantItem','3-1')
  assert.equal(get('#grantTotal').hidden,true)
  await click('grantAll')
  await click('previewGrant')
  input('grantItem','4-0')
  await click('previewGrant')
  input('grantFarm','5')
  assert.match(get('#plotStatus').textContent,/开通牧栏/)
  input('grantItem','3-0')
  await click('previewGrant')
  input('grantItem','4-0')
  await click('previewGrant')
  assert.deepEqual(reviews.map(op=>op[2]),[
    [player,id,2,0,2,3],[player,id,3,1,0,1],[player,id,4,0,0,1],[player,'5',4,0,0,1]
  ])
  assert.match(reviews[1][3],/牧栏 2/)
  assert.match(reviews[2][3],/修船/)
  assert.match(reviews[3][3],/修桥/)
  assert.match(reviews[3][5].impact,new RegExp(player))
})

test('additional one-time actions from the supported list need no extra button or dispatch path',async()=>{
  const extra={kind:5,slot:2,label:'新设施',current:0,max:1}
  const {query,input,click,reviews}=setup({grantChoices:f=>[...grantChoices(f),extra]})
  await query()
  input('grantFarm','0')
  await click('previewGrant')
  assert.deepEqual(reviews[0][2],[player,'0',5,2,0,1])
})

test('read-only mode rejects invalid wallets before RPC, and exposes no grant action',async()=>{
  let calls=0
  const {query,get,input}=setup({canGrant:false,readFarmUnlocks:async()=>{calls++;return farms}})
  await query('0x'+'0'.repeat(40))
  await query('invalid')
  assert.equal(calls,0)
  await query()
  input('grantFarm',id)
  assert.equal(calls,1)
  assert.match(get('#plotStatus').textContent,/农田 2\/9/)
  assert.equal(get('[data-act="grantAll"]').disabled,true)
  assert.equal(get('[data-act="previewGrant"]').disabled,true)
  assert.equal(get('[data-act="grantAll"]').onclick,undefined)
  assert.equal(get('[data-act="previewGrant"]').onclick,undefined)
})

test('an obsolete wallet response never replaces the current panel',async()=>{
  let active=true
  const {query,get}=setup({current:()=>active,readFarmUnlocks:async()=>{active=false;return farms}})
  await query()
  assert.equal(get('[name="grantFarm"]').onchange,undefined)
})
