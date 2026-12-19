# BlockShire · Ver. 003 NFT 素材与元数据

[95 款图鉴](index.json) · [场景和角色资源](manifest.json) · [合约配置](../../contracts/ver-003/config/genesis.example.json) · [运营后台](../../contracts/ver-003/admin/README.md)

本目录提供 Ver. 003 RC5 的默认展示快照。种子记录单格需水量，动物记录饮水速率与基础产量。[玩法参数](../../docs/ver-003/README.md#balance)以对应游戏合约为准。已发布的外部图片或 IPFS 文件不会随参数交易自动重写。链上余额、领取次数、耐久剩余和开拓进度按玩家地址查询。每个系列单独发布和核对 BaseURI。现有 Ver. 002 的合约与图片链接保留。

| Collection | 标准 / Standard | 文件数 / Files | 相对路径规则 / Path from collection root | 示例 / Example |
|---|---|---:|---|---|
| [GenesisCharacters](metadata/GenesisCharacters/) | ERC-721 | 13 | 十进制 ID / Decimal ID | [Aqua #0](metadata/GenesisCharacters/0.json) |
| [Houses](metadata/Houses/) | ERC-1155 | 3 | 64 位小写十六进制 ID / 64 lowercase hex digits | [小木屋 / Cottage #0](metadata/Houses/0000000000000000000000000000000000000000000000000000000000000000.json) |
| [Farms](metadata/Farms/) | ERC-1155 | 3 | 64 位小写十六进制 ID / 64 lowercase hex digits | [平原 / Plains #0](metadata/Farms/0000000000000000000000000000000000000000000000000000000000000000.json) |
| [Wildlife](metadata/Wildlife/) | ERC-721 | 15 | 世代号 / 款式 ID · Generation / design ID | [大地幼龙 / Gaia Dragon M005](metadata/Wildlife/1/5.json) |
| [Farm](metadata/Farm/) | ERC-1155 | 54 | 64 位小写十六进制 ID / 64 lowercase hex digits | [小麦种子 / Wheat seed #3000](metadata/Farm/0000000000000000000000000000000000000000000000000000000000000bb8.json) |
| [Items](metadata/Items/) | ERC-1155 | 7 | 64 位小写十六进制 ID / 64 lowercase hex digits | [肥料 / Fertilizer #7000](metadata/Items/0000000000000000000000000000000000000000000000000000000000001b58.json) |

房屋与农场的合约 ID 为 0、1、2，分别对应美术编号 1000–1002、2000–2002。宠物按世代和款式共享展示文件，实际 ERC-721 编号由驯服行为产生。13 位创世角色沿用 Studio 定稿立绘、组件、动作与外观属性。

## 道具图标

| 工具 | ID | 初始耐久 | 补购初价 | 用途 |
|---|---:|---:|---:|---|
| 水壶 | 7002 | 100 | 20 SEED | 每次取水消耗井水 1%，装 3 份，每格用 1 至 3 份 |
| 水桶 | 7003 | 100 | 20 SEED | 每次消耗井水 1.5%，可补满 1 个水槽 |
| [锄头](icons/7004.svg) | 7004 | 100 | 120 SEED | 逐格开拓农田，累计可用 9 格 |
| [锤子](icons/7005.svg) | 7005 | 1 | 80 SEED | 一次性解锁一栏，每栏 3 个槽位，最多 3 栏 |
| [镰刀](icons/7006.svg) | 7006 | 100 | 20 SEED | 收获或清理每格消耗 1 点，死亡作物没有产出 |

五种工具每个激活钱包均可领取一次。开拓工具不享受减损天赋。三个工具图标的 SVG 使用 32 × 32 像素网格，显示尺寸为 128 × 128。索引的 `imagePath` 由[版本路径解析器](../../scripts/asset-paths-v3.mjs)映射到仓库文件。新增图标在候选期引用工作分支，归档发布前应固定提交版本或内容地址并核对素材摘要。

## 时间与照料

- 900 游戏刻为一天，10× 时约 3 分钟。旧版字段名中的 `(blocks)` 仍表示游戏刻，具体时长以 `Game speed` 和 `Time unit` 为准。
- 16 种种子的中性气候容量为基础周期的四分之一向上取整。各地形分别显示浇水、减产、枯死刻度，以当地基础周期的四分之一、二分之一、四分之三向上取整。
- 11 种动物的每刻耗水随品种变化。自入栏或最近一次投喂起，2 个当地基础周期后饥饿，3 个周期后死亡。加速饲料不缩短照料期限。
- 死亡动物保留在原槽位，付费清理后才释放。每个品种的 `Disposal fee (SEED)` 按基础购价的 5% 向下取整，最低 2、最高 10 SEED。链上以 `Wildlife.disposalFee` 返回的代币最小单位计。授权不足时仅向 Wildlife 授权本次所需金额，再单独确认清理。
- 雨天和雷雨天自动浇水、补满蓄水槽。雨水无法恢复已经损失的产量。

## 核验与再生成

[生成器](../../contracts/ver-003/scripts/nft-catalog.mjs)通过临时本地区块链核对 NFT 属性、发行路径、气候生产周期和配方。从 `contracts/ver-003` 目录运行下列命令，需已安装依赖、Foundry 与 Node.js。

```sh
npm run build
BLOCKSHIRE_ART=repo node --test --test-name-pattern="NFT catalog mirrors" scripts/rounds.test.mjs
```

指定 `BLOCKSHIRE_NFT_OUT` 为新目录可导出完整目录与元数据。使用[后台预设](../../contracts/ver-003/config/genesis.dashboard.json)时，核对 [dashboard.json](presets/dashboard.json) 的 `genesisDigest` 后，将其中 6 份房屋和农场文件覆盖到发布副本，其余 89 项沿用初值。后续调整天赋时，请从管理后台按当前生效值重新导出并保留 Studio 外观字段。

## English

This candidate includes 95 designs across six collections. Each activated wallet can claim each of the five tools once. The hoe has 100 durability. A hammer opens one three-slot pen and breaks. A sickle starts with 100 durability. Harvesting or clearing a plot costs one point. Dead crops yield nothing. Dead animals occupy a slot until the player pays the breed’s disposal fee, rounded down to whole SEED and capped between 2 and 10 SEED. Rain and thunderstorms keep crops hydrated and troughs full. The catalog stores climate-specific care windows in game ticks, with 900 ticks per day. Use the dashboard preset only after matching the deployment digest, and refresh metadata after talent edits. The candidate does not change any deployed BaseURI.
