// Node >= 18, no npm dependencies. Run: node verify.mjs [--car]
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import api from './founders.js'

// 26 short files, a flat UnixFS directory, CIDv1 and a single-root CARv1.
// See https://specs.ipfs.tech/unixfs/ and https://ipld.io/specs/transport/car/carv1/
function pack(entries, digest) {
  const bytes = (...args) => Uint8Array.of(...args)
  const join = (...parts) => {
    const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
    let pos = 0
    for (const p of parts) { out.set(p, pos); pos += p.length }
    return out
  }
  const ascii = s => Uint8Array.from(s, ch => ch.charCodeAt(0))
  const varint = n => n < 128 ? bytes(n) : join(bytes(128 | (n & 127)), varint(n >>> 7))
  const sized = block => join(varint(block.length), block)
  const field = (tag, data) => join(bytes(tag), sized(data))
  const cid = (codec, data) => join(bytes(1, codec, 0x12, 32), digest(data))
  const base32 = binary => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
    let bits = 0, value = 0, result = 'b'
    for (const b of binary) {
      value = (value << 8) | b
      bits += 8
      while (bits >= 5) { bits -= 5; result += alphabet[(value >>> bits) & 31] }
    }
    return bits ? result + alphabet[(value << (5 - bits)) & 31] : result
  }
  const files = Object.keys(entries).sort().map(name => {
    const data = entries[name]
    if (!/^(?:[0-9]|1[0-2])\.(png|json)$/.test(name) || data.length > 262144) {
      throw Error('Expected a single raw leaf for ' + name)
    }
    const id = cid(0x55, data)
    const link = join(field(10, id), field(18, ascii(name)), bytes(24), varint(data.length))
    return {name, id, data, link: field(18, link)}
  })
  // PBLinks precede the directory data field. UnixFS Type = Directory (1).
  const dir = join(...files.map(f => f.link), bytes(10, 2, 8, 1))
  const root = cid(0x70, dir)
  // Canonical DAG-CBOR header, roots = [tag 42 (0x00 || root)], version = 1.
  const header = join(bytes(0xa2, 0x65), ascii('roots'), bytes(0x81, 0xd8, 42, 0x58, 37, 0),
                      root, bytes(0x67), ascii('version'), bytes(1))
  const car = join(sized(header), sized(join(root, dir)),
                   ...files.map(f => sized(join(f.id, f.data))))
  return { root: base32(root), car,
    cids: Object.fromEntries(files.map(f => [f.name, base32(f.id)])) }
}

const hash = data => createHash('sha256').update(data).digest()
const {characters, deployment, lookup, loadImage} = api
const input = {chainId: 84532, round: 'qa-001', contract: '0xf2be27d1C09dB979c2e3529B08408e9e06e4e900'}
const files = {}
const expected = 'Aster Elowen Kael Luna Orion Nyx Flint Marina Fenrir Flora Zero Yuki Void'.split(' ')
assert.equal(characters.length, 13)
for (let i = 0; i < 13; i++) {
  const query = {...input, tokenId: BigInt(i), generation: 1n, raceId: BigInt(i)}
  const p = lookup(query)
  assert.equal(p.name, expected[i])
  assert.equal(p.id, i)
  for (const ext of ['json','png']) {
    const key = i + '.' + ext
    files[key] = readFileSync(new URL('./assets/' + key, import.meta.url))
  }
  const image = files[i + '.png']
  assert.equal(image.readUInt32BE(16), 320)
  assert.equal(image.readUInt32BE(20), 320)
  assert.equal(hash(image).toString('hex'), p.sha256)
  const meta = JSON.parse(files[i + '.json'].toString())
  assert.equal(meta.image, p.image)
  assert.deepEqual(meta.attributes.map(x => x.value), [1,i,p.race,p.name,p.sex])
  assert.equal((await loadImage(query)).src, './assets/' + i + '.png')
}
assert.equal(new Set(characters.map(x => x.imageCID)).size, 13)
for (const tokenId of [-1, 13, '00', 1.5, null, false, undefined]) {
  assert.equal(lookup({...input, tokenId}), null)
}
for (const bad of [{chainId:1},{contract:'0x0'},{round:'qa-002'},{generation:2},{raceId:3}]) {
  assert.equal(lookup({...input,tokenId:0,...bad}), null)
}
const {root, cids, car} = pack(files, hash)
assert.equal(root, deployment.root)
for (const c of characters) {
  assert.equal(cids[c.id + '.png'], c.imageCID)
  assert.equal(cids[c.id + '.json'], c.metadataCID)
}
console.log('Verified 13 sprites, 13 metadata files and UnixFS root', root)
if (process.argv.includes('--car')) {
  const file = new URL('./blockshire-qa-001.car', import.meta.url)
  writeFileSync(file, car, {flag:'wx'})
  console.log('Wrote', file.pathname, hash(car).toString('hex'))
}
