# NFT 元数据离线导出

在仓库根目录运行以下命令。需要 Node.js 18 或以上版本，输出目录必须尚未创建。

```sh
node art/game-v1/nft/export.mjs /tmp/blockshire-nft
```

导出器读取同一版本的 [manifest.json](../manifest.json)，校验原图的 Git 哈希。索引中的链、轮次与合约地址用于区分部署。房屋使用独立全景图，农场气候不会改变房屋 ID。

| 路径 | 内容 |
|---|---|
| `index.json` | 资产标准、合约名称、ID、图片与元数据的相对路径和 CID |
| `images/` | 原始图片，保留美术目录结构 |
| `metadata/GenesisProperties/` | ERC-1155 房屋与农场 |
| `metadata/FarmItems/` | ERC-1155 种子、作物、动物、产物与道具 |
| `metadata/GenesisCharacters/` | ERC-721 创世角色 |
| `templates/Wildlife/` | M001 至 M015 的物种模板，未分配宠物 tokenId |
| `metadata/Wildlife/` | 仅在提供已核实的宠物领取记录时生成 |
| `blockshire.car` 与 `root.cid` | 含上述索引、图片及 JSON 的 CAR v1 和其 UnixFS 目录根 CID |

ERC-1155 文件名为 64 位小写十六进制 ID，ERC-721 文件名为十进制 tokenId，均带 `.json` 后缀。索引中的 tokenId 是十进制字符串。图片和 JSON 使用 CIDv1 原始块及 SHA-256，每个文件限 1 MiB。每份元数据的 `image` 是指向实际图片内容的 `ipfs://` URI。

## 已领取的宠物

若需要生成宠物个体元数据，先从对应轮次的 Wildlife 合约核实 `Tamed` 事件、`ownerOf(tokenId)` 和 `pets(tokenId)`，排除已销毁的宠物。第三个参数为这些记录组成的 JSON 数组文件。每条记录均须提供 `tokenId`、`species`（1 至 15）、`generation`、`tamer`、`bonus`（基点）和 `born`（驯服成功的区块号）。大整数请使用十进制字符串。

```sh
node art/game-v1/nft/export.mjs /tmp/blockshire-with-pets verified-pets.json
```

工具只校验输入格式和文件内容，不访问链、不铸造、不上传、不固定文件，也不会修改现有合约的 URI。若要在其他设备上使用相同的 CID，导入生成的 CAR 并保留其根。物种模板或静态资产资料均不能证明玩家拥有该资产。
