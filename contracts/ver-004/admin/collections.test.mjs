import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getCreateAddress,keccak256,Interface,ZeroAddress} from 'ethers'
import {verifyBoutiques,boutiqueFor,indexEvents} from './chain.mjs'
import {shopItems} from '../../../frontend/ver-004/game/boutique-catalog.mjs'
import {basics,isBound} from '../../../frontend/ver-004/game/furniture.mjs'
import {outfits,headwear} from '../../../tools/toolbox/studio/wardrobe-catalog.mjs'

const address=n=>'0x'+n.toString(16).padStart(40,'0')
const pool=address(1)
const roots={WishingPool:pool,Genesis:address(2),GenesisCharacters:address(3),Houses:address(4)}
const apparel=getCreateAddress({from:pool,nonce:1}),furniture=address(5)
const addresses={Apparel:apparel,Furniture:furniture}
const provider={
  getBlockNumber:async()=>70,
  getCode:async(addr,block)=>{
    assert.equal(block,70)
    return addr===apparel?'0x1111':addr===furniture?'0x2222':'0x'
  }
}
const data={apparel:{abi:[],codeHash:keccak256('0x1111')},furniture:{abi:[],codeHash:keccak256('0x2222')}}
const pin=v=>async at=>{assert.deepEqual(at,{blockTag:70});return v}
const setup=()=>({
  Genesis:{wishingPool:pin(pool)},GenesisCharacters:{wardrobe:pin(apparel)},Houses:{furniture:pin(furniture)},
  WishingPool:{wardrobe:pin(apparel),furniture:pin(furniture)}
})
class Reader{
  constructor(target){
    this.target=target
    this.game=pin(roots.Genesis)
    if(target===apparel)this.characters=pin(roots.GenesisCharacters)
    if(target===furniture)this.houses=pin(roots.Houses)
  }
}
test('pool-created Apparel and separately deployed Furniture match their parents at one pinned block',async()=>{
  const linked=await verifyBoutiques(setup(),roots,data,provider,Reader)
  assert.equal(linked.Apparel.target,apparel)
  assert.equal(linked.Furniture.target,furniture)
  const broken=setup()
  broken.Houses.furniture=pin(apparel)
  await assert.rejects(verifyBoutiques(broken,roots,data,provider,Reader),/绑定/)
  await assert.rejects(verifyBoutiques(setup(),roots,{...data,furniture:data.apparel},provider,Reader),/版本/)
  await assert.rejects(verifyBoutiques(setup(),{...roots,Other:furniture},data,provider,Reader),/shared/)
  const wrong=setup()
  wrong.GenesisCharacters.wardrobe=wrong.WishingPool.wardrobe=pin(address(10))
  await assert.rejects(verifyBoutiques(wrong,roots,data,provider,Reader),/地址/)
  const empty=setup()
  empty.Houses.furniture=empty.WishingPool.furniture=pin(ZeroAddress)
  await assert.rejects(verifyBoutiques(empty,roots,data,provider,Reader),/地址/)
  for(const field of ['houses','game']){
    class WrongFurniture extends Reader{
      constructor(target){super(target);if(target===furniture)this[field]=pin(address(11))}
    }
    await assert.rejects(verifyBoutiques(setup(),roots,data,provider,WrongFurniture),/版本/)
  }
  await assert.rejects(verifyBoutiques({...setup(),...linked},{...roots,Apparel:apparel,Furniture:apparel},data,provider,Reader),/地址/)
})
test('the two admin catalogs resolve all live shop IDs and their bound house bundles',()=>{
  const goods=shopItems(outfits,headwear)
  assert.equal(goods.filter(i=>i.collection==='Apparel').length,16)
  assert.equal(goods.filter(i=>i.collection==='Furniture').length,64)
  for(const item of goods)assert.equal(item.collection,boutiqueFor(item.id))
  for(const id of [0,12,100,106,1000,1256,-1,1.5,'101'])assert.equal(boutiqueFor(id),null)
  for(const [design,bed] of [1001,1017,1033].entries()){
    const pieces=basics(design)
    assert.ok(pieces.every(isBound))
    assert.deepEqual(pieces.map(word=>goods.find(g=>g.id===1000+(word&255))?.id),[bed,1002])
  }
})
test('mint accounting credits initial bundles once, ignores resale and rejects cross-collection inventory',()=>{
  const abi=new Interface([
    'event TransferSingle(address indexed operator,address indexed from,address indexed to,uint256 id,uint256 quantity)',
    'event TransferBatch(address indexed operator,address indexed from,address indexed to,uint256[] ids,uint256[] quantities)'
  ])
  const c={Apparel:{interface:abi},Furniture:{interface:abi}}
  const log=(contract,id,from=ZeroAddress)=>({
    address:addresses[contract],blockNumber:70,transactionHash:'x',
    ...abi.encodeEventLog(Array.isArray(id)?'TransferBatch':'TransferSingle',
      [address(6),from,address(7),id,Array.isArray(id)?id.map(()=>1):2])
  })
  const s={rows:[],race:[],history:[]}
  indexEvents(s,[log('Apparel',[1,103]),log('Furniture',[1017,1002]),log('Furniture',1002),
    log('Furniture',[1017,1002],address(8))],c,addresses)
  assert.deepEqual(s.boutiqueIssued,{Apparel:{1:'1',103:'1'},Furniture:{1017:'1',1002:'3'}})
  assert.equal(s.history.length,5)
  assert.throws(()=>indexEvents(s,[log('Furniture',103)],c,addresses),/不匹配/)
})
