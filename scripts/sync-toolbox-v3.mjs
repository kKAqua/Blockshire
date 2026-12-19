// Preserve Studio recipes, artwork and revision history. Update contract-owned
// production parameters and add the three new tool designs to the shared catalog.
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import assert from 'node:assert/strict'
const root = resolve(dirname(fileURLToPath(import.meta.url)),'..')
const read = file => readFileSync(resolve(root,file),'utf8')
const original = read('tools/toolbox/catalog.js')
const items = JSON.parse(original.slice(original.indexOf('['),original.lastIndexOf(']')+1))
const base = 'nft/ver-003/'
const {entries} = JSON.parse(read(base+'index.json'))
const {genesisDigest} = JSON.parse(read(base+'presets/dashboard.json'))
for(const e of entries) {
  if (!['Farm','Items'].includes(e.collection)) continue
  const {collection,tokenId:id,name,nameZh,standard,path} = e
  const key = collection+'/1/'+id
  const item = items.find(a=>a.key===key)
  const tool = collection==='Items' && [7004,7005,7006].includes(id)
  const updated = tool || collection==='Items' && [7002,7003].includes(id) ||
    collection==='Farm' && (id>=3000 && id<=3015 || id>=5000 && id<=5010)
  if (!updated) continue
  const metadata = JSON.parse(read(base+path))
  if (tool) {
    const image = 'ver-003/nft/icons/'+id+'.svg'
    const target = resolve(root,'tools/editor/art',image)
    mkdirSync(dirname(target),{recursive:true})
    copyFileSync(resolve(root,base+'icons/'+id+'.svg'),target)
    const design={key,collection,generation:1,id,name,nameZh,standard,revision:1,metadata,assets:{},image:'../editor/art/'+image}
    if(item) item.metadata=metadata
    else items.push(design)
  } else {
    assert.ok(item,key)
    item.metadata=metadata
  }
}
assert.equal(items.length,95)
assert.equal(new Set(items.map(x=>x.key)).size,95)
const payload = JSON.stringify(items).replaceAll('<','\\u003c')
writeFileSync(resolve(root,'tools/toolbox/catalog.js'),'// BlockShire Ver. 003 · dashboard preset '+genesisDigest+'\nwindow.BS_CATALOG = '+payload+';\n')
