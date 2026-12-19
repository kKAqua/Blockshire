# Ver. 003 RC5 · 生产物资与工具 / Farm and Items

[中文白皮书](../../docs/ver-003/README.md) · [English](../../docs/ver-003/MECHANICS.en.md) · [农牧经济表](../../docs/ver-003/ECONOMY.zh-CN.md) · [工坊](src/Workshop.sol) · [条件天赋](TALENTS.md) · [管理台](admin/README.md)

本页列出 [RC5 开局默认值](config/genesis.dashboard.json)。运行中的世界以同一区块读取的链上参数和已锁定的生产条件为准。管理员调整参数的生效时点见[白皮书](../../docs/ver-003/README.md#balance)。[素材库](../../nft/ver-003/)中的展示数据不会随链上参数自动更新。

Prices and rates below are RC5 defaults. Read current costs from the deployed contracts and check existing crops and livestock for their locked terms.

## 地址与来源 · Addresses and issuance

`Farms` 是装配的农场地产。生产物资用 `Farm`，消耗品和工具用 `Items`。两个 ERC-1155 地址、余额、市场授权和 BaseURI 相互独立。部署清单中的 `Workshop` 来自 `Wildlife.workshop()`。旧轮次保留原清单。

| Collection | ID | 玩家发行路径 / Player action | `mintRoute(id)` |
|---|---|---|---|
| Farm | 3000–3015 | 买种子 / Homestead.buy | 0 |
| Farm | 4000–4015 | 收获 / Homestead.harvest | 1 |
| Farm | 5000–5010 | 购买或活体出栏 / Wildlife purchase or live return | 2 |
| Farm | 6000–6010 | 领取畜产品 / Wildlife collection | 3 |
| Items | 7000, 7001 | 合成 / Workshop.craft | 4 |
| Items | 7002–7006 | 首次免费领取或付费铸造 / Workshop.claimTool or Workshop.buyTool | 5 |
| Items | ≥7007 | 已登记的后续世代 / Registered later designs via MintController | 6 |

Only the linked Homestead can call [Inventory.issue](src/GenesisAssets.sol). The collection checks the route against the ID and emits `IssuedBy`. For route 5, the Workshop emits `ToolClaimed` for a free claim or `ToolPurchased` for a paid mint. Administrators can mint Genesis inventory into the bound official store through `MintController.mintStock` using route 7 (`OfficialStock`). Listing or reselling existing stock creates no supply. Equipment, characters and pets keep their [separate rules](GENERATIONS.md).

管理员可通过 `mintStock` 将创世物资和道具发行到本轮绑定的官方商店，发行事件的路径为 7。此操作不会占用玩家的免费领取次数。上架和转售已有库存不会增发。

`issued(id)` 是累计发行量，含存活动物出栏时归还的数量。销毁不回退累计数。两个系列分别用 `genesisDesignsMinted()` 和 `genesisMints()` 读取创世已发行款数、累计数量。自定义道具的登记、后代发行另查 AttributeRegistry。按款式堆叠的资产在播种、入栏时扣除，独立状态保存在钱包的地块或围栏位置。枯死或死亡不会退回资产。

```js
const farm = await home.farmGoods()
const items = await home.items()
const station = await wildlife.workshop()
const wheat = await genesis.assetTraits(farm, 3000)
const bucket = await genesis.assetTraits(items, 7003)
const [water, perTick] = await workshop.trough(player, 0)
```

## 合成与使用 · Craft and use

激活后即可领取或购买工具。参与生产需激活并装配角色、房屋和农场。每份合成任选一种输入，调用 `recipe(input)` 查询输出编号和用量，调用 `craftAtCost(npcId,input,expectedAmount)` 核对用量，销毁输入并发行一份。交易失败时原料、道具、水和状态一起回滚。

| Items ID | 默认获得方式、补购价 | 使用与默认耐久 |
| --- | --- | --- |
| 7000 肥料 / Fertilizer | 2 个鸡蛋或 1 份牛奶 | `home.fertilize(plot)`，每茬限一次，基础进度 +20% |
| 7001 饲料 / Feed | 2 份小麦或 1 份玉米 | `wildlife.feedAcceleratedAt(pen,position)`，仍需基础食物，当轮生产时间缩短 20% |
| 7002 水壶 / Watering can | 免费首领，补购 20 SEED | 100 点，`home.water(plot)` 或 `home.waterPlots(plots)` 每格扣 1 点，每格耗水 1–3 份 |
| 7003 水桶 / Bucket | 免费首领，补购 20 SEED | 100 点，`fillTrough(pen)` 补满一栏，扣 1 点 |
| 7004 锄头 / Hoe | 免费首领，补购 120 SEED | 100 点，依次开拓第 2–9 块田，分别扣 5、10、15、20、25、30、40、55 点 |
| 7005 锤子 / Hammer | 免费首领，补购 80 SEED | 1 点，开一栏消耗一把，每栏 3 个位置 |
| 7006 镰刀 / Sickle | 免费首领，补购 20 SEED | 100 点，`home.harvest(plot)` 收获或清理死株每格扣 1 点，清理死株无产出 |

开局 1 块田、0 个牧栏。开拓进度与地址绑定。先读 `unlockedPlots(player)` 或 `unlockedPens(player)`，其返回值即下一次解锁的零基索引。达到 9 块田或 3 个牧栏后停止。用 `expansionCost(pen,index)` 同时查询 SEED 与耐久报价，再调用 `unlockChecked(pen,index,expectedCost,expectedWear)`。开第二块田初始需 550 SEED 和 5 点锄头耐久。单次操作的费用和磨损一同结算，失败一起回滚。逐级成本见[解锁与供水](../../docs/ver-003/ECONOMY.zh-CN.md#解锁与供水)。

Ordinary feeding spends only the base food. Accelerated feed shortens production without extending the hunger deadline. A dead animal still occupies its position. Use [Wildlife](src/Wildlife.sol) to read the disposal fee and clear that position.

## 领取与补购 · Claims and purchases

已绑定合约的[玩家客户端](../../frontend/ver-003/)通过同源部署记录连接钱包。到市场加工铺领取或补购，到水井打水，再回到农田或牧栏使用。Editor 试玩独立运行，不会在链上发放 NFT。

每个已激活钱包对五种工具各有一次免费领取机会。购买、收礼、转出、交付或损坏都不会改变 `claimed(player,id)`。领取、付费铸造和合成默认由 NPC 2 受理。指定其他 NPC 时调用 `claimToolAt(npcId,id)`、`buyToolAt(npcId,id,maxPayment,version)` 或 `craftAt(npcId,input)`。NPC 必须启用并开放对应类别的购买或合成服务。当前没有工具合成配方。

Each activated player can call `claimTool` once per tool type, even if they already own a purchased or gifted tool. For a replacement, read the bound store’s quote, approve the Workshop to spend SEED and call `buyTool`. Each purchase mints one fresh unit. The SEED goes directly to the store’s buyback pool. A changed price version or a cost above the maximum reverts.

Free claims and purchases need issuance enabled. Purchases and crafting need commerce enabled. The default NPC is 2. Use `claimToolAt`, `buyToolAt` or `craftAt` with the NPC ID as the first argument to select another provider. The NPC must offer the requested category and action. Tool crafting has no active recipe.

```js
const id = 7002n
const [, , price] = await store.quote(await home.items(), id)
await (await seed.connect(playerSigner).approve(await workshop.getAddress(), price.sale)).wait()
await (await workshop.connect(playerSigner).buyTool(id, price.sale, price.version)).wait()
```

## 耐久与转让 · Wear and transfers

同款工具按取得顺序使用和转出，磨损跟随每件 NFT。用 `Workshop.wear(player,id)` 查当前工具，用 `Items.toolWear(player,id,index)` 按零基顺序逐件检查。**水壶、水桶的存储值除以 10,000 得耐久点数。锄头、锤子、镰刀直接按点数读取。** 当前上限见 `TalentLogic.durability(id)`，浇水、补槽和收割的消耗见 `FarmBalance.actionWear(id)`。

默认每浇一格或补一栏消耗 1 点，Zero 的减损作用于水壶和水桶，默认降至 0.8 点。打水不扣耐久。耗尽后该件工具销毁。已装的水不会转给接收者。开拓所需耐久可以跨同款工具结算，合计不足会回滚。

Tool wear follows each NFT in transfer order. Watering cans and buckets use 10,000 raw units per point. Hoes, hammers and sickles use whole points. Outgoing transfers clear the sender’s fill. Wear changes invalidate existing marketplace listings.

## 水量 · Water accounting

- 水井初始满水 10,800 单位，默认 10,800 游戏刻回满，10× 时约 36 分钟。调用 `drawWater(id)` 按缺口补水，空水壶装满 3 份用整井的 1%，空水桶装满一次用 1.5%。`wellLevel(player)` 和 `usesLeft(player,id)` 分别返回当前井水和工具余量。
- 作物按播种时当地周期锁定用水规则。默认连续干旱达到周期的 25% 提醒、50% 减产、75% 枯死。雨天和雷雨天自动补水，不消耗耐久，不触发首次手浇的 10% 基础进度奖励。后续手浇只补水。按品种查看[作物用水](../../docs/ver-003/ECONOMY.zh-CN.md#作物用水)。
- 牧栏蓄水槽默认容量 1,036,800。雨天和雷雨天维持满水，雨停后按存活动物逐只累计耗水，无活体时每刻蒸发 8 点。死亡动物停止饮水。按品种查看[动物用水](../../docs/ver-003/ECONOMY.zh-CN.md#动物用水)。用 `trough(player,pen)` 查单栏余量和速率。

Read `inspect`, `animalAt`, `animalOutcome` and the water balances at the same block. Rain refills plots and troughs automatically. Hand watering gives its progress bonus only once per planting.

## 本地复核 · Local verification

在 [完成构建](README.md#构建与测试) 后执行。用 [Workshop](test/workshop/Workshop.t.sol)、[磨损](test/workshop/ToolDurability.t.sol)、[扩建](test/workshop/Expansion.t.sol)和[收割](test/workshop/Sickle.t.sol)核对规则。

```sh
forge test --match-path 'test/workshop/*.t.sol'
forge test --match-path 'test/ranch/*.t.sol'
node scripts/economy.mjs --check
```
