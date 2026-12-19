// A local UI fixture. Uses actual Anvil transactions and never changes the current pointer.
import { Contract, parseEther } from 'ethers'
import { join } from 'node:path'
import { directory, json, selectRound } from './rounds.mjs'
import { roundSpeed } from './deploy-core.mjs'

// Local Anvil only. Mining more L2 blocks at one timestamp no longer advances production.
export async function advanceTicks(provider,ticks,speed) {
  const scale=BigInt(roundSpeed(speed))
  if (ticks<=0n) return
  const latest=await provider.send('eth_getBlockByNumber',['latest',false])
  const next=BigInt(latest.timestamp)+(ticks*2n+scale-1n)/scale
  await provider.send('evm_setNextBlockTimestamp',['0x'+next.toString(16)])
  await provider.send('evm_mine',[])
}

// On a fresh local chain, choose a clear forecast at the first maturity tick
// so the tutorial always has the advertised three wheat without modifying state.
export async function alignClearMaturity(provider,home,duration,speed) {
  const tip=await home.gameTick()
  const epoch=await home.epochBlock()
  const first=(tip+duration-epoch)/900n+1n
  for(let day=first;day<first+360n;day++) {
    if(await home.weatherForDay(1,day)!==0n) continue
    const start=epoch+day*900n+100n-duration
    await advanceTicks(provider,start-tip,speed)
    return
  }
  throw Error('No clear forecast found')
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
  const game = at('Genesis')
  const home = at('Homestead')
  const market = at('Marketplace')
  if (admin.address !== m.deployer || await at('Wrapper').operator() !== admin.address ||
      await game.admitted() !== 0n || await at('MockUSDC').claimed(grower.address) ||
      await at('MockUSDT',buyer).claimed(buyer.address)) throw Error('Use a fresh local round')
  async function send(job) {
    const receipt = await (await job).wait()
    if (receipt?.status !== 1) throw Error('Fixture transaction failed')
    return receipt
  }
  async function enter(player, name) {
    const token = at(name,player)
    await send(token.faucet())
    const [price,version] = await game.quotes(a[name])
    await send(token.approve(a.Genesis,price))
    await send(game.connect(player).activate(a[name], price, version))
  }
  await enter(grower,'MockUSDC')
  await enter(buyer,'MockUSDT')
  for (const kind of [0,1,2]) {
    await send(game.requestDraw(kind))
    const id = await game.requestOf(grower.address,kind)
    const key = await at('RoundRandomness').vrfId(a.Genesis,id)
    await send(at('Wrapper',admin).answer(key,0,{gasLimit:2700000}))
    if (await game.status(grower.address,kind)!==4n) throw Error('Automatic delivery did not settle')
    await send(home.equip(kind,(await game.draws(id)).tokenId))
  }
  await send(at('Seed').approve(a.Homestead,parseEther('25')))
  await send(home.buy(3000,5))
  const craft=at('Workshop'), ranch=at('Wildlife')
  for (const id of [7002,7003]) {
    await send(craft.claimTool(id))
    await send(craft.drawWater(id))
  }
  await send(craft.fillTrough(0))
  const duration=await home.duration(0,1)
  // The default local fixture equips +5% growth. A first watering credits
  // 10% of the target. Tend halfway through that shortened growing period.
  const due=(duration*90n+104n)/105n
  await alignClearMaturity(provider,home,due,m.speed)
  await send(home.plant(0,0))
  await send(home.plant(1,0))
  await send(home.plant(4,0))
  // This advances the entire shared local chain, including older rounds.
  await advanceTicks(provider,due/2n,m.speed)
  await send(home.waterPlots([0,1,4]))
  await advanceTicks(provider,duration-due/2n,m.speed)
  await send(home.harvest(0))
  await send(home.harvest(4))
  await send(at('Seed').approve(a.Wildlife,parseEther('40')))
  for (const pos of [0,1]) {
    await send(ranch.buyAnimal(0))
    await send(ranch.stableAnimalAt(0,pos,0))
  }
  // Top up immediately before production after the long wheat cycle.
  await alignClearMaturity(provider,home,240n,m.speed)
  await send(craft.drawWater(7003))
  await send(craft.fillTrough(0))
  for (const pos of [0,1]) await send(ranch.feedAnimalAt(0,pos))
  await advanceTicks(provider,240n,m.speed)
  for (const pos of [0,1]) await send(ranch.collectAt(0,pos))
  await send(craft.craft(6000))
  await send(home.plant(2,0))
  await send(craft.drawWater(7002))
  await send(home.water(2))
  await send(home.fertilize(2))
  await send(home.plant(3,0))
  await send(at('Farm').setApprovalForAll(a.Marketplace,true))
  await send(market.list(a.Farm,4000,3,parseEther('3'),(await provider.getBlockNumber())+50000))
  return {round:tag,grower:grower.address,buyer:buyer.address,listing:(await market.orderCount()).toString()}
}

