// Run with Node 20+ from any directory. Uses only files from this checkout.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const read = path => readFileSync(new URL('../../' + path.replace(/^nft\//, ''), import.meta.url))
const json = path => JSON.parse(read(path))
const manifest = json('manifest.json')
const catalog = json('nft/index.json')
const components = json('characters/genesis/components.json').modules
const branch = catalog.characterArtRevision
const url = 'https://raw.githubusercontent.com/kKAqua/Blockshire/' + branch + '/art/qa-002/'
const hash = (algo, data) => createHash(algo).update(data).digest('hex')
assert.match(branch, /^[a-f0-9]{40}$/)
assert.equal(branch, manifest.source.characterArt.commit)
assert.equal(catalog.entries.filter(x => x.collection === 'GenesisCharacters').length, 13)
assert.equal(manifest.characters.length, 13)
assert.equal(new Set(manifest.characters.map(x => x.race)).size, 13)
assert.equal(new Set(components.map(x => x.id)).size, components.length)

for (const [file, info] of Object.entries(manifest.files)) {
  if (!file.startsWith('characters/')) continue
  const data = read(file)
  assert.equal(data.length, info.bytes, file)
  assert.equal(hash('sha256', data), info.sha256, file)
  assert.equal(hash('sha1', Buffer.concat([Buffer.from('blob ' + data.length + '\0'), data])), info.gitBlob, file)
  if (file.endsWith('.png')) {
    assert.equal(data.readUInt32BE(16), info.width, file)
    assert.equal(data.readUInt32BE(20), info.height, file)
  }
}

const papers = ['zh-CN','en'].map(lang =>
  read('../../docs/MECHANICS.' + lang + '.md').toString().split('<a id="s08"></a>')[1]
    .split('<a id="s09"></a>')[0].split('\n').filter(line => /^\| \d+ \|/.test(line))
    .map(line => line.slice(1,-1).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('`','').split('|').map(x => x.trim())))
const names = {race:'Race',gender:'Gender',skin:'Skin Tone',hair:'Hairstyle',dye:'Hair Color',eyes:'Eyes',
  iris:'Eye Color',mouth:'Mouth',outfit:'Outfit',hat:'Headwear'}
function checkMotion(item) {
  const layout = json(item.motion)
  const sheet = manifest.files[item.sheet]
  assert.equal(layout.filename, item.sheet.split('/').at(-1))
  assert.deepEqual(layout.rows.slice(0,4), ['front','left','back','right'])
  assert.deepEqual(layout.cell, item.cell)
  assert.deepEqual(layout.anchor, item.anchor)
  assert.equal(layout.width, sheet.width)
  assert.equal(layout.height, sheet.height)
  assert.equal(layout.columns.length * layout.cell[0], sheet.width)
  assert.equal(layout.rows.length * layout.cell[1], sheet.height)
  for (const seq of Object.values(layout.animations || {})) {
    for (const frame of seq.frames) {
      assert(frame.x >= 0 && frame.x + layout.cell[0] <= sheet.width)
      assert(frame.y >= 0 && frame.y + layout.cell[1] <= sheet.height)
      assert(frame.durationMs > 0)
    }
  }
}
for (const [id, card] of manifest.characters.entries()) {
  assert.equal(id, card.id)
  const row = catalog.entries.find(r => r.collection === 'GenesisCharacters' && r.tokenId === id)
  const meta = json(card.metadata)
  assert.equal(card.metadata, 'nft/' + row.path)
  assert.equal(row.imagePath, 'qa-002/' + card.portrait)
  assert.equal(row.name, card.name)
  assert.equal(meta.name, card.name)
  assert.equal(meta.studio.revision, card.revision)
  assert.equal(meta.studio.tokenId, id)
  assert.equal(meta.studio.fixed, id === 10)
  assert.equal(meta.image, url + card.portrait)
  assert.equal(meta.sprite_sheet, url + card.sheet)
  assert.equal(meta.motion, url + card.motion)
  assert.equal(manifest.files[card.portrait].width, 1024)
  assert.equal(manifest.files[card.portrait].height, 1024)
  for (const facing of ['front','left','side','back']) {
    const frame = manifest.files[card.sprites[facing]]
    assert.deepEqual([frame.width,frame.height], card.cell)
  }
  checkMotion(card)
  if (id === 10) checkMotion(card.studioV29)
  assert.equal(card.bundleSource, manifest.files[card.bundle].sha256 === card.studioBundleSha256 ? 'matched' : 'reconstructed')
  const traits = Object.fromEntries(meta.attributes.map(a => [a.trait_type, a.value]))
  assert.equal(Object.keys(traits).length, meta.attributes.length)
  for (const [key,val] of Object.entries({'Generation':'Genesis','Generation ID':1,'Design ID':String(id),
    Variant:String(id),Category:'Character',Standard:'ERC-721',Race:card.race,'Background Color':card.backgroundColor})) {
    assert.equal(traits[key], val, card.name + ' ' + key)
  }
  assert.equal(meta.background_color, card.backgroundColor.slice(1))
  assert.equal(traits['Hair Color Hex'], meta.components.dye?.hex)
  for (const [slot, label] of Object.entries(names)) {
    const item = meta.components[slot]
    if (id === 10 && slot !== 'race') {
      assert.equal(item, undefined)
      assert.equal(traits[label], undefined)
    } else if (item) {
      assert(components.some(p => p.id === item.code && p.slot === slot && p.name === item.name), item.code)
      assert.equal(traits[label], item.name)
    } else {
      assert(['outfit','hat'].includes(slot))
      assert.equal(traits[label], 'None')
    }
  }
  for (const paper of papers) {
    const records = paper.filter(r => r[0] === String(id))
    assert.equal(records.length, 3)
    for (const record of records) assert.equal(record[1], card.name)
    const select = (...keys) => keys.map(k => traits[k] ?? '—')
    assert.deepEqual(records[0].slice(2,5), select('Race','Gender','Skin Tone'))
    assert.deepEqual(records[1].slice(2), select('Hairstyle','Hair Color','Hair Color Hex','Eyes','Eye Color','Mouth'))
    assert.deepEqual(records[2].slice(2), [...select('Outfit','Headwear','Background Color'), String(card.revision)])
  }
}
console.log('Verified 13 Genesis designs, assets, motion, components, NFT metadata and both white papers.')
