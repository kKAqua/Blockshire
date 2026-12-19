# BlockShire · Ver. 002 NFT metadata

[中文白皮书](../../docs/MECHANICS.zh-CN.md#onchain-traits) · [English white paper](../../docs/MECHANICS.en.md#onchain-traits) · [图鉴索引 / Index](index.json) · [原画 / Art](../../frontend/ARTWORK.md) · [合约与重建说明 / Contracts and rebuild](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/QA-002.md#collections)

**后台建议配置**　[dashboard.json](presets/dashboard.json) 按相对路径保存 6 份房屋与农场展示文件，对应[后台建议初值](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.dashboard.json)。使用这套初值时，将 files 中的 6 项覆盖到原始文件的发布副本，其余 86 项沿用原值。核对 genesisDigest 与本轮定稿摘要。天赋调整后应按最新版本重新导出。该文件包不能直接作为 BaseURI。

**Dashboard preset.** [dashboard.json](presets/dashboard.json) contains six house and farm display documents keyed by relative path. For a round using the [suggested starting values](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.dashboard.json), verify the digest and apply those files to a publishing copy of the original 92. Keep the other 86 unchanged. Export again after talent edits. Publish the resulting directories separately.

这里保留的是[示例配置](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.example.json)的展示快照。管理者按种族或款式调参后，读取最新 `traits(id).bonuses` 和 `traits(id).special`，用 [withTalents](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/scripts/talents.mjs) 更新展示字段并重新发布。单一 Effect 只概括第一项。多天赋文件同时列出各非零效果的基点。角色立绘、外观组件与动作保留。见[白皮书示例](../../docs/MECHANICS.zh-CN.md#talent-example)。

These files reflect the starting example. After a race or design edit, refresh both bonuses and special and republish the affected directories. Multiple effects have individual basis-point fields. Studio artwork and motion stay intact.

13 位角色均使用[原定天赋](../../docs/MECHANICS.zh-CN.md#s31)。种子与收获物的 `Crop tags` 对应定稿的作物标签。

**本轮已生成 92 份展示文件。** 每个系列有独立目录，支持分别发布和切换 BaseURI。下表的名称对应新轮次部署清单的地址键。这里没有使用 Ver. 001 的合约地址，也没有发布到 IPFS 或更改线上配置。

Each collection has a separate directory. The names below match the Ver. 002 deployment keys. These files are ready for review. No live BaseURI or IPFS publication is implied.

| Collection | 标准 / Standard | 文件数 / Files | 相对路径规则 / Path from collection root | 示例 / Example |
|---|---|---:|---|---|
| [GenesisCharacters](metadata/GenesisCharacters/) | ERC-721 | 13 | 十进制 ID / Decimal ID | [Aqua #0](metadata/GenesisCharacters/0.json) |
| [Houses](metadata/Houses/) | ERC-1155 | 3 | 64 位小写十六进制 ID / 64 lowercase hex digits | [小木屋 / Cottage #0](metadata/Houses/0000000000000000000000000000000000000000000000000000000000000000.json) |
| [Farms](metadata/Farms/) | ERC-1155 | 3 | 64 位小写十六进制 ID / 64 lowercase hex digits | [平原 / Plains #0](metadata/Farms/0000000000000000000000000000000000000000000000000000000000000000.json) |
| [Wildlife](metadata/Wildlife/) | ERC-721 | 15 | 世代号 / 款式 ID · Generation / design ID | [大地幼龙 / Gaia Dragon M005](metadata/Wildlife/1/5.json) |
| [Farm](metadata/Farm/) | ERC-1155 | 54 | 64 位小写十六进制 ID / 64 lowercase hex digits | [小麦种子 / Wheat seed #3000](metadata/Farm/0000000000000000000000000000000000000000000000000000000000000bb8.json) |
| [Items](metadata/Items/) | ERC-1155 | 4 | 64 位小写十六进制 ID / 64 lowercase hex digits | [肥料 / Fertilizer #7000](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b58.json) |

所有文件以 `.json` 结尾。房屋和农场的 #0、#1、#2 分别对应试玩图集的 1000–1002 和 2000–2002。文件名以合约 ID 为准。宠物文件 `1/5.json` 对应第一代 M005。Genesis 的款式 ID 与物种号一致。两只同代同款宠物可以共享图片和加成说明，各自拥有独立的 ERC-721 ID、驯服者和持有人。

All paths end in `.json`. The preview’s art keys 1000–1002 and 2000–2002 map to #0–2 in Houses and Farms respectively. A pet’s token ID identifies the individual. Generation and design ID select shared artwork and traits. Genesis design IDs match species IDs. The file `1/5.json` describes generation 1, species M005.

## 创世角色 · Genesis characters

[定稿素材 · Artwork](characters/genesis/) · [角色属性表](../../docs/MECHANICS.zh-CN.md#s08) · [Trait tables](../../docs/MECHANICS.en.md#s08)

13 份角色 JSON 保留游戏数值，加入 Studio 外观、组件编号、背景色和定稿版本。角色图片、动作图和动画参数固定引用索引中的 `characterArtRevision`。重新导出合约数据时保留这些字段，仅按合约核对游戏加成。

Each character file combines the saved appearance with its Ver. 002 gameplay attributes. Pin portraits, sprite sheets and motion files to `characterArtRevision`. Keep the Studio fields when regenerating contract data. The other collections keep their existing art revisions.

## 生产物资和道具 · Farm and Items

**RC2 候选**　种子 #3000–3015 的供水容量是基础周期四分之一向上取整，每刻消耗 1 单位。玩家应以各地形的浇水、减产和枯死刻度为准。合约从播种时锁定的气候周期计算这三个阈值。请将本目录与[线上 RC1 图鉴](https://github.com/kKAqua/Blockshire/tree/9b3cbed2a5ae27576eb689862fb283529b928cc0/nft/ver-002/)分开使用。

RC2 seed capacity is a reference value before climate adjustment. Use the climate-specific thresholds for planted crops. The current testnet retains its RC1 metadata.

可装配的农场地产仍使用 `Farms`。生产物资 `Farm` 和道具 `Items` 各自设置 BaseURI。目录与合约地址须一一对应。用 `traits(id)` 和 `mintRoute(id)` 核验固有属性与发行路径，实时余量另读 [Workshop](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/INVENTORY.md)。工具的领取记录和装水状态不会写入公共 JSON。

`Farms` holds land. Use separate BaseURIs for `Farm` and `Items`. The display fields mirror the issuance route, water capacity and rate, crafting inputs or tool cost and charges. Read live wallet state directly from the contracts.

| ID | Genesis | 每份配方或装水效果 / Recipe or fill |
|---|---|---|
| [7000](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b58.json) | 肥料 / Fertilizer | 鸡蛋 ×2 或牛奶 ×1 / 2 eggs or 1 milk |
| [7001](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b59.json) | 饲料 / Feed | 小麦 ×2 或玉米 ×1 / 2 wheat or 1 corn |
| [7002](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b5a.json) | 水壶 / Watering can | 10% → 3 格 / plots |
| [7003](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b5b.json) | 水桶 / Bucket | 20% → 1 槽 / trough |

[水井和配方](../../docs/MECHANICS.zh-CN.md#well) · [Crafting and water](../../docs/MECHANICS.en.md#genesis-inventory) · [饲料 / Feed](icons/7001.png) · [水桶 / Bucket](icons/7003.png)

## 加成与条件 · Effects and conditions

`Generation ID` 是链上世代号的数值镜像。`Generation` 在 1 时显示 `Genesis`，其余使用十进制字符串，如 `2`、`3`。`Design ID` 使用十进制字符串。世代身份由 `Genesis.generationOf` 读取，权益判断结合 `holdsGeneration` 核对当前持有人。详见[世代和首铸](../../docs/MECHANICS.zh-CN.md#generation)。

`Generation ID` mirrors the on-chain number. `Generation` is `Genesis` for 1 and a decimal string thereafter. `Design ID` is a decimal string. For identity and eligibility, read [generation and ownership](../../docs/MECHANICS.en.md#generation) on-chain.

`Effect`、`Bonus (bps)` 和 `Condition` 分别给出效果、基点数与生效条件。10,000 基点等于 100%。未配置任何加成的款式显示 None 与 0。农场由气候影响适种和适养范围，种子与动物文件另列分区周期。

| 示例 / Example | JSON | 生效方式 / Application |
|---|---|---|
| [Aqua](metadata/GenesisCharacters/0.json) | Growth · 500 | 装配后生长速度 +5% / +5% growth while equipped |
| [Elowen](metadata/GenesisCharacters/1.json) | First watering · 2,000 | 首次浇水进度 10% → 12% / Relative increase to first watering |
| [Kael](metadata/GenesisCharacters/2.json) | Tropical growth · 1,500 | 热带作物生长 +15% / Tropical crops |
| [Luna](metadata/GenesisCharacters/3.json) | Lucky harvest · 500 | 存活且有产量时有 5% 概率多收一份 / One extra unit on a successful roll |
| [Orion](metadata/GenesisCharacters/4.json) | Encounter · 1,000 | 遭遇率 20% → 22% / Relative encounter bonus |
| [Nyx](metadata/GenesisCharacters/5.json) | Night growth · 1,500 | 夜间区块生长 +15% / Night blocks only |
| [Flint](metadata/GenesisCharacters/6.json) | Fertilizing · 2,000 | 施肥进度 20% → 24% / Relative increase to fertilizer credit |
| [Marina](metadata/GenesisCharacters/7.json) | Coastal growth · 1,200 | 仅在海岸生效 / +12% growth on the Coast |
| [Fenrir](metadata/GenesisCharacters/8.json) | Taming · 1,500 | 驯服机会 5% → 5.75% / Relative increase to taming chance |
| [Flora](metadata/GenesisCharacters/9.json) | Flower growth · 2,000 | 花卉生长 +20% / Flower crops |
| [Zero](metadata/GenesisCharacters/10.json) | Wear reduction · 2,000 | 水具损耗 −20% / Tool wear reduced |
| [Yuki](metadata/GenesisCharacters/11.json) | Cold growth · 1,500 | 寒带作物生长 +15% / Cold crops |
| [Void](metadata/GenesisCharacters/12.json) | Pet amplifier · 1,000 | 对宠物合计加成再增 10% / +10% relative to the combined pet contribution |
| [Gaia Dragon](metadata/Wildlife/1/5.json) | Growth · 2,500 | 持有时生长速度 +25% / +25% growth while held |

**结算与展示分离。** 通过本轮的 `Genesis.assetTraits(collection,id)` 或系列的 `traits(id)` 查询固有属性，基础组合效果用 `Homestead.activeEffects(player)` 查询。七项条件效果用 `TalentLogic.activeAt` 查询，昼夜速度用 `ratesAt` 查询。外部 JSON 损坏、离线或显示错误都不会改变合约结算。钱包展示仍可能受影响。

Use `traits(id)` for the individual asset and combine `activeEffects(player)` with `TalentLogic.activeAt` for the current loadout. Read `ratesAt` for day and night crop rates. The displayed numbers are intrinsic. Growth already includes the pet contribution. Gameplay uses on-chain records even if a file is missing or modified.

## 后续发布 · Publishing a collection later

1. 使用[导出脚本](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/scripts/nft-catalog.mjs)和本地合约对照 Genesis 文件。素材图片固定引用已核对的 Git 提交。新增世代时按 `traits(id).bonuses` 和 `traits(id).special` 列出全部非零加成及生效条件，再补齐新文件，并保留已发行资产的旧路径。
2. 发布需要更新的目录。以 IPFS 为例，若发布整个 `metadata` 目录，房屋根路径为 `ipfs://<CID>/Houses/`。若单独发布 `Houses` 内的文件，根路径为 `ipfs://<CID>/`。末尾保留斜杠。
3. 由对应轮次的 Genesis 所有者调用 `setBaseURI(collection, uri)`。先读取 `baseURI(collection)` 保留旧值，再核对链、轮次、合约地址与文件内容。更新后抽查 `tokenURI(id)` 或 `uri(id)`，并与链上属性对照。
4. 清空该系列的 BaseURI 即恢复合约直接生成的 JSON。外部文件不可用时需要修复路径或手动清空。钱包和市场可能缓存旧展示。

Verify Genesis data against a local deployment, publish the intended directory, then have the Genesis owner set its trailing-slash IPFS or HTTPS prefix. For later releases, include each nonzero modifier from `traits(id).bonuses` and its condition. Retain all previously issued paths. Save the prior value and check sample reads after each update. An empty prefix restores on-chain JSON. Wallets may cache the previous display.
