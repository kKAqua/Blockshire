import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const root='https://example.org/Blockshire/'
const src=root+'toolbox/bridge.js'
const catalog=[0,1,2].map(id=>({
  key:'Farms/1/'+id,collection:'Farms',id,generation:1,revision:1,
  image:'../editor/art/estate/200'+id+'.webp',
  metadata:{image:'ipfs://original/'+id,attributes:[]}
}))
async function open(legacy,records=[]){
  const window={BS_CATALOG:catalog}
  const document={addEventListener(){},currentScript:{src,dataset:{tool:'assets',bar:'off',legacy:String(legacy)}}}
  const indexedDB={open(){
    const request={result:{transaction(){
      const tx={objectStore:()=>({getAll:()=>({result:records})})}
      queueMicrotask(()=>tx.oncomplete())
      return tx
    }}}
    queueMicrotask(()=>request.onsuccess())
    return request
  }}
  runInNewContext(readFileSync(new URL('./bridge.js',import.meta.url),'utf8'),{
    document,window,URL,location:{href:root},indexedDB,addEventListener(){},structuredClone,console
  })
  await window.BS.ready
  return window.BS
}

test('Studio uses the Ver. 004 farm covers without changing old releases or token metadata',async()=>{
  const bs=await open(false),legacy=await open(true)
  for(const {key,id,image,metadata} of catalog){
    const path='editor/art/estate/farm-004-'+id+'.webp'
    const file=readFileSync(new URL('../'+path,import.meta.url))
    assert.equal(file.toString('ascii',8,12),'WEBP')
    assert.equal(bs.get(key).image,root+path)
    assert.equal(bs.history(key)[0].image,root+path)
    assert.equal(bs.list().find(a=>a.key===key).image,root+path)
    assert.equal(bs.get(key).metadata.image,metadata.image)
    assert.equal(legacy.get(key).image,new URL(image,src).href)
  }
})

test('an uploaded Studio final wins, while a draft referencing old default art follows the new cover',async()=>{
  const item=catalog[0],{key}=item,image='data:image/png;base64,AAAA'
  const draft={...item,image:new URL(item.image,src).href}
  const records=[
    {id:'draft:'+key,key,topic:'draft',value:{item:draft},seq:1},
    {id:'final:'+key,key,topic:'final',value:[{...item,revision:2,image}],seq:1}
  ]
  const bs=await open(false,records)
  assert.equal(bs.get(key).image,image)
  assert.equal(bs.history(key)[0].image,image)
  assert.equal(bs.read('draft',key).item.image,bs.seed(key).image)
  assert.equal(draft.image,root+'editor/art/estate/2000.webp')
})
