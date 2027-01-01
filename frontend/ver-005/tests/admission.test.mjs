import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentOffer,rehearseOffer,starterUpdate,characterStarter,renderCharacterName,validCharacterName} from '../game/admission.mjs'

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
  for(const pack of root.group('offer-foil'))assert.match(pack.innerHTML,/sprout\.svg\?v=3/)
  assert.ok(root.find('1 test USDC'))
  assert.ok(root.find('Approve exactly 1 test USDC'))
  assert.ok(!root.all().some(el=>el.href))
  root.find('Try Genesis Draw').onclick()
  root.find('Back to menu').onclick()
  assert.deepEqual(events,['draw','exit'])
})
test('sold out pools prevent payment and multi-step activation must be atomic',t=>{
  const root=dom(t),calls=[]
  const payment={price:'1',balance:'1.25',steps:['Approve USDC','Activate']}
  const offer={supply:[11n,0n,2n],payment,mode:'supported',submit:m=>calls.push(m)}
  presentOffer(root,offer)
  assert.deepEqual(root.group('stock').map(e=>e.textContent),['Sold out','11 left','2 left'])
  assert.ok(root.group('warn').length)
  assert.ok(root.find('Balance · 1.25 test USDC'))
  assert.equal(calls.length,0)
  assert.ok(root.find('Start with free planting'))
  assert.ok(!root.find('Activate & get 1,000 SEED'))
  assert.ok(root.all().some(e=>e.textContent.includes('The first player to equip a character')))
  assert.ok(root.all().some(e=>e.textContent.includes('No activation payment')))
  assert.ok(!root.find('Activate & draw · 1 test USDC'))
  const available={...offer,supply:[11n,4n,2n]}
  presentOffer(root,{...available,mode:'unsupported'})
  assert.ok(!root.find('Activate & draw · 1 test USDC'))
  assert.ok(root.find('Refresh'))
  presentOffer(root,available)
  root.find('Activate & draw · 1 test USDC').onclick()
  assert.deepEqual(calls,['supported'])
  presentOffer(root,{...available,mode:'unsupported',payment:{...payment,steps:['Activate']}})
  root.find('Activate & draw · 1 test USDC').onclick()
  assert.deepEqual(calls,['supported','unsupported'])
  presentOffer(root,{...offer,paused:true})
  assert.ok(!root.find('Activate · 1 test USDC'))
  assert.ok(root.find('Refresh'))
})
test('low USDC offers a fixed Circle link and refresh, without submitting a wallet operation',t=>{
  const root=dom(t)
  let refreshed=false
  const offer={supply:[1n,1n,1n],mode:'supported',submit:()=>assert.fail(),
    payment:{price:'1',balance:'0.5',low:true,steps:[]},refresh:()=>{refreshed=true}}
  presentOffer(root,offer)
  const link=root.find('Get test USDC from Circle ↗')
  assert.equal(link.href,'https://faucet.circle.com/')
  assert.equal(link.rel,'noopener noreferrer')
  assert.equal(link.target,'_blank')
  assert.ok(!root.find('Activate · 1 test USDC'))
  root.find('Refresh').onclick()
  assert.equal(refreshed,true)
  for(const patch of [{paused:true},{payment:{...offer.payment,price:null}}]){
    presentOffer(root,{...offer,...patch})
    assert.ok(!root.all().some(el=>el.href))
  }
})

test('first equip explains starter planting and cannot pay any character',()=>{
  const j={draws:[{equipped:0n}],usedCharacters:[0n,2n],starters:{0:{eligible:true},2:{eligible:false}}}
  assert.match(characterStarter(j,0n),/Choose one farm/)
  assert.match(characterStarter(j,2n),/No starter planting/)
  assert.match(characterStarter(j,13n),/Never equipped/)
  assert.match(starterUpdate({},j),/Starter planting/)
  assert.equal(starterUpdate(j,j),undefined)
  j.starters[0]={eligible:true,assigned:true,farm:0n,remaining:4}
  assert.match(characterStarter(j,0n),/Farm #0 · 4 free/)
})

test('only unnamed equipped characters offer a one-use name review, including token zero and original artwork names',t=>{
  const root=dom(t),events=[]
  const rename=(...args)=>events.push(args)
  renderCharacterName(root,0n,'',rename)
  const input=root.all().find(el=>el.pattern),review=root.find('Review name')
  assert.ok(review.disabled)
  for(const text of ['', '🐿', 'Élie', 'A name', 'ABCdef12345', 'name!', 'abc_', ' a', 'a\n']){
    input.value=text
    input.oninput()
    assert.ok(review.disabled)
    review.onclick()
    assert.ok(!validCharacterName(text))
  }
  for(const text of ['Aqua','a0B1c2D3e4','1']){
    input.value=text
    input.oninput()
    assert.equal(review.disabled,false)
    review.onclick()
  }
  assert.deepEqual(events,[[0n,'Aqua'],[0n,'a0B1c2D3e4'],[0n,'1']])
  root.replaceChildren()
  renderCharacterName(root,0n,'Aqua',rename)
  assert.ok(root.find('Name Status · Named · Renamed · Yes'))
  assert.ok(!root.find('Review name'))
  root.replaceChildren()
  renderCharacterName(root,42n,'',undefined)
  assert.ok(root.find('Name Status · Unnamed · Renamed · No · 1 free rename left'))
  assert.ok(!root.find('Review name'))
})
