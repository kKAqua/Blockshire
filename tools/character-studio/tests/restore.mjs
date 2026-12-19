import assert from 'node:assert/strict'
import {mkdtempSync, rmSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {start} from '../server.mjs'
import {assets,openLibrary} from '../lib/storage.mjs'
import {unpackFiles} from '../lib/bundle.mjs'
import seeds from '../genesis.json' with {type:'json'}
import {canonical} from '../lib/validation.mjs'
import {describe,normalize} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {designTraits} from '../public/traits.mjs'

const tmp=mkdtempSync(join(tmpdir(),'blockshire-'))
const database=join(tmp,'data.sqlite'), snapshot=join(tmp,'backup.sqlite')
const {server,origin}=await start({port:0,database})
const url=origin+'/api/genesis?generation=1'
const post=(body,from=origin)=>fetch(url,{method:'POST',
  headers:{origin:from,'x-studio-action':'finalize','content-type':'application/json'},body:JSON.stringify(body)})
try {
  const files=new Set(['','host.json','pixelify-sans.ttf','brand.png','Genesis-Portraits.png',
    'Genesis-Views.png','Genesis-Components-v29.zip','BlockShire-Human-Motion-v9.zip'])
  for(const file of files){
    const r=await fetch(origin+'/'+file)
    assert.equal(r.status,200,file)
    if(!file || file.endsWith('.mjs')){
      const body=await r.text()
      for(const [,child] of body.matchAll(/(?:from |href=|src=)['"](?:\.\/)?([a-zA-Z0-9._-]+)['"]/g))if(child.includes("."))files.add(child)
    }else assert((await r.arrayBuffer()).byteLength)
  }
  const {looks}=await (await fetch(url)).json()
  assert.equal(looks.length,13)
  for(const look of looks) {
    const {id,revision,components}=look
    const slot=tokenFor(1,id)
    assert.equal(look.name,slot.name)
    assert.equal(look.backgroundColor,slot.background)
    if(slot.fixed)assert.deepEqual(Object.keys(components),['race'])
    else {
      assert.deepEqual(canonical(components),components)
      assert.deepEqual(describe(normalize(components)),components)
    }
    assert.deepEqual(look.traits.slice(6),designTraits(components))
    const bytes=readFileSync(join(assets,seeds[id].file))
    const data=unpackFiles(new Uint8Array(bytes))
    for(const [file,expected] of Object.entries({bundle:bytes,portrait:data[id+'.png'],
      sheet:data[id+'-sheet.png'],motion:data[id+'-motion.json'],metadata:data[id+'.json']})){
      const r=await fetch(url+'&id='+id+'&revision='+revision+'&file='+file)
      assert.equal(r.status,200)
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from(expected))
    }
  }
  const first=looks[0], zero=looks[10]
  const input={...first,baseRevision:first.revision,name:'Test revision',backgroundColor:'#123abc',
    components:{...first.components,hair:looks[11].components.hair,hat:looks[11].components.hat}}
  delete input.components.outfit
  assert.equal((await post(input,'https://example.test')).status,403)
  assert.equal((await post({...input,components:{race:first.components.race}})).status,400)
  assert.equal((await post({...zero,baseRevision:zero.revision,components:input.components})).status,400)
  const saved=await Promise.all([post(input),post(input)])
  assert.deepEqual(saved.map(x=>x.status).sort(),[201,409])
  const {look}=await saved.find(x=>x.ok).json()
  assert.equal(look.revision,first.revision+1)
  assert.deepEqual(look.components,input.components)
  assert.equal((await post({...zero,baseRevision:zero.revision,backgroundColor:'#bbaa11'})).status,201)
  assert.equal((await fetch(origin+'/data/studio.sqlite')).status,404)
  await new Promise(ok=>server.close(ok))
  const restarted=openLibrary(database)
  const freeze=restarted.list(1)
  assert.equal(freeze.looks.length,15)
  assert.deepEqual(freeze.looks.slice(0,2),[look,first])
  restarted.backup(snapshot)
  restarted.close()
  const restored=openLibrary(snapshot)
  assert.deepEqual(restored.list(1),freeze)
  assert.deepEqual(Buffer.from(restored.asset(1,0,first.revision,'bundle').data),readFileSync(join(assets,seeds[0].file)))
  const receipt=JSON.parse(new TextDecoder().decode(restored.asset(1,0,look.revision,'metadata').data))
  assert.equal(receipt.backgroundColor,input.backgroundColor)
  assert.deepEqual(receipt.components,input.components)
  restored.close()
  console.log('PASS 13 Genesis selections, 65 downloads, local saves, stale writes, restart, backup and restore')
} finally {
  if(server.listening)await new Promise(ok=>server.close(ok))
  rmSync(tmp,{recursive:true,force:true})
}
