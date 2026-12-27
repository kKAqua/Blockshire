import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {inventory} from '../../../scripts/nft-library.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {dirname,join,resolve} from 'node:path'
const base=fileURLToPath(new URL('.',import.meta.url))
const parse=p=>JSON.parse(read(join(base,p),'utf8'))
// Reconstruct the original public filenames only in a separate test copy.
const {outputs}=inventory()
const [dest,...extra]=process.argv.slice(2)
assert(!extra.length,'Usage: node check.mjs [new-output-directory]')
if(dest)mkdirSync(resolve(dest))
function exportCopy(path,bytes){
  if(!dest)return
  assert(/^(?:images|metadata)\/[A-Za-z]+\/(?:breed\/|1\/)?[0-9a-f]+\.(?:json|png)$/.test(path))
  const file=join(dest,path)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,bytes)
}
const catalog=parse('designs.json')
const digest=p=>createHash('sha256').update(read(join(base,p))).digest('hex')
assert.equal(catalog.templates.length,187)
assert.equal(new Set(catalog.templates.map(t=>t.image)).size,176)
assert.equal(new Set(catalog.templates.map(t=>t.path)).size,187)
assert.equal(new Set(catalog.templates.map(t=>t.collection)).size,9)
assert.ok(read(join(base,'chain.mjs'),'utf8').includes(digest('designs.json')))
for (const t of catalog.templates) {
  const [,collection,image]=t.image.split('/')
  const bytes=outputs.get(collection+'/images/'+image)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),t.sha256,t.image)
  const json=JSON.parse(outputs.get(t.collection+'/metadata/'+t.design+'.json'))
  json.image=catalog.artRoot+t.image
  exportCopy(t.image,bytes)
  exportCopy(t.path,JSON.stringify(json,null,2)+'\n')
  assert.equal(json.name,t.name)
  assert.ok(json.description&&json.attributes.length)
  assert.ok(json.attributes.some(a=>a.trait_type==='Standard'&&a.value===t.standard))
  assert.equal(json.attributes.find(a=>a.trait_type==='Design ID').value,String(t.design))
  assert.equal(bytes.readUInt32BE(),0x89504e47)
  if(t.standard==='ERC-1155')assert.ok(t.path.endsWith('/'+t.design.toString(16).padStart(64,'0')+'.json'))
  if(t.collection==='Livestock')assert.equal(t.image,'images/Farm/'+(5000+t.design)+'.png')
}
console.log('Verified 187 templates and 176 Studio images across nine NFT collections')
