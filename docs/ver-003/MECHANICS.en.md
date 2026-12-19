# BlockShire · Ver. 003 RC2

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-003/) · [Deployment](../../contracts/ver-003/ROUNDS.md#english)

This Base Sepolia candidate starts a separate game. Earlier deployments retain their assets, orders and progress. A player can keep playing Ver. 002 while the new world is being prepared.

## Start a farm

Activation grants 1,000 SEED once. Draw and equip a character, a house and a farm. A normal wallet gets one draw per category. The current contract owner can request more real draws after settlement, using the same remaining stock and cooldown. Direct administrative mints and random draws share caps. Characters have 13 unique designs. Houses are limited to 8 cabins, 4 villas and 1 treehouse. Farms are limited to 5 plains, 4 coast and 4 highlands.

Each active wallet can claim a watering can, bucket, hoe, hammer and sickle at the Workshop once each. Losing, breaking or transferring an item does not restore its claim. Starting replacement prices are 20, 20, 120, 80 and 20 SEED respectively. A can waters three plots per fill. A bucket fills one trough.

A sickle (Items #7006) has 100 durability. Harvesting a live mature plot spends one point regardless of the yield. With no sickle, the crop stays in place. Clearing a dead crop is free and needs no tool. A transfer preserves the remaining durability. The last point finishes a harvest and destroys the worn sickle. Wear and yield settle in one transaction and revert together on failure.

One plot is available at the start. Expansion progress belongs to the player address. A land sale leaves it with the seller. Only the next plot or pen can be unlocked. Both the quoted payment and the required tool wear settle in a single transaction.

| Plot | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SEED | 550 | 900 | 1,400 | 2,100 | 3,000 | 4,200 | 5,600 | 7,500 |
| Hoe wear | 5 | 10 | 15 | 20 | 25 | 30 | 40 | 55 |

A hoe has 100 durability. A hammer breaks after a single use. The three pens cost 350, 1,200 and 3,200 SEED, plus one hammer each. A new ranch starts empty and locked. Each pen adds three positions for a single breed. A first expansion, one pen, one chicken and two wheat seeds leave 45 SEED. Wait until feed is ready before placing the chicken.

## Time and care

The 10× clock advances five ticks per second of block timestamp. A day is 900 ticks or about three minutes. Blockchain height, activation waits, draw cooldowns and UTC budgets are tracked independently.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Automatic care uses no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Animals become hungry at two local production cycles and die at three, measured from stabling or the last feeding. Faster feed does not shorten these deadlines. Individual animals have separate production timers.
- Crop and animal purchases, tools and expansions replenish the official reserve. It receives 160,000 SEED once when the game is configured. UTC budgets for crop and livestock products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Production estimates assume the buyer has available funds and quota.
