import test from 'node:test'
import assert from 'node:assert/strict'
import {vendors, validateManifest, operation, readBoard} from './player.mjs'
import { publicActions } from '../scripts/deploy-core.mjs'

const nameList = ['USDC','EstateFactory','FarmSupport','BalanceFactory','FarmBalance','RoundFactory','WorkshopFactory','RoundPolicy','NpcBoard','Workshop','Genesis','Items','Farm']
const addresses = Object.fromEntries(nameList.map((name,i)=>[name, '0x'+String(i+1).padStart(40,'0')]))
addresses.USDC='0x036CbD53842c5426634e7929541eC2318f3dCF7e'
const abi = Object.fromEntries(nameList.map(name=>[name,[]]))

test('player manifest rejects unknown chains, incomplete wiring and duplicate addresses',()=>{
  const m = {schema:1,profile:'sepolia',chainId:84532,speed:1,tag:'ver-004-rc7',addresses,codeHashes:{},
    receipts:publicActions.map((action,i)=>({action,hash:'0x'+(i+1).toString(16)}))}
  validateManifest(m,abi)
  const local={...addresses,USDC:'0x'+'7'.repeat(40)}
  validateManifest({...m,profile:'local',chainId:31337,addresses:local,receipts:[{action:'Wrapper',hash:'0xff'},...m.receipts]},abi)
  assert.throws(()=>validateManifest({...m,addresses:{...m.addresses,FarmSupport:undefined}},abi))
  assert.throws(()=>validateManifest({...m,receipts:m.receipts.slice().reverse()},abi))
  assert.throws(()=>validateManifest({...m,addresses:local},abi))
  assert.throws(()=>validateManifest({...m,receipts:[...m.receipts,{}]},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-004-rc1'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-004-rc2'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-004-rc3'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-004-rc4'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-004-rc5'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-003-rc1'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-003-rc2'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-003-rc3'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-003-rc4'},abi))
  assert.throws(()=>validateManifest({...m,tag:'ver-003-rc5'},abi))
  assert.throws(()=>validateManifest({...m,chainId:1},abi))
  assert.throws(()=>validateManifest({...m,profile:'local'},abi))
  assert.throws(()=>validateManifest({...m,receipts:[]},abi))
  assert.throws(()=>validateManifest({...m,addresses:{...addresses,Workshop:addresses.Genesis}},abi))
  assert.throws(()=>validateManifest({...m,addresses:{...addresses,Other:addresses.Genesis}},abi))
})

test('the tool selector filters inactive vendors and checks category and buy action',()=>{
  const seller={id:7n,enabled:true,categories:2048n,actions:1n}
  const all=[seller,{...seller,id:8n,enabled:false},{...seller,id:9n,actions:6n}]
  assert.deepEqual(vendors(all,7002),[seller])
  assert.deepEqual(vendors(all,7003),[])
  const workshop = {...seller,categories:0xff00n}
  for (const id of [7002,7003,7004,7005,7006]) assert.deepEqual(vendors([workshop],id),[workshop])
  assert.deepEqual(vendors([{...seller,categories:1<<13}],7005),[])
  assert.throws(()=>vendors(all,7000))
  assert.deepEqual(vendors([{...seller,categories:0x7f00}],7006),[])
  assert.deepEqual(vendors([{...seller,categories:0x8000}],7006).map(n=>n.id),[seller.id])
  assert.throws(()=>vendors(all,7007))
})

test('transactions pin the job day, exact approval, tool provider, price and quote version',()=>{
  const t = {id:7002,price:1500000000000000000n,version:17n}
  assert.deepEqual(operation('accept',{npcId:2n,day:0n,units:1n,reward:12n}),{target:'NpcBoard',method:'acceptAtTerms',args:[2n,0n,1n,12n]})
  assert.deepEqual(operation('deliver',{npcId:2n,day:45n}).args,[2n,45n])
  assert.deepEqual(operation('claim',t,4n).args,[4n,7002])
  assert.deepEqual(operation('approve',t,4n,addresses),{target:'Seed',method:'approve',args:[addresses.Workshop,t.price]})
  assert.deepEqual(operation('buy',t,4n),{target:'Workshop',method:'buyToolAt',args:[4n,7002,t.price,17n]})
  const sickle={...t,id:7006,price:20n*10n**18n}
  assert.deepEqual(operation('claim',sickle,2n).args,[2n,7006])
  assert.deepEqual(operation('buy',sickle,2n).args,[2n,7006,sickle.price,17n])
  assert.throws(()=>operation('transfer',t,4n))
  assert.throws(()=>operation('approve',{...t,price:0n},4n,addresses))
  assert.throws(()=>operation('buy',{...t,id:7000},4n))
})

test('removed providers disappear from offers while accepted tasks and live holdings remain visible',async()=>{
  const job = {npcId:1n,kind:0n,day:5n,expiresDay:12n,item:4000n,units:3n,reward:15n,asset:addresses.Farm}
  const old = {...job,npcId:2n,kind:1n,day:3n,progress:2n,item:0n,lastWaterDay:4n}
  const c={
    NpcBoard:{
      currentDay:()=>5n,npcCount:()=>2n,activeTasks:()=>[old,job],
      npcs:id=>id===1n?['Resident','',0n,0n,true]:['','',0n,0n,false],
      dailyTask:id=>{assert.equal(id,1n);return job},accepted:()=>true,
      availability:()=>({globalAvailable:23n,walletAvailable:9n}),
    },
    Genesis:{active:()=>true},Homestead:{canPlay:()=>true},
    Seed:{balanceOf:()=>10n,allowance:()=>7n},RoundPolicy:{paused:i=>i===5,speed:()=>4n},
    Farm:{balanceOf:()=>8n},Items:{balanceOf:()=>1n},
    FarmBalance:{actionWear:()=>2n},TalentLogic:{durability:()=>110n},
    Workshop:{wear:()=>10000n,usesLeft:()=>2n,claimed:()=>true},
    OfficialStore:{quote:()=>[0,11,{sale:7n,version:4n}]},
  }
  const rpc={send:()=>9n,getBlock:()=>({hash:'a'})}
  const state=await readBoard(c,addresses,'player',rpc)
  assert.equal(state.offers.length,1)
  assert.equal(state.offers[0].taken,true)
  assert.equal(state.jobs,true)
  assert.equal(state.speed,4n)
  assert.equal(state.available,9n)
  assert.deepEqual(state.tasks.map(t=>t.progress),[2n,8n])
  c.MonetaryPolicy={}
  job.progress=1n
  assert.deepEqual((await readBoard(c,addresses,'player',rpc)).tasks.map(t=>t.progress),[2n,1n])
  assert.deepEqual(state.tools.map(t=>t.id),[7002,7003,7004,7005,7006])
  assert.equal(state.tools[0].version,4n)
  assert.equal(state.tools[0].max,110n)
  assert.equal(state.tools[0].points,2n)
  let header=0
  await assert.rejects(readBoard(c,addresses,'player',{...rpc,getBlock:()=>({hash:++header})}),/chain changed/)
})
