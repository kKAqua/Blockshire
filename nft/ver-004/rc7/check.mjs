import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const base=fileURLToPath(new URL('.',import.meta.url))
const parse=p=>JSON.parse(read(join(base,p),'utf8'))
const catalog=parse('designs.json')
const digest=p=>createHash('sha256').update(read(join(base,p))).digest('hex')
assert.equal(catalog.templates.length,187)
assert.equal(new Set(catalog.templates.map(t=>t.image)).size,176)
assert.equal(new Set(catalog.templates.map(t=>t.path)).size,187)
assert.equal(new Set(catalog.templates.map(t=>t.collection)).size,9)
assert.ok(read(join(base,'chain.mjs'),'utf8').includes(digest('designs.json')))
for (const t of catalog.templates) {
  assert.equal(digest(t.image),t.sha256,t.image)
  const json=parse(t.path)
  assert.equal(json.image,catalog.artRoot+t.image)
  assert.equal(json.name,t.name)
  assert.ok(json.description&&json.attributes.length)
  assert.ok(json.attributes.some(a=>a.trait_type==='Standard'&&a.value===t.standard))
  assert.equal(json.attributes.find(a=>a.trait_type==='Design ID').value,String(t.design))
  assert.equal(read(join(base,t.image)).readUInt32BE(),0x89504e47)
  if(t.standard==='ERC-1155')assert.ok(t.path.endsWith('/'+t.design.toString(16).padStart(64,'0')+'.json'))
  if(t.collection==='Livestock')assert.equal(t.image,'images/Farm/'+(5000+t.design)+'.png')
}
console.log('Verified 187 templates and 176 Studio images across nine NFT collections')
