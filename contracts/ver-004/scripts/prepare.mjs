// A local UI fixture. Uses actual Anvil transactions and never changes the current pointer.
import { AbiCoder, Contract, id, parseEther } from 'ethers'
import { join } from 'node:path'
import { directory, json, selectRound } from './rounds.mjs'

// Local Anvil only. Mining more L2 blocks at one timestamp no longer advances production.
export async function advanceTicks(provider,ticks,speed) {
  const scale=BigInt(speed)
  if (scale<1n || scale>100n) throw Error('Expected live speed in 1–100')
  if (ticks<=0n) return
  const latest=await provider.send('eth_getBlockByNumber',['latest',false])
  const next=BigInt(latest.timestamp)+(ticks*2n+scale-1n)/scale
  await provider.send('evm_setNextBlockTimestamp',['0x'+next.toString(16)])
  await provider.send('evm_mine',[])
}

// Select dry test windows by advancing chain time only. Start, manual care,
// and each required maturity must be clear. Rain cannot be manually watered.
export async function alignClearMaturity(provider,home,duration,speed,offsets=[0n,duration/2n,duration]) {
  const tip=await home.gameTick()
  const epoch=await home.epochBlock()
  const first=(tip-epoch)/900n+1n
  for(let day=first;day<first+720n;day++) {
    const start=epoch+day*900n+100n
    const days=[...new Set(offsets.map(n=>(start+n-epoch)/900n))]
    let clear=true
    for(const d of days) if(await home.weatherForDay(1,d)!==0n){clear=false;break}
    if (!clear) continue
    await advanceTicks(provider,start-tip,speed)
    return
  }
  throw Error('No clear forecast found')
}

// Only for a disposable Anvil round. Explicit operating expenses finance the
// test actors. Discount two upgrades temporarily so the demo fits this budget.
export async function demoBudget(provider,at,grower,buyer) {
  if ((await provider.getNetwork()).chainId!==31337n ||
      !/anvil/i.test(await provider.send('web3_clientVersion',[]))) throw Error('Fixtures require local Anvil')
  const admin = await provider.getSigner(0)
  const policy = at('MonetaryPolicy',admin)
  const rules = at('FarmBalance',admin)
  const set = async (pen,index,amount,wear) =>
    (await rules.setExpansion(pen,index,amount,wear,await rules.balanceRevision())).wait()
  const restore=[]
  const reset=async()=>{while (restore.length) await set(...restore.pop())}
  try {
    for(const [pen,index,cost] of [[false,1,'200'],[true,0,'100']]){
      const [original,wear]=await rules.expansion(pen,index)
      await set(pen,index,parseEther(cost),wear)
      restore.push([pen,index,original,wear])
    }
    for(const [player,amount] of [[grower,'400'],[buyer,'100']]) {
      if(player) await (await policy.withdrawOperations(player,parseEther(amount),id('local demo expenses'))).wait()
    }
    return reset
  } catch(error) {
    await reset()
    throw error
  }
}

export async function prepare(provider, profile, tag, root) {
  if (profile !== 'local') throw Error('Fixtures require local Anvil')
  const m = await selectRound(provider,profile,tag,false,root)
  const {dir,active} = directory(profile,tag,root)
  if (json(active).roundId !== m.roundId) throw Error('Select this round first')
  const abi = json(join(dir,'abi.json'))
  const a = m.addresses
  const admin = await provider.getSigner(0)
  const grower = await provider.getSigner(1)
  const buyer = await provider.getSigner(2)
  const at = (name, signer=grower) => new Contract(a[name],abi[name],signer)
  // Faucet methods belong exclusively to the per-round Anvil fixture.
  const faucet=new Contract(a.USDC,['function faucet()','function claimed(address) view returns(bool)'],grower)
  const speed = await at('RoundPolicy').speed()
  const game = at('Genesis')
  const home = at('Homestead')
  const market = at('Marketplace')
  if (admin.address !== m.deployer || await at('Wrapper').operator() !== admin.address ||
      await game.admitted() !== 0n || await faucet.claimed(grower.address) ||
      await faucet.claimed(buyer.address)) throw Error('Use a fresh local round')
  async function send(job) {
    const receipt = await (await job).wait()
    if (receipt?.status !== 1) throw Error('Fixture transaction failed')
    return receipt
  }
  async function enter(player) {
    await send(faucet.connect(player).faucet())
    const [price,version] = await game.quotes(a.USDC)
    await send(at('USDC',player).approve(a.Genesis,price))
    await send(game.connect(player).activate(a.USDC,price,version))
  }
  await enter(grower)
  await enter(buyer)
  for (const kind of [0,2,1]) {
    await send(game.requestDraw(kind))
    const id = await game.requestOf(grower.address,kind)
    const key = await at('RoundRandomness').vrfId(a.Genesis,id)
    await send(at('Wrapper',admin).answer(key,0,{gasLimit:2700000}))
    if (await game.status(grower.address,kind)!==4n) throw Error('Automatic delivery did not settle')
    await send(home.equip(kind,(await game.draws(id)).tokenId))
  }
  // Equip a second character to exercise the independent buyer path.
  const customer = game.connect(buyer)
  await send(customer.requestDraw(0))
  const character = await customer.requestOf(buyer.address,0)
  const receipt = await at('RoundRandomness').vrfId(a.Genesis,character)
  await send(at('Wrapper',admin).answer(receipt,0,{gasLimit:2700000}))
  if (await customer.status(buyer.address,0)!==4n) throw Error('Buyer character not delivered')
  await send(home.connect(buyer).equip(0,(await customer.draws(character)).tokenId))
  const craft=at('Workshop'), ranch=at('Wildlife'), seed=at('Seed')
  if (await seed.balanceOf(grower.address) || await seed.balanceOf(buyer.address)) throw Error('Unexpected onboarding payment')
  const restore=await demoBudget(provider,at,grower.address,buyer.address)
  const can=async()=>{
    if(!await craft.usesLeft(grower.address,7002)) await send(craft.drawWater(7002))
  }
  const cycle=await ranch.cycle(0,1)
  try {
    for(const id of [7002,7003,7004,7005,7006]) await send(craft.claimTool(id))
    const [land]=await craft.expansionCost(false,1)
    const [pen]=await craft.expansionCost(true,0)
    await send(seed.approve(a.Workshop,land+pen))
    await send(craft.unlockPlot(1,land))
    const seeds=BigInt(m.genesis.crops[0].seedCost)*4n
    await send(seed.approve(a.Homestead,parseEther(String(seeds))))
    await send(home.buy(3000,4))
    const duration=await home.duration(0,1)
    const due=(duration*90n+104n)/105n
    // First sowings use character-bound planting. Paid seed stays in inventory.
    // The first crop funds food and a listing,
    // the second leaves a mature plot for the player.
    for(const plots of [[0,1],[1]]) {
      await alignClearMaturity(provider,home,due,speed)
      for(const plot of plots) await send(home.plant(plot,0))
      await advanceTicks(provider,due/2n,speed)
      await can()
      await send(home.waterPlots(plots))
      await advanceTicks(provider,due-due/2n,speed)
      if(plots.length===2) for(const plot of plots) await send(home.harvest(plot))
    }
    // One chicken, two complete climate-adjusted production cycles. Build the
    // first pen in dry weather and fill it at the well before starting the cycles.
    await alignClearMaturity(provider,home,cycle,speed,[0n,cycle,2n*cycle])
    await send(craft.unlockPen(0,pen))
  } finally { await restore() }
  await send(craft.drawWater(7003))
  await send(craft.fillTrough(0))
  await send(seed.approve(a.Wildlife,parseEther(String(m.genesis.breeds[0].cost))))
  await send(ranch.buyAnimal(0))
  const policy=at('RoundPolicy')
  if(policy.maxLifespan) {
    const payload=AbiCoder.defaultAbiCoder().encode(['uint8','uint8','uint32'],[0,0,await policy.maxLifespan(5000)])
    await send(at('Farm').safeTransferFrom(grower.address,a.RoundPolicy,5000,1,payload))
  } else await send(ranch.stableAnimalAt(0,0,0))
  for(let i=0;i<2;i++) {
    await send(ranch.feedAnimalAt(0,0))
    await advanceTicks(provider,cycle,speed)
    await send(ranch.collectAt(0,0))
  }
  await send(craft.craft(6000))
  await send(home.plant(0,0))
  await can()
  await send(home.water(0))
  await send(home.fertilize(0))
  await send(at('Farm').setApprovalForAll(a.Marketplace,true))
  await send(market.list(a.Farm,4000,3,parseEther('6'),(await provider.getBlockNumber())+50000))
  return {round:tag,grower:grower.address,buyer:buyer.address,listing:(await market.orderCount()).toString()}
}

