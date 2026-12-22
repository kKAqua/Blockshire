# BlockShire · Ver. 004 RC4

> This page records the RC4 implementation, including its one-time mint, starter cash grant and fixed produce prices. See the [economic policy chapter](MONETARY.en.md) for the next release.

[中文规则](README.md) · [Production tables](ECONOMY.zh-CN.md) · [Contract package](../../contracts/ver-004/) · [Store operations](../../contracts/ver-004/admin/#english) · [Player client](../../frontend/ver-004/)

**This release candidate needs a fresh deployment.** Existing NFTs, SEED, orders and saves remain on [Ver. 003 RC5](../ver-003/MECHANICS.en.md). [White paper and diagrams](../MECHANICS.en.md#v004) · [Genesis releases](#draw) · [Equipment and transfers](#equipment) · [Regrowth](#cycles) · [Animal care](#care) · [Release checks](#release)

<a id="vault"></a>
## SEED supply and reserve

The [SEED contract](../../contracts/ver-004/src/GenesisAssets.sol) mints **160,000 SEED once** at deployment. Round setup transfers this balance to the buyback pool. The supply is fixed, including for administrators. The ERC-20 uses 18 decimals. Prices, payments and rewards in the game use positive whole SEED.

| Read | Meaning |
| --- | --- |
| `Seed.totalSupply()` | All 160,000 SEED in this round, including player balances |
| `WishingPool.treasury()` | SEED across the official store, Wishing Pool, shared recipe vault, activation treasury and buyback pool, plus NFT units, official valuation and units available for wishes |
| `Seed.availableReserve()` | Buyback pool balance less unexpired quest commitments. This amount funds first eligible equip grants, buybacks and quest reservations |

After all 13 founders are equipped for the first time, even in one wallet, with default grants and no other SEED movements, players hold 13,000 SEED and the pool holds 147,000. Accepting a 25 SEED quest leaves 146,975 available. Delivery pays 25 and releases the reservation, keeping 146,975 available. Expiry without delivery restores availability to 147,000. Activation and founder quotas are separate. Activation does not guarantee that all three draws are still available.

Seed and adoption voucher purchases, tools, official sales, expansions, feeder unlocks, route repairs, cleanup fees, player market fees and settled wish donations replenish the pool. Activation payments in test USDC go to the separate activation treasury. A short reserve delays a starter grant and causes an unfunded buyback to revert. A new quest must have funding before acceptance.

### Receipts, custody and withdrawals

| Contract | Assets | Withdrawal authority and limits |
| --- | --- | --- |
| Treasury | Test USDC from activation, SEED or test USDC from [paid draws](#draw), and SEED from [paid name changes](#grant) | The treasury owner selects the recipient and withdraws free assets |
| BuybackTreasury | SEED for starter grants, buybacks and jobs | The Homestead owner may withdraw the available balance after live quest commitments |
| OfficialStore | Official stock and repurchased items | The Homestead owner takes unlisted units first. Any excess reduces the quantity on sale |
| RecipeVault | Shared crafting receipts, materials and equipment | The Homestead owner can withdraw free balances. Shared addresses are counted once |
| WishingPool | Debited wishes, pending prizes and extra deposits | The Homestead owner can withdraw surplus after refundable SEED, snapshot commitments and assigned prizes are protected |

These contracts support withdrawals of ERC-20, ERC-721 and ERC-1155 assets. Withdraw SEED in whole tokens. Inventory checks protect pending wishes and reserved prizes. Player balances, stored feed and escrowed adoption vouchers stay outside these withdrawals. The reported total may therefore exceed the amount available. Draining the free reserve can delay starter grants and block buybacks or jobs until the reserve receives funds.

### NPC quests

Each of the three default NPCs posts one quest per game day. A wallet can accept each offer once and hold five live quests at a time. Terms lock at acceptance and expire at the start of game day D + 7 for an offer accepted on day D. Delivery burns the requested inventory or verifies a watering streak.

The [quest board](../../contracts/ver-004/src/NpcBoard.sol) multiplies the base reward by the scale in basis points, divides by 10,000 and rounds down to a minimum of 1 SEED. The default scale is 10,000. The maximum UTC daily budgets are **5,000 SEED globally and 100 per wallet**. Both limits include today's spending and all live reservations. At UTC midnight, spending resets while unexpired commitments remain funded. Reducing a budget to zero stops new acceptances and preserves accepted rewards.

### Player market

The [market](../../contracts/ver-004/src/Marketplace.sol) locks the fee rate at listing. The default is **2%**, adjustable from 1 to 9,999 basis points. Each fill applies the rate to the sale price and rounds the fee up to whole SEED, with a minimum of 1 SEED, paid to the buyback pool. The seller receives the rest. The minimum unit price at the default rate is 2 SEED. A higher rate may require a higher price to leave the seller at least 1 SEED on a single unit.

For three units of wheat at 8 SEED each, one purchase costs 24 and pays the seller 23 after a fee of 1. Three separate purchases cost the same 24 but pay the seller 21 after three fees of 1.

<a id="draw"></a>
## Genesis supply and paid draws

Each design has a fixed cap shared by starting sets, later releases and official stock. Ownership changes and equipment never restore supply.

| ERC-721 collection | Total | Design limits | Initial weights |
| --- | ---: | --- | --- |
| Characters | 13 | One founder for each of 13 races | Each founder is unique |
| Houses | 39 | 24 cottages, 12 manors, 3 treehouses | 70 / 25 / 5 |
| Farms | 39 | 13 plains, 13 coast, 13 snowy highlands | 34 / 33 / 33 |

**First set.** Check founder availability before activation. An ordinary wallet can request the entire set together or request a founder first and then one house and one farm while the founder is pending. These rights stay with the original applicant. A character sale creates no new rights. The Genesis owner may repeat draws within stock limits. Each extra set requires another founder application. A direct administrative founder mint reduces the starting quota. Grants follow character IDs. Free tool claims follow wallets.

**New releases.** After all 13 founders are allocated, the Genesis owner may open a batch in Dashboard. Completing 13 sets with no other issuance leaves 26 houses and 26 farms. The contract protects unused starting rights and existing reservations. A batch covers either houses or farms, with eligible designs, weights, total quantity and one positive price. Charge up to 160,000 whole SEED or 1,000 test USDC with six decimal places. Sales start closed.

- Supply cannot exceed eligible inventory or remaining capacity after starter rights. A zero paid weight excludes a design. Sold-out designs drop out and remaining eligible weights determine the odds. Starter weights must all be positive and can only change with no outstanding allocation in that category.
- Each house equipped when the batch opens gets a notice with the category, price and quantity. History belongs to the wallet and house ID together. Equipping later adds no backdated notices and a sale keeps the seller’s mail private to that wallet in the interface.
- Every active wallet can open **Genesis draw** at the Wishing Pool, including wallets without a character, farm or house. Players outside the world can access the pool from equipment setup. A letter gives directions only. Verify the batch, currency and price before approving [PaidDraw](../../contracts/ver-004/src/PaidDraw.sol). Payment goes directly to Treasury in the reservation transaction. The draw has its own screen and uses neither the ordinary wish quota nor its waiting period.
- A wallet may have one unfinished purchase. Random results settle in purchase order, even if callbacks arrive out of order. Call `settlePaid()` to resume queued settlement when needed. Failed delivery preserves the allocation for `claimPaid()` without a reroll. Closing stops new purchases and honors existing ones. Another batch can open after closure and allocation of pending results. Undelivered awards stay reserved.

## Plaza and Wishing Pool

Open the [plaza](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1) and select the fountain. The treasury reports SEED, NFT units in custody and their total at official sale prices. Each successful wish transfers one existing unit, including listed stock. A wish cannot mint an NFT or reopen an issuance slot. Unredeemed vouchers qualify for wishes. Numbered animals and their escrowed vouchers are excluded from treasury counts, valuation and prizes. No SEED is collected for an empty inventory.

Activation must be more than 27,000 game ticks in the past. All wallets share calendar months of 27,000 ticks starting from the world epoch. The block clock preserves past speed changes. A month takes roughly 15 hours at 1× or 90 minutes at 10× with two-second blocks. The 1, 5 and 10 SEED tiers share one wish per wallet and 13 awards across the round each month by default. Unused slots expire. A refund or unpaid cancellation releases the original month's slot. An unclaimed prize counts toward physical stock and valuation but remains reserved for its winner.

Each unit has weight inversely proportional to its price plus the donation minus one, in SEED. Donating more increases the relative chance of expensive items. If only one design remains, every successful draw gives that design. For initial valuations and cash-flow examples, see the [price table](README.md#官方估值). Of the items you can win, only harvested crops and animal products qualify for immediate buyback by default. Redeeming a voucher at the ranch may later let you sell the numbered animal to the Tavern Maid. The linked wish estimates exclude this second step. A high valuation does not guarantee a cash payout.

### Plaza trash bin

Use the green bin by the Player Market lamp, east of the fountain. Choose backpack NFTs, edit quantities and review the batch before confirming. Characters, houses and farms are protected. Unequip pets at Camp first. The bin accepts unredeemed vouchers and rejects numbered animals. The transfer is final. You receive no SEED or prize and spend no monthly wish. Incoming NFTs join the treasury at their official prices and are available for future wishes. They start unlisted. Transfers invalidate affected listings. Tools keep their wear and lose stored water. Separate approvals can remain if you cancel the final transfer.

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
- **Buy a dead animal** only after explicitly confirming death. Its ID goes to your bag and remains tradeable. For a dead chicken listed at 10 SEED, the buyer pays 10. The seller gets 9 and the reserve receives a fee of 1. Disposal costs extra only when the owner separately chooses destruction.

### Selling a live animal to the Tavern Maid

Select a living, idle animal by ID in the pen or bag. Cancel any open listing and finish collecting or settling the current batch. The Tavern Maid rejects vouchers, dead animals and animals with production in progress or awaiting collection. Refresh the quote and check your minimum payout and the rule version before signing. No separate asset approval, player market fee or disposal fee applies. The sale burns the numbered animal and its escrowed voucher. Emptying a pen returns leftover food.

Start with the lowest of three voucher prices for that breed, using the ranch price at adoption, the current ranch price and the current official store price. Multiply by the condition rate and the fraction of the original lifespan remaining at settlement. Round down once at the end. Offers below 1 SEED cannot settle. For example, a healthy cow with all three prices at 165 and 80% of its lifespan left pays **165 × 50% × 80% = 66 SEED**.

The worse of current condition and recorded recovery determines the rate. Defaults are 50% for healthy, 35% for hungry, 20% for paused and 5% for critical. Feeding and transfers preserve the recovery record. Each batch collected while healthy with positive output can restore at most one grade. An automatic meal exactly at a threshold prevents the next decline. An idle animal fed at hour 300 avoids critical condition but has already reached the paused grade at hour 10.

The default daily limits per breed are 12 animals and 600 SEED across all players. All breeds share the 3,000 SEED daily category 6 budget with other purchases in that category. Limits reset by UTC date. There is no per-wallet quota. The reserve must cover the payout after quest reservations. Stale terms, a payout below your minimum or insufficient funds or quota revert the sale. See the [price ceilings for all 11 breeds](LIVESTOCK.zh-CN.md#tavern).

### Optional feeder

After building a pen, spend **120 SEED** once to unlock its feeder. Payment goes to the buyback pool. The unlock covers all three positions in that pen on that farm. It persists when empty and transfers with the farm. All three pens together cost an additional 360 SEED. Manual feeding remains available without a feeder fee.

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
## Official buybacks and resale

Sell harvested crops to the Produce Vendor and animal products to the Tavern Maid. Each successful crop or product buyback adds the exact quantity purchased to both stock and the quantity listed for sale. Other players can buy the goods at the official sale price. Existing unlisted units remain off the shelf.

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

- Only harvested crops and animal products in the Farm collection qualify for automatic relisting. Seed purchases still mint seeds on demand. Planting consumes a seed NFT. Vouchers, numbered animals, tools, pets and player listings fall outside this resale rule.
- Purchases require available listings and an enabled NPC service. Buybacks also depend on the active price, product limits, category budget and available reserve after quest reservations. A failed settlement rolls back transfers, listings and budget usage together.
- Only the Homestead owner may burn this produce from the official store. If the stock or listing count changes before execution, the transaction fails. A burn never touches player inventory or SEED. To pause existing sales, delist units instead. Future successful buybacks will list the new arrivals.
- [OfficialStore](../../contracts/ver-004/src/OfficialStore.sol) holds the NFTs. BuybackTreasury holds the shared reserve for starter grants, quests and buybacks. Resale transfers existing tokens. The starting sale price is twice the buyback price. The owner can adjust these prices while keeping the buyback price at or below the sale price.

<a id="release"></a>
## Playtest and release

The target is Base Sepolia, chain ID 84532. The fresh USDC setup has 19 actions including 10 direct creations, with 38 interface names at 31 addresses. Batch-capable wallets can submit 14 atomic batches instead of 19 individual transactions. Check the randomness budget before each paid release. The initial 39 requests cover the 13 starting sets. Verify the Wishing Pool deployment and binding separately. [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) needs no wallet and issues no real rewards. After [deployment](../../contracts/ver-004/ROUNDS.md#english), verify the manifest and bind the client.

- Test farm-local bonuses, sales with live plots, detached growth and regrowth expiry. Check withdrawals mid-cycle, sales of dead livestock, shared feed, shortage rotation and refunds.
- Verify zero SEED at activation, multiple character grants in one wallet, transfer history, single-grant retries, free names and traits, noticeboard fees and stale quotes, and paid draws without a character. Check mail on all equipped houses and the independent Genesis draw at the pool. Test both currencies, inventory limits, delayed callbacks, claim retries, protected withdrawals and two-wallet sales of wheat and eggs.

## Start a farm

Activation uses the round’s Base Sepolia test USDC, initially 1 USDC. It locks a starter amount, initially 1,000 SEED, and pays no SEED at activation. The configurable range of 1–1,000 whole SEED affects future activations. Check [initial availability](#draw) first.

<a id="grant"></a>
### First equip grants and character names

- The **first successful equip of each character NFT** earns one grant in every generation. Automatic and manual equips use the same rule. Earning a grant requires neither a farm nor a house.
- At the default rate, one wallet earns 3,000 SEED for first equipping unused characters #0, #1 and a later-generation #13. Re-equipping #0 or selling it to a new owner never pays again. If the character has never been equipped, the first person to equip it earns their own activation quote.
- A short reserve leaves equipment in place. Pending grants accumulate in the wallet that earned them. Each `PaidDraw.claimGrant()` call pays one locked amount. A failed claim preserves the full balance. Selling the NFT leaves the pending grant in the original wallet.
- At the initial rate all 13 founders can earn 13,000 SEED combined. Ten additional characters equipped for the first time at 1,000 SEED each would require a further 10,000 SEED. Budget for potential grants, pending balances and normal buybacks before releasing another generation. Supply remains fixed for the round. Separate house, farm and other collections neither earn character grants nor add management slots.

**First name.** An active wallet may name an equipped character with `Name Status = Unnamed` once for free from the profile using `PaidDraw.renameCharacter(id, name)`. The original artwork label leaves the free choice available. A pending starter grant does not prevent naming.

**Paid changes.** Open the noticeboard beside the tavern in the [plaza](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=news) and select the rename button. Only the currently equipped `Named` character qualifies. Review the ID, old name, new name and price. Approve SEED and call `PaidDraw.paidRename(id, name, expectedFee)`. Each change costs 100 SEED by default, paid directly to Treasury. A changed fee, an insufficient balance or an exact match with the current name cancels the trade. Further changes can be purchased. The free choice never resets.

The owner configures `PaidDraw.setRenameFee(amount)` in whole SEED from 1 to 10,000. Zero disables paid changes while keeping free naming available. The screen quotes `renameFee()` before confirmation.

Both methods accept 1–10 case-sensitive ASCII letters or digits. The latest name or unused free choice follows the NFT. First equip and either kind of name change invalidate existing character listings. Relist after checking the new terms.

| Independent trait | Stored name | After transfer |
| --- | --- | --- |
| `Name Status = Unnamed` | The original artwork label leaves the name available | The owner can name the character while equipped |
| `Name Status = Named` | The character has a player name | Further changes require payment at the noticeboard |
| `Renamed = No` | No override has been saved | The buyer can name the character for free while equipped |
| `Renamed = Yes` | A nonempty override exists, even if it repeats the original name | The buyer receives the latest name. Paid changes keep this flag at Yes |

The `Renamed` trait is independent of the grant. Check `characterGranted(id)` separately before a trade.

For gameplay, [equip a farm and attach one house](#equipment), then equip the character if needed. Additional holdings leave the number of management slots unchanged.

Each active wallet can claim a watering can, bucket, hoe, hammer and sickle at the Workshop once each. Losing, breaking or transferring an item does not restore its claim. Starting replacement prices are 20, 20, 120, 80 and 20 SEED respectively. A full can starts with three measures. Each plot takes one, two or three measures and one standard wear point. A partial refill draws only the missing volume. One bucket fills one trough by default.

<a id="cycles"></a>
## Harvests and regrowth

Planting consumes one ERC-1155 seed and records the crop on its farm plot. Harvesting produces tradeable units. The harvest limit determines how many yields a seed can give. Its lifespan sets the final deadline. [Growth diagram](../MECHANICS.en.md#v004-crops)

Strawberries, blueberries and cranberries start with up to two harvests. The next cycle starts when you harvest, using 125% of the original regional duration rounded up. Water and fertilize again. Prior drought damage clears and the original expiry remains. All other crops start with one harvest and leave an empty plot. Administrators can configure 1–8 harvests and 50%–200% regrowth time per crop for new plantings. Expiry, fatal drought and weather death all require clearing and end regrowth.

A sickle (Items #7006) has 100 durability. Harvesting a live mature plot spends one point regardless of the yield. Planting locks the crop’s lifespan, initially **864,000 ticks, or 20 real days at 1×**. Harvest before the deadline. Even a ripe crop dies at expiry and yields nothing. A dead crop still occupies its plot. Clearing it requires one sickle point and gives no produce or harvest credit. A transfer preserves the remaining durability. The last point finishes the action and destroys the worn sickle. Wear and yield settle in one transaction and revert together on failure.

## Plots and pens

Each new farm starts with one plot. Expansion progress travels with the farm NFT. Only the next plot or pen can be unlocked. Both the quoted payment and the required tool wear settle in a single transaction.

| Plot | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SEED | 550 | 900 | 1,400 | 2,100 | 3,000 | 4,200 | 5,600 | 7,500 |
| Hoe wear | 5 | 10 | 15 | 20 | 25 | 30 | 40 | 55 |

A hoe has 100 durability. A hammer breaks after a single use. The three pens cost 350, 1,200 and 3,200 SEED, plus one hammer each. A new ranch starts empty and locked. Each pen adds three positions for a single breed. A first expansion, one pen, one chicken and two wheat seeds leave 45 SEED. Installing a feeder immediately would put the total at 1,075 SEED, above the initial grant. For a 50 SEED buffer, sell surplus wheat before buying the chicken and keep its feed on hand.

## Clearing a dead animal

Starvation, weather death or expiry stops water use. An unlisted animal may return to the bag for free. A dead animal retains its ID and can be sold. Only an explicit disposal destroys the animal and its escrowed voucher. An empty pen loses eight units per dry tick through evaporation.

At the default settings, each removal costs 5% of the breed’s current purchase price rounded down to whole SEED, with a minimum of 2 and a maximum of 10. There is no late fee. A chicken costs 2 to remove, a cow 8 and a reindeer 10. For self-disposal, cancel any active listing and confirm the animal ID and exact fee. The payment goes to the buyback pool. A failed transaction leaves the position occupied. Cleanup automatically returns unused food only if it empties the pen.

At full capacity, removing nine dead animals costs at most 90 SEED. Another 45 covers a replacement can, a sickle and one wheat seed at default prices. New vouchers or numbered animals cost extra.

## Time and care

The default 1× clock advances one tick per two seconds of block timestamp. A day is 900 ticks or about 30 minutes. Each season lasts 90 game days. Block confirmations, randomness callbacks and UTC budgets remain independent of the game clock.

- Crop care is tied to the base cycle in the equipped climate. Water every quarter cycle. Dry spells cause damage at half a cycle and death at three quarters. Prior damage persists. The first manual watering grants 10% base growth credit before bonuses.
- Rain and thunderstorms keep living crops hydrated and unlocked troughs full, including time spent offline. Rain refills use no well water or durability. Snow provides no water. A player with a live growing crop can record a rainy day for an accepted watering streak once that day.
- Production cycles depend on the breed and region. The [care thresholds](#care) depend on the breed and count elapsed game ticks since adoption or the last meal.
- UTC buyback budgets for crops and animal products start at 50,000 and 30,000 SEED a day. Individual products have separate caps. Live animals draw on the separate category 6 budget. Production estimates assume the buyer has available funds and quota.

<a id="balance"></a>
## NFT settings after deployment

These tables show the RC4 defaults. The Homestead owner can submit revision-checked transactions in the [admin panel](https://kkaqua.github.io/Blockshire/ver-004/#nfts). TalentBook manages race and design bonuses. FarmBalance controls seed and adoption voucher costs, regional production cycles, yields, water demand and animal diets. TalentLogic exposes ItemBalance for recipes, tool life, water refills and action credits. Habitat manages meals, taming odds and visit windows per species. OfficialStore quotes and budgets remain separate. In the Dashboard, the administrator can adjust the four strictly descending animal rates and daily quantity and spending limits for each breed, plus the shared category budget. A zero breed or category budget suspends the corresponding buybacks.

A species can be tamed repeatedly. Wallets may collect more pets than they equip. Camp starts with three slots in total, configurable from one to five. Each equipped pet serves a single farm. The effective bonus is the species base × (1 + Talent Value). A base of 5% with a talent value of 0.123 gives 5.615% before on-chain rounding.

The Genesis owner can set each seed or voucher lifespan above the longest supported regional base cycle and up to 31,536,000 ticks. Existing crops and animals retain their original deadlines. A plot keeps the terms set at planting. The first occupant of an empty pen sets the terms for that pen until it empties. Arrivals retain their meal, deadline and base odds. Tools keep their wear and stored water. If the cap falls below recorded wear, one standard point remains usable. New purchases and actions use current terms. The game reads the active chain rules even when external NFT metadata describes the original launch settings.

Use [world settings](https://kkaqua.github.io/Blockshire/ver-004/#world) for expansion prices and wear, death cleanup, well recovery, trough capacity and evaporation, encounter odds, starter SEED, new listing fees, quest templates and rewards. Active listings and accepted jobs retain their original terms. The Genesis owner controls activation quotes and the 1–100× clock. Changing speed preserves elapsed game time. UTC limits, block waits and order expiry use independent clocks.

The Homestead owner can change seasonal precipitation, production multipliers, neglect penalties and mortality from the next game dawn. Past days retain their rules. Each crop can have its own care thresholds and tags. Each breed uses four strictly increasing thresholds in game ticks, up to 31,536,000 ticks. Hunger must come after the longest enabled regional production period. Capacity ranges from 1 to 144 meals per pen. New terms lock when the first animal enters an empty pen. The global unlock price ranges from 1 to 65,535 whole SEED and affects future unlocks only. At least one habitat must remain available. The one-year maximum crop duration bounds historical weather reads. Each habitat must allow a full pen to feed within 80% of trough capacity.

Ownership, token IDs, generation, founding limits and claim history survive every edit. The original deployment digest remains verifiable. Reapplying an earlier value requires a new transaction and does not undo completed actions.
