import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../web/src/pack/catalog.mjs'
import {resolveCard} from '../web/src/pack/resolve.mjs'
import {readTokenMetadata} from '../web/src/pack/metadata.mjs'

const archive=new URL('../web/art/manifest.json',import.meta.url)
const entries=JSON.parse(readFileSync(archive)).nft.entries.filter(e=>['character','house','farm'].includes(e.kind))
const record=e=>({name:e.name,image:'ipfs://'+e.imageCID,tokenId:String(e.id),attributes:[
  {trait_type:'Type',value:e.kind},{trait_type:'Standard',value:e.standard},{trait_type:'Level',value:0}
]})

test('each of the 19 archived image CIDs resolves to its trusted local English card and metadata traits',()=>{
  assert.equal(entries.length,19)
  for(const e of entries){
    const expected=catalog.get(e.id)
    const relative=expected.url.slice(new URL('./',archive).href.length)
    for(const image of ['ipfs://'+e.imageCID,'https://ipfs.io/ipfs/'+e.imageCID,
      'https://kkaqua.github.io/Blockshire/art/'+relative,'./art/'+relative,relative]){
      const resolved=resolveCard(e.id,{...record(e),image})
      assert.equal(resolved.url,expected.url)
      assert.equal(resolved.name,e.name)
      assert.deepEqual(resolved.traits,[['Type',e.kind],['Standard',e.standard],['Level','0']])
    }
    assert.deepEqual(resolveCard(e.id,{name:e.name}),{...expected,traits:[]})
  }
})

test('invalid, conflicting or unrecognized metadata never selects a different image',()=>{
  const a=record(entries.find(e=>e.id===0))
  const b=record(entries.find(e=>e.id===1))
  for(const change of [
    {image:b.image},{image:null},{image:''},{name:b.name},{tokenId:'1'},{tokenId:false},{type:'farm'},
    {standard:'ERC-1155'},{attributes:[{trait_type:'Type',value:'house'}]},
    {attributes:[{trait_type:'Standard',value:'ERC-1155'}]},
    {image:'https://unknown.test/ipfs/'+a.image.slice(7)},{image:a.image+'/../photo'},
    {image:'data:image/svg+xml,<svg/>'},{image:undefined,name:'Unknown'}
  ])assert.throws(()=>resolveCard(0,{...a,...change}))
  assert.throws(()=>resolveCard(999,a))
  const c=resolveCard(0,{...a,name:'<b>untrusted</b>'})
  assert.equal(c.name,'Aster')
  assert.equal(c.url,catalog.get(0).url)
})

test('a token ID reads URI metadata before matching its image and returning only supplied traits',async()=>{
  const e=entries.find(e=>e.id===2002)
  const ctx={verified:true,block:123,contracts:{GenesisProperties:{uri(id,options){
    assert.equal(id,e.id)
    assert.deepEqual(options,{blockTag:123})
    return 'data:application/json,'+encodeURIComponent(JSON.stringify(record(e)))
  }}}}
  const card=resolveCard(e.id,await readTokenMetadata(ctx,e.id))
  assert.equal(card.name,'Frostpeak Highlands')
  assert.deepEqual(card.traits,[['Type','farm'],['Standard','ERC-1155'],['Level','0']])
})
