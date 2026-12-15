// Small deterministic UnixFS tree for single-block image and metadata files.
// Each leaf uses CIDv1/raw (0x55), each directory CIDv1/dag-pb (0x70).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

function varint(value) {
  assert(Number.isSafeInteger(value) && value >= 0)
  const bytes = []
  while (value >= 128) {
    bytes.push((value & 127) | 128)
    value = Math.floor(value / 128)
  }
  return Buffer.from([...bytes, value])
}
const join = (...parts) => Buffer.concat(parts)
const frame = bytes => join(varint(bytes.length), bytes)
const field = (tag,bytes) => join(Buffer.from([tag]), frame(bytes))

function block(bytes,codec = 0x55) {
  assert(bytes.length <= 1024*1024, 'Expected a single block of at most 1 MiB')
  const digest = createHash('sha256').update(bytes).digest()
  const cid = join(Buffer.from([1,codec,0x12,0x20]),digest)
  return {cid,bytes,size:bytes.length}
}
function base32(cid) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
  let acc = 0, bits = 0, value = 'b'
  for (const b of cid) {
    acc = (acc << 8) | b
    bits += 8
    while (bits >= 5) {
      bits -= 5
      value += alphabet[(acc >>> bits) & 31]
    }
  }
  if (bits) value += alphabet[(acc << (5-bits)) & 31]
  return value
}
export const rawCID = bytes => base32(block(bytes).cid)

export function makeCar(files) {
  const tree = new Map(), blocks = new Map()
  for (const [path,bytes] of files) {
    const parts = path.split('/'), file = parts.pop()
    let node = tree
    for (const part of parts) {
      if (!node.has(part)) node.set(part,new Map())
      node = node.get(part)
    }
    const leaf = block(bytes)
    assert(!node.has(file),path)
    node.set(file,leaf)
    blocks.set(base32(leaf.cid),leaf)
  }
  function directory(entries) {
    const links = []
    let total = 0
    // The DAG-PB codec writes sorted PBLinks before Data. Tsize includes descendants.
    for (const name of [...entries.keys()].sort((a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b)))) {
      const item = entries.get(name)
      const {cid,size} = item instanceof Map ? directory(item) : item
      total += size
      links.push(field(0x12,join(field(0x0a,cid),field(0x12,Buffer.from(name)),
        Buffer.from([0x18]),varint(size))))
    }
    const dir = block(join(...links,field(0x0a,Buffer.from([8,1]))),0x70)
    dir.size += total
    blocks.set(base32(dir.cid),dir)
    return dir
  }
  const root = directory(tree)
  // Canonical DAG-CBOR header {roots:[tag 42(0x00 || CID)],version:1}.
  const header = join(Buffer.from('a265726f6f747381d82a582500','hex'),root.cid,
    Buffer.from('6776657273696f6e01','hex'))
  const chunks = [frame(header)]
  for (const {cid,bytes} of [...blocks.values()].reverse()) {
    chunks.push(varint(cid.length + bytes.length),cid,bytes)
  }
  return {root:base32(root.cid),car:Buffer.concat(chunks)}
}
