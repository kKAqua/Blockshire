# BlockShire · Ver. 004 RC3

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-004/) · [Store operations](../../contracts/ver-004/admin/#english) · [Player client](../../frontend/ver-004/)

**This release candidate has not been deployed.** It [schedules meals by production status](#care), keeping the [RC2 care thresholds](https://github.com/kKAqua/Blockshire/blob/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/docs/ver-004/MECHANICS.en.md) and the [RC1 store](https://github.com/kKAqua/Blockshire/blob/4d011712505e7917ef575433e889fe96c44230bb/docs/ver-004/MECHANICS.en.md). It retains the starting production cycles and artwork from [Ver. 003 RC5](../ver-003/MECHANICS.en.md) and requires a fresh deployment. Existing NFTs, SEED, orders and player progress stay in the [Ver. 003 game](https://kkaqua.github.io/Blockshire/ver-003/play/).

<a id="care"></a>
## Animal care and automatic feeders

**A chicken on the plains** needs one wheat and enough trough water to start a production cycle. Collect the egg after about six minutes. Before leaving, collect any finished batch and use `Return to bag`. An idle animal in the bag needs no food or water and produces nothing.

All 11 breeds start with these care settings. At a constant 10× speed the clock advances five ticks per second, even while the player is offline. Count from stabling or the last meal. Collecting produce leaves the timer running.

| Elapsed time without another meal | Ticks | Stage | Effect |
| --- | ---: | --- | --- |
| Under 30 minutes | 0–8,999 | Healthy | Collect a finished batch and feed manually to start another |
| 30 minutes | 9,000 | Hungry | Expected pending yield falls to 75% of the normal amount |
| 1 hour | 18,000 | Paused | Any uncollected output falls to zero. Resolve the batch before feeding again or returning the animal to the bag |
| 24 hours | 432,000 | Critical | A manual meal can still save the animal. An idle animal can also return to the bag |
| 72 hours | 1,296,000 | Dead | Pay to clear the position. The animal cannot be revived |

A fractional yield rounds probabilistically to whole items. A hungry chicken may give one egg or none. Accelerated feed shortens the current production cycle only. Adverse weather can kill an animal at maturity independently of starvation.

### Optional feeder

After building a pen, spend **120 SEED** once to unlock its feeder. Payment goes to the buyback pool. The unlock covers all three positions for that player and pen. It persists when the pen is empty or the player changes farms. All three pens together cost an additional 360 SEED. Manual feeding remains available without a feeder fee.

Store up to 48 normal meals per animal. A chicken eats one wheat per meal and a cow eats two corn. Each position draws from its own reserve. Withdraw any unused food or leave it in the feeder. Returning a live animal or clearing a dead one also returns unused food.

| Animal status | When to stock | Meal interval with food in reserve |
| --- | --- | --- |
| Production started, including a batch waiting for collection | Before hunger | Every 30 minutes to prevent hunger losses on this batch |
| Idle after stabling or collection | Before critical health | Every 24 hours to prevent starvation |

**Collection automatically slows feeding.** The contract settles any meals due before collection and calculates the next meal from the last time the animal ate. For example, feed a chicken at noon, let it eat from the reserve at 12:30, then collect at 12:40. If the chicken stays idle with food in reserve, the next meal is due at 12:30 the following day.

Depositing food and collecting produce leave the timer running. Once food runs out, count from the last meal. The displayed balance excludes meals already eaten. The contract burns consumed crops at the next deposit, withdrawal, manual feeding, collection or exit. Automatic meals need no signature. Feeders cannot start production, collect produce, refill the water trough or prevent weather losses. A fresh production cycle needs a manual meal and enough water.

**How much wheat to store.** Count from the manual meal. Store one wheat for collection after 40 minutes or two for collection after exactly one hour. Leaving an egg uncollected for 24 hours can use 48 wheat worth 192 SEED at the starting buyback price. A standard egg sells for 10 SEED. Collect first and an idle chicken uses just one wheat worth 4 SEED per 24 hours. For a longer absence, return the idle chicken to the bag to avoid all feed costs. See the [budget and feeding tables](ECONOMY.zh-CN.md#feeder).

<a id="store"></a>
## Official buybacks and resale

Sell harvested crops to the Produce Vendor and animal products to the Tavern Maid. Each successful buyback adds the exact quantity purchased to both stock and the quantity listed for sale. Other players can buy the goods at the official sale price. Existing unlisted units remain off the shelf.

| Action | Store inventory | SEED reserve |
| --- | --- | --- |
| Player sells produce | Receives the original NFTs and lists the incoming quantity | Pays the seller at the buyback price |
| Player buys produce | Transfers NFTs to the buyer and reduces the listed quantity | Receives the sale proceeds |
| Admin mints stock or someone transfers goods directly | Receives stock for manual listing | Unchanged |
| Admin delists units | Keeps the goods and reduces the listed quantity | Unchanged |
| Admin burns stock | Permanently removes units, using unlisted stock first | Unchanged |

**Wheat example.** At the starting prices, the store pays 4 SEED per unit and charges 8 SEED on resale. Suppose it holds five units and offers two for sale.

| Step | Held | Listed | Unlisted | Change in reserve |
| --- | ---: | ---: | ---: | ---: |
| Start | 5 | 2 | 3 | 0 |
| Buy back four | 9 | 6 | 3 | −16 SEED |
| Sell two | 7 | 4 | 3 | +16 SEED |
| Burn five | 2 | 2 | 0 | 0 |

The reserve returns to its starting balance. Four units and 16 SEED still count toward the day's buyback limits. The counters reset at midnight UTC independently of game time.

- Only harvested crops and animal products in the Farm collection qualify. Seed purchases still mint seeds on demand. Planting consumes a seed NFT. Livestock, tools, pets and player listings retain their existing rules.
- Purchases require available listings and an enabled NPC service. Buybacks also depend on the active price, product limits, category budget and reserve balance. A failed settlement rolls back transfers, listings and budget usage together.
- Only the Homestead owner may burn this produce from the official store. If the stock or listing count changes before execution, the transaction fails. A burn never touches player inventory or SEED. To pause existing sales, delist units instead. Future successful buybacks will list the new arrivals.
- [OfficialStore](../../contracts/ver-004/src/OfficialStore.sol) holds the NFTs. BuybackTreasury holds the SEED reserve. Resale transfers existing tokens. The starting sale price is twice the buyback price. The owner can adjust these prices while keeping the buyback price at or below the sale price.

<a id="release"></a>
## Playtest and release

The deployment target is Base Sepolia, chain ID 84532. At 10×, one 900-tick day lasts about three minutes. [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) runs locally without a wallet or an on-chain reward. After [deployment](../../contracts/ver-004/ROUNDS.md#english), verify the record and bind the player client. Have one player sell wheat and eggs and another buy them. Check inventory, listings, both wallets and daily budget usage. For the ranch, test the fee, shared access within one pen and the separate meal balances of the three positions. Verify the schedule before and after collection, then check unused food returns.

## Start a farm

By default, activation grants 1,000 SEED once. Draw and equip a character, a house and a farm. A normal wallet gets one draw per category. The Genesis owner may draw again once the previous NFT in that category has been minted, subject to the remaining supply. Direct administrative mints and random draws share caps. Characters have 13 unique designs. Houses are limited to 8 cabins, 4 villas and 1 treehouse. Farms are limited to 5 plains, 4 coast and 4 highlands.

Each active wallet can claim a watering can, bucket, hoe, hammer and sickle at the Workshop once each. Losing, breaking or transferring an item does not restore its claim. Starting replacement prices are 20, 20, 120, 80 and 20 SEED respectively. A full can starts with three measures. Each plot takes one, two or three measures and one standard wear point. A partial refill draws only the missing volume. One bucket fills one trough by default.

A sickle (Items #7006) has 100 durability. Harvesting a live mature plot spends one point regardless of the yield. With no sickle, the crop stays in place. A dead crop still occupies its plot. Clearing it requires one sickle point and gives no produce or harvest credit. A transfer preserves the remaining durability. The last point finishes the action and destroys the worn sickle. Wear and yield settle in one transaction and revert together on failure.

One plot is available at the start. Expansion progress belongs to the player address. A land sale leaves it with the seller. Only the next plot or pen can be unlocked. Both the quoted payment and the required tool wear settle in a single transaction.

| Plot | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SEED | 550 | 900 | 1,400 | 2,100 | 3,000 | 4,200 | 5,600 | 7,500 |
| Hoe wear | 5 | 10 | 15 | 20 | 25 | 30 | 40 | 55 |

A hoe has 100 durability. A hammer breaks after a single use. The three pens cost 350, 1,200 and 3,200 SEED, plus one hammer each. A new ranch starts empty and locked. Each pen adds three positions for a single breed. A first expansion, one pen, one chicken and two wheat seeds leave 45 SEED. Installing a feeder immediately would put the total at 1,075 SEED, above the initial grant. For a 50 SEED buffer, sell surplus wheat before buying the chicken and keep its feed on hand.

## Clearing a dead animal

A dead animal stops drinking at death and holds its position until the player pays for removal. A pen with no living animals loses 8 units per dry tick through evaporation. Other animals stay in place. Feeding, collecting and ordinary withdrawal cannot clear a dead animal or trigger a charge.

Each removal costs 5% of the breed’s current purchase price rounded down to whole SEED, with a minimum of 2 and a maximum of 10. There is no late fee. A chicken costs 2 to remove, a cow 8 and a reindeer 10. The player confirms one position and the exact amount. The payment goes to the buyback pool. A failed transaction leaves the position occupied. A successful cleanup returns unused stored meals only.

At full capacity, removing nine dead animals costs at most 90 SEED. Another 45 covers a replacement can, a sickle and one wheat seed at default prices. New livestock costs extra.

## Time and care

The 10× clock advances five ticks per second of block timestamp. A day is 900 ticks or about three minutes. Block confirmations, randomness callbacks and UTC budgets remain independent of the game clock.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Rain refills use no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Production cycles depend on the breed and region. The [care thresholds](#care) depend on the breed and count elapsed game ticks since stabling or the last meal.
- Crop and animal purchases, tools and expansions replenish the official reserve. It receives 160,000 SEED once when the game is configured. UTC budgets for crop and livestock products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Production estimates assume the buyer has available funds and quota.

## NFT settings after deployment

These tables show the RC3 defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-004/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and animal costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore quotes and budgets remain separate.

A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-004/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, starter SEED, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Each breed uses four strictly increasing thresholds in game ticks, up to 31,536,000 ticks. Hunger must come after the longest enabled regional production period. Capacity ranges from 1 to 144 meals per animal. New terms lock when the first animal enters an empty pen. The global unlock price ranges from 1 to 65,535 whole SEED and affects future unlocks only. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
