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
  root.find('1 test USDT')
  root.group('offer-choice')[1].onclick()
  assert.ok(root.find('Approve exactly 1 test USDT'))
  assert.equal(root.group('offer-choice')[1].attributes['aria-pressed'],'true')
  root.find('Try Genesis Draw').onclick()
  root.find('Back to menu').onclick()
  assert.deepEqual(events,['draw','exit'])
})
test('live supply follows collection IDs, changing test tokens keeps the wallet mode and exact plan',t=>{
  const root=dom(t),calls=[]
  const payments=['USDC','USDT'].map(coin=>({coin,price:'1',steps:['Approve '+coin,'Activate']}))
  const offer={award:'1,000',supply:[11n,0n,2n],payments,selected:0,mode:'supported',submit:(p,m)=>calls.push([p.coin,m])}
  presentOffer(root,offer)
  assert.deepEqual(root.group('stock').map(e=>e.textContent),['Sold out','11 left','2 left'])
  assert.ok(root.group('warn').length)
  root.group('offer-choice')[1].onclick()
  assert.equal(calls.length,0)
  root.find('Activate & get 1,000 SEED').onclick()
  root.find('Confirm separately').onclick()
  assert.deepEqual(calls,[['USDT','supported'],['USDT','unsupported']])
  presentOffer(root,{...offer,paused:true})
  assert.ok(!root.find('Activate & get 1,000 SEED'))
  assert.ok(root.find('Refresh'))
})
