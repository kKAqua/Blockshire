import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read = name => readFileSync(new URL(name,import.meta.url),'utf8')
const game = name => read('../game/'+name)

test('V3 has a separate brand asset, shared by the player and toolbox',()=>{
  const identity = read('../../brand/BlockShire-sprout.svg')
  assert.equal(game('sprout.svg'),identity)
  assert.equal(read('../../../tools/toolbox/sprout.svg'),identity)
  assert.match(identity,/viewBox="0 0 16 16"/)
  for(const file of ['index.html','game.mjs','draw/markup.mjs','plaza.mjs']){
    assert.match(game(file),/sprout\.svg\?v=3/)
    assert.doesNotMatch(game(file),/crops\/sprout\.png/)
  }
})

test('the isolated scene and game share a font with the toolbox without cross-origin font fetches',()=>{
  const data = game('pixel.css').match(/base64,([A-Za-z0-9+/=]+)/)[1]
  const font = Buffer.from(data,'base64')
  assert.equal(font.subarray(0,4).toString(),'wOFF')
  assert.equal(font.readUInt32BE(8),font.length)
  assert.deepEqual(font,readFileSync(new URL('../../../tools/toolbox/studio/blockshire-pixel.woff',import.meta.url)))
  for(const entry of ['index.html','world/scene.html']){
    assert.match(game(entry),/href="\.\.?\/pixel\.css/)
    assert.match(game(entry),/font-src [^;]*data:/)
  }
  assert.match(game('world/index.mjs'),/setAttribute\('sandbox','allow-scripts'\)/)
  assert.match(game('world/scene.html'),/connect-src 'none'/)
  for(const file of ['world/runtime.js','expedition/visit.mjs','crossing.js'])
    assert.match(game(file),/\.font\s*=.*BlockShire Pixel/)
  for(const file of ['draw/pack.css','plaza.css','world/notice.js','style.css','practice-trail.mjs']){
    assert.match(game(file),/var\(--pixel/)
    assert.doesNotMatch(game(file),/Pixelify|system-ui|Georgia/)
  }
})
