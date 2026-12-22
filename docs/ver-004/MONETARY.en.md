# BlockShire White Paper · SEED Issuance, Commodity Markets and Public Finances

[White paper](../MECHANICS.en.md#economy) · [简体中文](MONETARY.zh-CN.md) · [Treasury simulator](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) · [RC4 rules](MECHANICS.en.md#vault)

**2026-12-23 · Policy adopted. Economic parameters await calibration.** This chapter defines the economic rules for the next release. The examples let readers reproduce the calculations. They set no launch parameters, promise no redemption value and imply no live functionality. RC4 rules, assets from earlier rounds and previously earned entitlements retain their own records. The new rules take effect only after integration with the contracts that handle funds, balance testing and a separate deployment.

> **Players earn SEED by running their farms.** They grow crops, raise animals, process goods and sell to the official market or other players. In the official market, the sale proceeds are the player's earnings. Harvesting carries no additional mining reward. There are no contribution scores, miner rankings, secondary points or separate rewards to claim.

[Policy changes](#change) · [Real-world references](#real) · [Fund flows](#flow) · [Pricing](#pool) · [Issuance and burns](#mint) · [Treasury and taxes](#budget) · [Prices](#index) · [Production and consumption](#goods) · [Release checks](#release)

<a id="change"></a>
## 1　What changes

| Area | Ver. 004 RC4 record | Rules for the next release |
|---|---|---|
| Initial issuance | Mint 160,000 SEED once and transfer it to the buyback pool | Mint what the economy needs at launch. Later issuance depends on available supply capacity and economic activity. The outstanding supply cap remains open. |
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

$Q$ is a positive integer. Purchases require $Q<X$. At tax rate $t$, the simulation charges $T=\lceil Gt\rceil$ on the whole order. The seller receives $G-T$ or the buyer pays $G+T$. The Treasury receives the tax. The pool's SEED reserve changes by the gross amount alone. Conservative rounding to whole SEED allows a small increase in the product after ordinary trades and prevents a decrease. Funding, consumption and reserve adjustments can change the product. Displayed unit prices may include decimals.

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

**Example.** Both trades start independently with 1,000 units of wheat and 4,000 SEED in the pool. The illustrative tax is 1% in either direction.

| Action | Gross | Tax | Player's SEED change | Pool wheat | Pool SEED |
|---|---:|---:|---:|---:|---:|
| Sell 100 units | 363 | 4 | +359 | 1,100 | 3,637 |
| Buy 100 units | 445 | 5 | −450 | 900 | 4,445 |

The curve determines the full order value. Players confirm a minimum net receipt when selling or a maximum total payment when buying, along with an expiry time. These protections apply to that order alone. Reject orders with insufficient stock, zero net proceeds or an expired quote. Rounding tax up to whole SEED can make small trades disproportionately expensive. A gross sale of 1 SEED can leave the seller with nothing. Before launch, test bulk sales and rounding effects on a new player's first harvest.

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

- The activity factor ranges from 0 to 1 and reflects farming activity across the game. The proposed measure smooths the ratio of unique farm IDs with qualifying production to a reference number of farms. Count each farm once, even if players transfer it between wallets, switch farms or equip it repeatedly. The window and reference size await calibration. Players receive no individual points or proportional dividends.
- No issuance takes place without qualifying activity or once supply reaches the cap. Missed days expire. Unminted amounts remain available within the supply cap. If several releases occur on a single day, their sum must stay within that day's budget. Each release must recheck outstanding supply.
- **Example.** With a cap of 160,000, outstanding supply of 32,000, a base daily rate of 0.1%, an activity factor of 1 and sufficient daily budget, the maximum new issuance is 128. If the full amount is issued and 100 SEED are burned in that period, closing supply is 32,028 and future capacity is 127,972. These inputs are illustrative.

**Launch funding example.** Allocate 24,000 SEED across the commodity pools and 8,000 for initial operations. Total issuance is 32,000. With the example cap of 160,000, the remaining 128,000 are unissued and unavailable for withdrawal. Count launch funding once. Each commodity needs real starting inventory with a disclosed source before launch. The opening indicative price of each pool is $Y_0/X_0$.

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

| Budget item | Example weight | Share of 10,000 SEED | Spending rules |
|---|---:|---:|---|
| Official commodity markets | 35% | 3,500 | Replenish pools in stages. Record Treasury transfers separately. |
| NPC quests and public events | 20% | 2,000 | Reserve before publication, pay on completion and release unused funds on expiry. |
| Strategic reserve | 15% | 1,500 | Cover sudden shortages and new regions after public notice and a waiting period. |
| Operating treasury | 20% | 2,000 | Fund maintenance, development and operations. Record all administrator withdrawals. |
| Completed burns | 10% | 1,000 | Record the actual reduction in supply after successful execution. |

**Permissions and disclosure.** For each asset, subtract escrow, pending refunds, commitments and restricted reserves from its balance. Count each obligation once. Available funds cannot fall below zero. Administrators may withdraw operating balances and unrestricted assets such as USDC and NFTs. Direct withdrawals from unallocated revenue must reduce the pending balance at the same time and disclose the purpose, preventing a second allocation. Strategic reserve withdrawals require a delay. Reducing market depth requires a separate procedure to withdraw both assets proportionally, preserve safe depth and check rounding effects. Ordinary withdrawals exclude player escrow, locked rewards, pool principal and unissued capacity. Withdrawing existing SEED changes only who holds it.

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

- **Starting out.** Every character NFT, in every generation, records whether anyone has equipped or named it. Starter supplies can be claimed once. If a player has yet to choose a farm at first equip, record eligibility and let the player choose suitable seeds at the first farm with a house. Avoid duplicating the existing free tools. The default display name preserves the free naming opportunity. Any unused opportunity travels with the character. Named characters retain access to paid renaming at the noticeboard.
- **Player consumption.** Sowing uses seeds. Feed and fertilizer use raw materials. Tools wear out and the workshop supplies replacements. The tavern can use wheat, eggs and milk to prepare meals. Quests pay the reserved amount. Each unit of goods can be delivered once.
- **Village consumption.** Each period uses population, per-person demand for the item and a seasonal factor. Let $X$ be eligible public stock, $X_{keep}>0$ the quantity to keep, $N$ the population, $d_i$ per-person demand and $f_s$ the seasonal factor. Consumption per item is $\min(\max(0,X-X_{keep}),\lfloor N d_i f_s\rfloor)$. Reduce or skip consumption when surplus stock runs low. The inventory requirement limits public consumption only. It sets no price floor. When consumption draws from a commodity pool, deduct actual stock at the same time and record the price impact. Spoilage remains optional. Leave player wallets untouched and exclude goods already delivered for orders.
- **Asset recovery.** Items transferred from the trash bin to the Treasury remain in inventory. Record destruction, crafting consumption, sales and transfers separately. Individual assets such as live animals, characters, pets and houses stay outside the pools for interchangeable farm goods.

**Across the village.** Farms and ranches produce goods. The produce stall and tavern show prices, taxes and net proceeds. The workshop offers processing and tools. The player market shows after-tax earnings. The fish shop keeps its current design, with room for separate pools by species in the future. The Wishing Pool keeps its draw entry point. The noticeboard displays release notes and offers paid renaming. House mailboxes receive notices when draws open. A future town hall could publish Treasury accounts, and a bank could display issuance, prices and reserves. Both would provide information only, with deposits and lending unavailable.

<a id="release"></a>
## 9　Simulation and release checks

- [Dashboard Treasury](https://kkaqua.github.io/Blockshire/ver-004/?economy=1#treasury) manages simulation inputs. Example values remain separate from current contract settings. Launch tax rates, budget shares and issuance amounts remain open.
- Use the [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&economy=1) to rehearse trades. The [NFT Studio asset page](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F4000) reads the same scenario by commodity ID. All three tools share saved inputs in the same browser on the same site. Market prices stay separate from intrinsic NFT traits.
- The [contract calculation library](../../contracts/ver-004/src/economy/NextEconomy.sol) and [toolbox model](../../tools/toolbox/economy.mjs) use the same integer arithmetic. The simulator holds no funds, initiates no wallet transactions and leaves RC4 contracts and history untouched. All commodity previews share one game-wide daily allowance. Never add the same allowance across items.

| Decision before launch | Test |
|---|---|
| Initial inventory and issuance, supply cap, base rate, daily limit, activity window and pool weights | Simulate inactivity, 13 Genesis characters, three farms at full capacity and a new generation of players. |
| Starter supplies, first planting, tax rates and settlement precision | Check that the first harvest funds another planting and compare small sales with bulk orders for disproportionate costs. |
| Budget shares, locks, delays, inventory reserves, population and seasonal demand | Simulate clustered quest deadlines, a rush of withdrawals, unsold goods and shortages. Verify that committed funds remain available. |
| CPI basket, depth thresholds, observation window and strength of adjustment | Compare the base and simulated results. Test manipulation of a single commodity, repeated trading and concentrated funding. |
| Integration with funds and separate deployment | Reconcile minting, burns, settlement and taxes transaction by transaction. Test permissions, reentrancy, expired quotes and repeated settlement. Review migration of existing rights and complete an independent audit. |

After launch, publish opening and closing supply, actual minting and burns, commodity inventory and reserves, tax and non-tax revenue, all five budget items, locked balances, available withdrawals and every administrator withdrawal for each period. Anyone should be able to reproduce the closing balances from the previous period's balances and the current period's transactions.
