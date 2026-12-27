import assert from 'node:assert/strict'
import test from 'node:test'
import {createRequire} from 'node:module'
import {abi,parseTarget,lockState,snapshot,reader} from './snapshot.mjs'

const ethers = process.env.BS005_TEST_PACKAGE ?
  createRequire(process.env.BS005_TEST_PACKAGE)('ethers') : await import('../ethers.min.js')
const {digest:calculate} = reader(ethers)
const addr = c => '0x'+c.repeat(40)
const [collection,source,game,owner] = ['1','2','3','4'].map(addr)
// Independently packed 32-byte words, including the layout array offset.
const digest = '0x9ff575bbfe2e3094c73fbe024c48d14535b4ae47449b307271102a1eccbd5e0a'
const hatDigest = '0xc1402cfbb36aed6fa62482e1f8bda942e11af6ecb62fb6b09025040720074822'
const outfitDigest = '0xbba9ee8956f5885a62de3ac60b1625e0f950241f1d5a95cf5b7984c7d661082f'
const zero = '0x'+'00'.repeat(32)
const id = 2n**99n+2n
const query = '?chain=84532&collection='+collection+'&id='+id+'&kind=house&source='+source
const house = parseTarget(query)
const character = parseTarget(query.replace('house','character'))
const block = {hash:digest,number:'0x29',timestamp:'0x64'}
const svg = 'data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#ffffff"/><path fill="#000000" d="M0 0H32V32H0Z"/></svg>')
const fake = (overrides={}) => ({
  digest:calculate,
  chain:async () => '0x14a34',
  block:async tag => {assert.ok(['latest',block.number].includes(tag)); return block},
  call:async (to,fn,args,at) => {
    assert.equal(at,block.number)
    const methods = {
      [collection]:{ownerOf:owner,wardrobe:source,furniture:source,reader:game,supportsInterface:true},
      [source]:{game,characters:collection,houses:collection,supportsInterface:true,
        layout:[3n,[2594418209n,3734226434n,2594418209n]],
        look:[0n,2n,6n,0xd4f6ffn,3n,false,true],salePortrait:svg,
        saleDigest:digest,saleLock:[digest,220n]},
      [game]:{characters:collection,houses:collection}
    }
    if (fn === 'supportsInterface') assert.deepEqual(args,[to===collection?'0x80ac58cd':'0xd9b67a26'])
    else if (args.length) assert.deepEqual(args,[id])
    assert.ok(Object.hasOwn(methods[to],fn))
    return overrides[fn] ?? methods[to][fn]
  }
})

test('exact chain and full uint256 ID, including zero, with no ambiguous target',() => {
  assert.equal(house.id,id)
  assert.equal(parseTarget(query.replace(String(id),'0')).id,0n)
  for (const bad of ['01','1.5','-1','0x32',String(2n**256n),'1&kind=character'])
    assert.throws(() => parseTarget(query.replace(String(id),bad)))
  for (const bad of [query.replace('84532','1'),query.replace('house','farm'),
    query.replace(collection,addr('0')),query.replace(source,collection),query.replace(source,'0xabc')])
    assert.throws(() => parseTarget(bad))
  assert.ok(abi.every(row => row.includes(' view returns')))
})

test('house rejects loose copies and preserves placement order, duplicates and the full identifier',async () => {
  const data = await snapshot(house,fake())
  assert.deepEqual(data.words,[2594418209,3734226434,2594418209])
  await assert.rejects(snapshot(house,fake({layout:[3n,[2594418209n,100n]]})),/inconsistent/)
  assert.equal(data.block,41n)
  assert.equal(data.design,2)
  assert.equal(data.id,id)
  assert.deepEqual((await snapshot(house,fake({layout:[0n,[]],saleDigest:zero,saleLock:[zero,0n]}))).words,[])
})

test('sale portrait is the only image allowed and apparel uses only bound slots',async () => {
  const data = await snapshot(character,fake({saleDigest:hatDigest,saleLock:[hatDigest,220n]}))
  assert.equal(data.portrait,svg)
  assert.deepEqual(data.items,[{id:102,type:'Headwear',name:'Snowflake'}])
  assert.ok(!Object.hasOwn(data,'look'))
  const look = [2n,0n,6n,4n,3n,true,false]
  assert.deepEqual((await snapshot(character,fake({look,saleDigest:outfitDigest,saleLock:[outfitDigest,220n]}))).items,[{id:2,type:'Outfit',name:'Overalls'}])
  for (const mismatch of [[2n,2n,6n,4n,3n,true,false],[0n,2n,6n,4n,3n,true,true]])
    await assert.rejects(snapshot(character,fake({look:mismatch})),/inconsistent/)
  await assert.rejects(snapshot(character,fake({salePortrait:'data:image/svg+xml;base64,'+btoa('<svg><foreignObject/></svg>')})))
  await assert.rejects(snapshot(character,fake({salePortrait:'https://example.invalid/x.png'})))
})

test('lock classification includes chain and local expiry and requires an exact digest match',async () => {
  const data = await snapshot(house,fake())
  assert.equal(lockState(data,219n),'Locked')
  assert.equal(lockState(data,220n),'Expired')
  assert.equal(lockState({...data,timestamp:220n},219n),'Expired')
  assert.equal(lockState({...data,digest:zero},110n),'Mismatch')
  assert.equal(lockState({...data,locked:zero,until:0n},110n),'Unlocked')
})

test('rejects wrong ownership endpoints, networks, changes of block hash and stale refreshes',async () => {
  for (const overrides of [{reader:owner},{ownerOf:addr('0')},{furniture:owner},{houses:owner},{supportsInterface:false}])
    await assert.rejects(snapshot(house,fake(overrides)),/do not match/)
  await assert.rejects(snapshot(character,fake({characters:owner})),/do not match/)
  await assert.rejects(snapshot(house,{...fake(),chain:async ()=>'0x1'}),/Base Sepolia/)
  await assert.rejects(snapshot(house,{...fake(),block:async tag => tag==='latest'?block:{...block,hash:zero}}),/changed/)
  await assert.rejects(snapshot(house,fake(),42n),/current block/)
})

test('sale digests use the exact ABI and order, and an empty outfit or layout has a zero digest',async () => {
  const look = [0n,0n,6n,0xd4f6ffn,3n,false,false]
  const empty = await snapshot(character,fake({look,saleDigest:zero,saleLock:[zero,0n]}))
  assert.deepEqual(empty.items,[])
  assert.equal(empty.digest,zero)
  await assert.rejects(snapshot(character,fake()),/sale digest/)
  await assert.rejects(snapshot(house,fake({layout:[3n,[3734226434n,2594418209n,2594418209n]]})),/sale digest/)
  const codec = new ethers.Interface(abi)
  const [decoded] = codec.decodeFunctionResult('look',codec.encodeFunctionResult('look',[
    [0n,2n,6n,0xd4f6ffn,3n,false,true]]))
  assert.equal(calculate('character',source,id,decoded),hatDigest)
  assert.notEqual(calculate('character',source,id+1n,decoded),hatDigest)
})
