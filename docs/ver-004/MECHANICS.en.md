# BlockShire · Ver. 004 RC4

[Ver. 004 contract review and gas measurements (Chinese)](OPTIMIZATION.zh-CN.md) · Genesis 13 rules and economic settings remain unchanged. The revised storage layout requires a fresh deployment.

> Genesis 13 preview for a new round. See the [release study in Chinese](RELEASE-ECONOMY.zh-CN.md) for the 13-wallet simulation and risks. You start with 0 SEED and free regional plantings. See the [monetary policy chapter](MONETARY.en.md) for pricing, issuance, burns and treasury diagrams.

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-004/) · [Store operations](../../contracts/ver-004/admin/#english) · [Player client](../../frontend/ver-004/)

**This preview has no new live deployment.** Existing NFTs, SEED, orders and saves remain on [Ver. 003 RC5](../ver-003/MECHANICS.en.md). [White paper and diagrams](../MECHANICS.en.md#v004) · [Genesis releases](#draw) · [Equipment and transfers](#equipment) · [Regrowth](#cycles) · [Animal care](#care) · [Stamina, food and sleep](#vitality) · [Release checks](#release)

<a id="vitality"></a>
## Stamina, satiety and rest

A wallet starts with 100 stamina and 100 satiety. All equipped farms share the same two bars. Swapping or selling an equipped character leaves those balances with its wallet. Stamina and hunger never kill a character.

| Successful action | Base stamina | Satiety |
| --- | ---: | ---: |
| Plant one plot | 1.50 | 0.90 |
| Water one plot | 0.60 | 0.36 |
| Harvest or clear one plot | 1.40 | 0.84 |
| Feed one animal by hand | 1.00 | 0.60 |
| Fill one trough | 1.00 | 0.60 |
| Open one plot or pen | 12.00 | 7.20 |

Satiety costs 60% of base stamina. Round that charge and the fatigue surcharge up independently to the nearest hundredth. A batch uses the state before each action. Failure rolls back all charges. Automatic feeding, rainfall and walking add no labor charge.

### Food between sessions

The first successful work action or meal starts the wallet clock. Equipping a character or viewing the HUD alone leaves the initial balance intact. Satiety falls by **0.50 per real hour** while playing, sleeping or offline. Time alone stops draining satiety at 20. Starting from 100, with no other activity, a wallet has 96 after eight hours, 88 after one day, 64 after three days and 20 after a week.

At 20, planting still costs 0.90, leaving 19.10. A day away leaves that same balance. Work can take satiety to zero. A bed restores stamina and food restores satiety. The clock carries fractions across actions and counts one hundredth every 72 seconds at the default rate. It accumulates no debt at the floor. Reading the balance costs no transaction. Recovery is split at each hunger threshold using the rate at the start of each elapsed second.

### Stamina and hunger

- At 90 stamina or above, tools save 5% of wear after other reductions. Round savings down in the tool's units. A one-unit sickle charge still costs one.
- Below 30 stamina, work costs 20% extra stamina. Below 10, expansion also stops. Essential farm care, trading, food and sleep remain available even at zero.
- Natural recovery gives one point every six real minutes. Below 30 satiety that rate halves. At zero it stops. Sleep still works.

Use a bed in a house equipped to a farm. A cabin restores one point per minute. Villas and treehouses restore 1.25 and 1.5 respectively. Empty to full takes 100 minutes, 80 minutes or 66 minutes 40 seconds. Only one bed works at once. Sleep replaces natural recovery. Both continue offline without skipping game time. Wake early or let stamina reach its cap automatically. Work, eating, changing the character, or detaching the sleeping house or its farm settles elapsed rest. Changing farm focus alone grants no extra rest.

| Food | Satiety | Stamina |
| --- | ---: | ---: |
| Carrot | 6 | 0 |
| Corn | 8 | 0 |
| Strawberry | 6 | 2 |
| Milk | 12 | 5 |
| Bread | 7 | 3 |
| Omelette | 16 | 32 |
| Milk bun | 68 | 44 |
| Berry pie | 34 | 16 |
| Feast | 100 | 100 |
| Wheat Beer | 12 | 12 |

Direct eating burns only the caller's own food. It needs no blanket approval. A batch fails if the final unit would add nothing. Tavern meals restore both bars immediately and retain the [timed effect of the dish](MONETARY.en.md#meals). Only one tavern effect may be active. Direct food remains available during that effect.

[Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1#treasury) exposes all 42 settings under one revision. Set hourly decay from 0 to 100 in steps of 0.01, with 0 disabling it. The passive floor is a whole number between zero and the satiety cap. A nutrition edit invalidates the affected dish quote. Elapsed intervals keep their original decay rate, floor, hunger thresholds and recovery terms, subject to a lower current capacity. The next successful work action, meal or change in sleep state records the new terms. Review the [paired pilot study](PILOT-BALANCE.zh-CN.md) for the workload and supply assumptions.

<a id="vault"></a>
## How players get SEED

Sell [produce](#store), deliver a quest or trade with another player. Activation and first equip pay no cash. Harvesting puts goods in your bag. There are no personal contribution points. See [your first planting](#grant) to get started.

| Launch allocation | SEED | Use |
| --- | ---: | --- |
| 16 crop pools | 49,335 | Separate inventory and reserves for each crop |
| 11 animal product pools | 23,665 | Live livestock have a separate budget |
| Public funds | 2,000 | Three separate accounts hold 1,400 for quests, 400 for livestock purchases and 200 for events |
| Strategic reserve | 1,500 | Delayed release to market funding only |
| Operations | 500 | Each withdrawal records recipient, amount and purpose |
| Opening supply | **77,000** | Outstanding [SEED](../../contracts/ver-004/src/GenesisAssets.sol) is capped at **240,000**. The other 163,000 is unissued |

Each farm ID counts once per UTC day when a crop is harvested or animal products are collected. Take the daily average across the last seven completed days, including zero days. Divide by 13, cap the ratio at one and round down to four decimals. Multiply remaining whole-token headroom by 0.75% and this ratio. Round down and cap the daily allowance at 1,000. Day one starts at zero. A six-hour settlement window uses recycled funds first. Issuance covers eligible shortfalls within that window’s allowance. Missed days give no back payments. Game speed and the price index do not affect the allowance.

```mermaid
flowchart TD
  A[Sell produce] --> B[Commodity pool pays SEED]
  B --> C[Seller receives net proceeds]
  B -->|Tax| D
  D[Taxes and settled service receipts] --> E[UTC close]
  E --> F[75% market funding]
  E --> G[10% public funds]
  E --> H[5% strategic reserve]
  E --> I[5% operations]
  E --> J[5% burned]
  F --> K{Eligible shortfall left?}
  K -->|Yes| L[Refill within issuance allowance]
  K -->|No| M[Carry excess funds forward]
```

The daily budget uses the smaller of 1,000 SEED and the whole part of `(240000 − ceil(outstanding supply)) × 0.0075 × activity`. The [seven-good CPI](MONETARY.en.md#index) uses seven completed UTC closes before consumption. A missing observation, paused pool or insufficient depth makes the window unusable. The separate simulated budget applies a square-root adjustment for comparison only. The pilot keeps automatic inventory restocking, CPI-based issuance and additional property batches off.

### Receipts, custody and withdrawals

- [MonetaryPolicy](../../contracts/ver-004/src/MonetaryPolicy.sol) separates market principal from revenue. Receipts include seeds, tools, expansions, feeders, repairs, disposal, renaming, SEED draws and settled wishes. The public share of future receipts splits **60% to quests, 30% to livestock and 10% to events**. Each has an independent cap equal to its opening balance. Overflow from any of these accounts or the 5,000 strategic cap returns to market funding. A purpose, recipient and amount are required for each event payment. Test USDC is accounted for separately.
- The administrator can withdraw available operating funds. Strategic transfers to market funding wait 72 hours, with limits of 20% per release and 30% over seven days. Pool principal, accepted jobs, refundable wishes, assigned prizes, escrowed vouchers and stored feed remain protected. Separate vaults retain their own permissions.
- `Seed.totalSupply()` shows outstanding supply. The Dashboard shows each public account separately. Committed quest funds stay reserved. Livestock quotes account for both the livestock balance and the remaining daily allowance. Token balances use 18 decimals. Pool reserves in the monetary ledger use 0.01 SEED units. Wish inventory values are estimates of goods in custody.

### NPC quests

The owner can adjust the default 1% inventory buffer for new raw goods requests. When stock reaches the opening quantity plus the buffer, the board stops quoting new rewards for that ingredient. The template stays the same. Existing orders, watering, feed and fertilizer are unaffected. Zero disables this filter. See the [Genesis 13 study in Chinese](VILLAGE-DEMAND.zh-CN.md).

Three NPCs each post one job per game day. Take up to one per NPC that day, with five open jobs at once. Acceptance locks the terms and reserves payment. A job accepted on game day 1 expires at the start of day 8. Default UTC limits are **65 SEED across the world** and **36 per wallet**. Unexpired commitments carry over. Expiry releases the funds.

| Task | Maximum | Task | Maximum | Task | Maximum |
| --- | ---: | --- | ---: | --- | ---: |
| Water on 3 days | 6 | 5 wheat | 20 | 3 eggs | 30 |
| 1 milk | 36 | 2 feed | 16 | 2 fertilizer | 36 |
| 2 carrots | 12 | 2 potatoes | 14 | 1 corn | 8 |

The [board](../../contracts/ver-004/src/NpcBoard.sol) quotes the lowest of the template ceiling, seven-day material valuation and purchase cost at acceptance. Recipes compare ingredient routes. A zero quote pauses the job. Deliveries burn the goods and require production or crafting after acceptance. Old stock and purchases alone cannot satisfy an order. Each unit counts only once. Water on three distinct game days. Gaps are allowed. One day counts toward one job only, with one watering payout per wallet per UTC day.

### Player market

The [player market](../../contracts/ver-004/src/Marketplace.sol) locks its fee at listing, initially **2%**. Each fill rounds the fee up to 0.01 SEED and pays the balance to the seller. Three wheat at 8 SEED cost the buyer 24. The fee is 0.48 and the seller receives 23.52. The commodity tax does not apply to player trades.

<a id="draw"></a>
## Genesis supply and paid draws

Each design has a fixed cap shared by starting sets, later releases and official stock. Ownership changes and equipment never restore supply.

| ERC-721 collection | Total | Design limits | Initial weights |
| --- | ---: | --- | --- |
| Characters | 13 | One founder for each of 13 races | Each founder is unique |
| Houses | 39 | 24 cottages, 12 manors, 3 treehouses | 70 / 25 / 5 |
| Farms | 39 | 13 plains, 13 coast, 13 snowy highlands | 34 / 33 / 33 |

**First set.** Check founder availability before activation. An ordinary wallet can request the entire set together or request a founder first and then one house and one farm while the founder is pending. These rights stay with the original applicant. A character sale creates no new rights. The Genesis owner may repeat draws within stock limits. Each extra set requires another founder application. A direct administrative founder mint reduces the starting quota. First planting eligibility follows each character’s first equip. Free tool claims follow wallets.

**New releases.** After all 13 founders are allocated, the Genesis owner may open a batch in Dashboard. Completing 13 sets with no other issuance leaves 26 houses and 26 farms. The contract protects unused starting rights and existing reservations. A batch covers either houses or farms, with eligible designs, weights, total quantity and one positive price. Charge up to 160,000 whole SEED or 1,000 test USDC with six decimal places. Sales start closed.

**Expansion review.** Review on days 30, 60 and 90, with all initial obligations met, at least nine daily active farms on average over 14 days, three character-owning wallets seeking more land, a seven-day core five-product index between 85 and 115 and no unresolved funding gaps. Consider separate batches of three farms at 600 SEED and three houses at 400 SEED. Allow 14 real days between expansions. These criteria guide review and do not automatically open sales.

- Supply cannot exceed eligible inventory or remaining capacity after starter rights. A zero paid weight excludes a design. Sold-out designs drop out and remaining eligible weights determine the odds. Starter weights must all be positive and can only change with no outstanding allocation in that category.
- Each house equipped when the batch opens gets a notice with the category, price and quantity. History belongs to the wallet and house ID together. Equipping later adds no backdated notices and a sale keeps the seller’s mail private to that wallet in the interface.
- Every active wallet can open **Genesis draw** at the Wishing Pool, including wallets without a character, farm or house. Players outside the world can access the pool from equipment setup. A letter gives directions only. Verify the batch, currency and price before approving [PaidDraw](../../contracts/ver-004/src/PaidDraw.sol). Payment goes directly to Treasury in the reservation transaction. The draw has its own screen and uses neither the ordinary wish quota nor its waiting period.
- A wallet may have one unfinished purchase. Random results settle in purchase order, even if callbacks arrive out of order. Call `settlePaid()` to resume queued settlement when needed. Failed delivery preserves the allocation for `claimPaid()` without a reroll. Closing stops new purchases and honors existing ones. Another batch can open after closure and allocation of pending results. Undelivered awards stay reserved.

## Plaza and Wishing Pool

Open the [plaza](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1) and select the fountain. The treasury reports SEED, NFT units in custody and their total at official sale prices. Each successful wish transfers one existing unit, including listed stock. A wish cannot mint an NFT or reopen an issuance slot. Unredeemed vouchers qualify for wishes. Numbered animals and their escrowed vouchers are excluded from treasury counts, valuation and prizes. No SEED is collected for an empty inventory.

Activation must be more than 27,000 game ticks in the past. All wallets share calendar months of 27,000 ticks starting from the world epoch. The block clock preserves past speed changes. A month takes roughly 15 hours at 1× or 90 minutes at 10× with two-second blocks. The 1, 5 and 10 SEED tiers share one wish per wallet and 13 awards across the round each month by default. Unused slots expire. A refund or unpaid cancellation releases the original month's slot. An unclaimed prize counts toward physical stock and valuation but remains reserved for its winner.

Higher donations increase the relative odds of costly prizes. Each successful wish gives one existing unit. Commodity pool reserves and stock stay outside the draw. [Reference values](README.md#官方估值) guide prize weights. Resale depends on actual market conditions. A redeemed voucher may qualify for a separate Tavern offer.

### Plaza trash bin

Use the green bin by the Player Market lamp, east of the fountain. Choose backpack NFTs, edit quantities and review the batch before confirming. Characters, houses and farms are protected. Unequip pets at Camp first. The bin accepts unredeemed vouchers and rejects numbered animals. The transfer is final. You receive no SEED or prize and spend no monthly wish. Incoming NFTs join the treasury at their official prices and are available for future wishes. They start unlisted. Transfers invalidate affected listings. Tools keep their wear and lose stored water. Separate approvals can remain if you cancel the final transfer.

<a id="wardrobe"></a>
## Furnished homes\n\nGenesis homes include a bed (1001, 1017 or 1033) and a curtain wardrobe (1002), placed and bound. Standard wallets receive them at mint. Contract wallets and houses minted before linking have a one-time claim. Saving checks the full house ID and revision and invalidates existing listings. Bound pieces move with their room, position and facing intact. Unbound pieces stay with the seller. Store a piece to transfer it separately. Sleep requires a placed bed.\n\n## Dressing Room

Use a placed wardrobe in your home to open **Dressing Room**. Try on items, turn around and check the walk cycle before committing a single look. The Editor and public practice use disposable samples. A connected game reads balances and character identity at the same block.

- Race and native features are permanently tied to the character. Later generations use their registered race. Hair, dye and eye color are editable character properties, with no separate tokens. Zero has a fixed mechanical rig.
- Outfits (ERC-1155 IDs 1–11) and headwear (101–105) each occupy one copy per character. Remove an item to free it for another character or an independent transfer. Empty slots read `NULL`.
- Bound items transfer with the character. Unbound items come off and stay in the previous wallet. A recipient that rejects the equipment reverts the whole transfer. Saving invalidates outstanding character sale quotes.
- Outfits and headwear share the Apparel ERC-1155 contract. Furniture has separate balances and approvals. New characters minted to standard wallets receive their original bound pieces. Existing characters in that round and characters minted to contract wallets can claim once. The round owner can issue additional copies.
- Cosmetic changes affect no gameplay bonus, official price, treasury prize or SEED balance. Network fees apply on chain.

<a id="equipment"></a>
## Wallet, equipment and transfers

[Dependency and removal diagrams](../MECHANICS.en.md#v004-equipment)

The wallet owns the character, farms, houses, adopted livestock and pets independently. Each house and farm is an ERC-721. Its low 32 bits identify the design and its upper 32 bits the zero-based serial. Use the complete ID to distinguish copies. Cottages have one room on one floor, manors three on two, and treehouses five on three. Each layout is fixed. Equip a different house for more space.

An activated wallet can arrange assets first. Equip a farm, then attach a free house to it. Equipping one character grants access to every farm with a house. Each wallet starts with three simultaneous farm slots and one farm per terrain regardless of character count. The administrator can set 1–8 slots and a per-type limit from one to that total. Lower limits apply to additions. A future terrain would share those slots and require its own map and gameplay support.

| Action | Immediate effect | What persists |
| --- | --- | --- |
| Switch destinations | Select a different managed farm | Bindings, animals, plots and rates continue on every other farm |
| Remove, replace or transfer a character | Manual play stops everywhere without a character. Character effects change with equipment | Farms, houses, pets, livestock and clocks remain in place |
| Remove, replace or transfer a house | Only its farm loses the old effects. Access pauses there while it lacks a house | Other assignments and progress remain intact |
| Remove, replace or transfer a farm | Settle the old interval, free its house and pets, return all animals to the wallet and refund leftover feed | The detached farm grows at its regional base rate with ongoing weather, drought and expiry |
| Buy a farm | Equip it in an available slot and attach your own house | Cleared land, pens, feeder unlocks, repairs, harvest history and every planted plot transfer with the farm |

Farm and house sales use one complete token ID per order. The seller keeps separate assets, including livestock, pets, other houses, tools and balances. Changes to plots or other protected farm state can invalidate a listing. Time still passes during a sale, so check conditions again before buying. Resolve an outstanding scouting request or active visit on that farm before detaching. A replacement performs removal and installation in one transaction and reverts both if either fails.

**Local bonuses.** Settle the old interval before applying new equipment to future growth. A character contributes its applicable effects once on each farm. Houses and assigned pets contribute only on their own farm. A plains pet cannot speed up coastal crops. Equipping a detached farm again leaves earlier base growth unchanged.

## Scouting routes

Repair the stone bridge on the plains or in the highlands, then follow the path into the forest. On the coast, follow the pier and repair the skiff. A guide can walk you to the next stop. Only an explicit Scout request starts an encounter. Both the Camp and a direct contract call respect the repair requirement.

The default charge is 100 SEED for each farm’s route. Repairs stay with that farm on transfer. Another farm of the same design has its own repair history. An administrator can set future fees between 1 and 9,999 whole SEED. A miss preserves the repair. Encounter conditions and harvest history are local to the farm. The scouting cooldown is shared by the wallet.

<a id="care"></a>
## Animal care and automatic feeders

**Adopt at the ranch.** Choose one Farm voucher (#5000–5010) and an unlocked, vacant position in a pen of the same breed or an empty pen. You can do this directly at the ranch without visiting Camp. Unredeemed vouchers stack and trade without aging. Adoption puts one voucher in escrow and issues a numbered animal to your wallet.

**A chicken on the plains** needs one wheat and enough trough water to start production. Collect the egg after about an hour. An idle chicken can return to your bag, where hunger and age keep advancing. You cannot feed, water or start production in the bag. Before a long absence, collect the egg and leave food in the pen’s feeder.

All 11 breeds start with these care settings. At 1× the clock advances one tick every two seconds. Count from adoption or the last meal. Going offline, collecting, moving, listing or selling an animal preserves the clock. Adoption also locks a separate lifespan of **6,048,000 ticks, or 140 real days** by default. Expiry takes priority over food and production. At that instant the animal dies and any uncollected output is lost.

| Elapsed time without another meal | Ticks | Stage | Effect |
| --- | ---: | --- | --- |
| Under 5 hours | 0–8,999 | Healthy | Collect a finished batch and feed manually to start another |
| 5 hours | 9,000 | Hungry | Expected pending yield falls to 75% of the normal amount |
| 10 hours | 18,000 | Paused | Pending output falls to zero. Resolve the batch before feeding again, or withdraw the animal |
| 12 days 12 hours | 540,000 | Critical | Feed manually in a pen as soon as possible. Return a bagged animal to a pen first |
| 30 days | 1,296,000 | Starved | Keep, sell or dispose of the dead animal. Revival is impossible |

A fractional yield rounds probabilistically to whole items. A hungry chicken may give one egg or none. Accelerated feed shortens the current production cycle only. Adverse weather can kill an animal at maturity independently of starvation.

### Animals and food in custody

| Action | What happens to the assets |
| --- | --- |
| Adopt | The policy holds one ERC-1155 voucher in escrow and issues one ERC-721 animal. Adoption is permanent |
| Withdraw an unlisted animal | A managed farm can return a live or dead animal to the bag. Completed eligible output settles and unfinished production ends. Identity and clocks persist |
| Feed manually | The required crop units are burned. Using accelerated feed also burns one feed item for that cycle |
| Deposit food | Whole meals move into custody for that pen. Only the crops actually eaten are burned on settlement |
| Discard at the plaza | An unredeemed voucher enters the store for wishes. Disposal of a dead animal burns the NFT and one escrowed voucher |

The [feeder](../../contracts/ver-004/src/FeedReserve.sol) calculates meals due using game ticks. Deposits, withdrawals, manual feeding, collection and [ranch](../../contracts/ver-004/src/Ranch.sol) roster changes settle prior meals before updating stock. A late deposit cannot cover meals already missed.

### Listing from a pen or the bag

- **List in the pen** to continue caring for the animal. On sale, eligible completed products go to the seller. An incomplete cycle ends. Removing or selling the farm returns animals to the seller’s bag and keeps existing animal listings valid.
- **List from the bag** after withdrawal. Cancel a listing before manual movement, direct transfer, disposal or sale to the Tavern Maid. Automatic farm exits still work. Bagged animals cannot eat.
- **Buy a live animal** after checking the ID, condition and remaining lifespan. Settlement checks the order version, maximum total, worst acceptable stage and minimum remaining ticks. The same ID goes to your bag. Return it to a pen for care.
- **Buy a dead animal** only after explicitly confirming death. Its ID goes to your bag and remains tradeable. For a dead chicken listed at 10 SEED, the buyer pays 10. The seller gets 9.80 and the fee is 0.20. Disposal costs extra only when the owner separately chooses destruction.

### Selling a live animal to the Tavern Maid

Select a living, idle animal by ID in the pen or bag. Cancel any open listing and finish collecting or settling the current batch. The Tavern Maid rejects vouchers, dead animals and animals with production in progress or awaiting collection. Refresh the quote and check your minimum payout and the rule version before signing. No separate asset approval, player market fee or disposal fee applies. The sale burns the numbered animal and its escrowed voucher. Emptying a pen returns leftover food.

Start with the lowest of three voucher prices for that breed, using the ranch price at adoption, the current ranch price and the current official store price. Multiply by the condition rate and the fraction of the original lifespan remaining at settlement. Round down once at the end. Offers below 1 SEED cannot settle. For example, a healthy cow with all three prices at 165 and 80% of its lifespan left pays **165 × 50% × 80% = 66 SEED**.

The worse of current condition and recorded recovery determines the rate. Defaults are 50% for healthy, 35% for hungry, 20% for paused and 5% for critical. Feeding and transfers preserve the recovery record. Each batch collected while healthy with positive output can restore at most one grade. An automatic meal exactly at a threshold prevents the next decline. An idle animal fed at hour 300 avoids critical condition but has already reached the paused grade at hour 10.

Across all wallets, default UTC limits are one per breed, at most three animals and at most 120 SEED in total. Only the dedicated livestock account can fund these purchases. Unused quest and event funds remain in their own accounts. A stale quote, a payment below your minimum or insufficient funds or quota reverts the sale.

### Optional feeder

After building a pen, spend **80 SEED** once to unlock its feeder. This counts as service revenue. The unlock covers all three positions in that pen on that farm. It persists when empty and transfers with the farm. All three pens together cost an additional 240 SEED. Manual feeding remains available without a feeder fee.

**Each pen stores up to 48 meals for up to three animals of the same breed.** One meal feeds one animal. A full chicken feeder holds 48 wheat. A full cow feeder holds 96 corn. Three unlocked pens can hold 144 meals in total. Each pen has its own stock. The first animal entering an empty pen locks its diet, capacity and care settings until the pen is emptied. An animal in the bag keeps the last pen’s care thresholds. Entering another pen applies that pen’s thresholds to the original meal time.

| Animal status | Meal interval with food in reserve | If a meal was missed |
| --- | --- | --- |
| Production started, including a batch waiting for collection | Every 5 hours at the hunger threshold | Resolve the batch first, then check the animal’s idle status |
| Idle | Every 12 days and 12 hours at the critical threshold | Feed manually in the pen after a missed meal |

At least one animal must still be eligible to eat for the pen to accept food. Each animal counts from adoption or its last meal. The earliest meal comes first. Missed meals never accumulate. If a tie leaves too little food for everyone due, priority rotates. For example, if all three chickens are due and only two wheat remain, positions 1 and 2 eat in the first shortage. The next shortage starts at position 3, skipping vacant positions and animals that aren’t due. Only tied shortages change the priority.

**Collecting slows feeding for that animal.** Feed a chicken at noon, let the feeder supply a meal at 17:00 and collect the egg at 17:10. The next idle meal falls 12 days and 12 hours after the 17:00 meal. Neither stocking the feeder nor collecting an egg resets the clock.

Withdraw all unused food from a pen at once. Removing or clearing a single animal leaves the food in the feeder for the remaining occupants. Emptying the pen returns unused food automatically, resets priority to position 1 and preserves the unlock. Automatic meals require no signature. The feeder cannot start a production cycle, collect produce, refill water or prevent weather losses or extend life. Each new batch needs a manual meal and enough water.

**How long does a full feeder last?** Assume 1×, simultaneous adoption, no top-ups, no collection and no weather losses. The second column gives the last meal during pending production. Idle animals eat every 12 days and 12 hours. Their eleventh meal falls at 137.5 days and their lifespan ends at 140 days.

| Animals per pen | Production left uncollected | Theoretical idle rounds and time | Idle meals eaten and left at expiry |
| --- | --- | --- | --- |
| 1 | 240 hours | 48 rounds, 600 days | 11 eaten, 37 left |
| 2 | 120 hours | 24 rounds, 300 days | 22 eaten, 26 left |
| 3 | 80 hours | 16 rounds, 200 days | 33 eaten, 15 left |

Three chickens need six wheat in reserve to collect exactly ten hours after starting production. Collect before hour five and the idle group first uses three wheat at hour 300. See the [costs and staggered feeding example](ECONOMY.zh-CN.md#feeder).

<a id="store"></a>
## Official produce trading

Take crops to the Produce Vendor and animal products to the Tavern Maid. The 16 crops and 11 products each have a separate pool holding X goods and Y SEED. Seeds, vouchers, tools, pets and numbered livestock have their own rules.

| Order for q units | Gross amount | Settlement |
| --- | --- | --- |
| Sell to pool | Y × q ÷ (X + q), round down to 0.01 | Receive gross minus tax |
| Buy from pool | Y × q ÷ (X − q), round up to 0.01 | Pay gross plus tax. At least one item must remain |

A single **1%** tax applies by default to the gross amount, rounded up to 0.01 SEED. Prices have no floor or ceiling. At opening, the wheat pool holds 1,600 wheat and 6,400 SEED. Sell four wheat for 15.96 gross, pay 0.16 tax and receive **15.80 SEED**. The next seller gets a new quote based on the changed balances.

Review the net amount, tax and price impact. The client sets 2% slippage protection and a 120-second expiry. It warns above 5% price impact. A trade above your maximum payment, below your minimum receipt or past expiry reverts.

**Opening inventory.** Strawberries start at 300 units with 3,300 SEED. Sugarcane starts at 824 units with 4,120 SEED. Each pool can qualify for daily reserve replenishment of up to 15% of its opening SEED. A depth below 10% on either side blocks funding. When combined ordinary volume reaches the configured daily minimum and the smaller side exceeds 30% of the total, top-ups pause until manual review. The minimum defaults to 1% of opening inventory and can reach 10% of opening inventory. See the [pricing and refill diagrams](MONETARY.en.md).

<a id="beer"></a>
### Brewing and trading Wheat Beer

Use your own wheat at the [tavern](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&beer=1). You can brew 1 to 100 servings at a time. Each serving costs three wheat by default, with no additional SEED charge. The same transaction burns the ingredients and delivers stackable ERC-1155 Farm #6100 to your bag. Brewing requires an active, playable wallet and an open tavern.

Keep it, transfer it, or list any quantity on the player market. You can drink one serving from your bag away from the tavern. It restores up to 12 satiety and 12 stamina, wakes a sleeping character and leaves the active meal effect unchanged. If neither bar can benefit, you keep the serving. Drinking invalidates any outstanding sale for that stack. The 30-minute cooldown follows the wallet across all characters and farms.

[Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?beer=1#treasury) controls the recipe (1–100 wheat), the two recovery values (0–1,000 each, at least one positive) and the cooldown (0–86,400 seconds). Updates affect future actions, including drinks from existing stacks. Cooldowns already in progress retain their original end time.

<a id="menu"></a>
### Ordering a meal

The menu compares your current stamina and satiety deficits with each affordable meal. It can highlight the lowest price for relief or a full refill. It also checks whether a single item in your bag, including a beer you can drink now, would suffice. It does not buy or consume anything on your behalf.

Talk to the Tavern Maid and open **Tavern menu**. Choose a dish to see its ingredients, price and effects. You need an activated wallet with a playable farm. Review the bill, approve the exact SEED amount if required and confirm within 120 seconds. A changed recipe, a price above your limit or insufficient stock cancels the order. Each dish has its own duration in real time. You can order again when it expires.

| Dish | Ingredients | Satiety / stamina | Duration | Best use | Opening bill |
| --- | --- | ---: | ---: | --- | ---: |
| Bread | 1 wheat | 7 / 3 | 1 h | Quick chores, 20% less can and bucket wear | 4.42 |
| Omelette | 1 egg | 16 / 32 | 2 h | Frequent refills, 30% less well water used | 11.04 |
| Milk bun | 1 wheat and 1 milk | 68 / 44 | 6 h | Planting, +8 percentage points on first manual watering | 45.63 |
| Berry pie | 1 wheat and 1 strawberry | 34 / 16 | 3 h | Taming, 25% higher relative chance | 16.56 |
| Feast | 3 wheat, 1 egg, 1 strawberry | 100 / 100 | 3 h | Restores both bars and grants all four effects | 36.41 |

[Try the menu](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&menu=1). At 22 satiety and 12 stamina, an omelette raises the bars to 38 and 44. A beer and a carrot bring both to 56 while the water saving stays active. A feast taken at the initial levels restores only 78 and 88. Excess recovery is lost. Only one meal effect can be active per wallet.

Each [meal quote](MONETARY.en.md#meals) adds the gross buy prices from the ingredient pools, rounded up separately to cents. A 10% service charge is rounded up once on the sum. The pools receive the ingredient costs. Only the service charge enters the Treasury. There is no further tax. Each ingredient must retain at least half its opening inventory after purchase. Your bag stays untouched. Bonuses apply when you use a tool, draw water, water a crop or offer food to a pet.

### Daily consumption

The public kitchen and village use only stock above opening inventory. At the first settlement after UTC midnight, the kitchen serves up to three complete meals, one per productive farm the previous day. Each uses two wheat and one egg. Milk is optional by default. Use one surplus milk per meal when available. Seasonal village demand then applies to remaining surplus, based on average daily harvested plots over seven days with a minimum of 13. The last step removes perishable surplus at the [rate for each product](MONETARY.en.md#goods). No outstanding whole-unit demand carries into the next day.

<a id="release"></a>
## Playtest and release

Target network is Base Sepolia, chain ID 84532. Verify market bindings, opening funds, physical inventory, the Wishing Pool and the client manifest before launch. The first 39 random requests cover 13 sets. Check available balance before additional batches. [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) needs no wallet and issues no real assets. [Deployment checklist](../../contracts/ver-004/ROUNDS.md#english).

- Test farm-local bonuses, sales with live plots, detached growth and regrowth expiry. Check withdrawals mid-cycle, sales of dead livestock, shared feed, shortage rotation and refunds.
- Test zero cash after activation and first equip, every terrain through first sale, transfer protection, recovery expiry, naming, stale quotes, draws without a character, mailbox delivery, pending claims and protected withdrawals.
- Verify both trade directions, price limits, expiry, tax, settlement, supply conservation, paused refills, quest reservations and livestock limits.
- Test the five tavern orders, stock thresholds, action-time effects and expiry, seasonal demand, spoilage and independent public balances. Check that simulated CPI changes cannot alter issuance.

## Start a farm

Activation costs 1 Base Sepolia test USDC by default. Check [founder availability](#draw) first. Activation does not reserve a founder.

<a id="grant"></a>
### First equip, free planting and character names

The first wallet to equip each character gets a single planting allocation. All generations qualify by unique character ID. A wallet can use several different characters. A never-equipped character can transfer the opportunity to a buyer. An existing allocation stays with its original wallet and requires the original character.

1. Equip a farm, attach a house and equip a character to manage it. Claim your five tools at the Workshop.
2. The first successful free sow binds the character and wallet to that exact farm ID and regional crop. Eligible plantings use the allocation before your bag. Other crops and farms use ordinary seed.
3. Fill the watering can at the well. Water and harvest with your sickle. Sell at the Produce Vendor. Keep 55 SEED for a replacement watering can, sickle and a highland potato seed.

| Terrain and crop | Free plantings | After first watering | Example opening sale |
| --- | ---: | ---: | ---: |
| Plains wheat | 6 | 54 min | 4 for 15.80 SEED |
| Coastal sugarcane | 4 | 81 min | 5 for 24.59 SEED |
| Highland potatoes | 3 | 108 min | 5 for 34.43 SEED |

Each allocation takes about 324 minutes with clear weather, normal speed, prompt care and no bonuses. Sales assume opening balances and 1% tax. Actual yields and prices vary. Free plantings cannot be sold, delivered to quests, donated or renewed by switching farms. The administrator sets 0–12 per region. Zero disables new allocations there. First use locks the amount.

```mermaid
flowchart TD
  A[First equip] --> B[Record original wallet]
  B --> C[First free sow binds farm and crop]
  C --> D{Free uses left?}
  D -->|Yes| E[Continue on this farm]
  E --> D
  D -->|No| F{All failed and cleared?}
  F -->|Yes| G{Within seven real days and recovery unused?}
  G -->|Yes| H[One free replant with the original character]
  G -->|No| I[Use bag seed]
  F -->|Already harvested| I
  F -->|Live or uncleared plots| J[Harvest or clear first]
```

**One recovery planting** is available before seven real days elapse from the first free sow. All allocations must have failed and been cleared, with no successful harvest credited to the character. Harvesting a bound plot with another character also settles the original record. Time acceleration cannot extend this window.

**First name.** An active wallet may name an equipped character with `Name Status = Unnamed` once for free from the profile using `PaidDraw.renameCharacter(id, name)`. The original artwork label leaves the free choice available. First planting and naming are tracked separately.

**Paid changes.** Open the noticeboard beside the tavern in the [plaza](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=news) and select the rename button. Only the currently equipped `Named` character qualifies. Review the ID, old name, new name and price. Approve SEED and call `PaidDraw.paidRename(id, name, expectedFee)`. Each change costs 100 SEED by default, paid directly to Treasury. A changed fee, an insufficient balance or an exact match with the current name cancels the trade. Further changes can be purchased. The free choice never resets.

The owner configures `PaidDraw.setRenameFee(amount)` in whole SEED from 1 to 10,000. Zero disables paid changes while keeping free naming available. The screen quotes `renameFee()` before confirmation.

Both methods accept 1–10 case-sensitive ASCII letters or digits. The latest name or unused free choice follows the NFT. First equip and either kind of name change invalidate existing character listings. Relist after checking the new terms.

| Independent trait | Stored name | After transfer |
| --- | --- | --- |
| `Name Status = Unnamed` | The original artwork label leaves the name available | The owner can name the character while equipped |
| `Name Status = Named` | The character has a player name | Further changes require payment at the noticeboard |
| `Renamed = No` | No override has been saved | The buyer can name the character for free while equipped |
| `Renamed = Yes` | A nonempty override exists, even if it repeats the original name | The buyer receives the latest name. Paid changes keep this flag at Yes |

Before trading, check `PaidDraw.everEquipped(id)`, `starterPlanting(id)` and name status separately. A previously equipped character can still have a free name available.

For gameplay, [equip a farm and attach one house](#equipment), then equip the character if needed. Additional holdings leave the number of management slots unchanged.

Each active wallet can claim a watering can, bucket, hoe, hammer and sickle at the Workshop once each. Losing, breaking or transferring an item does not restore its claim. Starting replacement prices are 20, 20, 120, 80 and 20 SEED respectively. A full can starts with three measures. Each plot takes one, two or three measures and one standard wear point. A partial refill draws only the missing volume. One bucket fills one trough by default.

<a id="cycles"></a>
## Harvests and regrowth

Ordinary sowing consumes one ERC-1155 seed. Free sowing spends a bound use. Both record the crop on its farm plot. Harvesting produces tradeable units. The harvest limit determines how many yields a seed can give. Its lifespan sets the final deadline. [Growth diagram](../MECHANICS.en.md#v004-crops)

Strawberries, blueberries and cranberries start with up to two harvests. The next cycle starts when you harvest, using 125% of the original regional duration rounded up. Water and fertilize again. Prior drought damage clears and the original expiry remains. All other crops start with one harvest and leave an empty plot. Administrators can configure 1–8 harvests and 50%–200% regrowth time per crop for new plantings. Expiry, fatal drought and weather death all require clearing and end regrowth.

A sickle (Items #7006) has 100 durability. Harvesting a live mature plot spends one point regardless of the yield. Planting locks the crop’s lifespan, initially **864,000 ticks, or 20 real days at 1×**. Harvest before the deadline. Even a ripe crop dies at expiry and yields nothing. A dead crop still occupies its plot. Clearing it requires one sickle point and gives no produce or harvest credit. A transfer preserves the remaining durability. The last point finishes the action and destroys the worn sickle. Wear and yield settle in one transaction and revert together on failure.

## Plots and pens

Each new farm starts with one plot. Expansion progress travels with the farm NFT. Only the next plot or pen can be unlocked. Both the quoted payment and the required tool wear settle in a single transaction.

| Plot | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SEED | 250 | 500 | 1,200 | 1,800 | 2,500 | 3,400 | 4,500 | 6,000 |
| Hoe wear | 5 | 10 | 15 | 20 | 25 | 30 | 40 | 55 |

A hoe has 100 durability. A hammer breaks after one use. The three pens cost 120, 800 and 2,000 SEED plus one hammer each. Each adds three places for one breed. Build the first pen and adopt a chicken for 165. Waiting until 220 leaves a 55 SEED buffer. Full expansion of the first farm costs 23,690 including plots 20,150, pens 2,920, feeders 240, additional tools 280 and route repair 100. Three farms sharing one set of free tools cost 71,470 in total before animals and running costs.

## Clearing a dead animal

Starvation, weather death or expiry stops water use. An unlisted animal may return to the bag for free. A dead animal retains its ID and can be sold. Only an explicit disposal destroys the animal and its escrowed voucher. An empty pen loses eight units per dry tick through evaporation.

At the default settings, each removal costs 5% of the breed’s current purchase price rounded down to whole SEED, with a minimum of 2 and a maximum of 10. There is no late fee. A chicken costs 2 to remove, a cow 8 and a reindeer 10. For self-disposal, cancel any active listing and confirm the animal ID and exact fee. This counts as service revenue. A failed transaction leaves the position occupied. Cleanup automatically returns unused food only if it empties the pen.

At full capacity, removing nine dead animals costs at most 90 SEED. Another 45 covers a replacement can, a sickle and one wheat seed at default prices. New vouchers or numbered animals cost extra.

## Time and care

The default 1× clock advances one tick per two seconds of block timestamp. A day is 900 ticks or about 30 minutes. Each season lasts 90 game days. Block confirmations, randomness callbacks and UTC budgets remain independent of the game clock.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Rain refills use no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering job once that day.
- Production cycles depend on the breed and region. The [care thresholds](#care) depend on the breed and count elapsed game ticks since adoption or the last meal.
- Commodity trades depend on pool inventory, reserves and the signed limits. Livestock quantity and spending limits reset by UTC date. The account balance changes only through payments and budget allocations. Tavern effects use elapsed seconds, independent of game speed.

<a id="balance"></a>
## NFT settings after deployment

These tables show the Genesis 13 candidate defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-004/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and adoption voucher costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore manages inventory outside the commodity pools. MonetaryPolicy controls the commodity tax, daily issuance parameters, revenue shares, consumption and automatic refill settings. Its [VillageEconomy contract](../../contracts/ver-004/src/VillageEconomy.sol) holds the meal recipes, effect strengths, durations, markups, seasonal demand, spoilage rates and public spending weights. Changes apply prospectively. In the Dashboard, the administrator can adjust the four strictly descending animal rates and daily quantity and spending limits for each breed, plus the shared category budget. A zero breed or category budget suspends the corresponding buybacks.

A species can be tamed repeatedly. Wallets may collect more pets than they equip. Camp starts with three slots in total, configurable from one to five. Each equipped pet serves a single farm. The effective bonus is the species base × (1 + Talent Value). A base of 5% with a talent value of 0.123 gives 5.615% before on-chain rounding.

The Genesis owner can set each seed or voucher lifespan above the longest supported regional base cycle and up to 31,536,000 ticks. Existing crops and animals retain their original deadlines. A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-004/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, regional free plantings, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Each breed uses four strictly increasing thresholds in game ticks, up to 31,536,000 ticks. Hunger must come after the longest enabled regional production period. Capacity ranges from 1 to 144 meals per pen. New terms lock when the first animal enters an empty pen. The global unlock price ranges from 1 to 65,535 whole SEED and affects future unlocks only. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
