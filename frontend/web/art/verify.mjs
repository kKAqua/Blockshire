import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {rawCID} from '../../../nft/ver-001/car.mjs'
import {bindAssets} from './assets.mjs'
import {equippedRegion} from './equipped.mjs'
const dir=new URL('./',import.meta.url)
const m=JSON.parse(readFileSync(new URL('manifest.json',dir)))
const files=[...m.genesis,...Object.values(m.runtime),...Object.values(m.extras)]
const tracked=new Set()
function check(folder){
  for(const f of readdirSync(new URL(folder,dir),{withFileTypes:true})){
    let path=folder+f.name
    // The frozen QA-001 manifest predates the QA-002 scene and tool assets.
    if(/^(estate|pets|plaza)$|^items\/tools\/(bucket|feed)\.png$/.test(path)) continue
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
const {housing}=m
assert.deepEqual(housing.world,[1600,900])
assert.equal(housing.houses.length,3)
assert.equal(housing.farms.length,3)
assert.equal(Object.keys(housing.placements).length,9)
function checkBox(box,key,world=housing.world){
  assert(Array.isArray(box) && box.length===4 && box.every(Number.isFinite),key)
  const [x,y,w,h]=box
  assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=world[0] && y+h<=world[1],key)
}
function contains([x,y,w,h],[px,py]){
  return px>=x && px<x+w && py>=y && py<y+h
}
function checkRoom(bundle,model){
  const {room,grid}=bundle,key=room.asset,entry=model.rooms[bundle.roomId]
  assert.match(bundle.interior.path,/^houses\/.*\.webp$/)
  assert.deepEqual(room,entry,key)
  assert.notEqual(room,entry,key)
  assert.deepEqual(room.world,[grid*80,grid*80],key)
  checkBox(room.threshold,key+' threshold',room.world)
  checkBox(room.bounds,key+' bounds',room.world)
  assert(Array.isArray(room.obstacles) && room.obstacles.length>0,key)
  for(const [i,box] of room.obstacles.entries()){
    checkBox(box,key+' obstacle '+i,room.world)
    assert.notEqual(box,entry.obstacles[i],key)
  }
  for(const name of ['spawn','exit']){
    const p=room[name]
    assert(Array.isArray(p) && p.length===2 && p.every(Number.isFinite),key+' '+name)
    assert(contains(room.bounds,p),key+' '+name+' is outside the floor')
    assert(!room.obstacles.some(box=>contains(box,p)),key+' '+name+' is blocked')
  }
}
for(const prefix of ['https://example.org/','https://example.org/games/blockshire/art/game-v1/']){
  const api=bindAssets(m,prefix+'manifest.json')
  for(const houseId of [1000,1001,1002])for(const farmId of [2000,2001,2002]){
    const key='house.'+houseId+'.'+farmId
    const layout=housing.placements[key],farm=housing.farms.find(f=>f.id===farmId)
    const bundle=api.house(houseId,farmId)
    assert.deepEqual(bundle,api.house(String(houseId),BigInt(farmId)))
    assert.equal(bundle.base,api.get('bg'+(farmId-2000)))
    assert.equal(bundle.exterior,api.get(key))
    assert.equal(bundle.interior,api.get('interior.'+houseId))
    for(const layer of [bundle.base,bundle.exterior,bundle.interior]){
      assert.equal(layer.url,prefix+layer.path+'?v='+layer.sha.slice(0,12))
    }
    assert.deepEqual(bundle.world,housing.world)
    assert.equal(bundle.grid,[8,12,16][houseId-1000])
    const model=housing.houses.find(h=>h.id===houseId)
    assert.equal(model.entryRoom,bundle.roomId)
    assert.equal(model.interior,bundle.room.asset)
    assert.deepEqual(bundle.roomIds,Object.keys(model.rooms))
    assert.deepEqual(bundle.plannedScenes,{minimum:[1,3,5][houseId-1000],maximum:houseId===1000?1:null})
    assert.equal(model.rooms.main.asset,model.interior)
    for(const id of bundle.roomIds){
      assert.match(id,/^[a-z0-9-]+$/)
      const view=api.house(houseId,farmId,id)
      assert.equal(view.interior,api.get(model.rooms[id].asset))
      checkRoom(view,model)
    }
    assert.throws(()=>api.house(houseId,farmId,'__proto__'),RangeError)
    assert.throws(()=>api.house(houseId,farmId,'missing'),RangeError)
    assert.deepEqual(bundle.door,layout.door??farm.door)
    assert.equal(bundle.door.length,2)
    assert(bundle.door.every((n,i)=>Number.isFinite(n)&&n>=0&&n<housing.world[i]),key)
    assert(!contains(bundle.collision,bundle.door),'Blocked door '+key)
    assert.match(bundle.exterior.path,/^houses\/.*\.png$/)
    const png=readFileSync(new URL(bundle.exterior.path,dir))
    assert([4,6].includes(png[25]) || png.includes(Buffer.from('tRNS')),'Missing transparency '+key)
    for(const name of ['rect','collision']){
      assert.deepEqual(bundle[name],layout[name])
      if(name==='rect'){
        const [x,y,w,h]=bundle.rect
        assert([x,y,w,h].every(Number.isFinite) && x>=0 && x+w<=1600 && w>0 && h>0 && y+h===279,key)
        assert.equal(y<0,houseId!==1000)
        assert.deepEqual(bundle.visibleRect,[x,Math.max(0,y),w,Math.min(y+h,h)])
        checkBox(bundle.visibleRect,key)
        assert.equal(bundle.portrait,api.nft('house',houseId).image)
        assert.notEqual(bundle.portrait.path,bundle.exterior.path)
      }else checkBox(bundle[name],key)
      if(houseId>1000){
        const smaller=api.house(houseId-1,farmId)[name]
        assert(bundle[name][2]>smaller[2] && bundle[name][3]>smaller[3],key+' '+name+' must grow on both axes')
      }
    }
    assert(bundle.collision[2]<=bundle.rect[2] && bundle.collision[3]<=bundle.rect[3],key+' footprint')
  }
  for(const pair of [[1003,2000],[1000,2003],[2000,1000],[1000,null],['1000x',2000]]){
    assert.throws(()=>api.house(...pair),RangeError)
  }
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
for(const name of ['characters','monsters','items','farms','encounters','scenes','houses','interiors','scale','ranches']){
  const chart=api.get('preview.'+name)
  assert(/\.(png|webp)$/.test(chart.path) && tracked.has(chart.path), name)
}
const index=new Set(api.keys().filter(k=>/^(character|item|scene|monster|preview|house|interior|nft|ranch)\./.test(k)).map(k=>api.get(k).path))
assert.deepEqual(index,tracked)
const html=readFileSync(new URL(m.extras['preview.game'].path,dir),'utf8')
assert.deepEqual(JSON.parse(html.match(/^const regions=(\{.*\})$/m)[1]),m.regions)
assert.equal(m.regions.breeds.length,11)
assert.equal(m.regions.farms.length,3)
assert.equal(equippedRegion(0),null)
for(const v of [2000,2001,2002].map(equippedRegion)){
  const bundle=api.region(v.id)
  assert.deepEqual(bundle,api.region(BigInt(v.id)))
  assert.deepEqual(bundle,api.region(String(v.id)))
  assert.equal(bundle.climate,v.climate)
  assert.deepEqual(bundle.farm,api.get('bg'+(v.climate-1)))
  assert.deepEqual(bundle.encounter,api.get('bg'+(v.climate+2)))
  for(const [slot,key] of Object.entries(v.scenes))assert.equal(bundle[slot],api.get(key))
  assert.equal(bundle.ranch.path,'scenes/ranches/'+bundle.slug+'.webp')
  assert.equal(bundle.gates.length,3)
  assert.equal(bundle.pens.length,3)
  for(const [i,[x,y]] of bundle.gates.entries()){
    const inBox=([l,t,r,b])=>l<=x&&x<=r&&t<=y&&y<=b
    assert(bundle.land.some(inBox) && !bundle.pens.some(inBox))
    assert(m.regions.breeds[bundle.animals[i]].rates[v.climate-1]>0)
  }
}
for(const bad of [1000,2003,0,null,'2002x',{},[2002]])assert.throws(()=>api.region(bad),RangeError)
const inlineHousing=html.match(/^\s*const housing\s*=\s*(\{.*\})\s*;?\s*$/m)
assert(inlineHousing,'Missing embedded housing data')
assert.deepEqual(JSON.parse(inlineHousing[1]),housing,'Outdated housing data in the demo')
const embedded=JSON.parse(html.match(/const source=(\{[\s\S]*?\n\})\nconst el=/)[1].replace(/"\+\n"/g,''))
for(const key of Object.keys(m.runtime).filter(k=>!k.startsWith('actor')))assert(Object.hasOwn(embedded,key),'Missing embedded asset '+key)
for(const key of Object.keys(m.extras).filter(k=>/^(house|interior|ranch)\./.test(k))){
  assert(Object.hasOwn(embedded,key),'Missing embedded asset '+key)
}
// The offline HTML carries smaller variants of the originals. Bind each
// preview and its master hash to the same key without executing HTML code.
const pairs=createHash('sha256')
for(const [key,value] of Object.entries(embedded)){
  const asset=m.runtime[key]??m.extras[key]??(key.startsWith('genesis.')?m.genesis[Number(key.slice(8))]:null)
  assert(asset,'Unknown embedded asset '+key)
  assert.match(value,/^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/)
  pairs.update(key+'\0'+asset.sha+'\0'+value+'\0')
}
assert.equal(pairs.digest('hex'),m.extras['preview.game'].sourceAndPreviewHash)
assert(!html.includes('balanceOfBatch') && !html.includes('canBrowse'))
assert(html.includes('function equippedRegion(') && html.includes('id="farm-slot"'))
const range=(start,n)=>Array.from({length:n},(_,i)=>i+start)
const formats={
  house:['GenesisProperties','ERC-1155',range(1000,3)],
  farm:['GenesisProperties','ERC-1155',range(2000,3)],
  item:['FarmItems','ERC-1155',[...range(3000,16),...range(4000,16),...range(5000,11),...range(6000,11),7000]],
  pet:['Wildlife','ERC-721',range(1,15)],
  character:['GenesisCharacters','ERC-721',range(0,13)]
}
assert.equal(m.nft.entries.length,89)
const inlineCatalog=JSON.parse(html.match(/  const entries=(\[.*\])/)[1])
assert.deepEqual(inlineCatalog,m.nft.entries.map(({metadata,metadataCID,imageCID,...entry})=>entry))
for(const entry of m.nft.entries){
  const img=api.get(entry.image)
  const meta=readFileSync(new URL('../../../nft/ver-001/'+entry.metadata.slice(4),dir))
  const data=JSON.parse(meta)
  assert.equal(data.name,entry.name)
  assert.equal(rawCID(meta),entry.metadataCID)
  assert.equal(rawCID(readFileSync(new URL(img.path,dir))),entry.imageCID)
  assert.equal(data.image,'ipfs://'+entry.imageCID)
  assert.equal(entry.metadata.startsWith('nft/templates/'),entry.kind==='pet')
  if(entry.standard==='ERC-1155')assert(entry.metadata.endsWith('/'+entry.id.toString(16).padStart(64,'0')+'.json'))
}
for(const [kind,[contract,standard,ids]] of Object.entries(formats)){
  for(const id of ids){
    const record=api.nft(kind,id)
    assert.equal(record.contract,contract)
    assert.equal(record.standard,standard)
    assert.match(record.address,/^0x[a-fA-F0-9]{40}$/)
    assert.equal(record.chainId,84532)
    assert.equal(record.roundId,m.nft.roundId)
    assert(Object.hasOwn(embedded,m.nft.entries.find(e=>e.kind===kind&&e.id===id).image))
    if(kind==='pet'){
      assert(record.template && record.species===id && !('tokenId' in record))
      assert.equal(record.name,m.catalog.monster[id-1].name)
    }else assert.equal(record.tokenId,id)
  }
}
assert.throws(()=>api.nft('pet',0),RangeError)
assert.throws(()=>api.nft('item',15),RangeError)
assert.throws(()=>api.nft('house',2001),RangeError)
console.log('All catalog entries resolved, verified optimized offline assets and farm slot mapping.')
