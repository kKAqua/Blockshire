# BlockShire · NFT 素材与元数据

所有款式以 **合集和十进制设计编号** 定位。新款与首发共用目录，游戏升级无需搬图。设计库在 `master` 上维护，Pages 发布副本由脚本生成。

| 内容 | 合集 | 首批款数 | 定稿图 | 设计模板 |
| --- | --- | ---: | --- | --- |
| 角色 | [GenesisCharacters](GenesisCharacters/) | 13 | [PNG](GenesisCharacters/images/) | [JSON](GenesisCharacters/metadata/) |
| 房屋 | [Houses](Houses/) | 3 | [PNG](Houses/images/) | [JSON](Houses/metadata/) |
| 农场地产 | [Farms](Farms/) | 3 | [PNG](Farms/images/) | [JSON](Farms/metadata/) |
| 宠物物种 | [Wildlife](Wildlife/) | 15 | [PNG](Wildlife/images/) | [JSON](Wildlife/metadata/) |
| 活体动物品种 | [Livestock](Livestock/) | 11 | [复用领养券](Farm/images/) | [JSON](Livestock/metadata/) |
| 农牧物资与领养券 | [Farm](Farm/) | 55 | [PNG](Farm/images/) | [JSON](Farm/metadata/) |
| 工具、肥料与饲料 | [Items](Items/) | 7 | [PNG](Items/images/) | [JSON](Items/metadata/) |
| 服装与头饰 | [Apparel](Apparel/) | 16 | [PNG](Apparel/images/) | [JSON](Apparel/metadata/) |
| 家具 | [Furniture](Furniture/) | 64 | [PNG](Furniture/images/) | [JSON](Furniture/metadata/) |

例如家具 #1001 的 [PNG](Furniture/images/1001.png) 和 [JSON](Furniture/metadata/1001.json) 使用相同文件名。首批共 187 份模板、176 张图片。11 种活体动物沿用 Farm #5000–5010 的领养券图。角色模板为定稿样式，链上穿戴以角色当前的 `tokenURI` 为准。

## 增加款式

1. 在相应合集的 `images/` 和 `metadata/` 分别加入 `<编号>.png` 和 `<编号>.json`。保留原始大小写。款式编号不可重用，已发布图不覆盖。家具使用商品号，例如第 65 款为 1065。头饰使用 100 加槽位号。编号过大时使用十进制字符串，避免 JavaScript 舍入。
2. 以同类 JSON 为模板。确认 `name`、`description`、`attributes`，并以字符串写入 `Collection`、`Design ID` 和 `Standard`。图片地址统一使用 `https://kkaqua.github.io/Blockshire/nft/<合集>/images/<编号>.png`。活体动物新模板填写字符串属性 `Voucher ID`，指向 Farm 下的对应领养券。
3. 执行 `node scripts/nft-library.mjs` 和 `node --test scripts/nft-library.test.mjs`。向独立站点目录输出时执行 `node scripts/nft-library.mjs <site>`。仅发布通过检查的模板、对应图片和自动生成的 [索引](https://kkaqua.github.io/Blockshire/nft/index.json)。索引含文件相对路径和 SHA-256，已发行宠物的图片和链上备份不在静态发布范围内。
4. 发布后检查公开文件，再由本轮管理员按合约规则登记、配置与发放。提交文件不会更改链上状态。个体数据按链 ID、合约地址和完整编号区分。切勿将个体存档写回设计模板。

## 历史兼容

已部署的旧网址、固定提交、CID 和复现历史构建所需的文件继续保留。004 的外部合约目录仍使用原始十六进制 URL。后续定稿统一写入上表，不新增按游戏版本划分的素材目录。

| 目录 | 内容 |
| --- | --- |
| [ver-001/](ver-001/) | 早期角色、房屋、74 份元数据、15 份宠物物种模板及 CAR 导出器 |
| [ver-002/](ver-002/) | [92 条索引](ver-002/index.json)、[展示 JSON](ver-002/metadata/)、[卡面](ver-002/estate/)、[道具图标](ver-002/icons/) 与[后台预设](ver-002/presets/) |
| [ver-002/characters/](ver-002/characters/) | 13 位 Genesis 角色的四向图、动画图集、动作参数与[逐个下载](ver-002/characters/genesis/) |
| [components/](components/) | 本地工作室读取的组件注册表、固定种族与动画时序 |
| [shared/](shared/) | 共用的[物品图标](shared/items/)与[宠物图像](shared/pets/) |

## 创世角色组件

[组件目录](ver-002/characters/genesis/components.json)列出 82 个组件及其在 [v29 完整素材包](ver-002/characters/genesis/Genesis-Components-v29.zip)中的路径。编辑时请保留组件 ID、槽位、朝向和动作时序。组件注册表只包含工作室校验所需的字段。角色的导出与版本差异见[定稿记录](ver-002/characters/genesis/README.md)。

## 元数据约定

Ver. 002 创世目录包含 13 名角色、3 款房屋、3 款农场、54 种生产物资、4 种道具和 15 种野生动物。野生动物使用物种编号，具体宠物的 token ID 由链上铸造产生。合约版本、合集和编号共同标识资产。

索引中的 `path` 相对于 [ver-002/](ver-002/)。历史图片、图集和动作字段保留原始逻辑路径，使用 [assetPath](../scripts/asset-paths.mjs) 定位本仓库文件。迁移不改写已固定的提交地址、IPFS URI 或历史 CID。更新预设时按 [Ver. 002 元数据说明](ver-002/README.md) 另行生成发布副本。

## 离线核对

```sh
node scripts/check-repository.mjs
node nft/ver-002/characters/genesis/verify.mjs
```

如需复现 Ver. 001 的原始 CID，请按 [Ver. 001 导出说明](ver-001/README.md) 生成 CAR。导出过程不需要钱包。
