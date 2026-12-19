// A local UI fixture. Uses actual Anvil transactions and never changes the current pointer.
import { Contract, parseEther } from 'ethers'
import { join } from 'node:path'
import { directory, json, selectRound } from './rounds.mjs'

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
    await send(at('Wrapper',admin).answer(key,0,{gasLimit:500000}))
    if (kind===0) await send(game.settleCharacters())
    await send(game.claim(kind))
    await send(home.equip(kind,(await game.draws(id)).tokenId))
  }
  await send(at('Seed').approve(a.Homestead,parseEther('21')))
  await send(home.buy(3000,4))
  await send(home.buy(7000,1))
  await send(home.plant(0,0))
  await send(home.plant(1,0))
  // This advances the entire shared local chain, including older rounds.
  await provider.send('anvil_mine',['0x78'])
  await send(home.harvest(0))
  await send(home.plant(2,0))
  await send(home.water(2))
  await send(home.fertilize(2))
  await send(home.plant(3,0))
  await send(at('FarmItems').setApprovalForAll(a.Marketplace,true))
  await send(market.list(a.FarmItems,4000,3,parseEther('3'),(await provider.getBlockNumber())+50000))
  return {round:tag,grower:grower.address,buyer:buyer.address,listing:(await market.orderCount()).toString()}
}

