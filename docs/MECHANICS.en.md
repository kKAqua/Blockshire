# Blockshire · Gameplay and Economy White Paper

[简体中文](MECHANICS.zh-CN.md) · English · [Project overview](PROJECT.en.md)

**v0.5  /  2026-12-15  /  Design draft · Testnet plan**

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

> The project is at the design and growth-prototype stage. Thirteen Genesis characters bound the first admission cohort. Conversion, retention, revenue and on-chain sales await validation.

### Scope of the pilot

The pilot connects admission, production and cross-region trading in one reproducible journey. The second planting decision is particularly revealing. Once a player has harvested, stock on hand, scarce ingredients and offers from other farmers can influence what they plant next.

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

### Status of rules and values

Design commitments describe intended product rules. Tables and formulas marked proposed or illustrative are inputs for balance testing. Open decisions require calibration. Prototype evidence applies only to the calculations already implemented.

> Base Sepolia is the target test network. All test payments use mock assets. Blocks are the unit of game time. Minute conversions assume two seconds per block for illustration.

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

### Example first session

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

> Future thresholds can vary by token. Register addresses, base-unit prices and effective blocks. Account for treasury receipts separately from in-game buyback budgets.

<a id="s05"></a>

## 05　Draws, randomness and minting

[简体中文](MECHANICS.zh-CN.md#s05)

Each draw issues one asset. A card reveal, a chest opening and an unfolding map show the recorded character, house and farm outcomes. Delivery is bound to the original activated wallet.

| State | Recorded state | Next action |
|---|---|---|
| AVAILABLE | Wallet, category, series, entitlement | Request and lock entitlement |
| PENDING | Request ID, pool version, seat | Receive verifiable randomness |
| FULFILLED | Fix character ID or asset type | Mint to original wallet |
| MINTED | Asset ID, amount, event | Read balance and restore UI |

### How the pools allocate assets

Draw a character uniformly from the remaining set without replacement. A specific character starts at 1/13 and has a 1/5 chance if still available among five. House and farm weights permit repeated types across wallets. Their total supply caps remain open.

### Proposed recovery policy

Allocate concurrent requests in submission order to prevent callback ordering from selecting outcomes. Retain a fixed result when a wallet rejects delivery. Timeout recovery, maximum wait and provider outage handling still require validation.

> VRF is a candidate source of randomness. Asynchronous fulfillment depends on provider availability. Retries must resume the same request.

<a id="s06"></a>

## 06　Ownership and asset utility

[简体中文](MECHANICS.zh-CN.md#s06)

Characters and pets move as individual identities. Houses, farms, crops and items of the same type use quantity balances. Asset type, generation and unique identity are distinct fields.

| Asset | Standard | Origin | Primary use |
|---|---|---|---|
| Access | Wallet state | Activation | Play access |
| SEED | ERC-20* | Starter, sales, trades | Settlement |
| Character | ERC-721 | Character draw | Identity, talent |
| House | ERC-1155 | House draw | Interior, storage |
| Farm | ERC-1155 | Farm draw | Climate, ranch |
| Pet | ERC-721* | First taming | Growth boost |
| Seeds, items | ERC-1155* | Shop or market | Plant, tend |
| Crops | ERC-1155* | Harvest | Trade, feed |
| Livestock, goods | ERC-1155* | Ranch system | Produce, craft |

An asterisk denotes a proposed implementation. SEED is the settlement token. Planting seeds use item type IDs. The interface distinguishes the units. A wild monster is an encounter record until tamed.

> Proposed save keying uses wallet and scene type. Selling a farm transfers one unit. Harvest history, room layout and orders stay with the seller.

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

Register a series, set caps and weights, activate, close and freeze it. Lifetime Genesis character issuance is capped at 13, one founder per race, even after burns. The planned 3 house, 3 farm and 15 pet types have separate supply decisions.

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

<a id="s09"></a>

## 09　Houses and equipment changes

[简体中文](MECHANICS.zh-CN.md#s09)

A house draw sets the interior and starting space. Each type has its own furnishing layout. The following dimensions, capacities and draw weights are proposed for the first test.

| House | ID | Weight | Interior | Storage slots |
|---|---|---|---|---|
| Wooden Cottage | 1000 | 70% | 8 × 8 | 30 |
| Country Manor | 1001 | 25% | 12 × 12 | 60 |
| Mystic Treehouse | 1002 | 5% | 16 × 16 | 120 |

The cottage features timber and a fireplace, the manor a kitchen and balcony, and the treehouse a spiral stair and loft. Proposed storage slots organize displays and shortcuts. Wallet holdings are read from on-chain balances.

### Transfer and switching rules · proposed

| Action | Outcome |
|---|---|
| Change house | Save the layout and load displays up to the new capacity. |
| Switch farms | Harvest or abandon crops, relocate livestock and resolve encounters. |
| Send final unit | Lock the last active farm unit during production. Unequip it when transferred idle. |
| Transfer a booster | Settle prior progress on both sides before changing future rates. |

> Slots are shared across generations. Market settlement and direct transfers must run the same checks.

<a id="s10"></a>

## 10　Three climates and regional trade

[简体中文](MECHANICS.zh-CN.md#s10)

Genesis farms share a starting layout. Climate changes production times and available species. Draw weights, nine plots and three ranch spaces are proposed.

| Attribute | Emerald Plains | Sunshore Coast | Frostpeak Highlands |
|---|---|---|---|
| Type ID | 2000 | 2001 | 2002 |
| Weight | 34% | 33% | 33% |
| Landscape | Woodland valley | Palms and coves | Snow and pines |
| Plots / pens | 9 / 3 | 9 / 3 | 9 / 3 |
| Specialty | Clover | Coconut | Frost flower |
| Mythic species | Gaia Dragon | Leviathan Cub | Glacial Dragon |
| Imported feed | Frost flower | Clover | Coconut |

### How a cross-region order forms

A Plains player has stored 50 clover. A single Gaia Dragon attempt still requires ten frost flowers, available only in the Highlands. The player can list surplus crops in advance to fund the imported flowers.

> With 13 independent farm draws, a given 33% region has a 0.67¹³ chance of being absent, about 0.55%. Test whether actual producers and high-tier materials are available.

<a id="s11"></a>

## 11　Crop catalogue and climate factors

[简体中文](MECHANICS.zh-CN.md#s11)

Proposed multipliers apply to base maturity blocks, rounded up. A factor of 0.8 is favorable, 1.0 neutral and 1.5 adverse. A dash marks an incompatible crop.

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

<a id="s12"></a>

## 12　Seed costs and harvest quotes

[简体中文](MECHANICS.zh-CN.md#s12)

These eight crops use the initial proposed prices in SEED. The spread is harvest quantity times buyback price less seed cost. Network fees, fertilizer, tools and failed attempts are additional costs.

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

¹ Net deducts seed cost only. Grape comes from the early pricing table and is outside the 16-crop climate catalogue. Keep it as a candidate until assigned a climate. Nine climate-listed crops still need cost, duration, yield and buyback pricing.

### Comparing the use of one plot

Plains wheat leaves 1 per 120 blocks. Plains tomatoes leave 30 per 1,440. Twelve wheat cycles in the same window leave 12. Without additional tomato constraints, wheat needs demand from feed or orders.

> The next balance pass should compare output per 1,000 blocks, transactions per cycle and working capital.

<a id="s13"></a>

## 13　Tools and growth settlement

[简体中文](MECHANICS.zh-CN.md#s13)

Proposed rules snapshot crop and climate at planting. Each intervention settles elapsed progress and checks that the crop is still growing. Allow one watering and one fertilizer application per cycle for the first test. Revert excess uses.

| Item | Cost per use | Base effect | Talent |
|---|---|---|---|
| Seed | One matching seed | Fills an empty plot | Check climate |
| Watering can | One use, wear TBD | +10% of target | Elowen → 12% |
| Fertilizer | One fertilizer | +20% of target | Flint → 24% |
| Durable tools | Base wear d | Track durability | Zero → 0.8d |
| Feed crops | Species recipe | One attempt | Fenrir → 1.15p |

### Calculation order · proposed

    D = ceil(B × C)      v = 1 + R + P      T = ceil(max(0, D − X) / v)

B is base blocks, C climate and D the maturity target. R is the applicable character speed bonus and P the total pet bonus. X includes elapsed intervals times their rates and care credits based on D. T estimates remaining blocks at the current rate.

> The proposed care denominator is climate-adjusted D. Use basis points and round up at maturity. The prototype supports integer percentage boosts.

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

### Three changes on a wheat plot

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

A farm includes a ranch with three proposed starting pens. Check habitat before placing an animal. A, B and C indicate high, medium and low suitability. A dash excludes the animal. Production multipliers require separate calibration.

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

### A production cycle · proposed

Place an animal in a free pen, submit feed and record start and target blocks. Claim output once at maturity and clear the cycle. Resolve pending cycles before transfer. Animal acquisition, feed recipes, durations and yields remain open.

> Ranch pens hold production animals. Companion pets use their own three slots. The two capacities are independent.

<a id="s16"></a>

## 16　When monsters appear

[简体中文](MECHANICS.zh-CN.md#s16)

First check for a free pet slot, an active farm and an existing encounter. Evaluate climate, level, cumulative harvests, crop diversity, time and weather. Passing these checks makes the farm eligible for an encounter roll.

| Proposed gate | Common | Rare | Epic | Legend | Mythic |
|---|---|---|---|---|---|
| Farm level | 1 | 3 | 5 | 10 | 15 |
| Harvests | 10 | 50 | 200 | 500 | 2,000 |
| Crop types | 1 | 2 | 3 | 4 | 5 |
| Weather | — | — | Yes | Yes | Yes |
| Time gate | — | — | Yes | Yes | Yes |
| Window blocks | 900 | 600 | 450 | 300 | 150 |
| Minutes | 30 | 20 | 15 | 10 | 5 |
| Feed limit | 3 | 3 | 3 | 3 | 3 |

### Triggers and expiry · proposed

Allow one check per eligible farming period. A player or third party may trigger evaluation against the fixed period state. Only one encounter may be active per farm. The window opens at encounter resolution and closes immediately before the deadline block. Escape or taming starts a cooldown.

> XP progression, base spawn chance, period length, cooldown and weather generation remain open. Refreshing a client or transferring an asset must preserve the player cooldown.

<a id="s17"></a>

## 17　Taming and probability

[简体中文](MECHANICS.zh-CN.md#s17)

```mermaid
flowchart TD
    N0["Encounter"]
    N1["Feed in time"]
    N2["Success?"]
    N3["Mint and equip"]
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

Proposed roster of 15 species. Each region has one species per tier, from Common to Mythic. Recipes are per attempt. A pet NFT is created on successful taming.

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
| Starter grant | +1,000 SEED | Track grants, funding TBD |
| Shop | Spend SEED, acquire items | Collect payments, burn TBD |
| Buyback | Sell assets for SEED | Spend finite reserves |
| Peer trade | Swap assets between players | Transfer balances and fees |
| Taming, craft | Consume ingredients | Reduce material supply |

> Thirteen activations distribute 13,000 SEED. Each wallet pays one admission-token unit, accounted for by token. SEED supply limits, funding sources and external conversion policy remain open.

<a id="s21"></a>

## 21　Buybacks and budget pressure

[简体中文](MECHANICS.zh-CN.md#s21)

Bind trades to a quote version, quantity and minimum proceeds. Revert stale quotes, insufficient inventory or insufficient budget. A redeemed pet is burned, its slot released and its taming provenance retained in historical events.

| Pet tier | Proposed SEED | Starter grants equivalent |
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

Proposed fixed-price orders carry the asset contract, ID, quantity, unit price, expiry and approval. Buyers specify quantity, maximum payment and recipient. Sellers can cancel an unfilled balance before execution.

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

### Worked partial fill

A seller lists 100 wheat at 3 SEED each. A buyer pays 120 for 40. At an illustrative 2% fee, the seller receives 117.6 and the protocol 2.4. The remaining order is 60. Fee precision and rounding remain open.

At the proposed official price the same 40 wheat return 80 SEED. A buyer must value the goods enough to sustain the 37.6 premium. Revoked approval, transfer, expiry or full pet slots revert settlement.

> ERC-721 orders settle one unit. ERC-1155 orders may fill partially. Proposed non-custodial listings recheck ownership and balances at execution.

### Order history

Record order ID, counterparties, filled units, payment, fee and remaining quantity. The client can reload current status by order ID after a restart.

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

The proposed top-down pixel farm uses arrow keys or WASD for movement and a pointer for tools and plots. Houses, trees, bridges and water define walkable areas. Local movement responds immediately. Production actions request wallet confirmation.

| View | Visible information | Player action |
|---|---|---|
| Entry | Network, quote, seats | Connect, approve, activate |
| Draws | Card, chest and map reveal | Inspect or claim |
| Field | Stage, blocks left, boosts | Plant, tend, harvest |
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

> These are proposed responsibilities. Deployment may combine modules. Paginated asset and order reads preserve discovery during indexer outages.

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

The repository contains growth.mjs and growth.test.mjs. The prototype settles intervals with integer percentage boosts. Tests cover maturity, mid-cycle acquisition, the three-slot limit and reversed blocks. The full game remains in design.

| Stage | Scope | Evidence |
|---|---|---|
| v0.1–0.3 | Admission, draws and series | Capacity and recovery tests |
| v0.4–0.5 | Equipment and scenes | Reload from wallet |
| v0.6–0.7 | Farming, ranch and pets | Timing and probability tests |
| v0.8–0.9 | Buybacks and market | Trade and stress tests |
| v1.0 | Public testnet | Addresses, ABIs, replay |

### Decisions before public testing

Settle randomness, timeout recovery and upgrade authority. Complete crop prices, animal yields and weather periods. Verify Mythic ingredient availability in every climate. Define SEED funding, treasury authority, budget periods, fee precision and transaction-cost limits.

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

The proposed stack uses Solidity and Foundry, Phaser with TypeScript and Next.js, and wallet access through Wagmi, Viem and RainbowKit. Optional Ponder and PostgreSQL support indexing. GitHub hosts development.

> Prototype verification  ·  node --test growth.test.mjs

<a id="s31"></a>

## 31　Talent names and effect boundaries

[简体中文](MECHANICS.zh-CN.md#s31)

This companion to section 08 specifies proposed talent boundaries for testing. Settle prior intervals before character changes to prevent duplicated benefits.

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
