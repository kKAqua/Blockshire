# BlockShire White Paper · SEED Issuance, Commodity Markets and Public Finances

[White paper](../MECHANICS.en.md#economy) · [简体中文](MONETARY.zh-CN.md) · [Treasury simulator](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) · [Game rules](MECHANICS.en.md#vault)

**23 December 2026 · Genesis 13 defaults.** A fresh world uses the parameters below. Existing deployments keep their own rules. Publishing the source neither migrates assets nor sends a transaction. [Opening balances](ECONOMY.zh-CN.md) · [Settlement contract](../../contracts/ver-004/src/MonetaryPolicy.sol) · [Integration tests](../../contracts/ver-004/test/economy/MonetaryPolicy.t.sol)

> **Players earn SEED by running their farms.** They grow crops, raise animals, process goods and sell to the official market or other players. In the official market, the sale proceeds are the player's earnings. Harvesting carries no additional mining reward. There are no contribution scores, miner rankings, secondary points or separate rewards to claim.

[Policy changes](#change) · [Real-world references](#real) · [Fund flows](#flow) · [Pricing](#pool) · [Issuance and burns](#mint) · [Treasury and taxes](#budget) · [Prices](#index) · [Production and consumption](#goods) · [Release checks](#release)

<a id="change"></a>
## 1　What changes

| Area | Ver. 004 RC4 record | Genesis 13 defaults |
|---|---|---|
| Initial issuance | Mint 160,000 SEED once and transfer it to the buyback pool | Issue 77,000 SEED at launch with a maximum outstanding supply of 240,000. Activity, available capacity and actual shortfalls determine subsequent issuance, up to 1,000 per day. |
| Starting out | First equip of each character triggers a default 1,000 SEED grant | Provide starter supplies and keep the free naming opportunity. Track outstanding RC4 grant rights separately to prevent double claims. |
| Crops and animal products | Fixed buyback prices, official sale prices and category budgets | Each commodity has its own reserves. Buys and sells follow the same curve, with no imposed price floor or ceiling. |
| Payments | First equip grants, quests and buybacks share a reserve | Commodity pools fund market purchases. The Treasury sets aside quest budgets. A player sale cannot trigger minting to cover a shortfall. |
| Revenue | Each feature specifies its own payment destination | Settled taxes, fees and net operating revenue enter the Treasury for allocation through one budget. |
| Burns | Fixed SEED supply | Actual burns reduce supply and restore room for future issuance under the same gradual release rules. |

The default limit remains three managed farms per wallet. Houses of fixed size attach to individual farms. Plot and pen progress travels with the asset. Each farm accounts for its own pets and bonuses. Players still need an equipped character to manage their assets. First naming, paid renaming at the noticeboard, paid draws at the Wishing Pool and house mailbox notifications keep their existing entry points. SEED is the only native game currency. Selected services also accept USDC, an external payment asset with separate accounts.

<a id="real"></a>
## 2　Lessons from real economies

In real economies, different institutions manage money, public finances and long-term reserves. This diagram illustrates a securities purchase and public spending, omitting settlement details.

```mermaid
flowchart TD
    S["Market seller"] -->|Delivers securities| C["Central bank"]
    C -->|Credits bank reserves| B["Commercial bank"]
    B -->|Credits the seller's deposit| P["Households and firms"]
    B -->|Makes loans and creates deposits| P
    P -->|Repay loan principal| D["Corresponding deposits fall"]
    P -->|Pay taxes| T["Treasury account"]
    T -->|Public purchases and benefits| P
```

- The [Federal Reserve on monetary policy operations](https://www.federalreserve.gov/newsevents/speech/jefferson20230327a.htm) explains how securities purchases affect reserves. BlockShire borrows the idea of issuing money through markets. Wheat carries none of the legal or credit characteristics of sovereign debt. SEED has no fixed redemption price.
- The [Bank of England on money creation](https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy) distinguishes central bank money from commercial bank deposits. Lending creates a debt and a deposit at the same time. Repayment of principal can reduce deposits. BlockShire introduces no loans, collateral, bank-created deposits or second currency.
- The [Federal Reserve on fiscal flows](https://www.federalreserve.gov/econres/notes/feds-notes/fiscal-flow-volatility-and-reserves-20191216.html) shows how tax receipts and government spending affect bank reserves. In BlockShire, collecting tax transfers ownership. Only a completed burn reduces total supply.
- Singapore's Ministry of Finance explains [how it defines reserves](https://www.mof.gov.sg/policies/reserves/what-are-singapores-reserves/) and [how investment returns contribute to the budget](https://www.mof.gov.sg/policies/reserves/net-investment-returns-contribution/). These distinctions inform the game's treatment of assets, liabilities and spendable funds. Reserves earn no automatic return, and unissued SEED has no place on the Treasury's balance sheet.

<a id="flow"></a>
## 3　One currency, three responsibilities

| System | Responsibilities | Limits |
|---|---|---|
| Central Bank | Track outstanding supply, actual minting and burns. Issue SEED on schedule. | Cannot cover a shortfall on a single sale or let administrators withdraw unissued SEED. |
| Commodity Market | Hold actual inventory and paired SEED reserves. Quote and settle trades from both balances. | Trading principal and inventory cannot also count as Treasury revenue. |
| Treasury | Collect taxes and service fees, allocate budgets, reserve quest funds and manage savings. | Player escrow, committed funds and pool principal cannot count as operating profit. |

```mermaid
flowchart TD
    I["Central Bank"] -->|Scheduled SEED issuance| M["Official commodity pools"]
    P["Players"] -->|Deliver crops or animal products| M
    M -->|Net sale proceeds| P
    P -->|Purchase principal| M
    M -->|Deliver inventory| P
    M -->|Withhold seller tax| T["Treasury"]
    P -->|Buyer tax or service fees| T
    P -->|Trade freely| X["Player market"]
    X -->|Transaction tax| T
    T -->|Allocate existing SEED| M
    T -->|Quests and public events| P
    T --> R["Strategic reserve"]
    T --> O["Operating expenses"]
    T --> B["Burn SEED"]
    B -.->|Room for future issuance only| I
```

The buyer and seller tax arrows refer to opposite trade directions. Each transaction incurs a single tax. Transfers between players and market trades create no new SEED.

<a id="pool"></a>
## 4　How the official market sets prices

Each crop and animal product has its own pool. Prices depend on actual tradable inventory $X$ and the paired SEED reserve $Y$. Both balances must be positive when a pool opens, and the sources of stock and funding must be disclosed. Each unit of goods and each SEED belongs to a single account. Ordinary trades follow a constant-product curve with indicative unit price $P=Y/X$ and product $K=XY$.

| Player action | Gross trade value | Inventory and SEED after settlement |
|---|---|---|
| Sell $Q$ units | $G=\lfloor YQ/(X+Q)\rfloor$ | $X+Q,\ Y-G$ |
| Buy $Q$ units | $G=\lceil YQ/(X-Q)\rceil$ | $X-Q,\ Y+G$ |

$Q$ is a positive integer. Buying requires $Q<X$. Use cents of SEED for $Y$, gross amount $G$ and tax $T=\lceil Gt\rceil$. Credit sellers $G-T$ and debit buyers $G+T$. Only the gross amount changes the pool reserve. Ordinary trades preserve or increase the product after rounding.

```mermaid
flowchart TD
    A["Choose item, side and quantity"] --> B{"Valid stock and reserves?"}
    B -->|No| Z["Refresh quote without transferring assets"]
    B -->|Yes| C{"Trade direction"}
    C -->|Sell| D["Calculate pool payout and net proceeds"]
    C -->|Buy| E["Calculate pool deposit and total charge"]
    D --> F{"Check order limit, expiry and balances"}
    E --> F
    F -->|Fail| Z
    F -->|Pass| G["Settle goods, SEED and tax together"]
    G --> H["Record stock, reserves and revenue"]
```

**Opening wheat pool.** Each trade starts independently at 1,600 wheat and 6,400 SEED. The tax rate is 1%. Amounts below use SEED.

| Action | Gross | Tax | Player's SEED change | Pool wheat | Pool SEED |
|---|---:|---:|---:|---:|---:|
| Sell 4 | 15.96 | 0.16 | +15.80 | 1,604 | 6,384.04 |
| Buy 5 | 20.07 | 0.21 | −20.28 | 1,595 | 6,420.07 |

Confirm the after-tax total. Default slippage is 2% and quotes expire after 120 seconds. Review orders with price impact above 5%. Settlement rejects expired orders, zero net proceeds and insufficient stock. Prices have no floor or ceiling.

**Funding the pools.** Record new issuance separately from Treasury transfers. Distribute both in stages according to approved pool weights. A single order's volume and the spot price have no role in determining allocations. Suspend funding for pools with invalid settings or insufficient depth. Never inject funds for an individual order. Adding SEED alone raises the indicative price. Record each such injection separately and test the effects of concentrated trading and trades immediately before and after funding.

<a id="mint"></a>
## 5　Outstanding supply, issuance and burns

Let $S_{max}$ be the maximum outstanding supply and $S_t$ the opening supply, including SEED held by the Treasury, pools and players. Available issuance capacity is $H_t=S_{max}-S_t$. Minting increases supply and completed burns reduce it. Taxes, transfers and trades leave total supply unchanged.

$$
S_{t+1}=S_t+M_t-B_t,\qquad 0\le S_{t+1}\le S_{max}
$$

$M_t$ is the amount actually minted and $B_t$ the amount actually burned. Lifetime minting can exceed the outstanding supply cap. A burn restores capacity for later periods only. A transaction cannot burn SEED and immediately reclaim the released capacity.

```mermaid
flowchart TD
    A["Record opening supply each UTC day"] --> B["Calculate issuance capacity"]
    B --> C["Read activity for the completed window"]
    C --> D{"Activity, capacity and valid allocation plan?"}
    D -->|No| E["Skip issuance this period"]
    D -->|Yes| F["Calculate the base limit"]
    F --> G["Fund pools in scheduled stages"]
    G --> H["Record actual minting"]
    E --> J["Recalculate next period"]
    H --> J
    I["Execute budgeted burn"] -->|Reduce total supply| J
    C -.-> K["Model price effects for comparison"]
```

Let $r$ be the base daily issuance rate, $A_t$ the game-wide activity factor and $L_t$ the hard daily budget. Issuance follows real UTC days. Game speed, weather and seasons cannot accelerate it. The first phase uses this limit.

$$
M_t^{base}=\min(H_t,L_t,\lfloor H_t r A_t\rfloor)
$$

- Supply cap 240,000 SEED. Opening issue 77,000 including 49,335 for 16 crops, 23,665 for 11 livestock products, 2,000 for public spending, 1,500 for strategic reserves and 500 for operations. The remaining 163,000 cannot be withdrawn.
- Count each productive farm once per UTC day. Divide the mean for the seven completed days by 13, cap at one and round down to basis points. Missing days count as zero. Day zero has no emission. Use 0.75% of pre-burn headroom scaled by activity, capped at 1,000 whole SEED per day.
- Limit eligible deficits to 15% of opening reserves. Stop top-ups below 10% depth on either side. When the smaller direction exceeds 30% of daily volume, pause top-ups pending review. This signal detects two-way volume and cannot establish intent.
- Recycle existing funds before minting for remaining deficits. A quarter of the daily budget becomes available every six hours. Distribute proportionally. Anyone may settle and trades advance settlement. Without a call there is no automatic execution. Entire missed days expire.
- At full activity, a 900 deficit with 650 available requires at most 250 of new issuance.

<a id="budget"></a>
## 6　What players pay and how the Treasury spends it

**Operations are one budget item that funds the upkeep of the game.** Player taxes first enter public revenue. The full budget determines how much goes to operations. Public spending can return SEED to players.

| Transaction | Accounting | Illustrative input |
|---|---|---|
| Official purchase of crops or animal products | Withhold a single transaction tax on the gross amount | 1% |
| Player purchase of the same goods from the official market | Add a single transaction tax to the gross amount | 1% |
| Player market sale, including NFTs | Withhold tax once from the seller's proceeds. The buyer pays no additional tax. | 2% |
| Direct transfers, ownership, equipment, sowing and harvesting | No holding or production tax | 0 |
| Activation, paid Wishing Pool draws and paid renaming at the noticeboard | Record service revenue in the original payment currency without an additional transaction tax | Retain 1 USDC for the activation example |
| Land clearing, pens, water troughs, bridge repairs, exploration, workshop services and official sales of seeds, tools and adoption vouchers | Recognize one-time fees or sales revenue after accounting for undelivered goods and refund liabilities | Calibrate each price separately |
| Wishing Pool donations | Recognize the available net amount after prize delivery and refunds | Actual receipts |

**Example.** Two players trade a pet for 1,000 SEED at a 2% tax rate. The buyer pays 1,000, the seller receives 980 and the Treasury collects 20. Only 20 enters the budget. A settled renaming fee of 1,000 would put the full 1,000 into the budget. When a player sells goods to the official market, the pool receives the goods and the Treasury receives only the tax.

```mermaid
flowchart TD
    A["Transaction taxes, service revenue and donations"] --> C{"Deliveries and refunds settled?"}
    C -->|No| L["Hold funds for outstanding obligations"]
    C -->|Yes| F{"Original asset type"}
    F -->|USDC or NFT| E["Record each entry in a separate ledger"]
    F -->|SEED| S["Unallocated net revenue"]
    S --> M["Replenish official markets"]
    S --> N["NPC quests and public events"]
    S --> R["Strategic reserve"]
    S --> O["Operating treasury"]
    S --> B["Execute burn"]
    N -->|Reserve first and pay on completion| P["Players"]
    R -->|Apply and wait through the notice period| T["Approved use"]
```

Only settled, unallocated SEED can enter a distribution. Multiply net revenue by each budget weight and round each amount down. Weights must total 100%. Carry any remainder into the next distribution. Keep principal and previously allocated revenue out of repeat distributions.

| Budget item | Default weight | Share of 10,000 SEED | Spending rules |
|---|---:|---:|---|
| Official commodity markets | 75% | 7,500 | Replenish pools in stages. Record Treasury transfers separately. |
| NPC quests and public events | 10% | 1,000 | Reserve before publication, pay on completion and release unused funds on expiry. |
| Strategic reserve | 5% | 500 | Cover sudden shortages and new regions after public notice and a waiting period. |
| Operating treasury | 5% | 500 | Fund maintenance, development and operations. Record all administrator withdrawals. |
| Completed burns | 5% | 500 | Record the actual reduction in supply after successful execution. |

**Permissions and disclosure.** For each asset, subtract escrow, pending refunds, commitments and restricted reserves from its balance. Count each obligation once. Available funds cannot fall below zero. Administrators may withdraw operating balances and unrestricted assets such as USDC and NFTs. Direct withdrawals from unallocated revenue must reduce the pending balance at the same time and disclose the purpose, preventing a second allocation. Strategic reserve withdrawals require a delay. Reducing market depth requires a separate procedure to withdraw both assets proportionally, preserve safe depth and check rounding effects. Ordinary withdrawals exclude player escrow, locked rewards, pool principal and unissued capacity. Withdrawing existing SEED changes only who holds it.

**Execution.** Protect commitments first. Surplus allocations above 2,000 for public spending or 5,000 for strategy return to the market. Carry sub-cent allocation differences forward. The public planning envelope is 1,400 for quests, 400 for livestock purchases and 200 for events. Quest limits are 100 globally and 36 per wallet daily. Reserve funds on acceptance and require unused production after acceptance. Livestock purchases default to one per breed and at most three animals and 120 SEED per day. Log operating withdrawals. A strategic release to liquidity requires 72 hours, at most 20% per request and 30% across seven UTC dates. Pool exits are disabled.
<a id="index"></a>
## 7　Monitoring prices

A basket of everyday goods reduces the influence of a single crop failure or brief trading spike on game-wide issuance. For each item, let $p_{i,0}$ denote the base price, $\bar p_{i,t}$ the smoothed representative price over a completed window and $w_i$ its fixed weight. Weights sum to 1. Prices are in SEED and the base index is 100.

$$
CPI_t=100\sum_i w_i\frac{\bar p_{i,t}}{p_{i,0}},\qquad F_t=\sqrt{\frac{100}{CPI_t}}
$$

**Example basket.** Wheat 25%, corn 15%, carrots 10%, potatoes 10%, eggs 15%, milk 15% and wool 10%. Review the final weights against actual player spending and market depth. Record the version, base period and method of linking each new basket to the previous one.

```mermaid
flowchart TD
    A["Completed multi-day price window"] --> B{"Enough recent observations?"}
    B -->|No| C["Flag missing data and skip simulation"]
    B -->|Yes| D["Calculate CPI from base prices and weights"]
    D --> E["Model adjusted issuance"]
    G["Base daily issuance budget"] --> E
    G --> H["Execute the base rule"]
    C --> J["Record the reason and actual outcome"]
    E --> J
    H --> J
```

**Observe first, then assess whether to enable the adjustment.** The simulated limit is $\min(H_t,L_t,\lfloor H_t r A_t F_t\rfloor)$. Apply the factor before rounding. A higher index reduces simulated issuance and a lower index increases it, subject to the same supply capacity and daily budget. Use completed multi-day windows and exclude shallow pools, anomalous transactions, missing data and stale observations. If a key item has no valid observation, keep the weights unchanged and skip the adjustment. Never substitute a single trade. During the first phase, actual issuance follows only the base rule in Section 5.

| CPI | 50 | 75 | 100 | 125 | 150 | 200 |
|---|---:|---:|---:|---:|---:|---:|
| Simulated issuance with a base amount of exactly 100 and sufficient capacity | 141 | 115 | 100 | 89 | 81 | 70 |
| Actual budget during observation | 100 | 100 | 100 | 100 | 100 | 100 |

The contract simulator represents 100% as 10,000 basis points and accepts an input of 10,000 for a CPI of 100. It rounds each item's index contribution and the square-root factor down at fixed precision. Review results across full seasons, supply shocks and low-activity periods before deciding whether CPI should affect actual issuance.

<a id="goods"></a>
## 8　Production, consumption and the first harvest

Goods need real uses. If everyone sells wheat, the pool accumulates wheat and the selling price falls. Purchases by other players, animal feed, workshop processing and daily village consumption can draw down inventory. Consuming goods reduces the quantity of those goods. Only burning SEED reduces the money supply.

```mermaid
flowchart TD
    A["First time a character is equipped"] --> B["Starter tools, suitable seeds and free naming"]
    B --> C["Farm and ranch production"]
    C --> D["Crops and animal products"]
    D -->|Use on farm| F["Feed, fertilizer, processing and care"]
    F --> C
    D -->|Sell| M["Official market inventory"]
    M -->|Buy| F
    M -->|Periodic consumption| V["Village needs"]
    D -->|Deliver| N["Tavern orders and public quests"]
    N -->|Pay from reserved funds| P["SEED held by players"]
    M -->|Net sale proceeds| P
    P -->|Seeds, repairs and facilities| C
```

- **Starting out.** No cash grant. Bind to the first eligible farm for six wheat, four cane or three potato sowings by biome. One rescue sowing is available within seven days if all starter crops failed and none were harvested successfully. Each wallet can claim each starter tool once.
- **Player consumption.** Sowing uses seeds. Feed and fertilizer use raw materials. Tools wear out and the workshop supplies replacements. Quests pay the reserved amount. Each unit of goods can be delivered once.
- **Village use.** Average distinct harvested plots per day over seven completed UTC days with a minimum population of 13. Seasonal factors start at one and spoilage at zero. Retire only actual goods above initial stock. Carry fractional demand forward and discard unmet whole demand.
- **Asset recovery.** Items transferred from the trash bin to the Treasury remain in inventory. Record destruction, crafting consumption, sales and transfers separately. Individual assets such as live animals, characters, pets and houses stay outside the pools for interchangeable farm goods.

**Tavern service and village demand.** The first settlement after a UTC rollover records closing prices, serves complete meals from actual surplus and applies village demand to the balance. Surplus is the positive difference between pool inventory and its opening stock. Kitchen service cannot take player inventory, issue SEED or pay a quest reward.

- Each meal uses two wheat, one egg and one milk. Servings are limited by the daily cap of three, the previous UTC day’s distinct productive farms and the complete portions available for each ingredient. A shortage never consumes part of a meal. Treasury settings allow a cap of 0–1,000 (zero disables meals) and 1–100 units of each ingredient.
- With three active farms and surpluses of 12 wheat, eight eggs and five milk, the kitchen serves three meals using six, three and three units. The village can consume at most six, five and two more. `KitchenClosed` and `Consumed` report distinct uses of one inventory. Repeated settlement is idempotent. Days skipped during inactivity do not trigger cumulative deductions.
- A 90-day comparison used 100 matched paths per case and 13 farms. The seven-good index started at 100. Median results were 31.17 with neither channel, 40.12 with only the kitchen, 76.06 with only the village and 76.06 with both. With both enabled, 25 paths lacked milk and served no meals. The kitchen used 55,904 units across all paths, displacing exactly 55,904 units of village use. This changed where goods were used without raising aggregate demand in this sample. The simulation uses daily totals and includes the most recently completed UTC day in the seven-day window. It does not replay individual transactions.

**Across the village.** Farms and ranches produce goods. The produce stall and tavern show prices, taxes and net proceeds. The workshop offers processing and tools. The player market shows after-tax earnings. The fish shop keeps its current design, with room for separate pools by species in the future. The Wishing Pool keeps its draw entry point. The noticeboard displays release notes and offers paid renaming. House mailboxes receive notices when draws open. A future town hall could publish Treasury accounts, and a bank could display issuance, prices and reserves. Both would provide information only, with deposits and lending unavailable.

<a id="release"></a>
## 9　Simulation and release checks

- [Dashboard Treasury](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) manages simulation inputs. The new version uses the Genesis 13 test defaults in this chapter. Simulation inputs are independent of live settings. Read each deployment’s contracts for its actual rates, budget shares and issuance parameters.
- Use the [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&economy=1) to rehearse trades. The [NFT Studio asset page](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F4000) reads the same scenario by commodity ID. All three tools share saved inputs in the same browser on the same site. Market prices stay separate from intrinsic NFT traits.
- [Settlement contract](../../contracts/ver-004/src/MonetaryPolicy.sol) and [practice model](../../frontend/ver-004/game/monetary.mjs). Simulator edits cannot withdraw funds or modify deployed pool principal.

### Expansion review

Review inventory, net proceeds and prices on days 30, 60 and 90. Paid batches start closed. Require completed founder obligations, at least nine active farms on average over fourteen days, three character-holding wallets requesting capacity, a seven-day five-good index of 85–115 and no funding shortfall before operational review. Normalize wheat, corn, carrot, potato and egg weights 25/15/10/10/15. The index does not change prices or issuance.

Suggested separate openings are three farms at 600 SEED each and three houses at 400 each, at least 14 days apart. Leave test USDC batches off. All activated wallets may participate at the Wishing Pool. Equipped houses receive mail. Review criteria never open a batch automatically.
