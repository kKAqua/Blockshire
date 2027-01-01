import {test} from 'node:test'
import assert from 'node:assert/strict'
import {albumCard,albumOwns,albumTraits,renderAlbum} from '../game/album.mjs'

const row=(collection,id=0)=>({collection,id:String(id),name:'Test',category:'Design',image:'test.png'})
const owns=(state,key,id)=>albumOwns(row(key,id),state)

test('held designs are scoped by pool and can relock on transfer',()=>{
  const d={pool:0,tokenId:0n,equipped:0n,held:[]}
  const s={journey:{draws:[d,{pool:1,held:[0n,1n]},{pool:2,held:[2n]}]}}
  assert.equal(owns(undefined,'Houses'),false)
  assert.equal(owns(s,'GenesisCharacters'),false)
  assert.equal(owns(s,'Houses'),true)
  assert.equal(owns(s,'Farms'),false)
  assert.equal(owns(s,'Farms',2),true)
  d.held=[0n,3n]
  assert.ok(owns(s,'GenesisCharacters',3))
  d.held.pop()
  assert.equal(owns(s,'GenesisCharacters',3),false)
})

test('inventory arrays preserve each item range, including both endpoints',()=>{
  const stock=Array(32).fill(0n),goods=Array(22).fill(0n),items=Array(4).fill(0n)
  const s={journey:{garden:{stock}},goods,items}
  for(const [balances,starts,size,group] of [
    [stock,[3000,4000],16,'Farm'],[goods,[5000,6000],11,'Farm'],[items,[7000],4,'Items']
  ]){
    const ids=starts.flatMap(start=>Array.from({length:size},(_,i)=>start+i))
    for(const [index,id] of ids.entries()){
      balances[index]=1n
      assert.deepEqual(ids.filter(key=>owns(s,group,key)),[id])
      balances[index]=0n
    }
  }
})

test('only living stabled animals count and pet ownership matches generation and design',()=>{
  const hen={occupied:true,dead:false}
  const s={ranch:{pens:[{animal:0,animals:[hen]}],
    pets:[{id:13n,species:5,generation:1,design:5},{id:1n,species:2,generation:2,design:2}]}}
  assert.ok(owns(s,'Farm',5000))
  hen.dead=true
  assert.ok(!owns(s,'Farm',5000))
  assert.ok(owns(s,'Wildlife',5))
  assert.ok(!owns(s,'Wildlife',2)&&!owns(s,'Wildlife',13)&&!owns(s,'Wildlife',1))
  assert.equal(albumCard(row('Wildlife',5)).standard,'ERC-721')
  assert.equal(albumCard(row('Farm',5000)).standard,'ERC-1155')
})

test('reads all same-origin attributes, preserves Studio edits, zero values and retries',async t=>{
  const traits=[['Background Color','#a88aba'],['Eyes','Cute']]
  const metadata='/art/luna.json'
  const expected=[['Background Color','#A88ABA'],['Eyes','Cute']]
  let calls=0,failed=0
  const onError=()=>failed++
  const doc={baseURI:'https://example.org/ver-005/play/'}
  Object.assign(globalThis,{document:doc,location:new URL(doc.baseURI),fetch:async(url,opts)=>{
    assert.equal(url.href,'https://example.org/art/luna.json')
    assert.equal(opts.mode,'same-origin')
    assert.equal(opts.redirect,'error')
    return {ok:++calls>1,json:async()=>({attributes:[
      {trait_type:'Eyes',value:'Old'},{trait_type:'Bonus',value:0},{trait_type:'Effect',value:'Growth'}
    ]})}
  }})
  t.after(()=>{for(const key of ['document','location','fetch'])delete globalThis[key]})
  assert.deepEqual(await albumTraits({traits,metadata:'https://different.example/x'},onError),expected)
  assert.equal(calls,0)
  assert.deepEqual(await albumTraits({traits,metadata},onError),expected)
  assert.deepEqual(await albumTraits({traits,metadata},onError),[...expected,['Bonus','0'],['Effect','Growth']])
  assert.equal(failed,2)
  await albumTraits({traits,metadata})
  assert.equal(calls,2)
})

test('locked cards open in color and return to the same group, scroll and keyboard focus',async t=>{
  let focused
  class Element{
    children=[];style={};isConnected=true
    append(n){this.children.push(n)}
    setAttribute(k,v){this[k]=v}
    replaceChildren(){this.children=[]}
    closest(){return panel}
    focus(){focused=this}
    remove(){}
  }
  const panel={scrollTop:0},host=new Element()
  globalThis.document={createElement:()=>new Element()}
  t.after(()=>delete globalThis.document)
  const rows=[row('Houses'),row('Farms'),{...row('Farm',3000),visualTraits:[['Crop','Wheat']]}]
  const open=async(section,detail)=>{
    assert.equal(section,'album')
    host.replaceChildren()
    panel.scrollTop=0
    await renderAlbum(host,{rows,open,detail})
  }
  await open('album',{collection:'Farm'})
  assert.equal(host.children[0].children[0].children.length,7)
  const tile=host.children[1].children[0]
  assert.match(tile.className,/locked/)
  panel.scrollTop=125
  await tile.onclick()
  const [back,detail]=host.children
  assert.match(detail.children[0].innerHTML,/face front k3/)
  assert.equal(detail.children[1].children[2].children[1].children[0].textContent,'Wheat')
  await back.onclick()
  assert.equal(panel.scrollTop,125)
  assert.equal(focused,host.children[1].children[0])
  const hero=row('GenesisCharacters',0)
  const state={journey:{characterNames:{0:'Sprout0'},draws:[{pool:0,held:[0n]}]}}
  host.replaceChildren()
  await renderAlbum(host,{rows:[hero],state,detail:{collection:'GenesisCharacters'}})
  assert.equal(host.children[1].children[0].children.at(-1).textContent,'Sprout0 #0')
  assert.equal(hero.name,'Test')
  state.journey.characterNames[0]='Another1'
  host.replaceChildren()
  await renderAlbum(host,{rows:[hero],state,detail:{collection:'GenesisCharacters'}})
  assert.equal(host.children[1].children[0].children.at(-1).textContent,'Another1 #0')
})

test('Editor estate traits use zero-based chain IDs and accept fresher Studio values',async()=>{
  const rooms=['1','3','5'],ranches=['Windmill Ranch','Palm Breeze Ranch','Snowpine Ranch']
  for(let i=0;i<3;i++){
    const house=await albumTraits(albumCard(row('Houses',i)))
    assert.deepEqual(house,[['Rooms',rooms[i]],['Floors',String(i+1)]])
    const farm=new Map(await albumTraits(albumCard(row('Farms',i))))
    assert.equal(farm.get('Ranch'),ranches[i])
  }
  const edited=await albumTraits({kind:2,id:0n,traits:[['Terrain','Grassland']]})
  assert.deepEqual(edited,[['Terrain','Grassland'],['Ranch','Windmill Ranch']])
})
