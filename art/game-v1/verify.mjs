import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {bindAssets} from './assets.mjs'
const dir=new URL('./',import.meta.url)
const m=JSON.parse(readFileSync(new URL('manifest.json',dir)))
const files=[...m.genesis,...Object.values(m.runtime),...Object.values(m.extras)]
const tracked=new Set()
function check(folder){
  for(const f of readdirSync(new URL(folder,dir),{withFileTypes:true})){
    let path=folder+f.name
    if(f.isDirectory()) check(path+'/')
    else if(/\.(png|webp|html|gif|svg|jpe?g|avif)$/i.test(path))assert(tracked.has(path),'Missing from manifest: '+path)
  }
}
for(const f of files){
  assert(!tracked.has(f.path),f.path)
  tracked.add(f.path)
  const b=readFileSync(new URL(f.path,dir))
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),f.sha,f.path)
  if(f.path.endsWith('.png'))assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[f.width,f.height],f.path)
}
check('')
for(const prefix of ['https://example.org/','https://example.org/games/blockshire/art/game-v1/']){
  const api=bindAssets(m,prefix+'manifest.json')
  const used=new Set()
  for(const [kind,count] of Object.entries({character:13,monster:15,item:25,scene:6})){
    assert.equal(m.catalog[kind].length,count)
    for(let id=0;id<count;id++){
      const item=m.catalog[kind][id]
      assert.equal(item.id,id)
      for(const suffix of item.views?['.front','.back','.side','.left','.right']:['']){
        const a=api.get(kind+'.'+id+suffix)
        assert.equal(a.url,api.url(kind+'.'+item.slug+suffix))
        if(kind==='monster'){
          assert.equal(item.code,'M'+String(id+1).padStart(3,'0'))
          assert.match(item.name,/^[A-Za-z]+(?: [A-Za-z]+)*$/)
          assert.equal(item.slug,item.name.toLowerCase().replaceAll(' ','-'))
          assert.equal(a.name,item.name)
          assert.equal(a.nameZh,item.nameZh)
          assert.match(item.nameZh,/\p{Script=Han}/u)
          for(const alias of [item.code,item.name,...(item.aliases??[])]){
            assert.deepEqual(api.get('monster.'+alias+suffix),a)
          }
          assert.throws(()=>api.get('monster.'+item.nameZh+suffix),/Unknown Blockshire asset/)
        }
        assert(a.url.startsWith(prefix+a.path+'?v='))
        used.add(a.path)
      }
      if(item.views)assert.notEqual(api.get(kind+'.'+id+'.left').flipX,api.get(kind+'.'+id+'.right').flipX)
    }
  }
  for(const key of api.keys()){
    assert.match(key,/^[a-z0-9 ._-]+$/)
    assert(tracked.has(api.get(key).path))
  }
  assert.equal(used.size,115)
}
console.log('OK',tracked.size,'files, hashes and paths verified')
for(const id of [0,7,11])assert(m.runtime[m.catalog.character[id].portrait])
assert.equal(m.genesis.length,13)
for(let i=0;i<13;i++)assert.equal(m.genesis[i].id,i)
const api=bindAssets(m,'https://example.org/static/v1/manifest.json')
for(const name of ['characters','monsters','items','farms','encounters','scenes']){
  const chart=api.get('preview.'+name)
  assert(/\.(png|webp)$/.test(chart.path) && tracked.has(chart.path), name)
}
const index=new Set(api.keys().filter(k=>/^(character|item|scene|monster|preview)\./.test(k)).map(k=>api.get(k).path))
assert.deepEqual(index,tracked)
const html=readFileSync(new URL(m.extras['preview.game'].path,dir),'utf8')
const embedded=JSON.parse(html.match(/const source=(.*)/)[1])
for(const [key,value] of Object.entries(embedded)){
  assert(readFileSync(new URL(m.runtime[key].path,dir)).equals(Buffer.from(value.split(',')[1],'base64')),key)
}
console.log('All catalog entries resolved, embedded assets match the standalone demo.')
