# BlockShire · Ver. 002

[进入游戏](https://kkaqua.github.io/Blockshire/ver-002/play/) · [Base Sepolia 合约记录](../../deployments/84532/qa-002/) · [实测步骤](../../docs/MECHANICS.zh-CN.md#rc1-playtest) · [发布核对](https://kkaqua.github.io/Blockshire/toolbox/publish/)

## 主菜单

启动页使用 [市场空景](../../tools/editor/art/plaza/plaza.png)。[标题和菜单](game/title.mjs)加载[像素字形](game/stone.mjs)及[市场光效](game/market-air.mjs)。首屏没有角色或 NPC，进入市场后由场景引擎读取 Editor 的角色与交互。系统启用减少动态效果时，光效暂停。

鼠标或触屏直接选择。键盘用方向键切换，Home 和 End 跳到首尾，Enter 打开，Esc 关闭弹窗。游戏内可用方向键或 WASD 移动，E 互动，B 打开背包，T 查看委托。

## 连接与进度

点击 **Connect Wallet**。已有完整装配的钱包直接回到家园。新玩家检查三池供应并激活，待角色、房屋及农场到账后开包、装配。缺少装备时，点抽卡界面左上角的 **BlockShire → Player market**。进入游戏后从 **Map → Player market** 交易。旧版书签 `/ver-002/player.html` 会跳转到游戏，站点根路径继续服务 Ver. 001。

| 模块 | 职责 |
| --- | --- |
| [game/session.mjs](game/session.mjs) | 固定网络、资源哈希和合约校验。连接后读取钱包资产与游戏状态 |
| [game/checkout.mjs](game/checkout.mjs) · [game/batch.mjs](game/batch.mjs) | 说明费用和授权，识别钱包批量能力，跟踪待确认请求 |
| [game/draw/](game/draw/) | 三类卡包、随机结果、补领和装备 |
| [game/album.mjs](game/album.mjs) | 图鉴和卡片详情，按当前钱包持有的款式点亮 |
| [game/atlas.mjs](game/atlas.mjs) | 依据已装配的农场和房屋绘制地图，点击地标或使用方向键导航 |
| [game/forecast.mjs](game/forecast.mjs) | 按农场和同一区块查询今天及未来六个游戏日的天气 |
| [game/world/](game/world/) · [engine/src/](engine/src/) | 隔离场景渲染器、角色动作、寻路、传送和交互 |
| [game/field.mjs](game/field.mjs) · [game/ranch.mjs](game/ranch.mjs) | 农田、水井、牧场和营地 |
| [game/errands.mjs](game/errands.mjs) · [game/market.mjs](game/market.mjs) | NPC、委托、工具、合成、官方商店与玩家挂单 |
| [game/design.mjs](game/design.mjs) · [game/design/](game/design/) | 已发布场景、定稿素材和同浏览器更新 |

游戏日固定为 1×，约 30 分钟。时间、天气、材料、任务和经营结果读取自合约。随行宠物的展示选择和拆包动画记录保存在本机。场景只能发出受限交互事件，不能访问钱包或提供交易参数。

## 图鉴、预报和地图

- **Collection** 在主菜单和游戏底栏。图鉴划分为六类，共 92 款。亮色表示当前持有，动物入栏后仍计入，死亡或转出且没有其他同款时重新置灰。交易后点击刷新。未连接钱包时可以查看所有款式。点击任意卡片查看彩色原图、Studio 外观与已发布的属性。按 Esc 返回之前的分类。
- **Genesis Draw → Album** 展示 19 款创世卡，三类卡包与 Editor 共用同一套美术设计。链上结果决定获得哪一款，选择卡包只控制揭晓动画。
- **左上角时钟 → Forecast** 或 **Guide → Weather forecast** 可查看当前农场的天气。点击预报日期查看农业影响。每天游戏时间 06:00 更新，个别读取失败时可重试。
- **Map** 显示当前所在地。点击农场、牧场、市场、酒馆的地标前往目的地，点击 **Camp** 或 **Player market** 可打开对应功能。背包只管理资产与使用道具。

## 管理员抽取 · RC2 待部署

[RC2 合约](../../contracts/ver-002/RC2.zh-CN.md)允许当前 Genesis 管理员在首次激活、对应类别成功铸造后，点右上角账户中的 **Draw … again**。确认前检查共享余量，签名后进入卡包界面。可从账户的 **Open Genesis packs** 继续待交付或待领取的结果，左上角 **BlockShire → Back to game** 返回家园。该操作会占用创世库存，不重新发放激活奖励，也不会自动替换装备。线上 RC1 没有此入口。

## 农田实测

[线上游戏](https://kkaqua.github.io/Blockshire/ver-002/play/)仍使用 Base Sepolia 上的 Ver. 002 RC1 合约。RC2 作物照料规则尚未部署，玩法说明见[白皮书](../../docs/MECHANICS.zh-CN.md#watering)。

左上角的 **Day ticks** 从 0 走到 899，下一个刻度进入新的一天。每刻度 2 秒，每天 30 分钟。**Base #** 单独显示 Base Sepolia 的真实区块高度。地块显示当前生长进度、成熟目标和预计剩余分钟数。[生长计算](game/growth.mjs)使用链上累计进度和昼夜倍率，[时钟](game/clock.mjs)按最新区块更新。是否能收获以合约为准。

1. 选一块空地播种。到市场 **Workshop** 与老板交互，首次可以免费领取水壶。已有水壶可直接使用。
2. 回农场到 **Well** 打水，每壶可浇 3 次。回到生长中的地块选择 **Water plot**，消耗 1 次水量。没有水壶或水量不足时，按钮会禁用。
3. 首次浇水基础增加 10% 生长进度。后续浇水补充水分。施肥时打开 **Bag → Use fertilizer**，选择尚未施肥的地块。成熟后在原地块收获。

普通雨天清晨最多补回 1,800 刻度的水分，不改变生长速度。普通雨天成熟的作物期望产量提高 20%。地块的缺水提示和成熟时间分别计算。市场、水井和地块的交互位置由游戏前端控制，合约负责验证资产和水量。

**区分两版的计时。** RC1 的 `waterInterval(crop)` 给出固定的减产阈值。RC2 的 `waterInterval(crop, climate)` 给出建议浇水间隔。对当前地块，D 取合约在播种时锁定的气候调整后周期。角色、宠物和照料加成不改变 D。

在 RC2 中，从播种或上次浇水起累计有效缺水，达到 D 的 25% 提醒、50% 锁定本茬减产、75% 枯死。三个阈值独立向上取整。1× 平原小麦分别为 11、22、33 小时。手动浇水重置计时，清晨降雨抵扣部分缺水时间，已经发生的损伤不会消失。

## 钱包确认

游戏按账户与链检查 [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792) 原子批量能力。已支持时，领取测试币、授权 1 枚测试币与激活可合成一组。免费抽卡、装备、领两件工具，以及购买并播种等操作各自成组。新卡的装配需等待随机回调。升级智能账户由玩家决定，钱包仍可要求额外确认。

未支持时按依赖顺序逐笔执行。中断后先查原钱包，客户端按余额、授权和链上状态跳过已完成步骤。拒签不会自动切换到逐笔发送。涉及整套 ERC-1155 资产的操作权限会在确认前说明，玩家可以从市场撤回授权。

## 本地检查和构建

从仓库根目录运行以下命令。基础测试只用 Node.js。合约构建依赖见[合约工程](../../contracts/ver-002/)。

```sh
node --test frontend/ver-002/tests/*.test.mjs
node frontend/ver-002/game/world/build.mjs
cd contracts/ver-002
npm ci
forge build
node admin/build.mjs ../../dist/ver-002-rc2
```

[RC2 构建](../../contracts/ver-002/RC2.zh-CN.md)在专用目录进行。未取得该版本的部署记录时，只构建后台，不生成可连接钱包的游戏。正式绑定时必须校验新 ABI 与数据哈希。游戏依赖同站根目录的 `editor/art/`、`toolbox/studio/`、`art/` 和 `public/`。把构建结果叠加到保留这些资源的 Pages 站点中。保留根目录游戏、运营台和部署记录。独立渲染测试需要可解析的 `@napi-rs/canvas`，在仓库根目录运行 `node frontend/ver-002/game/world/test.mjs tools/editor/art`。

## 同步场景和定稿

同一浏览器、同一站点可读取 Editor 已保存的场景和 NFT Studio 的定稿。其他设备使用发布快照。钱包交易只使用合约读取结果。编辑器中的图层、图片和显示属性不会改写合约配置。

1. 在工具箱打开[发布核对](../../tools/toolbox/publish/)，检查相对线上版本的变化。导出的 JSON 包含场景差异和定稿清单。新图片及新定稿需先更新相应的素材和目录。
2. 使用 `node frontend/ver-002/tests/design-build.mjs --patch BlockShire-Scenes.json` 应用已审阅的场景变更。从工具源码完整构建时运行 `node frontend/ver-002/tests/design-build.mjs tools/editor/app.html tools/toolbox/catalog.js frontend/ver-002/tests/design-scenes.json`。
3. 复查生成文件，更新受影响的资源版本参数，运行测试，核对桌面与移动视图。将 [工具核对页](../../tools/toolbox/publish/) 部署到 `toolbox/publish/`，与游戏一同发布。跨浏览器重新检查图鉴和交互点。
