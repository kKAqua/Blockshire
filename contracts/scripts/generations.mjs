// Read-only helpers for an already verified round. No wallet, signing or HTTP metadata.
const categories = Object.freeze({GenesisCharacters:0, Houses:1, Farms:2, Wildlife:3, FarmItems:9})

export async function issuanceState(registry, collection, blockTag) {
  if (!Object.hasOwn(categories,collection)) throw Error('This collection does not use generation quotas')
  const category = categories[collection]
  const at = {blockTag:blockTag ?? await registry.runner.provider.getBlockNumber()}
  const generation = await registry.latest(category,at)
  const {quantity,registered,completed,totalMints} = await registry.edition(category,generation,at)
  const {drawLimit,configured,resolved,distinct} = await registry.drawState(category,generation,at)
  const supply=(category===1 || category===2) ? await registry.genesisAvailability(category,at) : null
  const draws = configured===0n ? null : {drawLimit,configured,resolved,distinct,
    remaining:supply?.available ?? drawLimit-resolved,missing:quantity-distinct}
  return {collection,category,generation,quantity,registered,completed,totalMints,
    draws,supply,remaining:quantity-registered,needsQuantity:quantity===0n,canRegister:registered<quantity}
}

// Both admin calls require explicit inputs. No completion threshold or automatic advance.
export function planNextSeries(state,generation,capacity=0n) {
  if(!/^[1-9][0-9]*$/.test(String(generation))||BigInt(generation)<=state.generation||
     BigInt(generation)>0xffffffffn) throw Error('Choose a higher uint32 generation')
  if((typeof capacity==='number'&&!Number.isSafeInteger(capacity))||!/^(0|[1-9][0-9]*)$/.test(String(capacity))||
      BigInt(capacity)>=(1n<<64n)) throw Error('Invalid design capacity')
  return [{contract:'AttributeRegistry',method:'setGeneration',args:[state.category,BigInt(generation)]},
    {contract:'AttributeRegistry',method:'setDesignCapacity',args:[state.category,BigInt(capacity)]}]
}

export async function readGeneration(game, collectionAddress, tokenId, player, blockTag) {
  const at = {blockTag:blockTag ?? await game.runner.provider.getBlockNumber()}
  const [generation,label] = await game.generationOf(collectionAddress,tokenId,at)
  const held = await game.holdsGeneration(player,collectionAddress,tokenId,generation,at)
  return {generation,label,held,block:at.blockTag}
}
