# Genesis 生产与道具 · Farm and Items

[中文白皮书](../../docs/MECHANICS.zh-CN.md#genesis-inventory) · [White paper](../../docs/MECHANICS.en.md#genesis-inventory) · [Workshop](src/Workshop.sol) · [Rules](src/FarmRules.sol) · [Tests](test/Workshop.t.sol)

[Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md)

此处为尚未部署的 RC2 [配置示例](config/genesis.example.json)。[线上 RC1](../../deployments/84532/qa-002/) 保留原有作物计时规则。本轮生效值来自管理员确认的 GenesisPlan，查询 `Homestead.crops`、`Wildlife.breeds` 和 `traits(id)`。物资及工具的发行路径独立于天赋。

These values describe the RC2 candidate. The live RC1 deployment retains its original crop timers. Read the confirmed plan for a specific round. Talent edits do not change production recipes or inventory issuance.

## 地址与来源 · Addresses and issuance

`Farms` 是装配的农场地产。生产物资用 `Farm`，消耗品和工具用 `Items`。两个 ERC-1155 地址、余额、市场授权和 BaseURI 相互独立。部署清单中的 `Workshop` 来自 `Wildlife.workshop()`。旧轮次保留原清单。

| Collection | ID | 玩家发行路径 / Player action | `mintRoute(id)` |
|---|---|---|---|
| Farm | 3000–3015 | 买种子 / Homestead.buy | 0 |
| Farm | 4000–4015 | 收获 / Homestead.harvest | 1 |
| Farm | 5000–5010 | 购买或活体出栏 / Wildlife purchase or live return | 2 |
| Farm | 6000–6010 | 领取畜产品 / Wildlife collection | 3 |
| Items | 7000, 7001 | 合成 / Workshop.craft | 4 |
| Items | 7002, 7003 | 首次免费领取或付费铸造 / Workshop.claimTool or Workshop.buyTool | 5 |
| Items | ≥7004 | 已登记的后续世代 / Registered later designs via MintController | 6 |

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

激活后即可领取或购买工具。参与生产需激活并装配角色、房屋和农场。每份合成任选一种输入，调用 `recipe(input)` 查询输出编号和用量，调用 `craft(input)` 销毁输入并发行一份。交易失败时原料、道具、水和状态一起回滚。

| Items ID | Input ID × units | How to use |
|---|---|---|
| 7000 肥料 / Fertilizer | 6000 × 2 eggs or 6001 × 1 milk | `home.fertilize(plot)` once per planting. Credit 20% of target progress, 24% with Flint, capped at maturity. |
| 7001 饲料 / Feed | 4000 × 2 wheat or 4004 × 1 corn | `wildlife.feedAcceleratedAt(pen,position)` spends base food and one feed, duration = ceil(0.8 × climate-adjusted game ticks). |
| 7002 水壶 / Watering can | One free claim per activated wallet, additional units for SEED | `drawWater(7002)` spends 10% of the well. Use `home.water(plot)` or `home.waterPlots(plots)` for up to three uses per fill. |
| 7003 水桶 / Bucket | One free claim per activated wallet, additional units for SEED | `drawWater(7003)` spends 20% of the well. Use `fillTrough(pen)` to top up one non-full trough. |

Regular `feedAnimalAt` spends only the base food. Acceleration is chosen when feeding, once per animal cycle. Hunger deadlines stay unchanged. The first manual watering adds 10% progress or 12% with Elowen. Later watering restores moisture. A batch with an invalid plot, duplicate plot or insufficient charges reverts entirely.

## 领取与补购 · Claims and purchases

运行 `npm run admin:build` 和 `npm run admin:serve` 后，打开 [玩家任务板](http://127.0.0.1:18766/player.html)。连接浏览器钱包并选择可信的本轮 `manifest.json`。在 Workshop 区域免费领取或补购工具。首次补购如果授权不足，先授权单件价格，再单独确认购买。

The [player board](admin/player.html) ships with the admin build. Open `player.html` on the same server, connect a browser wallet and select your trusted round manifest. The board checks the network and deployed contracts before enabling transactions. It accepts Base Sepolia or local Anvil. You can accept daily jobs, track progress and deliver completed jobs here. Water crops in the game to advance a watering streak.

每个已激活钱包可分别免费领取一只水壶和一只水桶。购买、收礼、转出、交付或损坏都不会改变 `claimed(player,id)`。领取、付费铸造和合成默认由 NPC 2 受理。指定其他 NPC 时调用 `claimToolAt(npcId,id)`、`buyToolAt(npcId,id,maxPayment,version)` 或 `craftAt(npcId,input)`。NPC 必须启用并开放对应类别的购买或合成服务。当前没有水壶或水桶合成配方。

Each activated player can call `claimTool` once per tool type, even if they already own a purchased or gifted tool. For a replacement, read the bound store’s quote, approve the Workshop to spend SEED and call `buyTool`. Each purchase mints one fresh unit. The SEED goes directly to the store’s buyback pool. A changed price version or a cost above the maximum reverts.

Free claims and purchases need issuance enabled. Purchases and crafting need commerce enabled. The default NPC is 2. Use `claimToolAt`, `buyToolAt` or `craftAt` with the NPC ID as the first argument to select another provider. The NPC must offer the requested category and action. Tool crafting has no active recipe.

```js
const id = 7002n
const [, , price] = await store.quote(await home.items(), id)
await (await seed.connect(playerSigner).approve(await workshop.getAddress(), price.sale)).wait()
await (await workshop.connect(playerSigner).buyTool(id, price.sale, price.version)).wait()
```

## 耐久与转让 · Wear and transfers

每件工具有 100 点耐久。浇一格或补一槽通常消耗 1 点，Zero 的默认天赋使消耗降为 0.8 点。取水不扣耐久。最后一次有效操作会正常完成，即使剩余耐久不足 1 次，也会销毁该件工具并清空余水。下一件需重新取水。没有免费维修。作物标签可查 `GenesisPlan.cropTags(crop)`。详见[条件天赋](TALENTS.md)。

同款 ERC-1155 道具按取得顺序使用、转出，损耗随每件道具转移。查询 `Workshop.wear(player,id)` 可得当前工具的累计损耗，除以 10,000 即为点数。批量转让前可结合余额和 `Items.toolWear(player,id,index)` 逐件检查，序号从 0 开始。增加损耗会使原二级市场挂单失效。

Each tool starts with 1,000,000 durability units. A successful watering or trough refill spends 10,000 at the standard rate. The action that reaches the limit succeeds and emits `ToolBroken`. Only that unit burns. The next tool retains its own condition and starts empty.

Transfers take the oldest units first and append them after the recipient’s existing units. Read `Workshop.wear(player,id)` for the active tool or `Items.toolWear(player,id,index)` for each unit in transfer order, starting at zero. Added wear invalidates the previous marketplace listing. Incoming gifts preserve an active fill. An outgoing transfer or burn clears the sender’s remaining water. The store’s `burnHeld` burns the newest units so a buyback leaves prior stock intact.

## 水量 · Water accounting

RC2 种子 NFT 上的 `waterCapacity` 为未计气候的建议间隔，`waterPerBlock` 为 1。实际周期按播种时的气候锁定。平原小麦种子的参考值为 24,750 刻度，平原地块实际建议间隔为 19,800 刻度。详见[作物照料](../../docs/MECHANICS.zh-CN.md#watering)。

- 每个钱包初始满井 43,200 单位，每个游戏刻恢复 1，上限 43,200。正常速度下约 24 小时回满。游戏时间由 `Homestead.gameTick()` 提供。换房不重置。每个钱包每类工具同时保存一份装水状态，余量用完后才能再打水。水量不随 NFT 流转。
- `wellLevel(player)`, `claimed(player,id)` and `usesLeft(player,id)` expose live state. Each pen (0, 1, 2) has its own initially empty trough. `trough(player,pen)` returns current level and aggregate drain. Empty pens do not drain. Occupied positions draw water even while idle. Changes settle the prior rate first.
- `traits(id)` returns `waterCapacity` and `waterPerBlock` for seeds and livestock. RC2 seeds show a reference capacity of `ceil(baseBlocks / 4)` before climate adjustment and a rate of 1 per game tick. Use `Homestead.waterInterval(crop, climate)` for the suggested interval and `inspect` for the planted duration D. The [crop clock](src/Homestead.sol) applies damage at `ceil(D / 2)` effective dry ticks and death at `ceil(3 × D / 4)`. Rain credits reduce accumulated dryness. Livestock rates are unchanged. Tool fields are `wellCostBps` and `usesPerFill`.
- 水槽满量 1,036,800。每只动物每个游戏刻耗水量按 #5000–5010 顺序为 3、8、5、6、4、2、4、9、5、8、6。投喂前按本轮实际所需游戏刻数 × 同品种满栏 3 只的速率检查，避免中途补栏使已开始的生产缺水。实际按当前在栏位置数累计消耗。水不足时先补水再投喂，不会单因缺水增加死亡判定。
- All rates are in the contracts. [Catalog files](../../nft/ver-002) mirror them for display. Read current plot and livestock states from `inspect`, `animalAt` and `animalOutcome` at the same block as the water balances.

## 本地复核 · Local verification

Run `forge test --match-path test/Workshop.t.sol`, `forge test --match-path test/ToolDurability.t.sol` and `forge build --sizes`. The [local round](ROUNDS.md) prepares wheat, chickens and eggs with actual transactions. The [catalog test](scripts/rounds.test.mjs) checks the collection and game readers against the generated JSON.
