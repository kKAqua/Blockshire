// node rebuild-types.mjs export.json [--check]
// The RC7 reader exports the original on-chain renderer as row.rendered
// when uri(id) already points to an external document.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const [file,option,...extra]=process.argv.slice(2)
assert(file && !extra.length && (!option || option==='--check'),
  'Usage: node rebuild-types.mjs export.json [--check]')
const local=path=>new URL(path,import.meta.url)
const read=source=>JSON.parse(readFileSync(source,'utf8'))
const {block,rows,chainId}=read(file==='-'?0:file)
const catalog=read(local('designs.json'))
assert(Number.isSafeInteger(block) && block>=catalog.firstBlock && Array.isArray(rows),'Invalid RC7 export')
if(chainId!==undefined)assert.equal(chainId,catalog.chainId,'Wrong network')
const relevant=c=>c==='Farm'||c==='Items'
const types=catalog.templates.filter(t=>relevant(t.collection))
const key=(c,id)=>c+' #'+id
const expected=new Set(types.map(t=>key(t.collection,t.design)))
assert.equal(types.length,62)
assert.equal(expected.size,62)
const byId=new Map()
for(const row of rows){
  if(!relevant(row?.c))continue
  const k=key(row.c,row.id)
  assert(expected.has(k),'Unknown type '+k)
  assert(!byId.has(k),'Duplicate '+k)
  if(!row.rendered && row.uri)assert(row.uri.startsWith('data:application/json;base64,'),'Missing original renderer for '+k)
  byId.set(k,row.rendered??row.json)
}

// Match InventoryLens and GameEngine field names and JSON types. Only the
// descriptions, catalog identity, art and editorial labels come from Studio.
function build(t){
  const {collection:c,design:id,name,standard,path}=t
  const k=key(c,id)
  const json=byId.get(k)
  assert(Array.isArray(json?.attributes),'Missing on-chain attributes for '+k)
  const values=new Map(json.attributes.map(a=>[a.trait_type,a.value]))
  assert.equal(values.size,json.attributes.length,'Duplicate attribute in '+k)
  const category=c==='Items'
    ? ['Fertilizer','Feed','Watering can','Bucket','Hoe','Hammer','Sickle'][id-7000]
    : ['Seed','Crop','Livestock','Product'][Math.floor(id/1000)-3]
  const fixed={
    'Generation':'Genesis','Generation ID':1,'Design ID':String(id),
    'Category':category,'Variant':String(c==='Farm'?id%1000:0)
  }
  if(id===7000||id===7001)fixed.Effect=id===7000?'Fertilizer credit':'Feed credit'
  for(const [field,value] of Object.entries(fixed))assert.equal(values.get(field),value,k+' '+field)
  const numeric=[]
  if(category==='Seed'||category==='Livestock'){
    numeric.push('Maximum Lifespan (ticks)')
    if(category==='Seed')numeric.push('Harvest limit','Regrowth duration (bps)')
    numeric.push('Water capacity','Water per block')
  }
  if(id===7000||id===7001)numeric.push('Bonus (bps)')
  if(id===7002||id===7003)numeric.push('Well cost (bps)','Uses per fill')
  if(c==='Items'&&id>=7002)numeric.push('Durability')
  for(const field of numeric){
    const v=values.get(field)
    assert(Number.isSafeInteger(v)&&v>=0,k+' '+field)
  }
  assert.equal(values.size,Object.keys(fixed).length+numeric.length,'Unexpected renderer attribute in '+k)
  assert.equal(standard,'ERC-1155',k)
  assert.equal(path,'metadata/'+c+'/'+id.toString(16).padStart(64,'0')+'.json',k)
  const target=local('../../'+c+'/metadata/'+id+'.json')
  const old=readFileSync(target,'utf8')
  const studio=JSON.parse(old)
  assert.equal(studio.name,name,k)
  assert.equal(studio.image,'https://kkaqua.github.io/Blockshire/nft/'+c+'/images/'+id+'.png',k)
  assert(typeof studio.description==='string'&&studio.description.trim(),k+' description')
  const attributes=[...values].map(([trait_type,value])=>({trait_type,value}))
  attributes.push({trait_type:'Collection',value:c},{trait_type:'Standard',value:standard})
  if(category==='Seed'||category==='Crop'){
    const tags=studio.attributes.filter(a=>a.trait_type==='Crop tags')
    assert(tags.length===1&&typeof tags[0].value==='string'&&tags[0].value.trim(),k+' Crop tags')
    attributes.push({trait_type:'Crop tags',value:tags[0].value})
  }
  if(category==='Livestock')attributes.push({trait_type:'Asset Type',value:'Adoption Voucher'})
  const body=JSON.stringify({name,description:studio.description,image:studio.image,attributes},null,2)+'\n'
  return {target,body,changed:body!==old,k}
}

// Complete validation of the entire export before touching either directory.
const changed=types.map(build).filter(t=>t.changed)
if(option==='--check'){
  assert(!changed.length,'Outdated metadata for '+changed.map(t=>t.k).join(', '))
}else{
  for(const {target,body} of changed)writeFileSync(target,body)
}
console.log('Verified 62 RC7 types at block '+block+'. Updated '+changed.length+' files.')
