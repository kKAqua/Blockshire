import test from 'node:test'
import assert from 'node:assert/strict'
import {mountPracticeGate,practiceRoutes,previewFarms,repairQuote} from '../game/practice-trail.mjs'
import {previewRoute} from '../game/unlock-preview.mjs'

function catalog(){
  const round='ver-005-dev'
  const rows=['plains-bridge','coast-skiff','highlands-bridge'].map((key,i)=>({
    id:i+1,key,kind:0,scope:1,open:true,price:['10.01','0','15'][i],revision:1
  }))
  const bridge={read:(topic,key)=>topic==='unlocks'&&key===round?{round,rows}:null}
  return {rows,quote:r=>repairQuote(r,id=>previewRoute(id,bridge))}
}

test('practice reads a separate quote per climate and only uses defaults before sync',()=>{
  const {rows,quote}=catalog()
  assert.deepEqual([0,1,2].map(r=>quote(r).amount),[10.01,0,15])
  assert.equal(repairQuote(1,()=>null).amount,100)
  assert.ok(repairQuote(1,()=>{throw Error()}).error)
  rows[1].open=false
  assert.equal(quote(1).closed,true)
  assert.equal(quote(0).amount,10.01)
  for(const price of ['0.001','0.000000000000000001','125.990000000000000001','9007199254740992','-1']){
    rows[2].price=price
    assert.ok(quote(2).error)
    assert.equal(quote(2).amount,undefined)
  }
})

test('a free first coastal farm and its sibling have independent repairs across changed mint order',()=>{
  const saved=practiceRoutes()
  const first=previewFarms({farmDesign:id=>[1,1,0][id]},saved)
  first.record(0,0)
  first.record(1,12.5)
  assert.equal(first.repaired(0),true)
  assert.equal(first.paid(0),0)
  assert.equal(first.repaired(2),false)
  const again=previewFarms({farmDesign:id=>[0,1,2,1][id]},saved)
  assert.equal(again.paid(3),12.5)
  assert.equal(again.repaired(0),false)
  assert.equal(again.repaired(1),true)
  assert.equal(again.paid(1),0)
  assert.equal(again.repaired(2),false)
  assert.equal(practiceRoutes().repaired(1),false)
})

// Exercise the real crossing message and confirmation handler with a small dialog fixture.
function crossing(region){
  const {rows,quote}=catalog()
  const routes=practiceRoutes()
  const controls={'#cancel-repair':{},'#pay-repair':{}},charges=[],notices=[]
  let receive,dialog,visits=0,farm=0
  const win={location:{origin:'https://editor.example'},setTimeout:fn=>fn(),
    addEventListener(name,fn){if(name==='message')receive=fn},removeEventListener(){}}
  const frame={contentWindow:{postMessage(){},focus(){}}}
  const doc={defaultView:win,body:{append(node){dialog=node}},
    createElement:()=>({showModal(){this.open=true},close(){this.open=false},remove(){},querySelector:key=>controls[key]})}
  const gate=mountPracticeGate({doc,frame:()=>frame,region:()=>region,active:()=>true,
    balance:()=>500,debit:n=>charges.push(n),notice:text=>notices.push(text),go:()=>{visits++},
    routes:{...routes,quote,selected:()=>farm}})
  function emit(type){
    receive({source:frame.contentWindow,origin:win.location.origin,
      data:{channel:'bs:crossing:1',region,type,x:region===1||type==='scout'?1162:652,y:317}})
  }
  emit('init')
  return {routes,offer:rows[region],gate,charges,notices,emit,select:id=>{farm=id},
    confirm:()=>controls['#pay-repair'].onclick(),html:()=>dialog?.innerHTML,visits:()=>visits}
}

test('a changed revision or selected farm invalidates confirmation, and a valid payment runs once',t=>{
  const c=crossing(0)
  t.after(()=>c.gate.destroy())
  c.emit('repair')
  assert.match(c.html(),/10[.]01 SEED/)
  ++c.offer.revision
  c.confirm()
  c.emit('repair')
  c.select(1)
  c.confirm()
  assert.deepEqual(c.charges,[])
  c.emit('repair')
  c.confirm()
  c.emit('repair')
  assert.deepEqual(c.charges,[10.01])
})

test('a free repair survives closure while a closed or unrepresentable new quote cannot proceed',t=>{
  const c=crossing(1)
  t.after(()=>c.gate.destroy())
  c.offer.open=false
  c.emit('repair')
  assert.match(c.notices.at(-1),/off sale/)
  c.offer.open=true
  c.offer.price='0.001'
  c.emit('repair')
  assert.equal(c.html(),undefined)
  c.offer.price='0'
  c.emit('repair')
  assert.match(c.html(),/Repair for free/)
  c.confirm()
  c.offer.open=false
  c.emit('scout')
  assert.equal(c.visits(),1)
  assert.deepEqual(c.charges,[0])
})
