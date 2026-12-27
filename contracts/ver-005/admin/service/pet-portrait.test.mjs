import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {crc32,inflateSync} from 'node:zlib'
import {pixels} from '../../../../tools/toolbox/pet-motion.mjs'
import {tinted} from '../../../../frontend/ver-004/game/pet-profile.mjs'
import {renderPet} from './pet-portrait.mjs'

const stride = 1+3*768
function decode(png) {
  assert.ok(Buffer.isBuffer(png))
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
  const chunks = new Map()
  for (let i=8; i<png.length;) {
    const end = i+8+png.readUInt32BE(i)
    assert.equal(png.readUInt32BE(end),crc32(png.subarray(i+4,end)))
    chunks.set(png.toString('ascii',i+4,i+8),png.subarray(i+8,end))
    i = end+4
  }
  assert.deepEqual([...chunks.keys()],['IHDR','IDAT','IEND'])
  assert.equal(chunks.get('IHDR').toString('hex'),'00000300000003000802000000')
  const rows = inflateSync(chunks.get('IDAT'))
  assert.equal(rows.length,stride*768)
  for (let y=0;y<768;y++) assert.equal(rows[y*stride],0)
  return rows
}

test('all 15 native pet covers match the approved Studio pixels in species order',async()=>{
  // Reference = concatenated inflated scanlines of the 15 RC7 Wildlife PNGs.
  // This excludes the variable compression stream and requires no network.
  const hash = createHash('sha256')
  for (let id=1; id<=15; id++) hash.update(decode(await renderPet(id,0,false)))
  assert.equal(hash.digest('hex'),'2896a66f2b954b334bbc4c9b989521a52dde0de62eee5edf4196e3abb90e90a5')
})

test('tints match the actual Studio atlas including custom colours, highlights and shadows',async t=>{
  // Only the browser reference function needs a canvas.
  const saved = globalThis.document
  t.after(()=>{if (saved===undefined) delete globalThis.document
    else globalThis.document=saved})
  globalThis.document = {createElement:()=>({
    getContext(){return this},
    drawImage(src){this.data=src.slice()},
    getImageData(){return {data:this.data}},
    putImageData(frame){this.data=frame.data}
  })}
  for (const [id,rgb] of [[5,0xe11f41],[1,0x14c178],[15,0x1e8eff],[7,0xf9930a],[13,0x010203]]) {
    const img = new Uint8ClampedArray(64*64*4)
    pixels(id,'front','idle',0).forEach((hex,i)=>{
      if (!hex) return
      const c = parseInt(hex.slice(1),16)
      img.set([c>>16,c>>8&255,c&255,255],i*4)
    })
    const atlas = tinted({pose:{img,w:64,h:64,n:1}},rgb)
    const expected = Buffer.from(atlas.pose.img.data)
    const actual = decode(await renderPet(id,rgb,false))
    const center = x => 69+Math.floor((x+.5)*630/64)
    for (let i=0;i<64*64;i++) {
      const color = expected[i*4+3] ? expected.readUIntBE(i*4,3) : 0x638596
      assert.equal(actual.readUIntBE(center(i>>6)*stride+1+3*center(i%64),3),color)
    }
  }
})

test('Shimmer is visible on both original and recoloured pets and is deterministic',async()=>{
  for (const rgb of [0,0xe11f41]) {
    const [normal,first,repeat] = await Promise.all([false,true,true].map(s=>renderPet(5,rgb,s)))
    const shiny = decode(first)
    assert.ok(first.equals(repeat))
    assert.ok(!shiny.equals(decode(normal)))
    assert.equal(shiny.readUIntBE(389*stride+1+3*644,3),0xfff9be)
  }
})

test('unknown species and invalid coat parameters never silently render a default',async()=>{
  for (const args of [[0,0,false],[16,0,false],[1.1,0,false],['1',0,false],
    [1,-1,false],[1,0x1000000,false],[1,0.5,false],[1,'1',false],[1,0,1]])
    await assert.rejects(renderPet(...args),RangeError)
})
