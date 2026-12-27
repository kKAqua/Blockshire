import {test} from 'node:test'
import assert from 'node:assert/strict'
import {albumCard,albumOwns,renderAlbum} from '../game/album.mjs'
import {equipmentChoice,collectionCopies} from '../game/collection-equipment.mjs'

const stride=2**32
const row=(collection,id=0)=>({collection,id:String(id),name:collection,image:'art.png',category:'NFT'})
const actor=albumCard(row('GenesisCharacters')),farm=albumCard(row('Farms')),house=albumCard(row('Houses'))
function fixture(){
  const calls=[]
  const farmRoster={character:1,active:0,equipped:[0,1],limit:3,perType:1,
    bindings:[{key:0,house:0},{key:1,house:1}],
    owned:[{id:0,tokens:[0,stride]},{id:1,tokens:[1]},{id:2,tokens:[2]}],
    houses:[{id:0,name:'Cabin'},{id:1,name:'Villa'},{id:stride,name:'Cabin'}]}
  const journey={draws:[{pool:0,equipped:1n,held:[0n,1n]},
    {pool:1,held:[0n,1n],tokens:[0n,1n,BigInt(stride)]},
    {pool:2,held:[0n,1n,2n],tokens:[0n,1n,2n,BigInt(stride)]}]}
  const ctx={calls,c:{},state:{active:true,playing:true,journey,farmRoster}}
  for(const name of ['perform','equipFarm','houseFarm','replaceFarm','visitFarm','send'])
    ctx[name]=(...args)=>calls.push([name,...args])
  return ctx
}

test('owned character details offer one explicit equip, not on render, locked or already equipped',async t=>{
  class Element{
    children=[];style={};isConnected=true
    append(n){this.children.push(n)}
    setAttribute(k,v){this[k]=v}
    replaceChildren(){this.children=[]}
    closest(){}
    focus(){}
    remove(){}
    flat(){return [this,...this.children.flatMap(c=>c.flat())]}
  }
  globalThis.document={createElement:()=>new Element()}
  t.after(()=>delete globalThis.document)
  const ctx=fixture(),host=new Element(),collection='GenesisCharacters'
  async function card(id){
    host.replaceChildren()
    await renderAlbum(host,{...ctx,rows:[row(collection,id)],detail:{collection,id:String(id)}})
    return host.flat().filter(n=>n.className==='book-equip')
  }
  assert.equal((await card(7)).length,0)
  assert.equal((await card(1)).length,0)
  assert.ok(host.flat().some(n=>n.textContent==='Equipped'))
  const [button]=await card(0)
  assert.equal(button.textContent,'Equip now')
  assert.equal(ctx.calls.length,0)
  await button.onclick()
  const [[name,op]]=ctx.calls
  assert.equal(name,'perform')
  assert.equal(op.action,'equip')
  assert.equal(op.pool,0)
  assert.equal(op.id,0n)
  button.isConnected=false
  await button.onclick()
  assert.equal(ctx.calls.length,1)
  ctx.state.active=false
  assert.equal((await card(0)).length,0)
})

test('same-design farms require the exact copy, outgoing slot and house before replacement',()=>{
  const c=fixture()
  assert.deepEqual(collectionCopies(farm,c),[0,stride])
  assert.equal(equipmentChoice(farm,c,0).run,undefined)
  const next=choices=>equipmentChoice(farm,c,stride,choices)
  assert.deepEqual(next().fields[0].options.map(o=>o.id),[0])
  assert.ok(!next({outgoing:1,home:0}).run)
  assert.ok(!next({outgoing:0}).run)
  assert.ok(!next({outgoing:0,home:1}).run)
  const replace=next({outgoing:0,home:stride})
  assert.equal(replace.label,'Review replacement')
  assert.deepEqual(c.calls,[])
  replace.run()
  assert.deepEqual(c.calls,[['replaceFarm',stride,stride,0]])
  c.lockedReason=key=>key===0?'Busy':''
  assert.ok(!next({outgoing:0,home:0}).run)
  c.state.journey.draws[2].tokens.pop()
  assert.deepEqual(collectionCopies(farm,c),[0])
  assert.ok(!next({outgoing:0,home:0}).run)
})

test('visit, add, bind and house change use distinct actions including farm zero',()=>{
  const c=fixture(),land=albumCard(row('Farms',2)),other=albumCard(row('Farms',1))
  equipmentChoice(other,c,1).run()
  assert.ok(!equipmentChoice(land,c,2).run)
  equipmentChoice(land,c,2,{home:stride}).run()
  assert.ok(!equipmentChoice(house,c,0,{farm:1}).run)
  assert.ok(!equipmentChoice(house,c,stride).run)
  equipmentChoice(house,c,stride,{farm:0}).run()
  c.state.farmRoster.bindings[0].house=null
  equipmentChoice(farm,c,0,{home:0}).run()
  assert.deepEqual(c.calls,[['visitFarm',1,'farm'],['equipFarm',2,stride],['houseFarm',0,stride],['houseFarm',0,0]])
})

test('practice switches local characters without unlocking NFTs or using a wallet',()=>{
  const c=fixture()
  const ctx={practice:true,practiceRoster:c.state.farmRoster,state:{},practiceCharacter:id=>c.calls.push(id)}
  assert.equal(albumOwns(actor,ctx.state),false)
  equipmentChoice(actor,ctx,0n).run()
  assert.deepEqual(c.calls,[0n])
  assert.deepEqual(collectionCopies(farm,{...ctx,practice:false}),[])
})

test('pet slots and exact owned pet serials are respected',()=>{
  const ctx=fixture(),pet=albumCard(row('Wildlife',2))
  ctx.state.ranch={pets:[{id:43n,generation:1,design:2,active:true,farmKey:0},
    {id:9n,generation:1,design:2,active:false},{id:12n,generation:2,design:2}],camp:{slots:1}}
  assert.deepEqual(collectionCopies(pet,ctx),[43n,9n])
  assert.ok(!equipmentChoice(pet,ctx,43n).run)
  assert.ok(!equipmentChoice(pet,ctx,9n).run)
  ctx.state.ranch.camp.slots=2
  assert.equal(equipmentChoice(pet,ctx,9n).label,'Equip now')
  assert.deepEqual(ctx.calls,[])
})
