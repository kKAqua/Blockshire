# BlockShire 更新日志

[仓库首页](README.md) · [版本归档](docs/versions.md)

## 2026-12-27 · Ver. 005 一种元数据读取方式与两种图片读取方式

- **源码候选。** 本条取代下方 005 的外部 JSON 目录与常驻解析服务方案。合约尚未部署，005 页面尚未发布，宠物图片任务尚未启用，未完成 MetaMask 或 OpenSea 的实网展示验证。Ver. 004 RC7 的合约、静态文件与存档保持原状。
- 九个 NFT 集合统一通过 ERC-721 的 `tokenURI(完整编号)` 或 ERC-1155 的 `uri(类型编号)` 直接返回链上 Base64 JSON。旧接口 `setMetadataBaseURI` 不再接受非空目录。Dashboard 核对内联 JSON 和图片，角色不能被外部图片覆盖。支持换图的其他集合仅接受项目 Pages 下的 PNG 或清空覆盖值。
- 13 位创世角色共用一次性安装的 Studio 图包。合约根据当前穿戴、发型、发色和瞳色生成内嵌 SVG。Zero #10 使用 005 机巧族骨架，保留固定面部设置。普通换装只签一笔交易，支付网络 Gas，不收 SEED。ERC-4906 事件提示外部服务刷新，实际显示仍可能延迟。
- 其他资产在 JSON 的 `image` 中提供 GitHub Pages PNG 地址。农场和房屋按款式、物品按类型、活体动物按领养券取图。宠物按完整个体编号发布 PNG，随附的 GitHub Actions 模板启用后根据已最终确认的链上记录绘制物种、毛色和闪光变异。图片发布与属性生效时间可能不同。
- 自动化核对活体动物拒绝外部 JSON 目录后仍返回原始个体数据。测试分别记录图包安装、角色 #0 换装和只读查询的执行 Gas，便于区分部署成本与玩家费用。
- [中文白皮书](docs/MECHANICS.zh-CN.md#v005-metadata) · [English whitepaper](docs/MECHANICS.en.md#v005-metadata) · [部署与核对](docs/ver-005/METADATA.zh-CN.md)

## 2026-12-27 · Ver. 005 角色配装与图片（历史方案，外部图址已由链上 SVG 取代）

- 启用标准目录并绑定衣柜后，合约统一按当前穿戴生成创世角色图片。首次发放与手动搭配共用同一规则。外观一致时复用图片，单独修改绑定不改变图址，也不会重复发放衣物。
- Dashboard 同步更新说明。衣柜的 `Discard edits` 仅撤销未保存的试穿。`Claim starter outfit` 仅适用于尚未领取初始套装的角色。保留已有衣物占用、绑定和签名规则。
- [中文白皮书](docs/MECHANICS.zh-CN.md#v005-nft-sync)和[英文白皮书](docs/MECHANICS.en.md#v005-nft-sync)同步更新。仅更新 005 开发源码，未发布页面或部署合约，004 不变。

## 2026-12-27 · Ver. 005 NPC 委托额度与接单提示

- Ver. 005 开发版在新轮绑定货币政策时将全服和每钱包日限设为 78 / 72 SEED，保留管理员调额及锁款规则。尚未发布页面或部署合约，不影响 Ver. 004。
- Tasks 与 NPC 对话显示可用额、预留和差额，在引导玩家前核对新单。已接委托交付、到期和 UTC 重置规则不变。Dashboard 保留自定义额度，Editor 提供示例。
- 已核对新沙盒 78 / 72 与共享农牧快照隔离。测试分别检查预设和修改后的已发、预留数据，工具间不传递钱包额度或用量。开发版尚未部署。
- [中文白皮书](docs/MECHANICS.zh-CN.md#v005-quest-budget) · [English](docs/MECHANICS.en.md#v005-quest-budget)

## 2026-12-27 · Ver. 005 九个集合的动态元数据与换装（历史方案，外部目录已取消）

- 九个集合统一支持按集合登记固定目录及恢复内联。外部 JSON 逐区块核对链上原文。ERC-721 按完整编号，ERC-1155 按类型，个人余额和磨损单独读取。合约沿用 OpenZeppelin Contracts 5.4.0。
- 13 位创世角色按可见造型、15 种创世宠物按毛色与闪光变异生成并复用 Studio PNG。普通换装只签一次，不收 SEED。验证了固定地址下浇水后农场版本、地块浇水标记和补水时刻的读取，封面保持不变。
- 玩家端在普通刷新和交易后读取时检查区块，防止落后节点覆盖新状态。同步失败只重试读取。钱包和市场仍可能缓存旧记录。
- 005 Dashboard 增加单件与批量核对，校验集合合约地址及区块哈希，按同一区块比对公开 JSON 与链上原文并解码图片，启用目录或修改固定目录中的单件图片后，自动回读不早于交易回执区块的结果，支持异常项重新生成和复核。
- [中文白皮书](docs/MECHANICS.zh-CN.md#v005-nft-sync)和[英文白皮书](docs/MECHANICS.en.md#v005-nft-sync)同步。活体动物增加独立十进制编号字段。复用本轮资产登记和图片读取逻辑，限制附属集合目录的设置范围。仅更新 005 开发源码，合约、解析服务和管理页面尚未部署或发布。004 不变。

## 2026-12-27 · NFT 逐件管理与固定目录

- Ver. 004 的 [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/#metadata) 增加单项与批量编辑、文件版本检查、按原路径提交和公开回读。外部文件更新无需重设同一 URI。目录或链上图片变更由管理员签名，按钱包能力原子提交或逐笔确认。已部署合约保持不变。
- Ver. 005 曾提供可选的固定 JSON 目录，未部署。其后改为[全部集合直接读取链上 JSON](docs/ver-005/METADATA.zh-CN.md)。
- [中文](docs/MECHANICS.zh-CN.md#v005-metadata) · [English](docs/MECHANICS.en.md#v005-metadata) 同步记录授权、保存顺序与缓存边界。

## 2026-12-27 · Ver. 005 社交与通信白皮书（开发中）

- [中文白皮书](docs/MECHANICS.zh-CN.md#v005-mailbox)和[英文白皮书](docs/MECHANICS.en.md#v005-mailbox)新增好友、普通邮件、链上加密信与官方反馈章节，说明跨设备同步、通信密钥恢复、两种发信间隔和公开信息。
- 版本更新须同时维护两份白皮书与本日志。新增[文档同步检查](.github/workflows/documentation-sync.yml)，核对三份文档的变更和双语版本章节锚点。
- 本次更新文档与检查流程。Ver. 005 尚未部署，Ver. 004 的线上规则保持不变。

## 2026-12-27 · Ver. 005 加密信（开发中）

- 玩家信箱和管理台新增可选的 [Sealed 加密信](docs/ver-005/SEALED.zh-CN.md)。双方登记通信公钥后可按钱包寄信和回复。标题、正文在设备上加密，链上保存密文和公开投递信息。
- Mailbox 新增 Feedback 入口，意见加密寄往当前管理员钱包。Dashboard 的「玩家反馈」单独收件，可加密回复。发件地址和反馈类型公开。
- 支持导出加密备份、在新设备恢复、轮换和撤销。每代备份独立，恢复码需要分开保存。普通邮件和好友继续通过链下服务同步。
- 独立的测试网合约需要在新一轮游戏部署后单独绑定。Ver. 004 保持原状。

## 2026-12-27 · Ver. 005 好友与普通邮件（开发中）

- 从广场资料页保存好友，或按钱包选择收件人。好友、收件箱、已发送和已读状态通过链下服务按钱包同步。
- 玩家互发、回复和管理员定向发信不创建交易。Dashboard 可按角色查找收件玩家并设置发信间隔。保留原有房屋通知。
- [社交登录与部署说明](docs/ver-005/MAILBOX.zh-CN.md)列出了服务配置、隐私边界和跨设备验证步骤。Ver. 004 不受影响。

## 2026-12-27 · Ver. 005 作物补水（开发中）

- 每茬首次手动浇水可立即加速。此后按播种时锁定的间隔开放补水。雨天和雷雨天自动补水，预计水分能维持到成熟时停用浇水按钮。
- 玩家端显示补水倒计时，签名前重新检查。合约对单格及批量执行同一规则。无效操作不消耗游戏内水量、工具耐久或劳动体力。
- Dashboard 的作物照料参数随农牧快照同步到工具箱，Editor 使用同一套比例。详见[补水规则与小麦示例](docs/ver-005/WATERING.zh-CN.md)。Ver. 004 沿用原规则。

## 2026-12-27 · Ver. 005 清醒消耗与睡眠（开发中）

- 首次装备角色后，即使不劳动，清醒时也会消耗耐力。1× 下饱腹正常时，清醒一个游戏日默认消耗 20 点。劳动单独计费。
- 满耐力也可以睡觉。睡满后保持休息，主动起床、劳动或进食会醒来。下调了四道料理的耐力恢复量。
- 玩家面板显示清醒消耗和床铺恢复速度。Dashboard、Editor 和 Studio 共用新参数。详见[规则与测试](docs/ver-005/STAMINA.zh-CN.md)。当前 Ver. 004 存档与部署不变。

## 2026-12-27 · Ver.004 RC7 一次签名部署

- 在 [Base Sepolia 部署页](https://kkaqua.github.io/Blockshire/ver-004/rc7/usdc-deploy/?v=86b23dc66629) 连接管理员钱包。核对账户和测试 ETH 预算后，只需确认一次启动交易。
- 浏览器临时账户支付 25 步执行费用。链上合约按已确认的顺序核对交易内容，最后一次绑定同时将 Genesis、Homestead、Treasury 和 RoundRandomness 的所有权交还管理员。浏览器核验地址、代码、回执及权限并尝试退回可用余额。
- 刷新或关闭后可用原浏览器、原配置文件打开同一网址恢复。完成前不要清除网站数据。记录按版本、轮次、步骤和新加坡时间命名，不含临时账户私钥。仅测试网可用，保留原有轮次。

## 2026-12-26 · Ver.004 部署中断恢复

- 第 23–25 项分开显示交易提交、回执、最终确认和核验状态。节点限流会退避重查，等待可暂停，超时后保留原记录。
- 支持按原交易哈希恢复缺失记录、核对加速交易和已最终确认的失败回执。专用恢复链接只允许继续最后一笔绑定。
- 测试网第 24 项可选在 safe 区块提前预演并绑定。默认仍等最终确认，完整记录只在第 25 项最终确认并核验后生成。基础及扩展部署包、合约地址与原进度格式保持兼容。

## 2026-12-26 · Ver.004 广场北门与商铺镜头

- 从河畔广场北门回农场时，角色走到彩旗下的通道中央就面向出口淡出，取消了原地停顿。点击木门也会走到同一处，键盘走出和按 E 交互只在通道内触发。农场出生点和广场布局保持原样。
- 酒馆、锻造工坊、鱼铺、服装店和家具店进门先展示全屋，再平滑拉近并跟随人物。上下楼保持近景，画面外的楼梯、店员和出口可通过边缘提示选择。
- 支持滚轮、双指缩放，按 0 切换全景与跟随。开启系统减少动态效果时直接进入人物视角。

## 2026-12-26 · Ver.004 一页部署与核验

- [Base Sepolia 部署页](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)统一处理 25 项操作。前 22 项保留原部署进度，后 3 项创建家具、许愿池和服装合约，再由管理员一次绑定。
- 页面核对代码、交易回执和关联地址。绑定前先模拟，最终确认后检查三处绑定。支持保存进度和下载完整记录，保留原基础清单与 ABI 格式。
- 本次发布仅更新部署工具，未代替用户发送链上交易。商品上架及玩家端发布分开处理。

## 2026-12-26 · Ver.004 家具店与服装店列表

- 商品卡按缩略图、名称和价格的实际高度排版。长名称可以换行，商品多时滚动列表，下一行不会盖住上一行。
- 选择商品和购买后保留浏览位置，切换分类时保留分类栏的横向位置。商品、价格和购买规则不变。

## 2026-12-26 · Ver.004 商店收入与换装、家具交割

- Editor 试玩中，服装、头饰和家具货款统一进入待分配收入。跨 UTC 日首次结算才按财政配置分配。公共预算或战略储备满额后，超出部分回补市场。试玩购买不再直接增加运营余额。
- 换装时仅更新变化的穿戴槽位。出售房屋时，已经保存且全数绑定的布局无需重复写入。保留初始布局、房间坐标、绑定状态检查和旧挂单失效规则。
- [部署与复核](contracts/ver-004/ROUNDS.md)新增一次性绑定前的只读核验。部署页按合约显示共享喂食槽初始价 80 SEED，并区分基础轮次和扩展步骤。发布工具箱不发起链上交易。

## 2026-12-26 · Ver.004 商铺室内与场景制作

- 酒馆、锻造工坊、服装店、家具店和河岸鱼铺接入与建筑档案相同的一楼和二楼。先进入店内，点击店员或走近按 E 才打开服务面板。点楼梯上下楼，从一楼出门返回该店门口。鱼铺沿用玩家市场，露天摊位保留原有交互。
- 工匠移到摊位前，保留蓝灯酒馆原版动态女仆，移到一楼吧台前的空地。
- [场景制作](https://kkaqua.github.io/Blockshire/editor/?version=004&scene=layout) 默认打开 Ver.004 的广场布置。可保存本机布局、试玩和导出 JSON。旧布置链接跳转到 Editor，Building Studio 保留建筑档案和全景。场景菜单直接使用游戏实景，旧图层仍可单独打开。
- 按新版布局移除一块石头。10 栋建筑和 1,054 块石板未变，场景物件共 78 件。本机草稿不影响已发布的游戏。

## 2026-12-26 · Ver.004 河畔广场布局

- [查看定稿](https://kkaqua.github.io/Blockshire/toolbox/studio/buildings/#published)。沿用设计师提交的 10 栋建筑、79 件景物和 1,054 块石板。服装店和家具店位于西南，果蔬摊朝向 90°，交易摊朝向 270°。
- Building Studio 和 Ver.004 的游戏、Editor 预览使用同一份布局。交互位置跟随建筑入口、许愿池、公告栏和回收箱，保留酒馆、工坊及原有交易流程。
- 广场全景和布置模式都可以直接「导出布局」。保存布局只更新本机草稿。打开定稿网址不覆盖已有草稿。

## 2026-12-25 · Ver.004 服饰与家具合集、随房交割\n\n- 衣物和头饰统一归入 Apparel。Furniture 独立发行，余额、上架和授权分别核验。Dashboard、Editor、NFT Studio 同步展示。\n- 三款住宅首次配发床和布帘衣柜。装修支持逐件绑定，保存会更新布局并使旧挂单失效。交易前可预览随房交割的房间。\n- 睡眠需要摆放床，换装需要衣柜。公开练习使用样品，链上更新需要独立部署新轮次。\n\n## 2026-12-25 · NFT Studio 家具四向预览

- [Shop Studio 的 Furniture 目录](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1001)支持逐款查看 64 件家具的四面、对照占地格数、按名称或编号查找和导出当前角度的 PNG。
- 左右方向键切换款式，R 旋转。切换时保留角度，复制地址可分享当前款号和朝向。预览读取 Ver.004 室内素材，价格和上架状态仍由 Dashboard 管理。

## 2026-12-25 · Ver.004 室内镜头与家具对齐

- 点击 Decorate，家具册从左侧滑入，镜头拉远。在当前房间放置、移动、旋转家具后，保存或取消都会回到人物视角。
- 64 款家具按同一套 32 × 16 菱形网格重制，四个朝向均从立体模型投影。修正长方形底座和阴影的长短轴。桌子和搁板转向时，摆件一起转动。
- 三处卧室保留基础床和衣柜，家具定价、钱包库存和房屋布局的存储格式不变。

## 2026-12-25 · Ver.004 室内布置

- 9 个室内房间按建筑轮廓保留纯黑背景，限制住宅镜头和光照范围，保留原门、楼梯和出生点。
- 64 款家具支持四向旋转，新增背面图集、等轴占地、落位预览、贴墙和桌面摆放。家具册独立滚动，支持搜索、收纳、撤销与重做。
- 脱装后使用 Character Studio 原有身体图层，取消灰色农夫装替代。钱包、基础家具权益和价格不变。
- [布置操作与布局兼容性](docs/ver-004/FURNITURE.zh-CN.md)。新版布局合约尚未部署。

## 2026-12-25 · Ver. 004 小屋布置、服装店与家具店

- [三种房屋、九个室内场景](docs/ver-004/FURNITURE.zh-CN.md)拆分为建筑底图和独立家具。三间卧室免费提供床与 C 款布帘衣柜，点击衣柜进入换衣间。房屋转手时家具留在原钱包。
- 广场南侧新增[服装店](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=tailor)和[家具店](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=furnisher)。首批目录含 11 款衣物、5 款头饰和 64 款家具。管理员可逐款设置售价、销售上限和上下架。玩家购买一件时，SEED 全额入库并铸造对应的 ERC-1155。
- [NFT Studio](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops)可预览定稿素材，Dashboard 和 Editor 共用预览设置。公开试玩不签名。链上商店和房屋布局功能待独立部署新轮次。

## 历史版本

历史记录按时间从早到晚排列，日期使用新加坡时间（UTC+8）。RC 表示发布候选版。前三轮已部署至 Base Sepolia 测试网，Ver. 004 可在 Editor 试玩。

| 日期 | 版本 | 核心变化 | 状态 |
| --- | --- | --- | --- |
| 2026-12-15 | [Ver. 001](#ver-001) | 创世抽取、农牧经营与玩家交易 | [已部署](deployments/84532/qa-001/README.md) |
| 2026-12-19 | [Ver. 002](#ver-002) | 四季天气、六类 NFT 与市场委托 | [RC1 已部署](deployments/84532/qa-002/README.md) |
| 2026-12-19 | [Ver. 003](#ver-003) | 农场扩建、工具耐久与生产规则 | [RC5 已部署](deployments/84532/ver-003-rc5/manifest.json) |
| 2026-12-20 | [Ver. 004](#ver-004) | 共享喂食槽、秘境捕宠与多人广场 | [RC4 待部署](contracts/ver-004/ROUNDS.md) |

## Ver. 001

**2026-12-15 · 首轮链上测试（qa-001）**

- 开放 13 个创世席位。玩家激活钱包后，从角色、房屋和农场三个卡池抽取资产，完成装配进入游戏。
- 开放种植、收获、牧场养殖和限时投喂驯宠。玩家可通过官方回收获得 SEED，也可在市场挂单交易。
- [首批 NFT 归档](nft/ver-001/README.md)收录 89 条记录，含 15 个宠物物种模板。13 位创世角色另有独立的 IPFS 原图和元数据包。

## Ver. 002

**2026-12-19 · [RC1](https://github.com/kKAqua/Blockshire/commit/3575a990c81aff5515cb71e4c9be62dfd9504ee7)（qa-002） · 1× 速度下每个游戏日约 30 分钟**

- **世界与农场**　引入昼夜、四季和地区天气。作物与动物的产量和存活受天气及照料影响，玩家可查看未来六个游戏日的天气预报。
- **资产与天赋**　角色、房屋、农场、宠物、农牧物资和道具分为六个合集。[图鉴](nft/ver-002/README.md)收录 92 款，管理员可按种族和款式配置天赋。
- **市场与委托**　酒馆侍女、加工铺老板和蔬菜摊老板分管销售、回购与加工。每位营业中的 NPC 每个游戏日发布一份委托，玩家完成后获得 SEED。
- **工具与照料**　新增共用水井。每个钱包可免费领取水壶和水桶各一件，之后可补购或转让，转手后保留剩余耐久。加工铺支持合成肥料和饲料。
- **客户端**　支持钱包批量操作和交互地图导航，创世卡包与 Editor 试玩同步。玩家可查看藏品、作物成熟进度和委托状态。

[RC1 操作说明](contracts/ver-002/RC1.zh-CN.md) · [部署清单](deployments/84532/qa-002/manifest.json)

## Ver. 003

**2026-12-19 · RC1 至 RC5 · RC5 初始 10×，每个游戏日约 3 分钟**

本轮使用独立合约，Ver. 002 的资产与进度保留在原测试世界。

| 候选版 | 核心更新 |
| --- | --- |
| [RC1](https://github.com/kKAqua/Blockshire/commit/18cf50e99ed258a348f4f03e28533f235527458b) | 从 1 块田、0 个牧栏起步，用锄头和锤子逐步扩建至 9 块田、3 个牧栏。调整季节照料和产出，允许管理员在库存和冷却限制内重复抽取创世资产。 |
| [RC2](https://github.com/kKAqua/Blockshire/commit/47eaaf0946f1ea22eac02019ad20324ddefd2479) | 引入镰刀。每收获一格作物消耗 1 点耐久，同格多份产出只扣一次。 |
| [RC3](https://github.com/kKAqua/Blockshire/commit/f9077ebc873a7d1e0e041ea80aeff5927a07b252) | 枯株须用镰刀清理，死亡动物按只收取清理费。完善牧栏用水结算。 |
| [RC4](https://github.com/kKAqua/Blockshire/commit/f20d0fedbcb89d315fb186c36ca423aee5ba4550) | 不同作物每格消耗 1、2 或 3 份水。开始生产时锁定当期参数，后续调参不追溯已开始的周期。 |
| [RC5](https://github.com/kKAqua/Blockshire/commit/6d77a8d93bfee6f454b4df6d491f2129a6dc0878) | 统一管理 95 款 NFT，开放链上生产、照料、时间、天气和经济参数。玩家端加入农场日志、工具架和田地、牧栏照料面板。 |

**2026-12-20 · [客户端修复](https://github.com/kKAqua/Blockshire/commit/1e222b8d4d48c85937f681e5990e6bd420671f2f)**　钱包读取短暂失败后可自动恢复，Editor 试玩同步未开启的创世卡包。

[游戏规则](docs/ver-003/README.md) · [部署与核验](deployments/84532/ver-003-rc5/README.md)

## Ver. 004

**2026-12-20 · RC1 至 RC4 · 合约待部署**

| 候选版 | 核心更新 |
| --- | --- |
| [RC1](https://github.com/kKAqua/Blockshire/commit/4d011712505e7917ef575433e889fe96c44230bb) | 官方回购的农作物和畜产品自动入库并重新上架。管理员可销毁官方库存，Dashboard 记录库存变化。 |
| [RC2](https://github.com/kKAqua/Blockshire/commit/ba151f6366aeee53e2bc4e6cd9329819fc225aa2) | 动物缺食后依次进入饥饿、停产、濒死和死亡阶段。玩家可按牧栏付费解锁自动喂食槽。 |
| [RC3](https://github.com/kKAqua/Blockshire/commit/859b1efa92ca452b1e8f96e47a1ab0c2504100fa) | 取消手动选择喂食模式。生产中按饥饿间隔补喂，收取产物后自动改按濒死间隔补喂。此版仍按单只动物存粮。 |
| [RC4](https://github.com/kKAqua/Blockshire/commit/f14509b44b7670836e865e1093652609872cf046) | 改为每栏共享 48 餐，默认每栏一次性支付 120 SEED 解锁。先喂最早到期的动物，同时到期且余粮不足时轮流优先。 |

### 同期玩法与工具箱更新

以下改动可在候选源码、[Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)和工具箱中查看。已部署的 Ver. 003 沿用原规则。

- **[创世开局](https://github.com/kKAqua/Blockshire/commit/4497e078b09e3aefc828cf736abee2a3c0e6053a)**　一次钱包交易同时抽取角色、房屋和农场，空位自动装配。三个卡包可分别开启，离开后可恢复未开的卡包。
- **[秘境探索](https://github.com/kKAqua/Blockshire/commit/43dff63b4375821faa513ae879e55f9fcb8aad36)**　平原和雪地修桥，海边修船。每个钱包在本轮每个地区只需修复一次，默认费用为 100 SEED。每处秘境对应 5 种宠物，侦察时锁定本次候选物种和概率。
- **[工具箱](https://github.com/kKAqua/Blockshire/commit/a1e059b7ef8e96a09ace834ff3794899b7f0686b)**　Dashboard 合并为总览、参数、资产、系统四个管理区。Studio 管理 NFT 属性和美术，Editor 验证场景与交互，三个工具可在同一浏览器、同一站点同步草稿和定稿。
- **[宠物收藏](https://github.com/kKAqua/Blockshire/commit/e867885ada5e8962e8fbe415abad885f46e10697)**　同种宠物可重复捕捉，每只拥有独立的 ERC-721 编号。收藏数量不限，默认最多装配 3 只，管理员可调整上限。
- **[宠物属性](https://github.com/kKAqua/Blockshire/commit/1e77a09a2c14820f2634c815c084b46d6c0606d6)**　新增性别、颜色、闪光变异、物种内序号和捕捉时刻。潜力分 B、A、S 三档，实际加成按「基础值 ×（1 + 天赋值）」计算。每个品种预设 5 种颜色，管理员可扩充色板，调整概率、加成类型和基础值。
- **[多人广场](https://github.com/kKAqua/Blockshire/commit/e1712b5ea34fe21d0d6fdef73306a921cd3f5701)**　支持同屏、聊天、查看装配和拜访农场。许愿池从金库可用库存中抽取奖励，金库分别显示 SEED 余额、NFT 总件数、按官方售价计算的总价值和可抽件数。
- **[Pet Studio](https://github.com/kKAqua/Blockshire/commit/77aa51912f40284d200cc6d7eb8487ea841bf832)**　15 种宠物均支持四向预览，背景统一为 Punk Blue。两种龙与三种鸟在移动时展翅飞行，停下后落回原姿态。[飞行动画调整后](https://github.com/kKAqua/Blockshire/commit/1c54b42e8d80d48eff1c83eca48ebefe2a2bfbd0)仍保留大幅扇翼，主体大小接近待机状态。
- **[许愿额度与官方定价](docs/ver-004/README.md#官方估值)**　激活超过一个游戏月后，默认每钱包每月可许愿 1 次，全服每月最多发放 13 件。三档共用额度，空池不扣款。官方备货遵守发行上限，许愿只转出已有库存。补齐 95 款创世 NFT 的默认售价，Dashboard 可调整限额并同步到 Editor 试算。

### 2026-12-21 · 广场与工坊试玩

- **[西南集市](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=stalls)**　农作物摊旁增设花草摊与蜂蜜面包摊，可和摊主交谈。广场沿用石桥林地的树木、苔石和灌丛，增设两处带灯的花园长椅。
- **[工坊外观](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=forge)**　东北工坊换成双烟囱、石炉和木阁，玩家市场移到工坊西南侧，保留通往河桥的路。
- **[工坊室内](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&workshop=1)**　走进工坊后可自由移动，靠近柜台与铁匠交谈，出门回到石阶前。原有交易、工具与经济规则保持不变。

- **[清晨与黄昏](frontend/ver-004/README.md#清晨与黄昏)**　2026-12-21，广场、农牧场、室内和参观场景随游戏时间渐变，灯光与萤火虫跟随天色。练习时可从时间面板快进至日出或日落前。

- **[广场垃圾箱](frontend/ver-004/README.md#广场垃圾箱)**　2026-12-21，在玩家市场旁按数量批量选择背包 NFT，确认后转入金库并计入许愿库存。角色、房屋和农场受保护。

### 2026-12-21 · 广场布局调整

- **[北侧与河岸](frontend/ver-004/README.md#集市与工坊)**　两张长椅并排靠北栅栏。移除花草摊、面包摊和闲逛的 NPC，保留原农作物摊。玩家市场和垃圾箱东移，草地连到河岸。
- **[工坊与商贩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=forge)**　工坊外观与广场摊主改用提供的素材。工具服务移到右下角的室外棚台，屋内保留可走动的工坊，移除室内 NPC。练习任务同步指向棚台。
- **[林间石板路与更新公告](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=news)**　补齐酒馆左上方蓝瓦，保留露台空桌。西侧石板路通向林口，酒馆前可阅读历次更新。
- **[集市与商队](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=camp)**　作物摊背后加入蓝瓦库房，商队旁有驮兽和彩旗。工坊放大并移近广场，铁匠和店员有了独立动作。北侧长椅后的栅栏采用工坊的双横木。
- **[广场镜头与边界](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=south)**　四面扩成林地，镜头跟随人物中心，拓宽南侧通道并移除两截围栏。地面、树冠与照明覆盖新边界。

### 2026-12-21 · 合约结构

- **[合约与金库](contracts/ver-004/README.md#合约结构)**　候选版将创世配置、铸造条件和世界时钟分别并入 SEED、发行和玩家市场合约。五类配方共用一个金库。基础清单保留 37 个接口名称，对应 30 个不同地址。保留既有轮次和六个 NFT 合集。

### 2026-12-21 · 广场河湾

- **[河埠与鱼铺](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=east&lightTick=200&v=quay2)**　宽河绕过工坊东侧，近岸增加木桩护岸、渔船和渔网。旧木桥移除，对岸的蓝瓦鱼铺作为远景，暂未开放通行。
- **[广场与西路](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=west&lightTick=200&v=quay2)**　酒馆、工坊、市场、作物摊与营地向喷泉靠拢，保留外围跟随视野。沿酒馆台阶铺设向西延伸的石板路，重排树冠、幼树和林下灌木。

### 2026-12-21 · 鱼铺石桥

- **[跨河石桥](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=bridge&lightTick=200&v=arch1)**　从喷泉往东，沿渔船南面的石板路上桥，走到[鱼铺门前](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=fishery&lightTick=200&v=arch1)。桥面随拱顶起伏，两端有灯。鱼铺暂未开放交易。
- **[市场沿河小路](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=trade&lightTick=200&v=arch1)**　玩家市场向喷泉靠拢，商队营地略向南移。从西桥头可以绕过摊位去营地，再沿摊前的路回到喷泉。工坊台阶和柜台保留独立通道。

### 2026-12-21 · SEED 与钱包

- **[固定发行](contracts/ver-004/SECURITY.zh-CN.md)**　Ver. 004 新轮次一次发行 160,000 SEED。激活、任务和官方回购从储备支付，已接任务优先预留。游戏内用整枚 SEED 结算，市场每次成交向上取整收取手续费。
- **[签名前检查](contracts/ver-004/ROUNDS.md)**　玩家端和管理台核验账户、网络、交易对象与实际授权额。许愿池和垃圾箱写入需核对本轮独立部署的许愿池。旧轮次沿用原构建。

### 2026-12-21 · 东岸鱼铺与石拱桥

- **[鱼铺](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=fishery&lightTick=200&v=quay4)**　蓝瓦鱼铺改成独立木构店面，增设阁楼圆窗、鱼形吊牌和冰鲜柜台。铺前石板接到门阶，入夜后窗户和壁灯亮起。暂未开放室内或交易。
- **[石拱桥](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=bridge&lightTick=200&v=quay4)**　两岸桥头等高，缓拱居中，重绘石栏、拱券与桥墩。点击寻路和方向键沿同一条拱线过桥，岸边保留通往工坊与营地的岔路。

### 2026-12-21 · 工坊入口与鱼铺货台

- **[工坊门前](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=forge&lightTick=200&v=wharf5)**　撤走堵在台阶旁的旧船，向左移开条纹棚，抬高屋檐并加宽、加高门洞。沿河石板路接到木台阶，点门进入室内，点棚下摊主办理加工。
- **[东岸鱼铺](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=fishery&lightTick=200&v=wharf5)**　按人物比例重做木梁、瓦檐与门阶，换成低矮的浅鱼箱。保留原桥位和河岸路线，鱼铺暂未开放交易。

### 2026-12-21 · 两岸全景与东岸鱼铺

- **[两岸全景](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=riverfront&lightTick=200&v=harbor7)**　从石桥看两岸，工坊、石拱桥和鱼铺同框。移动后镜头恢复跟随角色。修复工坊烟囱与树冠的遮挡，补齐屋面和炉塔旁的瓦片。
- **[鱼铺门前](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=fishery&lightTick=200&v=harbor7)**　鱼铺换成错层瓦顶和木阁楼。沿桥头石板路可走到条纹棚下的鱼箱和右侧门阶。阁楼圆窗与壁灯在入夜后亮起。暂未开放室内或交易。

### 2026-12-21 · 鱼铺林径

- **[鱼铺门前](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=woodpath&lightTick=200&v=copse8)**　清理门阶和墙角重叠的灌木，石板路向右下方接入林间土径。沿路的树叶会随人物靠近淡开，入夜后有萤火虫。尽头预留后续场景入口，暂不跳转。

### 2026-12-21 · 森林世界地图

- **[世界地图](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&map=1&v=atlas9)**　远山的河流绕过牧场，在工坊和鱼铺之间穿过石桥，从东南入海。农场后门通往东北的风车牧场，南边小路接广场。保留酒馆向西与鱼铺向东南的林间小径。
- **地标导航**　悬停显示名称并点亮建筑，点击可前往。触屏先点选，再点一次或按下方按钮。农场和牧场的预览沿用当前装配。点击玩家市场、营地仍打开原有功能，鱼铺只到门前。

### 2026-12-21 · 三座农庄与路线

- **[三地地图](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&map=1&v=atlas11)**　广场西北经酒馆通往平原，向北沿工坊西侧上雪山，向东过石桥、经鱼铺抵达海岸。三条林道的中段藏在树冠下，选中农庄后，两端的指引随林荫渐隐。
- **农牧合并**　同一片土地上的农场、牧场共用一个地标。未持有的农庄显示锁标，持有但未装配的引导至背包，已装配的可选择 Farm 或 Ranch。Editor 以当前选中的农场模拟装配。

[农牧与商店规则](docs/ver-004/README.md) · [宠物与秘境](docs/ver-004/BALANCE.zh-CN.md) · [广场试玩](frontend/ver-004/README.md) · [许愿池合约](contracts/ver-004/README.md) · [工具箱](tools/README.md)

### 2026-12-22 · Ver. 004 候选版 · 多农场、个体资产与分批发行

- 农场和房屋使用独立 ERC‑721 编号。默认每钱包同时装配三座农场，每座独占一套固定规格房屋。地图、背包和生产操作按实际编号切换。
- 已播作物在农场卸下后继续自然生长。牧栏自动出栏并退回余粮，动物延续原有寿命。农场出售时保留永久开拓和地块进度，死亡动物可保留和交易。
- 创世角色 13、房屋 39、农场 39。首发额度与剩余分批抽取分开计数。许愿池内可查看开放批次并以指定币种支付，小屋信箱记录开放通知。
- Dashboard 管理抽卡、再生、装配和金库可提现资产。Studio 与 Editor 同步个体属性及演练。起始倍率 1×，浆果默认两茬。
- [白皮书与结构图](docs/ver-004/) · [平衡测算](docs/ver-004/ECONOMY.zh-CN.md) · [内部审查](contracts/ver-004/SECURITY.zh-CN.md)。本次更新候选源码，已部署轮次保持原状。
- **激活与补助**　激活即可在许愿池参加付费抽卡。默认 1,000 SEED 补助由首次装配触发，所有世代均按角色编号限一次。储备不足时原钱包可逐笔补领。
- **角色名称**　官方名保留为默认显示。已装配的 Unnamed 人物可免费命名一次，限 1–10 位英文字母或数字。命名状态和使用记录写入 NFT 属性，未使用的改名权随角色交易。Named 角色可在公告牌按次付费改名，默认 100 SEED 进金库，后台可调价或暂停。

### 2026-12-23 · Ver. 004 后续经济制度与工具箱试算

- [中文白皮书](docs/ver-004/MONETARY.zh-CN.md)与[英文白皮书](docs/ver-004/MONETARY.en.md)增加独立章节和七张流程图。记录首次装配给付生产资料、单一 SEED、动态报价、按期发行、国库税收、预算与销毁。CPI 先做对照观察。
- Dashboard 在「资金金库」保存试算，Editor 可连续模拟交易，NFT Studio 的商品页读取同一组库存、储备与价格。试算保存在同一浏览器和站点内。
- 增加 Solidity 计算库和对应测试。发行量、税率、预算比例等均待测算。现有 RC4 仍按原规则运行，未变更链上资金或发起新部署。

### 2026-12-23 · Ver. 004 Genesis 13 结算与开局

- 首次装配改为按地形绑定的播种资格。无现金补助，七日内全部失收可补种一次。
- 接入 27 个实物池、按分计税、生产核验、财政分账与真实销毁。SEED 存量上限 240,000，开服 77,000。日发行只填补回流后的缺口。
- 同步 Dashboard、Editor、NFT Studio、玩家端、部署检查与[白皮书](docs/ver-004/MONETARY.zh-CN.md)。开地、开栏、共享自动槽分别从 500、120、80 SEED 起。旧链上轮次保持原规则。

### 2026-12-24 · Ver. 004 Genesis 13 经济试运行候选

- 酒馆新增 5 种消费，食材由商品池交割。日结依次处理公共厨房、季节需求和超额库存损耗。草莓和甘蔗的开池数量改为 300 和 824。
- 任务、动物收购和活动独立记账，回补权重 60%、30%、10%。新增七品物价观测与有限库存提示，保留人工复核。未启用物价联动发行、无限补货、撤出本金和自动扩容。
- 同步合约、部署校验、玩家交互、三个工具和[白皮书](docs/ver-004/MONETARY.zh-CN.md)。[复算报告](docs/ver-004/PILOT-BALANCE.zh-CN.md)覆盖至 360 日，旧轮次不变。

### 2026-12-24 · Ver. 004 体力、进食与小屋睡眠

- 每个钱包共用体力与饱腹度。疲劳增加劳动消耗，精疲力尽只暂停开地和开栏。可在小屋睡眠或提前起床。
- 胡萝卜、玉米、草莓和牛奶可直接食用，五道酒馆餐点增加即时恢复。个人使用、酒馆出餐、村庄需求分账核销。
- Dashboard 在现有页面管理人物参数，Editor 演练操作，Studio 展示食物和房屋效果。查看[人物规则](docs/ver-004/README.md#vitality)和[新旧经济对照](docs/ver-004/PILOT-BALANCE.zh-CN.md)。保持 13 人试运行规模，旧轮次未迁移。

### 2026-12-24 · Ver. 004 饱腹度自然消耗

- 首次劳动或进食后，每个现实小时自然消耗 0.50 点饱腹，在线、离线、睡眠统一计时。自然消耗停在 20 点，劳动仍可消耗至零。跨过饥饿阈值时，体力分段恢复。
- Dashboard 新增速度和下限两项设置，沿用原入口，共 42 项。玩家端和 Editor 可查看预计变化，Studio 同步试算。已按 Genesis 13 重新[测算供需与开拓进度](docs/ver-004/PILOT-BALANCE.zh-CN.md)。

### 2026-12-25 · Ver. 004 小麦啤酒与酒馆需求

- [酒馆酿造](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&beer=1)可把 3 份自带小麦酿成 1 杯独立的 ERC-1155 物品。玩家能储存、饮用、转赠或在玩家市场按杯交易。每杯默认补充 12 点饱腹和 12 点体力，饮用间隔为现实时间 30 分钟。
- [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?beer=1#treasury)沿用现有参数页，支持配方、两项恢复量和冷却时间。Studio 同步物品与属性，Editor 可演练酿造及饮用。酿造、饮用和付费餐单独统计。
- [Genesis 13 复算](docs/ver-004/PILOT-BALANCE.zh-CN.md)保留固定点餐意愿的历史对照，另测按需求、价格和精力选择食物时的表现。

### 2026-12-25 · Ver. 004 酒馆菜单与随身补给

- [蓝灯酒馆](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&menu=1) 展示各道料理的实际可恢复点数、限时增益和动态报价。五道菜默认持续 1、2、6、3、6 小时。生食和啤酒在餐效期间可用，胡萝卜默认恢复 6 点饱腹。
- [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?menu=1#treasury) 按菜编辑原料、恢复量、效果、时长和加价，分别查看销量、成本和服务费。Studio 和 Editor 共享试算草稿。旧草稿保留，载入菜单默认值后可查看新配置。
- [13 人复算](docs/ver-004/PILOT-BALANCE.zh-CN.md) 比较按需点餐、备酒、生食、公共厨房、不同强度的劳动与财政压力，另列三场连续经营的补给组合。

### 2026-12-25 · Ver. 004 九块农田与商品池

- 保留每场 9 块土地。Dashboard 同步八档开地价格、耐久与锄头报价，Editor 可试玩，Studio 资产库只读展示。开地前能看到需补充的耐久及预计总支出，工具仍单独购买。
- 金库并列显示 27 种商品的实物、SEED 储备和补池状态。公共厨房支持牛奶可选，旧配方保留。新合约需另行部署。
- 修正模拟器换工具的耐久计算，加入[13 人九地试验](docs/ver-004/NINE-PLOTS.zh-CN.md)，分别记录物资去向、SEED 回流和各档经营回本率。试验价格与消费意愿不会自动生效。

### 2026-12-25 · Ver. 004 芽苗标志与像素字体

- [V3 芽苗](frontend/brand/)定稿，左叶略低，泥土使用棕色描边。同步主菜单、卡背、许愿池雕塑和工具箱标志。
- 游戏菜单、面板、聊天、HUD、秘境、路牌及抽卡使用 BlockShire Pixel。数字等宽，地址和玩家名保留大小写。

### 2026-12-25 · Ver. 004 村庄委托与补池预警

- 金库新增[需求试算](https://kkaqua.github.io/Blockshire/ver-004/?economy=1&demand=1&v=141048a#treasury)。可按库存过滤新交货委托、按成交量决定是否检查双向交易占比。已接单继续按原条件交付，历史预警仍须人工复核。
- 酒馆按人物当前缺口对比料理、背包食物和啤酒。两种盛宴配方可在同一浏览器内同步到 Editor 和 Studio 资产库。经济默认值保留。
- 新增[分段登录与全年收支试验](docs/ver-004/VILLAGE-DEMAND.zh-CN.md)，核对再生、多场、玩家间交易、补给与开地成本。[候选合约复核](docs/ver-004/REVIEW.zh-CN.md)记录部署体积余量。尚未链上部署。

### 2026-12-25 · Ver. 004 林间首屏定稿

- [玩家试玩](https://kkaqua.github.io/Blockshire/ver-004/play/)与 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 共用 V3 芽苗标志、BlockShire Pixel 字体和可互动的四季树景。支持拨动枝叶、昼夜切换、阵风与树叶再生。切换仅影响首屏，进入游戏后暂停树景动画。
- 正式版沿用钱包选择与连接流程。公开试玩页和 Editor 保持免钱包，保留玩家图鉴和指南。现有场景直达链接继续有效。

### 2026-12-25 · Ver. 004 经营参数定稿

- 新建世界和新试玩采用同一套[默认参数](docs/ver-004/RELEASE-ECONOMY.zh-CN.md)。保留九块农田，第二、三块分别收 250、500 SEED，其余价格保留。
- 酒馆盛宴用 3 小麦、1 鸡蛋、1 草莓，持续 3 小时。开池约 36.41 SEED。公共厨房有余奶才配奶。
- 委托全服每日限额改为 65 SEED，每钱包仍为 36。库存缓冲与补池预警最低成交量均为开池实物的 1%。三工具沿用已有页面，保留管理员保存值和已接单条件。没有对已有部署发起交易。

### 2026-12-25 · Ver. 004 农场首屏与入场过渡

- [玩家试玩](https://kkaqua.github.io/Blockshire/ver-004/play/)与 [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 共用农场首屏。主按钮旁的 Collection 直接打开图鉴，Explore grove 移至 Seasons。游戏内的图鉴入口保留。
- 激活和创世抽卡浮在原场景上。进入相同农场时保留已有画面，沿用原镜头、缩放和人物出生点。公开试玩和 Editor 不请求钱包。Editor 可通过 The world 中的 Play scene 直接测试已保存场景，Ver. 003 入口保留。

### 2026-12-25 · Ver. 004 合约重构与 Gas 优化

- 沿用 Genesis 13 定稿机制和经济参数，调整地块、栏位、订单与日结存储，拆分构造和只读逻辑，更新公开部署包校验。仅供新世界独立部署。
- [同场景回放与内部复核](docs/ver-004/OPTIMIZATION.zh-CN.md)覆盖 55 笔交易，合计 Gas 从 17,758,566 降至 16,267,780，下降 8.39%。新增跨槽、回调、异常回滚和构建余量检查。

### 2026-12-25 · Ver. 004 换衣间与装扮 NFT

- [换衣间](docs/ver-004/README.md#wardrobe)沿用 13 名角色的原始种族及固有特征。11 款衣物与 5 款头饰各自支持穿戴、脱下和绑定，发型、发色、瞳色保留为角色可编辑属性。
- 绑定服饰随角色同笔转移，未绑定服饰自动留在原钱包。保存会更新角色属性并取消旧角色挂单。装扮不提供游戏加成。
- 玩家端、Editor、Dashboard 和 NFT Studio 共用款式与像素素材。公开试玩使用独立样品，链上功能待新轮次部署与绑定。
