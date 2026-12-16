# <img src="../art/brand/BlockShire-sprout.svg" width="32" height="32" align="center" alt=""> Blockshire · Gameplay and Economy White Paper

[简体中文](MECHANICS.zh-CN.md) · English · [Project overview](PROJECT.en.md)

**v0.10  /  2026-12-15  /  Base Sepolia testnet edition**

**QA-002 · Visual design approved 16 December 2026**　[Packs](#s05) · [NFT art and traits](#s06) · [Homes and rooms](#s09) · [Farms](#s10) · [Ranch entrance](#ranch-gate) · [Controls](#s24) · [Art library](../art/qa-002/README.md)

**QA-002 · Ranch rules, 16 December 2026**　[Three animals per pen](#s15) · [Staggered feeding](#s39) · [Contract calls](#s43) · [Source and tests](https://github.com/kKAqua/Blockshire/blob/732a49b2290f82f4587dcc773847277c89b1c077/contracts/QA-002.md)

[Source snapshot](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [Deployment and checks](#s53) · [qa-001](../deployments/84532/qa-001/README.md) · [Contents](#s02)

<a id="s01"></a>

## 01　Three choices for one harvest

[简体中文](MECHANICS.zh-CN.md#s01)

A player harvests wheat on Emerald Plains. Selling to the buyback contract funds another planting. Feeding a visiting Sprout Slime could unlock a lasting growth bonus. Listing the wheat invites an entirely different question. Will a coastal farmer pay more for the ingredients?

### How players run a farm

Blockshire places characters, houses, farms and pets in player wallets. Each cycle, players choose crops, time interventions and find buyers based on local climate, maturity blocks and inventory. Taming is the sole origin of pets. Three slots force a choice between collecting and production efficiency.

### Three hypotheses for investors

| Hypothesis | Observed behavior | Counterevidence |
|---|---|---|
| Climate drives trade | Cross-region purchases for feeding | Buybacks dominate |
| Encounters bring players back | Players save crops and return to feed | Most encounters expire |
| Portable game state | A script reconstructs the same farm | A private API is required |

> Round qa-001 is deployed on Base Sepolia. Sections 53–56 distinguish on-chain results, simulations and open playtests. Demand, liquidity and retention remain unmeasured.

### Scope of the pilot

In a local replay a Plains grower buys frost flowers from a Highlands grower, tames Gaia Dragon and sells it to the same grower. This tests settlement. A public pilot must establish whether players choose to trade repeatedly.

<a id="s02"></a>

## 02　How to read this edition

[简体中文](MECHANICS.zh-CN.md#s02)

Players can start with the first session and use the catalogues to plan crops. Investors can start with the economy and validation plan, then trace assumptions to the production rules. Both editions share section numbers.

- [01　Three choices for one harvest](#s01)
- [02　How to read this edition](#s02)
- [03　Your first session](#s03)
- [04　Admission and treasury](#s04)
- [05　Draws, randomness and minting](#s05)
- [06　Ownership and asset utility](#s06)
- [07　Genesis and future generations](#s07)
- [08　The thirteen founders and talents](#s08)
- [09　Houses and equipment changes](#s09)
- [10　Three climates and regional trade](#s10)
- [11　Crop catalogue and climate factors](#s11)
- [12　Seed costs and harvest quotes](#s12)
- [13　Tools and growth settlement](#s13)
- [14　From planting to harvest](#s14)
- [15　Ranch animals and products](#s15)
- [16　When monsters appear](#s16)
- [17　Taming and probability](#s17)
- [18　Genesis bestiary](#s18)
- [19　Gaia Dragon and the three slots](#s19)
- [20　How SEED moves](#s20)
- [21　Buybacks and budget pressure](#s21)
- [22　How the player market settles](#s22)
- [23　Crafting, orders and demand](#s23)
- [24　What players see](#s24)
- [25　How the protocol runs independently](#s25)
- [26　Client-independent acceptance test](#s26)
- [27　What the first cohort can establish](#s27)
- [28　What the pilot can measure](#s28)
- [29　Delivery gates and open questions](#s29)
- [30　Implementation reference](#s30)
- [31　Talent names and effect boundaries](#s31)
- [32　What the local contracts do](#s32)
- [33　From payment to three assets](#s33)
- [34　Cross-generation equipment](#s34)
- [35　The first seven crops](#s35)
- [36　Two-wallet replay and results](#s36)
- [37　Permissions and reproduction](#s37)
- [38　Nine additional regional crops](#s38)
- [39　Ranch costs and production](#s39)
- [40　Encounter timing and rarity](#s40)
- [41　Pet reservations and delivery](#s41)
- [42　A two-wallet Gaia Dragon replay](#s42)
- [43　Integration and verification](#s43)
- [44　Trading and receiving assets](#s44)
- [45　Order states and cancellation](#s45)
- [46　Partial fills and reconciliation](#s46)
- [47　Trading frost flowers and Gaia Dragon](#s47)
- [48　Trading without a frontend](#s48)
- [49　When to start a fresh farm](#s49)
- [50　Finding the right farm](#s50)
- [51　Randomness for draws and taming](#s51)
- [52　Two rounds with the same wallet](#s52)
- [53　What the first deployment proves](#s53)
- [54　Which contracts belong to this round](#s54)
- [55　Deployment costs and reserves](#s55)
- [56　The first player test](#s56)

### Status of rules and values

Design commitments describe intended product rules. Tables and formulas marked proposed or illustrative are inputs for balance testing. Open decisions require calibration. Sections 32–56 identify tested functions and conditions.

> Base Sepolia uses mock admission tokens. Timing estimates assume two seconds per block. The contracts use block numbers.

<a id="s03"></a>

## 03　Your first session

[简体中文](MECHANICS.zh-CN.md#s03)

Read admission status after connecting a wallet. A new player pays, reserves a place and receives starter entitlements in one activation transaction. Returning players load their assets and save state.

```mermaid
flowchart TD
    N0["Connect wallet"]
    N1["Activated?"]
    N2["Load save"]
    N3["Pay and reserve"]
    N4["Three draws"]
    N5["Equip and farm"]
    N0 --> N1
    N1 -->|Yes| N2
    N1 -->|No| N3
    N3 --> N4
    N4 --> N5
    N2 --> N5
```

### First session without a talent bonus

Equip the character, house and Plains farm. Buy wheat seed for 5 SEED and plant on an empty plot. Favorable climate reduces the 150-block base to 120. With no other effects, harvest three wheat. At 2 SEED each, the wallet moves from 1,000 to 995 to 1,001.

> This example uses proposed test prices and assumes sufficient buyback budget. Network fees are paid separately.

### On the next visit

Read the equipped assets, remaining blocks per plot, available inventory and pending draws. If a crop is growing, use its maturity block to decide whether to wait offline or spend fertilizer now.

<a id="s04"></a>

## 04　Admission and treasury

[简体中文](MECHANICS.zh-CN.md#s04)

Each wallet pays 1 USDT or 1 USDC initially. Access stays with the wallet. After an NFT sale the seller keeps admission, while the buyer needs their own activation and valid equipment to play.

| Step | Contract action | Failure behavior |
|---|---|---|
| Quote | Show token address, price, seats and quote version | Refresh stale quotes |
| Approval | Approve amount in token base units | Approval reserves no seat |
| Activate | Check duplicate access, capacity and treasury receipt | Revert the entire activation |
| Grant | 1,000 SEED plus one draw per category | No duplicate grants |
| Resume | Read entitlements, pending draws and equipment | Resume after disconnect |

### Who gets the last place?

Count assigned characters and paid reservations together. If two wallets approve the last seat, only the first successfully executed activation secures it. The other activation reverts. Close new admissions until another generation opens.

    assigned + reserved ≤ 13

> Each payment token has its own versioned price. The treasury and crop reserve maintain separate balances.

<a id="s05"></a>

## 05　Draws, randomness and minting

[简体中文](MECHANICS.zh-CN.md#s05)

Each on-chain draw issues one asset to the original activated wallet. The table below tracks the contract states from request to mint.

**QA-002 browser preview**　Characters use gold packs, Cottages silver and Farms blue. Start with any collection. Sixteen matching packs turn in a circle, slowing over the first two seconds and then moving at a steady pace. Each pack turns to face the player as it reaches the centre. Drag or pause the carousel to choose a pack.

Selecting a pack locks the result for that collection. Swipe across the seal or select **Open Pack**, then tap the card back or **Reveal Card**. Only a revealed card counts towards progress. Viewing it again keeps the same result. Reveal one card from each collection to [visit the farm](#s09). The preview samples IDs uniformly within each collection and uses no on-chain entitlement. It mints no NFTs.

| State | Recorded state | Next action |
|---|---|---|
| AVAILABLE | Wallet, category, series, entitlement | Request and lock entitlement |
| PENDING | Request ID, pool version, seat | Receive verifiable randomness |
| FULFILLED | Fix character ID or asset type | Mint to original wallet |
| MINTED | Asset ID, amount, event | Read balance and restore UI |

### How the pools allocate assets

Draw a character uniformly from the remaining set without replacement. A specific character starts at 1/13 and has a 1/5 chance if still available among five. House and farm weights permit repeated types across wallets. Each local series is capped at 13 units.

### Proposed recovery policy

Allocate concurrent requests in submission order to prevent callback ordering from selecting outcomes. Retain a fixed result when a wallet rejects delivery. Timeout recovery, maximum wait and provider outage handling still require validation.

> The testnet adapter uses Chainlink VRF v2.5. Section 51 covers delivery and retries. Live fulfillment still needs validation.

<a id="s06"></a>

## 06　Ownership and asset utility

[简体中文](MECHANICS.zh-CN.md#s06)

Characters and pets move as individual identities. Houses, farms, crops and items of the same type use quantity balances. Asset type, generation and unique identity are distinct fields.

| Asset | Standard | Origin | Primary use |
|---|---|---|---|
| Access | Wallet state | Activation | Play access |
| SEED | ERC-20 | Starter, sales, trades | Settlement |
| Character | ERC-721 | Character draw | Identity, talent |
| House | ERC-1155 | House draw | Interior, storage |
| Farm | ERC-1155 | Farm draw | Climate, ranch and scouting area |
| Pet | ERC-721 | Claim after a successful tame | Growth boost |
| Seeds, items | ERC-1155 | Shop or market | Plant, tend |
| Crops | ERC-1155 | Harvest | Trade, feed |
| Livestock, goods | ERC-1155 | Ranch system | Produce, craft |

SEED is the currency. Seeds and harvested goods use distinct IDs. A wild monster starts as an encounter record. Successful feeding reserves a claim. Only a successful [claimPet() transaction in §41](#s41) mints the pet. Two Gaia Dragons can share species M005 while having separate token IDs.

### Asset IDs and gallery art

| Contract | IDs in this round | Gallery view |
|---|---|---|
| GenesisCharacters · ERC-721 | 0–12 | Full-length portraits of the 13 founders |
| GenesisProperties · ERC-1155 | Houses 1000–1002, farms 2000–2002 | Full buildings and independent landscapes |
| FarmItems · ERC-1155 | Seeds 3000–3015, crops 4000–4015, livestock 5000–5010, products 6000–6010, fertilizer 7000 | 55 inventory types with quantity balances |
| Wildlife · ERC-721 | Sequential from 1 at claim | Species selects the artwork. Token ID identifies the individual. |

The [catalog and metadata](../art/game-v1/nft/) distinguish IDs by chain, deployment round and contract. A catalog entry describes an asset type or species template and makes no ownership claim. The QA-001 contracts do not point to these IPFS images. The game resolves them through its asset manifest.

### QA-002 · How a card gets its traits

The [preview manifest](../art/qa-002/manifest.json) lists portraits for 13 Genesis characters, three houses and three farms. The preview uses local examples for the tags below each card.

Once the QA-002 contracts are connected, the client will verify the mint and Token ID before reading metadata. Characters use `GenesisCharacters.tokenURI(tokenId)`. Houses and farms use `GenesisProperties.uri(tokenId)`. The client matches `image` to the art library, falls back to the English name if the field is absent, and checks the ID. Each entry in `attributes` becomes a tag below the card, in the original order. If the lookup fails, **Retry** reads the same ID again without another mint.

> The game tracks harvests by wallet and farm ID and assigns ranch pens by wallet. Selling a farm transfers one unit. Harvest history, room layout and orders stay with the seller.

<a id="s07"></a>

## 07　Genesis and future generations

[简体中文](MECHANICS.zh-CN.md#s07)

Genesis names the first generation of characters, houses, farms and pets. Each category evolves independently. Generation and character race are fixed at mint. Later characters can vary gender, profession, appearance and individual talents within the same thirteen races.

| Category | Genesis | Next series | Invariant |
|---|---|---|---|
| Characters | #0–12 | From #13 | Race IDs 0–12 |
| Houses | 1000–1099 | 1100–1199 | Equip one |
| Farms | 2000–2099 | 2100–2199 | Equip one |
| Pets | Serial IDs | Continue IDs | Three slots total |

### ID allocation and issuance controls · proposed

Proposed ERC-1155 type ranges cover seeds 3000–3999, crops 4000–4999, animals 5000–5999, ranch goods 6000–6999, tools 7000–7999, furniture 8000–8999 and events 9000–9999. Ranges aid lookup. A registry allocates unused IDs as catalogues expand.

The 13 Genesis characters represent one race each. Local houses and farms each share 13 units across three forms. The 15 pet species originate only from taming, with no global supply cap.

> One loadout could mix Genesis #2, a second-generation house, Genesis Plains and three pets of different generations. Awakening, Odyssey and Eternity are working names.

<a id="s08"></a>

## 08　The thirteen founders and talents

[简体中文](MECHANICS.zh-CN.md#s08)

The founding roster has seven male and six female characters. Names, art direction and talents below are proposed. Each founder ID also identifies the corresponding race.

| ID | Founder | Race | Visual cue | Talent effect |
|---|---|---|---|---|
| 0 | Aster · M | Human | Straw hat | All crops +5% speed |
| 1 | Elowen · F | Sylvan | Vines | Water effect +20% |
| 2 | Kael · M | Drakari | Red horns | Tropical crops +15% |
| 3 | Luna · F | Lunari | Moon crest | 5% extra yield chance |
| 4 | Orion · M | Astravian | Star wings | Encounter weight +10% |
| 5 | Nyx · F | Noctari | Violet horns | Night speed +15% |
| 6 | Flint · M | Terran | Crystals | Fertilizer effect +20% |
| 7 | Marina · F | Maridian | Pearls | Coast output rate +12% |
| 8 | Fenrir · M | Wildkin | Wolf ears | Chance ×1.15 |
| 9 | Flora · F | Floralis | Petal skirt | Flowers +20% speed |
| 10 | Zero · M | Automata | Lit core | Tool wear −20% |
| 11 | Yuki · F | Nivara | Snowflake | Cold crops +15% |
| 12 | Void · M | Aetherborn | Runes | Pet effects ×1.10 |

> Apply relative modifiers multiplicatively. Fenrir raises a 5% taming chance to 5.75%. Void turns a combined 34% pet boost into 37.4%.

![Front, right-side and back views of all 13 Genesis founders, IDs 0–12](../art/game-v1/preview/Genesis-Views.png)

[Open the full-size roster](../art/game-v1/preview/Genesis-Views.png) · The numbers match the race IDs in the table above. Each founder appears from the front, the right side and the back, in that order. Each in-game sprite measures 40 × 40 pixels.

<a id="s09"></a>

## 09　Houses and equipment changes

[简体中文](MECHANICS.zh-CN.md#s09)

### QA-002 · From packs to the farm

**Open one pack in each collection, in any order. Each pack gives you one card.** Once you have revealed a character, a house and a farm, select **Visit Farm** on the results screen. Drawing Flora (9), the Country Manor (1001) and Emerald Plains (2000) puts you beside the stone path below.

![Flora between the two-storey Country Manor and nine plots on Emerald Plains. Vines trail from the balcony and a striped awning shelters supplies.](../art/qa-002/preview/1001-2000.webp)

The house card determines the building and its floor plan. The farm card sets the landscape. Three houses and three farms give [nine exterior views](../art/qa-002/README.md#exteriors). On each farm, the path stays in place and every front door meets it. Moving a house to a different farm changes the vegetation, lighting and snow cover while preserving its rooms and storage capacity.

### Three homes and nine walkable rooms

| House | ID | Floors | Rooms | Proposed first-test weight | Proposed storage slots |
|---|---|---:|---:|---:|---:|
| [Wooden Cottage](../art/qa-002/estate/1000.webp) | 1000 | 1 | 1 | 70% | 30 |
| [Country Manor](../art/qa-002/estate/1001.webp) | 1001 | 2 | 3 | 25% | 60 |
| [Mystic Treehouse](../art/qa-002/estate/1002.webp) | 1002 | 3 | 5 | 5% | 120 |

**Wooden Cottage**　The front door opens into the Hearth Room. Leave through the same door to return to the stone path.

**Country Manor**　The red door opens into the Grand Hall on 1F. The right arch leads to the Harvest Kitchen. The stairs in the hall lead to the Canopy Suite on 2F. To go upstairs from the kitchen, walk back through the hall.

**Mystic Treehouse**　Enter the Root Hall on 1F through the front door. Both the indoor stairs and the wooden steps along the root outside lead to the Alchemy Study on 2F. Walk through the arch to the Garden Loft, then climb to the Bough Bedroom on 3F. The Observatory is next door. The study’s exterior door takes you back to the foot of the root steps.

| Cottage · Hearth Room | Manor · Grand Hall | Treehouse · Observatory |
|---|---|---|
| ![Hearth Room](../art/qa-002/estate/hearth-room.webp) | ![Grand Hall](../art/qa-002/estate/great-room.webp) | ![Observatory](../art/qa-002/estate/observatory.webp) |

[All nine rooms and their connections](../art/qa-002/README.md#rooms) · Walk to a gold marker at a door or stairway to change rooms. Characters keep the same on-screen height indoors and outdoors. At default zoom on a typical widescreen display, about 80% of the room is visible on entry. The camera follows the character to reveal the rest.

The preview draws all three house types with equal probability. Storage slots are a proposal for organising displays and shortcuts. On-chain balances determine wallet holdings. The [original sample rooms](../art/game-v1/preview/House-Interiors.webp) remain in the v1 library.

### House cards and farm views

| 1000 · Wooden Cottage | 1001 · Country Manor | 1002 · Mystic Treehouse |
|---|---|---|
| ![Wooden Cottage portrait](../art/qa-002/estate/1000.webp) | ![Country Manor portrait](../art/qa-002/estate/1001.webp) | ![Mystic Treehouse portrait](../art/qa-002/estate/1002.webp) |

The album and farm gallery share dedicated portraits of each building. Farm scenes use the same angle and scale doors, steps and storeys to the character. The cottage’s blue-grey roof fits in the frame. Vines spill over the manor balcony. Two trunks surround the treehouse landing and the canopy extends beyond the screen. Each house retains one asset ID across all three landscapes.

**Preview scope**　The browser preview runs a local growth timer. Reloading clears crops and harvested produce. The preview uses no wallet and sends none of the equipment transactions described below. QA-001 contracts, NFT metadata, growth times and yields remain unchanged.

### On-chain equipment · One farm determines three scenes

The game shows only the equipped farm and its associated ranch and scouting area. All three use the same farm NFT. A player who owns both the Plains and the Highlands and equips 2002 sees only Frostpeak Highlands, Snowpine Ranch and Aurora Ruins.

| Equipped farm ID | Farm | Ranch | Scouting area |
|---|---|---|---|
| 2000 | Emerald Plains | Windmill Ranch | Firefly Forest |
| 2001 | Sunshore Coast | Palm Breeze Ranch | Tidal Cavern |
| 2002 | Frostpeak Highlands | Snowpine Ranch | Aurora Ruins |

To equip a farm, the player calls [`Homestead.equip(2, farmId)`](https://github.com/kKAqua/Blockshire/blob/3b43a649923b267494284aa636d60abc937f8cb2/contracts/src/Equipment.sol#L30-L47). The contract checks wallet activation, the farm asset type and a positive balance for that ID. Switching farms also requires the [current farm to be free](#s34).

The client reads `Homestead.equipped(player).farm` on entry, on a wallet change, after an equipment transaction confirms and on a `SlotChanged` event for the current wallet’s farm slot. A zero value closes all three entrances and prompts the player to equip a farm. A failed read keeps them closed until a retry succeeds. Scene selection requires no inventory scan.

### Transfer and switching rules · proposed

| Action | Outcome |
|---|---|
| Change house | Save the layout and load displays up to the new capacity. |
| Switch farms | Harvest, empty all pens and settle or clear the visit. |
| Send final unit | Lock the last active farm unit during production. Unequip it when transferred idle. |
| Transfer a booster | Settle prior progress on both sides before changing future rates. |

> Slots are shared across generations. Market settlement and direct transfers must run the same checks.

<a id="s10"></a>

## 10　Three climates and regional trade

[简体中文](MECHANICS.zh-CN.md#s10)

In QA-002, equipping any Genesis farm gives each wallet **nine crop plots and nine livestock slots**. The ranch has [three pens with three positions each](#s15). Climate affects production periods and eligible animals. The table gives the weights used in the first local contract tests. The QA-002 browser preview samples the three farms equally.

| Attribute | Emerald Plains | Sunshore Coast | Frostpeak Highlands |
|---|---|---|---|
| Type ID | 2000 | 2001 | 2002 |
| Weight | 34% | 33% | 33% |
| Landscape | Woodland valley | Palms and coves | Snow and pines |
| Crop plots | 9 | 9 | 9 |
| Livestock slots (QA-002) | 3 pens × 3 | 3 pens × 3 | 3 pens × 3 |
| Specialty | Clover | Coconut | Frost flower |
| Mythic species | Gaia Dragon | Leviathan Cub | Glacial Dragon |
| Imported feed | Frost flower | Clover | Coconut |

| 2000 · Emerald Plains | 2001 · Sunshore Coast | 2002 · Frostpeak Highlands |
|---|---|---|
| ![Cottage on the Plains](../art/qa-002/preview/1000-2000.webp) | ![Manor on the Coast](../art/qa-002/preview/1001-2001.webp) | ![Treehouse in the Highlands](../art/qa-002/preview/1002-2002.webp) |

These QA-002 scenes show one combination per farm. Each farm supports [all three houses](#s09). Buildings and crops in the [farm portraits](../art/qa-002/README.md#portraits) illustrate the setting. The house card determines the building in play.

<a id="ranch-gate"></a>

### From farm to ranch

Follow the water along the right edge of the farm. Walk through the wooden gate in the upper right to reach [the ranch for that farm](#s15). Beyond the gate, a narrow path follows the bank and fades into the trees. Tap the gate or the path to walk there automatically.

| Emerald Plains | Sunshore Coast | Frostpeak Highlands |
|---|---|---|
| [![Emerald Plains riverside gate and woodland path](../art/qa-002/preview/gate-2000.webp)](../art/qa-002/preview/gate-2000.webp) | [![Sunshore Coast riverside gate and woodland path](../art/qa-002/preview/gate-2001.webp)](../art/qa-002/preview/gate-2001.webp) | [![Frostpeak Highlands riverside gate and woodland path](../art/qa-002/preview/gate-2002.webp)](../art/qa-002/preview/gate-2002.webp) |

Tap the well to the right of the house to water all seedlings that need it. The well moves with the house. The gate stays in the same place for all three homes.

**Climate and weather**　The farm ID determines [which crops a region supports](#s11). The preview starts with clear skies on the Plains and Coast and snow in the Highlands. Sun, rain, snow and day or night lighting have no effect on growth times or yields.

### How a cross-region order forms

One Gaia Dragon meal requires 50 clover and ten frost flowers grown only in the Highlands. A player can buy the missing materials on the market. Section 47 traces the SEED balances.

> With 13 independent farm draws, a given 33% region has a 0.67¹³ chance of being absent, about 0.55%. Test whether actual producers and high-tier materials are available.

<a id="s11"></a>

## 11　Crop catalogue and climate factors

[简体中文](MECHANICS.zh-CN.md#s11)

Multiply base blocks by the climate factor and round up. A factor of 0.8 is favorable, 1.0 neutral and 1.5 adverse. A dash excludes planting.

| Crop | Plains | Coast | Highlands |
|---|---|---|---|
| Wheat | 0.8 | 1.0 | 1.5 |
| Corn | 0.8 | 1.0 | 1.5 |
| Carrot | 0.8 | 1.5 | 1.0 |
| Tomato | 0.8 | 1.0 | 1.5 |
| Strawberry | 1.0 | 1.0 | 0.8 |
| Potato | 1.0 | 1.5 | 0.8 |
| Pumpkin | 1.0 | 1.5 | 0.8 |
| Sugarcane | 1.0 | 0.8 | — |
| Banana | 1.5 | 0.8 | — |
| Pineapple | 1.5 | 0.8 | — |
| Coconut | — | 0.8 | — |
| Coffee bean | 1.5 | 0.8 | — |
| Blueberry | 1.0 | 1.5 | 0.8 |
| Cranberry | 1.5 | — | 0.8 |
| Frost flower | — | — | 0.8 |
| Clover | 0.8 | — | — |

> A wheat crop takes 150 base blocks. Plains take 120, Coast 150 and Highlands 225. Highland wheat occupies a plot for 1.875 times as long as Plains wheat.

[View crop icons in §13](#s13-icons)

<a id="s12"></a>

## 12　Seed costs and harvest quotes

[简体中文](MECHANICS.zh-CN.md#s12)

The first seven crops are active locally. Grape remains a candidate. Prices use SEED. The spread is harvest quantity times buyback price less seed cost. Network fees, fertilizer, tools and failed attempts are additional costs.

| Crop | Blocks | Time | Seed | Units | Price | Net¹ |
|---|---|---|---|---|---|---|
| Wheat | 150 | 5 min | 5 | 3 | 2 | 1 |
| Carrot | 450 | 15 min | 10 | 3 | 5 | 5 |
| Potato | 900 | 30 min | 20 | 4 | 8 | 12 |
| Tomato | 1,800 | 1 h | 40 | 5 | 14 | 30 |
| Corn | 5,400 | 3 h | 100 | 5 | 35 | 75 |
| Pumpkin | 10,800 | 6 h | 200 | 3 | 120 | 160 |
| Strawberry | 21,600 | 12 h | 400 | 8 | 100 | 400 |
| Grape | 43,200 | 24 h | 800 | 10 | 180 | 1,000 |

¹ Margin deducts only seed cost. Grapes remain an earlier pricing example. Section 38 lists the other nine playable crops.

### Comparing the use of one plot

Plains wheat leaves 1 per 120 blocks. Plains tomatoes leave 30 per 1,440. Twelve wheat cycles in the same window leave 12. Without additional tomato constraints, wheat needs demand from feed or orders.

> The next balance pass should compare output per 1,000 blocks, transactions per cycle and working capital.

<a id="s13"></a>

## 13　Tools and growth settlement

[简体中文](MECHANICS.zh-CN.md#s13)

Local rules snapshot crop and climate at planting. Each intervention settles elapsed progress and checks that the crop is still growing. Each cycle permits one watering and one fertilizer use. Revert excess uses.

| Item | Cost per use | Base effect | Talent |
|---|---|---|---|
| Seed | One matching seed | Fills an empty plot | Check climate |
| Watering can | One use, wear TBD | +10% of target | Elowen → 12% |
| Fertilizer | One fertilizer | +20% of target | Flint → 24% |
| Durable tools | Base wear d | Track durability | Zero → 0.8d |
| Feed crops | Species recipe | One attempt | Fenrir → 1.15p |

<a id="s13-icons"></a>

### Item icons

![25 game icons for crops, tools, supplies, currency, exploration and ranch products](../art/game-v1/preview/Item-Icons.png)

[Open the full-size item chart](../art/game-v1/preview/Item-Icons.png) · The 25 icons are grouped by use. Each original sprite measures 16 × 16 pixels. Labels `i0` through `i24` identify graphics in the frontend. On-chain token IDs follow a separate numbering scheme.

### Local calculation order

    D = ceil(B × C)      v = 1 + R + P      T = ceil(max(0, D − X) / v)

B is base blocks, C climate and D the maturity target. R is the applicable character speed bonus and P the total pet bonus. X includes elapsed intervals times their rates and care credits based on D. T estimates remaining blocks at the current rate.

> Care uses climate-adjusted duration D. Pet transfers and burns settle prior growth at the old speed first.

<a id="s14"></a>

## 14　From planting to harvest

[简体中文](MECHANICS.zh-CN.md#s14)

```mermaid
flowchart TD
    N0["Choose plot"]
    N1["Valid crop and seed?"]
    N2["Keep seed, revert"]
    N3["Plant and grow"]
    N4["Tend or wait"]
    N5["Harvest once"]
    N0 --> N1
    N1 -->|No| N2
    N1 -->|Yes| N3
    N3 --> N4
    N4 --> N5
```

### Design scenario with a new pet

Plant Plains wheat at block 1,000 with a target of 120. The character has no speed modifier. Start with no pet and acquire a +25% pet after 40 elapsed blocks.

| Block | Event | Calculation | Total |
|---|---|---|---|
| 1,000 | Plant | 0 | 0 |
| 1,020 | Water | 20 + 120 × 0.10 | 32 |
| 1,040 | Pet arrives | 32 + 20 | 52 |
| 1,060 | Fertilize | 52 + 20 × 1.25 + 24 | 101 |
| 1,075 | Check | 101 + 15 × 1.25 | 119.75 |
| 1,076 | Harvest | min(120, 101 + 16 × 1.25) | 120 |

> An attempt at 1,075 reverts. At 1,076 the plot clears and inventory gains three wheat. A second harvest of that crop fails.

<a id="s15"></a>

## 15　Ranch animals and products

[简体中文](MECHANICS.zh-CN.md#s15)

**In QA-002 each wallet has three pens with three independent positions each, for up to nine animals.** Owning more farms or copies leaves this capacity unchanged. The [equipped farm’s climate](#s09) determines which animals can enter a pen and how long production takes after feeding.

The first animal sets the breed for its pen. A pen with one sheep can take two more sheep. To switch breeds, remove every sheep first. Different pens can hold the same breed or different breeds.

> The QA-002 contract has passed local tests and awaits deployment. The deployed QA-001 round keeps one animal per pen.

### QA-002 · The three ranches

| 2000 · Emerald Plains → Windmill Ranch | 2001 · Sunshore Coast → Palm Breeze Ranch | 2002 · Frostpeak Highlands → Snowpine Ranch |
|---|---|---|
| [![Windmill Ranch](../art/qa-002/preview/ranch-2000.webp)](../art/qa-002/preview/ranch-2000.webp) | [![Palm Breeze Ranch](../art/qa-002/preview/ranch-2001.webp)](../art/qa-002/preview/ranch-2001.webp) | [![Snowpine Ranch](../art/qa-002/preview/ranch-2002.webp)](../art/qa-002/preview/ranch-2002.webp) |

Each pen in the preview shows one animal to illustrate its breed and product. The QA-002 rules allow three animals of the same breed per pen, each with its own timer. Enter through the [riverside gate](#ranch-gate) and take the south path back. The character returns to the farm side of the gate.

[Entrances, ranch views and backgrounds](../art/qa-002/README.md#ranches) · [v1 offline demo for comparison](../art/game-v1/preview/Ranch-Views.webp)

### Animal suitability by climate

A, B and C indicate high, medium and low suitability. A dash excludes a breed. [Section 39](#s39) lists feed, prices and cycles.

| Animal | Plains | Coast | Highlands | Output |
|---|---|---|---|---|
| Chicken | A | A | B | Egg |
| Cow | A | B | B | Milk |
| Sheep | B | C | A | Wool |
| Pig | A | B | C | Truffle |
| Duck | B | A | C | Duck egg |
| Bee | A | B | — | Honey |
| Peacock | C | A | — | Plume |
| Buffalo | B | A | — | Buffalo milk |
| Alpaca | B | — | A | Alpaca fleece |
| Yak | — | — | A | Yak milk |
| Reindeer | — | — | A | Antler |

### Each animal has its own cycle

Each animal tracks its progress independently, just like a crop plot. Feeding an animal consumes only its ration. Once its product is ready, collect it once to feed that animal again or return it to inventory. All other timers keep running.

One pen can contain an idle animal, one still producing and one ready for collection. Removing an idle animal leaves a vacancy. A new animal of the same breed starts unfed in that position. Other animals keep their positions and progress.

> The nine crop plots, nine livestock positions and three companion pet slots can all be in use at the same time.

[View ranch product icons in §13](#s13-icons)

<a id="s16"></a>

## 16　When monsters appear

[简体中文](MECHANICS.zh-CN.md#s16)

First check for a free pet slot, an active farm and an existing encounter. Evaluate climate, level, cumulative harvests, crop diversity, time and weather. Passing these checks makes the farm eligible for an encounter roll.

| Local gate | Common | Rare | Epic | Legend | Mythic |
|---|---|---|---|---|---|
| Farm level | 1 | 3 | 5 | 10 | 15 |
| Harvests | 10 | 50 | 200 | 500 | 2,000 |
| Crop types | 1 | 2 | 3 | 4 | 5 |
| Weather | — | — | Yes | Yes | Yes |
| Time gate | — | — | Yes | Yes | Yes |
| Window blocks | 900 | 600 | 450 | 300 | 150 |
| Minutes | 30 | 20 | 15 | 10 | 5 |
| Feed limit | 3 | 3 | 3 | 3 | 3 |

### Where to scout

![Firefly Forest, Tidal Cavern and Aurora Ruins with five local species per area](../art/game-v1/preview/Encounter-Maps.webp)

[View scouting areas](../art/game-v1/preview/Encounter-Maps.webp) · In the game preview, players scout Firefly Forest from Emerald Plains, Tidal Cavern from Sunshore Coast and Aurora Ruins from Frostpeak Highlands. Each map shows the five local species listed in the [bestiary](#s18).

### Trigger and expiry

Movement in the scouting area requires no transaction. A player can call `Wildlife.scout()` at most once per period. The contract uses the equipped farm to determine the region and checks eligibility, cooldown and available pet slots. Each wallet has one active visit at a time. The window starts on the arrival callback and excludes the deadline block.

> Each period lasts 300 blocks. Weather follows the simulated phases in section 40. Refreshes and transfers cannot reset cooldown.

<a id="s17"></a>

## 17　Taming and probability

[简体中文](MECHANICS.zh-CN.md#s17)

```mermaid
flowchart TD
    N0["Encounter"]
    N1["Feed in time"]
    N2["Success?"]
    N3["Claim and apply"]
    N4["Can retry?"]
    N5["Escape, cooldown"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N3
    N2 -->|No| N4
    N4 -->|No| N5
    N4 -->|Yes| N1
```

| Tier | Weight | One try | Up to 3 tries | Speed |
|---|---|---|---|---|
| Common | 60% | 80% | 99.20% | +3% |
| Rare | 25% | 50% | 87.50% | +6% |
| Epic | 10% | 30% | 65.70% | +10% |
| Legendary | 4% | 15% | 38.59% | +15% |
| Mythic | 1% | 5% | 14.26% | +25% |

    Pr(success in ≤ 3 tries) = 1 − (1 − p)³

Weights assume an encounter has triggered and all tiers qualify. If only Common and Rare qualify, use 60/85 and 25/85. Each attempt costs one recipe. Cumulative odds assume independent rolls and time for all three attempts.

> Use the inclusion block of the feeding transaction for eligibility. Keep the slot and claim rights for an accepted request even if its callback arrives late.

<a id="s18"></a>

## 18　Genesis bestiary

[简体中文](MECHANICS.zh-CN.md#s18)

The local roster covers 15 species, one per tier in each region. Each row gives the cost per meal. Only successful taming enables a pet NFT claim.

![Front, left profile and back views of all 15 Genesis monsters, grouped by region](../art/game-v1/preview/Monster-Views.png)

[Open the full-size bestiary](../art/game-v1/preview/Monster-Views.png) · The three columns correspond to the regions below. Each monster appears from the front, left side and back. The 24 × 24 sprites share the species IDs M001–M015 used in the feeding tables.

### Emerald Plains

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M001 | Sprout Slime | Common | Wheat ×5 |
| M002 | Clover Bunny | Rare | Carrot ×10 |
| M003 | Honey Bear | Epic | Strawberry ×15 |
| M004 | Emerald Stag | Legendary | Clover ×30 |
| M005 | Gaia Dragon | Mythic | Clover ×50, frost flower ×10 |

### Sunshore Coast

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M006 | Coconut Crab | Common | Sugarcane ×5 |
| M007 | Mango Parrot | Rare | Banana ×10 |
| M008 | Bubble Turtle | Epic | Pineapple ×15 |
| M009 | Coral Phoenix | Legendary | Coconut ×30 |
| M010 | Leviathan Cub | Mythic | Coconut ×50, clover ×10 |

### Frostpeak Highlands

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M011 | Snow Puff | Common | Potato ×5 |
| M012 | Frost Fox | Rare | Blueberry ×10 |
| M013 | Aurora Owl | Epic | Cranberry ×15 |
| M014 | Crystal Wolf | Legendary | Frost flower ×30 |
| M015 | Glacial Dragon | Mythic | Frost flower ×50, coconut ×10 |

<a id="s19"></a>

## 19　Gaia Dragon and the three slots

[简体中文](MECHANICS.zh-CN.md#s19)

Example M005 encounter. Reach level 15 on the Plains with 2,000 harvests and at least five crops growing, including mature clover. A clear morning after rain makes the farm eligible for a random encounter check.

Within 150 blocks, feed up to three times. Three failures consume 150 clover and 30 frost flowers. With a 5% chance each time, all three fail 85.7375% of the time. Record species, generation, birth block, boost and original tamer permanently.

| Pet trio | Boost | Blocks | Saved |
|---|---|---|---|
| Common ×3 | 9% | 918 | 82 |
| Rare ×3 | 18% | 848 | 152 |
| Epic ×3 | 30% | 770 | 230 |
| Legendary ×3 | 45% | 690 | 310 |
| Mythic ×3 | 75% | 572 | 428 |
| Common, Rare, Mythic | 34% | 747 | 253 |

The table assumes a 1,000-block target, continuous ownership and no other effects. Three Mythic pets multiply speed by 1.75, cutting elapsed time by about 42.8%.

> Enforce held pets plus reserved claims ≤ 3 per wallet on transfers, purchases and taming. Release a slot at settlement or redemption. One person can own several wallets.

<a id="s20"></a>

## 20　How SEED moves

[简体中文](MECHANICS.zh-CN.md#s20)

The admission treasury records mock stablecoins. Game balances use SEED. Activation funds the first cycle. A grower can sell crops into a funded buyback pool or quote a price to other players.

```mermaid
flowchart TD
    N0["Starter SEED"]
    N1["Shop for seeds"]
    N2["Grow and harvest"]
    N3["Buyback pool"]
    N4["Player market"]
    N5["Feed and craft"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N2 --> N5
```

| Route | Player balance | System effect |
|---|---|---|
| Starter grant | +1,000 SEED | Mint on local activation |
| Shop | Spend SEED, acquire items | Full payment to treasury locally |
| Buyback | Sell assets for SEED | Spend finite reserves |
| Peer trade | Swap assets between players | Transfer balances and fees |
| Taming, craft | Consume ingredients | Reduce material supply |

> The local build mints 1,000 SEED per activation, up to 13,000 for Genesis. Buybacks use funded balances. Future issuance and exchange policies remain open.

<a id="s21"></a>

## 21　Buybacks and budget pressure

[简体中文](MECHANICS.zh-CN.md#s21)

Local buybacks use fixed prices and revert on insufficient funds. Pet redemption burns the NFT, releases the slot and retains provenance. Versioned quotes and minimum proceeds are proposed.

| Pet tier | Test SEED | Starter grants equivalent |
|---|---|---|
| Common | 100 | 0.1 |
| Rare | 500 | 0.5 |
| Epic | 2,000 | 2 |
| Legendary | 10,000 | 10 |
| Mythic | 50,000 | 50 |

### Can a Mythic quote clear?

The original 50,000 SEED Mythic quote equals 3.85 times all 13 starter grants combined. Even a rare redemption can drain the pool. Test separate asset budgets and show remaining capacity before settlement.

### Stress case · hypothetical 20,000 SEED pool

Two Legendary redemptions exhaust this pool. If crop buybacks already cost 1,000 SEED, the second Legendary redemption must revert, preserving pet ownership and slot usage.

> Report opening budget, top-ups, payouts, rejected value and closing balance per period. Make funded capacity queryable together with prices.

<a id="s22"></a>

## 22　How the player market settles

[简体中文](MECHANICS.zh-CN.md#s22)

Local orders have a fixed SEED unit price. Sellers approve the market and specify collection, token ID, quantity, price and expiry. Buyers set quantity, payment cap and recipient. Sellers can cancel the unfilled balance.

```mermaid
flowchart TD
    N0["List asset"]
    N1["Submit purchase"]
    N2["Order valid?"]
    N3["Check slots, funds"]
    N4["Atomic exchange"]
    N5["Revert purchase"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N3
    N3 --> N4
    N2 -->|No| N5
```

### Partial wheat sale in the local replay

A seller lists 100 wheat at 3 SEED each. A buyer pays 120 SEED for 40. At the local 2% rate, 117.6 goes to the seller and 2.4 to the treasury. The order has 60 left.

The same 40 wheat redeem for 80 SEED at the local buyback price. The seller earned 37.6 more in the simulation. Whether players would accept that price remains open.

> ERC-721 orders sell one asset. ERC-1155 allows partial fills. Assets stay with sellers. Settlement checks ownership, approval, farm locks and the recipient’s pet slots.

### Order history

Filled records the order ID, counterparties, recipient, quantity, payment, fee and remainder. Orders support on-chain pagination.

<a id="s23"></a>

## 23　Crafting, orders and demand

[简体中文](MECHANICS.zh-CN.md#s23)

These recipes illustrate demand for imported products. Ingredient quantities, processing times, utility and failure rules still require calibration. Test whether the combinations cause real market demand.

| Candidate good | Ingredients | Supply pattern |
|---|---|---|
| Cream cake | Wheat, sugarcane, milk | Plains and Coast |
| Berry ice cream | Strawberries, cane, milk | Three-way sourcing |
| Fine sweater | Alpaca fleece, clover dye | Highlands and Plains |
| Tropical juice | Pineapple, coconut, blueberry | Coast and Highlands |
| Magic potion | Frost flower, clover, coconut | Three local specialties |

### Demand mechanisms to test

NPC orders can require timed deliveries. Housing and plot upgrades consume SEED and materials. Animal feed can use wheat or corn. Seed breeding, seasonal collections and furniture can absorb excess stock. Define utility first and observe repeat purchases.

> If buybacks consistently dominate player sales, inspect buyer utility, ingredient availability and quoted prices. Repeat purchases provide stronger evidence than transaction counts alone.

<a id="s24"></a>

## 24　What players see

[简体中文](MECHANICS.zh-CN.md#s24)

### QA-002 · Exploring the farm, rooms and ranch

The preview uses English labels, pixel fonts and a three-quarter view. The camera follows the character and stops at the map edge. Move the pointer to turn the character. Leaves and shrubs sway and waves break along the shore.

| Goal | Controls |
|---|---|
| Move | Tap, drag, use WASD or the arrow keys. Hold Shift to run. |
| Work the nine plots | Tap a plot to approach it and use the selected tool. Keys 1–4 select Tend, Seed, Water and Harvest. |
| Enter and change rooms | Tap the steps or walk to an entrance. Follow gold markers indoors. In the manor and treehouse, R also opens **Rooms**. |
| Leave the house | Walk to the exit, press Esc or select **Leave house** to return to the front door. |
| Visit the ranch | Walk through the [riverside gate](#ranch-gate) in the upper right, or tap the gate or woodland path. |
| Inspect a pen | Tap a pen, choose one under **Pens** or press 1–3. The animal and its product appear when the character reaches the pen. |
| Leave the ranch | Walk south along the path, press Esc or select **Back to farm** to return to the farm side of the gate. |

### v1 offline demo and ranch controls

Simulate equipping a farm and choose a house in the [offline demo](../art/game-v1/preview/Blockshire-Dragons.html). Open “NFT 图鉴” to browse complete houses, farms, inventory items, characters and pet species. Click the house or press E at the door to enter. Walk with WASD or the arrow keys, or click the floor. Press E at the south exit or Esc anywhere to return to the front door. Fields, inventory and pets retain their state through the visit. The demo sends no transactions.

Enter the [ranch](#s15) from the farm. Click a fence or press 1, 2 or 3 to walk to its gate. Press E to stable an animal, feed it or collect a product, B to inspect inventory and Esc to return to the farm. On-chain actions enforce pen, feed, climate and production requirements.

![Three farms on the left and their scouting areas on the right, shown in the offline preview](../art/game-v1/preview/Scene-Overview.webp)

[Compare farms and scouting areas](../art/game-v1/preview/Scene-Overview.webp) · Each row pairs a farm on the left with its scouting area on the right. These screenshots from the Chinese-language offline preview show a mythic encounter in each region for illustration. Actual encounters follow the [rules in §16](#s16).

### Planned game screens and on-chain actions

| View | Visible information | Player action |
|---|---|---|
| Entry | Network, quote, seats | Connect, approve, activate |
| Draws | Three collections, progress, cards and traits | Check requests, claim, reveal or review |
| Home | Regional exterior, rooms, floors and exits | Enter, use arches and stairs, return to the farm |
| Field | Stage, blocks left, boosts | Plant, tend, harvest |
| Ranch (QA-002) | Three pens with three positions each. Show breed, feed, state and blocks remaining for each animal. | Select a pen and position to stable, feed, collect or remove one animal. |
| Toolbar | Seed, fertilizer, balance | Select tool or inventory |
| Encounter | Species, deadline, cost, odds | Feed and check result |
| Pet profile | Series, birth block, tamer | Inspect, list or redeem |
| Market | Series filter, quote, fees, fills | Buy, fill or cancel |

Pet animations may include following, roaming, sleeping and click responses. Common pets use base sprites, Rare a blue glow, Epic a violet trail, Legendary a gold halo and Mythic an ambient effect.

> Keep the current view if a signature is declined. Show the hash after broadcast and restore state from the chain on return.

<a id="s25"></a>

## 25　How the protocol runs independently

[简体中文](MECHANICS.zh-CN.md#s25)

The design requires players to finish the game using a network, contract addresses and ABIs. Clients provide art, movement, sound and transaction prompts. Indexers help with search. Public interfaces expose the state behind output, rarity and trades.

| Proposed module | State changes | Readable state |
|---|---|---|
| Access / Treasury | Payment and access | Seats, prices, funds |
| Generation / Assets | Series and minting | IDs, races, supply |
| Gacha / Randomness | Lock request and result | Claims, callbacks |
| Equipment / Growth | Equip and settle rates | Loadout, blocks left |
| Farm / Ranch | Plant, tend, produce | Plots, animal cycles |
| Weather / Encounters | Weather and rolls | Eligibility, deadline |
| Taming / Pets | Feed and tame | Slots, origin, boosts |
| Shop / Buybacks | Supply and redeem | Prices, reserves |
| Marketplace | List, settle, cancel | Fills, fees, status |

> With the client and indexer offline, use the addresses and ABIs of the selected round. The market supports on-chain pagination. See section 50 for identity checks.

<a id="s26"></a>

## 26　Client-independent acceptance test

[简体中文](MECHANICS.zh-CN.md#s26)

Use two fresh wallets on Base Sepolia with public addresses, ABIs and scripts. Fixtures may preset levels and random test conditions. Record every step that depends on them.

| Step | Action | Acceptance criterion |
|---|---|---|
| 01 | Activate A and B using mocks | Three grants and 1,000 SEED each |
| 02 | Interrupt and resume draws | Fixed results and unique characters |
| 03 | Equip, buy seed and plant | One seed consumed, start recorded |
| 04 | Water, fertilize, change pet | Apply boosts prospectively |
| 05 | Early, valid, repeated harvest | Only one credited harvest |
| 06 | Feed, fail and tame | Deduct feed, enforce three slots |
| 07 | A lists, B purchases | Balances, title and fills agree |
| 08 | Redeem, cancel, exhaust budget | Failed operations are atomic |
| 09 | Repeat reads without indexer | Rebuild the same state on-chain |

> Publish chain ID, addresses, source version, ABIs, receipts, before/after balances and failure reasons. Document randomness dependencies and admin privileges.

<a id="s27"></a>

## 27　What the first cohort can establish

[简体中文](MECHANICS.zh-CN.md#s27)

The Genesis pilot covers at most 13 activated wallets. Track each point of abandonment and report both count and denominator. One person may control several wallets. The cohort cannot establish market size.

| Metric | Definition | Decision |
|---|---|---|
| Activation | Activated / attempted wallets | Signing friction |
| First harvest | First harvest in 24h / eligible wallets | Onboarding |
| Day 7 return | Day 7 farming wallets / mature cohort | Repeat play |
| Peer share | Peer crop value / all crop sale value | Buyback reliance |
| Feeding rate | Fed encounters / closed encounters | Window and feed |
| Network cost | Median transactions and gas to first harvest | Need for batching |
| Coverage | Budget / daily payouts | Runway |

> Report empty denominators as unavailable. Separate self-trades, scripted tests and operator wallets. There are no reported adoption, revenue, funding or trading results in this edition.

<a id="s28"></a>

## 28　What the pilot can measure

[简体中文](MECHANICS.zh-CN.md#s28)

Track the two initial flows in their native units. Admission uses the selected payment token, while in-game settlement uses SEED. Peer trading volume is the base for a possible fee. Only the fee portion would accrue to the protocol.

### Illustrative scenarios for one test period

| Variable | Early | Middle | Active |
|---|---|---|---|
| Activations | 4 | 9 | 13 |
| Starter SEED | 4,000 | 9,000 | 13,000 |
| Peer volume¹ | 0 | 2,500 | 10,000 |
| Example fee | 2% | 2% | 2% |
| Fees in SEED | 0 | 50 | 200 |
| Buybacks | 800 | 4,000 | 12,000 |
| Fee coverage | 0% | 1.25% | 1.67% |

¹ Volume is measured in SEED. All activation, volume and payout inputs are hypothetical. Coverage divides fees by buybacks, assuming fees are fully available to that pool. Separate budgets require explicit replenishment authority and timing.

### Decision for the next generation

The active scenario generates only 200 SEED of fees against 12,000 of payouts. Funding that amount solely from a 2% fee would take 600,000 SEED in volume. Measure voluntary demand and shop spending before sizing future budgets.

> This sensitivity analysis uses game units. Willingness to pay, acquisition costs and external valuations remain unmeasured.

<a id="s29"></a>

## 29　Delivery gates and open questions

[简体中文](MECHANICS.zh-CN.md#s29)

Local tests cover admission, equipment, farming, taming, buybacks and trade. The first deployment is on Base Sepolia. Milestone numbers are independent of document versions.

| Stage | Scope | Evidence |
|---|---|---|
| v0.1–0.3 | Admission, draws and series | Capacity and recovery tests |
| v0.4–0.5 | Equipment and scenes | Reload from wallet |
| v0.6–0.7 | Farming, ranch and pets | Timing and probability tests |
| v0.8–0.9 | Buybacks and market | Trade and stress tests |
| v1.0 | Public testnet | Addresses, ABIs, replay |

### Before inviting more players

Addresses, ABIs and deployment receipts are public. Verify one player can receive all three assets. Measure callback time and cost. Fund each buyback reserve, then test settlement with a second wallet.

### Further exploration

Future explorations include furnishing, land expansion, fishing, mining, visits, a shared town, race reputation and guild governance. Each extension preserves the thirteen races and cross-generation compatibility.

> Code and revision history  ·  github.com/kKAqua/Blockshire

<a id="s30"></a>

## 30　Implementation reference

[简体中文](MECHANICS.zh-CN.md#s30)

The proposed module names below describe boundaries. Published source, deployment manifests and ABIs will specify actual interfaces. Extra harvest rolls and weather changes require reproducible event records.

| Candidate components | Responsibilities and constraints |
|---|---|
| AccessManager / Treasury | Token configuration, access, reservations, receipts |
| GenerationRegistry / Character | Frozen supply, race, series and identity |
| SeedToken / GameAssets | SEED, fungible item units, batch reads |
| GachaManager / RandomnessProvider | Request IDs, immutable results, retries |
| EquipmentManager / Housing | Slot limits, layouts, transfers |
| Farming / GrowthCalculator / Livestock | Crops, interval rates and ranch output |
| MonsterRegistry / WeatherSystem / EncounterManager | Species, weather, gates and deadlines |
| Pet / TamingManager / PetRecycle | Taming-only origin, capacity, burn events |
| Shop / Marketplace / Crafting | Quotes, settlement, inventory and recipes |

The local build uses Solidity and Foundry. The proposed client uses Phaser, TypeScript, Next.js, Wagmi, Viem and RainbowKit. Optional Ponder and PostgreSQL support indexing. GitHub hosts development.

> Growth check from the repository root  ·  node --test growth.test.mjs

<a id="s31"></a>

## 31　Talent names and effect boundaries

[简体中文](MECHANICS.zh-CN.md#s31)

Six talents are live locally for Aster, Elowen, Flint, Marina, Fenrir and Void. The other seven remain proposals.

| Character | Talent | Proposed scope |
|---|---|---|
| Aster | Diligence | +5% speed for planted crops |
| Elowen | Forest Blessing | Multiply watering credit by 1.20 |
| Kael | Dragon’s Breath | +15% for tropical crop tags |
| Luna | Lucky Harvest | 5% chance of one extra unit |
| Orion | Celestial Light | Encounter weight ×1.10, cap open |
| Nyx | Night Whisper | +15% during night blocks |
| Flint | Fertile Earth | Multiply fertilizer credit by 1.20 |
| Marina | Ocean’s Gift | +12% for coastal production |
| Fenrir | Beast Master | Chance ×1.15, capped at 100% |
| Flora | Bloom | +20% for flower tags |
| Zero | Automation | Wear ×0.80, retain fractional wear |
| Yuki | Frost Blessing | +15% for cold crop tags |
| Void | Resonance | Combined pet bonus ×1.10 |

> Track crop tags separately from farm climates. Activate each talent only when its conditions are met. Publish the tags and live parameter version in the registry.

<a id="s32"></a>

## 32　What the local contracts do

[简体中文](MECHANICS.zh-CN.md#s32)

This edition tracks GitHub commit 3b43a64. Two local wallets activate, draw, equip assets and buy seeds. One player then grows, harvests and redeems wheat. The fixtures use mock tokens and controlled random values.

| Module | Implemented locally | Open work |
|---|---|---|
| Admission | Token quotes, exact receipt, 13 seats | Later admission rounds |
| Issuance | Three grants, unique founders, claim retry | Live callback and outage risk |
| Equipment | Series, shared slots, transfer checks | House interiors |
| Farms | 16 crops, 11 animals | Product uses |
| Races and pets | Six talents, 15 species, three slots | Seven talents pending |
| Economy | Shop, both buybacks and market | Liquidity and fees |

### What local verification means

These are local runs. One-off demos discard state, while persistent nodes retain farms across rounds. Sections 53–56 cover the public deployment and simulations.

> See §§38–43 for ranching and pets, §§44–48 for trading and §§49–52 for test rounds.

<a id="s33"></a>

## 33　From payment to three assets

[简体中文](MECHANICS.zh-CN.md#s33)

### Admission is atomic

Read quotes for token, price in base units and version. Approve and call activate. A zero price disables the token. Every update increments the version, so restoring a prior price still invalidates old quotes. The contract checks the actual treasury balance change.

One mock payment token is 1,000,000 base units with six decimals. SEED uses 18 decimals. A successful payment grants 1,000 SEED and three entitlements once. Missing or short payments, duplicate admission and exhausted capacity cannot yield extra grants.

| Call | State change |
|---|---|
| requestDraw | Lock one entitlement for character 0, house 1 or farm 2. |
| fulfill | Only the configured source can fulfill. House weights are 70/25/5 and farm weights 34/33/33. |
| settleCharacters | Anyone can settle requests in order up to the first missing response. |
| claim | The requesting wallet claims the fixed result. Rejected delivery remains retryable. |

> An earlier missing callback can block later founders. The relay can redeliver a stored result. It cannot supply a missing one.

<a id="s34"></a>

## 34　Cross-generation equipment

[简体中文](MECHANICS.zh-CN.md#s34)

Characters, houses and farms advance independently. Each category has 13 Genesis units in the local build. The three house types share one cap and the three farm types another. Later series have an administrator-selected distributor and a fixed cap. Closing a series permanently stops issuance.

A separate occupancy flag makes character #0 selectable. Later characters begin at #13 and use race IDs 0–12. The mixed-series test replaces Genesis house 1000 with second-generation house 1100 while retaining the character and farm.

| Player action | Outcome |
|---|---|
| Transfer active character | Settle up to nine plots at the old rate, then clear the slot. |
| Transfer one duplicate | Keep the slot and production if another identical unit remains. |
| Switch farms, unequip or transfer the last equipped unit | Crops in the field, occupied pens and visits in Scouting, Visiting or Feeding block the change. A Won encounter awaiting claim leaves the farm unlocked. |
| Send last idle property | Clear that slot. The recipient can equip it separately. |
| Operator batch transfer | Check final balances even for repeated IDs in the batch. |

> Issuance and admission are separate. A later asset series does not automatically expand the Genesis player cohort.

<a id="s35"></a>

## 35　The first seven crops

[简体中文](MECHANICS.zh-CN.md#s35)

Plot indices run from 0 to 8. Approve SEED to Homestead and call buy for seeds and fertilizer. The duration column gives block counts for Plains, Coast and Highlands in that order.

| Crop | Seed / item ID | Climate durations | Cost / units / price |
|---|---|---|---|
| 0 Wheat | 3000 / 4000 | 120 / 150 / 225 | 5 / 3 / 2 |
| 1 Carrot | 3001 / 4001 | 360 / 675 / 450 | 10 / 3 / 5 |
| 2 Potato | 3002 / 4002 | 900 / 1350 / 720 | 20 / 4 / 8 |
| 3 Tomato | 3003 / 4003 | 1440 / 1800 / 2700 | 40 / 5 / 14 |
| 4 Corn | 3004 / 4004 | 4320 / 5400 / 8100 | 100 / 5 / 35 |
| 5 Pumpkin | 3005 / 4005 | 10800 / 16200 / 8640 | 200 / 3 / 120 |
| 6 Strawberry | 3006 / 4006 | 21600 / 21600 / 17280 | 400 / 8 / 100 |

### When modifiers apply

Aster adds 5% speed. Marina adds 12% only on the Coast. Each applies during equipped intervals. Elowen raises watering credit from 10% to 12%, and Flint raises fertilizer from 20% to 24%. Care reads the current race at use, so both effects can apply in one cycle by changing characters.

> Each crop allows one watering and one fertilizer application. Water is free. Item 7000 costs 1 SEED in the local test. Credits stop at maturity.

<a id="s36"></a>

## 36　Two-wallet replay and results

[简体中文](MECHANICS.zh-CN.md#s36)

Two wallets activate with different mock tokens, claim and equip three NFTs each and spend 5 SEED each on wheat seed. The treasury sends 6 SEED to Homestead. Alice equips Aster on the Plains, waits 115 blocks and redeems three wheat.

| SEED ledger | Alice | Bob | Treasury | Reserve |
|---|---|---|---|---|
| Activated | 1,000 | 1,000 | 0 | 0 |
| Seeds bought | 995 | 995 | 10 | 0 |
| Reserve funded | 995 | 995 | 4 | 6 |
| Redeemed | 1,001 | 995 | 4 | 0 |

Total supply stays at 2,000 SEED. Insufficient reserves revert redemption and preserve the crops. The script advances blocks locally in Foundry.

### Three timelines for Plains wheat

    120 / 1.00 = 120       ceil(120 / 1.05) = 115       120 × (1 − 0.10 − 0.20) = 84

The cases are baseline, Aster alone, and both care actions at planting with no character bonus.

> Local results cover 80 Solidity tests, three growth checks and six deployment and wallet tests. Four fuzz tests ran 256 inputs each.

<a id="s37"></a>

## 37　Permissions and reproduction

[简体中文](MECHANICS.zh-CN.md#s37)

The local build uses Foundry 1.7.1, Solidity 0.8.30 and OpenZeppelin Contracts 5.4.0. Run the commands in the contracts directory of the code snapshot. The script simulates block progression on chain 31337 without private keys.

    npm ci --ignore-scripts     →     npm test     →     npm run demo

| Actor or interface | Scope |
|---|---|
| Genesis | The owner sets quotes. Players activate, request draws and claim. |
| Treasury | The owner can withdraw tokens and fund the reserve. |
| Homestead | The owner registers future distributors, caps, property types and climates. |
| equip / equipped | Equip or inspect character, house and farm slots. |
| plant / inspect | Plant or query the plot at the current block. |
| water / fertilize | Check maturity, usage limits and items. |
| harvest / redeem | Issue ERC-1155 goods and redeem against funded SEED. |

The three listed roles start with one address and allow separate two-step transfers. Section 51 covers relay permissions. Tests include reverse callbacks, receiver retries, repeated batch IDs and 48 crop and climate pairs.

> Contract code and test notes  ·  github.com/kKAqua/Blockshire/pull/1

<a id="s38"></a>

## 38　Nine additional regional crops

[简体中文](MECHANICS.zh-CN.md#s38)

Continued from section 35. Add the crop ID to 3000 for seeds and 4000 for harvested stock. Durations cover Plains, Coast and Highlands in that order. A dash excludes planting. All prices use SEED.

| ID and crop | Base | Regional blocks | Cost / yield / price |
|---|---|---|---|
| 7 Sugarcane | 300 | 300 / 240 / — | 8 / 4 / 3 |
| 8 Banana | 600 | 900 / 480 / — | 12 / 4 / 5 |
| 9 Pineapple | 1,200 | 1,800 / 960 / — | 24 / 4 / 9 |
| 10 Coconut | 2,400 | — / 1,920 / — | 40 / 5 / 14 |
| 11 Coffee | 3,600 | 5,400 / 2,880 / — | 60 / 5 / 20 |
| 12 Blueberry | 600 | 600 / 900 / 480 | 12 / 4 / 5 |
| 13 Cranberry | 1,200 | 1,800 / — / 960 | 24 / 4 / 9 |
| 14 Frost flower | 2,400 | — / — / 1,920 | 40 / 5 / 14 |
| 15 Clover | 2,400 | 1,920 / — / — | 40 / 5 / 14 |

### Why growers need other regions

Gaia Dragon needs 50 Plains clover and 10 Highlands frost flowers per meal. Leviathan Cub needs Plains clover and Glacial Dragon needs Coast coconuts. No single climate supplies a complete Mythic recipe.

> These prices, periods and yields are local test settings. Players may gift ERC-1155 goods or trade them for SEED on the market.

<a id="s39"></a>

## 39　Ranch costs and production

[简体中文](MECHANICS.zh-CN.md#s39)

Prices, rations and cycles apply to one animal. Add the breed number to 5000 for animals or 6000 for products. Each animal yields one unit per cycle. Multiply base blocks by 0.8, 1.0 or 1.5 for A, B or C in section 15 and round up.

| ID and breed | SEED | Feed | Units | Blocks |
|---|---|---|---|---|
| 0 Chicken | 20 | Wheat | 1 | 300 |
| 1 Cow | 60 | Corn | 2 | 900 |
| 2 Sheep | 45 | Wheat | 2 | 750 |
| 3 Pig | 40 | Potato | 2 | 600 |
| 4 Duck | 25 | Wheat | 1 | 300 |
| 5 Bee | 35 | Strawberry | 1 | 600 |
| 6 Peacock | 50 | Corn | 2 | 900 |
| 7 Buffalo | 70 | Sugarcane | 2 | 1,200 |
| 8 Alpaca | 55 | Carrot | 2 | 900 |
| 9 Yak | 80 | Potato | 2 | 1,200 |
| 10 Reindeer | 90 | Blueberry | 2 | 1,500 |

Approve Wildlife to buy livestock. Stabling removes one unit from inventory and removal returns it. Feed is consumed up front. A Plains chicken consumes one wheat and yields an egg after 240 blocks.

### QA-002 · Three sheep in one pen

On Emerald Plains, each sheep consumes two wheat and produces one wool after 750 blocks. The first sheep is fed at block N.

| Position in pen | Fed at block | First collection block | State at N+750 |
|---|---|---|---|
| 1 | N | N+750 | One wool ready |
| 2 | N+10 | N+760 | 10 blocks remaining |
| 3 | N+20 | N+770 | 20 blocks remaining |

The first sheep can be fed again immediately after collection. The other two collection blocks stay the same.

> Collect the selected animal’s output before feeding it again or removing it. Empty all three pens before switching farms.

<a id="s40"></a>

## 40　Encounter timing and rarity

[简体中文](MECHANICS.zh-CN.md#s40)

An activated wallet calls scout. Each plot harvest adds one to that wallet and farm type ID. Level starts at one and increases every 25 harvests up to 15. Distinct planted varieties count, including ripe crops left in place.

    period = floor(block.number / 300)       phase = period mod 12

| Tier | Phase | Additional gate |
|---|---|---|
| Common, Rare | 0–11 | Harvest and diversity gates in section 16 |
| Epic | 0–2 | Morning |
| Legendary | 0–1 | Early morning |
| Mythic | 0 | Clearing dawn, ripe regional specialty |

One scout per wallet per period. Eligible scouts have a 20% encounter chance, then draw among eligible weights. With all tiers open a Mythic appears on 0.2% of scouts. If only Common and Rare qualify, Rare appears on about 5.88% of scouts.

> Timing, levels, weather and odds are test settings. Phase zero simulates clearing rain. A miss, escape, expiry cleanup or taming starts a 300-block cooldown.

<a id="s41"></a>

## 41　Pet reservations and delivery

[简体中文](MECHANICS.zh-CN.md#s41)

A wallet has three slots. Scouting reserves one through random delivery and claim. Transfers by owners and approved operators check the recipient’s remaining capacity.

| Stage | Call | Effect and constraint |
|---|---|---|
| Idle | scout | Freeze region, eligible tier and edition. |
| Scouting | fulfill | Release on a miss or start the visit timer. |
| Visiting | feed / expire | Feed before expiry. Anyone may clear an expired visit. |
| Feeding | fulfill | Food spent. Retry a loss only within both limits. |
| Won | claimPet | The original wallet can retry rejected delivery. |

The original wallet retains the right to claim the pet. The client keeps a separate `claimPet()` entry outside the farm scenes, even after the player switches farms or transfers the last farm unit.

### Late delivery

A feed accepted before expiry may settle later. After 600 blocks, retry signals the original request state without taking more food or buying another word. Generation changes affect future encounters.

> Anyone can call deliver if the game failed to accept a stored result. A missing oracle response may keep the farm and pet slot locked indefinitely.

<a id="s42"></a>

## 42　A two-wallet Gaia Dragon replay

[简体中文](MECHANICS.zh-CN.md#s42)

The Plains grower equips Fenrir and the Highlands grower equips Void. The test buys, plants and harvests through normal interfaces without editing counters or balances.

| Step | Verified outcome |
|---|---|
| Grow | Twenty batches of 100 wheat harvests cost 500 SEED per batch. |
| Fund | The treasury funds 500 SEED per batch to redeem 250 wheat. |
| Qualify | Harvest clover ten times. Keep five crops planted, including ripe clover. |
| Shortfall | Missing ten frost flowers leaves all 50 clover and attempts intact. |
| Feed | Highlands sends ten frost flowers. The meal locks a 5.75% chance. |
| Transfer | Claim the pet of species M005 and transfer it to Highlands. |

    Fenrir   5% × 1.15 = 5.75%        Void   25% × 1.10 = 27.5%

Highlands wheat reaches 127.5 of 225 after 100 blocks. The sender loses the bonus. The recipient gains it only from receipt onward.

> A chosen successful random input exercises the full path. This run cannot estimate live taming frequency.

<a id="s43"></a>

## 43　Integration and verification

[简体中文](MECHANICS.zh-CN.md#s43)

Deploy Genesis, read homestead(), then deploy Wildlife and verify its farm and random source. The Homestead owner links Wildlife once. This module can consume crops and livestock, issue animals and products, and check transfers.

| Calls | Purpose |
|---|---|
| buyAnimal / stableAnimal | Buy an animal or place it in the first vacant position of the selected pen. |
| feedAnimal / collect / removeAnimal | QA-001 actions. QA-002 accepts these calls only when the pen holds exactly one animal. |
| penCount / animalAt (QA-002) | Read the pen count or the breed, occupancy and ready block of a specific position. |
| stableAnimalAt / feedAnimalAt / collectAt / removeAnimalAt (QA-002) | Select a pen and position to act on one animal. |
| conditions / encounter | Read eligibility, request and deadline. |
| recipe / stats / slotsUsed | Check ingredients, odds, price and capacity. |
| recycle | Burn an owned pet for SEED. A shortfall reverts the transaction. |
| nextGeneration | The owner advances the edition with the same roster. |

**QA-002 integration**　Pen and position indices both run from 0 to 2. Read each position with `animalAt` and refresh it on `AnimalSlotChanged`. Check occupancy before reading the breed and timer. Breed 0 means chicken. With multiple animals, the legacy `pens` getter returns a zero ready block regardless of individual progress. See the [contract calls and tests](https://github.com/kKAqua/Blockshire/blob/732a49b2290f82f4587dcc773847277c89b1c077/contracts/QA-002.md).

Homestead funds crop buybacks and Wildlife funds pet buybacks from separate reserves. Public testing still needs randomness, outage recovery, permission and budget checks.

    npm test                 npm run demo                 npm run demo:mythic

> Section 42 uses gifts. Section 47 trades both ingredients and the pet under the same farming and taming conditions. Both replays use controlled randomness.

<a id="s44"></a>

## 44　Trading and receiving assets

[简体中文](MECHANICS.zh-CN.md#s44)

Sellers and payers must be active. A buyer can receive the asset or name another wallet. The seller cannot pay for or receive the same order. Receipt grants no admission. Buyers equip a house, farm or character separately.

| Asset | Approval | Checks at delivery |
|---|---|---|
| Character | ERC-721 | One ID. Settle growth at the old rate and clear the equipped slot. |
| Pet | ERC-721 | Recipient needs a slot after reservations. Settle both farms first. |
| Property | ERC-1155 | Partial fills. Keep the last active farm while crops, livestock or unresolved visits lock it. |
| Inventory | ERC-1155 | Deliver seeds, crops, animals, products and items by ID and quantity. |

### Listings leave assets in the wallet

One live listing per seller, collection and ID. ERC-721 supports approval for a single ID. ERC-1155 operator approval covers the collection. Buyers approve the required SEED to Marketplace.

> Delivery enforces the same pet and property rules as a transfer. Sellers may use listed assets, but spending or transferring them invalidates the remainder.

<a id="s45"></a>

## 45　Order states and cancellation

[简体中文](MECHANICS.zh-CN.md#s45)

IDs begin at one. Price and expiry are fixed. Cancel and relist to change a price. The expiry block is excluded. The order of execution on-chain determines whether a cancellation or purchase lands first.

| Status | Meaning and action |
|---|---|
| Unknown | This ID has never been assigned. |
| Open | Quotable. Funds, approvals, locks and delivery still matter. |
| Filled | No units remain. The order cannot fill again. |
| Cancelled | The seller cancelled the remainder. Earlier fills stand. |
| Expired | The deadline was reached. Unfilled units remain in the record. |
| Moved | An external departure, use or burn invalidated the order. Restocking cannot revive it. |
| Unapproved | Approval is missing. Renewal can resume trading. The seller can still cancel. |

### When a remainder becomes invalid

A counter tracks departures per wallet and ID. Partial fills advance the corresponding order. Deposits, transfers to self and zero amounts leave it intact. Even spending surplus units of the same ID invalidates the remainder.

> Call cancel to withdraw a listing permanently. Renewing an approval cannot revive a cancelled order.

<a id="s46"></a>

## 46　Partial fills and reconciliation

[简体中文](MECHANICS.zh-CN.md#s46)

A Plains grower spends 170 SEED on 34 seeds and harvests 102 wheat. The seller lists 100 at 3 SEED per unit. The buyer takes 40 and the seller cancels the rest. Amounts are in SEED.

| Step | Seller | Buyer | Treasury | Open units |
|---|---|---|---|---|
| Start | 1,000 | 1,000 | 0 | 0 |
| Listed | 830 | 1,000 | 170 | 100 |
| Filled 40 | 947.6 | 880 | 172.4 | 60 |
| Cancelled | 947.6 | 880 | 172.4 | 0 |

The seller keeps 62 units, including 60 from the cancelled remainder and two never listed. The buyer holds 40. Marketplace retains no wheat or payment. The 2.4 SEED treasury fee does not automatically fund either buyback pool.

### Rounding across an order

    F(x) = floor(x × 200 / 10,000)        fee = F(G + q × p) − F(G)

G is prior gross volume on this order, q is the new quantity and p is unit price. Rounding uses whole base units with 10¹⁸ units per SEED. Net proceeds equal gross payment minus the incremental fee.

> The local rate is fixed at 2%. Splitting one order into fills leaves its total fee unchanged. Separate orders round independently.

<a id="s47"></a>

## 47　Trading frost flowers and Gaia Dragon

[简体中文](MECHANICS.zh-CN.md#s47)

The Highlands grower from section 42 raises ten frost flowers. In this replay the grower sells them to the Plains player and later buys the tamed pet. The ledger starts after farming and ends before the next seed purchase.

| SEED ledger | Plains | Highlands | Treasury |
|---|---|---|---|
| Before trade | 485 | 920 | 595 |
| Flower sale | 305 | 1,096.4 | 598.6 |
| Dragon sale | 795 | 596.4 | 608.6 |

### First trade · ingredients

Plains pays 180 SEED for ten flowers at 18 each. Highlands receives 176.4 and the treasury takes 3.6. Plains feeds ten flowers and 50 clover. The test uses a successful taming result.

### Second trade · pet

Highlands buys Gaia Dragon for 500 SEED. Plains receives 490 and frees a pet slot. The treasury takes 10. With Void equipped, the new owner earns 127.5 growth points over 100 blocks.

> Total volume is 680 SEED and fees are 13.6. Scripted prices and controlled randomness test settlement. They provide no evidence of market value or realized revenue.

<a id="s48"></a>

## 48　Trading without a frontend

[简体中文](MECHANICS.zh-CN.md#s48)

Deploy Marketplace(genesis) after linking Wildlife in section 43. It reads the treasury, SEED and four asset addresses from the game. It exposes no administrator price editing or withdrawal function.

| Call | Purpose |
|---|---|
| list | Set collection, ID, quantity, unit price and expiry block. |
| orderCount / page | Start at ID one. Read up to 50 records including history. |
| order / latest / status | Look up the record by ID or seller and asset, then check status. |
| quote | Read payment, fee and seller proceeds. |
| buy | Set order ID, units, maximum payment and recipient. |
| cancel | The seller permanently cancels unfilled units. |

### Replay in the contracts directory

    npm run demo:market                          npm run demo:trade

Tests cover insufficient allowance, expiry, locked farms, rejected delivery and full pet slots. Payment, fee, delivery and the order update all revert together on failure.

> All four local replays passed. Section 52 covers wallet, inventory, order and request checks across local deployments.

<a id="s49"></a>

## 49　When to start a fresh farm

[简体中文](MECHANICS.zh-CN.md#s49)

One tester wants to repeat the opening draw while another waits for wheat. A second deployment lets the first start over while the second keeps playing. Each round has its own 13 founder seats.

| What changes | Action | Player impact |
|---|---|---|
| Art or translation | Keep the round | Keep inventory and approvals. |
| First session | Deploy a round | Same wallet can activate again. |
| Contract logic | Build and deploy | New addresses run the revision. |
| Prior issue | Verify and select | Read its current state. |

### Test rounds and asset generations

First-edition characters, houses, farms and pets remain Genesis in each round. Switching environments does not issue a new generation. The 13-seat limit applies per deployment. Test assets carry no migration promise.

> Rounds on one chain share its block height. Wheat keeps growing and orders and feeding windows expire. Restoring a local farm requires saved chain state as well as its addresses.

<a id="s50"></a>

## 50　Finding the right farm

[简体中文](MECHANICS.zh-CN.md#s50)

A wallet and contract address can point to different farms after a local reset. Replaying deployment nonces can reproduce addresses. A fresh 32-byte identifier is stored on-chain for each round.

```mermaid
flowchart TD
    N0["Pick round"]
    N1["Read manifest"]
    N2["Checks pass?"]
    N3["Keep prior config"]
    N4["Stop switch"]
    N5["Load farm"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N5
    N2 -->|No| N4
    N4 --> N3
```

| Check | What to compare |
|---|---|
| chainId / roundId | Match the wallet network and on-chain roundId() to the manifest. |
| abiPath / abiSha256 | Keep and verify the ABI file for that round. |
| addresses / codeHashes | Check runtime bytecode and links between contracts. |
| receipts | Record transaction hashes, blocks and gas used. |

Selection updates a local manifest. Clients should separate balances by chain, round and wallet and discard stale subscriptions and unsigned transactions. Players can also use the round ABI directly.

> An interruption preserves the old selection and a transaction log. Confirmed actions stand. Checksums verify consistency. Obtain the manifest from a trusted source.

<a id="s51"></a>

## 51　Randomness for draws and taming

[简体中文](MECHANICS.zh-CN.md#s51)

Draws and encounters can both use local ID 1. The relay pairs the calling contract with its ID to find the provider request. Only the bound Genesis and Wildlife contracts can request a word. Only the configured wrapper can return it.

| State | Meaning | Next step |
|---|---|---|
| Pending | No word yet. | Wait with the slot reserved. |
| Ready | Stored but not delivered. | Anyone can deliver the same word. |
| Delivered | Game accepted the word. | Settle founders in order. Claim eligible rewards. |

### Funding each round

The Base Sepolia configuration uses Chainlink VRF v2.5 with native test ETH. It requests one word, three confirmations and a callback limit of 350,000 gas. Each round sets initial funding and a per-request cap. An excessive quote or shortfall reverts the action.

Anyone may top up the relay. Its owner may withdraw unused test ETH and cannot edit an outcome. The two buyback pools hold SEED separately.

> After 600 blocks, retry only signals the existing request. Missing results can block a founder queue, farm or pet slot indefinitely. Live fulfillment and costs remain unverified.

<a id="s52"></a>

## 52　Two rounds with the same wallet

[简体中文](MECHANICS.zh-CN.md#s52)

On local Anvil, round A left one draw pending. The same wallet activated in round B and finished its draw first. The local simulator supplied both words.

| Observation | ui-001 · A | ui-002 · B |
|---|---|---|
| Setup transactions | 12 | 12 |
| Admission | 1 MockUSDC | 1 MockUSDT |
| Starter grant | 1,000 SEED | 1,000 SEED |
| Founder ID | 0 | 12 |
| Wheat after A harvest | 3 | 0 |

### A separate two-wallet fixture

A farmer spends 21 SEED on four seeds and one fertilizer, then lists three wheat. Another wallet buys one for 3 SEED. The farmer goes from 979 to 981.94 SEED. The treasury receives a 0.06 SEED fee. Two wheat remain for sale.

    npm run test:rounds

Tests rejected duplicate tags, incomplete deployments, corrupted ABIs, changed runtime code and reused addresses after a reset. Each rejection preserved the active selection.

> Both fixtures ran locally. The next section covers the 11 confirmed Base Sepolia setup transactions. Revenue and retention remain unmeasured.

<a id="s53"></a>

## 53　What the first deployment proves

[简体中文](MECHANICS.zh-CN.md#s53)

Blockshire deployed qa-001 on Base Sepolia on 15 December 2026. Setup spanned blocks 72,032,833 to 72,037,210. The snapshot below uses block 72,037,525 at 10:09:33 UTC.

| Check | Observed on-chain |
|---|---|
| Setup | All six deployments and five configuration calls succeeded. |
| Admission | 13 of 13 seats available, zero activations. |
| Price | 1 MockUSDC or 1 MockUSDT, both at version 1. |
| Randomness | Zero draw and wildlife requests. |
| Economy | Zero SEED supply, orders and buyback reserves. |

### Simulating the first minute

Two independent simulations started from the same snapshot. Each claimed a faucet token, approved the exact price and activated. Treasury received one token. The player received 1,000 SEED and requested three draws. A second activation reverted.

> Each simulation reduced seats to 12 in temporary state only. No transactions were sent. Live randomness, NFT claims and the first trade remain open.

<a id="s54"></a>

## 54　Which contracts belong to this round

[简体中文](MECHANICS.zh-CN.md#s54)

Chain ID 84532, source commit 3b43a64. These are the 12 project contracts and one external wrapper. Use full addresses and the ABI from the registry for calls.

| Contract | Address | Role |
|---|---|---|
| Genesis | 0x2108f4…5c0fFE | Admission and draws |
| Seed | 0x34db85…134437 | SEED currency |
| Treasury | 0x1B0c2f…DCaC91 | Payments and fees |
| GenesisCharacters | 0xf2be27…e4e900 | Founder NFTs |
| GenesisProperties | 0x54fD07…CC8f87 | Houses and farms |
| Homestead | 0x927639…3b2176 | Farming and buybacks |
| FarmItems | 0x69Cb80…92D0E9 | Items and produce |
| Wildlife | 0xD27f9F…dA1DC9 | Ranch and pets |
| Marketplace | 0xB4eE67…6a642C | Listings and trades |
| MockUSDC | 0xFa5b7C…5c8864 | Test faucet |
| MockUSDT | 0xe0b04D…53B583 | Test faucet |
| RoundRandomness | 0x80B06a…d95F7E | Request routing |
| Wrapper | 0x7a1BaC…A5ebed | External VRF service |

### Public evidence

    github.com/kKAqua/Blockshire/tree/master/deployments/84532/qa-001

> Runtime hashes and contract links matched the deployment record. An independent audit and explorer source verification are separate checks.

<a id="s55"></a>

## 55　Deployment costs and reserves

[简体中文](MECHANICS.zh-CN.md#s55)

The 11 outer transactions used 18,129,335 gas. Gas measures work. The figures below separate setup charges in test ETH from resources available to run the game.

| Steps | Action | Gas |
|---|---|---|
| 1–5 | Relay, faucets, Genesis and Wildlife | 15,437,125 |
| 6–8 | Bind modules and deploy market | 2,031,987 |
| 9 | Fund the relay | 190,070 |
| 10–11 | Open both quotes | 470,153 |

### Checking the receipts

    Σ (gasUsed × effectiveGasPrice + l1Fee) = 104,090,301,999,167 wei

The receipt fields total about 0.00010409 test ETH. Relayed calls may have different payers. The relay separately holds 0.001 test ETH with a cap of 0.0001 per request.

### Who funds buybacks

Homestead pays for crops and Wildlife pays for pets. Both held 0 SEED. Transfer existing SEED to each reserve separately and compare its balance with the quoted payout for the quantity offered.

> Request quotes vary. Live callback costs and player spending need separate measurements during play.

<a id="s56"></a>

## 56　The first player test

[简体中文](MECHANICS.zh-CN.md#s56)

Start with one test wallet. Verify claims before inviting a second wallet to trade. Each activation consumes one seat. Use the round’s mock tokens and record transaction hashes, blocks and balances.

| Stage | Action and evidence |
|---|---|
| 01  Activate | Use one faucet. Read seats and quote. Approve the exact amount for Genesis, activate, then check active and 1,000 SEED. |
| 02  Founder | Call requestDraw(0). Record the local ID and the matching VRF key. |
| 03  Delivery | Wait while Pending. If Ready, use deliver for the same word. After Delivered, call settleCharacters. |
| 04  Claim | Claim when Fulfilled. Verify ownership. Request and claim the house and farm separately using categories 1 and 2. |
| 05  Harvest | Equip, buy seed, plant and harvest. Check the maturity block and inventory. Trade with a second wallet. |

### If a draw stalls

Inspect the original request. If a callback is missing, log both IDs and the elapsed blocks. Pause further founder requests because later assignments wait for the earlier result.

> Run python3 replay.py for a read-only check without signing or taking a seat. For live testing, follow the registry in §54.
