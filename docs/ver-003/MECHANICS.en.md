# BlockShire · Ver. 003 RC5

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-003/) · [Deployment](../../contracts/ver-003/ROUNDS.md#english)

Ver. 003 RC5 is live on Base Sepolia (chain ID 84532). Assets, orders and progress remain separate from earlier versions.

<a id="release"></a>
## Playtest and release

[Open Ver. 003](https://kkaqua.github.io/Blockshire/ver-003/player.html) and connect your wallet to join the playtest. [Ver. 002](https://kkaqua.github.io/Blockshire/ver-002/play/) keeps its contracts, progress and 1× clock.

[Practice in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play) without a wallet to try tools, wheat, expansion and chickens. Practice resets on exit, uses no Genesis supply and gives no on-chain rewards.

| Area | Ver. 003 RC5 |
| --- | --- |
| Time | At the initial 10× rate, each second of block time advances five ticks. A 900-tick day takes about three minutes. Later settings come from the contract. |
| Deployment | The 18 steps took 12 transactions. Steps submitted together share a transaction hash. The last transaction was confirmed in block 73,870,138. |
| Public record | The [deployment record](../../deployments/84532/ver-003-rc5/manifest.json) lists 37 addresses and the receipt for each step. Use the [matching ABI](../../deployments/84532/ver-003-rc5/abi.json) to check contract interfaces. |
| Player checks | Test activation, draws, equipment, claims and production in order. On-chain draws use limited test inventory, including draws by the owner. |
| Design | Save in [Editor](https://kkaqua.github.io/Blockshire/editor/), playtest the same client, [review changes](https://kkaqua.github.io/Blockshire/editor/?view=review) and publish the approved build. Local drafts cannot change the public game or contract rules. |

[Contract map](../../contracts/ver-003/src/) · [Deployment recovery](../../contracts/ver-003/ROUNDS.md#english) · [Binding](../../contracts/ver-003/scripts/IMPORT.md) · [Client release](../../frontend/ver-003/#editor)

## Start a farm

By default, activation grants 1,000 SEED once. Draw and equip a character, a house and a farm. A normal wallet gets one draw per category. The current contract owner can request more real draws after settlement, using the same remaining stock and cooldown. Direct administrative mints and random draws share caps. Characters have 13 unique designs. Houses are limited to 8 cabins, 4 villas and 1 treehouse. Farms are limited to 5 plains, 4 coast and 4 highlands.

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

The 10× clock advances five ticks per second of block timestamp. A day is 900 ticks or about three minutes. Blockchain height, activation waits, draw cooldowns and UTC budgets are tracked independently.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Automatic care uses no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Animals become hungry at two local production cycles and die at three, measured from stabling or the last feeding. Faster feed does not shorten these deadlines. Individual animals have separate production timers.
- Crop and animal purchases, tools and expansions replenish the official reserve. It receives 160,000 SEED once when the game is configured. UTC budgets for crop and livestock products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Production estimates assume the buyer has available funds and quota.

## Live NFT rules

These tables show the RC5 defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-003/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and animal costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore quotes and budgets remain separate.

A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-003/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, starter SEED, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Breeds have individual hunger and death thresholds. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
