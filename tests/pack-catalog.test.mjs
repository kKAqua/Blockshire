import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {catalog} from '../web/src/pack/catalog.mjs'
import {back, front} from '../web/src/pack/markup.mjs'

const manifestURL = new URL('../web/art/manifest.json',import.meta.url)
const manifest = JSON.parse(readFileSync(manifestURL,'utf8'))
const cards = manifest.nft.entries.filter(e=>['character','house','farm'].includes(e.kind))
test('card faces reuse the exact 19 archived NFT images, token IDs and standards',()=>{
  assert.equal(catalog.size,19)
  assert.equal(catalog.size,cards.length)
  for(const e of cards){
    const c=catalog.get(e.id)
    const asset=manifest.runtime[e.image]||manifest.extras[e.image]||manifest.genesis[e.id]
    assert.equal(c.url,new URL(asset.path,manifestURL).href)
    assert.equal(c.name,e.nameZh)
    assert.equal(c.standard,e.standard)
    const bytes=readFileSync(new URL(c.url))
    const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
    assert.equal(sha,asset.sha)
    assert.ok(front(c).includes(c.url))
    assert.ok(!front(c).includes('undefined'))
    assert.ok(!back(c).includes(c.url))
  }
})
test('unflipped cards with the same category have indistinguishable backs',()=>{
  for(const c of catalog.values())assert.equal(back(c),back(catalog.get(c.kind*1000)))
})
