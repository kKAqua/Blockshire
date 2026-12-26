import { getCreateAddress } from '../ethers.min.js'

// Nonce 1 is the session's first CREATE. Calls between creations do not
// consume a nonce. These are manifest role names, in coordinator order.
const creations = [
  'EstateFactory', 'FarmSupport', 'BalanceFactory', 'RoundFactory',
  'RoundRandomness', 'Genesis', 'Homestead', 'Wildlife', 'Marketplace',
  'MintController', 'MonetaryPolicy', 'Furniture', 'WishingPool'
]

const child = (from, nonce = 1) => getCreateAddress({ from, nonce })

// Only constructor children with a fixed nonce belong here. In particular,
// Seed (also GenesisPlan) and Treasury come from public factories. Read
// those links from Genesis even if the factories were deployed by us.
export function predict(session) {
  const a = Object.fromEntries(creations.map((name, i) => [name, child(session, i + 1)]))
  return {
    ...a,
    WorkshopFactory: child(a.RoundFactory),
    AttributeRegistry: child(a.Genesis),
    GenesisCharacters: child(a.Homestead),
    Houses: child(a.Homestead, 2),
    Farms: child(a.Homestead, 3),
    Habitat: child(a.Wildlife),
    RoundPolicy: a.Marketplace,
    NpcBoard: child(a.Marketplace, 2), // AnimalNFT is first.
    TriggerRegistry: a.MintController,
    OfficialStore: child(a.MintController),
    Apparel: child(a.WishingPool)
  }
}
