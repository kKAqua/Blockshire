# Ver. 002 农牧机制草稿 · 历史归档

下文混合了 Ver. 002 RC1 的历史说明及 RC2 的候选规则。两者在缺水结算上有差异。当前版本请看 [Ver. 003 RC5 白皮书](../../docs/ver-003/README.md)、[农牧经济表](../../docs/ver-003/ECONOMY.zh-CN.md)和[部署手册](ROUNDS.md)。

[Ver. 002 已部署版本](../ver-002/README.md) · [Ver. 002 RC1 操作说明](../ver-002/RC1.zh-CN.md)

<details>
<summary>展开历史资料，仅供追溯</summary>

> [RC1 说明](../ver-002/RC1.zh-CN.md) · 下文历史生产数值的区块单位指游戏刻度。市场挂单、铸造窗口和激活区块仍按链上高度计算。

# BlockShire · Ver. 002 智能合约 · 牧场与世界时间

2026-12-16 · [Ranch.sol](../ver-002/src/Ranch.sol) · [Wildlife.sol](../ver-002/src/Wildlife.sol) · [逐只操作测试](../ver-002/test/Ranch.t.sol) · [农田、牧场与宠物联合测试](../ver-002/test/Wildlife.t.sol)

本次修改基于 [Ver. 001 合约源码](https://github.com/kKAqua/Blockshire/tree/34d98968a48afbda4f661ad393686b032f6fd4ea/contracts)，供 Ver. 002 新轮次接入。Ver. 001 的部署、ABI 和存档保留原样。[Base Sepolia 当前部署](../../deployments/84532/qa-002/)为 Ver. 002 RC1，1×。本目录中的 RC2 作物照料规则尚未部署。接入时使用目标版本自己的合约地址和 ABI。

## 容量与生产

每个钱包有 9 块田和 9 个动物槽。3 个围栏各有 3 个固定位置，另有 3 个独立的宠物槽。持有额外农场不会增加容量。

- 第一只动物确定本栏品种，只能补入同种动物。最后一只出栏后可换种，仍须符合当前农场气候。
- 每栏共用一个水槽。投喂须有足够水量，详见[水井、合成与铸造来源](../ver-002/INVENTORY.md)。每只动物独立扣料、计时和领取。投喂后须先领取该只产物才能再次投喂或出栏。同栏其他动物照常操作。
- 出栏归还一只动物。空位可以直接补入，不移动其余动物。新入栏的动物从未投喂状态开始。
- 农场切换、卸下或转出最后一份已装配农场前须清空全部围栏。原有作物和遭遇限制继续生效。

以平原同栏的三只绵羊为例，每次投喂只扣 2 份小麦。它们分别在区块 N、N+10、N+20 投喂。到 N+750 时只有第一只可以领取 1 份羊毛。领取后可立即给第一只再投喂，第二、三只的可领取区块仍是 N+760 和 N+770。

## Wildlife integration

Read [Workshop and the two inventory collections](../ver-002/INVENTORY.md) before integration. Top up each pen with a filled bucket before feeding. Use the Ver. 002 build of Wildlife. Both `slot` (pen) and `position` are zero-based indices in 0–2. A flat UI index is `3 * slot + position` in 0–8. Use the wallet, pen and position together as the key. Multiple animals of a breed share an ERC-1155 type ID.

| Call | Effect |
|---|---|
| `penCount(player, slot)` | Number of animals in this pen, 0–3. `occupiedPens(player)` counts nonempty pens, 0–3. |
| `animalAt(player, slot, position)` | Returns `(animal, occupied, ready)`. Check occupancy first. Breed 0 means chicken. |
| `stableAnimalAt(slot, position, animal)` | Places one animal from inventory in a vacant position. Use a breed number from 0 to 10. |
| `feedAnimalAt(slot, position)` | Charges one animal’s ration. Only this position receives a new ready block. |
| `collectAt(slot, position)` | Issues one product and resets the selected timer. The animal stays in place. |
| `removeAnimalAt(slot, position)` | Returns the idle animal to inventory. Other positions keep their indices and timers. |

Use `AnimalSlotChanged(player, slot, position, animal, occupied, ready)` to refresh one position after a transaction. On removal, the event identifies the departing breed. Read all nine positions on initial load or account change.

| Condition | UI state |
|---|---|
| `!occupied` | Empty |
| `occupied && ready == 0` | Ready to feed |
| `occupied && 0 < ready && block.number < ready` | Producing |
| `occupied && 0 < ready && block.number >= ready` | Ready to collect |

The legacy `stableAnimal` fills the first vacancy. Legacy `feedAnimal`, `collect` and `removeAnimal` require exactly one occupant. Multiple occupants cause `PositionRequired()`. The legacy `pens` summary gives a ready block only for a single occupant. A zero in a multi-animal summary gives no information about individual timers.

## Local verification

Follow the [build instructions](../ver-002/README.md#en) in this branch. Run the following in `contracts/ver-002/` after installing dependencies.

```sh
forge test --match-contract RanchTest -vv
forge test --match-test testNineCropsNineAnimalsAndThreePetsCoexist -vv
forge test -vv
node --test scripts/rounds.test.mjs
node --test ../growth.test.mjs
```

[中文白皮书 §15](../../docs/MECHANICS.zh-CN.md#s15) · [White paper §39](../../docs/MECHANICS.en.md#s39)


<a id="world-clock"></a>

## 2026-12-17 · 世界时间、季节、天气和作物

以 Homestead 的 `epochBlock()` 为刻度原点（第 1 年春季第 1 天 06:00）。从本轮 RoundPolicy 创建时起，使用区块时间戳计算经过的秒数。下表给出 1× 下的现实时间。

| 单位 | 游戏刻度 | 现实时间（1×） |
|---|---:|---:|
| 游戏 1 天 | 900 | 30 分钟 |
| 白天 / 夜晚 | 各 450 | 各 15 分钟 |
| 1 季（90 天） | 81,000 | 45 小时 |
| 1 年（360 天） | 324,000 | 180 小时 / 7.5 天 |

`elapsed = gameTick() - epochBlock`。日序号从 0 开始，年份、年内日、季内日从 1 开始；春/夏/秋/冬枚举 0/1/2/3。日内区块 0–449 为白天（06:00–18:00 前），450–899 为夜晚（18:00–次日 06:00 前）。每 75 块为一个 2 游戏小时阶段，阶段 0–5 为白天、6–11 为夜晚。无人交易、离线或刷新页面不会重置世界；恢复出块后，时钟按照最新时间戳推进。

天气每日确定一次，持续整个游戏日，各气候独立。同气候的所有农场共享天气。下表为百分比，互斥，总和 100；没有设定概率的地方按 Ver. 002 初值，未来可在新合约迭代时调整。

| 农场/气候 | 季节 | 晴 | 雨 | 雷雨 | 雪 |
|---|---|---:|---:|---:|---:|
| Farms #0 森林/翠绿平原 (Plains) | 春/秋 | 80 | 20 | 0 | 0 |
| Farms #0 森林/翠绿平原 | 夏 | 70 | 20 | 10 | 0 |
| Farms #0 森林/翠绿平原 | 冬 | 55 | 20 | 0 | 25 |
| Farms #1 海边/阳光海岸 (Coast) | 春/秋/冬 | 80 | 20 | 0 | 0 |
| Farms #1 海边/阳光海岸 | 夏 | 70 | 20 | 10 | 0 |
| Farms #2 雪地/霜雪高地 (Highlands) | 四季 | 50 | 20 | 0 | 30 |

天气分布由 `keccak256(abi.encode(address(this), block.chainid, climate, dayIndex)) % 100` 决定；是公开可预测的链上日历，不是 VRF 随机奖项。天气枚举 Clear=0/Rain=1/Thunderstorm=2/Snow=3。神话遭遇必须为 phase=0、当天晴且前一天雨或雷雨、满足既有本地特产及其他门槛。史诗/传说沿用 phase 0–2/0–1；每 300 块的侦察周期及冷却维持，实际遇怪与驯服依旧由独立随机源决定。天气影响作物和牲畜的产量、生存与水分（见下文）；季节只通过天气概率作用，不额外新增作物播种季限制。

### 作物参数

每种作物的基础成熟区块 = 设计成熟天数 × 900，再按原气候系数（0.8/1.0/1.5，禁止为 0）计算，所有值由合约 `crops` 和 `duration` 返回。作物标签与昼夜区间参与生长结算。天气和照料结算后再处理幸运收获。详见[条件天赋](../ver-002/TALENTS.md)。真实农学受品种、气候、栽培方式影响，以下为以现实周期量级为参考选择的游戏值；多年生作物参考代表性首收期而非生物学保证，冰晶花为幻想作物。小麦 110 天参考春小麦约 98–126 天的品种范围。

| ID | 作物 | 基础游戏天数 | 基础区块 | 平原 / 海岸 / 高地（区块，—禁止） |
|---|---|---:|---:|---|
| 0 | 小麦 Wheat | 110 | 99,000 | 79,200 / 99,000 / 148,500 |
| 1 | 胡萝卜 Carrot | 65 | 58,500 | 46,800 / 87,750 / 58,500 |
| 2 | 土豆 Potato | 90 | 81,000 | 81,000 / 121,500 / 64,800 |
| 3 | 番茄 Tomato | 100 | 90,000 | 72,000 / 90,000 / 135,000 |
| 4 | 玉米 Corn | 80 | 72,000 | 57,600 / 72,000 / 108,000 |
| 5 | 南瓜 Pumpkin | 100 | 90,000 | 90,000 / 135,000 / 72,000 |
| 6 | 草莓 Strawberry | 120 | 108,000 | 108,000 / 108,000 / 86,400 |
| 7 | 甘蔗 Sugarcane | 360 | 324,000 | 324,000 / 259,200 / — |
| 8 | 香蕉 Banana | 360 | 324,000 | 486,000 / 259,200 / — |
| 9 | 菠萝 Pineapple | 480 | 432,000 | 648,000 / 345,600 / — |
| 10 | 椰子 Coconut | 1,800 | 1,620,000 | — / 1,296,000 / — |
| 11 | 咖啡 Coffee | 1,080 | 972,000 | 1,458,000 / 777,600 / — |
| 12 | 蓝莓 Blueberry | 720 | 648,000 | 648,000 / 972,000 / 518,400 |
| 13 | 蔓越莓 Cranberry | 720 | 648,000 | 972,000 / — / 518,400 |
| 14 | 冰晶花 Frostbloom | 60 | 54,000 | — / — / 43,200 |
| 15 | 四叶草 Clover | 60 | 54,000 | 43,200 / — / — |

以小麦为例，基础 99,000 刻度，平原 79,200 刻度（44 小时），海岸 99,000 刻度（55 小时），高地 148,500 刻度（82.5 小时）。这些时长按 1× 计算，未计角色、宠物和照料加成。

Reference: [Base block derivation](https://docs.base.org/base-chain/specs/protocol/consensus/derivation); [Saskatchewan 2024 grain varieties, relative maturity](https://publications.saskatchewan.ca/api/v1/products/119976/formats/146447/download); [UMN crop planning](https://extension.umn.edu/vegetable-growing-guides-farmers/crop-and-field-planning-tools-vegetable-farmers); [Coconut Development Board, pineapple maturity](https://coconutboard.gov.in/docs/icj/icj-2019-07.pdf); [UMN blueberries](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-blueberries-in-the-home-garden).

<a id="rc2-watering"></a>

### Ver. 002 RC2 候选版 · 作物照料

令 `D = ceil(baseBlocks × factor / 10)`，其中 `factor` 为对应气候的整数系数。播种时锁定 `bed.clock.duration = D`。气候不适宜且系数为 0 时无法播种。角色、宠物、首次浇水和施肥只影响生长进度与预计成熟时间，D 保持不变。以平原小麦为例，各阈值见下表。

| 自播种或上次浇水起有效缺水刻度 | 平原小麦（1×） | 规则 |
|---|---:|---|
| `ceil(D / 4)` | 19,800 · 11 小时 | 前端建议浇水 |
| `ceil(D / 2)` | 39,600 · 22 小时 | 本茬锁定减产，存活时天气调整后的期望产量乘 0.75 |
| `ceil(3 × D / 4)` | 59,400 · 33 小时 | 枯死，清理地块不发产物 |

三个阈值均从同一个起点计算，各自向上取整。播种和浇水将 `hydratedAt` 设为当前刻度。每天 06:00 先检查损伤与死亡，再处理当日降水。普通雨抵消 1,800 刻度，雷雨抵消 3,600 刻度，最多补至该清晨水分全满。晴、雪不补水。合约在玩家操作前也先结算缺水。已经发生的损伤和死亡无法撤销。首次成熟后停止计算缺水。

首次手动浇水基础增加 10% 进度，之后每次浇水只补水。同一刻度不能重复浇水。施肥不补水。已部署的 RC1 仍由 `waterDays` 确定每个品种的固定减产间隔，连续有效缺水达到两倍间隔时枯死。

### 动物照料（RC1 与 RC2 相同，1×）

鸡、奶牛、绵羊、猪、鸭、孔雀、水牛、羊驼、牦牛、驯鹿的照料间隔为现实 24 小时（43,200 块）；蜜蜂为 48 小时（86,400 块）。入栏开始饥饿计时，每次正常投喂重置。达 1 倍间隔先饥饿、影响下一次产物；达 3 倍间隔死亡（24 小时组 129,600 块；蜜蜂 259,200 块）。已入栏的空闲动物也受饥饿限制；待领取动物同样需要及时照料，不能靠推迟领取避免死亡。在库存的动物不运行牧场时钟。此前的生产周期、饲料品种数量、分栏限制保持。

### 天气生产结算（作物和牲畜共用）

| 天气 | 产出倍率（期望） | 天气死亡概率 |
|---|---:|---:|
| 晴 | 100% | 0% |
| 雨 | 120% | 0% |
| 雷雨 | 70% | 5% |
| 雪（雪地适宜，气候系数 0.8） | 120% | 0% |
| 雪（雪地非适宜） | 75% | 3% |
| 雪（森林冬季） | 60% | 8% |

缺水或饥饿在天气倍率基础上再乘 75%；严重缺水或饥饿为必死。产出必须为整数；非整数部分按固定哈希确定向上取整的机会，例：一只动物在雨天基准产出 1，期望 1.2，即有 20% 的机会得到 2 件；雷雨存活基准 0.7，可能得到 0 件。天气死亡和小数取整采用独立的固定哈希域，基于一轮生产开始时的玩家、位置、品种及区块键，属于可预测的规则结算（不是 VRF）。作物取实际首次成熟区块的天气，动物取 ready 区块的天气。用户晚领取不能改变天气抽样；动物晚领取可能因长期饥饿额外损失。死亡清空单个地块/动物位置，不发放产物，不返还死亡动物，不增加成功采收次数；其他位置不受影响。链上状态通过读取实时计算、由采收/投喂/出栏等交易结算，不需 keeper 每块写状态。

### Frontend ABI / NFT boundary

| Homestead call | Meaning |
|---|---|
| `epochBlock()`, `BLOCKS_PER_DAY()`, `BLOCKS_PER_HALF_DAY()`, `BLOCKS_PER_SEASON()`, `BLOCKS_PER_YEAR()` | Shared immutable round origin and constants. |
| `calendarAt(height)` | (dayIndex, year, dayOfYear, season, dayOfSeason, dayBlock, night, phase, minuteOfDay) |
| `currentWorld(farmId)` / `worldAt(farmId, height)` | (Calendar, Weather, clearedAfterRain); use the equipped farm ID for gameplay. Values are deterministic for past/future height. |
| `weatherWeights(climate,season)` / `weatherForDay(climate,dayIndex)` | Weather probabilities / scheduled weather. |
| `crops(cropId)` / `duration(cropId,climate)` | Authoritative base blocks, characteristics, climate-adjusted duration. |
| `waterInterval(cropId, climate)` (RC2) | Suggested watering interval in game ticks, rounded up from one quarter of the climate-adjusted cycle. |
| `waterInterval(cropId)` (RC1 only) | Fixed time to drought damage in game ticks. |
| `Wildlife.feedInterval(breedId)` | Time to hunger in game ticks. |
| inspect(player,plot) / cropOutcome(player,plot) | Includes matureAt, moisture anchor, drought flag/death and fixed actual output. Dead crops may be cleared by harvest; no payout. |
| Wildlife.animalOutcome(player,slot,position) | Last feed, hunger, resolved, weather, units, death. Death settled by feed/collect/remove; no inventory return. |
| productionResult(climate,suitability,finish,key,baseUnits,neglected) | Shared read-only weather production rules. Actual transaction callers derive all inputs from stored state. |
| `Genesis.assetTraits(collection,id)` or `collection.traits(id)` | Intrinsic attributes of one minted ERC-721 or registered ERC-1155 type. |
| `Homestead.activeEffects(player)` | Current growth, pet contribution, first watering, fertilizer and taming multiplier, all in basis points. |
| `Genesis.baseURI(collection)` / `setBaseURI(collection,uri)` | The Genesis owner controls external presentation for each collection independently. |

<a id="collections"></a>

### 六个资产系列 · Six collections

[激活、世代、配方与商城 / Activation, issuance and commerce](../ver-002/GENERATIONS.md) · [创世限量与自动铸造 / Genesis caps and delivery](../ver-002/GENERATIONS.md#draw-coverage)

| ABI key | Standard | Genesis | External metadata below that collection's BaseURI |
|---|---|---|---|
| GenesisCharacters | ERC-721 | #0–12 | decimal token ID, e.g. `0.json` |
| Houses | ERC-1155 | #0–2 | 64 lowercase hex digits plus `.json` |
| Farms | ERC-1155 | #0–2 | 64 lowercase hex digits plus `.json` |
| Wildlife | ERC-721 | 15 species, individual IDs from 1 | decimal generation and design ID, e.g. `1/5.json` |
| Farm | ERC-1155 | 54 seed, crop, livestock and product types | 64 lowercase hex digits plus `.json` |
| Items | ERC-1155 | #7000–7003 fertilizer, feed, watering can and bucket | 64 lowercase hex digits plus `.json` |

房屋和农场分别部署 `PropertyCollection`。登记占一个款式名额。[Genesis 预配置与动态天赋 · Genesis and live talents](../ver-002/TALENTS.md)适用于已铸造的资产。角色、房屋和农场的 #0 都有效。通过 `equipped` 的 `hasCharacter`、`hasHouse`、`hasFarm` 或 `SlotChanged(player,kind,occupied,id)` 判断装配。旧图集 1000–1002 和 2000–2002 是素材键。每个激活钱包三类各免费一次，不可加抽，回调时自动尝试铸造。

Each property collection starts at zero. Use kind 1 for Houses and 2 for Farms. Check slot occupancy explicitly. Approvals and listings use collection address and ID. One free request per activated wallet per Genesis category, with automatic delivery. Fixed property limits are 8/4/1 and 5/4/4. Sold-out designs are excluded and the initial 70/25/5 and 34/33/33 weights remain proportional among eligible designs.

**链上查询 · Reading bonuses**　`assetTraits` includes generation, generationLabel, typeId and the full bonuses vector. `generationOf` returns both ID and label. Only generation 1 displays Genesis. Every later label is a decimal string, including 2 and 3. Verify current ownership with `holdsGeneration`. Character designs can differ within a race. All 13 original talents are available. Read both bonuses and special, and use TalentLogic.ratesAt for the day and night rates. Race and design edits also apply to existing tokens. Pet scouting snapshots a roster and each design retains its original generation.

10,000 bps = 100%. Growth and taming include the baseline. Pet contribution is already in growth. The first watering and fertilizer fields describe base progress credits after modifiers, subject to plot eligibility. For example, a 2,000 bps relative bonus increases first watering from 10% to 12%. A 2,500 bps pet adds 25% to growth. Void raises that contribution to 27.5%.

**展示文件 · Display files**　[素材库与索引 / Metadata catalog](../../nft/ver-002) · [中文白皮书](../../docs/MECHANICS.zh-CN.md#onchain-traits) · [English](../../docs/MECHANICS.en.md#onchain-traits)

The Genesis owner sets an HTTPS or IPFS directory ending in `/` for one linked collection. Clearing it restores on-chain Base64 JSON. `setImageURI` supplies optional artwork for that fallback. External JSON is display-only. A missing file can interrupt display until repaired or cleared. No player input, URI, JSON or indexer participates in growth, weather, taming or settlement. Before enabling a new generation, publish the additional files and keep existing paths available.

To compare all 92 Genesis files against a new isolated Anvil deployment, run from `contracts/ver-002` after the normal build. Set `BLOCKSHIRE_ART` to `repo` for this checkout or to an external legacy art directory. To export into a **new** directory, also set `BLOCKSHIRE_NFT_OUT` to its path. This local command never updates a public chain or publishes files.

```sh
BLOCKSHIRE_ART=repo node --test --test-name-pattern='^NFT catalog' scripts/rounds.test.mjs
```

New checks: `contracts/ver-002/test/world/WorldClock.t.sol` covers exact calendar boundaries, season/weather exclusions, shared deterministic weather, invalid farm IDs, and display metadata isolation. Crop tests use real new durations and local block jumps. Legacy isolated ledger/ownership tests use a named deterministic weather fixture; the new ProductionWeather tests use actual regional weather and a specifically dry fixture for irreversible drought.  `Bestiary.t.sol` and `Mythic.t.sol` cover real rain-to-clear gating and preserve the existing RNG for scouting.


### Deployment bootstrap

Genesis creates AttributeRegistry and obtains GameEngine and Seed through the round factory. The factory uses a fixed SeedFactory to keep creation code within the EVM limits. Verify Genesis.seed() and Seed.issuer() in both directions. [Tavern settlement](../ver-002/GENERATIONS.md#tavern) runs inside that Seed contract without a separate privileged minter or extra deployment step. Before deploying Homestead, the Genesis owner must call `Seed.plan().prepare(config)` and `Genesis.finalizeGenesis(digest)`. See [configuration and live talents](../ver-002/TALENTS.md). Homestead receives (admin, seed, treasury, genesis) and obtains two inventories from the factory. Wildlife creates Workshop. Bind the homestead, wildlife and relay before opening admission. Browser and CLI use 17 public transactions (18 locally including a wrapper). Steps 5 and 6 submit and confirm the Genesis plan. After Marketplace, transaction 13 creates MintController, TalentBook, the store, reserve, triggers and five recipe vaults. Transaction 14 calls bindEconomy once, 15 funds VRF, 16–17 enable the two mock stablecoins. Recovery can start after ten receipts. Ver. 001 keeps its archived 11 transactions, ABI, active pointer and game link.

</details>
