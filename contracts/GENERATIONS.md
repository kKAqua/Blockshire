# QA-002 · 世代与属性 / Generations and attributes

[独立管理后台 · Admin console](admin/README.md)

[白皮书](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#generation) · [English white paper](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#generation) · [前端读取 / Client helpers](scripts/generations.mjs) · [部署 / Deployment](QA-002.md#deployment-bootstrap)

[Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md)

## 身份与权益 / Identity and eligibility

在已经核验的链和部署轮次中，用系列合约地址和 Token ID 定位资产。链上的 `uint32 generation` 是永久身份字段。0 无效。标签只有一个例外，1 显示为 `Genesis`，其余显示无前导零的十进制字符串。转让、装配、改图、修改 BaseURI 和开放下一代都不改变已有资产的世代。

| Numeric ID | Label | JSON |
|---|---|---|
| 1 | Genesis | `"Generation ID": 1` and `"Generation": "Genesis"` |
| 2 | 2 | `"Generation ID": 2` and `"Generation": "2"` |
| 3 | 3 | `"Generation ID": 3` and `"Generation": "3"` |
| 4 | 4 | `"Generation ID": 4` and `"Generation": "4"` |

The JSON column abbreviates two entries in the attributes array. Always verify chain, round and collection against the trusted deployment manifest. Use the numeric ID for eligibility. The display label is a pure function of that ID.

```js
const [generation, label] = await genesis.generationOf(collection, tokenId)
const traits = await nft.traits(tokenId)
const isFounder = await genesis.holdsGeneration(player, collection, tokenId, 1)
```

`holdsGeneration` checks a specific token at the time of the call. ERC-721 requires the current owner, ERC-1155 a positive balance. Unknown collections, unregistered IDs and unminted or burned ERC-721s revert. A registered ERC-1155 type can have readable traits at zero supply. Scope every benefit to its intended collections. Inventory also has a Genesis label. Any future one-time claim needs separate eligibility and replay tracking. These reads create no rewards or historical snapshots.

<a id="draw-coverage"></a>

## Genesis · 每个已激活钱包每类一次 / One draw per category per activated wallet

在已绑定的 QA-002 轮次，支付 1 USDC 或 1 USDT 到准入金库，成功激活一次即获 1,000 SEED。跨币种共用一个激活标记。激活没有人数上限，不占抽取名额。领取资格与库存分开，前端应在激活前展示各池余量。已激活钱包可以交易，经营还需同时装配人物、房屋和农场。

| 类别 / Category | #0 | #1 | #2 | 累计 / Lifetime | 初始权重 / Starting weights |
|---|---|---|---|---|---|
| 0 · 人物 Characters | #0–12 各一名 | — | — | 13 | 剩余人物等概率 / Uniform without replacement |
| 1 · 房屋 Houses | 小木屋 ×8 | 洋房 ×4 | 神秘树屋 ×1 | 13 | 70 / 25 / 5 |
| 2 · 农场 Farms | 翠绿平原 ×5 | 阳光海岸 ×4 | 霜雪高地 ×4 | 13 | 34 / 33 / 33 |

- `Genesis.requestDraw(category)` 只接受一次。没有付费加抽，转出、出售或回购都不重置次数。申请成功时预留一份，售罄不能再申请。角色按申请顺序分配，房屋、农场按回调顺序从未满额款式中按原相对权重抽取。库存写入合约，无法改额。管理员发到官方库存的份额也受上限限制，不能挪用待分配或已锁定的结果。
- 每次申请独立。正常流程只需玩家发起一笔抽取交易。随机数异步返回后先锁定结果，再自动安全铸给原钱包。接收失败或可用 Gas 不足时，检查 `status` 和 `DeliveryDeferred`。原钱包可 `claim(category)`，Genesis 所有者可 `deliverReserved(player,category)`，都只向原钱包交付。不能重抽。若随机数本身未到，补领也无法跳过等待。
- 这三类最多 39 份。所有份额完成铸造时，各款数量与表格相同。只要仍有无人申请、等待随机数或未成功交付的份额，实际铸造数就可能更少。

In a bound QA-002 round, one payment of 1 USDC or 1 USDT grants permanent activation and 1,000 SEED. Switching payment tokens cannot repeat it. Activation is uncapped and reserves no stock. Show availability before payment. Trading is available to activated wallets. Production also needs all three slots equipped.

Each category allows one free request per wallet for life. No paid repeats. A successful request reserves one slot. Admin stock shares the fixed caps. Characters settle in request order, properties in fulfillment order with sold-out designs excluded and the remaining weights preserved. A full 39 successful mints exhaust all designs in the proportions above. Participation and delivery are not guaranteed.

| Read | Meaning |
|---|---|
| `Genesis.seatsLeft()` | Unreserved character slots only |
| `AttributeRegistry.genesisAvailability(category)` | Fixed limits, cumulative administrative issues, unresolved reservations, per-design capacity before unresolved allocations and net available slots |
| `drawPrize(category,1,id)` | Player draws and successful deliveries for the design. Admin issues are counted separately. |
| `Genesis.status(player,category)` | 0 locked, 1 available, 2 pending, 3 result fixed but undelivered, 4 minted. Transferring an NFT never restores eligibility. |

The callback saves the outcome before attempting safe delivery. A receiver rejection preserves that outcome. The player can call `claim` or the Genesis owner can call `deliverReserved` for the original player only. Use `RoundRandomness.deliver` for a cached relay result and `settleCharacters` to process received words in order. Neither requests a new word. A missing oracle response may stall the queue.

## 后续世代 / Later generations

1. Homestead 所有者分别管理角色、房屋、农场、宠物、自定义道具（类别 0、1、2、3、9）。`setGeneration(c,g)` 只接受更大的世代号。每代初始可登记 0 款，`setDesignCapacity(c,n)` 不得低于已登记数。登记占款式名额，首铸只计入发行记录。同款增发不占新款名额。满额不会自动换代，也无需等上一代卖完。
2. 按下表登记初值。[Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md)说明如何调整已铸造的创世和后续款式。新增道具从 #7004 开始。[Farm 的 54 款和 Items 的 4 款](INVENTORY.md)按各自的创世来源发行，管理员也不能用 mintStock 增发这些物资。创世宠物仍按探索、投喂和驯服规则获得。
3. 用 [MintController.configure](src/MintController.sol) 按类别、代数和款式配置总量、单钱包上限、发布状态、总量冻结、SEED 去向、触发条件和单份配方。默认关闭公开铸造，两个数量上限为零均表示不限，空配方免费。冻结只锁总量。玩家调用 `mint(c,g,id,expectedVersion)`，配置变更后旧版本回滚。管理员 `mintStock` 跳过个人门槛，只发到官方库存，计入累计供应。
4. [TriggerRegistry](src/TriggerRegistry.sol) 检查起止区块、世界日、激活时长、冷却、季节、昼夜、时段、气候、天气、雨后、种族、装备世代、收获数、种植种类、动物、指定宠物、道具与 SEED 余额。未启用项放行，已启用项全部通过，同一掩码内任一选项可匹配。
5. 配方最多 16 项，调用者先授权对应资产。例如一份二代农场支付 100 SEED、25 小麦（#4000）、25 羊毛（#6002），统一进入农场配方金库。管理员可将 SEED 转入回购池、将 NFT 转至商城库存。也可配置 SEED 直接进入回购池。任何一项失败均整笔回滚。

The Homestead owner advances each collection independently. The new generation starts with zero design capacity. Registration uses capacity. Repeat mints use supply. Talents remain editable across all generations. The owner can advance before sellout. Existing managed recipes remain available until disabled. There is no automatic rollover. See [read-only helpers](scripts/generations.mjs) for block-pinned reads and a two-call plan.

Public minting starts disabled. Zero lifetime or wallet limits mean unlimited. All enabled checks must pass, with OR within a single mask. The versioned recipe accepts up to 16 distinct assets, including SEED and round NFTs. The collection vault holds payments unless SEED is routed directly to the reserve. For eligible designs, admin stock bypasses player checks, consumes supply and goes to the store. [Genesis Farm and Items](INVENTORY.md) have fixed issuance routes. Always specify the inventory contract address as well as the ID for balance checks. Legacy distributor and series functions are unavailable after binding.

## 官方市场 / Official market

[OfficialStore](src/OfficialStore.sol) 与 [玩家市场](src/Marketplace.sol) 分开。只有 Homestead 所有者能上架现有库存。官方成交收入 100% 进入独立回购金库。普通款初始售价和回购价各 1 SEED，创世作物、宠物沿用旧报价。回购默认关闭。管理员设置两种价格、开关、单款每日件数和金额、类别每日金额。回购价不得高于售价。按 UTC 日重置，受金库余额限制。Farm 与 Items 回购销毁，其他 NFT 回到库存，均不恢复铸造额度。

Only the Homestead owner can list existing stock. Read `quote`, then pass the price version and a maximum purchase cost or minimum sale payout. Every official sale funds the separate SEED reserve. Buybacks start disabled. Both price fields default to 1 SEED except legacy crop and Genesis pet quotes. A buyback requires sufficient funding, per-design unit and value limits, and a category budget. Buybacks burn Farm and Items units. Other NFTs return to unlisted inventory. The player market retains its 2% fee.

酒馆买卖畜产品 `Farm #6000–6010`，果蔬摊买卖收获物 `Farm #4000–4015`。种子和活体的原始购买入口仍为 `Homestead.buy` 与 `Wildlife.buyAnimal`。

**Local store example** — In `contracts/`, select a fresh QA-002 Anvil round and run `node scripts/store-plan.mjs <local-round-tag>`. The [planner](scripts/store-plan.mjs) verifies the active local round and prints 27 sample `setPrice` calls and two `setCategoryBudget` calls. Limits per UTC day are 100 units and 5,000 SEED per design and 20,000 SEED per category. The planner never signs, sends, funds or lists stock. Only the Homestead owner can apply configuration. These settings affect ordinary commerce only.

<a id="tavern"></a>

### 酒馆委托 / Tavern requests

每个游戏日 900 块，同一轮次共用三张委托。每个已激活钱包每槽每天可整单交付一次，无需装配。交易由本人直接调用 [Seed](src/GenesisAssets.sol) 的 [酒馆逻辑](src/Tavern.sol)。合约销毁调用者的指定物资，随后按当天该槽整单报价向本人铸造 SEED。失败整笔回滚。没有商店授权步骤、回购预算扣款或管理员指定的铸币金额。普通回购仍按上节结算。

**候选池**　合约按首铸顺序记录 `(asset, item)`。两份 [Inventory](INVENTORY.md) 合约中的任何实铸款式均有资格，包括后续世代。仅登记、持有转入、重复铸造或销毁都不会新增候选。已全部销毁的款式仍保留历史资格。使用 `candidateCount()` 遍历 `candidates(i)`，数组下标从 0 开始。`candidateIndex(asset,item)` 返回下标加一，0 表示从未铸造。首次铸造和累计铸量首次达到 2、10、100 的区块决定稀有度。三个阈值各只写一次，标记值为区块高度加一，0 表示尚未达到。

**轮换**　设 `H = Homestead.epochBlock() + day × 900`，`day` 从 0 开始。二分查找 H 前首铸的款式数 n。各槽依次取 `r = uint256(keccak256(abi.encode(block.chainid, address(seed), uint256(H), uint8(slot))))`。若 `slot < n`，在按首铸顺序保留的剩余款式中选下标 `r % (n - slot)`，移除该项再抽下一槽。若 `n < 3`，剩余空槽按当天新款首铸顺序补齐，未补齐的槽不可交付。补位按首笔铸造数量定价，后续增发或新增款式都不会重刷已有委托。公开的高度哈希可提前推算。

**定价**　基础难度 B 反映生产投入、时间和气候限制。稀有系数 R 按日首前累计铸量 1、2–9、10–99、至少 100 分别为 4、3、2、1。补位使用同一分档。令 `S = B × R`，整单报酬为 `S + ((r >> 128) % 100) / 100` SEED，式中小数精确到百分之一。S 越高整单奖励越高。提交量上限为 `min(5 - R, S >= 100 ? 1 : S >= 20 ? 2 : 4)`，实际提交量为 `1 + ((r >> 64) % 上限)`。

| Collection | IDs | Base difficulty B, in ascending ID order |
|---|---|---|
| Farm | 3000–3015, 5000–5010 | Floor of the original seed or live animal price divided by five |
| Farm | 4000–4015 | 3, 6, 9, 15, 36, 120, 100, 8, 12, 16, 55, 36, 17, 23, 26, 26 |
| Farm | 6000–6010 | 3, 18, 5, 14, 4, 105, 18, 16, 13, 45, 60 |
| Items | 7000–7003 | 8, 6, 15, 24 |
| Items | ≥7004 | 25 + 5 × min(generation, 15) |

```js
// Read a verified new round at one block. slot is 0, 1 or 2.
const blockTag = await provider.getBlockNumber()
const board = await seed.tavernBoard(player, {blockTag})
const {asset, item, units, reward} = board.requests[slot]
const done = (board.completedMask & (1n << BigInt(slot))) !== 0n
```

The board samples without replacement from the complete first-mint log of Farm and Items as of dawn. A new round can show zero to two orders until enough distinct designs have been issued. A zero asset marks a vacant slot. The first issue of another design can fill a vacancy immediately. Later mints leave existing orders intact until the next 900-block boundary. The rotation is predictable. Cumulative issuance measures historical rarity even if all copies have since been burned.

Inspect the actual balance in the returned collection. Simulate `seed.connect(playerSigner).deliver.staticCall(board.day, slot)` before submitting the same arguments. At `refreshBlock`, reload the board. The caller cannot specify a different recipient, item, amount or price. Each activated wallet may deliver once per slot per day. No operator approval is needed. Burning a tool clears its water uses and preserves the original claim record. Any remaining player listing of the same balance becomes stale.

The whole-order reward is denominated in SEED base units with 18 decimals. A successful `Delivered` event corresponds to one inventory burn and one SEED mint. The player's balance and total supply increase together. Buyback controls, treasury balances and UTC limits apply only to ordinary store buybacks. Under the current weights one request pays at most 480.99 SEED. Aggregate issuance grows with participating wallets. Market purchases and free or cheap recipes can cost less than a request pays. Model that supply growth and monitor the spread before opening a round.

[Solidity tests](test/Tavern.t.sol) cover availability, price bands, calendar rollover, replay protection, later generations and real gameplay. The [Anvil integration](scripts/rounds.test.mjs) delivers harvested wheat with ordinary buybacks disabled and an empty reserve, then checks the wallet, inventory and supply.

## 属性登记与结算 / Attribute registration and settlement

[AttributeRegistry](src/AttributeRegistry.sol) binds identity and initial bonuses per category, generation and design. [TalentBook](TALENTS.md) resolves each effect from a design override, a race override or its initial bonus, in that order. Existing tokens use the current effective profile. [GameEngine](src/GameEngine.sol) reads the actual loadout and held pet bonus. Genesis creates the registry and requests the engine from the round factory and Homestead uses those same addresses. No external JSON is consulted. The version at planting controls passive growth. New care actions use the latest bonuses.

| Collection | Registration | Binding |
|---|---|---|
| Characters | `registerCharacter(generation,typeId,race,bonuses)` | MintController calls `Homestead.issueCharacter(player,generation,typeId)`. The final argument identifies the design. Read `designOf(tokenId)` for the binding. |
| Houses / Farms | `Homestead.registerPropertyWithBonuses(kind,generation,climate,bonuses)` or `registerProperty` for zero bonuses | The contract allocates the type ID and binds climate and profile atomically. MintController calls `issueProperty(player,kind,id)`. |
| Pets | `registerPet(generation,species,growth)` on the registry | The registry assigns design IDs from 1 within the generation. Read `petDesignOf(tokenId)` and `Wildlife.pets(tokenId)`. |

`bonuses` contains six unsigned 16-bit basis-point fields in order. A hypothetical human with 8% growth and 15% stronger fertilizer uses `[800,0,1500,0,0,0]`. This example is a test case, not a scheduled release.

| Field | Rule |
|---|---|
| growth | Add to crop growth while equipped |
| firstWater | Relative increase to the initial watering credit |
| fertilize | Relative increase to fertilizer progress |
| coastGrowth | Add to growth only on the Coast |
| taming | Relative increase applied at feeding, final chance capped at 100% |
| petAmplifier | Relative increase to the sum of held pet growth bonuses |

装备槽之间同类加成先相加，再对相应基数应用一次。水肥进度最多为目标的 100%，实际抵扣受剩余进度限制。角色、房屋和宠物变化时按旧速率结算此前区块。农场在生产期间仍受切换限制。界面合并 `traits(id).bonuses` 和 `traits(id).special` 展示完整加成列表，兼容字段 `effect` 和 `bonusBps` 仅概括首个非零效果。库存肥料单独使用基础进度字段。

Before enabling minting, use [TalentBook](TALENTS.md) to assign any combination of effects 9–15 to a registered character, house, farm or pet. Each effect is independent of the six registration fields. New pet designs reference one of 15 species. The managed round keeps Genesis scouting and taming intact. Later pets use MintController. The official store and recipe vaults confer no pet bonus.

`registerModule(key,implementation)` permanently records a unique key and code hash for an optional read-only extension. `moduleValue` calls that module explicitly. Core settlement never invokes it. A new mechanic that changes existing settlement requires an explicit implementation and review. External module state or proxy behavior can change independently of the code hash.

## 验证 / Verification

[Economy and automatic delivery](test/Economy.t.sol) · [Round and catalog integration](scripts/rounds.test.mjs) · [Traits](test/Generations.t.sol) · [Pet transfers](test/Wildlife.t.sol)

The production bootstrap binds the economy before enabling either token. Unbound fixtures in older tests exercise isolated compatibility paths. The Genesis exporter covers 92 display files. Future designs require additional art and JSON. Never read economic rules or eligibility from those files.
