# BlockShire · Ver. 003 RC3

[合约工程](../../contracts/ver-003/) · [部署与绑定](../../contracts/ver-003/admin/) · [发布核对](../../tools/toolbox/publish/)

本目录是 Base Sepolia 的候选客户端。只有在新合约部署完成、对应记录与 ABI 通过验证并发布后，`/ver-003/player.html` 才会进入 `/ver-003/play/`。等待期间入口会说明当前状态。原有的 [Ver. 002 游戏](https://kkaqua.github.io/Blockshire/ver-002/play/) 保留独立地址和钱包进度。

## 主菜单

启动页使用 [市场空景](../../tools/editor/art/plaza/plaza.png)。[标题和菜单](game/title.mjs)加载[像素字形](game/stone.mjs)及[市场光效](game/market-air.mjs)。首屏没有角色或 NPC，进入市场后由场景引擎读取 Editor 的角色与交互。系统启用减少动态效果时，光效暂停。

鼠标或触屏直接选择。键盘用方向键切换，Home 和 End 跳到首尾，Enter 打开，Esc 关闭弹窗。游戏内可用方向键或 WASD 移动，E 互动，B 打开背包，T 查看委托。

## 连接与进度

点击 **Connect Wallet**。已有完整装配的钱包直接回到家园。新玩家检查三池供应并激活，待角色、房屋及农场到账后开包、装配。缺少装备时，点抽卡界面左上角的 **BlockShire → Player market**。进入游戏后从 **Map → Player market** 交易。

| 模块 | 职责 |
| --- | --- |
| [game/session.mjs](game/session.mjs) | 固定网络、资源哈希和合约校验。连接后读取钱包资产与游戏状态 |
| [game/checkout.mjs](game/checkout.mjs) · [game/batch.mjs](game/batch.mjs) | 说明费用和授权，识别钱包批量能力，跟踪待确认请求 |
| [game/draw/](game/draw/) | 三类卡包、随机结果、补领和装备 |
| [game/album.mjs](game/album.mjs) | 图鉴和卡片详情，按当前钱包持有的款式点亮 |
| [game/atlas.mjs](game/atlas.mjs) | 依据已装配的农场和房屋绘制地图，点击地标或使用方向键导航 |
| [game/forecast.mjs](game/forecast.mjs) | 按农场和同一区块查询今天及未来六个游戏日的天气 |
| [game/world/](game/world/) · [共用场景引擎](../ver-002/engine/src/) | 隔离场景渲染器、角色动作、寻路、传送和交互 |
| [game/expansion.mjs](game/expansion.mjs) | 查询解锁顺序、SEED 报价和工具耐久，并在钱包确认前复核 |
| [game/field.mjs](game/field.mjs) · [game/ranch.mjs](game/ranch.mjs) | 农田、水井、牧场和营地 |
| [game/errands.mjs](game/errands.mjs) · [game/market.mjs](game/market.mjs) | NPC、委托、工具、合成、官方商店与玩家挂单 |
| [game/design.mjs](game/design.mjs) · [game/design/](game/design/) | 已发布场景、定稿素材和同浏览器更新 |

本版采用 10× 游戏时间，约 3 分钟为一天。时间、天气、材料、任务和经营结果读取自合约。随行宠物的展示选择和拆包动画记录保存在本机。场景只能发出受限交互事件，不能访问钱包或提供交易参数。

## 图鉴、预报和地图

- **Collection** 在主菜单和游戏底栏。图鉴划分为六类，共 95 款。亮色表示当前持有，动物入栏后仍计入，死亡或转出且没有其他同款时重新置灰。交易后点击刷新。未连接钱包时可以查看所有款式。点击任意卡片查看彩色原图、Studio 外观与已发布的属性。按 Esc 返回之前的分类。
- **Genesis Draw → Album** 展示 19 款创世卡，三类卡包与 Editor 共用同一套美术设计。链上结果决定获得哪一款，选择卡包只控制揭晓动画。
- **左上角时钟 → Forecast** 或 **Guide → Weather forecast** 可查看当前农场的天气。点击预报日期查看农业影响。每天游戏时间 06:00 更新，个别读取失败时可重试。
- **Map** 显示当前所在地。点击农场、牧场、市场、酒馆的地标前往目的地，点击 **Camp** 或 **Player market** 可打开对应功能。背包只管理资产与使用道具。

## 管理员抽取

当前 Genesis 管理员激活并完成某类首次铸造后，可在右上角账户菜单选择 **Draw … again**。每次重抽都占用该类别的共享供应量。已抽完、暂停、待抽取或待领取时，界面会标明当前状态。待交付和待领取的结果可从 **Open Genesis packs** 恢复。重抽保留原装备，不会再次发放激活奖励。

## 农场与牧场实测

左上角 **Day ticks** 从 0 走到 899，下一刻进入新的一天。每秒约 5 刻度。**Base #** 独立显示 Base Sepolia 区块高度。激活等待、抽卡冷却和挂单期限按合约规定的真实区块计算。

1. 进入市场 **Workshop**。每个钱包可免费领取水壶、水桶、锄头、锤子、镰刀各一件。领取后损坏或转出，可按最新报价补购或在玩家市场购买。领取、购买和使用均可能发生网络费。
2. 农田初始开放 1 块。点击带锁地块查看费用，依次开拓至 9 块。第 2 块消耗 550 SEED 和 5 点锄头耐久。每把锄头有 100 点耐久，按入包顺序扣除，可连续使用多把。
3. 播种后在农场 **Well** 给水壶打水，随后回到地块选择 **Water plot**。一壶可浇 3 次。首次人工浇水基础增加 10% 进度，之后浇水补充水分。施肥从 **Bag → Use fertilizer** 选择地块。生长条和倒计时使用[链上进度与昼夜倍率](game/growth.mjs)，能否收获以合约为准。
4. 照料周期以播种时锁定的气候调整后时长为准。干旱达到周期的 25% 提醒浇水，50% 使当茬期望产量下降 25%，75% 枯死。已发生的减产无法撤销。默认配置下平原小麦基础周期为 1,800 刻度，约 6 分钟，对应三个节点为 90、180、270 秒。
5. 牧场初始没有开放栏位。依次解锁 3 个牧栏，每次消耗一把锤子，费用分别为 350、1,200、3,200 SEED。每栏可安置 3 只同品种动物。开拓进度属于钱包，换农场后继续保留。
6. 在牧栏界面购买动物后，先进入背包，再选择 **Move from bag** 入栏。干燥天气先用水桶到水井打水，再回牧场补槽。喂食前检查食物和蓄水量。动物从入栏或上次喂食起，满 2 个当地基础生产周期开始饥饿，满 3 个周期死亡。待收取的产物无法阻止饥饿。死亡动物继续占据原槽位，不可喂养、收取或放回背包。选择带有费用的 **Clear spot** 后，核对品种、牧栏、槽位和处理费，确认付款后才释放槽位。费用按该品种官方购价的 5% 向下取整，最低 2 SEED、最高 10 SEED。余额不足时无法发起，活体操作不收处理费。牧场显示当前全部死亡槽位的处理费总额，每次只支付所选槽位的费用。建议起步时至少预留 50 SEED 周转。9 个槽位全部死亡时，逐槽处理合计最多需 90 SEED。这项建议不会限制购买或入栏。
7. 普通降雨和雷雨全天自动浇地、保持水槽蓄满，期间不能额外手动浇水或补槽。自动照料不消耗工具，不占首次人工浇水的进度奖励。雨不会直接加速作物生长。普通雨天成熟的作物期望产量提高 20%。有进行中的连续浇水委托且地里有存活、未成熟的作物时，在 **Tasks** 选择 **Record rain**，一次计入当天所有符合条件的委托。记录仅需网络费。
8. 成熟后回到地块选择 **Harvest**。镰刀初始耐久为 100，每收获或清理一块地扣 1 点，与产量无关。剩余 1 点时会提前提示本次操作将损坏镰刀。无镰刀时不能收获或清理，请前往 **Workshop** 首次免费领取，或按当前报价补购（默认 20 SEED）。因干旱或天气死亡的作物需用 **Clear plot** 清理，消耗同等耐久且没有产物。

## 钱包确认

游戏按账户与链检查 [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792) 原子批量能力。已支持时，领取测试币、授权 1 枚测试币与激活可合成一组。免费抽卡、装备、领取剩余免费工具、授权并开拓，以及购买并播种等操作各自成组。新卡的装配需等待随机回调。升级智能账户由玩家决定，钱包仍可要求额外确认。

动物处理费仅授权给 `Wildlife`，额度不足时只请求该次处理费的精确金额。钱包支持时可将授权与清理合并确认。未支持时按依赖顺序逐笔执行。中断后先查原钱包，客户端按余额、授权和链上状态跳过已完成步骤。拒签不会自动切换到逐笔发送。涉及整套 ERC-1155 资产的操作权限会在确认前说明，玩家可以从市场撤回授权。

## 本地检查和构建

从仓库根目录运行以下命令。基础测试只用 Node.js。合约构建依赖见[合约工程](../../contracts/ver-003/)。

```sh
node --test frontend/ver-003/tests/*.test.mjs contracts/ver-003/admin/garden.test.mjs
node frontend/ver-003/game/world/build.mjs
cd contracts/ver-003
npm ci
npm run build
node admin/build.mjs ../../dist/ver-003-rc3
```

[构建脚本](../../contracts/ver-003/admin/build.mjs)读取 `deployments/84532/ver-003-rc3/` 中的部署记录。未取得该版本的部署记录时，只构建后台，不生成可连接钱包的游戏。正式构建时校验新 ABI 并自动写入部署记录、客户端数据的 SHA-256。场景重建默认使用仓库内共用的 Editor 场景引擎源码。游戏依赖同站根目录的 `editor/art/`、`toolbox/studio/`、`art/` 和 `public/`。把构建结果叠加到保留这些资源的 Pages 站点中。保留根目录游戏、运营台和部署记录。独立渲染测试需要可解析的 `@napi-rs/canvas`，在仓库根目录运行 `node frontend/ver-003/game/world/test.mjs tools/editor/art`。

## 同步场景和定稿

同一浏览器、同一站点可读取 Editor 已保存的场景和 NFT Studio 的定稿。其他设备使用发布快照。钱包交易只使用合约读取结果。编辑器中的图层、图片和显示属性不会改写合约配置。

1. 在工具箱打开[发布核对](../../tools/toolbox/publish/)，检查相对线上版本的变化。导出的 JSON 包含场景差异和定稿清单。新图片及新定稿需先更新相应的素材和目录。
2. 使用 `node frontend/ver-003/tests/design-build.mjs --patch BlockShire-Scenes.json` 应用已审阅的场景变更。从工具源码完整构建时运行 `node frontend/ver-003/tests/design-build.mjs tools/editor/app.html tools/toolbox/catalog.js frontend/ver-003/tests/design-scenes.json`。
3. 复查生成文件，更新受影响的资源版本参数，运行测试，核对桌面与移动视图。将 [工具核对页](../../tools/toolbox/publish/) 部署到 `toolbox/publish/`，与游戏一同发布。跨浏览器重新检查图鉴和交互点。
