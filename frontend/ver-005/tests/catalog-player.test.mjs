import test from 'node:test'
import assert from 'node:assert/strict'
import {installDesigns,registered,parsePixels,getDesign,baseSlot,paintDesign,texture,characterDesign,propertyRows,petURL} from '../game/catalog-definitions.mjs'
import {composeDesign} from '../game/design.mjs'
import {catalogReader,practiceDesigns} from '../game/catalog-reader.mjs'
import {designFrame,initialLook,paintLook,headwear,outfits,eyeColors,hairStyles} from '../game/wardrobe-art.mjs'
import {readWardrobe,wardrobePlan,clothing} from '../game/wardrobe-wallet.mjs'
import {wardrobeDraft,practiceWardrobe,canWear,renderWardrobe} from '../game/wardrobe.mjs'
import {validPlan} from '../game/actions.mjs'
import {characterTransfer} from '../game/sale-lock.mjs'
import {shopItems} from '../game/boutique-catalog.mjs'
import {pack,objects,stock,hasCloset,hasBed,bundleSummary} from '../game/furniture.mjs'
import {roomId} from '../game/vitality.mjs'

const slot=(kind,id,base,name,pixels='0x')=>({kind,id:String(id),base,name,pixels})
const series=(0xfedcba98n<<32n)|77n
const entries=[
  slot(1,100,2,'Silk overalls','0x000000e12345'),
  slot(2,255,3,'New crown','0x800001123456'),
  slot(3,88,6,'New bob','0x000002abc123'),
  slot(4,98,4,'New eyes','0x000003aabbcc'),
  slot(5,213,2,'Ice chest'),slot(5,255,1,'Snow bed'),
  slot(6,series,99,'Village runner'),slot(7,18,1,'Riverside cottage'),
  slot(8,11,2,'Hillside farm'),slot(9,series,1,'Chestnut'),
  slot(10,8100,3001,'Small carrot'),slot(11,7012,7000,'New fertilizer'),
  slot(12,8101,5001,'New calf'),slot(13,99,3,'Snow folk','0x000004654321'),
  slot(13,253,10,'New Zero','0x000005112233'),
]
const addresses={Apparel:'clothes',Furniture:'home',Seed:'coin'}
const install=t=>{installDesigns(entries);t.after(()=>installDesigns([]))}
const canvas=()=>{
  const frame=[]
  return {frame,getContext:()=>({fillRect(x,y){frame[y*32+x]=this.fillStyle}})}
}

test('static designs share one library and pet instances are isolated by contract',t=>{
  install(t)
  const root=new URL('../../nft/',import.meta.url).href
  assert.deepEqual(propertyRows([]).map(r=>r.image),[root+'Houses/images/18.png',root+'Farms/images/11.png'])
  const address='0x'+'Aa'.repeat(20),id=(1n<<250n)+7n
  assert.equal(petURL(address,id),root+'Wildlife/tokens/84532/'+address.toLowerCase()+'/images/'+id+'.png')
  assert.notEqual(petURL(address,id),petURL('0x'+'bb'.repeat(20),id))
  assert.equal(petURL(address,'../../wrong'),undefined)
  assert.equal(petURL('practice',id),undefined)
})

test('composing scene sprites preserves library covers and permits explicit Studio edits',()=>{
  const image=new URL('../../nft/Items/images/7000.png',import.meta.url).href
  const base={id:'7000',collection:'Items',image}
  const composed=composeDesign([base])
  const key='Items/1/7000'
  assert.equal(composed.rows[0].image,image)
  assert.equal(composed.art['studio/'+key+'/image'],image)
  const updated='data:image/png;base64,AA=='
  const record={topic:'final',id:'final:'+key,key,value:[{key,id:7000,collection:'Items',
    generation:1,revision:99999,image:updated}]}
  assert.equal(composeDesign([base],null,[record]).rows[0].image,updated)
  assert.equal(composeDesign([base]).rows[0].image,image)
})

test('pinned catalog reads skip the original recipes and reuse only canonical, append-only rows',async()=>{
  let hash='first',reads=0,height=80
  const expected=at=>assert.deepEqual(at,{blockTag:height})
  const groups=Array.from({length:13},(_,i)=>entries.filter(e=>e.kind===i+1))
  const first=[11,5,11,8,...Array(9).fill(0)]
  const source={
    game(at){expected(at);return 'round'},
    counts(at){expected(at);return groups.map((g,i)=>BigInt(g.length+first[i]))},
    idAt(kind,i,at){expected(at);return BigInt(groups[kind-1][i-first[kind-1]].id)},
    item(kind,id,at){
      expected(at);reads++
      const {base,name,pixels}=groups[kind-1].find(e=>e.id===String(id))
      return [BigInt(base),name,pixels]
    },
  }
  class Contract{
    constructor(address){
      if(address==='inventory'||address==='closet')return {catalog(at){expected(at);return 'catalog'}}
      assert.equal(address,'catalog')
      return source
    }
  }
  const provider={getBlock:()=>({hash}),getCode:(address,block)=>{
    assert.equal(address,'catalog');assert.equal(block,height);return '0x11'
  }}
  const spec={codeHash:'verified',game:'round',digest:code=>code==='0x11'?'verified':'changed'}
  const reader=catalogReader(provider,Contract,spec)
  // Pin each group of calls to one height, including idAt and item.
  const load=(candidate=reader)=>candidate.sync({target:'inventory'},{blockTag:height},{target:'closet'})
  try{
    await assert.rejects(load(catalogReader(provider,Contract,{...spec,game:'elsewhere'})),/match this round/)
    await assert.rejects(load(catalogReader(provider,Contract,{...spec,codeHash:'changed'})),/match this round/)
    assert.equal(await load(),true)
    assert.equal(reads,entries.length)
    assert.equal(registered(1).length,1)
    assert.equal(characterDesign({generation:0xfedcba98,design:77}).id,String(series))
    assert.equal(getDesign(9,series).name,'Chestnut')
    height++
    assert.equal(await load(),false)
    assert.equal(reads,entries.length)
    groups[1].push(slot(2,111,5,'Early bloom','0x000003ee1234'))
    height++
    assert.equal(await load(),true)
    assert.equal(reads,entries.length+1)
    assert(clothing.includes(211))
    hash='replacement'
    groups[1].pop()
    height++
    assert.equal(await load(),true)
    assert(!clothing.includes(211))
    assert.equal(reads,2*entries.length+1)
  }finally{reader.close()}
  assert.equal(clothing.length,16)
})

test('new slots use the original wardrobe, ownership reservations, one save and listing details',async t=>{
  install(t)
  const at={blockTag:90}
  const ids=[3n,42n],look=[100n,255n,88n,0xabcdefn,98n,true,true]
  const c={GenesisCharacters:{identity:id=>id===3n?[1n,3n]:[2n,99n]},Apparel:{
    balanceOfBatch:(wallets,items,block)=>{
      assert.deepEqual(block,at)
      assert.equal(wallets.length,18)
      assert.deepEqual(items.slice(-2),[100,355])
      return items.map(()=>1n)
    },
    revision:()=>2n,issued:()=>true,look:id=>id===3n?look:[2n,0n,1n,999n,4n,true,false],
    saleLock:()=>['0x'+'0'.repeat(64),0n]
  }}
  const {characters,inventory}=await readWardrobe(c,'wallet',{draws:[{held:ids}]},at)
  const [first,later]=characters,draft=wardrobeDraft(first)
  assert.equal(later.hero,3)
  assert.equal(later.race,99)
  assert(canWear(inventory,characters,first,draft))
  assert(!canWear(inventory,characters,later,draft))
  const {steps}=wardrobePlan(first,draft)
  assert.deepEqual(steps,[{target:'Apparel',method:'save',args:[3n,[100,255,88,0xabcdef,98,true,true],2n]}])
  assert(validPlan(addresses,steps))
  for(const id of [100,355,1213])assert(validPlan(addresses,[{target:id>1000?'Furniture':'Apparel',method:'buy',args:[BigInt(id),8n]}]))
  for(const id of [0n,99n,354n,356n])assert(!validPlan(addresses,[{target:'Apparel',method:'buy',args:[id,8n]}]))
  assert.match(await characterTransfer(c.Apparel,3n,at),/Silk overalls #100 \+ New crown #355.*New bob.*New eyes/)
  const goods=shopItems(outfits,headwear)
  assert.equal(goods.find(g=>g.id===100).name,'Silk overalls')
  assert.equal(goods.find(g=>g.id===355).name,'New crown')
  assert.equal(goods.find(g=>g.id===1213).name,'Ice chest')
  assert.equal(eyeColors.at(-1).id,98)
  assert.equal(hairStyles.at(-1).id,88)
})

test('a Genesis character selects new pieces alongside launch items with no new binding step',async t=>{
  install(t)
  function element(){
    return {isConnected:true,children:[],style:{setProperty(){}},append(x){this.children.push(x)},
      replaceChildren(){this.children=[]},setAttribute(name,value){this[name]=value},...canvas()}
  }
  const old={document:globalThis.document,matchMedia:globalThis.matchMedia}
  t.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v})
  globalThis.document={createElement:element}
  globalThis.matchMedia=()=>({matches:true})
  const root=element(),sent=[],character={id:3n,hero:3,revision:17n,issued:true,...initialLook(3)}
  renderWardrobe(root,{characters:[character],inventory:{1:1n,103:1n,100:1n,355:1n},
    onSave:(character,draft)=>{sent.push(wardrobePlan(character,draft));return true}})
  const all=el=>[el,...el.children.flatMap(all)]
  const pick=name=>all(root).find(el=>el.title?.startsWith(name)||el.textContent===name)
  assert(pick('Maid Dress'))
  pick('Silk overalls').onclick()
  pick('New crown').onclick()
  assert.equal(sent.length,0)
  await pick('Save on chain').onclick()
  assert.equal(sent.length,1)
  assert.deepEqual(sent[0].steps[0].args,[3n,[100,255,6,0xac79c6,7,true,true],17n])
})

test('rendering uses the registered layers on all rigs and preserves original dye and animation',t=>{
  install(t)
  for(const hero of [...Array.from({length:13},(_,i)=>i),99,253]){
    const zero=baseSlot(13,hero)===10
    const look={...initialLook(hero),outfit:100,headwear:255,...(zero?{}:{hair:88,iris:98})}
    for(const dir of ['front','right','left','back']){
      const target=canvas()
      paintLook(target,hero,look,dir)
      const x=n=>dir==='left'?31-n:n
      assert.equal(target.frame[x(0)],'#e12345')
      assert.equal(target.frame[x(1)],'#123456')
      if(!zero){
        assert.equal(target.frame[x(2)],'#abc123')
        assert.equal(target.frame[x(3)],'#aabbcc')
      }
      if(hero===99)assert.equal(target.frame[x(4)],'#654321')
      if(hero===253)assert.equal(target.frame[x(5)],'#112233')
      const walk=canvas()
      paintLook(walk,hero,look,dir,3,true)
      assert(walk.frame.some(Boolean))
    }
  }
  assert.equal(designFrame('outfit',100)[0],'#e12345')
  assert.equal(designFrame('headwear',255).filter(Boolean).length,1)
  assert.equal(designFrame('iris',98)[3],'#aabbcc')
  assert.equal(designFrame('race',99)[4],'#654321')
  const old=designFrame('hair',6,0x334455),next=designFrame('hair',88,0x334455)
  assert.deepEqual(old.slice(3),next.slice(3))
})

test('the furniture slot survives the house save, room filtering, storage and sale summary',t=>{
  install(t)
  const home=4n,design=18n,designs={[home]:design}
  const words=[213,255].map((id,i)=>pack({id,room:2,x:200+80*i,y:302,turn:2}))
  assert.deepEqual(objects(words,1).map(p=>p.id),[213,255])
  assert.equal(stock(213).sku,2)
  assert.equal(roomId(design),'room-1-2')
  assert(hasCloset(words)&&hasBed(words,design))
  assert.match(bundleSummary(words),/Ice chest #1213.*Snow bed #1255/)
  assert(validPlan(addresses,[{target:'Furniture',method:'arrange',args:[home,words,0n]}],undefined,designs))
  assert(!validPlan(addresses,[{target:'Furniture',method:'arrange',args:[home,[255],0n]}],undefined,designs))
  assert.deepEqual(propertyRows([]).map(r=>r.name),['Riverside cottage','Hillside farm'])
})

test('palette swaps are simultaneous and edits override colors or erase the selected layer',()=>{
  const recipe=parsePixels('0x02112233445566445566778899000200ff008003000000')
  assert.deepEqual(paintDesign(['#112233','#445566',null,'#ffffff'],{recipe}),['#445566','#778899','#00ff00',null])
  const data=new Uint8ClampedArray(4*32*42)
  data.set([17,34,51,255,68,85,102,255,0,0,0,0,0,0,0,255])
  texture(data,32,42,recipe)
  assert.deepEqual([...data.slice(0,16)],[68,85,102,255,119,136,153,255,0,255,0,255,0,0,0,0])
  for(const pixels of ['0x00','0x81001122334455','0x800000aabbcc8001000000','0x000540000001',
    '0x000010111111000f000001','0x02010203abcdef010203aa1122'])assert.throws(()=>parsePixels(pixels))
})

test('practice watches Studio rows only until exit, and live inventory starts clean',async()=>{
  const host=new EventTarget()
  let rows=[]
  host.localStorage={getItem:key=>{assert.equal(key,'blockshire:ver-005-dev:catalog:v1');return JSON.stringify(rows)}}
  const demo=practiceWardrobe({rows:[]}),stop=practiceDesigns(demo.samples,host)
  const tick=()=>new Promise(resolve=>setImmediate(resolve))
  await tick()
  assert.equal(demo.inventory[355],undefined)
  rows=entries
  host.dispatchEvent(new Event('blockshire:catalog'))
  await tick()
  assert.equal(demo.inventory[355],1)
  stop()
  host.dispatchEvent(new Event('blockshire:catalog'))
  await tick()
  assert.equal(outfits.length,11)
  assert.equal(clothing.length,16)
  assert.equal(stock(213),undefined)
})
