# Ver. 004 RC7 · NFT 元数据与定稿图

[在线核验](https://kkaqua.github.io/Blockshire/ver-004/nft/) · [款式与来源](designs.json) · [交互验收表](INTERACTIONS.zh-CN.md) · [补写前的 BaseScan 记录](checks/before.json)

## 定稿位置

维护入口为[统一 NFT 设计库](../../README.md)。本目录保留已部署轮次的地址、原始文件名、来源、核验工具与记录。原始图片和 JSON 可从[迁移前提交](https://github.com/kKAqua/Blockshire/tree/d9d7797e3df3495bd7214809c041210922b16126/nft/ver-004/rc7)核对。下表中的图片和模板路径指向已发布的 004 兼容副本。运行下方检查可在临时目录复现，无需在源码中保存第二份。

## 数据来源

[Studio 版本](https://github.com/kKAqua/Blockshire/tree/5a544e45e3d5862e676faf2e78966b60a99c1776/toolbox)提供定稿默认图。每个文件保留设计编号、来源和导出 PNG 的 SHA-256。农场取固定的 farm-004 封面。宠物取定稿正视图。WebP 和 SVG 转换为 PNG，原始 PNG 保留字节。素材共 176 张。11 个活体品种复用对应领养券图片，分开存放描述和属性，共 187 份模板。

| 文件 | 用途 |
| --- | --- |
| images/合集/设计编号.png | Studio 定稿图。更改已公开的图应使用新路径，交由所有者单独审查 |
| metadata/合集/编号.json | 设计模板。角色用十进制，宠物用世代和设计编号，活体按品种，其他沿用 RC7 的 64 位小写十六进制命名 |
| designs.json | 9 个集合的地址、合约指纹、来源和款式映射。合约绑定在读取时重新检查 |
| chain.mjs | 同区块读取、URI 解码、外部目录与合约渲染结果比对、交易模拟和确认后回读 |
| review.mjs | 从钱包获取用户明确确认的写入，只按集合操作，支持一次原子确认或每个集合各一次确认 |
| checks/before.json | 截至首次检查时有转账记录的 39 个 Token ID。检查时间早于管理员写入，不能用于宣称写入成功 |

## RC7 目录发布

| 集合 | Genesis 接口 | 读取结果 |
| --- | --- | --- |
| Farm，55 个类型 | `setBaseURI(Farm, "https://kkaqua.github.io/Blockshire/ver-004/nft/metadata/Farm/")` | 种子、作物、领养券、畜产品和小麦啤酒 |
| Items，7 个类型 | `setBaseURI(Items, "https://kkaqua.github.io/Blockshire/ver-004/nft/metadata/Items/")` | 肥料、饲料、水壶、水桶、锄头、锤子、镰刀 |
| Houses、Farms、Wildlife | 保留合约内置渲染 | 004 外部目录按设计而非个体寻址，同款会共用文档。保持序号、开垦与宠物属性独立 |
| GenesisCharacters | 保留合约内置渲染 | 设置目录只能增加 external_url。名字、曾经装备状态、造型继续来自合约 |
| Apparel、Furniture、Livestock | 各自渲染 | 这些集合没有接入 Genesis 目录。活体动物从领养券的单图映射读取图片，无法继承券的外部 JSON |

1. 先发布 JSON 和固定默认图。每个文档保留合约返回的原始字段名、数据类型和数值，另加集合、标准和 Studio 标签。类型编号按小写十六进制补齐到 64 位，再追加 `.json`。示例见 [水壶](https://kkaqua.github.io/Blockshire/ver-004/nft/metadata/Items/0000000000000000000000000000000000000000000000000000000000001b5a.json)。
2. 打开核验页，选择「验证目录并模拟」。无需钱包。确认部署指纹、目录空值和实际文件。逐项对照同区块的标准 URI 与 `Genesis.assetTraits → GameEngine.renderURI`。验证实际 PNG 的 SHA-256 和解码。仅模拟集合所有者的两个零转账调用。
3. 所有者连接钱包、预检、核对目标和目录后签名。只设置仍为空的目录，不覆盖其他外部目录。已支持原子操作的钱包可一次确认两个集合。其他钱包逐集合处理。未知状态保留原请求，先核对活动，不自动重发。
4. 核对成功回执及 Genesis 的 `BaseURIChanged` 事件。在回执区块回读 `baseURI` 和全部 `uri(id)`，只读取匹配登记路径的 HTTPS 文件。再次核对名称、描述、图片及原始属性。随后从最新区块重新读取。BaseScan 索引须另行检查。回到内置渲染可由所有者将对应 baseURI 设置为空字符串，此页面不自动回滚。
5. GitHub Pages 保存类型快照。播种、收获、消耗等改变余额和农场状态，个人数量和工具磨损不能写入同一份 ERC-1155 类型文档。004 管理员改变耐久、种子周期等全局参数时需要同步重新发布。检测页用原始合约渲染器比对并标记差异。导出快照后执行 `node rebuild-types.mjs snapshot.json`，再运行 `node rebuild-types.mjs snapshot.json --check` 及 `node check.mjs`。确认统一库中两组模板后，用下方命令生成兼容目录。仅按原有流程发布已核对的 004 类型快照，保持基址不变。GitHub Pages 的发布与链上交易没有原子性。005 的交互同步由链上渲染和通知实现。

## 本地验证

从仓库根目录执行以下命令。站点依赖沿用同版的 `../ops/ethers.min.js` 和 `../play/rc7-batch.mjs`。测试在临时目录复现发布路径。

```sh
node nft/ver-004/rc7/check.mjs
stage=$(mktemp -d)
mkdir -p "$stage/ops"
node nft/ver-004/rc7/check.mjs "$stage/nft"
cp nft/ver-004/rc7/*.mjs nft/ver-004/rc7/designs.json "$stage/nft/"
cp frontend/web/public/ethers.min.js "$stage/ops/"
node --test "$stage/nft/"*.test.mjs
```
