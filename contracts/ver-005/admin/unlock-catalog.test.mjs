import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routeKeys,parsePrice,formatPrice,unlockHash,bindUnlocks,pageSize,readUnlockPage} from './unlock-catalog.mjs'
import {publishUnlocks,previewRoute} from './unlock-preview.mjs'

test('SEED precision survives the wallet and the public toolbox record',()=>{
  for(const wei of [0n,1n,10n**18n,10n**19n+123n,2n**128n-1n])
    assert.equal(parsePrice(formatPrice(wei)),wei)
  for(const invalid of ['-1','+1','1e2','0.0000000000000000001',formatPrice(2n**128n),'',' 2',0])
    assert.throws(()=>parsePrice(invalid))
})

test('only bind the catalog registered by this home with the audited runtime',async()=>{
  const address='0x'+'4'.repeat(40),at={blockTag:5}
  let source='home'
  const c={Homestead:{target:source,runner:{getCode:async(addr,height)=>{
    assert.equal(addr,address)
    assert.equal(height,5)
    return '0x1234'
  }},unlockCatalog:async snapshot=>{assert.equal(snapshot,at);return address}}}
  class Contract{constructor(target){this.target=target}async home(){return source}}
  assert.equal((await bindUnlocks(c,at,Contract,()=>unlockHash)).target,address)
  await assert.rejects(bindUnlocks(c,at,Contract,()=>''),/round/)
  source='different'
  await assert.rejects(bindUnlocks(c,at,Contract,()=>unlockHash),/round/)
  c.Homestead.unlockCatalog=async()=>'0x'+'0'.repeat(40)
  assert.equal(await bindUnlocks(c,at,Contract,()=>unlockHash),null)
})

function fixture(){
  let saved
  const at={blockTag:582}
  const bridge={writable:true,version:()=>7,read:(topic,key)=>{
    assert.equal(topic,'unlocks')
    assert.equal(key,'ver-005-dev')
    return saved
  },saveUnlocks:async(value,rev)=>{assert.equal(rev,7);saved=value}}
  const book={target:'0x'+'a'.repeat(40),runner:{getBlock:async()=>({hash:'0xab'})},
    count:async()=>BigInt(pageSize+1),get:async(id,snapshot)=>{
      assert.equal(snapshot,at)
      return {id:BigInt(id),key:routeKeys[id-1]||'entry-'+id,kind:0n,scope:1n,
        title:'Entrance '+id,revision:2n,open:id!==3,prerequisite:0n,
        price:id===2?0n:1234500000000000000n,privateData:'must not copy'}
    }}
  return {bridge,book,at,snapshot:()=>saved}
}

test('toolbox publishes a full pinned catalog without wallet or permission data',async()=>{
  const {bridge,book,at,snapshot}=fixture()
  assert.equal(previewRoute(2,bridge),null)
  const count=await publishUnlocks(book,at,()=>true,bridge)
  assert.equal(count,pageSize+1)
  assert.equal(snapshot().rows.at(-1).id,count)
  assert.equal(previewRoute(1,bridge).price,'1.2345')
  assert.equal(previewRoute(2,bridge).price,'0')
  assert.equal(previewRoute(3,bridge).open,false)
  assert.equal(previewRoute(4,bridge),null)
  assert(!JSON.stringify(snapshot()).includes('privateData'))
  await assert.rejects(readUnlockPage(book,2,at))
  await assert.rejects(publishUnlocks(book,{blockTag:581},()=>true,bridge))
})

test('failed pages, stale sessions and changing blocks never publish partial terms',async()=>{
  const {bridge,book,at,snapshot}=fixture()
  await assert.rejects(publishUnlocks(book,at,()=>false,bridge))
  let height=1
  book.runner.getBlock=async()=>({hash:height++})
  await assert.rejects(publishUnlocks(book,at,()=>true,bridge))
  book.get=async()=>({id:1n,key:'wrong-route',revision:1n})
  await assert.rejects(publishUnlocks(book,at,()=>true,bridge))
  assert.equal(snapshot(),undefined)
})
