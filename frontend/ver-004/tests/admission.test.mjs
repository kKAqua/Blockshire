import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentOffer,rehearseOffer,grantUpdate,characterGrant,starterStatus,renderCharacterName,validCharacterName} from '../game/admission.mjs'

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
  assert.ok(root.find('1,000 SEED starter grant'))
  assert.ok(!root.find('Activate & get 1,000 SEED'))
  assert.ok(root.all().some(e=>e.textContent.includes('One wallet can earn multiple grants')))
  assert.ok(root.all().some(e=>e.textContent.includes('without a character')))
  root.find('Activate · 1 test USDC').onclick()
  root.find('Confirm separately').onclick()
  assert.deepEqual(calls,['supported','unsupported'])
  presentOffer(root,{...offer,paused:true})
  assert.ok(!root.find('Activate · 1 test USDC'))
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
  assert.ok(!root.find('Activate · 1 test USDC'))
  root.find('Refresh').onclick()
  assert.equal(refreshed,true)
  for(const patch of [{paused:true},{payment:{...offer.payment,price:null}}]){
    presentOffer(root,{...offer,...patch})
    assert.ok(!root.all().some(el=>el.href))
  }
})

test('each new character earns a grant once across all owners, claimable one at a time even when several are pending',()=>{
  const grant=1000n*10n**18n
  const j={grant,usedCharacters:[0n],available:0n,pendingGrant:0n,draws:[{held:[0n,13n],equipped:0n}]}
  assert.equal(characterGrant(j,0n),'Character grant used')
  assert.equal(characterGrant(j,13n),'First equip earns 1,000 SEED')
  assert.equal(grantUpdate({},j),undefined)
  assert.ok(!starterStatus(j).op)
  const earned={...j,usedCharacters:[0n,13n],draws:[{held:[0n,13n],equipped:13n}]}
  assert.equal(grantUpdate(j,earned),'Starter grant paid · 1,000 SEED')
  const deferred={...earned,pendingGrant:2n*grant}
  assert.match(grantUpdate(j,deferred),/earned/)
  assert.equal(characterGrant(deferred,2n),'First equip earns 1,000 SEED')
  assert.equal(starterStatus(deferred).op,null)
  const funded={...deferred,available:grant}
  const op=starterStatus(funded).op
  assert.equal(op.action,'claimGrant')
  assert.equal(op.amount,grant)
  assert.match(starterStatus(funded).title,/2,000 SEED/)
  const partly={...funded,pendingGrant:grant},paid={...funded,pendingGrant:0n}
  assert.equal(grantUpdate(funded,partly),'Starter grant collected · 1,000 SEED')
  assert.equal(grantUpdate(partly,paid),'Starter grant collected · 1,000 SEED')
  assert.equal(grantUpdate(paid,paid),undefined)
  assert.ok(!starterStatus(paid).op)
  assert.equal(starterStatus({grant:0n}),undefined)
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
