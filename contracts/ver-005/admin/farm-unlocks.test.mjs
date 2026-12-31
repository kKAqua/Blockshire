import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkFarmUnlock,readFarmUnlocks,verifyFarmUnlock,grantChoices} from './farm-unlocks.mjs'

const player='0x'+'a'.repeat(40),admin='0x'+'b'.repeat(40),large=2n**200n+1n
const args=[player,String(large),1,0,2,9]
function mock(ids=[large,0n]) {
  const checkBlock=at=>assert.equal(at.blockTag,77)
  return {
    Farms:{
      runner:{getBlockNumber:async()=>77},
      tokensOf:async (wallet,at)=>{checkBlock(at);assert.equal(wallet,player);return ids},
      balanceOf:async (wallet,at)=>{checkBlock(at);assert.equal(wallet,player);return BigInt(ids.length)},
      ownerOf:async (id,at)=>{checkBlock(at);return player},
      designOf:async (id,at)=>{checkBlock(at);return id==='0'?0n:1n},
    },
    Homestead:{propertyInfo:async (kind,design,at)=>{checkBlock(at);assert.equal(kind,2);return [2n,1n,design+1n]}},
    Workshop:{expansionOf:async (id,at)=>{checkBlock(at);return id==='0'?[1n,0n]:[2n,2n]}},
    FarmBalance:{feederOn:async (id,slot,at)=>{checkBlock(at);return slot===0}},
    Habitat:{repairedFarm:async (id,at)=>{checkBlock(at);return id==='0'}},
  }
}

test('one snapshot covers full NFT IDs, region-specific repairs and per-pen equipment',async()=>{
  const [plain,coast]=await readFarmUnlocks(mock(),player)
  assert.deepEqual(plain,{id:'0',plots:1,pens:0,region:1,feeders:[],repaired:true})
  assert.deepEqual(coast,{id:String(large),plots:2,pens:2,region:2,feeders:[true,false],repaired:false})
  assert.deepEqual(grantChoices(plain).map(i=>i.kind),[1,2,4])
  assert.deepEqual(grantChoices(coast).map(i=>i.current),[2,2,1,0,0])
  assert.match(grantChoices(coast).at(-1).label,/修船/)
  assert.match(grantChoices({...plain,region:3}).at(-1).label,/雪山修桥/)
  assert.deepEqual(await readFarmUnlocks(mock([]),player),[])
  await assert.rejects(readFarmUnlocks(mock([0n,0n]),player),/清单/)
  const c=mock()
  c.Farms.balanceOf=async()=>3n
  await assert.rejects(readFarmUnlocks(c,player),/清单/)
  c.Farms.balanceOf=async()=>2n
  c.Farms.ownerOf=async()=>admin
  await assert.rejects(readFarmUnlocks(c,player),/持有人/)
  c.Farms.ownerOf=async()=>player
  c.Workshop.expansionOf=async()=>[10n,0n]
  await assert.rejects(readFarmUnlocks(c,player),/状态/)
})

test('review and send reject invalid totals, unknown items, stale ownership and paid upgrades',async()=>{
  const c=mock()
  await checkFarmUnlock(c,[player,'0',1,0,1,3])
  for(const valid of [[1,0,2,9],[2,0,2,3],[3,1,0,1],[4,0,0,1]])
    await checkFarmUnlock(c,[player,String(large),...valid])
  for(const invalid of [[1,0,2,2],[1,0,2,1],[1,0,0,1],[1,0,2,10],[1,0,2,3.5],[1,0,2,'9'],[2,0,2,4],
    [1,1,2,3],[3,0,0,1],[3,2,0,1],[3,1,0,2],[4,1,0,1],[4,0,0,2],[5,0,0,1]])
    await assert.rejects(checkFarmUnlock(c,[player,String(large),...invalid]))
  for(const id of ['-1','01',String(2n**256n),0,Number(large)])
    await assert.rejects(checkFarmUnlock(c,[player,id,1,0,2,9]))
  await assert.rejects(checkFarmUnlock(c,[player,'0',4,0,0,1]),/已变化/)
  c.Farms.ownerOf=async()=>admin
  await assert.rejects(checkFarmUnlock(c,args),/已变化/)
})

test('confirmation matches signer, player, token, upgrade, slot and both totals in the same transaction',async()=>{
  const c=mock(),grant=[admin,...args]
  const event={contract:'Homestead',event:'UnlockGranted',tx:'tx',grant}
  const verify=(history=[event])=>verifyFarmUnlock(c,{block:77,account:admin,history},'tx',args)
  await assert.rejects(verify(),/进度/)
  c.Workshop.expansionOf=async()=>[9n,0n]
  assert.match(await verify(),/农田已解锁至 9/)
  for(const history of [[],[event,event],[{...event,tx:'other'}],[{...event,contract:'Workshop'}]])
    await assert.rejects(verify(history),/事件/)
  for(const [i,value] of [player,admin,'1',2,1,1,7].entries())
    await assert.rejects(verify([{...event,grant:grant.with(i,value)}]),/事件/)
  c.Farms.ownerOf=async()=>admin
  assert.match(await verify(),/持有人已变更/)
})
