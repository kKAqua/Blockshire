import test from 'node:test'
import assert from 'node:assert/strict'
import {displayName,collectMetadata,readJSON,resolveURI,exportPath,validateDraft,filterRows,draftKey} from './token-metadata.mjs'

const house = {collection:'Houses',standard:'ERC-721',name:'Cabin',design:'0',id:'0'}
const higher = {...house,id:String(1n<<200n)}
const farm = {...house,collection:'Farms'}
const seed = {collection:'Farm',standard:'ERC-1155',id:'3000'}
const session = {chainId:84532,addresses:{Houses:'0xabc',Farms:'0xdef'}}
const doc = {image:'https://example.org/0.png',name:'小木屋 🌱',token_id:'0',attributes:[{trait_type:'Token ID',value:'0'}]}
const raw = JSON.stringify(doc)
test('exact full IDs, same design, different contracts and token zero',()=>{
  const rows=[house,higher,farm,seed]
  assert.deepEqual(filterRows(rows,{query:'#0'}),[house,farm])
  assert.deepEqual(filterRows(rows,{query:higher.id}),[higher])
  assert.deepEqual(filterRows(rows,{query:'cab',design:'0',collection:'Houses'}),[house,higher])
  assert.equal(exportPath(higher),'metadata/Houses/'+higher.id+'.json')
  assert.equal(exportPath(house),'metadata/Houses/0.json')
  assert.equal(new Set([house,higher,farm].map(r=>draftKey(session,r))).size,3)
  assert.notEqual(draftKey(session,house),draftKey({...session,chainId:31337},house))
})
test('ERC-1155 substitutes 64 lowercase hex digits only in a URI template',()=>{
  const file='0'.repeat(61)+'bb8.json'
  const path='https://example.org/{id}.json'
  assert.equal(resolveURI(seed,path),'https://example.org/'+file)
  assert.equal(exportPath(seed),'metadata/Farm/'+file)
  assert.equal(resolveURI(house,path),path)
  assert.throws(()=>resolveURI(house,''))
})
test('preserve UTF-8 and original document, reject unsupported scheme and malformed JSON',async()=>{
  const b64='data:application/json;charset=utf-8;base64,'+Buffer.from(raw).toString('base64')
  assert.deepEqual(await readJSON(b64),{raw,doc})
  assert.deepEqual(await readJSON('data:application/json,'+encodeURIComponent(raw)),{raw,doc})
  await assert.rejects(readJSON('data:application/json,[]'))
  await assert.rejects(readJSON('javascript:noop()'))
  await assert.rejects(readJSON('data:application/json;base64,??'))
})
test('draft edits do not mix identities or accept active URLs',()=>{
  assert.deepEqual(validateDraft(raw,house),doc)
  assert.throws(()=>validateDraft(raw,higher))
  assert.throws(()=>validateDraft(JSON.stringify({...doc,attributes:[{trait_type:'Token ID',value:1}]}),house))
  for(const image of ['javascript:1','data:text/html,a','http://example.org','https://a:b@example.org/'])
    assert.throws(()=>validateDraft(JSON.stringify({...doc,image}),house))
  assert.throws(()=>validateDraft(JSON.stringify({...doc,attributes:{}}),house))
  assert.equal(validateDraft(JSON.stringify({...doc,image:'ipfs://abc/0.png'}),house).image,'ipfs://abc/0.png')
})

test('a contract name containing the selected identifier displays it once',()=>{
  assert.equal(displayName(house,{name:'BlockShire House #0'}),'BlockShire House')
  assert.equal(displayName(higher,{name:'Tower #0'}),'Tower #0')
  assert.equal(displayName(house,{name:'Cabin'}),'Cabin')
})
test('batch preserves original JSON, IDs and unresolved URIs without substituting templates',async()=>{
  const signal = new AbortController().signal
  const uri = 'data:application/json,'+encodeURIComponent(raw)
  const read = async row=>({uri:row===farm?'ipfs://abc/0.json':uri,base:'',imageOverride:''})
  const collected=await collectMetadata({...session,read,block:123},[house,farm],signal)
  assert.equal(collected.block,123)
  assert.equal(collected.failed,1)
  const [one,two] = collected.entries
  assert.equal(one.rawJSON,raw)
  assert.equal(one.token_id,'0')
  assert.equal(one.image,doc.image)
  assert.equal(one.jsonURL,null)
  assert.equal(two.jsonURL,'ipfs://abc/0.json')
  assert.equal(two.rawJSON,undefined)
  assert.ok(two.error)
  await assert.rejects(collectMetadata({...session,read},[house],AbortSignal.abort()))
})
