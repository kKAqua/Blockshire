# BlockShire · Ver. 004 RC4

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-004/) · [Store operations](../../contracts/ver-004/admin/#english) · [Player client](../../frontend/ver-004/)

**This release candidate has not been deployed.** It adds [one shared feeder per pen](#care) and retains the [RC3 meal schedule](https://github.com/kKAqua/Blockshire/blob/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/docs/ver-004/MECHANICS.en.md#care), the [RC2 care thresholds](https://github.com/kKAqua/Blockshire/blob/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/docs/ver-004/MECHANICS.en.md) and the [RC1 store](https://github.com/kKAqua/Blockshire/blob/4d011712505e7917ef575433e889fe96c44230bb/docs/ver-004/MECHANICS.en.md). It retains the starting production cycles and artwork from [Ver. 003 RC5](../ver-003/MECHANICS.en.md) and requires a fresh deployment. Existing NFTs, SEED, orders and player progress stay in the [Ver. 003 game](https://kkaqua.github.io/Blockshire/ver-003/play/).

## SEED supply and reserve

The [SEED contract](../../contracts/ver-004/src/GenesisAssets.sol) mints **160,000 SEED once** at deployment. Round setup transfers this balance to the buyback pool. The supply is fixed, including for administrators. The ERC-20 uses 18 decimals. Prices, payments and rewards in the game use positive whole SEED.

| Read | Meaning |
| --- | --- |
| `Seed.totalSupply()` | All 160,000 SEED in this round, including player balances |
| `WishingPool.treasury()` | SEED across the official store, Wishing Pool, shared recipe vault, activation treasury and buyback pool, plus NFT units, official valuation and units available for wishes |
| `Seed.availableReserve()` | Buyback pool balance less unexpired quest commitments. This amount funds new activations, buybacks and quest reservations |

With 13 default activation grants and no other transactions, players hold 13,000 SEED and the pool holds 147,000. Accepting a 25 SEED quest leaves 146,975 available. Delivery pays 25 and releases the reservation, keeping 146,975 available. Expiry without delivery restores availability to 147,000. The limit of 13 applies to each founding NFT collection. Activation does not guarantee that all three draws are still available.

Seed and animal purchases, tools, official sales, expansions, feeder unlocks, route repairs, cleanup fees, player market fees and settled wish donations replenish the pool. Activation payments in mock dollars go to the separate activation treasury. If the available reserve cannot cover a payment, activation or buyback reverts in full. A new quest must have funding before acceptance.

### NPC quests

Each of the three default NPCs posts one quest per game day. A wallet can accept each offer once and hold five live quests at a time. Terms lock at acceptance and expire at the start of game day D + 7 for an offer accepted on day D. Delivery burns the requested inventory or verifies a watering streak.

The [quest board](../../contracts/ver-004/src/NpcBoard.sol) multiplies the base reward by the scale in basis points, divides by 10,000 and rounds down to a minimum of 1 SEED. The default scale is 10,000. The maximum UTC daily budgets are **5,000 SEED globally and 100 per wallet**. Both limits include today's spending and all live reservations. At UTC midnight, spending resets while unexpired commitments remain funded. Reducing a budget to zero stops new acceptances and preserves accepted rewards.

### Player market

The [market](../../contracts/ver-004/src/Marketplace.sol) locks the fee rate at listing. The default is **2%**, adjustable from 1 to 9,999 basis points. Each fill applies the rate to the total paid and rounds the fee up to whole SEED, with a minimum of 1 SEED, paid to the buyback pool. The seller receives the rest. The minimum unit price at the default rate is 2 SEED. A higher rate may require a higher price to leave the seller at least 1 SEED on a single unit.

For three units of wheat at 8 SEED each, one purchase costs 24 and pays the seller 23 after a fee of 1. Three separate purchases cost the same 24 but pay the seller 21 after three fees of 1.

## Plaza and Wishing Pool

Open the [plaza](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1) and select the fountain. The treasury reports SEED, NFT units in custody and their total at official sale prices. Each successful wish transfers one existing unit, including listed stock. A wish cannot mint an NFT or reopen an issuance slot. No SEED is collected for an empty inventory.

Activation must be more than 27,000 game ticks in the past. All wallets share calendar months of 27,000 ticks starting from the world epoch. The block clock preserves past speed changes. A month takes roughly 15 hours at 1× or 90 minutes at 10× with two-second blocks. The 1, 5 and 10 SEED tiers share one wish per wallet and 13 awards across the round each month by default. Unused slots expire. A refund or unpaid cancellation releases the original month's slot. An unclaimed prize counts toward physical stock and valuation but remains reserved for its winner.

Each unit has weight inversely proportional to its price plus the donation minus one, in SEED. Donating more increases the relative chance of expensive items. If only one design remains, every successful draw gives that design. For initial valuations and cash-flow examples, see the [price table](README.md#官方估值). Only crops and animal products have buybacks enabled by default. A high valuation does not guarantee a cash payout.

### Plaza trash bin

Use the green bin by the Player Market lamp, east of the fountain. Choose backpack NFTs, edit quantities and review the batch before confirming. Characters, houses and farms are protected. Unequip pets at Camp first. The transfer is final. You receive no SEED or prize and spend no monthly wish. Incoming NFTs join the treasury at their official prices and are available for future wishes. They start unlisted. Transfers invalidate affected listings. Tools keep their wear and lose stored water. Separate approvals can remain if you cancel the final transfer.

## Scouting routes

Repair the stone bridge on the plains or in the highlands, then follow the path into the forest. On the coast, follow the pier and repair the skiff. A guide can walk you to the next stop. Only an explicit Scout request starts an encounter. Both the Camp and a direct contract call respect the repair requirement.

The default fee is 100 SEED once per wallet and terrain in each round. A different farm of the same terrain keeps the route open for that wallet. The seller’s repair does not follow the NFT. An administrator can change the quote for future repairs from 1 to 9,999 whole SEED. Visitors, cooldowns and feeding remain separate from payment. A miss does not reset a repair.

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

### Animals and food in custody

| Action | What happens to the assets |
| --- | --- |
| Stable an animal | The ranch burns one animal NFT from the bag and records the occupant in the pen. The occupant cannot be traded or discarded |
| Return a living idle animal | The ranch clears the position and issues one new unit of the same breed. Clearing a dead animal returns none |
| Feed manually | The required crop units are burned. Using accelerated feed also burns one feed item for that cycle |
| Deposit food | Whole meals move into custody for that pen. Only the crops actually eaten are burned on settlement |
| Discard at the plaza | The original NFT moves to store inventory for future wishes. Consumed food and cleared animals never join this inventory |

The [feeder](../../contracts/ver-004/src/FeedReserve.sol) calculates meals due using game ticks. Deposits, withdrawals, manual feeding, collection and [ranch](../../contracts/ver-004/src/Ranch.sol) roster changes settle prior meals before updating stock. A late deposit cannot cover meals already missed.

### Optional feeder

After building a pen, spend **120 SEED** once to unlock its feeder. Payment goes to the buyback pool. The unlock covers all three positions for that player and pen. It persists when the pen is empty or the player changes farms. All three pens together cost an additional 360 SEED. Manual feeding remains available without a feeder fee.

**Each pen stores up to 48 meals for up to three animals of the same breed.** One meal feeds one animal. A full chicken feeder holds 48 wheat. A full cow feeder holds 96 corn. Three unlocked pens can hold 144 meals in total. Each pen has its own stock. The first animal entering an empty pen locks its diet, capacity and care settings until the pen is emptied.

| Animal status | Meal interval with food in reserve | If a meal was missed |
| --- | --- | --- |
| Production started, including a batch waiting for collection | Every 30 minutes at the hunger threshold | Resolve the batch first, then check the animal’s idle status |
| Idle after stabling or collection | Every 24 hours at the critical threshold | Feed a critical animal by hand or return the idle animal to the bag |

At least one animal must still be eligible to eat for the pen to accept food. Each animal counts from stabling or its last meal. The earliest meal comes first. Missed meals never accumulate. If a tie leaves too little food for everyone due, priority rotates. For example, if all three chickens are due and only two wheat remain, positions 1 and 2 eat in the first shortage. The next shortage starts at position 3, skipping vacant positions and animals that aren’t due. Only tied shortages change the priority.

**Collecting slows feeding for that animal.** Feed a chicken at noon, let it eat at 12:30 and collect at 12:40. If it stays idle with food available, the next meal falls at 12:30 the next day. Neither stocking the feeder nor collecting an egg resets the clock.

Withdraw all unused food from a pen at once. Removing or clearing a single animal leaves the food in the feeder for the remaining occupants. Emptying the pen returns unused food automatically, resets priority to position 1 and preserves the unlock. Automatic meals require no signature. The feeder cannot start a production cycle, collect produce, refill water or prevent weather losses. Each new batch needs a manual meal and enough water.

**Time to the final meal.** Assume the initial 10× clock, a full feeder and a simultaneous start with no deposits, collection or weather losses. The table uses real hours and 24-hour days. Hunger continues from each animal’s last meal.

| Animals per pen | Production left uncollected | Animals stay idle |
| --- | --- | --- |
| 1 | 24 hours | 48 days |
| 2 | 12 hours | 24 days |
| 3 | 8 hours | 16 days |

Three chickens need six wheat in reserve if you collect exactly one hour after starting production. Collect first and three idle chickens use three wheat per day. For a long absence, return idle animals to the bag. See the [costs and staggered feeding example](ECONOMY.zh-CN.md#feeder).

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
- Purchases require available listings and an enabled NPC service. Buybacks also depend on the active price, product limits, category budget and available reserve after quest reservations. A failed settlement rolls back transfers, listings and budget usage together.
- Only the Homestead owner may burn this produce from the official store. If the stock or listing count changes before execution, the transaction fails. A burn never touches player inventory or SEED. To pause existing sales, delist units instead. Future successful buybacks will list the new arrivals.
- [OfficialStore](../../contracts/ver-004/src/OfficialStore.sol) holds the NFTs. BuybackTreasury holds the shared reserve for activation grants, quests and buybacks. Resale transfers existing tokens. The starting sale price is twice the buyback price. The owner can adjust these prices while keeping the buyback price at or below the sale price.

<a id="release"></a>
## Playtest and release

The deployment target is Base Sepolia, chain ID 84532. At 10×, one 900-tick day lasts about three minutes. [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) runs locally without a wallet or an on-chain reward. After [deployment](../../contracts/ver-004/ROUNDS.md#english), verify the record and bind the player client. Have one player sell wheat and eggs and another buy them. Check inventory, listings, both wallets and daily budget usage. For the ranch, test the fee, shared access within one pen and one shared stock balance. Test staggered meals, rotating priority during shortages and the return of unused food when the pen empties.

## Start a farm

By default, activation costs one mock dollar and pays 1,000 SEED once per wallet. The adjustable grant ranges from 1 to 1,000 whole SEED. Draw and equip a character, a house and a farm. A normal wallet gets one draw per category. The Genesis owner may draw again once the previous NFT in that category has been minted, subject to the remaining supply. Direct administrative mints and random draws share caps. Characters have 13 unique designs. Houses are limited to 8 cabins, 4 villas and 1 treehouse. Farms are limited to 5 plains, 4 coast and 4 highlands.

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

At the default settings, each removal costs 5% of the breed’s current purchase price rounded down to whole SEED, with a minimum of 2 and a maximum of 10. There is no late fee. A chicken costs 2 to remove, a cow 8 and a reindeer 10. The player confirms one position and the exact amount. The payment goes to the buyback pool. A failed transaction leaves the position occupied. Cleanup automatically returns unused food only if it empties the pen.

At full capacity, removing nine dead animals costs at most 90 SEED. Another 45 covers a replacement can, a sickle and one wheat seed at default prices. New livestock costs extra.

## Time and care

The 10× clock advances five ticks per second of block timestamp. A day is 900 ticks or about three minutes. Block confirmations, randomness callbacks and UTC budgets remain independent of the game clock.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Rain refills use no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Production cycles depend on the breed and region. The [care thresholds](#care) depend on the breed and count elapsed game ticks since stabling or the last meal.
- UTC buyback budgets for crops and animal products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Production estimates assume the buyer has available funds and quota.

## NFT settings after deployment

These tables show the RC4 defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-004/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and animal costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore quotes and budgets remain separate.

A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-004/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, starter SEED, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Each breed uses four strictly increasing thresholds in game ticks, up to 31,536,000 ticks. Hunger must come after the longest enabled regional production period. Capacity ranges from 1 to 144 meals per pen. New terms lock when the first animal enters an empty pen. The global unlock price ranges from 1 to 65,535 whole SEED and affects future unlocks only. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
