# Ver. 005 · NFT 元数据

本目录为 005 源码候选。合约尚未部署，页面未发布，宠物图片任务未启用。部署时使用新轮次和新地址，Ver. 004 的存档及合约不变。

## 合约标准与个体身份

本版本使用锁文件中的 OpenZeppelin Contracts 5.4.0。SEED 继承 `ERC20`。角色、房屋、农场、宠物及独立动物继承 `ERC721`，其中房屋和农场通过 `ERC721Enumerable` 继承。农牧物品、工具、服装及家具继承 `ERC1155`。所有 ERC-721 使用 OpenZeppelin 的 `IERC4906` 事件。新增代币合约须沿用对应的 OpenZeppelin 基类并加入[标准测试](../../contracts/ver-005/test/assets/OpenZeppelin.t.sol)。测试以实际合约类型检查继承关系，再检查接口、转账授权和接收失败时的回滚。

角色、房屋、农场、宠物和活体动物以链 ID、集合合约地址和完整 token ID 共同标识。即使名称、款式、默认图和其他属性相同，每件的链上 JSON 也包含独立的 `token_id` 和 `Token ID` 属性。二者使用十进制字符串，保留所有有效位。`Token ID` 位于属性首行，个体属性中移除 `Design ID`，房屋和农场同时移除数字 `Variant`。静态模板仍可用于索引规则和 Studio 定稿图。跨集合或跨轮次保存索引时必须保留合约地址。

房屋和农场各自从 0 按成功铸造顺序编号，跨款式和世代连续。以合集地址和 Token ID 查个体，按同一区块的 `designOf(id)` 取款式，按 `serialOf(id) + 1` 核对同款序号。依次铸造平原、海岸、平原，农场 #0 和 #2 的 `Climate` 都是 `Plains`，共用封面，分别生成 JSON。图鉴和装配按每枚 Token ID 展示，不补零，未铸造或尚未核实的卡片不显示编号。Dashboard 按个体编号查找。可选发布服务按同一区块的 `tokenURI` 逐字核对房屋和农场的 JSON，链上状态有变化时须重新读取。宠物以捕获或铸造时分配的完整 ID 区分。参见[编号测试](../../contracts/ver-005/test/assets/PropertyIds.t.sol)与[个体隔离测试](../../contracts/ver-005/test/assets/TokenIdentity.t.sol)。

## 安装链上角色图包

在新轮次开放抽卡之前完成以下步骤。角色只需同一份图包，每次装扮不会追加图片数据。

1. 在仓库根目录执行 `node scripts/ver-005/build-portrait.mjs atlas.hex`。脚本用组装后的玩家端和 Studio 生成原生像素层，检查 SHA-256 并对比造型。输出为带 `0x` 前缀的十六进制文件，已有同名文件时停止。此步无需 RPC、钱包或交易。
2. 在新轮次查询 `WishingPool.wardrobe()`，确认与角色集合已绑定的衣柜一致。通过衣柜的 `portraits()` 读取渲染器地址，检查其 `ATLAS()` 和 `ready()`。本版图包共 32,534 字节，SHA-256 为 `0xcff4e0a6faa70cd49c18783505d94899cadfe4865a44e522af825ef76cebdb97`。核对的是原始字节的摘要，不能直接对十六进制文本求摘要。
3. 由 Genesis 所有者在该衣柜调用一次 `installPortraits(bytes)`，传入文件中的字节值。安装交易需要网络 Gas。只接受固定摘要对应的图包，安装后不可覆盖。核对 `Installed` 事件及 `portraits().ready() == true`。Base Sepolia 和 Base 的已绑定衣柜在图包未安装时会拒绝新角色铸造。未关联衣柜或图包未就绪不能当作已通过角色图片验收。
4. 通过角色集合的 `tokenURI(id)` 读取 JSON，解码其中的 `image`。角色图包、当前造型和 SVG 生成逻辑都在链上。浏览器可离线解码已返回的 SVG。角色图不需要 PNG 下载、外部资源、GitHub Actions 或图片服务器。部署图包与玩家换装分开计费。玩家普通换装支付单笔交易的网络 Gas，费用不含 SEED，无第二笔图片更新交易。普通 RPC 只读查询不向玩家收取链上 Gas。

角色外观由 `Apparel.look(id)` 提供。首次发放和后续手动配装更新同一份记录。首发 13 位角色共用 11 款服装和 5 种头饰，并允许空槽。除 Zero #10 外，支持 11 种发型、24 位 RGB 发色和 8 种瞳色。Zero 保留 005 Studio 的 32 × 42 机巧族骨架，服装、头饰可更换，其余三项固定，图形与 004 的旧版 40 × 58 素材不同。图包存放右向半身像所需的像素层，合约按遮挡关系合成 1024 × 1024 SVG。同一造型返回相同的图像。单独改名或转让不改变图片。穿戴和脱下均以最后一次成功保存为准。

<a id="catalog"></a>
## 同一轮次追加设计

本地联调可在完整仓库根目录执行 `node scripts/ver-005/package-tools.mjs <新目录>`，使用锁定依赖与 Foundry 构建隔离的 Dashboard、NFT Studio 和 Editor 试玩站点。此命令不发布 Pages，不生成线上轮次清单。

1. **核对地址。** 从已核验的本轮房屋合约取得 `furniture()`。家具和服装合约的 `catalog()` 必须相同，目录的 `game()` 必须等于本轮 Genesis。属性注册表通过本轮已绑定的 `WishingPool.designBase()` 读取新骨架和 Farm 款式模板，这是一项只读查询，不触发许愿。用 `count(kind)`、`idAt(kind,index)` 和 `item(kind,id)` 逐项读取，编号可不连续。首发服饰、发型和瞳色已经在表内，空的增量数据表示直接使用基础图层。
2. **制作草稿。** 在 NFT Studio 或 Editor 打开「设计目录」。同源工具的草稿保存在本机，可导出 JSON 跨设备导入。画布为 32 × 42，单层最多 16 组换色、512 处像素修改和 16 种新增颜色。使用透明底可直接绘制新轮廓。静态封面导出为 1024 × 1024 PNG。核对侧身头像、正背面、动作、遮挡和商品封面。角色款式本身引用骨架，骨架的像素单独登记。
3. **准备静态文件。** 选择「导出款式模板 JSON」，与同编号的 PNG 一同维护。领养券可另导出共图的活体模板。请将登记用设计文件与公开 JSON 分开。衣服、头饰和家具的独立商品图使用 `nft/{Apparel|Furniture}/images/{商品编号}.png`。房屋、农场地产使用 `Houses`、`Farms` 目录和款式号。其他物品使用 `Farm`、`Items` 目录和类型号。编号使用十进制。把定稿图和设计模板放入[统一设计库](../../nft/README.md)，模板使用 `nft/<合集>/metadata/<十进制编号>.json`。发布并确认文件可用后再开售。角色的链上 SVG 无需此文件。宠物仍按完整个体号生成，后续设计在原物种和个体配色上应用已登记的像素。
4. **登记和发行。** Dashboard 打开「设计目录」，本轮所有者核对后调用 `register(kind,id,base,name,pixels)`。名称限 1–48 个可打印 ASCII 字符，不能有首尾空格、双引号、反斜杠或尖括号。核对交易回执、`Registered` 和读回的全部字段。编号不可重用或改写。登记只增加定义，不增发、改造旧角色或自动上架。服装、头饰、家具沿用商店配置与管理员发放。角色、房屋、农场、宠物及 Items 要先登记设计，再在 NFT 管理里按原有世代、数量与发行流程启用。核对原生注册返回的编号、物种、种族或气候。直接调用原生接口时也应保持一致。
5. **验收老角色。** 记录角色编号、合约地址和 `Apparel.revision`。登记不应改变它们。取得新款，衣柜保存后核对 `look`、`worn`、`MetadataUpdate`、解码后的 `tokenURI` 和交付清单。旧款恢复可用。核对锁定期间保存回滚、过户带走已穿物品。参考[服饰测试](../../contracts/ver-005/test/assets/ExtendedWear.t.sol)和[其他集合测试](../../contracts/ver-005/test/assets/DesignEditions.t.sol)。

| kind | 新款编号 | 模板规则 |
| --- | --- | --- |
| 1、2 | 服装 12–100，头饰 6–255 | 服装模板 1–11，头饰模板 1–5。头饰商品编号加 100 |
| 3、4 | 发型 12–255，瞳色 9–255 | 分别取首发 1–11 和 1–8，无独立商品 |
| 5 | 家具 65–255 | 1–64，商品编号加 1000 |
| 6、9 | 角色、宠物使用 `(generation << 32) + design`，世代从 2 开始，两段均为 uint32 | 角色用已知骨架。宠物款式从 1 开始，模板为物种 1–15。大整数以十进制字符串保存 |
| 7、8 | 房屋、农场地产款式从 3 开始 | 户型 0–2，农场模板为气候编号减 1 |
| 10、12 | Farm 款式共用 8000–65535 | 10 用种子、作物或畜产品，12 用 5000–5010 领养券。同一编号只能属于一类。背包调用 `exchangeDesign` 等量换入或换回，入栏时转入实际领养券 |
| 11 | Items 7007–65535 | 7000–7006 的外观模板。新款需按 `nextItem()` 原生登记 |
| 13 | 骨架 13–255 | 继承 0–12 之一。机巧族保留原限制 |

## 九个集合的读取与图片来源

对 ERC-721 调用 `tokenURI(完整编号)`，对 ERC-1155 调用 `uri(类型编号)`。所有集合的返回值都以 `data:application/json;base64,` 开头。把逗号后的 Base64 还原为 UTF-8 JSON 后，既可查看属性，也可取得 `image`。角色的 `image` 是 `data:image/svg+xml;base64,` 加完整 SVG 的 Base64，其他已配置图片的资产使用本项目 GitHub Pages 下的 HTTPS PNG 地址。读取时不经过专用 JSON 服务。角色与农场的解码示例见[白皮书](../MECHANICS.zh-CN.md#v005-metadata)。

首发和追加款的常规 PNG 目录统一为 `https://kkaqua.github.io/Blockshire/nft/<合集>/images/`。原 004 网址保持兼容。季节、地块、室内布局和钱包地址不参与静态封面选择。后续世代需核实各自素材，不按编号猜测封面。

| 集合 | 图片或目录 | 读取规则 |
| --- | --- | --- |
| 角色 | 内嵌 SVG | 13 个创世骨架 0–12，按当前造型合成 |
| 房屋、农场地产 | `Houses`、`Farms` | 款式 0–2。不同序号可使用同一张图 |
| 宠物 | `https://kkaqua.github.io/Blockshire/nft/Wildlife/tokens/84532/<Wildlife合约小写地址>/images/{完整十进制 token ID}.png` | 每只宠物一张图，按物种、毛色和闪光变异绘制 |
| 农牧物品 | `Farm` | 3000–3015、4000–4015、5000–5010、6000–6010、6100 |
| 工具、肥料与饲料 | `Items` | 7000–7006 |
| 活体动物 | `Farm` | 5000 加品种序号，继承对应领养券图片。11 种动物分别按完整个体编号读取状态 |
| 服装、头饰 | `Apparel` | 1–11、101–105 |
| 家具 | `Furniture` | 1001–1064 已定稿。1065–1255 在登记后方可上架或发放。未登记时原有的兼容路径不代表真实供应 |

## 宠物 PNG 的生成与发布

[发布脚本](../../scripts/ver-005/publish-pet-images.mjs)和 [GitHub Actions 模板](../../scripts/ver-005/ver-005-pet-images.yml.example)只生成静态图片。模板默认不运行。已铸造宠物的属性和预期图片地址可以先从合约读到。文件需等区块最终确认、任务排队和 Pages 发布完成，首次访问有可能返回 404。图片缺失不改变所有权、天赋或装备状态，玩家无需再签名。

1. 核实新轮次、网络和地址后，再在默认分支 `master` 单独启用模板，目标为 `.github/workflows/ver-005-pet-images.yml`。设置仓库变量 `BS005_GENESIS`、`BS005_WILDLIFE`、`BS005_HABITAT`。保持 `BS005_PET_IMAGES` 未设置，先手动以 `dry_run=true` 核对结果。只需仓库自动提供的工作流令牌，无需玩家或管理员私钥。
2. 核对通过后将 `BS005_PET_IMAGES` 设为 `enabled` 开放写入。模板计划每 10 分钟运行一次，每批最多 64 个编号，兼顾最新铸造、漏图和轮换检查。手动指定起始编号可核查或修补连续 64 个编号。计划频率不保证图片在 10 分钟内上线。
3. 任务在同一个 Base Sepolia 最终确认区块核验合约关系、持有状态、物种及个体记录、链上 JSON 和图片路径，最后复核区块哈希。只把变更的 PNG 提交到 `gh-pages` 的 `nft/Wildlife/tokens/84532/<Wildlife合约小写地址>/images/`，再请求 Pages 构建。工作流需要 `contents: write` 和 `pages: write`。不要在工作流、网页或聊天中提交钱包私钥或个人访问令牌。
4. 物种 1–15 按 Studio 原画、个体 RGB 毛色和 Shimmer 标记绘制。后续世代复用已知物种的原画。新物种需管理员准备并指定本项目 PNG，不能用别的物种代替。任务尊重明确覆盖的图址并跳过已销毁的编号。天赋变化、装配和转让无需重绘。外部平台缓存可能在 Pages 已发布后仍保留旧图。

## 九个集合的 GitHub 备份

[备份脚本](../../scripts/ver-005/backup-nfts.mjs)与 [GitHub Actions 模板](../../scripts/ver-005/ver-005-nft-backup.yml.example)独立于宠物图片发布任务。当前未上线、未执行真实链上备份。备份内容和 Git 历史公开，无需玩家签名、钱包私钥或链上写入。备份不改 `tokenURI`、`uri`、游戏属性或外部平台展示。

1. **先核对轮次。** 在默认分支 `master` 将模板配置为 `.github/workflows/ver-005-nft-backup.yml`。设置 `BS005_GENESIS`、`BS005_WILDLIFE`、`BS005_HABITAT` 和十进制 `BS005_DEPLOY_BLOCK`。起始块用本轮 Genesis 部署区块，不能从之后的区块开始，否则会漏掉铸造记录。
2. **先试运行再写入。** 保持 `BS005_NFT_BACKUP` 未设置，手动运行 `dry_run=true`。核对链 ID 84532、合约关联、扫描范围和缺图清单。通过后设置 `BS005_NFT_BACKUP=enabled`，由工作流令牌向 `gh-pages` 写入。每 30 分钟计划运行一次，分批扫描变更并轮查已有记录。每批以同一 `finalized` 区块读取元数据并复核区块哈希。索引中的 `through` 是日志扫描进度，每项文件的实际快照区块另记。一次运行不保证覆盖所有资产或每次中间变化。
3. **定位文件。** 轮次根目录为 `nft/backups/84532/<Genesis合约小写地址>/`。根目录下的 `index.json` 映射集合名、合约地址、区块、状态及文件 SHA-256。每个集合按完整十进制编号保存 `<collection>/metadata/<ID>.json` 和 `<collection>/images/<ID>.png`。JSON 使用链上解码原文，不改写 `image`。角色另存 `GenesisCharacters/images/<ID>.svg` 原图并生成 1024 × 1024 PNG。其他 PNG 从同一份 `gh-pages` 工作副本校验后直接复制。
4. **核对覆盖范围。** ERC-721 跟踪 `GenesisCharacters`、`Houses`、`Farms`、`Wildlife`、`Livestock` 的实际个体。ERC-1155 从 142 种首发类型开始（Farm 55、Items 7、Apparel 16、Furniture 64），另按链上目录增量核对后续类型和 Items 原生登记。目录定义保存到 `catalog/<kind>/<id>.json`，包括没有独立代币的发型、瞳色和骨架。备份不向正式目录写入定义。
5. **识别缺口与恢复。** `queued` 表示待处理，`complete` 表示已取得配套文件。缺图时记为 `waiting`，已有完整副本就保留上一套 JSON 与图片，没有完整副本时先保存 JSON。后续轮查可补图。确认销毁后标记 `burned`，留存已有文件供追溯。找回历史版本时，从 `gh-pages` 的同一提交取回索引、JSON 和对应图片，逐项核对 SHA-256、集合地址、编号和快照区块。确认当前链上图址仍适用后，才可另行恢复静态原图。角色图可从链上重新生成。历史文件不会使 NFT 复活、修改所有权或自动回滚合约。

## 游戏内变更

005 的ERC-721 `tokenURI(id)` 和 ERC-1155 `uri(id)` 返回 `data:application/json;base64,…`。读取时从当前链上状态构造 JSON，无需另开交易、上传副本或逐次设置图片。下列交互在同一笔交易中同时修改游戏状态并通知相应集合。交易回滚时，这些改动和事件也会回滚。

| 操作 | 哪个集合更新 | 核对的字段 |
| --- | --- | --- |
| 装备、切换、卸下、转让、改名、保存造型或更换衣物 | 角色 | 当前装备、曾装备、名字、剩余改名次数、外观、随行服装和头饰、出售锁定和截止时间 |
| 装备、撤下或转让农场，绑定、替换或撤下房屋 | 房屋、农场 | 当前装备、对应农场或房屋的完整 token ID。切换视角不改变绑定 |
| 领取、保存整套布置、收纳后保存、锁定或转让 | 房屋 | 布局版本、已摆放总数、逐款编号与件数、有无床、出售锁定和截止时间 |
| 开地、开畜栏、修复通路、解锁自动喂食器 | 农场 | 开放地块和畜栏数、路线状态、自动喂食器数 |
| 水槽补水、畜栏变动、自动喂食器存入和退回饲料 | 农场 | 分栏列出上次记录的水量和时刻、已结算的剩余餐数 |
| 播种、浇水、施肥、收获、清理枯萎作物 | 农场 | 农场版本、占用地块、累计收获，以及每块地的作物编号、播种时刻、上次补水时刻、浇水和施肥标记、剩余收获次数。当前是否需要补水通过游戏接口计算 |
| 宠物装备、卸下、随转让解除配属，或调整装备上限 | 宠物 | 当前装备状态、所在农场编号。0 号农场有效 |
| 动物手动喂食、收获产品、收回背包、重新入栏 | 独立动物 | 最近进食、生产完成时刻、照料阶段、畜栏和位置。背包中的位置均为 0 |
| 变更天赋、宠物生成及饲喂规则 | 对应的 ERC-721 合集 | 同类 NFT 的天赋与品种属性 |
| 变更种子再生、寿命、蓄水、耐久度、工具补充或对应设计规则 | 农牧物品或工具 | ERC-1155 类型属性及 `URI` 事件中的完整 JSON URI |

地块编号从 1 开始，最多 9 块，作物 ID 为 4000 加上品种编号。仅列出已占用的地块，直接按完整农场 token ID 读取存储的田地数据。即使同一地址选中了另一处农场，仍能读到原农场的地块。服装、家具及农牧物品的 ERC-1155 类型可以由多人持有。个人剩余数量、磨损和饲料库存不写入共享类型，穿搭和家具布置显示在角色及房屋上。每个畜栏的记录使用农场完整编号，水量和余粮为最近的存储快照。查看天气和自然消耗后的预计剩余量请使用 `trough` 和 `feedStock`。

ERC-721 的显示数据改变时，通过对应 NFT 地址发出 `MetadataUpdate`。一次变更多件时可发出 `BatchMetadataUpdate`。查询相应交易的回执区块或之后的区块，即可读到新值。时间推进、天气和自动喂食的计算可能在没有新交易时改变读取结果，链上无法定时自行发出事件。BaseScan 与市场的缓存更新由各自的索引器决定。

<a id="sale-checks"></a>
## 随售内容和交付核对

本节仅适用于 Ver. 005 新合约。[中文白皮书](../MECHANICS.zh-CN.md#v005-sale-contents)与[英文白皮书](../MECHANICS.en.md#v005-sale-contents)说明玩家操作和费用。开发源码尚未部署。

1. **在组装副本核对。** 运行 `node scripts/ver-005/check.mjs`。装修、衣柜、试玩、Studio 和 Dashboard 的共用代码在临时目录中适配，保留 004 原有行为。核对 `Furniture` 构造时创建的 `DesignCatalog`、`StudioPortrait` 与 `SaleZone`。先绑定本轮许愿池、衣柜和家具，再通过原有的 `Apparel.installPortraits` 安装图包。渲染器只接受本轮关联衣柜经家具合约转发的安装请求。
2. **校验保存。** 对完整房屋编号读取 `Furniture.layout(id)`。位 31 恒为 1，每件家具占用一份库存。直接请求 `arrange` 时即使该位为 0，合约也会设置。对角色读取 `Apparel.look(id)`，两个绑定值分别等于服装和头饰编号是否非零。用户不能单独调整标记。解码房屋 JSON，检查 `Bound Furniture`、`Bed` 和按款合并的属性，例如 `Included #1001 Hearth bed`。核对角色的 `Included Outfit`、`Included Headwear` 与 `Apparel.portrait(id)`。转让后的头像与售前一致。旧版本号、库存不足、接收方拒收都应回滚。
3. **核对单张封面。** 解码 `tokenURI(id)`，确认房屋与角色均只用 `image`，不含 `animation_url`，默认不生成 `external_url`。如已配置集合参考链接，核对其地址仍指向原配置。移走家具并保存后，房屋 PNG 地址不变，属性中清单应更新。角色头像取已保存造型的链上 SVG。组装时无需复制或部署额外的买家页面。
4. **锁定。** 先读取 `saleDigest(id)`，以同一摘要调用 `lockSale(id, expectedDigest, until)`。截止时间为 Unix 秒，满足 `block.timestamp < until <= block.timestamp + 30 days`。只有持有人可锁，空清单、旧摘要或未到期的锁均拒绝。核对 `saleLock(id)`，已到期或已过户返回两个零值。保存和锁定均使游戏市场旧挂单失效，锁定不会清除外部订单。链上区块时间决定有效性。
5. **外部接入。** 需要强制核对的兼容 Seaport 1.6 单件 ERC-721 卖单应使用 `FULL_RESTRICTED`，指定本轮 `Furniture.saleZone()`，将非零 `saleDigest(id)` 作为签名订单的 `zoneHash`。截止时间不能晚于锁到期时间。成交前核对本轮集合、卖家、有效锁、编号和交付摘要，成交后重新读取所有者和交付摘要。摘要覆盖链 ID、附属合约、完整编号及完整布局或造型。测试直接调用两个回调，未接通 OpenSea。普通外部订单不会自动采用此校验。使用原生游戏市场时，买入检查订单版本，任何正常转让还会验证有效锁并自动移交物品。

## 管理员权限与上线核对

- **图片覆盖。** 仅 Genesis 所有者可通过 `setImageURI(collection,id,uri)` 为房屋、农场、宠物、农牧物品和工具指定本项目 PNG。传入空字符串恢复默认图。非空值须以 `https://kkaqua.github.io/Blockshire/` 开头、以小写 `.png` 结尾，最长 512 字节，不含查询参数、片段或路径跳转。角色不允许外部图片覆盖。服装、家具、活体动物没有独立覆盖入口。更换领养券图片会通知对应动物集合。图片覆盖由管理员签名并支付网络 Gas，不会改变游戏属性。
- **外链字段。** 原有六个集合的 `setBaseURI` 只设置 `external_url` 的可选目录。即使该字段带有文件名，元数据依然从合约直接读取。旧的 `setMetadataBaseURI` 拒绝非空值，空值仅用于兼容旧客户端，不会切换读取方式。
- **构建核对。** 在仓库根目录执行 `node scripts/ver-005/check.mjs`，核对 Studio 像素、合约返回的完整图片数据、事件、身份隔离与字节码。合约测试与生产部署分开执行。测试本身不会向链上提交交易。
- **回执核对。** 在 005 Dashboard 选择集合和完整编号，单件或批量核对区块、返回值和解码后的图片。对已确认的交易，读取回执区块或更新状态。读取失败时先核实回执再重试查询，不重复签名。GitHub Pages 不可用时，其他资产的 PNG 可能暂时无法加载，链上 JSON 与角色图不受影响。元数据和图片可公开读取。RPC 节点可以看到查询的集合和编号，加载外部 PNG 的客户端或索引器还会向 Pages 请求该图片。
- **外部显示核对。** [OpenSea 支持链上 JSON](https://docs.opensea.io/docs/metadata-storage)，可[将 SVG 缓存为 PNG](https://docs.opensea.io/docs/media-and-traits)，并列出了[刷新事件](https://docs.opensea.io/docs/updating-metadata)。OpenSea [已停止支持测试网](https://support.opensea.io/en/articles/11833955-farewell-testnets)。Base Sepolia 的合约回读和浏览器预览不代表已通过 OpenSea 或 MetaMask 实际展示验收。外部平台各自控制缓存，无法由游戏强制即时更新。

[定稿图与权限测试](../../contracts/ver-005/test/assets/StudioMetadata.t.sol) · [农场、角色及房屋测试](../../contracts/ver-005/test/assets/InteractionMetadata.t.sol) · [宠物与牲畜测试](../../contracts/ver-005/test/assets/RanchInteractionMetadata.t.sol) · [封面规则](../../contracts/ver-005/src/StudioArt.sol) · [事件与设置](../../contracts/ver-005/src/Metadata.sol)
