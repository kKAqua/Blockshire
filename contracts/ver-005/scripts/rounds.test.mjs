import {talentProfile,withTalents} from './talents.mjs'
import {issuanceState,planNextSeries,readGeneration} from './generations.mjs'
import { storePlan } from './store-plan.mjs'
import { kitData } from './browser-kit.mjs'
import { runExtensions, extraGas } from './public/extension.mjs'
import {session,unpack,guardedWallet,actions,remainingGas,supportsAtomic,submitBatch,batchHash} from './browser/wallet.mjs'
import {physicalRoles,checkRoleLayout,releaseTag,previousTags,checkReleaseInterface,disposalQuote,genesisInput,wrapper,circleUSDC,roundSpeed,checkSpeed,fundingPlan,fundIndex,verifyEffect,creationGasLimit,estimateCreation,atomicGroups,validateGroups} from './deploy-core.mjs'
import { prepare, demoBudget, alignClearMaturity, advanceTicks } from './prepare.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { AbiCoder, Contract, ContractFactory, Interface, JsonRpcProvider, parseEther } from 'ethers'
import { deployRound, selectRound, directory, json, network } from './rounds.mjs'

const priceCall=(token=circleUSDC,price=1_000_000n)=>new Interface(['function setPrice(address,uint256)'])
  .encodeFunctionData('setPrice',[token,price])
// Local faucet methods never enter the Base Sepolia ABI bundle.
const localDollar=(address,signer)=>new Contract(address,json('out/TestDollar.sol/TestDollar.json').abi,signer)
const installUSDC=async(provider,name='RehearsalUSDC',address=circleUSDC)=>{
  assert.match(await provider.send('web3_clientVersion',[]),/anvil/i)
  const artifact=json('out/RehearsalUSDC.sol/'+name+'.json')
  await provider.send('anvil_setCode',[address,artifact.deployedBytecode.object])
  return new Contract(address,artifact.abi,await provider.getSigner(0))
}

test('role aliases never merge unrelated contracts, old vaults or NFT collections',()=>{
  const keys=['GenesisPlan','Seed','TriggerRegistry','MintController','RoundPolicy','Marketplace','NpcBoard',
    'ItemVault','FarmVault','HouseVault','PetVault','CharacterVault','Houses','Farms','OfficialStore']
  const before=Object.fromEntries(keys.map((k,i)=>[k,'0x'+(i+1).toString(16).padStart(40,'0')]))
  const old=Object.fromEntries(keys.map(k=>[k,[]]))
  assert.deepEqual(checkRoleLayout(before,old),keys)
  const shared={...before,GenesisPlan:before.Seed,RoundPolicy:before.Marketplace,TriggerRegistry:before.MintController}
  for (const name of keys.filter(n=>n.endsWith('Vault')))shared[name]=before.CharacterVault
  const entry=name=>[{type:'function',name}]
  const current={...old,Seed:entry('prepare'),Marketplace:entry('setSpeed'),MintController:entry('passes')}
  const roles=checkRoleLayout(shared,current)
  assert.deepEqual(roles,['Seed','MintController','Marketplace','NpcBoard','CharacterVault','Houses','Farms','OfficialStore'])
  assert.throws(()=>checkRoleLayout(shared,old),/layout mismatch/)
  assert.throws(()=>checkRoleLayout(before,current),/layout mismatch/)
  for(const change of [{Houses:shared.Farms},{NpcBoard:shared.RoundPolicy},{HouseVault:before.HouseVault},
    {OfficialStore:shared.CharacterVault},{ItemVault:'0x'+'00'.repeat(20)}]){
    assert.throws(()=>physicalRoles({...shared,...change}))
  }
})

test('deployment speed, budget and transaction order use the same rules in both kits', () => {
  assert.equal(roundSpeed(),1)
  for (const speed of [1,10,100]) {
    assert.equal(roundSpeed(String(speed)),speed)
    checkSpeed({speed})
    checkSpeed({tag:releaseTag,profile:'local',speed})
    if(speed!==1) {
      assert.throws(()=>checkSpeed({tag:releaseTag,profile:'sepolia',speed}),/1×/)
      assert.throws(()=>kitData(releaseTag,'0x0000000000000000000000000000000000000001',{},speed),/1×/)
    }
  }
  for (const bad of [0,2,50,'','01','1e2','100x',null,true,[]]) {
    assert.throws(()=>roundSpeed(bad),/BLOCKSHIRE_SPEED/)
  }
  assert.throws(()=>checkSpeed({}),/missing round speed/)
  assert.throws(()=>checkSpeed({speed:'10'}),/round speed/)
  assert.equal(actions.length,22)
  assert.deepEqual(actions.slice(0,5),['EstateFactory','FarmSupport','BalanceFactory','RoundFactory','RoundRandomness'])
  assert.equal(fundIndex,20)
  assert.deepEqual(actions.slice(16),['configureRound','MonetaryPolicy','bindMonetary','initializeMarket','fund','open USDC'])
  assert.deepEqual(atomicGroups[3],['fund','open USDC'])
  assert.equal(circleUSDC.toLowerCase(),'0x036cbd53842c5426634e7929541ec2318f3dcf7e')
  assert.throws(()=>fundingPlan(0n,0n),/positive/)
  assert.throws(()=>fundingPlan(5n,6n),/sufficient/)
  assert.deepEqual(fundingPlan(100n,10n),{minimum:390n,covered:10n,shortfall:290n})
  assert.deepEqual(fundingPlan(390n,10n),{minimum:390n,covered:39n,shortfall:0n})
})

test('the crop schema must match the deployment ABI before computing the plan digest',()=>{
  const legacy=json('../../deployments/84532/qa-002/manifest.json')
  const original=json('../../deployments/84532/qa-002/abi.json').GenesisPlan
  const candidate=json('out/GenesisPlan.sol/GenesisPlan.json').abi
  const plan=json('config/genesis.dashboard.json')
  assert.equal(genesisInput(original,legacy.genesis).genesisDigest,legacy.genesisDigest)
  assert.match(genesisInput(candidate,plan).genesisDigest,/^0x[0-9a-f]{64}$/)
  assert.throws(()=>genesisInput(candidate,legacy.genesis),/Crop configuration/)
  assert.throws(()=>genesisInput(original,plan),/Crop configuration/)
  const small={...plan,can:{...plan.can,uses:2}}
  assert.throws(()=>genesisInput(candidate,small,releaseTag),/水壶容量/)
  const long=structuredClone(plan)
  long.breeds[0].blocks=8999
  long.breeds[0].highlands=10
  genesisInput(candidate,long,releaseTag)
  long.breeds[0].blocks=9000
  assert.throws(()=>genesisInput(candidate,long,releaseTag),/饥饿/)
  long.breeds[0].blocks=8181
  long.breeds[0].coast=11
  assert.throws(()=>genesisInput(candidate,long,releaseTag),/饥饿/)
  assert.doesNotThrow(()=>genesisInput(candidate,small,'ver-003-rc3'))
  plan.crops[15].waterDays=3
  assert.throws(()=>genesisInput(candidate,plan),/Crop configuration/)
})

test('creation gas padding respects the transaction cap and recovery excludes confirmed gas', () => {
  assert.equal(creationGasLimit(1_000_001n),1_120_002n)
  assert.equal(creationGasLimit(15_100_000n),16_777_216n)
  assert.equal(creationGasLimit(16_777_216n),16_777_216n)
  assert.throws(()=>creationGasLimit(16_777_217n),/estimate/)
  assert.throws(()=>creationGasLimit(0n),/estimate/)
  assert.equal(remainingGas(0),188_600_000n)
  for(let i=1;i<=actions.length;i++) assert.ok(remainingGas(i)<remainingGas(i-1))
  assert.equal(remainingGas(actions.length),0n)
})

test('local time travel advances timestamps, rounding inaccessible ticks up', async () => {
  for(const speed of [1,10,100]) {
    const calls=[]
    const provider={send:async (method,args)=>{
      calls.push([method,args])
      return {timestamp:'0x64'}
    }}
    await advanceTicks(provider,241n,speed)
    const seconds=Math.ceil(482/speed)
    assert.deepEqual(calls,[['eth_getBlockByNumber',['latest',false]],
      ['evm_setNextBlockTimestamp',['0x'+(100+seconds).toString(16)]],['evm_mine',[]]])
  }
})

test('finalization must create the engine and record its address',async()=>{
  const genesisDigest='0x'+'ab'.repeat(32)
  const abi=new Interface(['event Finalized(bytes32 indexed digest)'])
  const plan={target:'0x0000000000000000000000000000000000000001',interface:abi,finalized:async()=>true}
  const log=abi.encodeEventLog(abi.getEvent('Finalized'),[genesisDigest])
  const receipt={logs:[{...log,address:plan.target}]}
  const m={addresses:{},genesisDigest}
  const check=engine=>verifyEffect('finalizeGenesis',receipt,m,{plan,game:{engine:async()=>engine}})
  await assert.rejects(check('0x'+'0'.repeat(40)),/Missing game engine/)
  const deployed='0x0000000000000000000000000000000000000002'
  await check(deployed)
  assert.equal(m.addresses.GameEngine,deployed)
})

test('round configuration requires the correct event emitter and both on-chain links',async()=>{
  const addresses={Genesis:'0x0000000000000000000000000000000000000001',
    RoundPolicy:'0x0000000000000000000000000000000000000002',NpcBoard:'0x0000000000000000000000000000000000000003'}
  const abi=new Interface(['event RoundConfigured(address indexed policy,address indexed board)'])
  const game={target:addresses.Genesis,interface:abi,policy:async()=>addresses.RoundPolicy,npcBoard:async()=>addresses.NpcBoard}
  const event=abi.encodeEventLog(abi.getEvent('RoundConfigured'),[addresses.RoundPolicy,addresses.NpcBoard])
  const check=address=>verifyEffect('configureRound',{logs:[{...event,address}]},{addresses},{game})
  await check(addresses.Genesis)
  await assert.rejects(check(addresses.RoundPolicy),/RoundConfigured/)
  game.npcBoard=async()=>addresses.Genesis
  await assert.rejects(check(addresses.Genesis),/Wrong round binding/)
})

test('wallet guard restricts policy binding and the only native transfer to their expected steps',async()=>{
  const deployer='0x0000000000000000000000000000000000000001'
  const addresses={Genesis:'0x0000000000000000000000000000000000000002',
    RoundRandomness:'0x0000000000000000000000000000000000000003'}
  const m={deployer,addresses,receipts:actions.slice(0,actions.indexOf('configureRound')),budgetWei:'390'}
  const sent=[]
  const w=guardedWallet({request:async({method,params})=>{
    if(method==='eth_accounts') return [deployer]
    if(method==='eth_chainId') return '0x14a34'
    sent.push(params[0])
  }},m)
  const send=tx=>w.request({method:'eth_sendTransaction',params:[{from:deployer,...tx}]})
  await assert.rejects(send({to:addresses.RoundRandomness,data:'0x1234'}),/destination/)
  await assert.rejects(send({to:addresses.Genesis,data:'0x1234',value:1}),/transfer amount/)
  await send({to:addresses.Genesis,data:'0x1234'})
  m.receipts.push('configureRound','MonetaryPolicy')
  addresses.Seed='0x0000000000000000000000000000000000000004'
  addresses.MonetaryPolicy='0x0000000000000000000000000000000000000005'
  const bind=address=>new Interface(['function bindMonetary(address)']).encodeFunctionData('bindMonetary',[address])
  await assert.rejects(send({to:addresses.Seed,data:bind(addresses.Genesis)}),/monetary call/)
  await assert.rejects(send({to:addresses.Genesis,data:bind(addresses.MonetaryPolicy)}),/destination/)
  await send({to:addresses.Seed,data:bind(addresses.MonetaryPolicy)})
  m.receipts.push('bindMonetary')
  const init=new Interface(['function initialize()']).encodeFunctionData('initialize')
  await assert.rejects(send({to:addresses.MonetaryPolicy,data:init+'01'}),/monetary call/)
  await assert.rejects(send({to:addresses.MonetaryPolicy,data:init,value:1}),/transfer amount/)
  await send({to:addresses.MonetaryPolicy,data:init})
  m.receipts.push('initializeMarket')
  await assert.rejects(send({to:addresses.RoundRandomness,value:389}),/transfer amount/)
  await send({to:addresses.RoundRandomness,value:390})
  m.receipts.push('fund')
  const open=data=>send({to:addresses.Genesis,data})
  await assert.rejects(open(priceCall()),/USDC address/)
  addresses.USDC=circleUSDC
  await assert.rejects(open(priceCall(deployer)),/USDC call/)
  await assert.rejects(open(priceCall(circleUSDC,1n)),/USDC call/)
  await open(priceCall())
  assert.deepEqual(sent.map(tx=>tx.to),[addresses.Genesis,addresses.Seed,addresses.MonetaryPolicy,addresses.RoundRandomness,addresses.Genesis])
})

async function setup(t, rehearsal = false, accounts = 10) {
  const root = mkdtempSync(join(tmpdir(), 'bs-rounds-'))
  t.after(() => rmSync(root, {recursive: true, force: true}))
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server,'listening')
  const { port } = server.address()
  server.close()
  await once(server,'close')
  const node = spawn('anvil', ['--silent','--accounts',String(accounts),...(rehearsal ? [] : ['--hardfork','cancun']),'--host','127.0.0.1','--port', String(port), '--chain-id',rehearsal ? '84532' : '31337'])
  node.stderr.pipe(process.stderr)
  let failed
  node.on('error', err => { failed = err })
  const url = 'http://127.0.0.1:' + port
  t.after(() => node.kill())
  for (let i = 0; i < 100; ++i) {
    if (failed) throw failed
    if (node.exitCode !== null) throw Error('Anvil startup failed')
    try {
      const r = await fetch(url, {method:'POST', headers:{'content-type':'application/json'},
        body: JSON.stringify({jsonrpc:'2.0',method:'eth_chainId',params:[],id:1})})
      if ((await r.json()).result === (rehearsal ? '0x14a34' : '0x7a69')) {
        const provider = new JsonRpcProvider(url, undefined, {batchMaxCount:1, cacheTimeout:-1, pollingInterval:40})
        t.after(() => provider.destroy())
        // A wall-clock second between estimateGas and mining can advance
        // trough drain, changing the work needed to fill a pen or sell an
        // animal. Local gameplay tests advance time explicitly via the EVM.
        if (!rehearsal) await provider.send('anvil_setBlockTimestampInterval',[0])
        return {provider, root}
      }
    } catch {}
    await delay(40)
  }
  throw Error('Anvil did not start')
}

test('two full deployments, same wallet, old pending request, rewards and crop isolated', {timeout:900000}, async t => {
  const {provider, root} = await setup(t)
  const admin = await provider.getSigner(0)
  const player = await provider.getSigner(1)
  const who = await player.getAddress()
  await assert.rejects(network(provider,'sepolia'), /Wrong chain/)
  assert.throws(() => directory('local','../path', root), /Invalid round/)
  const send = async promise => assert.equal((await (await promise).wait()).status, 1)
  async function fresh(tag) {
    const speed = tag==='ui-001' ? 1 : 100
    const m = await deployRound(admin, 'local', tag, {root,speed})
    const path = directory('local', tag, root)
    const abi = json(join(path.dir,'abi.json'))
    const a = m.addresses
    const c = Object.fromEntries(Object.keys(a).map(k =>
      [k,new Contract(a[k], abi[k], k==='Wrapper' ? admin : player)]))
    assert.equal(json(path.active).roundId, m.roundId)
    assert.equal(m.speed,speed)
    assert.equal(await c.RoundPolicy.speed(),BigInt(speed))
    assert.equal(await c.RoundRandomness.roundFactory(),a.RoundFactory)
    assert.equal(await c.RoundFactory.balanceFactory(),a.BalanceFactory)
    assert.equal(await c.BalanceFactory.support(),a.FarmSupport)
    const roster=new Contract(await c.Homestead.farmRoster(),[
      'function home() view returns(address)','function limits() view returns(uint8,uint8)'
    ],provider)
    assert.equal(await roster.home(),a.Homestead)
    assert.deepEqual([...(await roster.limits())],[3n,1n])
    assert.equal(await c.RoundPolicy.initialSpeed(),BigInt(speed))
    assert.equal(await c.RoundFactory.workshopFactory(),a.WorkshopFactory)
    assert.equal(await c.Genesis.policy(),a.RoundPolicy)
    assert.equal(await c.Genesis.npcBoard(),a.NpcBoard)
    assert.deepEqual(m.receipts.map(r=>r.action),['Wrapper',...actions])
    assert.equal(await c.Genesis.seatsLeft(),13n)
    assert.equal(await c.Homestead.engine(),a.GameEngine)
    assert.equal(await c.GameEngine.attributes(),a.AttributeRegistry)
    assert.equal(await c.AttributeRegistry.game(),a.Genesis)
    assert.equal(await c.Genesis.active(who),false)
    assert.equal(await c.Seed.balanceOf(who),0n)
    assert.equal(await c.Farm.balanceOf(who,4000),0n)
    assert.equal(await c.BalanceFactory.usdc(),a.USDC)
    assert.equal(await c.RoundFactory.usdc(),a.USDC)
    assert.equal(await c.Genesis.paymentTokens(0),a.USDC)
    assert.equal(await c.Genesis.paymentTokens(1),'0x'+'0'.repeat(40))
    assert.equal(await c.USDC.symbol(),'MockUSDC')
    assert.equal(await c.USDC.decimals(),6n)
    assert.notEqual(a.USDC,circleUSDC)
    await send(localDollar(a.USDC,player).faucet())
    const [price,version] = await c.Genesis.quotes(a.USDC)
    await send(c.USDC.approve(a.Genesis,price))
    await send(c.Genesis.activate(a.USDC,price,version))
    assert.equal(await c.USDC.balanceOf(a.Treasury),1000000n)
    assert.equal(await c.Seed.balanceOf(who),0n)
    if(tag==='ui-002')await send(c.Genesis.drawGenesisBundle(7))
    else await send(c.Genesis.requestDraw(0))
    assert.equal(await c.RoundRandomness.vrfId(a.Genesis,1),1n)
    t.diagnostic(tag + ' ' + m.receipts.length + ' deployment tx, gas ' +
      m.receipts.reduce((sum,r) => sum + BigInt(r.gas), 0n))
    return {m,c,path}
  }
  async function resolve(c,id,word,kind) {
    await send(c.Wrapper.answer(id,word, {gasLimit:2700000}))
    assert.equal((await c.RoundRandomness.requests(id)).state,3n)
    assert.equal(await c.Genesis.status(who,kind),4n)
  }
  const a = await fresh('ui-001')
  const snapshot = await provider.send('evm_snapshot',[])
  const b = await fresh('ui-002')
  await assert.rejects(b.c.Genesis.connect(admin).setPrice.staticCall(a.m.addresses.USDC,1_000_000n))
  assert.notEqual(a.m.roundId,b.m.roundId)
  for (const key of Object.keys(a.m.addresses)) assert.notEqual(a.m.addresses[key],b.m.addresses[key])
  for (let request=1;request<=3;request++){
    assert.equal(await b.c.Genesis.bundled(request),true)
    assert.equal(await b.c.RoundRandomness.vrfId(b.m.addresses.Genesis,request),BigInt(request))
  }
  await resolve(b.c,3,0,2)
  await resolve(b.c,1,12,0)
  assert.equal(await b.c.Homestead.canPlay(who),false)
  await resolve(b.c,2,95,1)
  assert.equal(await b.c.Homestead.canPlay(who),true)
  const starter=await b.c.Homestead.equipped(who)
  assert.deepEqual([starter.character,starter.house,starter.farm],[12n,2n,0n])
  assert.equal(await b.c.GenesisCharacters.ownerOf(12),who)
  assert.equal((await a.c.RoundRandomness.requests(1)).state,1n)
  await resolve(a.c,1,0,0)
  assert.equal(await a.c.GenesisCharacters.ownerOf(0),who)
  await send(a.c.Genesis.requestDraw(1))
  await resolve(a.c,2,95,1)
  assert.equal(await a.c.Houses.ownerOf(0),who)
  assert.equal(await a.c.Houses.designOf(0),2n)
  await send(a.c.Genesis.requestDraw(2))
  await resolve(a.c,3,0,2)
  assert.equal(await a.c.Farms.ownerOf(0),who)
  assert.equal((await a.c.Homestead.equipped(who)).hasFarm,false)
  await send(a.c.Homestead.equip(2,0))
  const equipped = await a.c.Homestead.equipped(who)
  assert.equal(equipped.hasFarm,true)
  assert.equal(equipped.farm,0n)
  assert.equal(equipped.hasHouse,false)
  assert.equal((await a.c.GenesisCharacters.traits(0)).bonusBps,500n)
  assert.equal((await a.c.Homestead.activeEffects(who)).growthBps,10000n)
  await send(a.c.Seed.approve(a.m.addresses.Homestead,parseEther('5')))
  await assert.rejects(a.c.Homestead.buy.staticCall(3000,1))
  await send(a.c.Homestead.equip(1,0))
  await send(a.c.Homestead.equip(0,0))
  assert.equal(await a.c.Seed.balanceOf(who),0n)
  assert.equal(await a.c.Farm.balanceOf(who,3000),0n)
  // Run the same crop twice, changing only the display file as a wallet would see it.
  const chars = a.m.addresses.GenesisCharacters
  const data = await a.c.GenesisCharacters.tokenURI(0)
  assert.ok(data.startsWith('data:application/json;base64,'))
  const display = JSON.parse(Buffer.from(data.split(',')[1],'base64').toString())
  const attr = (doc,key) => doc.attributes.find(x => x.trait_type === key)
  assert.equal(attr(display,'Generation').value,'Genesis')
  assert.equal(attr(display,'Generation ID').value,1)
  assert.equal(attr(display,'Token ID').value,'0')
  assert.equal(attr(display,'Design ID'),undefined)
  assert.equal(attr(display,'Bonus (bps)').value,500)
  await send(a.c.Genesis.connect(admin).setBaseURI(chars,'https://example.invalid/characters/'))
  const linked = JSON.parse(Buffer.from((await a.c.GenesisCharacters.tokenURI(0)).split(',')[1],'base64'))
  assert.equal(linked.external_url,'https://example.invalid/characters/0.json')
  assert.equal(linked.name,'Aqua')
  assert.equal(attr(linked,'Character Name').value,linked.name)
  assert.equal(attr(linked,'Ever Equipped').value,'Yes')
  assert.equal(attr(linked,'Renamed').value,'No')
  assert.equal(attr(linked,'Name Status').value,'Unnamed')
  assert.equal(attr(linked,'Renames Remaining').value,1)
  // Using the original spelling still uses the one lifetime rename.
  const naming = new Contract(await a.c.Genesis.paidDraw(),['function renameCharacter(uint256,string)'],player)
  await send(naming.renameCharacter(0,'Aqua'))
  const renamed = JSON.parse(Buffer.from((await a.c.GenesisCharacters.tokenURI(0)).split(',')[1],'base64'))
  assert.equal(renamed.name,linked.name)
  assert.equal(attr(renamed,'Renamed').value,'Yes')
  assert.equal(attr(renamed,'Name Status').value,'Named')
  assert.equal(attr(renamed,'Renames Remaining').value,0)
  assert.equal(renamed.external_url,linked.external_url)
  const file = join(root,'0.json')
  const trial = async bonus => {
    attr(display,'Bonus (bps)').value = bonus
    attr(display,'Generation').value = bonus===500 ? 'Genesis' : '99'
    attr(display,'Generation ID').value = bonus===500 ? 1 : 99
    writeFileSync(file,JSON.stringify(display))
    assert.equal(attr(json(file),'Bonus (bps)').value,bonus)
    assert.equal(attr(json(file),'Generation ID').value,bonus===500 ? 1 : 99)
    assert.equal(await a.c.Genesis.holdsGeneration(who,chars,0,1),true)
    assert.equal(await a.c.Genesis.holdsGeneration(who,chars,0,99),false)
    await send(a.c.Homestead.equip(0,0))
    assert.equal((await a.c.Genesis.assetTraits(chars,0)).bonusBps,500n)
    assert.equal((await a.c.Homestead.activeEffects(who)).growthBps,10500n)
    await send(a.c.Homestead.plant(0,0))
    await advanceTicks(provider,100n,a.m.speed)
    return (await a.c.Homestead.inspect(who,0))[0].clock.progress
  }
  const checkpoint = await provider.send('evm_snapshot',[])
  assert.equal(await trial(500),1050000n)
  assert.equal(await provider.send('evm_revert',[checkpoint]),true)
  const again = await provider.send('evm_snapshot',[])
  assert.equal(await trial(9999),1050000n)
  assert.equal(await provider.send('evm_revert',[again]),true)
  // A failed crop must still spend a sickle use, without minting produce.
  const dryCheckpoint=await provider.send('evm_snapshot',[])
  const dryDuration=await a.c.Homestead.duration(0,1)
  await alignClearMaturity(provider,a.c.Homestead,dryDuration,a.m.speed)
  await send(a.c.Homestead.plant(0,0))
  await advanceTicks(provider,dryDuration*3n/4n+5n,a.m.speed)
  assert.equal((await a.c.Homestead.inspect(who,0)).bed.dead,true)
  await assert.rejects(a.c.Homestead.harvest.staticCall(0))
  await send(a.c.Workshop.claimToolAt(2,7006))
  await send(a.c.Homestead.harvest(0))
  assert.equal(await a.c.Workshop.wear(who,7006),1n)
  assert.equal(await a.c.Farm.balanceOf(who,4000),0n)
  assert.equal((await a.c.Homestead.inspect(who,0)).bed.clock.duration,0n)
  assert.equal(await provider.send('evm_revert',[dryCheckpoint]),true)
  const wheatDue=((await a.c.Homestead.duration(0,1))*90n+104n)/105n
  await send(a.c.Workshop.claimToolAt(2,7002))
  await send(a.c.Workshop.drawWater(7002))
  await alignClearMaturity(provider,a.c.Homestead,wheatDue,a.m.speed)
  await send(a.c.Homestead.plant(0,0))
  await advanceTicks(provider,wheatDue/2n,a.m.speed)
  await send(a.c.Homestead.water(0))
  await advanceTicks(provider,wheatDue-wheatDue/2n,a.m.speed)
  assert.equal((await a.c.Homestead.inspect(who,0)).bed.droughtDamaged,false)
  await assert.rejects(a.c.Homestead.harvest.staticCall(0))
  await send(a.c.Workshop.claimToolAt(2,7006))
  await send(a.c.Homestead.harvest(0))
  assert.equal(await a.c.Workshop.wear(who,7006),1n)
  assert.equal(await a.c.Farm.balanceOf(who,4000),4n)
  assert.equal(await b.c.Farm.balanceOf(who,4000),0n)
  assert.equal(await b.c.Seed.balanceOf(who),0n)
  const use = (tag,activate=true) => selectRound(provider,'local',tag,activate,root)
  const before = await provider.getTransactionCount(admin.address)
  await assert.rejects(deployRound(admin,'local','ui-001',{root}), /already reserved/)
  await use('ui-001',false)
  assert.equal(json(a.path.active).roundId,b.m.roundId)
  await use('ui-001')
  assert.equal(json(a.path.active).roundId,a.m.roundId)
  assert.equal(await provider.getTransactionCount(admin.address),before)
  mkdirSync(directory('local','unfinished',root).dir)
  await assert.rejects(use('unfinished'), /incomplete/)
  const abiPath = join(b.path.dir,'abi.json')
  const saved = readFileSync(abiPath)
  writeFileSync(abiPath, '{}')
  await assert.rejects(use('ui-002'),/ABI checksum/)
  writeFileSync(abiPath,saved)
  writeFileSync(b.path.manifest,JSON.stringify({...b.m,roundId:a.m.roundId}))
  await assert.rejects(use('ui-002'),/Stale round/)
  writeFileSync(b.path.manifest,JSON.stringify({...b.m,speed:1}))
  await assert.rejects(use('ui-002'),/speed mismatch/)
  writeFileSync(b.path.manifest,JSON.stringify(b.m))
  await provider.send('anvil_setCode',[b.m.addresses.Marketplace,'0x6000'])
  await assert.rejects(use('ui-002'),/Runtime code changed/)
  assert.equal(json(a.path.active).roundId,a.m.roundId)
  // Simulate resetting Anvil and reusing nonces. Addresses repeat but roundId must differ.
  assert.equal(await provider.send('evm_revert',[snapshot]),true)
  const replacement = await deployRound(admin,'local','reset',{root})
  assert.equal(replacement.addresses.Genesis,b.m.addresses.Genesis)
  await assert.rejects(use('ui-002'),/Stale round/)
  assert.equal(json(a.path.active).roundId,replacement.roundId)
  await use('ui-001')
  assert.equal((await a.c.RoundRandomness.requests(1)).state,1n)
})


test('prepare a playable local farm once, then fill one unit from a second wallet', {timeout:900000}, async t => {
  const {provider, root} = await setup(t)
  const admin = await provider.getSigner(0)
  const buyer = await provider.getSigner(2)
  const m = await deployRound(admin,'local',releaseTag,{root,speed:10})
  const a = m.addresses
  const abi = json(join(directory('local',releaseTag,root).dir,'abi.json'))
  const at = name => new Contract(a[name],abi[name],buyer)
  assert.equal(Object.keys(a).length,39)
  assert.equal(checkRoleLayout(a,abi).length,32)
  assert.equal(new Set(Object.values(a)).size,32)
  for(const name of ['HouseVault','FarmVault','PetVault','ItemVault'])assert.equal(a[name],a.CharacterVault)
  assert.equal(a.MintController,a.TriggerRegistry)
  assert.equal(a.Seed,a.GenesisPlan)
  assert.equal(a.Marketplace,a.RoundPolicy)
  assert.notEqual(a.NpcBoard,a.Marketplace)
  assert.equal(await at('Seed').plan(),a.Seed)
  assert.equal(await at('Marketplace').launchPolicy(),a.Marketplace)
  assert.equal(await at('MintController').triggers(),a.MintController)
  assert.equal(await at('TriggerRegistry').controller(),a.MintController)
  assert.equal(await at('FarmBalance').home(),a.Homestead)
  assert.equal(await at('Homestead').balanceRules(),a.FarmBalance)
  await assert.rejects(prepare(provider,'sepolia',releaseTag,root), /local Anvil/)
  const {grower} = await prepare(provider,'local',releaseTag,root)
  await assert.rejects(prepare(provider,'local',releaseTag,root), /fresh local/)
  assert.equal(await at('Genesis').admitted(),2n)
  assert.equal(await at('USDC').balanceOf(a.Treasury),2_000_000n)
  for(const player of [grower,buyer.address]) assert.equal(await at('USDC').allowance(player,a.Genesis),0n)
  assert.equal(await at('Seed').balanceOf(grower),parseEther('35'))
  assert.equal(await at('GenesisCharacters').ownerOf(0),grower)
  const home = at('Homestead')
  assert.equal((await home.inspect(grower,1)).mature,true)
  const tended = await home.inspect(grower,0)
  assert.equal(tended.mature,false)
  assert(tended.bed.watered && tended.bed.fertilized)
  assert.equal(await at('Workshop').unlockedPlots(grower),2n)
  assert.equal(await at('Workshop').unlockedPens(grower),1n)
  assert.equal(await at('Items').balanceOf(grower,7005),0n)
  assert.equal(await at('Items').balanceOf(grower,7006),1n)
  assert.equal(await at('Workshop').wear(grower,7006),2n)
  assert.equal(await at('Items').balanceOf(grower,7000),0n)
  assert.equal(await at('Workshop').usesLeft(grower,7002),2n)
  assert.equal(await at('Workshop').usesLeft(grower,7003),0n)
  assert.equal((await at('Workshop').trough(grower,0)).rate,BigInt(m.genesis.thirst[0]))
  assert.equal(await at('Marketplace').status(1),1n)
  // The seller keeps the fee quoted when the order opened.
  const market=at('Marketplace')
  await (await market.connect(admin).setFee(300,0)).wait()
  assert.equal(await market.FEE_BPS(),300n)
  assert.equal(await market.orderFeeBps(1),200n)
  await (await at('Seed').approve(a.Marketplace,parseEther('6'))).wait()
  await (await at('Marketplace').buy(1,1,parseEther('6'),buyer.address)).wait()
  assert.equal(await at('Farm').balanceOf(buyer.address,4000),1n)
  assert.equal(await at('Farm').balanceOf(grower,4000),5n)
  assert.equal(await at('Seed').balanceOf(grower),parseEther('40.88'))
  assert.equal(await at('Seed').balanceOf(a.Treasury),0n)

  // The pool is funded at launch and replenished by primary purchases.
  const seller = await provider.getSigner(1)
  const token = at('Seed').connect(seller)
  const ranch=at('Wildlife').connect(seller)
  const live=at('RoundPolicy').connect(seller)
  const serial=await live.serialAt(grower,0,0)
  assert.equal(serial,1n)
  const certificate=new Contract(await live.animalNFT(),['function tokenURI(uint256) view returns (string)','function ownerOf(uint256) view returns (address)'],provider)
  assert.equal(await certificate.ownerOf(serial),grower)
  const doc=JSON.parse(Buffer.from((await certificate.tokenURI(serial)).split(',')[1],'base64'))
  const animalAttrs=Object.fromEntries(doc.attributes.map(t=>[t.trait_type,t.value]))
  assert.equal(animalAttrs['Maximum Lifespan (ticks)'],6048000)
  assert.equal(animalAttrs['Critical (ticks)'],540000)
  assert.equal(animalAttrs['Water per tick'],m.genesis.thirst[0])
  const fee=await ranch.disposalFee(0)
  for(const [i,breed] of m.genesis.breeds.entries()){
    assert.equal(await ranch.disposalFee(i),disposalQuote(breed.cost))
  }
  await assert.rejects(ranch.disposalFee(m.genesis.breeds.length))
  assert.equal((await ranch.animalOutcome(grower,0,0)).dead,false)
  await (await token.approve(a.RoundPolicy,fee)).wait()
  await assert.rejects(live.disposeAnimal.staticCall(serial,fee))
  await (await token.approve(a.RoundPolicy,0)).wait()
  const store = at('OfficialStore').connect(seller)
  assert.equal((await store.quote(a.Farm,4000)).terms.enabled,true)
  const collected=parseEther('365.12')
  const publicBudget=parseEther('2000')
  const policyCash=parseEther('76500')
  assert.equal(await token.balanceOf(a.BuybackTreasury),collected)
  assert.equal(await token.balanceOf(a.MonetaryPolicy),policyCash)
  assert.equal(await token.availableReserve(),publicBudget)
  await (await home.connect(seller).harvest(1)).wait()
  assert.equal(await at('Workshop').wear(grower,7006),3n)
  assert.equal(await at('Farm').balanceOf(grower,4000),9n)
  assert.equal(await token.candidateCount(),0n)
  await assert.rejects(token.tavernBoard(grower))
  const supply = await token.totalSupply()
  assert.equal(supply,parseEther('77000'))
  assert.equal(await token.reservePool(),a.BuybackTreasury)
  const board = at('NpcBoard').connect(seller)
  let request
  for (let n=0; n<64; ++n) {
    const offer = await board.dailyTask(3)
    const today = (await home.gameTick() - await home.epochBlock()) % 900n
    if (offer.item===4000n && offer.asset===a.Farm && today<800n) {
      request = offer
      break
    }
    await advanceTicks(provider,950n-today,m.speed)
  }
  assert.ok(request)
  await assert.rejects(board.acceptAtTerms.staticCall(3,request.day,request.units+1n,request.reward))
  await (await board.acceptAtTerms(3,request.day,request.units,request.reward)).wait()
  assert.equal((await board.activeTasks(grower)).length,1)
  assert.equal(await board.reservedRewards(),request.reward)
  assert.equal(await token.availableReserve(),publicBudget-request.reward)
  // Pre-existing grain cannot settle a production order. Expiry releases its exact commitment.
  await assert.rejects(board.deliver.staticCall(3,request.day))
  assert.equal((await board.activeTasks(grower)).length,1)
  assert.equal(await at('Farm').balanceOf(grower,4000),9n)
  assert.equal(await token.balanceOf(grower),parseEther('40.88'))
  assert.equal(request.reward,parseEther('20'))
  assert.equal(await token.totalSupply(),supply)
  assert.equal(await token.balanceOf(a.MonetaryPolicy),policyCash)
  await advanceTicks(provider,7n*900n,m.speed)
  assert.equal((await board.activeTasks(grower)).length,0)
  assert.equal(await token.availableReserve(),publicBudget)
  await assert.rejects(board.deliver.staticCall(3,request.day))

  // An optional disposal burns the dead serial and pays the shop.
  const deadlines=await at('FarmBalance').penFeeding(grower,0)
  assert.deepEqual([...deadlines],[9000n,18000n,540000n,1296000n,48n])
  await advanceTicks(provider,deadlines[3]+5n,m.speed)
  assert.equal((await ranch.animalOutcome(grower,0,0)).dead,true)
  for(const name of ['feedAnimalAt','feedAcceleratedAt','collectAt','removeAnimalAt']){
    await assert.rejects(ranch[name].staticCall(0,0))
  }
  await assert.rejects(live.disposeAnimal.staticCall(serial,fee))
  await (await token.approve(a.RoundPolicy,fee)).wait()
  await assert.rejects(live.disposeAnimal.staticCall(serial,fee-1n))
  assert.equal(await ranch.penCount(grower,0),1n)
  const beforeCleanup=await token.balanceOf(grower)
  await (await live.disposeAnimal(serial,fee)).wait()
  assert.equal(await token.balanceOf(grower),beforeCleanup-fee)
  assert.equal(await token.balanceOf(a.BuybackTreasury),collected+fee)
  assert.equal(await ranch.penCount(grower,0),0n)
  assert.equal((await at('Workshop').trough(grower,0)).rate,0n)
  assert.equal(await at('Farm').balanceOf(grower,5000),0n)
  assert.equal(await at('Farm').balanceOf(a.RoundPolicy,5000),0n)
  await assert.rejects(certificate.ownerOf(serial))
  await assert.rejects(live.disposeAnimal.staticCall(serial,fee))

  // An alternate admin rate takes effect at the store without changing the
  // voucher price. A stale quote cannot burn the animal or spend the pool.
  const official=store.connect(admin)
  assert.equal(await store.categoryBudget(6),parseEther('120'))
  assert.deepEqual([...(await store.animalTerms(0))[0]],[5000n,3500n,2000n,500n])
  await (await at('Seed').connect(buyer).transfer(grower,parseEther('45'))).wait()
  await (await token.approve(a.Wildlife,parseEther('45'))).wait()
  await (await ranch.buyAnimalAtPrice(0,parseEther('45'))).wait()
  const data=AbiCoder.defaultAbiCoder().encode(['uint8','uint8','uint32'],[0,0,6048000])
  await (await at('Farm').connect(seller).safeTransferFrom(grower,a.RoundPolicy,5000,1,data)).wait()
  const resale=await live.serialAt(grower,0,0)
  assert.equal((await store.animalQuote(resale))[0],parseEther('22'))
  // Exercise the non-empty care interval at sale.
  await advanceTicks(provider,5n,m.speed)
  await (await official.setAnimalTerms(0,[4500,3200,1500,300],5,80,0)).wait()
  await assert.rejects(store.sellAnimalAt.staticCall(1,resale,1n*10n**18n,0))
  const [payout,rev,grade,reason]=await store.animalQuote(resale)
  assert.deepEqual([payout,rev,grade,reason],[parseEther('20'),1n,0n,0n])
  const beforeSale=await token.balanceOf(grower)
  const treasuryBefore=await token.balanceOf(a.MonetaryPolicy)
  await (await store.sellAnimalAt(1,resale,payout,rev)).wait()
  assert.equal(await token.balanceOf(grower),beforeSale+payout)
  assert.equal(await token.balanceOf(a.MonetaryPolicy),treasuryBefore-payout)
  assert.equal(await token.totalSupply(),supply)
  assert.equal(await at('Farm').balanceOf(a.RoundPolicy,5000),0n)
  await assert.rejects(certificate.ownerOf(resale))
  assert.deepEqual([...(await store.animalTerms(0))].slice(-2),[1n,20n])

  // Validate the exported ABI and default price reset on the isolated Anvil fixture.
  const adminNonce = await provider.getTransactionCount(admin.address)
  const plan = await storePlan(provider, releaseTag, root)
  assert.equal(await provider.getTransactionCount(admin.address),adminNonce)
  assert.equal(plan.store,a.OfficialStore)
  assert.equal(plan.calls.length,29)
  for (const {to,data} of plan.calls) {
    assert.equal(to, a.OfficialStore)
    assert.equal((await (await admin.sendTransaction({to,data})).wait()).status,1)
  }
  assert.equal((await store.quote(a.Farm,4000)).terms.sale,parseEther('8'))
  assert.equal((await store.quote(a.Farm,6001)).terms.buyback,parseEther('37'))
  assert.equal(await store.categoryBudget(7),parseEther('30000'))

  // A new price must not invalidate the signed Genesis plan or the address
  // checks. Existing crops retain the cost committed when planted.
  const balance=at('FarmBalance').connect(admin)
  const chicken={...m.genesis.breeds[0],cost:100}
  const wheat={...m.genesis.crops[0],seedCost:7}
  // Four revisions set and then restore two temporary prices in the Anvil fixture.
  assert.equal(await balance.balanceRevision(),4n)
  assert.equal((await balance.expansion(false,1))[0],parseEther('250'))
  assert.equal((await balance.expansion(false,2))[0],parseEther('500'))
  assert.equal((await balance.expansion(true,0))[0],parseEther('120'))
  await assert.rejects(at('FarmBalance').setBreedRule.staticCall(0,chicken,18,1,4))
  await (await balance.setBreedRule(0,chicken,18,1,4)).wait()
  await assert.rejects(balance.setCropRule.staticCall(0,wheat,2,4))
  await (await balance.setCropRule(0,wheat,2,5)).wait()
  assert.equal(await balance.balanceRevision(),6n)
  assert.equal(await ranch.disposalFee(0),parseEther('5'))
  assert.equal((await at('Farm').traits(5000)).waterPerBlock,18n)
  assert.equal((await home.crops(0)).seedCost,7n)
  assert.equal((await home.inspect(grower,0)).bed.waterCost,1n)
  assert.equal((await balance.cropRule(0))[1],2n)
  const itemRules=at('TalentLogic').connect(admin)
  assert.equal(await itemRules.itemRevision(),0n)
  await (await itemRules.setMaterialCost(4000,3,0)).wait()
  await assert.rejects(itemRules.setFill.staticCall(7002,100,6,0))
  await (await itemRules.setFill(7002,100,6,1)).wait()
  assert.equal((await at('Workshop').recipe(4000)).amount,3n)
  assert.equal((await at('Items').traits(7002)).usesPerFill,6n)
  assert.equal(await at('Workshop').usesLeft(grower,7002),2n)
  const pets=at('Habitat').connect(admin)
  assert.equal(await pets.petRevision(),0n)
  const meal={crop:1,units:6,extra:0,extraUnits:0}
  await (await pets.setPetRule(1,meal,600,1500,parseEther('12'),0)).wait()
  assert.equal((await pets.petRule(1)).food.units,6n)
  assert.equal(await pets.petRevision(),1n)
  const spawn=await pets.spawnRule(5)
  assert.equal(spawn.harvests,700n)
  const changed={...spawn.toObject(),harvests:625,kinds:4,phases:6}
  await assert.rejects(pets.setSpawnRule.staticCall(5,changed,0))
  await (await pets.setSpawnRule(5,changed,1)).wait()
  assert.equal((await pets.spawnRule(5)).harvests,625n)
  assert.equal((await pets.spawnRule(10)).harvests,560n)
  await (await pets.setScoutCooldown(450,2)).wait()
  assert.equal(await pets.scoutCooldown(),450n)
  assert.equal(await pets.petRevision(),3n)
  const attrs=JSON.parse('[{}'+await pets.petAttributes(5)+']')
  assert.equal(attrs.find(a=>a.trait_type==='Harvests required').value,625)
  assert.equal(await balance.balanceRevision(),6n)
  // Updating live speed and disposal economics must leave the launch record valid.
  await (await balance.setDisposalRule(700,1,20,6)).wait()
  assert.equal(await ranch.disposalFee(0),parseEther('7'))
  const clock=at('RoundPolicy').connect(admin)
  await (await clock.setSpeed(5,0)).wait()
  assert.equal(await clock.initialSpeed(),10n)
  assert.equal(await clock.speed(),5n)
  const newPlayer=await provider.getSigner(3)
  const entry=at('Genesis').connect(newPlayer)
  const usdc=localDollar(a.USDC,newPlayer)
  await (await entry.connect(admin).setPrice(a.USDC,2_000_000n)).wait()
  await (await usdc.faucet()).wait()
  assert.equal(await usdc.balanceOf(newPlayer.address),1_000_000_000n)
  const [price,version]=await entry.quotes(a.USDC)
  await (await usdc.approve(a.Genesis,price)).wait()
  assert.deepEqual([...(await balance.starterCounts())],[6n,4n,3n])
  await (await balance.setStarterCounts(7,4,3,7)).wait()
  await assert.rejects(balance.setStarterCounts.staticCall(6,4,3,7))
  await assert.rejects(entry.activate.staticCall(a.USDC,price,version-1n))
  await (await entry.activate(a.USDC,price,version)).wait()
  assert.equal(await token.balanceOf(newPlayer.address),0n)
  assert.equal(await usdc.balanceOf(newPlayer.address),998_000_000n)
  const verified=await selectRound(provider,'local',releaseTag,false,root)
  assert.equal(verified.speed,10)
  assert.equal(verified.genesisDigest,m.genesisDigest)
  assert.equal(verified.genesis.crops[0].seedCost,5)
  assert.equal(verified.genesis.breeds[0].cost,45)
})

test('browser deployment, twenty-five transactions and Circle-only activation on an isolated Anvil chain', {timeout:120000}, async t => {
  const {provider} = await setup(t,true)
  assert.match(await provider.send('web3_clientVersion',[]),/anvil/i)
  const admin = await provider.getSigner(0)
  const code = json('out/RehearsalWrapper.sol/RehearsalWrapper.json').deployedBytecode.object
  await provider.send('anvil_setCode',[wrapper,code])
  // Exercise a custom plan in the wallet kit, independently of the default catalog.
  const config=json('config/genesis.example.json')
  config.characters[0].fertilize=1750
  config.houses[0].firstWater=250
  config.farms[0].growth=100
  config.petGrowth[0]=525
  config.can.uses=4
  config.crops[0].seedCost=9
  config.breeds[0].cost=25
  config.thirst[0]=4
  const {plan,abiText} = kitData(releaseTag,admin.address,config,1)
  assert.throws(() => unpack({...plan,speed:5},abiText), /BLOCKSHIRE_SPEED/)
  assert.throws(() => unpack(plan,'{}'), /ABI file/)
  const artifacts = unpack(plan, abiText)
  const sent = []
  const wallet = {request:async ({method,params}) => {
    // This isolated chain has no L1 finality. Only the rehearsal wallet maps
    // the finalized tag to its mined tip. The public verifier always requests finality.
    if(method==='eth_getBlockByNumber' && params[0]==='finalized')
      return provider.send(method,['latest',params[1]])
    const result = await provider.send(method,params || [])
    if(method === 'eth_sendTransaction') {
      sent.push(params[0])
      await provider.send('anvil_mine',['0x1'])
    }
    return result
  }}
  const logs=[]
  const app = session(wallet, plan, {interval:50,save:m=>logs.push(structuredClone(m))})
  t.after(()=>app.provider.destroy())
  await assert.rejects(app.deploy(artifacts,'1','0.1'), /预算/)
  await assert.rejects(app.deploy(artifacts,'0.001','0.0001'), /USDC has no code/)
  for (const invalid of ['RehearsalWrongUSDCPrecision','RehearsalWrongUSDCSymbol']) {
    await installUSDC(provider,invalid)
    await assert.rejects(app.deploy(artifacts,'0.001','0.0001'), /USDC metadata/)
  }
  const usdc=await installUSDC(provider)
  await assert.rejects(app.deploy(artifacts,'0.001','0.0000000001'), /报价/)
  await provider.send('anvil_setBalance',[admin.address,'0x1'])
  await assert.rejects(app.deploy(artifacts,'0.001','0.0001'), /测试 ETH/)
  assert.equal(sent.length,0)
  await provider.send('anvil_setBalance',[admin.address,'0xde0b6b3a7640000'])
  const m = await app.deploy(artifacts,'0.001','0.0001')
  assert.equal(sent.length,22)
  assert.deepEqual(m.receipts.map(r=>r.action),actions)
  assert(m.receipts.every(r=>r.block && r.gas))
  const at=name=>new Contract(m.addresses[name],artifacts[name].abi,provider)
  assert.equal(m.speed,1)
  assert.equal(await at('RoundPolicy').speed(),1n)
  assert.equal(await at('Seed').monetary(),m.addresses.MonetaryPolicy)
  assert.equal(await at('MonetaryPolicy').initialized(),true)
  assert.equal(await at('Seed').totalSupply(),parseEther('77000'))
  assert.equal(await at('MonetaryPolicy').liquidity(),7300000n)
  // Compare the freshly deployed child to the actual UI and simulation defaults.
  // A configured live game is allowed to differ from this initial snapshot.
  const village=new Contract(await at('MonetaryPolicy').village(),[
    'function meal(uint8) view returns(uint16[4],uint16[4],uint32,uint16,uint64)',
    'function quoteMeal(uint8) view returns(uint256,uint256)',
    'function vitalityRules() view returns(uint32[48],uint64)',
    'function demandRules() view returns(uint16,uint16,uint64)',
    'function seasonRule(uint256) view returns(uint16[4],uint16,uint64)',
    'function beerRules() view returns(uint16,uint16,uint16,uint32,uint64)'
  ],provider)
  const {menuDefaults}=await import('../../../frontend/ver-005/game/tavern.mjs')
  const {vitalityDefaults}=await import('../../../frontend/ver-005/game/vitality.mjs')
  const gameBeer=await import('../../../frontend/ver-005/game/beer.mjs')
  const {villageDefaults}=await import('../../../tools/toolbox/economy.mjs')
  const tools=await import('../../../tools/toolbox/vitality-rules.mjs')
  const pilot=await import('./pilot-balance-vitals.mjs')
  const {currentMenu}=await import('./pilot-balance.mjs')
  const planned=villageDefaults([]).menu
  assert.deepEqual(Array.from(await village.demandRules(),Number),[100,100,1])
  // Independently verify all compact constructor tables on a fresh chain.
  const {createMarket,goodsIds}=await import('../../../frontend/ver-005/game/monetary.mjs')
  const opening=createMarket(null,0),ledger=at('MonetaryPolicy')
  assert.equal(goodsIds.length,27)
  assert.deepEqual(Array.from(await ledger.kitchen(),Number),[3,2,1,0])
  assert.equal(await at('NpcBoard').globalBudget(),parseEther('65'))
  assert.equal(await at('NpcBoard').walletBudget(),parseEther('36'))
  for (const id of goodsIds) {
    const {stock,reserve,demand}=opening.pools[id]
    const [[x,y],[base,cents,need],[factors,decay,rev]]=await Promise.all([
      ledger.pools(id),ledger.terms(id),village.seasonRule(id)])
    assert.deepEqual([x,y,base,cents,need].map(Number),[stock,100*reserve,stock,100*reserve,demand])
    assert.deepEqual([...factors,decay].map(Number),opening.seasonRules[id])
    assert.equal(rev,1n)
  }
  assert.deepEqual(menuDefaults(),planned)
  const [[vital],beer]=await Promise.all([village.vitalityRules(),village.beerRules()])
  for(const values of [vitalityDefaults,tools.defaultVitality,pilot.vitalsDefaults])
    assert.deepEqual(Array.from(vital,Number),values)
  for(const values of [gameBeer.beerDefaults,tools.defaultBeer,pilot.beerDefaults])
    assert.deepEqual(beer.slice(0,4).map(Number),values)
  for(let i=0;i<5;i++){
    const [[units,buffs,seconds,markup,version],[cost,bill]]=await Promise.all([village.meal(i),village.quoteMeal(i)])
    assert.deepEqual([Array.from(units,Number),Array.from(buffs,Number),Number(seconds),Number(markup)],planned[i])
    assert.equal(version,1n)
    assert.equal(Number(seconds),currentMenu.seconds[i])
    if(i===4)assert.deepEqual(Array.from(buffs,Number),currentMenu.effects)
    assert.equal(bill,[442n,1104n,4563n,1656n,3641n][i]*10n**16n)
    assert.ok(cost<bill)
  }
  assert.equal(await at('NpcBoard').game(),m.addresses.Genesis)
  assert.equal(plan.bytecode.USDC,'0x')
  assert.equal(m.addresses.USDC,circleUSDC)
  assert.equal(await at('BalanceFactory').usdc(),circleUSDC)
  assert.equal(await at('BalanceFactory').support(),m.addresses.FarmSupport)
  assert.equal(await at('RoundFactory').usdc(),circleUSDC)
  assert.equal(await at('Genesis').paymentTokens(0),circleUSDC)
  assert.equal(await at('Genesis').paymentTokens(1),'0x'+'0'.repeat(40))
  assert.equal(await at('USDC').symbol(),'USDC')
  assert.equal(await at('USDC').decimals(),6n)
  for(const old of ['MockUSDC','MockUSDT']) {
    assert.equal(m.addresses[old],undefined)
    assert.equal(artifacts[old],undefined)
  }
  for(const method of ['faucet','claimed','fundRehearsal','mint']) {
    assert.equal(at('USDC').interface.hasFunction(method),false)
  }
  assert.equal(sent.at(-1).data,priceCall())
  assert.equal((await at('AttributeRegistry').profile(0,1,0)).bonuses.fertilize,1750n)
  assert.equal((await at('AttributeRegistry').profile(1,1,0)).bonuses.firstWater,250n)
  assert.equal((await at('AttributeRegistry').profile(2,1,0)).bonuses.growth,100n)
  assert.equal(await at('AttributeRegistry').petBonus(1,1),525n)
  assert.equal((await at('Items').traits(7002)).usesPerFill,4n)
  assert.equal((await at('Items').traits(7006)).category,15n)
  assert.equal((await at('Homestead').crops(0)).seedCost,9n)
  assert.equal((await at('Wildlife').breeds(0)).cost,25n)
  assert.equal((await at('Farm').traits(5000)).waterPerBlock,4n)
  assert.equal(logs.length,2*actions.length+5) // two per receipt and five sets of child contracts
  assert.equal(sent.filter(tx=>BigInt(tx.value || 0)>0n).length,1)
  assert.equal(await provider.getBalance(m.addresses.RoundRandomness),parseEther('0.001'))
  assert(sent.every(tx=>tx.chainId==='0x14a34'))
  await assert.rejects(app.deploy(artifacts,'0.001','0.0001'),/already started/)
  assert(m.receipts.every(r=>BigInt(r.gas)<=16_777_216n))
  // Rehearse the same extension journal used by the page. Stop between the
  // two creations, re-read the first one, then complete and verify without resending.
  const extensionBuild=Object.fromEntries(['Furniture','WishingPool','Apparel'].map(name=>
    [name,json('out/'+name+'.sol/'+name+'.json')]))
  const progress=[]
  const ctx={provider:app.provider,wallet,abi:JSON.parse(abiText),artifacts:extensionBuild,
    digest:'a'.repeat(64),save:s=>progress.push(structuredClone(s)),review:async()=>true,
    unchanged:()=>{},status:()=>{},waiting:pending=>assert.equal(pending,false,'Anvil must have mined the extra block')}
  await assert.rejects(runExtensions({...ctx,review:async action=>action==='Furniture'},m,false),/已停止/)
  assert.equal(sent.length,23)
  const partial=await runExtensions(ctx,progress.at(-1),true)
  assert.equal(partial.extension.receipts.length,1)
  assert.equal(partial.wishingPool,undefined)
  assert.equal(sent.length,23)
  const complete=await runExtensions(ctx,partial,false)
  const {extension}=complete
  assert.equal(sent.length,25)
  assert.deepEqual(complete.receipts,m.receipts)
  assert.deepEqual(extension.receipts.map(r=>r.action),['Furniture','WishingPool','bindWishingPool'])
  assert(extension.receipts.every(r=>r.block && r.blockHash && r.sender===admin.address && BigInt(r.gas)>0n))
  assert(sent.slice(22).every(tx=>tx.chainId==='0x14a34' && BigInt(tx.value)===0n))
  assert.equal(complete.wishingPool.address,extension.pool)
  assert.equal(complete.wishingPool.codeHash,extension.codeHashes.WishingPool)
  assert.equal(await at('Genesis').wishingPool(),extension.pool)
  assert.equal(await at('GenesisCharacters').wardrobe(),extension.apparel)
  assert.equal(await at('Houses').furniture(),extension.furniture)
  assert.equal(await at('RoundPolicy').animalNFT(),extension.animalNFT)
  const recovered=await runExtensions({...ctx,review:()=>assert.fail('Recovery must never sign')},progress.at(-1),true)
  assert.deepEqual(recovered.extension.receipts,extension.receipts)
  assert.deepEqual(recovered.wishingPool,complete.wishingPool)
  assert.equal(sent.length,25)
  const extraUsed=extension.receipts.reduce((total,r)=>total+BigInt(r.gas),0n)
  assert.ok(extraGas(0)>=extraUsed,'Refresh the extension preflight estimate')
  t.diagnostic('25 transactions, gas '+(m.receipts.reduce((total,r)=>total+BigInt(r.gas),0n)+extraUsed))
  // Even another six-decimal token with matching metadata must be rejected.
  const other='0x'+'77'.repeat(20)
  await installUSDC(provider,'RehearsalUSDC',other)
  await assert.rejects(at('Genesis').connect(admin).setPrice.staticCall(other,1_000_000n))
  const player=await provider.getSigner(1)
  const currency=at('USDC').connect(player), entry=at('Genesis').connect(player)
  const [price,version]=await entry.quotes(circleUSDC)
  assert.equal(price,1_000_000n)
  await (await usdc.fundRehearsal(player.address)).wait()
  await (await currency.approve(m.addresses.Genesis,price)).wait()
  await (await entry.activate(circleUSDC,price,version)).wait()
  assert.equal(await currency.allowance(player.address,m.addresses.Genesis),0n)
  assert.equal(await currency.balanceOf(m.addresses.Treasury),price)
  assert.equal(await at('Seed').balanceOf(player.address),0n)
  t.diagnostic('Peak transaction gas '+Math.max(...m.receipts.map(r=>Number(r.gas))))
  const consumed=m.receipts.reduce((a,r)=>a+BigInt(r.gas),0n)
  assert.ok(remainingGas(0)>=consumed,'Refresh the preflight estimate for the current build')
  t.diagnostic('22 transactions, gas '+consumed)
})

test('browser wallet blocks wrong account, chain, target, transfer and signature method', async () => {
  const user = '0x0000000000000000000000000000000000000001'
  const other = '0x0000000000000000000000000000000000000002'
  let account = other, chain = '0x14a34'
  const wallet = {request:async ({method})=>{
    if (method==='eth_accounts') return [account]
    if (method==='eth_chainId') return chain
    assert.fail('Never forward an invalid request')
  }}
  const w = guardedWallet(wallet,{deployer:user,receipts:[],addresses:{}})
  const send = fields=>w.request({method:'eth_sendTransaction',params:[{from:user,data:'0xabcdef',...fields}]})
  await assert.rejects(send({}),/指定的部署地址/)
  account = user
  chain = '0x1'
  await assert.rejects(send({}),/84532/)
  await assert.rejects(send({to:other}),/destination/)
  await assert.rejects(send({value:'0x1'}),/transfer amount/)
  await assert.rejects(w.request({method:'personal_sign'}),/Unsupported/)
})

test('wallet detection keeps EIP-6963 choices distinct and read-only checks never prompt', async () => {
  const {authorize,discover} = await import('./browser/connect.mjs')
  const host = new EventTarget()
  const calls = []
  const provider = {request:async ({method})=>{
    calls.push(method)
    if(method==='eth_requestAccounts') throw Object.assign(Error('pending'),{code:-32002})
    return ['0x0000000000000000000000000000000000000001']
  }}
  host.ethereum = {request:async()=>assert.fail('Wrong provider')}
  let choices=[]
  const scan = discover(host,entries=>{choices=entries})
  assert.equal(choices[0].provider,host.ethereum)
  host.addEventListener('eip6963:requestProvider',()=>{
    for(const [rdns,wallet] of [['org.example',host.ethereum],['io.metamask',provider]]) {
      host.dispatchEvent(new CustomEvent('eip6963:announceProvider',
        {detail:{info:{uuid:rdns,name:rdns,rdns},provider:wallet}}))
    }
  })
  scan()
  scan()
  assert.equal(choices.length,2)
  assert.equal(choices[0].provider,provider)
  await assert.rejects(authorize(provider,false),/已有连接请求/)
  assert.equal((await authorize(provider,true)).length,1)
  assert.deepEqual(calls,['eth_requestAccounts','eth_accounts'])
  await assert.rejects(authorize({request:()=>new Promise(()=>{})},false,5),/钱包尚未回应/)
  await assert.rejects(authorize({request:async()=>[]},true),/没有向此页面开放账户/)
})

test('verify twelve receipts on Anvil, reject changed speed and resume with exactly ten sends', {timeout:120000},async t=>{
  const {provider}=await setup(t,true)
  assert.match(await provider.send('web3_clientVersion',[]),/anvil/i)
  await provider.send('anvil_setCode',[wrapper,json('out/RehearsalWrapper.sol/RehearsalWrapper.json').deployedBytecode.object])
  const admin=await provider.getSigner(0)
  await installUSDC(provider)
  const relaySender=(await provider.getSigner(2)).address
  const {plan,abiText}=kitData(releaseTag,admin.address)
  const artifacts=unpack(plan,abiText)
  const sent=[]
  let stopAt=12,omitEvent=false,substitute=false
  const wallet={request:async({method,params})=>{
    if(method==='eth_sendTransaction' && sent.length===stopAt) throw Object.assign(Error('Paused'),{code:4001})
    const result=await provider.send(method,params || [])
    if(method==='eth_sendTransaction'){
      sent.push({hash:result,tx:params[0]})
      await provider.send('anvil_mine',['0x1'])
    }
    // Model a different outer sender for each successful administrative call.
    if (method==='eth_getTransactionReceipt' && result && result.to) {
      result.from=relaySender
      if(omitEvent) result.logs=[]
      if(substitute) for (const log of result.logs) log.address=relaySender
    }
    return result
  }}
  const start=(spec,save=()=>{})=>{
    const client=session(wallet,spec,{interval:40,save})
    t.after(()=>client.provider.destroy())
    return client
  }
  let saved
  const first=start(plan,m=>{saved=structuredClone(m)})
  await assert.rejects(first.deploy(artifacts,'0.001','0.0001'))
  assert.equal(saved.receipts.length,12)
  assert.equal(saved.receipts[11].sender,relaySender)
  // Emulate an interruption after broadcast but before saving the receipt.
  saved.receipts[11]={action:'linkWildlife',hash:sent[11].hash}
  const spec={...plan,checkpoint:saved}
  assert.throws(()=>start({...plan,speed:10}),/1×/)
  await assert.rejects(start(spec).review(artifacts,{...saved,speed:10}),/checkpoint speed/)
  await assert.rejects(start(spec).deploy(artifacts,'0.001','0.0001'),/Recovery package/)
  const badPlan=structuredClone(plan)
  badPlan.genesis.characters[0].growth++
  await assert.rejects(start(badPlan).review(artifacts,saved),/Genesis configuration mismatch/)
  const fakePayment=structuredClone(saved)
  fakePayment.addresses.USDC=relaySender
  await assert.rejects(start(spec).review(artifacts,fakePayment),/USDC address/)
  fakePayment.addresses.MockUSDT=relaySender
  await assert.rejects(start(spec).review(artifacts,fakePayment),/本版 USDC/)
  const fakeSupport=structuredClone(saved)
  fakeSupport.addresses.FarmSupport=relaySender
  await assert.rejects(start(spec).review(artifacts,fakeSupport),/Unexpected checkpoint address FarmSupport/)
  const fakeFactory=structuredClone(saved)
  fakeFactory.addresses.BalanceFactory=relaySender
  await assert.rejects(start(spec).review(artifacts,fakeFactory),/Unexpected checkpoint address BalanceFactory/)
  const altered=structuredClone(saved)
  altered.addresses.FarmBalance=relaySender
  await assert.rejects(start(spec).review(artifacts,altered),/Unexpected checkpoint address FarmBalance/)
  delete altered.addresses.FarmBalance
  assert.equal((await start(spec).review(artifacts,altered)).addresses.FarmBalance,saved.addresses.FarmBalance)
  altered.addresses.Genesis=relaySender
  await assert.rejects(start(spec).review(artifacts,altered),/Unexpected checkpoint address/)
  omitEvent=true
  await assert.rejects(start(spec).review(artifacts,saved),/Prepared|HomesteadLinked|WildlifeLinked/)
  omitEvent=false
  substitute=true
  await assert.rejects(start(spec).review(artifacts,saved),/Prepared|HomesteadLinked|WildlifeLinked/)
  substitute=false
  // A queued ownership change leaves owner() unchanged. Do not continue
  // incomplete setup under a pending transfer, including the admission cashbox.
  const cashbox=new Contract(saved.addresses.Treasury,artifacts.Treasury.abi,admin)
  await (await cashbox.transferOwnership(relaySender)).wait()
  await assert.rejects(start(spec).review(artifacts,saved),/Treasury pending ownership transfer/)
  assert.equal(sent.length,12)
  await (await cashbox.transferOwnership('0x'+'00'.repeat(20))).wait()
  const next=start(spec)
  const prefix=await next.review(artifacts,saved)
  assert.equal(prefix.receipts[11].sender,relaySender)
  assert.equal(sent.length,12)
  stopAt=99
  const finished=await next.resume(artifacts)
  assert.equal(sent.length,22)
  assert.equal(sent[12].tx.to.toLowerCase(),saved.addresses.RoundRandomness.toLowerCase())
  assert(!sent[13].tx.to && !sent[14].tx.to)
  assert.equal(sent[16].tx.to.toLowerCase(),saved.addresses.Genesis.toLowerCase())
  assert.equal(BigInt(sent[fundIndex].tx.value),parseEther('0.001'))
  assert.equal(sent[fundIndex+1].tx.data,priceCall())
  assert.equal(sent.filter(r=>BigInt(r.tx.value||0)>0n).length,1)
  assert.deepEqual(finished.receipts.map(r=>r.action),actions)
  assert(finished.receipts.every(r=>r.block))
  await assert.rejects(start(spec).review(artifacts,saved),/绑定已经完成/)
  const beforeFunding=structuredClone(finished)
  beforeFunding.receipts=finished.receipts.slice(0,fundIndex)
  await assert.rejects(start(spec).review(artifacts,beforeFunding),/已有余额/)
  const last=await start(spec).review(artifacts,finished)
  assert.equal(last.receipts.length,22)
  assert.equal(sent.length,22)
})


test('NFT catalog mirrors all Genesis traits and production intervals', {timeout:120000}, async t => {
  const {catalog} = await import('./nft-catalog.mjs')
  const {provider,root} = await setup(t,false,15)
  const admin = await provider.getSigner(0)
  const m = await deployRound(admin,'local','catalog',{root})
  const {addresses:a} = m
  const abi = json(join(directory('local','catalog',root).dir,'abi.json'))
  const c = Object.fromEntries(Object.keys(a).map(k=>[k,new Contract(a[k],abi[k],admin)]))
  const send = async tx => assert.equal((await (await tx).wait()).status,1)
  const [price,version] = await c.Genesis.quotes(a.USDC)
  for (let i=1;i<=13;i++) {
    const user = await provider.getSigner(i)
    const token = localDollar(a.USDC,user), game = c.Genesis.connect(user)
    await send(token.faucet())
    await send(token.approve(a.Genesis,price))
    await send(game.activate(a.USDC,price,version))
    await send(game.requestDraw(0))
  }
  for(let i=13;i>=1;i--) await send(c.Wrapper.answer(i,0,{gasLimit:2700000}))
  // Mint templates capture every character before its first equip.
  await catalog(c,a,process.env.BLOCKSHIRE_ART,process.env.BLOCKSHIRE_NFT_OUT)
  for(let i=1;i<=13;i++){
    const player=await provider.getSigner(i)
    assert.equal(await c.Genesis.status(player.address,0),4n)
    assert.equal(await c.Seed.balanceOf(player.address),0n)
    await send(c.Homestead.connect(player).equip(0,(await c.Genesis.draws(i)).tokenId))
    assert.equal(await c.Seed.balanceOf(player.address),0n)
  }
  const reg = c.AttributeRegistry
  assert.equal(await c.GenesisPlan.digest(),m.genesisDigest)
  await send(c.TalentBook.setRaceTalent(0,3,2000))
  const race=await talentProfile(c,0,1,0)
  assert.equal(race.talents[2].source,'race')
  await send(c.TalentBook.setTalent(0,1,0,3,3000))
  const own=await talentProfile(c,0,1,0)
  assert.equal(own.talents[2].source,'design')
  const updated=await c.GenesisCharacters.traits(0)
  const jsonDoc=withTalents({studio:{draft:4},attributes:[{trait_type:'Gender',value:'Male'}]},updated.bonuses)
  assert.equal(jsonDoc.studio.draft,4)
  assert.equal(jsonDoc.attributes[0].value,'Male')
  assert.equal(jsonDoc.attributes.find(x=>x.trait_type==='Growth (bps)').value,500)
  assert.equal(jsonDoc.attributes.find(x=>x.trait_type==='Fertilizing (bps)').value,3000)
  const onchain=JSON.parse(Buffer.from((await c.GenesisCharacters.tokenURI(0)).split(',')[1],'base64'))
  assert.equal(onchain.attributes.find(x=>x.trait_type==='Fertilizing (bps)').value,3000)
  await send(c.TalentBook.clearTalent(0,1,0,3))
  await send(c.TalentBook.clearRaceTalent(0,3))
  const pending=await issuanceState(reg,'Houses')
  assert.equal(pending.draws.remaining,39n)
  assert.equal(await c.Genesis.seatsLeft(),0n)
  assert.equal((await issuanceState(reg,'Items')).registered,7n)
  const farmer = await provider.getSigner(1)
  await send(c.Workshop.connect(farmer).claimTool(7002))
  const counted=await issuanceState(reg,'Items',await provider.getBlock('latest').then(b=>b.number))
  assert.equal(counted.completed,1n)
  assert.equal(counted.totalMints,1n)
  await assert.rejects(c.Homestead.openSeries.staticCall(1,a.Genesis,2))
  for(let i=1;i<=14;i++){
    if(i===13)continue
    const user=await provider.getSigner(i)
    const game=c.Genesis.connect(user)
    if(i===14){
      await send(localDollar(a.USDC,user).faucet())
      await send(c.USDC.connect(user).approve(a.Genesis,price))
      await send(game.activate(a.USDC,price,version))
      await assert.rejects(game.requestDraw.staticCall(0))
      assert.equal(await c.Seed.balanceOf(user.address),0n)
      await assert.rejects(game.requestDraw.staticCall(1))
      await assert.rejects(game.requestDraw.staticCall(2))
      continue
    }
    await send(game.requestDraw(1))
    await send(c.Wrapper.answer(13+i,0,{gasLimit:2700000}))
    assert.equal(await game.status(user.address,1),4n)
  }
  assert.equal((await reg.edition(1,1)).totalMints,12n)
  assert.equal((await reg.edition(1,1)).completed,1n)
  const first=await provider.getSigner(1)
  await assert.rejects(c.Genesis.connect(first).requestDraw.staticCall(1))
  const last=await provider.getSigner(13)
  await send(c.Genesis.connect(last).requestDraw(1))
  await send(c.Wrapper.answer(26,95,{gasLimit:2700000}))
  assert.equal(await c.Genesis.status(last.address,1),4n)
  assert.equal(await c.Seed.balanceOf(a.BuybackTreasury),0n)
  assert.equal(await c.Seed.balanceOf(a.MonetaryPolicy),parseEther('77000'))
  assert.equal(await c.Houses.ownerOf(12),last.address)
  assert.equal(await c.Houses.designOf(12),2n)
  assert.equal(await c.Houses.serialOf(12),0n)
  assert.equal((await reg.genesisAvailability(1)).available,26n)
  assert.equal((await reg.edition(1,1)).totalMints,13n)
  for(const [i,n] of [12n,0n,1n].entries())assert.equal((await reg.drawPrize(1,1,i)).claimed,n)
  await assert.rejects(c.Genesis.connect(await provider.getSigner(13)).requestDraw.staticCall(1))
  for(const generation of [2,3]){
    const state=await issuanceState(reg,'Houses')
    assert.throws(()=>planNextSeries(state,1),/higher/)
    for(const action of planNextSeries(state,generation,2)) await send(c[action.contract][action.method](...action.args))
    await send(c.Homestead.registerPropertyWithBonuses(1,generation,0,[800,0,1500,0,0,0]))
    const id = generation + 1
    const token = await c.Houses.totalSupply()
    assert.equal((await reg.edition(1,generation)).completed,0n)
    await assert.rejects(c.Houses.tokenURI(token))
    await send(c.MintController.mintStock(1,generation,id))
    const [number,label] = await c.Genesis.generationOf(a.Houses,token)
    assert.equal(number,BigInt(generation))
    assert.equal(label,String(generation))
    const house = await c.Houses.traits(token)
    assert.equal(house.generationLabel,label)
    assert.equal(house.bonuses.growth,800n)
    assert.equal(house.bonuses.fertilize,1500n)
    const data = await c.Houses.tokenURI(token)
    const {attributes} = JSON.parse(Buffer.from(data.split(',')[1],'base64'))
    const read = key => attributes.find(x=>x.trait_type===key).value
    assert.equal(read('Generation ID'),generation)
    assert.equal(read('Generation'),label)
    assert.equal(read('Growth (bps)'),800)
    assert.equal(read('Fertilizing (bps)'),1500)
    await send(c.MintController.mintStock(1,generation,id))
    const duplicate = token + 1n
    assert.equal(await c.Houses.serialOf(token),0n)
    assert.equal(await c.Houses.serialOf(duplicate),1n)
    assert.equal(read('Token ID'),String(token))
    assert.equal(await c.Houses.designOf(token),BigInt(id))
    assert.equal(attributes.some(t=>['Design ID','Variant'].includes(t.trait_type)),false)
    assert.equal(await c.Houses.ownerOf(duplicate),a.OfficialStore)
    assert.equal(await c.Houses.designOf(duplicate),BigInt(id))
    assert.equal((await reg.edition(1,generation)).completed,1n)
    assert.equal((await reg.edition(1,generation)).totalMints,2n)
    const identity = await readGeneration(c.Genesis,a.Houses,token,a.OfficialStore)
    assert.equal(identity.generation,number)
    assert.equal(identity.label,label)
    assert.equal(identity.held,true)
  }
})

test('player journey with dashboard Genesis, tool replacement and timed NPC delivery', {timeout: 900000}, async t => {
  const { provider, root } = await setup(t)
  const admin = await provider.getSigner(0)
  const player = await provider.getSigner(1)
  const who = await player.getAddress()
  const owner = await admin.getAddress()
  assert.notEqual(who, owner)
  const genesis = json('config/genesis.dashboard.json')
  const m = await deployRound(admin, 'local', 'player-journey', { root, speed: 10, genesis })
  const abi = json(join(directory('local', m.tag, root).dir, 'abi.json'))
  const a = m.addresses
  const at = (name, signer = player) => new Contract(a[name], abi[name], signer)
  const game = at('Genesis'), home = at('Homestead'), wrap = at('Wrapper', admin)
  const usdc = localDollar(a.USDC,player), seed = at('Seed'), farm = at('Farm')
  const workshop = at('Workshop'), board = at('NpcBoard'), items = at('Items')
  const send = async job => assert.equal((await (await job).wait()).status, 1)
  assert.equal(m.receipts.length, actions.length+1)
  assert.equal(await game.active(who), false)
  await assert.rejects(workshop.claimToolAt.staticCall(2, 7002))
  await send(usdc.faucet())
  const [price, version] = await game.quotes(a.USDC)
  assert.equal(price, 1000000n)
  await send(usdc.approve(a.Genesis, price))
  await send(game.activate(a.USDC,price,version))
  assert.equal(await usdc.balanceOf(a.Treasury), price)
  assert.equal(await seed.balanceOf(who), 0n)
  await assert.rejects(game.activate.staticCall(a.USDC,price,version))
  for (const tool of [7002, 7003, 7004, 7005, 7006]) {
    await send(workshop.claimToolAt(2, tool))
    assert.equal(await items.balanceOf(who, tool), 1n)
    await assert.rejects(workshop.claimToolAt.staticCall(2, tool))
  }
  assert.equal(await home.canPlay(who), false)
  for (const kind of [0, 2, 1]) {
    await send(game.requestDraw(kind))
    const request = await game.requestOf(who, kind)
    const key = await at('RoundRandomness').vrfId(a.Genesis, request)
    await send(wrap.answer(key, kind === 1 ? 95 : 0, { gasLimit: 2700000 }))
    assert.equal(await game.status(who, kind), 4n)
    await send(home.equip(kind, (await game.draws(request)).tokenId))
    assert.equal(await seed.balanceOf(who), 0n)
    await assert.rejects(game.requestDraw.staticCall(kind))
  }
  assert.equal(await home.canPlay(who), true)
  assert.equal(await at('GenesisCharacters').ownerOf(0), who)
  assert.equal(await at('Houses').ownerOf(0), who)
  assert.equal(await at('Houses').designOf(0), 2n)
  assert.equal(await at('Farms').ownerOf(0), who)
  assert.equal(await workshop.unlockedPlots(who), 1n)
  assert.equal(await workshop.unlockedPens(who), 0n)
  const restore=await demoBudget(provider,at,who)
  const [land] = await workshop.expansionCost(false,1)
  const [pen] = await workshop.expansionCost(true,0)
  await send(seed.approve(a.Workshop, land + pen))
  await send(workshop.unlockPlot(1,land))
  await alignClearMaturity(provider,home,0n,m.speed)
  await send(workshop.unlockPen(0,pen))
  await restore()
  assert.equal(await items.balanceOf(who,7005),0n)
  await send(workshop.drawWater(7003))
  await send(workshop.fillTrough(0))
  const wear = await workshop.wear(who, 7003)
  assert.ok(wear > 0n)
  await send(items.safeTransferFrom(who, owner, 7003, 1, '0x'))
  assert.equal(await workshop.wear(owner, 7003), wear)
  await assert.rejects(workshop.claimToolAt.staticCall(2, 7003))
  const [, , quote] = await at('OfficialStore').quote(a.Items, 7003)
  assert.equal(quote.sale, parseEther('20'))
  await send(seed.approve(a.Workshop, quote.sale))
  await send(workshop.buyToolAt(2, 7003, quote.sale, quote.version))
  assert.equal(await items.balanceOf(who, 7003), 1n)
  assert.equal(await workshop.wear(who, 7003), 0n)
  assert.equal(await seed.balanceOf(a.BuybackTreasury), land + pen + quote.sale)

  const start = await at('RoundPolicy').start()
  async function dawn(day) {
    const at = start + day * (1800n / BigInt(m.speed))
    await provider.send('evm_setNextBlockTimestamp', ['0x' + at.toString(16)])
    await provider.send('evm_mine', [])
    assert.equal(await board.currentDay(), day)
  }
  async function offer(predicate) {
    let next = await board.currentDay() + 1n
    for (let i = 0; i < 64; ++i) {
      await dawn(next++)
      for (const id of [1, 2, 3]) {
        const task = await board.dailyTask(id)
        if (predicate(task)) return task
      }
    }
    throw Error('Expected a matching NPC offer in 64 days')
  }
  async function deliver(task) {
    const before = await seed.balanceOf(who)
    await send(board.deliver(task.npcId, task.day))
    assert.equal(await seed.balanceOf(who) - before, task.reward)
    assert.equal((await board.activeTasks(who)).length, 0)
  }
  assert.equal(await board.npcCount(), 3n)
  await send(seed.approve(a.Homestead, parseEther('18')))
  await assert.rejects(home.buyAtPrice.staticCall(3000, 2, parseEther('5')))
  await send(home.buyAtPrice(3000, 2, parseEther('10')))
  await send(home.buyAtPrice(3001, 1, parseEther('8')))
  const water = await offer(task => task.kind === 1n)
  // This crop stays in the ground long enough for all three distinct days.
  await send(home.plant(0, 1))
  await send(workshop.drawWater(7002))
  await send(board.accept(water.npcId, water.day))
  await assert.rejects(board.accept.staticCall(water.npcId, water.day))
  await assert.rejects(board.deliver.staticCall(water.npcId, water.day))
  let charges=3n
  for (let i = 0n; i < 3n; ++i) {
    if (i) await dawn(water.day + i)
    const weather=await home.weatherForDay(1,water.day+i)
    if (weather===1n || weather===2n) {
      await assert.rejects(home.water.staticCall(0))
      await send(board.recordRain())
    } else {
      await send(home.water(0))
      --charges
    }
    assert.equal((await board.activeTasks(who))[0].progress, i + 1n)
  }
  await deliver(water)
  assert.equal(await workshop.usesLeft(who,7002),charges)
  await advanceTicks(provider,900n,m.speed)
  await send(home.harvest(0))
  const target = await home.duration(0, 1)
  await alignClearMaturity(provider,home,target,m.speed,[0n,720n,1500n,1600n,1700n,1800n])
  for(const plot of [0,1]) await send(home.plant(plot,0))
  await advanceTicks(provider,720n,m.speed)
  for(const plot of [0,1]) {
    if(!await workshop.usesLeft(who,7002)) await send(workshop.drawWater(7002))
    await send(home.water(plot))
  }
  await advanceTicks(provider,750n,m.speed)
  for(const plot of [0,1]) {
    if(!(await home.inspect(who,plot)).mature) {
      if(!await workshop.usesLeft(who,7002)) await send(workshop.drawWater(7002))
      await send(home.water(plot))
    }
  }
  await advanceTicks(provider,400n,m.speed)
  // The two ripe crops only count as production at harvest, after the order is accepted.
  const wheat = await offer(task => task.item === 4000n)
  await send(board.acceptAtTerms(wheat.npcId, wheat.day, wheat.units, wheat.reward))
  assert.equal(wheat.reward,parseEther('20'))
  const beforeHarvest = await workshop.wear(who,7006)
  await send(home.harvest(0))
  assert.equal(await workshop.wear(who,7006),beforeHarvest+1n)
  await send(items.safeTransferFrom(who,owner,7006,1,'0x'))
  assert.equal(await workshop.wear(owner,7006),beforeHarvest+1n)
  await assert.rejects(workshop.claimToolAt.staticCall(2,7006))
  await assert.rejects(home.harvest.staticCall(1))
  const [, , replacement] = await at('OfficialStore').quote(a.Items,7006)
  assert.equal(replacement.sale,parseEther('20'))
  await send(seed.approve(a.Workshop,replacement.sale))
  await send(workshop.buyToolAt(2,7006,replacement.sale,replacement.version))
  assert.equal(await workshop.wear(who,7006),0n)
  await send(home.harvest(1))
  assert.equal(await workshop.wear(who,7006),1n)
  const harvested = await farm.balanceOf(who, 4000)
  assert.ok(harvested >= 5n)
  await deliver(wheat)
  assert.equal(await farm.balanceOf(who, 4000), harvested - 5n)
  const expiring = await offer(task => task.reward > 0n && task.reward <= parseEther('10'))
  await send(board.accept(expiring.npcId, expiring.day))
  assert.equal((await board.availability(who)).walletReserved, expiring.reward)
  assert.equal(expiring.expiresDay - expiring.day, 7n)
  await dawn(expiring.expiresDay)
  assert.equal((await board.activeTasks(who)).length, 0)
  assert.equal((await board.availability(who)).walletReserved, 0n)
  await assert.rejects(board.deliver.staticCall(expiring.npcId, expiring.day))
  assert.equal(await seed.balanceOf(who), parseEther('362') - land - pen - replacement.sale + water.reward + wheat.reward)
})

test('atomic wallet capabilities must already be enabled for this account on Base Sepolia',async()=>{
  const who='0x0000000000000000000000000000000000000001'
  for(const status of ['unsupported','ready','supported']) {
    const wallet={request:async({method,params})=>{
      assert.equal(method,'wallet_getCapabilities')
      assert.deepEqual(params,[who,['0x14a34']])
      return {'0x14a34':{atomic:{status}}}
    }}
    assert.equal(await supportsAtomic(wallet,who),status==='supported')
  }
  assert.equal(await supportsAtomic({request:async()=>{throw Error('Unavailable')}},who),false)
})

test('five verified atomic groups reduce 22 actions to 16 requests without batching creations',()=>{
  const rows=actions.map((action,i)=>({action,hash:'0x'+String(i+1).padStart(64,'0')}))
  validateGroups(rows)
  for(const group of atomicGroups){
    const start=actions.indexOf(group[0])
    for(let i=1;i<group.length;i++) rows[start+i].hash=rows[start].hash
  }
  validateGroups(rows)
  assert.equal(new Set(rows.map(r=>r.hash)).size,16)
  validateGroups(rows.slice(0,-1)) // Relay funding alone is a valid non-atomic checkpoint.
  assert.throws(()=>validateGroups(rows.slice(0,12)),/Incomplete/)
  assert.throws(()=>validateGroups([...rows,{action:'open MockUSDT',hash:'0x'+'ff'.repeat(32)}]),/Invalid checkpoint sequence/)
  assert.throws(()=>validateGroups([rows[0],{...rows[1],hash:rows[0].hash}]),/Incomplete/)
  rows.at(-1).hash=rows[0].hash
  assert.throws(()=>validateGroups(rows),/Invalid checkpoint sequence/)
})

test('wallet_sendCalls omits empty relay data and includes exactly one Circle USDC call',async()=>{
  const deployer='0x'+'11'.repeat(20)
  const addresses={Genesis:'0x'+'22'.repeat(20),RoundRandomness:'0x'+'33'.repeat(20),USDC:circleUSDC}
  const value=parseEther('0.0039')
  const activation={to:addresses.Genesis,data:priceCall()}
  const group=atomicGroups.find(steps=>steps[0]==='fund')
  const id='0x42',hash='0x'+'ef'.repeat(32)
  for(const funding of [{to:addresses.RoundRandomness,value},{to:addresses.RoundRandomness,value,data:'0x'}]){
    const m={deployer,addresses,budgetWei:value.toString(),receipts:actions.slice(0,fundIndex)}
    let sent=0,review
    const wallet={request:async({method,params})=>{
      if(method==='eth_accounts')return [deployer]
      if(method==='eth_chainId')return '0x14a34'
      if(method==='wallet_getCallsStatus')return {id,status:200,atomic:true,chainId:'0x14a34',
        receipts:[{status:'0x1',transactionHash:hash}]}
      assert.equal(method,'wallet_sendCalls')
      ++sent
      const {calls}=params[0]
      // MetaMask accepts an omitted data field but rejects the empty hex string.
      for(const call of calls)if('data' in call)assert.match(call.data,/^0x[0-9a-f]+$/)
      assert.deepEqual(calls,[
        {to:addresses.RoundRandomness,value:'0x'+value.toString(16)},
        {...activation,value:'0x0'}
      ])
      assert.deepEqual(calls,review)
      return {id}
    }}
    const submit=txs=>submitBatch(wallet,m,group,txs,{
      beforeSend:(_,tx)=>{review=structuredClone(tx.calls)},save:()=>{}
    })
    await assert.rejects(submit([{...funding,data:'0x00'},activation]),/transaction data/)
    await assert.rejects(submit([funding,activation,activation]),/Unexpected atomic/)
    for(const data of [undefined,'0x']){
      await assert.rejects(submit([funding,{...activation,data}]),/transaction data/)
    }
    for(const data of [priceCall(deployer),priceCall(circleUSDC,2_000_000n)]){
      await assert.rejects(submit([funding,{...activation,data}]),/USDC call/)
    }
    m.addresses.USDC=deployer
    await assert.rejects(submit([funding,activation]),/USDC address/)
    m.addresses.USDC=circleUSDC
    assert.equal(sent,0)
    assert.equal(await submit([funding,activation]),hash)
    assert.equal(sent,1)
  }
})

test('atomic wallet checks all destinations and value, persists the batch ID and never retries an ambiguous send',async()=>{
  const deployer='0x0000000000000000000000000000000000000001'
  const addresses={Genesis:'0x0000000000000000000000000000000000000002',
    RoundRandomness:'0x0000000000000000000000000000000000000003',USDC:circleUSDC}
  const m={deployer,addresses,receipts:actions.slice(0,fundIndex),budgetWei:'390'}
  const calls=[{to:addresses.RoundRandomness,value:390n},{to:addresses.Genesis,data:priceCall()}]
  const id='0x31',hash='0x'+'ef'.repeat(32)
  let sent=0,saved
  const wallet={request:async({method,params})=>{
    if(method==='eth_accounts')return [deployer]
    if(method==='eth_chainId')return '0x14a34'
    if(method==='wallet_sendCalls'){
      ++sent
      assert.equal(params[0].atomicRequired,true)
      assert.equal(params[0].from,deployer)
      assert.equal(params[0].chainId,'0x14a34')
      assert.equal(params[0].calls[0].value,'0x186')
      return {id}
    }
    assert.equal(method,'wallet_getCallsStatus')
    assert.equal(saved.pendingBatch,id)
    assert.equal(params[0],id)
    return {id,status:200,atomic:true,chainId:'0x14a34',receipts:[{status:'0x1',transactionHash:hash}]}
  }}
  const submit=txs=>submitBatch(wallet,m,atomicGroups[3],txs,{save:r=>{saved=structuredClone(r)}})
  await assert.rejects(submit([{...calls[0],to:deployer},...calls.slice(1)]),/destination/)
  await assert.rejects(submit([{...calls[0],value:500n},...calls.slice(1)]),/transfer amount/)
  await assert.rejects(submit([calls[0],{...calls[1],value:1n}]),/transfer amount/)
  assert.equal(sent,0)
  assert.equal(await submit(calls),hash)
  assert.equal(await batchHash(wallet,saved.pendingBatch),hash)
  await assert.rejects(submit(calls),/Unexpected atomic/)
  const status=await wallet.request({method:'wallet_getCallsStatus',params:[id]})
  for(const bad of [{atomic:false},{id:'0x22'},{chainId:'0x1'},{status:500},{receipts:[]}]) {
    await assert.rejects(batchHash({request:async()=>({...status,...bad})},id))
  }
  assert.equal(sent,1)
})

test('a failed batch is unlocked only by a new review of a definitive failure',async()=>{
  const id='0x01',transactionHash='0x'+'aa'.repeat(32)
  const failure={id,chainId:'0x14a34',atomic:true,status:500,receipts:[{status:'0x0',transactionHash}]}
  const status=answer=>({request:async()=>answer})
  const confirmed={getTransactionReceipt:async()=>({status:0,blockNumber:18}),getBlockNumber:async()=>19}
  await assert.rejects(batchHash(status(failure),id))
  await assert.rejects(batchHash(status(failure),id,1,{...confirmed,getBlockNumber:async()=>18}))
  await assert.rejects(batchHash(status({...failure,status:600}),id,1,confirmed))
  assert.equal(await batchHash(status(failure),id,1,confirmed),null)
  const refused={...failure,status:400,receipts:[]}
  assert.equal(await batchHash(status(refused),id,1,confirmed),null)
  await assert.rejects(batchHash(status(refused),id))
})

test('creation simulation and wallet gas use the same ceiling and fail closed',async()=>{
  const from='0x0000000000000000000000000000000000000001'
  const request={data:'0x6000'}
  const bounded={estimateGas:async tx=>{
    assert.deepEqual(tx,{data:'0x6000',from,gasLimit:16_777_216n})
    return 15_200_000n
  }}
  assert.equal(await estimateCreation(bounded,request,from),16_777_216n)
  await assert.rejects(estimateCreation({estimateGas:async()=>16_777_217n},request,from),/outside/)
  await assert.rejects(estimateCreation({estimateGas:async()=>{throw Error('Simulation failed')}},request,from),/Simulation failed/)
  const guarded=guardedWallet({request:async()=>assert.fail('unexpected wallet request')},{deployer:from,addresses:{},receipts:[]})
  await assert.rejects(guarded.request({method:'eth_sendTransaction',params:[{from,...request,gas:'0x1000001'}]}),/Gas limit out of range/)
})

test('Ver. 005 refuses RC1, RC2, RC3, RC4, RC5, RC6 and all Ver. 003 signing and recovery packages before any wallet or RPC request',async()=>{
  const account='0x0000000000000000000000000000000000000001'
  assert.equal(releaseTag,'ver-005-dev')
  assert.deepEqual(previousTags,['ver-004-rc6','ver-004-rc5','ver-004-rc4','ver-004-rc3','ver-004-rc2','ver-004-rc1','ver-003-rc5','ver-003-rc4','ver-003-rc3','ver-003-rc2','ver-003-rc1'])
  const wallet={request:async()=>assert.fail('unexpected wallet call')}
  const {restorePrefix}=await import('./deploy-core.mjs')
  for(const tag of previousTags){
    const edition=tag.slice(-3)
    const expected=new RegExp(edition.toUpperCase())
    assert.throws(()=>kitData(tag,account,{}),expected)
    assert.throws(()=>session(wallet,{tag,speed:10}),expected)
    await assert.rejects(deployRound({},'sepolia',tag),expected)
    await assert.rejects(selectRound({},'sepolia',tag,true),expected)
    await assert.rejects(restorePrefix({}, {}, {tag:releaseTag}, {tag}),expected)
  }
  for(const tag of [undefined,'qa-002','ver-003','ver-004-rc8','ver-003-rc6','other']){
    assert.throws(()=>kitData(tag,account,{}),/Ver\. 004 RC7/)
    assert.throws(()=>session(wallet,{tag,speed:10}),/Ver\. 004 RC7/)
    await assert.rejects(deployRound({},'sepolia',tag),/Ver\. 004 RC7/)
    await assert.rejects(selectRound({},'sepolia',tag,true),/Ver\. 004 RC7/)
    await assert.rejects(restorePrefix({}, {}, {tag:releaseTag}, {tag}),/Ver\. 004 RC7/)
  }
})

test('Ver. 005 checks inventory burning, live balance, revision guards, pen snapshots and disposal before signing',()=>{
  // Use compiler-style tuple[] outputs. Ethers omits the default mutability.
  const abi=methods=>JSON.parse(new Interface(methods).formatJson()).map(f=>({stateMutability:'nonpayable',...f}))
  const quote='function disposalFee(uint8) view returns (uint256)'
  const clear='function clearDeadAnimalAt(uint8,uint8,uint256)'
  const crop='(uint32,uint16,uint16,uint8,uint8,uint8,uint8)'
  const breed='(uint16,uint16,uint8,uint8,uint8,uint8,uint8,uint8)'
  const exits=['function withdraw(address,address,uint256)','function withdraw721(address,address,uint256)',
    'function withdraw1155(address,address,uint256,uint256)']
  const modules={
    Seed:abi(['function MAX_SUPPLY() view returns(uint256)','function monetary() view returns(address)','function bindMonetary(address)']),
    MonetaryPolicy:abi(['function seed() view returns(address)','function shop() view returns(address)','function initialized() view returns(bool)',
      'function village() view returns(address)','function questCash() view returns(uint256)',
      'function consumeFood(address,uint256,uint256)',
      'function buyMeal(uint8,uint64,uint256,uint256)','function fundEvent(address,uint256,bytes32)',
      'function npc() view returns(uint256)','function initialize()','function pools(uint256) view returns(uint128,uint128)',
      ...['game','goods','owner'].map(n=>'function '+n+'() view returns(address)'),
      ...['ops','strategy','market','liquidity','lastDay','lastSlot','dailyBudget','issuedToday','activityBps','unallocated'].map(n=>'function '+n+'() view returns(uint256)'),
      ...['taxBps','rateBps','target'].map(n=>'function '+n+'() view returns(uint16)'),
      'function kitchen() view returns(uint16,uint16,uint16,uint16)','function setKitchen(uint16,uint16,uint16,uint16)',
      'function lastMealDay() view returns(uint256)','function lastMeals() view returns(uint256)',
      'function dayLimit() view returns(uint128)','function shares(uint256) view returns(uint16)',
      'function terms(uint256) view returns(uint32,uint32,uint16,uint16,bool,uint64,uint64,uint32)',
      'function pendingReserve() view returns(uint256,uint256,bytes32)',
      'function configure(uint16,uint16,uint128,uint16,uint16[5])','function setConsumption(uint256,uint16,bool)',
      'function withdrawOperations(address,uint256,bytes32)','function queueReserve(uint256,bytes32)',
      'function releaseReserve()','function cancelReserve()','function settle()',
      'function quote(uint256,bool,uint128) view returns(uint256,uint256,uint256)',
      'function trade(uint256,bool,uint128,uint256,uint256)']),
    Treasury:abi(exits), BuybackTreasury:abi(exits), CharacterVault:abi(exits),
    OfficialStore:abi([...exits,'function burnProduce(uint256,uint256,uint256,uint256)',
      'function animalTerms(uint8) view returns(uint16[4],uint16,uint32,uint64,uint256,uint256)',
      'function setAnimalTerms(uint8,uint16[4],uint16,uint32,uint64)',
      'function animalQuote(uint256) view returns(uint256,uint64,uint8,uint8)',
      'function sellAnimalAt(uint256,uint256,uint256,uint64)']),
    EstateFactory:abi(['function createPlots() returns(address)']),
    Houses:abi(['function ownerOf(uint256) view returns(address)','function tokensOf(address) view returns(uint256[])','function designOf(uint256) view returns(uint32)','function serialOf(uint256) view returns(uint32)']),
    Farms:abi(['function ownerOf(uint256) view returns(address)','function tokensOf(address) view returns(uint256[])','function designOf(uint256) view returns(uint32)','function serialOf(uint256) view returns(uint32)']),
    FarmSupport:abi(['function estates() view returns(address)','function createRoster() returns(address)']),
    BalanceFactory:abi(['function support() view returns(address)','function implementation() view returns(address)','function usdc() view returns(address)']),
    RoundFactory:abi(['function balanceFactory() view returns(address)','function usdc() view returns(address)']),
    USDC:abi(['function symbol() view returns(string)','function decimals() view returns(uint8)',
      'function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)',
      'function approve(address,uint256) returns(bool)']),
    Marketplace:abi(['function feeRevision() view returns(uint64)','function setFee(uint256,uint64)',
      'function listAtFee(address,uint256,uint128,uint128,uint64,uint256) returns(uint256)']),
    NpcBoard:abi(['function acceptAtTerms(uint256,uint256,uint256,uint256)',
      'function questTerms(uint256) view returns(uint16,uint16)',
      'function setQuestTerms(uint256,uint16,uint16,uint64)','function questRevision() view returns(uint64)','function setQuestScale(uint16,uint64)']),
    RoundPolicy:abi(['function retireForStore(uint256,address)','function initialSpeed() view returns(uint8)','function speedRevision() view returns(uint64)',
      'function setSpeed(uint8,uint64)','function animalNFT() view returns(address)',
      'function maxLifespan(uint256) view returns(uint32)','function setMaxLifespan(uint256,uint32,uint64)',
      'function lifespanRevision() view returns(uint64)',
      'function liveCount() view returns(uint256)','function serialAt(address,uint8,uint8) view returns(uint256)',
      'function animalCareTraits(uint256) view returns((uint32,uint32,uint32,uint32,uint16,uint8,uint8,uint32))',
      'function animalView(uint256) view returns(address,uint8,uint8,uint8,uint256,uint256,uint256,uint8,uint256,uint256)',
      'function animalSale(uint256) view returns(uint256,uint64,uint16,uint256)',
      'function cancelAnimal(uint256)',
      'function listAnimal(uint256,uint256,uint64,uint256)','function buyAnimal(uint256,uint256,uint8,uint256,uint256)',
      'function disposeAnimal(uint256,uint256)','function withdrawAnimal(uint256)','function restable(uint256,uint8,uint8)',
      'function onERC1155Received(address,address,uint256,uint256,bytes) returns(bytes4)']),
    Genesis:abi(['function paidDraw() view returns(address)','function activate(address,uint256,uint256)',
      'function activateAndDraw(address,uint256,uint256)','function drawGenesisBundle(uint8)','function requestAdminBundle()','function bundled(uint256) view returns(bool)']),
    Workshop:abi(['function wellPeriod(address) view returns(uint32)','function penCare(address,uint8) view returns(uint32,uint32,uint32,uint16)',
      'function expansionOf(uint256) view returns(uint8,uint8)','function unlockChecked(bool,uint8,uint256,uint256)','function spendSickle(address)','function craftAtCost(uint256,uint256,uint256)',
      'function penRules(address,uint8) view returns(uint32,uint16,uint8,uint8,uint8,uint8)']),
    Wildlife:abi([quote,clear,'function buyAnimalAtPrice(uint8,uint256)']),
    Homestead:abi(['function cropland() view returns(address)','function farmRoster() view returns(address)','function farmKey(address) view returns(uint256)',
      'function animalAppraisal() view returns(address)','function balanceRules() view returns(address)','function buyAtPrice(uint256,uint256,uint256)',
      'function equipStarter(address,uint8,uint256)','function unlockCatalog() view returns(address)','function grantUnlock(address,uint256,uint8,uint8,uint8,uint8)','function cropExpiresAt(address,uint8) view returns(uint256)']),
    Habitat:abi(['function petRevision() view returns(uint64)',
      'function petFarm(uint256) view returns(uint256)','function visitFarm(address) view returns(uint256)',
      'function equippedForFarm(address) view returns((uint256,uint32,uint64)[])',
      'function individual(uint256) view returns(uint64,uint64,uint16,bool)',
      'function petOdds() view returns(uint256)','function petTuning() view returns(uint48)',
      'function setPetTuning(uint256,uint48,uint64)',
      'function equipLimit() view returns(uint8)','function setEquipLimit(uint8,uint64)',
      'function setEquipped(uint256,bool)','function equipped(address) view returns((uint256,uint32,uint64)[])',
      'function spawnRule(uint8) view returns((uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool))',
      'function setSpawnRule(uint8,(uint32,uint8,uint16,uint16,uint8,uint8,uint8,uint16,uint8,bool),uint64)',
      'function repairPrice() view returns(uint256)',
      'function repaired(address,uint8) view returns(bool)',
      'function repair(uint8,uint256)',
      'function setRepairPrice(uint256,uint64)',
      'function scoutPool(address) view returns(uint8,uint80)',
      'function visitLimit(address) view returns(uint8)',
      'function scoutCooldown() view returns(uint16)',
      'function setScoutCooldown(uint16,uint64)',
      'function petAttributes(uint8) view returns(string)',
      'function petRule(uint8) view returns((uint8,uint8,uint8,uint8),uint16,uint16,uint256)',
      'function setPetRule(uint8,(uint8,uint8,uint8,uint8),uint16,uint16,uint256,uint64)',
      'function visitMeal(address) view returns((uint8,uint8,uint8,uint8),uint16)']),
    TalentLogic:abi(['function ratesForTags(address,uint8,uint64) view returns(uint256,uint256)','function itemRevision() view returns(uint64)',
      'function effectBps(uint256) view returns(uint16)','function fill(uint256) view returns(uint16,uint8)',
      'function durability(uint256) view returns(uint32)','function materialCost(uint256) view returns(uint16)',
      'function setEffectBps(uint256,uint16,uint64)','function setFill(uint256,uint16,uint8,uint64)',
      'function setDurability(uint256,uint32,uint64)','function setMaterialCost(uint256,uint16,uint64)']),
    Farm:abi(['function safeTransferFrom(address,address,uint256,uint256,bytes)',
      'function issueBeer(address,uint256)']),
    FarmBalance:abi(['function initialize(address,address)',
      'function setPalette(uint8,uint112,uint168,uint64)','function paletteAt(uint8,uint64) view returns(uint112,uint168)',
      'function onERC1155Received(address,address,uint256,uint256,bytes) returns(bytes4)',
      'function home() view returns (address)','function balanceRevision() view returns(uint64)',
      'function weatherRevision() view returns(uint64)',
      'function cropCare(uint8) view returns(uint16,uint16,uint16,uint8)',
      'function setCropCare(uint8,uint16,uint16,uint16,uint8,uint64)',
      'function animalCare(uint8) view returns(uint32,uint32,uint32,uint32,uint16)',
      'function setAnimalCare(uint8,uint32,uint32,uint32,uint32,uint16,uint64)',
      'function penFeeding(address,uint8) view returns(uint32,uint32,uint32,uint32,uint16)',
      'function feederPrice() view returns(uint32)',
      'function setFeederPrice(uint32,uint64)',
      'function feederUnlocked(address,uint8) view returns(bool)',
      'function unlockFeeder(uint8,uint32)',
      'function withdrawFeed(uint8)',
      'function feedStock(address,uint8) view returns(uint16,uint256,uint8)',
      'function feederState(address,uint8,uint8) view returns(uint8,uint256,uint256)',
      'function disposalRule() view returns(uint16,uint16,uint16)',
      'function setDisposalRule(uint16,uint16,uint16,uint64)',
      'function expansion(bool,uint8) view returns(uint256,uint256)',
      'function setExpansion(bool,uint8,uint256,uint256,uint64)',
      'function actionWear(uint256) view returns(uint16)',
      'function setActionWear(uint256,uint16,uint64)',
      'function starterCounts() view returns(uint8,uint8,uint8)',
      'function setStarterCounts(uint8,uint8,uint8,uint64)',
      'function encounterRate() view returns(uint16)',
      'function setEncounterRate(uint16,uint64)',
      'function wellRecovery() view returns(uint32)',
      'function setWellRecovery(uint32,uint64)',
      'function troughRule() view returns(uint32,uint16)',
      'function setTroughRule(uint32,uint16,uint64)',
      'function weights(uint8,uint8,uint256) view returns(uint8,uint8,uint8)',
      'function setWeights(uint8,uint8,uint8,uint8,uint8,uint64)',
      'function productionRates(uint8,uint256) view returns(uint16,uint16)',
      'function setProductionRates(uint8,uint16,uint16,uint64)',
      'function cropRule(uint8) view returns('+crop+',uint8)',
      'function breedRule(uint8) view returns('+breed+',uint16,uint8)',
      'function setCropRule(uint8,'+crop+',uint8,uint64)',
      'function setBreedRule(uint8,'+breed+',uint16,uint8,uint64)'])
  }
  for(const name of ['Homestead','Wildlife','Habitat','Workshop','RoundPolicy','FarmBalance','NpcBoard'])
    modules[name].push(...abi(['function atFarm(uint256,bytes) returns(bytes)']))
  checkReleaseInterface(releaseTag,modules)
  assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,
    MonetaryPolicy:modules.MonetaryPolicy.filter(f=>f.name!=='consumeFood')}),/consumeFood/)
  checkReleaseInterface(releaseTag,Object.fromEntries(Object.entries(modules).map(([name,abi])=>[name,{abi}])))
  for(const legacy of ['MockUSDC','MockUSDT']) {
    assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,[legacy]:modules.USDC}),/Unsupported admission currency/)
  }
  for(const method of ['function faucet()','function claimed(address) view returns(bool)','function mint(address,uint256)']) {
    const withFaucet={...modules,USDC:[...modules.USDC,...abi([method])]}
    assert.throws(()=>checkReleaseInterface(releaseTag,withFaucet),/external token interface/)
  }
  for(const [name,methods] of Object.entries(modules)) {
    for(const missing of methods) {
      assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,[name]:methods.filter(m=>m!==missing)}),
        new RegExp('005.*'+name+'.'+missing.name))
    }
  }
  for(const signature of ['liveCount() view returns(uint64)','serialAt(address,uint8) view returns(uint256)',
    'animalCareTraits(uint256) view returns(uint32,uint32,uint32,uint32,uint16,uint8,uint8,uint32)',
    'animalCareTraits(uint256) view returns((uint32,uint32,uint32,uint32,uint8,uint8,uint8,uint32))',
    'cancelAnimal(uint256) payable','cancelAnimal(uint256,uint256)']){
    const [wrong]=abi(['function '+signature])
    const changed=modules.RoundPolicy.map(m=>m.name===wrong.name?wrong:m)
    assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,RoundPolicy:{abi:changed}}),
      new RegExp('RoundPolicy[.]'+wrong.name))
  }
  for(const methods of [[quote,clear+' payable'],[quote,clear.replace(',uint256','')],
    [quote.replace('view',''),clear],[quote.replace('uint256','uint8'),clear]]){
    assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,Wildlife:abi([...methods,'function buyAnimalAtPrice(uint8,uint256)'])}),/005.*Wildlife/)
  }
  for(const vault of ['Treasury','OfficialStore','BuybackTreasury','CharacterVault']){
    for(const name of ['withdraw','withdraw721','withdraw1155']){
      assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,[vault]:modules[vault].filter(f=>f.name!==name)}),
        new RegExp(vault+'[.]'+name))
    }
  }
  for(const method of ['burnProduce(uint256,uint256)','burnProduce(uint256,uint256,uint256,uint256) payable',
    'burnProduce(uint256,uint256,uint256,uint256) returns(uint256)']) {
    assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,OfficialStore:abi(['function '+method])}),
      /OfficialStore\.burnProduce/)
  }
  for (const signature of ['animalCare(uint8) view returns(uint32,uint32)',
    'feederState(address,uint8,uint8) view returns(uint8,uint256,uint16,uint256,bool)',
    'feederState(address,uint8,uint8) view returns(uint8,uint256,uint16,uint256)',
    'feedStock(address,uint8) view returns(uint16,uint256)', 'withdrawFeed(uint8,uint8)',
    'unlockFeeder(uint8)', 'unlockFeeder(uint8,uint256)', 'setFeederPrice(uint32)']) {
    const [wrong]=abi(['function '+signature])
    const changed=modules.FarmBalance.map(m=>m.name===wrong.name?wrong:m)
    assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,FarmBalance:changed}),new RegExp('FarmBalance.'+wrong.name))
  }
  const withoutRevision=modules.FarmBalance.filter(entry=>entry.name!=='setBreedRule').concat(abi(['function setBreedRule(uint8,'+breed+',uint16,uint8)']))
  assert.throws(()=>checkReleaseInterface(releaseTag,{...modules,FarmBalance:withoutRevision}),/setBreedRule/)
  assert.equal(disposalQuote(151,[700,1,20]),parseEther('10'))
  assert.equal(disposalQuote(100,[0,0,0]),0n)
  for(const [cost,fee] of [[5,2],[59,2],[60,3],[199,9],[200,10],[65535,10]]){
    assert.equal(disposalQuote(cost),parseEther(String(fee)))
  }
})
