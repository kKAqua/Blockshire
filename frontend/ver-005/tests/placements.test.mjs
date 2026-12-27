import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basics,pack,unpack,isBound,objects,bundleSummary,placementWord,carry,sockets} from '../game/furniture.mjs'
import {arrangePlan,localHomes,readInterior,resetRoom} from '../game/interior.mjs'

const loose = word => word & 0x7fffffff

test('placing any of 64 designs in any orientation always sets the transfer bit',()=>{
  for(let id=1;id<=64;id++)for(let turn=0;turn<4;turn++){
    const token=pack({id,x:288,y:314,room:0,turn,bound:false})
    assert.equal(isBound(token),true)
    assert.deepEqual(unpack(token),{id,x:288,y:314,room:0,turn,flip:!!(turn&1),bound:true})
    assert.equal(placementWord(loose(token)),token)
  }
  for(const design of [0,1,2]){
    const starter=basics(design)
    assert.equal(starter.length,2)
    assert.ok(starter.every(isBound))
    const [bed]=objects(starter,design)
    assert.deepEqual(resetRoom(design,bed.room,[]),starter)
  }
})

test('moving and rotating furniture also carries the placed tabletop item',()=>{
  const table=pack({id:49,x:312,y:302,turn:0,room:0})
  const [first]=objects([table],0)
  const [piece]=objects([pack({id:53,...sockets(first)[0],turn:0,room:0})],0)
  const [next]=objects([pack({...first,x:348,y:322,turn:1})],0)
  const moved=unpack(pack(carry(first,next,piece)))
  assert.deepEqual([moved.x,moved.y,moved.turn,moved.bound],
    [sockets(next)[0].x,sockets(next)[0].y,1,true])
})

test('review and the single arrange call use a fresh copy of the same normalized draft',async()=>{
  const token=4294967297n,version=8n
  const [a,b]=basics(1)
  const draft=[loose(a),BigInt(loose(b))]
  const plan=arrangePlan({token,version},draft)
  assert.deepEqual(plan.steps,[{target:'Furniture',method:'arrange',args:[token,[a,b],version]}])
  assert.match(plan.summary,/All placed furniture transfers with the house/)
  assert.match(plan.summary,/#1017/)
  assert.match(plan.summary,/#1002/)
  assert.doesNotMatch(plan.summary,/unbound/i)
  draft.length=0
  assert.deepEqual(plan.steps[0].args[1],[a,b])
  for(const invalid of [-1,2n**32n,'3',NaN,2.1])
    assert.throws(()=>arrangePlan({token,version},[invalid]),RangeError)
  // A read must never create new rights by silently upgrading an old layout.
  const read=await readInterior({layout:()=>[version,[loose(a),b]],issued:()=>true},token,{blockTag:112})
  assert.ok(!isBound(read.decor[0]))
  assert.doesNotMatch(bundleSummary(read.decor),/#1017/)
})

test('practice and Editor only commit on Save, then transfer each placed copy with its own house',()=>{
  const s={furniture:{3:2}},homes=localHomes()
  const first=0,second=2**32
  homes.issue(s,first,0)
  homes.issue(s,second,0)
  const original=homes.decor(first)
  const extra=[300,448].map(x=>pack({id:3,room:0,x,y:300,turn:3}))
  const draft=[...original,...extra.map(loose)]
  assert.deepEqual(homes.decor(first),basics(0))
  assert.equal(homes.inventory(second,s.furniture)[3],2)
  homes.save(first,draft)
  const placed=homes.decor(first)
  assert.deepEqual(placed,[...original,...extra])
  assert.equal(homes.inventory(second,s.furniture)[3],0)
  draft.pop()
  assert.equal(homes.inventory(second,s.furniture)[3],0)
  homes.save(first,draft)
  assert.equal(homes.inventory(second,s.furniture)[3],1)
  const sale=[...original,extra[0]]
  homes.transfer(s,first,false)
  assert.equal(s.furniture[3],1)
  assert.deepEqual(homes.decor(first),sale)
  assert.deepEqual(homes.decor(second),basics(0))
  homes.transfer(s,first,true)
  assert.deepEqual(homes.decor(first),sale)
  assert.equal(s.furniture[3],2)
  homes.save(first,[])
  assert.equal(homes.inventory(second,s.furniture)[3],2)
})

test('the shared room editor has no separate binding switch or keyboard toggle',()=>{
  const read=file=>readFileSync(new URL('../game/'+file,import.meta.url),'utf8')
  const view=read('decorate.mjs')
  assert.doesNotMatch(view+read('decorate.css'),/toggleBond|home-bond|\bUnbind\b|\bbond\.click|\bbound:false/)
  assert.equal(view.match(/await save\(/g)?.length,1)
  assert.match(view,/All placed furniture transfers with the house/)
  for(const name of ['market.mjs','training.mjs'])assert.match(read(name),/All placed furniture transfers with the house/)
})
