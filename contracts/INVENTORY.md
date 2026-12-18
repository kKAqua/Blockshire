# Genesis 生产与道具 · Farm and Items

[中文白皮书](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#genesis-inventory) · [White paper](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#genesis-inventory) · [Workshop](src/Workshop.sol) · [Rules](src/FarmRules.sol) · [Tests](test/Workshop.t.sol)

[Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md)

下列数值对应[示例](config/genesis.example.json)。本轮生效值来自管理员确认的 GenesisPlan，查询 `Homestead.crops`、`Wildlife.breeds` 和 `traits(id)`。物资及工具的发行路径独立于天赋。

Values below describe the sample plan. Read the confirmed plan for a specific round. Talent edits do not change production recipes or inventory issuance.

## 地址与来源 · Addresses and issuance

`Farms` 是装配的农场地产。生产物资用 `Farm`，消耗品和工具用 `Items`。两个 ERC-1155 地址、余额、市场授权和 BaseURI 相互独立。部署清单中的 `Workshop` 来自 `Wildlife.workshop()`。旧轮次保留原清单。

| Collection | Genesis ID | 唯一发行路径 / Permitted action | `mintRoute(id)` |
|---|---|---|---|
| Farm | 3000–3015 | 买种子 / Homestead.buy | 0 |
| Farm | 4000–4015 | 收获 / Homestead.harvest | 1 |
| Farm | 5000–5010 | 购买或活体出栏 / Wildlife purchase or live return | 2 |
| Farm | 6000–6010 | 领取畜产品 / Wildlife collection | 3 |
| Items | 7000, 7001 | 合成 / Workshop.craft | 4 |
| Items | 7002, 7003 | 免费领用 / Workshop.claimTool | 5 |
| Items | ≥7004 | 已登记的后续世代 / Registered later designs via MintController | 6 |

Only the linked Homestead can call [Inventory.issue](src/GenesisAssets.sol). The collection checks the route against the ID and emits `IssuedBy`. Genesis production goods and tools cannot be issued by `mintStock`. Listing or reselling existing stock creates no supply. Equipment, characters and pets keep their [separate rules](GENERATIONS.md).

`issued(id)` 是累计发行量，含存活动物出栏时归还的数量。销毁不回退累计数。两个系列分别用 `genesisDesignsMinted()` 和 `genesisMints()` 读取创世已发行款数、累计数量。自定义道具的登记、后代发行另查 AttributeRegistry。按款式堆叠的资产在播种、入栏时扣除，独立状态保存在钱包的地块或围栏位置。枯死或死亡不会退回资产。

```js
const farm = await home.farmGoods()
const items = await home.items()
const station = await wildlife.workshop()
const wheat = await genesis.assetTraits(farm, 3000)
const bucket = await genesis.assetTraits(items, 7003)
const [water, perBlock] = await workshop.trough(player, 0)
```

## 合成与使用 · Craft and use

领取工具只需激活。参与生产需激活并装配角色、房屋和农场。每份合成任选一种输入，调用 `recipe(input)` 查询输出编号和用量，调用 `craft(input)` 销毁输入并发行一份。交易失败时原料、道具、水和状态一起回滚。

| Items ID | Input ID × units | How to use |
|---|---|---|
| 7000 肥料 / Fertilizer | 6000 × 2 eggs or 6001 × 1 milk | `home.fertilize(plot)` once per planting. Credit 20% of target progress, 24% with Flint, capped at maturity. |
| 7001 饲料 / Feed | 4000 × 2 wheat or 4004 × 1 corn | `wildlife.feedAcceleratedAt(pen,position)` spends base food and one feed, duration = ceil(0.8 × climate-adjusted blocks). |
| 7002 水壶 / Watering can | One free claim per activated wallet | `drawWater(7002)` spends 10% of the well. Use `home.water(plot)` or `home.waterPlots(plots)` for up to three uses per fill. |
| 7003 水桶 / Bucket | One free claim per activated wallet | `drawWater(7003)` spends 20% of the well. Use `fillTrough(pen)` to top up one non-full trough. |

Regular `feedAnimalAt` spends only the base food. Acceleration is chosen when feeding, once per animal cycle. Hunger deadlines stay unchanged. The first manual watering adds 10% progress or 12% with Elowen. Later watering restores moisture. A batch with an invalid plot, duplicate plot or insufficient charges reverts entirely.

## 水量 · Water accounting

- 每个钱包初始满井 43,200 单位，每块恢复 1，上限 43,200，按 2 秒一块约 24 小时。换房不重置。每个钱包每类工具同时保存一份装水状态。工具可反复使用，余量用完后才能再打水。同类工具转出或销毁会清空余量，重新取得也不恢复免费领取资格。水量不随 NFT 流转。
- `wellLevel(player)`, `claimed(player,id)` and `usesLeft(player,id)` expose live state. Each pen (0, 1, 2) has its own initially empty trough. `trough(player,pen)` returns current level and aggregate drain. Empty pens do not drain. Occupied positions draw water even while idle. Changes settle the prior rate first.
- `traits(id)` returns `waterCapacity` and `waterPerBlock` for seeds and livestock. Seed capacity is 3,628,800. Intervals of 2, 3, 4 and 7 real days correspond to 42, 28, 21 and 12 units per block. Rain, drought damage and death use the [existing crop clock](src/Homestead.sol). Tool fields are `wellCostBps` and `usesPerFill`.
- 水槽满量 1,036,800。每只动物每块耗水量按 #5000–5010 顺序为 3、8、5、6、4、2、4、9、5、8、6。投喂前按本轮实际所需区块 × 同品种满栏 3 只的速率检查，避免中途补栏使已开始的生产缺水。实际按当前在栏位置数累计消耗。水不足时先补水再投喂，不会单因缺水增加死亡判定。
- All rates are in the contracts. [Catalog files](https://github.com/kKAqua/Blockshire/tree/master/art/qa-002/nft) mirror them for display. Read current plot and livestock states from `inspect`, `animalAt` and `animalOutcome` at the same block as the water balances.

## 本地复核 · Local verification

Run `forge test --match-path test/Workshop.t.sol` and `forge build --sizes`. The [local round](ROUNDS.md) prepares wheat, chickens and eggs with actual transactions. The [catalog test](scripts/rounds.test.mjs) checks the collection and game readers against the generated JSON.


### 工具维护与作物标签

水壶浇一格或水桶补一槽消耗 1 点耐久，Zero 默认消耗 0.8 点。每个钱包按工具 ID 独立记录 100 点。查看 `Workshop.wear(player,id)`，除以 10,000 得到已消耗的点数。持有工具时可调用 `serviceTool(id)` 免费维护。取水量与使用次数保持不变。作物标签由 `GenesisPlan.cropTags(crop)` 给出。详见[条件天赋](TALENTS.md)。
