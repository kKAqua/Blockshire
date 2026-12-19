import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readTokenMetadata,readTokenTraits,parseTraits} from '../web/src/pack/metadata.mjs'

const metadata={attributes:[
  {trait_type:'Class',value:'Elf ✦'},
  {trait_type:'Level',value:0},
  {trait_type:'Locked',value:false}
]}
const json=JSON.stringify(metadata)
const expected=[['Class','Elf ✦'],['Level','0'],['Locked','false']]
const context=(uri,calls=[])=>{
  const read=name=>(id,at)=>{calls.push([name,id,at]);return uri}
  return {verified:true,block:12345,contracts:{
    GenesisCharacters:{tokenURI:read('tokenURI')},GenesisProperties:{uri:read('uri')}
  }}
}

test('ordered attributes preserve zero and false, no attributes return an empty list',()=>{
  assert.deepEqual(parseTraits(metadata),expected)
  assert.deepEqual(parseTraits({name:'Aster'}),[])
  for(const value of [null,[],{attributes:{}},{attributes:[null]},
    {attributes:[{trait_type:'Class',value:{}}]},{attributes:[{trait_type:'',value:0}]}]){
    assert.throws(()=>parseTraits(value))
  }
})

test('full metadata preserves name, image and typed attributes without fetching the image',async()=>{
  const full={name:'Aster',image:'ipfs://CID/aster.png',description:'Aster',...metadata}
  const embedded=obj=>context('data:application/json,'+encodeURIComponent(JSON.stringify(obj)))
  assert.deepEqual(await readTokenMetadata(embedded(full),0,{fetcher:assert.fail}),full)
  const house={...full,name:'Country Manor',image:'ipfs://CID/{id}.png'}
  const property=await readTokenMetadata(embedded(house),1001,{fetcher:assert.fail})
  assert.equal(property.image,'ipfs://CID/'+(1001).toString(16).padStart(64,'0')+'.png')
  await assert.rejects(readTokenMetadata(embedded({...full,attributes:[{}]}),0))
})

test('character reads one tokenURI at the snapshot block and decodes embedded JSON offline',async()=>{
  for(const uri of [
    'data:application/json;base64,'+Buffer.from(json).toString('base64'),
    'data:application/json;charset=utf-8,'+encodeURIComponent(json),
    'data:application/json;utf8,'+json
  ]){
    const calls=[]
    assert.deepEqual(await readTokenTraits(context(uri,calls),0,{fetcher:assert.fail}),expected)
    assert.deepEqual(calls,[['tokenURI',0,{blockTag:12345}]])
  }
})

test('cottages and farms use uri and replace {id} with 64 lowercase hex digits',async()=>{
  for(const id of [1000,2002]){
    const calls=[],ctx=context('ipfs://CID/{id}.json',calls)
    const traits=await readTokenTraits(ctx,id,{fetcher:async(url,opts)=>{
      assert.equal(url,'https://ipfs.io/ipfs/CID/'+id.toString(16).padStart(64,'0')+'.json')
      assert.equal(opts.credentials,'omit')
      assert.equal(opts.redirect,'error')
      assert.equal(opts.referrerPolicy,'no-referrer')
      return new Response(json)
    }})
    assert.deepEqual(traits,expected)
    assert.deepEqual(calls,[['uri',id,{blockTag:12345}]])
  }
})

test('invalid token IDs or an unverified session never reach RPC',async()=>{
  const calls=[],ctx=context('',calls)
  for(const id of [-1,13,1003,2003,NaN,1.4,'0'])await assert.rejects(readTokenTraits(ctx,id))
  await assert.rejects(readTokenTraits({...ctx,verified:false},1))
  await assert.rejects(readTokenTraits({...ctx,block:undefined},1))
  assert.deepEqual(calls,[])
})

test('invalid and disallowed URIs, HTML, oversized payloads and failed responses are rejected',async()=>{
  for(const uri of ['',null,'data:text/html,<html>','data:application/json;base64,!!',
    'https://ipfs.io.example.com/ipfs/x','http://ipfs.io/ipfs/x','ipfs://../private',
    'https://user@ipfs.io/ipfs/x','javascript:void(0)']){
    await assert.rejects(readTokenTraits(context(uri),1,{fetcher:()=>{throw Error('unexpected network')}}),
      error=>!error.message.includes('unexpected network'))
  }
  for(const response of [new Response('<html></html>'),new Response(json,{status:404}),
    new Response(json,{headers:{'content-length':3e6}}),new Response(' '.repeat(2**21)+json)]){
    await assert.rejects(readTokenTraits(context('https://ipfs.io/ipfs/CID'),1,{fetcher:async()=>response}))
  }
})

test('cancelling an outstanding RPC or download unblocks the reveal immediately',async()=>{
  const pending=new Promise(()=>{})
  for(const source of [pending,'ipfs://CID']){
    const controller=new AbortController()
    const result=readTokenTraits(context(source),12,{signal:controller.signal,fetcher:()=>pending})
    await new Promise(resolve=>setImmediate(resolve))
    controller.abort()
    await assert.rejects(result,{name:'AbortError'})
  }
})
