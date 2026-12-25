// Run after a release build: node scripts/gas-play.mjs [baseline.json] > result.json
// Compare builds using the same script, config, Anvil version, accounts and clock.
// Only the local child Anvil is used. No active deployment or signing key is read.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {AbiCoder,Contract,JsonRpcProvider,id,parseEther as seed} from 'ethers'
import {releaseTag} from './deploy-core.mjs'
import {deployRound,directory,json} from './rounds.mjs'
import {alignClearMaturity,advanceTicks} from './prepare.mjs'

const digest=value=>createHash('sha256').update(JSON.stringify(value,(_,v)=>
  typeof v==='bigint'?v.toString():v)).digest('hex')

// Fresh temporary directory and node per run. Lock timestamps across slow hosts.
async function local(run) {
  const server=createServer().listen(0,'127.0.0.1')
  await once(server,'listening')
  const {port}=server.address()
  server.close()
  await once(server,'close')
  const root=mkdtempSync(join(tmpdir(),'blockshire-gas-'))
  const node=spawn('anvil',['--silent','--hardfork','cancun','--host','127.0.0.1',
    '--port',String(port),'--chain-id','31337','--timestamp','1767225600'])
  node.stderr.pipe(process.stderr)
  let provider
  try {
    await once(node,'spawn')
    const url='http://127.0.0.1:'+port
    for(let i=0;i<100;++i){
      assert.equal(node.exitCode,null,'Local Anvil exited')
      try {
        const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({jsonrpc:'2.0',method:'eth_chainId',params:[],id:1})})
        if((await response.json()).result==='0x7a69')break
      } catch {}
      if(i===99)throw Error('Anvil startup timed out')
      await delay(40)
    }
    provider=new JsonRpcProvider(url,undefined,{batchMaxCount:1,cacheTimeout:-1,pollingInterval:40})
    const version=await provider.send('web3_clientVersion',[])
    assert.match(version,/anvil/i)
    await provider.send('anvil_setBlockTimestampInterval',[0])
    return await run(provider,root,version)
  } finally {
    provider?.destroy()
    node.kill()
    rmSync(root,{recursive:true,force:true})
  }
}

async function play(provider,root,version) {
  const [admin,grower,buyer]=await Promise.all([0,1,2].map(i=>provider.getSigner(i)))
  const who=grower.address, customer=buyer.address
  const genesis=json('config/genesis.dashboard.json')
  const {addresses:a,buildSha256}=await deployRound(admin,'local',releaseTag,{speed:1,genesis,root})
  const abi=json(join(directory('local',releaseTag,root).dir,'abi.json'))
  const at=(k,actor=grower)=>new Contract(a[k],abi[k],actor)
  const game=at('Genesis'),home=at('Homestead'),tools=at('Workshop'),ranch=at('Wildlife')
  const money=at('Seed'),farm=at('Farm'),policy=at('RoundPolicy'),market=at('Marketplace')
  const ledger=at('MonetaryPolicy')
  const village=new Contract(await ledger.village(),
    json('out/VillageEconomy.sol/VillageEconomy.json').abi,grower)
  const gas={},events={},states={}
  // The public factory now creates a reader before the treasury. Its CREATE
  // address moved. Only normalize its two indexed SEED Transfer positions,
  // using the independently verified world binding, never the numeric amount.
  const treasury='0x'+a.BuybackTreasury.slice(2).toLowerCase().padStart(64,'0')
  const transfer=id('Transfer(address,address,uint256)')
  function eventRow(log) {
    const topics=[...log.topics]
    if(log.address===a.Seed && topics[0]===transfer){
      for(const i of [1,2])if(topics[i]===treasury)topics[i]='@BuybackTreasury'
    }
    return [log.address,topics,log.data]
  }
  const send=async (name,job)=>{
    assert(!Object.hasOwn(gas,name))
    const receipt=await (await job).wait()
    assert.equal(receipt.status,1,name)
    gas[name]=Number(receipt.gasUsed)
    // Do not compare tx hashes, block hashes or log indexes across builds.
    events[name]=digest(receipt.logs.map(eventRow))
  }
  const checkpoint=async (name,reads)=>{states[name]=digest(await Promise.all(reads))}
  const time=async()=>Number((await provider.getBlock('latest')).timestamp)
  const goods=Array.from({length:27},(_,i)=>i<16?4000+i:5984+i)
  const pools=()=>goods.flatMap(k=>[ledger.pools(k),ledger.terms(k),farm.balanceOf(a.MonetaryPolicy,k)])
  await checkpoint('configuration',[ledger.kitchen(),ledger.taxBps(),ledger.rateBps(),ledger['target()'](),ledger.dayLimit(),
    village.vitalityRules(),village.beerRules(),village.demandRules(),village.budgets(),
    at('NpcBoard').globalBudget(),at('NpcBoard').walletBudget(),
    ...[0,1,2,3,4].flatMap(k=>[village.meal(k),ledger.shares(k)]),
    ...[1,2,3,4,5,6,7,8].map(k=>tools.expansionCost(false,k)),
    ...[0,1,2].map(k=>tools.expansionCost(true,k)),...goods.map(k=>village.seasonRule(k)),...pools()])

  for(const [prefix,actor] of [['player',grower],['customer',buyer]]){
    const dollar=new Contract(a.USDC,['function faucet()'],actor)
    await send(prefix+'.faucet',dollar.faucet())
    const [price,revision]=await game.quotes(a.USDC)
    await send(prefix+'.approve',at('USDC',actor).approve(a.Genesis,price))
    await send(prefix+'.activate',game.connect(actor).activate(a.USDC,price,revision))
  }
  await send('draw.bundle',game.drawGenesisBundle(7))
  for(const kind of [0,2,1]){
    const request=await game.requestOf(who,kind)
    const key=await at('RoundRandomness').vrfId(a.Genesis,request)
    await send('draw.answer.'+kind,at('Wrapper',admin).answer(key,0,{gasLimit:2700000}))
    assert.equal(await game.status(who,kind),4n)
  }
  assert(await home.canPlay(who))
  assert.equal(await money.balanceOf(who),0n)
  await checkpoint('start',[home.equipped(who),home.activeEffects(who),money.totalSupply(),
    money.balanceOf(a.MonetaryPolicy),at('USDC').balanceOf(a.Treasury)])

  // Finance these disposable actors from the existing operations account.
  // No fixture discounts, free mints, direct storage writes or modified game rules.
  for(const [name,target,amount] of [['player',who,'470'],['customer',customer,'30']]){
    await send(name+'.fund',ledger.connect(admin).withdrawOperations(target,seed(amount),id('Anvil gas fixture')))
  }
  for(const tool of [7002,7003,7004,7005,7006])await send('tool.'+tool,tools.claimTool(tool))
  const [plot,hoe]=await tools.expansionCost(false,1)
  const [pen,hammer]=await tools.expansionCost(true,0)
  assert.deepEqual([plot,pen],[seed('250'),seed('120')])
  await send('approve.workshop',money.approve(a.Workshop,plot+pen))
  await send('open.plot',tools.unlockChecked(false,1,plot,hoe))
  await send('approve.seed',money.approve(a.Homestead,seed('20')))
  await send('buy.seed',home.buy(3000,4))
  const due=((await home.duration(0,1))*90n+104n)/105n
  await alignClearMaturity(provider,home,due,1)
  for(const plot of [0,1])await send('plant.'+plot,home.plant(plot,0))
  await advanceTicks(provider,due/2n,1)
  await send('refill.can',tools.drawWater(7002))
  await send('water.batch',home.waterPlots([0,1]))
  await checkpoint('watered',[home.inspect(who,0),home.inspect(who,1),tools.usesLeft(who,7002),village.vitals(who)])
  await advanceTicks(provider,due-due/2n,1)
  for(const plot of [0,1])await send('harvest.'+plot,home.harvest(plot))
  assert.equal(await farm.balanceOf(who,4000),8n)
  const cycle=await ranch.cycle(0,1)
  await alignClearMaturity(provider,home,cycle,1,[0n,cycle,2n*cycle])
  await send('open.pen',tools.unlockChecked(true,0,pen,hammer))
  await send('refill.bucket',tools.drawWater(7003))
  await send('fill.trough',tools.fillTrough(0))
  await send('approve.chicken',money.approve(a.Wildlife,seed('45')))
  await send('buy.chicken',ranch.buyAnimal(0))
  const payload=AbiCoder.defaultAbiCoder().encode(['uint8','uint8','uint32'],[0,0,await policy.maxLifespan(5000)])
  await send('stable',farm.safeTransferFrom(who,a.RoundPolicy,5000,1,payload))
  for(const round of [1,2]){
    await send('feed.'+round,ranch.feedAnimalAt(0,0))
    await advanceTicks(provider,cycle,1)
    await send('collect.'+round,ranch.collectAt(0,0))
  }
  await checkpoint('collected',[ranch.animalOutcome(who,0,0),policy.serialAt(who,0,0),tools.trough(who,0),
    farm.balanceOf(who,4000),farm.balanceOf(who,6000),village.vitals(who)])
  await send('craft',tools.craft(6000))
  await alignClearMaturity(provider,home,due,1)
  await send('plant.again',home.plant(0,0))
  await send('water.single',home.water(0))
  await send('fertilize',home.fertilize(0))
  const {bed}=await home.inspect(who,0)
  assert(bed.watered && bed.fertilized)

  await send('approve.goods',farm.setApprovalForAll(a.Marketplace,true))
  await send('list',market.list(a.Farm,4000,3,seed('6'),(await provider.getBlockNumber())+50000))
  await send('approve.market',money.connect(buyer).approve(a.Marketplace,seed('6')))
  await send('buy.listing',market.connect(buyer).buy(1,1,seed('6'),customer))
  assert.equal(await farm.balanceOf(customer,4000),1n)
  assert.equal(await money.balanceOf(who),seed('40.88'))
  await send('brew',village.brew(1,1))
  assert.equal(await farm.balanceOf(who,6100),1n)
  await send('drink',village.drinkBeer(1))
  assert.equal(await farm.balanceOf(who,6100),0n)
  await assert.rejects(village.drinkBeer.staticCall(1))
  const [cost,price]=await village.quoteMeal(4)
  assert.deepEqual([cost,price],[seed('33.10'),seed('36.41')])
  await send('approve.meal',money.approve(a.MonetaryPolicy,price))
  await assert.rejects(ledger.buyMeal.staticCall(4,1,price-1n,(await time())+120))
  await send('feast',ledger.buyMeal(4,1,price,(await time())+120))
  assert.equal(await money.balanceOf(who),seed('4.47'))
  await checkpoint('feast',[home.inspect(who,0),village.effects(who),village.vitals(who),market.status(1),
    money.totalSupply(),money.balanceOf(who),money.balanceOf(customer),money.balanceOf(a.MonetaryPolicy),
    money.balanceOf(a.BuybackTreasury),ledger.liquidity(),ledger.unallocated(),village.salesCents(),
    ...[3000,4000,6000,6100].map(k=>farm.balanceOf(who,k)),...[4000,6000,4006].map(k=>ledger.pools(k))])
  await send('approve.pool',farm.setApprovalForAll(a.MonetaryPolicy,true))
  const sell=(await ledger.quote(4000,false,1)).total
  await send('pool.sell',ledger.trade(4000,false,1,sell,(await time())+120))
  const buy=(await ledger.quote(4001,true,1)).total
  await send('approve.carrot',money.approve(a.MonetaryPolicy,buy))
  await send('pool.buy',ledger.trade(4001,true,1,buy,(await time())+120))
  assert.equal(await money.balanceOf(who),seed('4.47')+sell-buy)
  await advanceTicks(provider,43200n,1)
  await send('day.close',ledger.settle())
  await send('eat',village.eat(4001,1,1))
  assert.equal(await farm.balanceOf(who,4001),0n)
  await checkpoint('final',[village.vitals(who),ledger.lastDay(),ledger.liquidity(),ledger.unallocated(),
    money.totalSupply(),money.balanceOf(a.MonetaryPolicy),ledger.market(),ledger.ops(),ledger.strategy(),
    village.budgets(),...pools()])
  return {version,genesis:digest(genesis),buildSha256,states,events,gas}
}

const result=await local(play)
if(process.argv[2]){
  const before=json(process.argv[2])
  for(const field of ['version','genesis','states','events'])assert.deepEqual(result[field],before[field],field)
  assert.deepEqual(Object.keys(result.gas),Object.keys(before.gas))
  for(const [name,value] of Object.entries(result.gas)){
    console.error(name,before.gas[name],value,value-before.gas[name])
  }
}
console.log(JSON.stringify(result,null,2))
