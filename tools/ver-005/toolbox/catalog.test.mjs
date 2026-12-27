import test from 'node:test'
import assert from 'node:assert/strict'
import {draftKey,decode,encode,keyId,unpack,validate,validateRegistration,
  shopId,designPaths,designTemplate,withGoods,readDrafts,saveDraft,shareConfirmed,editionRow,kinds} from './catalog-codec.mjs'
import {confirmed,registration,readCatalog,requiredEdition,labelEditions} from './catalog-read.mjs'

const ink=encode({edits:[[0,'#010203']]})
const outfit={kind:1,id:'12',base:1,name:'Autumn jacket',pixels:ink}
const row=(kind,id,base,pixels='0x')=>({kind,id:String(id),base,name:'Design '+id,pixels})
const records=[outfit,row(2,6,5,ink),row(3,255,11,ink),row(4,9,8,ink),row(5,65,1),
  row(6,keyId(6,0,2),13),row(7,3,2),row(8,3,1),row(9,keyId(9,1,3),15),
  row(10,8000,6000),row(11,7007,7000),row(12,8001,5010),row(13,13,0,ink)]

test('Studio, Editor and Dashboard agree on the Ver. 005 pixel layout',()=>{
  const recipe={blank:false,pairs:[['#010203','#fabcde']],edits:[[0,'#000000'],[1343,null]]}
  assert.equal(encode({...recipe,edits:[...recipe.edits].reverse()}),'0x01010203fabcde0000000000853f000000')
  assert.deepEqual(decode(encode(recipe)),recipe)
  assert.equal(encode({blank:true,edits:[[0,'#010203']]}),'0x800000010203')
  assert.equal(encode(),'0x')
  assert.equal(encode(decode('0x')),'0x')
  for(const bad of ['0x80','0x00','0x81aabbcc123456','0x808000000000','0x008000010203',
    '0x000540ffffff','0x000001ffffff0000000000','0x01010203010203','0x8000000000000000000000'])
    assert.throws(()=>decode(bad))
  assert.throws(()=>encode({pairs:[['#112233','#334455'],['#112233','#000000']]}))
  assert.throws(()=>encode({edits:Array.from({length:17},(_,i)=>[i,'#'+i.toString(16).padStart(6,'0')])}))
  assert.throws(()=>encode({edits:Array.from({length:513},(_,i)=>[i,null])}))
  const max={pairs:Array.from({length:16},(_,i)=>['#'+i.toString(16).padStart(6,'0'),'#ffffff']),
    edits:Array.from({length:512},(_,i)=>[i,'#ffffff'])}
  assert.equal(encode(max).length,5316)
})

test('Zero replacement cannot erase the entire visible bust',()=>{
  const mask=edits=>row(13,13,10,encode({edits}))
  const erase=Array.from({length:449},(_,i)=>[i,null])
  assert.throws(()=>validate(mask(erase)))
  assert.throws(()=>validate(mask([...erase,[1120,'#010203']])))
  assert.doesNotThrow(()=>validate(mask([...erase,[1119,'#010203']])))
  assert.throws(()=>validate(row(13,13,10,encode({blank:true,edits:[[1120,'#abcdef']]}))))
  assert.doesNotThrow(()=>validate(row(13,13,0,encode({blank:true,edits:[[1120,'#abcdef']]}))))
})

test('Studio and Dashboard use the same decimal design files for launch and added designs',()=>{
  for(const [kind,id,key,file] of [[1,1,'Apparel',1],[1,12,'Apparel',12],[2,6,'Apparel',106],
    [5,1,'Furniture',1001],[5,65,'Furniture',1065],[7,3,'Houses',3],[8,3,'Farms',3],
    [10,8001,'Farm',8001],[11,7007,'Items',7007],[12,8011,'Farm',8011],
    [6,'18446744073709551615','GenesisCharacters','18446744073709551615'],[9,2,'Wildlife',2]]){
    assert.deepEqual(designPaths({kind,id}),{image:'nft/'+key+'/images/'+file+'.png',
      metadata:'nft/'+key+'/metadata/'+file+'.json'})
  }
  for(const kind of [3,4,13])assert.equal(designPaths({kind,id:44}),undefined)
})
test('the downloaded metadata template has exactly the identity and PNG path used by the shared library',()=>{
  const expected=[
    ['Apparel','12'],['Apparel','106'],null,null,['Furniture','1065'],
    ['GenesisCharacters','18446744073709551615'],['Houses','3'],['Farms','3'],
    ['Wildlife','12884901889'],['Farm','8000'],['Items','7007'],['Farm','8001'],null,
  ]
  const templates=records.with(1,row(2,6,1,ink)).with(5,row(6,'18446744073709551615',1))
  for(const [i,record] of templates.entries()){
    if(!expected[i]){
      assert.throws(()=>designTemplate(record))
      continue
    }
    const [collection,id]=expected[i],{doc,path}=designTemplate(record)
    const standard=[6,7,8,9].includes(record.kind)?'ERC-721':'ERC-1155'
    assert.equal(path,'nft/'+collection+'/metadata/'+id+'.json')
    assert.equal(doc.image,'https://kkaqua.github.io/Blockshire/nft/'+collection+'/images/'+id+'.png')
    assert.equal(doc.name,record.name)
    assert.ok(doc.description.trim())
    assert.equal(doc.token_id,undefined)
    assert.equal(doc.pixels,undefined)
    for(const [key,value] of [['Collection',collection],['Standard',standard],['Design ID',id]])
      assert.deepEqual(doc.attributes.filter(a=>a.trait_type===key).map(a=>a.value),[value])
  }
  const animal=designTemplate(records[11],true)
  assert.equal(animal.path,'nft/Livestock/metadata/8001.json')
  assert.equal(animal.doc.image,designTemplate(records[11]).doc.image)
  assert.equal(animal.doc.attributes.find(a=>a.trait_type==='Voucher ID').value,'8001')
  assert.throws(()=>designTemplate(records[0],true))
})
test('All 13 design types validate with native slot and template bounds',()=>{
  assert.deepEqual(records.map(validate),records)
  assert.equal(kinds.length,14)
  const key=keyId(6,'4294967295','4294967295')
  assert.equal(key,'18446744073709551615')
  assert.deepEqual(unpack({kind:6,id:key}),{design:4294967295,generation:4294967295})
  assert.throws(()=>keyId(9,0,2))
  assert.throws(()=>keyId(6,1,1))
  assert.throws(()=>validateRegistration(records[5],[]))
  assert.deepEqual(validateRegistration(records[5],[records[12]]),records[5])
  assert.throws(()=>validateRegistration(row(10,8001,3015),records))
  for(const invalid of [row(1,11,1,ink),row(1,101,1,ink),row(2,6,6,ink),row(3,12,11),row(4,9,1),
    row(5,65,65),row(6,key,0,ink),row(7,2,0),row(8,3,3),row(9,key,0),row(10,8000,5000),
    row(11,7007,7007),row(12,8000,5011),row(13,13,13,ink),row(13,14,0),row(14,1,0)])
    assert.throws(()=>validate(invalid))
  for(const name of ['', ' Trim', 'End ', 'A\n', '中', 'A<B', 'A>B', 'A"B', 'A\\B','a'.repeat(49)])
    assert.throws(()=>validate({...outfit,name}))
  assert.deepEqual(validate({...outfit,spender:'0x0',recipient:'0x0',target:'Treasury',args:[]}),outfit)
})

test('Early and later Apparel and Furniture share the existing lists and native token IDs',()=>{
  const goods=[{id:1,collection:'Apparel',price:36},{id:105,collection:'Apparel',price:12},
    {id:1001,collection:'Furniture',price:96}]
  const merged=withGoods(goods,records)
  assert.deepEqual(merged.slice(3).map(r=>[r.id,r.collection,r.price]),[
    [12,'Apparel',36],[106,'Apparel',12],[1065,'Furniture',96]])
  assert.equal(shopId(row(1,100,11,ink)),100)
  assert.equal(shopId(row(2,255,1,ink)),355)
  assert.equal(shopId(row(5,255,1)),1255)
  assert.equal(goods.length,3)
  assert.equal(withGoods(merged,records).length,6)
})

test('The draft store keeps later edits and rejects stale replacements',async()=>{
  const memory=new Map()
  const store={getItem:key=>memory.get(key),setItem:(k,v)=>memory.set(k,v)}
  assert.deepEqual(readDrafts(store),[])
  saveDraft(outfit,undefined,store)
  saveDraft(records[1],undefined,store)
  assert.equal(memory.has(draftKey),true)
  assert.deepEqual(readDrafts(store),records.slice(0,2))
  assert.throws(()=>saveDraft(outfit,undefined,store))
  saveDraft({...outfit,name:'Updated'},outfit,store)
  assert.throws(()=>saveDraft(outfit,outfit,store))
  await assert.rejects(shareConfirmed(outfit,store))
  await shareConfirmed(records[1],store)
  await shareConfirmed(records[2],store)
  assert.equal(readDrafts(store)[1].name,'Updated')
  assert.deepEqual(readDrafts(store)[2],records[2])
})

test('Dashboard reads only on-chain additions at the selected block and verifies the complete receipt state',async()=>{
  const genesis=[11,5,11,8],pinned=at=>assert.equal(at.blockTag,201)
  const catalog={
    counts(at){pinned(at);return records.map((_,i)=>BigInt((genesis[i]??0)+1))},
    idAt(kind,index,at){pinned(at);assert.equal(index,genesis[kind-1]??0);return BigInt(records[kind-1].id)},
    item(kind,id,at){
      pinned(at)
      const row=records[kind-1]
      assert.equal(row.id,id)
      return [BigInt(row.base),row.name,row.pixels]
    }
  }
  const read=await readCatalog(catalog,201)
  assert.deepEqual(read,records)
  const args=[1,'12',1,outfit.name,ink]
  assert.deepEqual(registration(args,[]),outfit)
  assert.throws(()=>registration(args,read))
  assert.doesNotThrow(()=>confirmed(args,read))
  assert.throws(()=>confirmed([1,'12',1,'Other',ink],read))
  await assert.rejects(readCatalog({...catalog,item:()=>[1n,'Other','0x00']},201))
})

test('Existing edition controllers use the matching catalog generation, species, race or climate',()=>{
  assert.equal(requiredEdition(records,0,2,0,13),records[5])
  assert.equal(requiredEdition(records,1,2,3,0),records[6])
  assert.equal(requiredEdition(records,2,2,3,2),records[7])
  assert.equal(requiredEdition(records,3,3,1,15),records[8])
  assert.equal(requiredEdition(records,9,2,7007,0),records[10])
  assert.equal(editionRow(records,0,1,0),undefined)
  assert.throws(()=>requiredEdition(records,0,2,0,0))
  assert.throws(()=>requiredEdition(records,3,2,1,15))
  assert.throws(()=>requiredEdition(records,3,3,1,14))
  assert.throws(()=>requiredEdition(records,2,2,3,1))
  const state=labelEditions({rows:[{c:0,g:2,id:'0'},{c:0,g:1,id:'0',name:'Original'}]},records)
  assert.equal(state.rows[0].name,records[5].name)
  assert.equal(state.rows[1].name,'Original')
})
