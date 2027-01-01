import test from 'node:test'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {renderPortrait} from './portrait.mjs'
import {initialLook} from '../../../../frontend/ver-005/game/wardrobe-art.mjs'
import published from '../../../../frontend/ver-005/game/design/published.mjs?v=editor7'
import {portrait,portraitPng} from '../../../../tools/toolbox/studio/snapshot.mjs'

// Check the pixels and palette, independently of zlib's choice of compression.
function decode(png) {
  assert.ok(Buffer.isBuffer(png))
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
  const chunks = new Map()
  for (let i=8; i<png.length;) {
    const count = png.readUInt32BE(i)
    chunks.set(png.toString('ascii',i+4,i+8),png.subarray(i+8,i+8+count))
    i += 12+count
  }
  assert.deepEqual([...chunks.keys()],['IHDR','PLTE','IDAT','IEND'])
  const header = chunks.get('IHDR')
  assert.equal(header.readUInt32BE(0),1024)
  assert.equal(header.readUInt32BE(4),1024)
  assert.deepEqual([...header.subarray(8)],[8,3,0,0,0])
  const palette = chunks.get('PLTE')
  const pixels = inflateSync(chunks.get('IDAT'))
  assert.equal(pixels.length,1024*1025)
  for (let y=0;y<1024;y++) assert.equal(pixels[y*1025],0)
  const indices = new Set(pixels)
  assert.ok(indices.size > 4)
  assert.equal((Math.max(...indices)+1)*3,palette.length)
  return {palette,pixels}
}

test('all 13 original looks match Studio’s right-facing crop and palette',async()=>{
  for (let id=0; id<13; id++) {
    const recipe = published.catalog.find(r=>r.collection==='GenesisCharacters' && r.id===id)
    const crop = portrait(recipe.components,published.cast[id].color,{fixed:id===10,id})
    const image = await renderPortrait(id,initialLook(id))
    assert.ok(image.equals(await portraitPng(crop)), 'Studio mismatch for #'+id)
  }
})

test('Yuki’s visible slots determine pixels regardless of how the look was equipped',async()=>{
  const look = Object.freeze(initialLook(11))
  assert.equal(look.outfit,11)
  const base = decode(await renderPortrait(11,look))
  assert.equal(base.palette.toString('hex',0,3),'a6e3e1')
  const changes = [{outfit:2},{outfit:0},{headwear:0},{hair:1},{iris:2},{dye:0x43ed12}]
  await Promise.all(changes.map(async patch=>{
    const other = decode(await renderPortrait(11,{...look,...patch}))
    assert.ok(!base.palette.equals(other.palette) || !base.pixels.equals(other.pixels),JSON.stringify(patch))
  }))
  const sameSlots = await renderPortrait(11,{...look,revision:90,bindOutfit:false,bindHeadwear:false,
    race:10,skin:0,background:'#000000'})
  assert.deepEqual(decode(sameSlots),base)
})

test('Automata clothing uses the fixed rig with no mutable face palette',async()=>{
  const robot = initialLook(10)
  const base = decode(await renderPortrait(10,robot))
  const dressed = decode(await renderPortrait(10,{...robot,outfit:2,headwear:3}))
  assert.ok(!base.pixels.equals(dressed.pixels))
  assert.equal(dressed.palette.toString('hex',0,3),'212641')
  for (const slot of ['hair','iris','dye'])
    await assert.rejects(renderPortrait(10,{...robot,[slot]:1}),RangeError)
})

test('invalid hero or slot is rejected instead of substituting another portrait',async()=>{
  const look = initialLook(11)
  for (const id of [-1,13,1.5,'11',null])
    await assert.rejects(renderPortrait(id,look),RangeError)
  for (const patch of [{outfit:12},{outfit:-1},{headwear:101},{hair:0},{iris:9},{dye:0x1000000},
    {dye:-1},{iris:undefined},{hair:'1'},{headwear:0.2}])
    await assert.rejects(renderPortrait(11,{...look,...patch}),RangeError)
  await assert.rejects(renderPortrait(11,null),RangeError)
})
