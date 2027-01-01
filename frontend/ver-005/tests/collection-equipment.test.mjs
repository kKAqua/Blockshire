import {test} from 'node:test'
import assert from 'node:assert/strict'
import {albumCard,albumOwns,renderAlbum} from '../game/album.mjs'
import {equipmentChoice,collectionCopies} from '../game/collection-equipment.mjs'

const duplicate=23
const row=(collection,id=0)=>({collection,id:String(id),name:collection,image:'art.png',category:'NFT'})
const actor=albumCard(row('GenesisCharacters')),farm=albumCard(row('Farms')),house=albumCard(row('Houses'))
function fixture(){
  const calls=[]
  const farmRoster={character:1,active:0,equipped:[0,1],limit:3,perType:1,
    bindings:[{key:0,house:0},{key:1,house:1}],
    owned:[{id:0,tokens:[0,duplicate]},{id:1,tokens:[1]},{id:2,tokens:[2]}],
    houses:[{id:0,design:0,name:'Cabin'},{id:1,design:1,name:'Villa'},{id:duplicate,design:0,name:'Cabin'}]}
  const journey={draws:[{pool:0,equipped:1n,held:[0n,1n]},
    {pool:1,held:[0n,1n],tokens:[0n,1n,BigInt(duplicate)],designs:{0:0n,1:1n,23:0n}},
    {pool:2,held:[0n,1n,2n],tokens:[0n,1n,2n,BigInt(duplicate)],designs:{0:0n,1:1n,2:2n,23:0n}}]}
  const ctx={calls,c:{},state:{active:true,playing:true,journey,farmRoster}}
  for(const name of ['perform','equipFarm','houseFarm','replaceFarm','visitFarm','send'])
    ctx[name]=(...args)=>calls.push([name,...args])
  return ctx
}

function surface(t){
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
  return new Element()
}

test('owned character details offer one explicit equip, not on render, locked or already equipped',async t=>{
  const ctx=fixture(),host=surface(t),collection='GenesisCharacters'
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
  assert.deepEqual(collectionCopies(farm,c),[0,duplicate])
  assert.equal(equipmentChoice(farm,c,0).run,undefined)
  const next=choices=>equipmentChoice(farm,c,duplicate,choices)
  assert.deepEqual(next().fields[0].options.map(o=>o.id),[0])
  assert.ok(!next({outgoing:1,home:0}).run)
  assert.ok(!next({outgoing:0}).run)
  assert.ok(!next({outgoing:0,home:1}).run)
  const replace=next({outgoing:0,home:duplicate})
  assert.equal(replace.label,'Review replacement')
  assert.deepEqual(c.calls,[])
  replace.run()
  assert.deepEqual(c.calls,[['replaceFarm',duplicate,duplicate,0]])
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
  equipmentChoice(land,c,2,{home:duplicate}).run()
  assert.ok(!equipmentChoice(house,c,0,{farm:1}).run)
  assert.ok(!equipmentChoice(house,c,duplicate).run)
  equipmentChoice(house,c,duplicate,{farm:0}).run()
  c.state.farmRoster.bindings[0].house=null
  equipmentChoice(farm,c,0,{home:0}).run()
  assert.deepEqual(c.calls,[['visitFarm',1,'farm'],['equipFarm',2,duplicate],['houseFarm',0,duplicate],['houseFarm',0,0]])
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


test('Equipment opens first, pairs each farm and house and selects only the exact owned copy',async t=>{
  const ctx=fixture(),host=surface(t)
  const rows=['GenesisCharacters','Houses','Farms','Wildlife'].flatMap(key=>[0,1,2].map(id=>row(key,id)))
  ctx.state.ranch={pets:[{id:42n,generation:1,design:2,active:true,farmKey:0},
    {id:43n,generation:1,design:2,active:false}],camp:{slots:3}}
  let page
  const open=async(section,detail={})=>{
    host.replaceChildren()
    page={...ctx,open,rows,section,detail}
    await renderAlbum(host,page)
  }
  const all=cls=>host.flat().filter(n=>n.className===cls)
  const slot=part=>all('book-slot').find(n=>n['aria-label']?.startsWith(part))
  await open('album')
  assert.deepEqual(all('book-tab').map(b=>b.textContent),[
    'Equipment','Characters','Houses','Farms','Produce & livestock','Items','Pets'])
  assert.equal(all('book-tab')[0]['aria-pressed'],'true')
  assert.equal(all('book-slot').length,11)
  assert.match(slot('House · Houses · #0 ·')['aria-label'],/Farm #0/)
  assert.match(slot('House · Houses · #1 ·')['aria-label'],/Farm #1/)
  assert(!slot('Character · GenesisCharacters · #2'))
  await slot('Farm · Farms · #23').onclick()
  assert.equal(page.detail.selectedToken,duplicate)
  assert.equal(host.flat().find(n=>n['aria-label']==='Choose farm ID'),undefined)
  assert.ok(host.flat().some(n=>n.textContent==='Farm #23'))
  assert.ok(host.flat().some(n=>n.textContent==='Token ID'))
  assert.equal(all('book-equip')[0].disabled,true)
  assert.equal(all('book-back')[0].textContent,'‹  Back to Equipment')
  ctx.state.journey.draws[2].tokens.pop()
  await open('album',page.detail)
  assert.equal(all('book-equip').length,0)
  assert.ok(host.flat().some(n=>n.textContent?.includes('no longer available')))
  await all('book-back')[0].onclick()
  assert(!slot('Farm · Farms · #23'))
  await slot('Pet · Wildlife · #43').onclick()
  assert.equal(page.detail.selectedToken,43n)
  assert.equal(all('book-equip')[0].textContent,'Equip now')
  assert.deepEqual(ctx.calls,[])
})

test('Select farm on the title preserves wallet equipment and handles farm zero',()=>{
  const ctx=fixture()
  ctx.selectFarmLabel='Select farm'
  ctx.state.farmRoster.active=1
  const choice=equipmentChoice(farm,ctx,0)
  assert.equal(choice.label,'Select farm')
  choice.run()
  assert.deepEqual(ctx.calls,[['visitFarm',0,'farm']])
})

test('a stale companion copy cannot be assigned, kept or used for replacement',()=>{
  const c=fixture(),[,,land]=c.state.journey.draws
  const homes=c.state.journey.draws[1]
  const choice=home=>equipmentChoice(farm,c,duplicate,{outgoing:0,home})
  assert.ok(choice(duplicate).run)
  homes.tokens.pop()
  assert.equal(choice(duplicate).run,undefined)
  assert.ok(choice(0).run)
  homes.designs[0]=1n
  assert.equal(choice(0).run,undefined)
  homes.designs[0]=0n
  land.tokens.shift()
  assert.equal(choice(0).run,undefined)
  assert.deepEqual(c.calls,[])
})

test('later generations keep token identity when the gallery reuses older character and pet art',async t=>{
  const ctx=fixture(),host=surface(t),id=(1n<<96n)+3n
  ctx.state.journey.characterProfiles={[id]:{race:0,generation:2,design:1}}
  ctx.state.journey.draws[0].held.push(id)
  const pet={id,generation:2,design:5,species:0,active:false,name:'Sprite'}
  ctx.state.ranch={pets:[pet],camp:{slots:2}}
  const rows=[row('GenesisCharacters'),row('Wildlife')]
  const details=[]
  await renderAlbum(host,{...ctx,rows,detail:{},open:(_,detail)=>details.push(detail)})
  const items=host.flat().filter(n=>n['aria-label']?.includes('#'+id))
  assert.equal(items.length,2)
  for(const item of items)item.onclick()
  assert.ok(details.every(d=>d.selectedToken===id))
  for(const detail of details){
    host.replaceChildren()
    await renderAlbum(host,{...ctx,rows,detail})
    const equip=host.flat().find(n=>n.className==='book-equip')
    assert.equal(equip.textContent,'Equip now')
    if(detail.collection==='GenesisCharacters')await equip.onclick()
  }
  assert.equal(ctx.calls.length,1)
  assert.equal(ctx.calls[0][1].id,id)
})

test('the wallet tab keeps 005 session controls apart from explicit owner redraws',async t=>{
  const {renderPanel}=await import('../game/panels.mjs')
  const ctx=fixture(),host=surface(t),actions=[]
  const {journey}=ctx.state
  for(const draw of journey.draws)Object.assign(draw,{state:4,request:1n+BigInt(draw.pool),bundled:false})
  ctx.state.balance=7n
  ctx.state.vitals={}
  Object.assign(ctx,{section:'account',detail:{},account:'player',mode:'supported',c:{UnlockCatalog:{}},
    gameSession:{current:()=>({farm:0})},open:key=>actions.push(key),openPacks:()=>actions.push('packs'),
    redraw:{title:'Draw all 3 again',notice:'Choose your equipment in Collection.',run:()=>actions.push('repeat')},
    pending:()=>({session:true,id:'session-id',nonce:3n}),reviewRequest:()=>actions.push('review')})
  const find=label=>host.flat().find(node=>node.textContent===label)
  await renderPanel(host,ctx)
  assert.equal(find('Admin'),undefined)
  assert.equal(find('Draw all 3 again'),undefined)
  assert.equal(find('Recover game'),undefined)
  assert.ok(find('Game session session-id'))
  find('Unlocks').onclick()
  find('Game session · Farm #0').onclick()
  assert.deepEqual(actions,['unlocks','gameSession'])
  host.replaceChildren()
  journey.adminSupply=[12n,0n,0n]
  journey.adminStock=[12n,12n,12n]
  await renderPanel(host,ctx)
  find('Admin').onclick()
  assert.equal(ctx.detail.accountTab,'draw')
  assert.deepEqual(actions,['unlocks','gameSession'])
  find('Open Genesis packs').onclick()
  find('Draw all 3 again').onclick()
  assert.deepEqual(actions,['unlocks','gameSession','packs','repeat'])
})

test('equipment details pass the exact house token to the 005 sale dialog',async t=>{
  const ctx=fixture(),host=surface(t),rows=[row('Houses')]
  ctx.c.Furniture={}
  const saleDetails=(kind,id)=>ctx.calls.push([kind,id])
  await renderAlbum(host,{...ctx,saleDetails,rows,detail:{collection:'Houses',id:'0',copy:'0 #23'}})
  const details=host.flat().find(n=>n.textContent==='Sale details')
  assert.equal(ctx.calls.length,0)
  details.onclick()
  assert.deepEqual(ctx.calls,[['house',23n]])
})

test('a changed wallet marker closes the earlier recovery prompt, and only an explicit review can sync',async t=>{
  const {renderPanel}=await import('../game/panels.mjs')
  const ctx=fixture(),host=surface(t),reviews=[]
  let update,pending={id:'first'}
  ctx.state.balance=0n
  await renderPanel(host,{...ctx,section:'account',account:'owner',detail:{},
    pending:()=>pending,onRequestChange:callback=>{update=callback},
    reviewRequest:async record=>{reviews.push(record);pending=null}})
  const find=label=>host.flat().find(node=>node.textContent===label)
  find('Recover game').onclick()
  assert.deepEqual(reviews,[])
  pending={id:'second'}
  update()
  assert.equal(find('Nothing pending · Sync farm'),undefined)
  find('Recover game').onclick()
  await find('Nothing pending · Sync farm').onclick()
  assert.deepEqual(reviews,[{id:'second'}])
  assert.equal(find('Recover game'),undefined)
  assert.deepEqual(ctx.calls,[])
})
