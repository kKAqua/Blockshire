// Read-only helpers for an already verified round. No wallet, signing or HTTP metadata.
const categories = Object.freeze({GenesisCharacters:0, Houses:1, Farms:2, Wildlife:3})

export async function issuanceState(registry, collection, blockTag) {
  if (!Object.hasOwn(categories,collection)) throw Error('This collection does not use generation quotas')
  const category = categories[collection]
  const at = {blockTag:blockTag ?? await registry.runner.provider.getBlockNumber()}
  const generation = await registry.latest(category,at)
  const {quantity,registered,completed,totalMints} = await registry.edition(category,generation,at)
  const {drawLimit,configured,resolved,distinct} = await registry.drawState(category,generation,at)
  const draws = drawLimit===0n ? null : {drawLimit,configured,resolved,distinct,
    remaining:drawLimit-resolved,missing:quantity-distinct,
    forced:resolved<drawLimit && drawLimit-resolved===quantity-distinct}
  const needsQuantity = completed===quantity
  return {collection,category,generation,quantity,registered,completed,totalMints,
    draws, remaining:quantity-completed, needsQuantity, nextGeneration:needsQuantity ? generation+1n : generation,
    // When all design slots are registered, the remaining action is to mint, not register.
    canRegister:!needsQuantity && registered<quantity}
}

// Builds a call for the next series. The contract computes the generation number and
// rechecks the completion condition in the transaction. Do not reuse a previous quantity.
export function planNextSeries(state, quantity, distributor, drawLimit) {
  if (!state.needsQuantity) throw Error('Finish the current generation first')
  if (typeof quantity!=='bigint' && typeof quantity!=='string' && !Number.isSafeInteger(quantity))
    throw Error('Enter the new generation quantity')
  const n = String(quantity)
  if (!/^[1-9][0-9]*$/.test(n) || BigInt(n)>=(1n<<64n)) throw Error('Enter a positive uint64 quantity')
  if (drawLimit!==undefined) {
    if (state.category!==1 && state.category!==2) throw Error('Only property series support a draw limit')
    if (!distributor) throw Error('Supply the distributor contract address')
    if ((typeof drawLimit!=='bigint' && typeof drawLimit!=='string' && !Number.isSafeInteger(drawLimit))
        || !/^[1-9][0-9]*$/.test(String(drawLimit)) || BigInt(drawLimit)<BigInt(n) || BigInt(drawLimit)>=(1n<<64n))
      throw Error('Enter a uint64 draw limit at least as large as the design count')
    return {contract:'AttributeRegistry',method:'openDrawSeries',args:[state.category,distributor,BigInt(n),BigInt(drawLimit)]}
  }
  if (state.category===3) return {contract:'AttributeRegistry',method:'openPetSeries',args:[BigInt(n)]}
  if (!distributor) throw Error('Supply the distributor contract address')
  return {contract:'Homestead',method:'openSeries',args:[state.category,distributor,BigInt(n)]}
}

export async function readGeneration(game, collectionAddress, tokenId, player, blockTag) {
  const at = {blockTag:blockTag ?? await game.runner.provider.getBlockNumber()}
  const [generation,label] = await game.generationOf(collectionAddress,tokenId,at)
  const held = await game.holdsGeneration(player,collectionAddress,tokenId,generation,at)
  return {generation,label,held,block:at.blockTag}
}
