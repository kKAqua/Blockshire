import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentOffer,rehearseOffer} from '../game/admission.mjs'

function dom(t){
  class El{
    children=[];attributes={};textContent='';innerHTML=''
    append(el){this.children.push(el)}
    replaceChildren(...els){this.children=els}
    setAttribute(k,v){this.attributes[k]=v}
    querySelectorAll(){return []}
    all(){return [this,...this.children.flatMap(el=>el.all())]}
    find(text){return this.all().find(el=>el.textContent===text)}
    group(cls){return this.all().filter(el=>el.className===cls)}
  }
  globalThis.document={createElement:()=>new El()}
  t.after(()=>delete globalThis.document)
  return new El()
}
test('the Editor shows three sealed packs in Draw order, and only performs local actions',t=>{
  const root=dom(t),events=[]
  rehearseOffer(root,()=>events.push('draw'),()=>events.push('exit'))
  assert.deepEqual(root.group('offer-foil').map(el=>el.innerHTML.match(/data-foil="(\d)"/)[1]),['1','0','2'])
  for(const pack of root.group('offer-foil'))assert.match(pack.innerHTML,/sprout.png/)
  assert.ok(root.find('1 test USDC'))
  assert.ok(root.find('Approve exactly 1 test USDC'))
  assert.ok(!root.all().some(el=>el.href))
  root.find('Try Genesis Draw').onclick()
  root.find('Back to menu').onclick()
  assert.deepEqual(events,['draw','exit'])
})
test('live supply follows collection IDs and USDC supports separate or grouped review',t=>{
  const root=dom(t),calls=[]
  const payment={price:'1',balance:'1.25',steps:['Approve USDC','Activate']}
  const offer={award:'1,000',supply:[11n,0n,2n],payment,mode:'supported',submit:m=>calls.push(m)}
  presentOffer(root,offer)
  assert.deepEqual(root.group('stock').map(e=>e.textContent),['Sold out','11 left','2 left'])
  assert.ok(root.group('warn').length)
  assert.ok(root.find('Balance · 1.25 test USDC'))
  assert.equal(calls.length,0)
  root.find('Activate & get 1,000 SEED').onclick()
  root.find('Confirm separately').onclick()
  assert.deepEqual(calls,['supported','unsupported'])
  presentOffer(root,{...offer,paused:true})
  assert.ok(!root.find('Activate & get 1,000 SEED'))
  assert.ok(root.find('Refresh'))
})
test('low USDC offers a fixed Circle link and refresh, without submitting a wallet operation',t=>{
  const root=dom(t)
  let refreshed=false
  const offer={award:'1,000',supply:[1n,1n,1n],mode:'supported',submit:()=>assert.fail(),
    payment:{price:'1',balance:'0.5',low:true,steps:[]},refresh:()=>{refreshed=true}}
  presentOffer(root,offer)
  const link=root.find('Get test USDC from Circle ↗')
  assert.equal(link.href,'https://faucet.circle.com/')
  assert.equal(link.rel,'noopener noreferrer')
  assert.equal(link.target,'_blank')
  assert.ok(!root.find('Activate & get 1,000 SEED'))
  root.find('Refresh').onclick()
  assert.equal(refreshed,true)
  for(const patch of [{paused:true},{payment:{...offer.payment,price:null}}]){
    presentOffer(root,{...offer,...patch})
    assert.ok(!root.all().some(el=>el.href))
  }
})
