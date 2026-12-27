import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync,writeFileSync,copyFileSync,cpSync,mkdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {library,inventory,stageLibrary,publicRoot} from './nft-library.mjs'

const scratch=t=>{
  const dir=mkdtempSync(join(tmpdir(),'blockshire-art-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
test('all launch designs resolve to static covers in a shared catalog',()=>{
  const {entries,images}=inventory()
  assert.equal(new Set(entries.map(x=>x.collection)).size,9)
  assert(entries.length>=187&&images>=176)
  const find=(c,id)=>entries.find(x=>x.collection===c&&x.id===id)
  assert.equal(find('Livestock','0').image,find('Farm','5000').image)
  assert.equal(find('Furniture','1001').metadata,'Furniture/metadata/1001.json')
  assert.equal(find('Furniture','1064').image,'Furniture/images/1064.png')
  assert.notEqual(find('Houses','0').metadata,find('Farms','0').metadata)
})
test('rebuilds leave individual tokens, round backups and published compatibility files alone',t=>{
  const site=scratch(t)
  const keep=['nft/backups/84532/deployment/index.json','nft/Wildlife/tokens/84532/address/images/1.png',
    'ver-004/nft/images/Furniture/1001.png']
  for(const path of keep){
    mkdirSync(join(site,path,'..'),{recursive:true})
    writeFileSync(join(site,path),'pinned')
  }
  assert(stageLibrary(site).changed>=364)
  assert.equal(stageLibrary(site).changed,0)
  assert.equal(JSON.parse(readFileSync(join(site,'nft/index.json'))).entries.length,inventory().entries.length)
  for(const path of keep)assert.equal(readFileSync(join(site,path),'utf8'),'pinned')
  const image=join(site,'nft/Furniture/images/1001.png')
  writeFileSync(image,'conflicting')
  assert.throws(()=>stageLibrary(site),/Published image changed/)
  assert.equal(readFileSync(image,'utf8'),'conflicting')
})
test('launch and appended items share one path and invalid cross-references fail before staging',t=>{
  const tmp=scratch(t),src=join(tmp,'source'),site=join(tmp,'site')
  const {entries}=inventory()
  for(const collection of new Set(entries.map(x=>x.collection)))cpSync(join(library,collection),join(src,collection),{recursive:true})
  const folder=join(src,'Furniture')
  let id='1065'
  while(existsSync(join(folder,'metadata',id+'.json')))id=String(BigInt(id)+1n)
  const json=join(folder,'metadata',id+'.json')
  assert(!existsSync(json))
  const doc=JSON.parse(readFileSync(join(folder,'metadata/1001.json')))
  doc.name='Test design'
  doc.attributes.find(x=>x.trait_type==='Design ID').value=id
  writeFileSync(json,JSON.stringify(doc))
  assert.throws(()=>stageLibrary(site,src),/image/)
  doc.image=publicRoot+'Furniture/images/'+id+'.png'
  writeFileSync(json,JSON.stringify(doc))
  assert.throws(()=>stageLibrary(site,src),/Missing PNG/)
  assert(!existsSync(site))
  copyFileSync(join(folder,'images/1001.png'),join(folder,'images',id+'.png'))
  stageLibrary(site,src)
  assert.equal(JSON.parse(readFileSync(join(site,'nft/Furniture/metadata',id+'.json'))).image,doc.image)
})
