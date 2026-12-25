# BlockShire White Paper · SEED Issuance, Commodity Markets and Public Finances

[Ver. 004 contract review and gas measurements (Chinese)](OPTIMIZATION.zh-CN.md) · Genesis 13 rules and economic settings remain unchanged. The revised storage layout requires a fresh deployment.

[White paper](../MECHANICS.en.md#economy) · [简体中文](MONETARY.zh-CN.md) · [Treasury simulator](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) · [Game rules](MECHANICS.en.md#vault)

**25 December 2026 · Genesis 13 defaults.** These defaults target a fresh round. No new chain deployment is included. See the [Genesis 13 release study](RELEASE-ECONOMY.zh-CN.md) for assumptions, results and remaining risks. Existing deployments keep their own rules. Publishing the source neither migrates assets nor sends a transaction. [Opening balances](ECONOMY.zh-CN.md) · [Settlement contract](../../contracts/ver-004/src/MonetaryPolicy.sol) · [Integration tests](../../contracts/ver-004/test/economy/MonetaryPolicy.t.sol)

> **Players earn SEED by running their farms.** They grow crops, raise animals, process goods and sell to the official market or other players. In the official market, the sale proceeds are the player's earnings. Harvesting carries no additional mining reward. There are no contribution scores, miner rankings, secondary points or separate rewards to claim.

[Policy changes](#change) · [Real-world references](#real) · [Fund flows](#flow) · [Pricing](#pool) · [Issuance and burns](#mint) · [Treasury and taxes](#budget) · [Prices](#index) · [Production and consumption](#goods) · [Tavern menu](#meals) · [Release checks](#release)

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

The buyer and seller tax arrows refer to opposite trade directions. Each commodity trade incurs a single tax. A tavern order has its own service charge. Transfers between players and market trades create no new SEED.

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

**Opening stock.** The pilot moves 880 SEED from sugarcane to strawberries to support berry pie and feast orders. Strawberries open at **300 units and 3,300 SEED**. Sugarcane opens at **824 units and 4,120 SEED**. Their starting ratios stay at 11 and 5 SEED. The 27 pools still hold 73,000 SEED. Selling five sugarcane now nets 24.59 at opening and 21.37 on the thirteenth consecutive sale under otherwise unchanged conditions.

**Funding the pools.** Record new issuance separately from Treasury transfers. Distribute both in stages in proportion to eligible reserve deficits. A single order's volume and the spot price have no role in determining allocations. Suspend funding for pools with invalid settings or insufficient depth. Never inject funds for an individual order. Adding SEED alone raises the indicative price. Record each such injection separately and test the effects of concentrated trading and trades immediately before and after funding.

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

Let $r$ be the base daily issuance rate, $A_t$ the game-wide activity factor and $L_t$ the hard daily budget. The contract rounds opening outstanding supply up to a whole SEED before calculating available headroom for the allowance. Issuance follows real UTC days. Game speed, weather and seasons cannot accelerate it. The first phase uses this limit.

$$
M_t^{base}=\min(H_t,L_t,\lfloor H_t r A_t\rfloor)
$$

- Supply cap 240,000 SEED. Opening issue 77,000 including 49,335 for 16 crops, 23,665 for 11 livestock products, 2,000 for public spending, 1,500 for strategic reserves and 500 for operations. The remaining 163,000 cannot be withdrawn.
- Count each productive farm once per UTC day. Divide the mean for the seven completed days by 13, cap at one and round down to basis points. Missing days count as zero. Day zero has no emission. Use 0.75% of pre-burn headroom scaled by activity, capped at 1,000 whole SEED per day.
- Limit eligible deficits to 15% of opening reserves. Stop top-ups below 10% depth on either side. Pause top-ups pending human review if total ordinary units traded in a UTC day meet the configured minimum and the smaller side strictly exceeds 30% of the total. The minimum defaults to 100 basis points of opening inventory and can range from 0 to 1,000. Zero preserves the original ratio test without a volume minimum. Paid meal purchases do not count toward this signal. This signal detects two-way volume and cannot establish intent.

**New raw goods requests.** The inventory buffer defaults to 100 basis points. The owner may set it to 0–5,000 basis points. Zero disables this filter. A positive setting stops new requests for that good once stock reaches opening units multiplied by (10,000 + buffer) / 10,000. Accepted rewards, watering and processed goods are unaffected. Daily limits and available quest funds still apply. [Scenario data and reproducible tests in Chinese](VILLAGE-DEMAND.zh-CN.md) distinguish rejected requests from orders excluded by the daily limit.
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
| [Paid tavern meals](#meals) | Restore each ingredient’s gross purchase cost to its pool. Only the service charge enters revenue. | 10% service charge, no commodity tax |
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
    S --> N["Public spending"]
    S --> R["Strategic reserve"]
    S --> O["Operating treasury"]
    S --> B["Execute burn"]
    N -->|60%| Q["Quest budget"]
    N -->|30%| A1["Livestock budget"]
    N -->|10%| A2["Event budget"]
    Q -->|Reserve on acceptance| P["Players"]
    A1 -->|Approved buybacks| P
    A2 -->|Recorded payment| P
    R -->|Apply and wait through the notice period| T["Approved use"]
```

Only settled, unallocated SEED can enter a distribution. Multiply net revenue by each budget weight and round each amount down. Weights must total 100%. Carry any remainder into the next distribution. Keep principal and previously allocated revenue out of repeat distributions.

| Budget item | Default weight | Share of 10,000 SEED | Spending rules |
|---|---:|---:|---|
| Official commodity markets | 75% | 7,500 | Replenish pools in stages. Record Treasury transfers separately. |
| Public spending | 10% | 1,000 | Split eligible top-ups between quests, livestock and events. |
| Strategic reserve | 5% | 500 | Cover sudden shortages and new regions after public notice and a waiting period. |
| Operating treasury | 5% | 500 | Fund maintenance, development and operations. Record all administrator withdrawals. |
| Completed burns | 5% | 500 | Record the actual reduction in supply after successful execution. |

**Public spending.** Each account starts full. Its opening balance is also its individual cap. Weights affect future receipts only. For a public allocation of 1,000 SEED, a full account returns its entire proposed top-up to market funding. This also applies to unused rounding fractions from the split and to any portion that exceeds a cap.

| Account | Opening balance and cap | Default share of public receipts | Proposed share of 1,000 | Payment rule |
|---|---:|---:|---:|---|
| Quests | 1,400 | 60% | 600 | Reserve on acceptance, pay on completion and release unused commitments on expiry. Default daily limits are 65 globally and 36 per wallet. Deliveries require unused production after acceptance. |
| Livestock | 400 | 30% | 300 | One per breed by default. Across breeds, at most three animals and 120 SEED per UTC day. |
| Events | 200 | 10% | 100 | An administrator must specify the recipient, amount and a nonzero purpose for each payment. |

For example, if livestock has 380 SEED left, it takes 20 of the proposed 300 and 280 returns to market funding. Each payment draws only from its designated account. Changes to the three weights must sum to 10,000 basis points.

**Withdrawals.** Operating withdrawals record the recipient, amount and purpose. Separate vaults retain their own rules for USDC and NFTs. Escrow, committed rewards, pool principal, unallocated receipts and unissued capacity stay protected. The strategic reserve takes at most 5,000 SEED. Overflow returns to market funding. A strategic transfer can move funds only to market liquidity, after 72 hours and within limits of 20% per request and 30% across seven UTC dates. Pool exits remain disabled.

<a id="index"></a>
## 7　Monitoring prices

The seven-good index measures changes in common prices. It has no effect on actual issuance or quoted prices. For each item, let $p_{i,0}$ denote the base price, $\bar p_{i,t}$ the smoothed representative price over a completed window and $w_i$ its fixed weight. Weights sum to 1. Prices are in SEED and the base index is 100.

$$
CPI_t=100\sum_i w_i\frac{\bar p_{i,t}}{p_{i,0}},\qquad F_t=\sqrt{\frac{100}{CPI_t}}
$$

**Observation basket.** Wheat 25%, corn 15%, carrots 10%, potatoes 10%, eggs 15%, milk 15% and wool 10%. The contract uses each pool’s opening reserve per unit as its baseline and the arithmetic mean of seven consecutive UTC closes before consumption. A missing or zero price, a suspended pool or depth below 10% on either side invalidates that item for the affected window. With fewer than seven valid items, the index and simulated limit return zero to signal missing data. No price substitution or reweighting occurs.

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
    M -->|Buy ingredients| T["Paid tavern meals"]
    T -->|Temporary effects| C
    D -->|Deliver| N["Public quests"]
    N -->|Pay from reserved funds| P["SEED held by players"]
    M -->|Net sale proceeds| P
    P -->|Seeds, repairs and facilities| C
```

- **Starting out.** No cash grant. Bind to the first eligible farm for six wheat, four cane or three potato sowings by biome. One rescue sowing is available within seven days if all starter crops failed and none were harvested successfully. Each wallet can claim each starter tool once.
- **Player consumption.** Sowing uses seeds. Feed and fertilizer use raw materials. Tools wear out and the workshop supplies replacements. Quests pay the reserved amount. Each unit of goods can be delivered once.
- **Village use.** At UTC close, serve complete public meals, satisfy seasonal demand, then remove spoiled surplus. This sequence protects opening inventory.
- **Asset recovery.** Items transferred from the trash bin to the Treasury remain in inventory. Record destruction, crafting consumption, sales and transfers separately. Individual assets such as live animals, characters, pets and houses stay outside the pools for interchangeable farm goods.

<a id="brewing"></a>
### Bottled goods and the player market

[Wheat Beer](MECHANICS.en.md#beer) converts a player's own wheat into tradable Farm #6100. Brewing consumes wheat once, and drinking burns one serving. Dashboard counts treasury holdings separately. Beer stays outside the wish prize pool and its valuation. Trades transfer existing units at the seller's price and incur the usual player market fee. These goods have no official buyback or new reserve pool. The 27 commodity pools, daily public kitchen and paid menu keep their existing accounts. Compare cumulative brewed volume with Farm issuance, and report drinking separately from paid meal sales. Discarded units may also reduce circulating inventory.

<a id="meals"></a>
### Paid tavern meals

An activated player with a playable farm can order from the Tavern Maid. The menu shows ingredients, current price and duration. The wallet signs a recipe revision, maximum payment and expiry within 120 seconds. A purchase must leave at least half the opening stock of **each** ingredient in its pool. The meal consumes market goods immediately. No ingredient leaves the player's bag.

| Dish | Ingredients | Effect at the relevant action | Opening cost | Opening bill |
|---|---|---|---:|---:|
| Bread | 1 wheat | 20% less wear on the watering can and bucket for 1 h | 4.01 | 4.42 |
| Omelette | 1 egg | 30% less water drawn from the well for 2 h | 10.03 | 11.04 |
| Milk bun | 1 wheat, 1 milk | +8 percentage points of progress at first manual watering for 6 h | 41.48 | 45.63 |
| Berry pie | 1 wheat, 1 strawberry | 25% relative increase in taming chance for 3 h | 15.05 | 16.56 |
| Feast | 3 wheat, 1 egg, 1 strawberry | All four effects for 3 h | 33.10 | 36.41 |

Each row is an independent opening quote in SEED. For quantities $q_i$ and pool balances $X_i,Y_i$, calculate in cents with markup $m$ in basis points.

$$
C=\sum_{i:q_i>0}\left\lceil\frac{Y_i q_i}{X_i-q_i}\right\rceil,\qquad
B=\left\lceil\frac{C(10000+m)}{10000}\right\rceil
$$

Each pool receives its own term of $C$. Only $B-C$ is service revenue. With a default markup of 1,000 basis points, a feast at opening prices routes 33.10 to the pools and 3.31 to public revenue.

Each wallet can have one active meal. [Recovery and duration](MECHANICS.en.md#menu) depend on the dish. Orders cannot overlap. Recipe edits affect later orders. Reductions subtract the rounded-down discount from the action cost. First watering and taming chance are capped at 100%. A 25% relative bonus takes a 30% taming chance to 37.5%. The game applies the relative increase to the existing multiplier before the final probability calculation. Elapsed growth and completed feeds remain unchanged.

Administrators can edit each recipe with a revision check. Each ingredient permits 0–20 units. The four effect caps are 50%, 50%, 10 percentage points and 30% respectively. Require at least one ingredient and one effect. Duration ranges from 60 to 86,400 seconds and markup from 0 to 50%. Satiety and stamina each allow 0–1,000 points. Changes to either invalidate that dish’s outstanding quotes. Existing orders keep their original effects and expiry.

[Stamina and food](MECHANICS.en.md#vitality) link individual consumption to the same goods. A saved carrot reduces what its grower can sell. A purchased carrot leaves the pool at purchase and burns only from its owner's bag upon eating. A tavern order debits its own ingredients once. Eating and sleeping create no quest credit, new production or SEED. After the first labor action or meal, passive satiety loss averages 0.50 per real hour down to 20 by default. It triggers no purchase, transfer or inventory burn.

### Public kitchen, village use and spoilage

Keep all nine plots available. The [nine-plot study](NINE-PLOTS.zh-CN.md) compares physical consumption against paid orders and treasury receipts. Its test prices, spending assumptions and calendar do not change game defaults. In the Dashboard, compare stock and SEED with their separate opening values and review suspended pools before considering any change to replenishment.

The first settlement after UTC rollover takes a closing price before consumption. Surplus means units above opening inventory. No close transfers player inventory, mints a reward for consumption or charges a second time for a skipped day.

1. **Public kitchen.** Serve up to three meals, limited to one per distinct productive farm on the previous UTC day and to complete portions of two wheat and one egg. Milk is optional by default. The cap can be 0–1,000. A zero cap pauses public service. Wheat and eggs require 1–100 units each. Milk at 1–100 remains mandatory. Setting milk to zero enables an optional side, using at most one surplus milk per complete wheat-and-egg serving. The daily event reports the amount used. Paid recipes are independent. With three active farms and surplus of 12 wheat, eight eggs and five milk, three meals leave six, five and two units for the village.
2. **Village.** Let $P$ be the sum of distinct harvested plot counts over seven completed UTC days. Let $d$ be daily demand in hundredths of a unit per plot, $f$ the current seasonal multiplier in basis points and $r$ the previous division remainder. Set $N=\max(91,P)df+r$. Consume the smaller of remaining surplus and $\lfloor N/7{,}000{,}000\rfloor$. Keep only $N\bmod 7{,}000{,}000$. Unfilled whole units expire.
3. **Spoilage.** For remaining surplus $U>0$, decay rate $b$ in basis points and prior remainder $s$, retire $\lfloor(Ub+s)/10000\rfloor$ units and keep the remainder modulo 10,000. An empty surplus resets the remainder. Each deduction destroys actual goods. The events `KitchenClosed`, `Consumed` and `Spoiled` report the separate channels.

The season at settlement advances every 81,000 game ticks from the world epoch. Seasonal percentages apply to demand. Spoilage percentages apply once to surplus left at close. Per-good settings support 80–130% and 0–5% respectively.

| Commodity IDs | Spring | Summer | Autumn | Winter | Daily spoilage |
|---|---:|---:|---:|---:|---:|
| Wheat and corn, 4000 and 4004 | 105% | 85% | 110% | 120% | 0.2% |
| Fruit, 4006, 4008–4010, 4012–4013 | 100% | 125% | 100% | 80% | 2% |
| Other crops | 105% | 100% | 105% | 95% | 1% |
| 6000, 6004 | 100% | 90% | 100% | 120% | 0.8% |
| 6001, 6007, 6009, 6010 | 100% | 105% | 100% | 120% | 3% |
| 6002, 6008 | 85% | 80% | 105% | 130% | 0% |
| Other animal products | 100% | 100% | 100% | 100% | 0% |

**Across the village.** Farms and ranches produce goods. The produce stall and tavern show prices, taxes and net proceeds. The workshop offers processing and tools. The player market shows after-tax earnings. The fish shop keeps its current design, with room for separate pools by species in the future. The Wishing Pool keeps its draw entry point. The noticeboard displays release notes and offers paid renaming. House mailboxes receive notices when draws open. A future town hall could publish Treasury accounts, and a bank could display issuance, prices and reserves. Both would provide information only, with deposits and lending unavailable.

<a id="release"></a>
## 9　Simulation and release checks

- [Dashboard Treasury](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) manages simulation inputs. The new version uses the Genesis 13 test defaults in this chapter. Simulation inputs are independent of live settings. Read each deployment’s contracts for its actual rates, budget shares and issuance parameters.
- Use the [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&economy=1) to rehearse trades. The [NFT Studio asset page](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F4000) reads the same scenario by commodity ID. All three tools share saved inputs in the same browser on the same site. Market prices stay separate from intrinsic NFT traits.
- [Settlement contract](../../contracts/ver-004/src/MonetaryPolicy.sol) and [practice model](../../frontend/ver-004/game/monetary.mjs). Simulator edits cannot withdraw funds or modify deployed pool principal.

### Historical pilot results and outstanding risks

For the active defaults, see the [Genesis 13 release study in Chinese](RELEASE-ECONOMY.zh-CN.md).

The [reproducible balance study](PILOT-BALANCE.zh-CN.md) uses 13 characters in 13 wallets with five plains, four coastal and four highland farms. Paired runs apply the same demand, work, stock and travel assumptions to both menus. A separate stress case compares combinations that can immediately refill both bars after work on up to three farms. The earlier random breakfast model remains a historical reference. Check spending per wallet, orders per dish, cooked surplus, meal ingredients, reserve funding and farm expansion after 30, 60 and 90 days. Secondary beer sales are excluded. No modeled sales or reference prices trigger issuance.

Across 24 paired 90-day paths, bread fell from 100% to 58.1% of paid meals. Hungry wallet-days at the close of work fell from 1,469 to 894. The median number of public kitchen meals fell from 116 to 13 as paid orders drew on ingredients. The kitchen still uses surplus only. Ordinary single-farm demand produced no feast sales. In a separate three-farm case, the feast was the cheapest way to refill both bars immediately. In 360-day high-spending scenarios, 6 of 24 paths hit the quest budget limit and every path hit both the livestock and event limits at least once. Public accounts retain separate spending limits.

The Dashboard estimates official stock coverage for seeds, adoption vouchers and items from recent paid sales. Below seven days of coverage it can suggest up to fourteen days from existing inventory. With no sales it shows no time estimate. Automated restocking, CPI-driven issuance and new property sales remain off.

### Expansion review

Review inventory, net proceeds and prices on days 30, 60 and 90. Paid batches start closed. Require completed founder obligations, at least nine active farms on average over fourteen days, three character-holding wallets requesting capacity, a seven-day five-good index of 85–115 and no funding shortfall before operational review. Normalize wheat, corn, carrot, potato and egg weights 25/15/10/10/15. This five-good review measure is separate from the seven-good observation basket. Neither measure changes prices or issuance.

Suggested separate openings are three farms at 600 SEED each and three houses at 400 each, at least 14 days apart. Leave test USDC batches off. All activated wallets may participate at the Wishing Pool. Equipped houses receive mail. Review criteria never open a batch automatically.
