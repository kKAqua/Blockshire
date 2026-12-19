# BlockShire · Ver. 004 RC1

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-004/) · [Store operations](../../contracts/ver-004/admin/#english) · [Player client](../../frontend/ver-004/)

**This release candidate has not been deployed.** It keeps the starting farm and ranch settings of [Ver. 003 RC5](../ver-003/MECHANICS.en.md). The new store requires a separate deployment. Existing NFTs, SEED, orders and player progress stay in the [Ver. 003 game](https://kkaqua.github.io/Blockshire/ver-003/play/).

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

The deployment target is Base Sepolia, chain ID 84532. At 10×, one 900-tick day lasts about three minutes. [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) runs locally without a wallet or an on-chain reward. After [deployment](../../contracts/ver-004/ROUNDS.md#english), verify the record and bind the player client. Have one player sell wheat and eggs and another buy them. Check inventory, listings, both wallets and daily budget usage.

## Start a farm

By default, activation grants 1,000 SEED once. Draw and equip a character, a house and a farm. A normal wallet gets one draw per category. The Genesis owner may draw again once the previous NFT in that category has been minted, subject to the remaining supply. Direct administrative mints and random draws share caps. Characters have 13 unique designs. Houses are limited to 8 cabins, 4 villas and 1 treehouse. Farms are limited to 5 plains, 4 coast and 4 highlands.

Each active wallet can claim a watering can, bucket, hoe, hammer and sickle at the Workshop once each. Losing, breaking or transferring an item does not restore its claim. Starting replacement prices are 20, 20, 120, 80 and 20 SEED respectively. A full can starts with three measures. Each plot takes one, two or three measures and one standard wear point. A partial refill draws only the missing volume. One bucket fills one trough by default.

A sickle (Items #7006) has 100 durability. Harvesting a live mature plot spends one point regardless of the yield. With no sickle, the crop stays in place. A dead crop still occupies its plot. Clearing it requires one sickle point and gives no produce or harvest credit. A transfer preserves the remaining durability. The last point finishes the action and destroys the worn sickle. Wear and yield settle in one transaction and revert together on failure.

One plot is available at the start. Expansion progress belongs to the player address. A land sale leaves it with the seller. Only the next plot or pen can be unlocked. Both the quoted payment and the required tool wear settle in a single transaction.

| Plot | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SEED | 550 | 900 | 1,400 | 2,100 | 3,000 | 4,200 | 5,600 | 7,500 |
| Hoe wear | 5 | 10 | 15 | 20 | 25 | 30 | 40 | 55 |

A hoe has 100 durability. A hammer breaks after a single use. The three pens cost 350, 1,200 and 3,200 SEED, plus one hammer each. A new ranch starts empty and locked. Each pen adds three positions for a single breed. A first expansion, one pen, one chicken and two wheat seeds leave 45 SEED. For a 50 SEED buffer, sell surplus wheat before buying the chicken and keep its feed on hand.

## Clearing a dead animal

A dead animal stops drinking at death and holds its position until the player pays for removal. A pen with no living animals loses 8 units per dry tick through evaporation. Other animals stay in place. Feeding, collecting and ordinary withdrawal cannot clear a dead animal or trigger a charge.

Each removal costs 5% of the breed’s current purchase price rounded down to whole SEED, with a minimum of 2 and a maximum of 10. There is no late fee. A chicken costs 2 to remove, a cow 8 and a reindeer 10. The player confirms one position and the exact amount. The payment goes to the buyback pool. A failed transaction leaves the position occupied. No animal or product is returned.

At full capacity, removing nine dead animals costs at most 90 SEED. Another 45 covers a replacement can, a sickle and one wheat seed at default prices. New livestock costs extra.

## Time and care

The 10× clock advances five ticks per second of block timestamp. A day is 900 ticks or about three minutes. Block confirmations, randomness callbacks and UTC budgets remain independent of the game clock.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Automatic care uses no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Animals become hungry at two local production cycles and die at three, measured from stabling or the last feeding. Faster feed does not shorten these deadlines. Individual animals have separate production timers.
- Crop and animal purchases, tools and expansions replenish the official reserve. It receives 160,000 SEED once when the game is configured. UTC budgets for crop and livestock products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Production estimates assume the buyer has available funds and quota.

## NFT settings after deployment

These tables show the RC1 defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-004/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and animal costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore quotes and budgets remain separate.

A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-004/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, starter SEED, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Breeds have individual hunger and death thresholds. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
