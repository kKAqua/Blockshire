# <img src="frontend/brand/BlockShire-sprout.svg" width="36" height="36" align="center" alt=""> BlockShire

像素风链上农场游戏。种植、经营、交易和资产归属由合约记录，前端负责展示与交互。

[进入 Ver. 003](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [进入 Ver. 002](https://kkaqua.github.io/Blockshire/ver-002/play/) · [Ver. 001 原版](https://kkaqua.github.io/Blockshire/) · [打开工具箱](https://kkaqua.github.io/Blockshire/toolbox/) · [中文白皮书](docs/MECHANICS.zh-CN.md) · [English white paper](docs/MECHANICS.en.md) · [更新日志](CHANGELOG.md) · [版本归档](docs/versions.md) · [开发规范](CONTRIBUTING.md)

![Genesis 角色图鉴](nft/ver-002/characters/genesis/Genesis-Portraits.png)

## 版本与部署

| 版本 | 当前用途 | 入口 |
| --- | --- | --- |
| Ver. 001 | 原版游戏和部署记录保留 | [合约](contracts/ver-001/) · [部署记录](deployments/84532/qa-001/) · [ABI](deployments/84532/qa-001/abi.json) |
| Ver. 002 RC1 | Base Sepolia · 1× 已部署，21 笔交易已确认 | [部署记录](deployments/84532/qa-002/) · [合约](contracts/ver-002/) · [NPC、工具与委托](contracts/ver-002/RC1.zh-CN.md) · [配置](contracts/ver-002/config/) |
| Ver. 003 RC5 | Base Sepolia · 初始 10×，12 笔交易，18 项核验通过 | [部署记录](deployments/84532/ver-003-rc5/) · [合约](contracts/ver-003/) · [游戏规则](docs/ver-003/) |
| Ver. 004 RC4 | 候选版 · 待部署 | [照料规则](docs/ver-004/#care) · [商店规则](docs/ver-004/#store) · [合约](contracts/ver-004/) · [Editor 演练](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) |

### Ver. 004 · 秘境路线试玩

[平原石桥](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=0) · [海边码头](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=1) · [雪地石桥](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=2)

点击右上角提示走到石桥或小船，修复后在林间小路尽头或船边主动 Scout。公开练习使用模拟余额。候选合约默认按钱包、地形各收取一次 100 SEED。详见[游戏规则](docs/ver-004/)。

### Ver. 004 RC4 · 牧场照料与商店库存

初始 10× 下，动物入栏或上次进食后约 30 分钟饥饿、1 小时停产、24 小时濒死、72 小时饿死。每个已建牧栏可选付 120 SEED 解锁自动喂食，同栏三只动物共享 48 餐，按进食到期顺序扣粮。同时到期且余粮不足时轮流优先。生产开始至收取前，每到饥饿时吃一餐。收取后空闲时，每到濒死时才吃一餐。自动喂食不启动新生产，也不自动收取。可在 [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 选择 **Play scene → Practice → Try automatic feeding** 给同栏三只鸡存入 6 餐，比较收蛋前后的耗粮速度。

官方回购的农作物和畜产品自动入库并上架。家园管理员可销毁商店库存，优先扣未上架的部分。目标为 Base Sepolia，初始倍率 10×。在新合约部署和核验前，使用 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 的 **Play scene → Practice → Try shop restocking** 练习卖出和买回。旧版账户、余额与进度保留在原合约。

[游戏规则](docs/ver-004/) · [客户端](frontend/ver-004/) · [管理台沙盒](https://kkaqua.github.io/Blockshire/ver-004/#nfts) · [部署准备](https://kkaqua.github.io/Blockshire/ver-004/deploy/) · [部署手册](contracts/ver-004/ROUNDS.md)

### Ver. 003 RC5 · 当前测试版

[游戏规则](docs/ver-003/) · [农牧测算](docs/ver-003/ECONOMY.zh-CN.md) · [合约](contracts/ver-003/) · [玩家客户端](frontend/ver-003/) · [95 款 NFT](nft/ver-003/) · [已部署合约与交易](deployments/84532/ver-003-rc5/)

默认 10×，约 3 分钟为一个游戏日。从一块地起步，使用锄头和锤子逐步解锁九块地与三栏牧场。收获或清理一块地均消耗 1 点镰刀耐久。清理死亡动物每只需支付 2–10 SEED。管理员可从 [NFT 管理](https://kkaqua.github.io/Blockshire/ver-003/#nfts) 选款式，或从 [全局参数](https://kkaqua.github.io/Blockshire/ver-003/#world) 调整时钟、天气、开拓和经济规则。详见[调参范围与生效时间](docs/ver-003/#balance)。

打开 [Ver. 003](https://kkaqua.github.io/Blockshire/ver-003/player.html)，选择 **Connect Wallet** 进入 Base Sepolia。无需手动导入部署文件。[Editor 本机练习](https://kkaqua.github.io/Blockshire/editor/?view=play)无需钱包，练习进度与链上游戏分开。

### Ver. 002 实测

[玩家入口](https://kkaqua.github.io/Blockshire/ver-002/play/) · [运营后台](https://kkaqua.github.io/Blockshire/ver-002/) · [实测说明](docs/MECHANICS.zh-CN.md#rc1-playtest)

在安装钱包的浏览器中打开玩家入口，点击 **Connect Wallet**。客户端自动核验 Base Sepolia 上的合约并恢复进度。新玩家先激活、抽取并装配三件资产。支持原子批量调用的钱包可分阶段合并请求。游戏固定 1×，现实约 30 分钟为一个游戏日。

## 制作与上线

[场景制作](https://kkaqua.github.io/Blockshire/editor/?version=004) → [Ver. 004 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review&version=004)。Ver. 004 沿用 Ver. 003 已定稿的场景和 NFT 素材。公开客户端只读取定稿，练习和链上游戏均不会加载本机草稿。[查看发布流程](frontend/ver-004/#editor)。

维护者可查看[合约模块索引](contracts/ver-004/src/)和[部署记录校验流程](contracts/ver-004/scripts/IMPORT.md)。旧版入口、部署记录和玩家进度独立保留。

## 从这里开始

| 想做什么 | 目录 | 常用入口 |
| --- | --- | --- |
| 修改规则或测试合约 | [contracts/](contracts/) | [版本对照](contracts/README.md) · [Ver. 004 测试](contracts/ver-004/test/) · [Ver. 003 测试](contracts/ver-003/test/) · [Ver. 002 测试](contracts/ver-002/test/) |
| 开发游戏 UI 和交互 | [frontend/](frontend/) | [Ver. 004 客户端](frontend/ver-004/) · [Ver. 003 客户端](frontend/ver-003/) · [Ver. 002 客户端](frontend/ver-002/) · [原版交互](frontend/web/src/) · [游戏素材](frontend/web/art/) · [场景图鉴](frontend/ARTWORK.md) |
| 管理 NFT、组件和元数据 | [nft/](nft/) | [创世角色](nft/ver-002/characters/genesis/) · [组件](nft/components/) · [元数据](nft/ver-002/metadata/) |
| 维护工具箱 | [tools/](tools/) | [场景编辑器](tools/editor/) · [NFT Studio](tools/toolbox/studio/) · [运营后台](tools/toolbox/admin/) |
| 核对链上版本 | [deployments/](deployments/) | [Ver. 003 实测清单](deployments/84532/ver-003-rc5/manifest.json) · [Ver. 002 实测清单](deployments/84532/qa-002/manifest.json) · [Ver. 001 原游戏清单](deployments/84532/current.json) |
| 查阅游戏设计 | [docs/](docs/) | [项目概览](docs/PROJECT.zh-CN.md) · [Project overview](docs/PROJECT.en.md) |
| 检查目录与引用 | [scripts/](scripts/) | [仓库检查](scripts/check-repository.mjs) · [素材路径映射](scripts/asset-paths.mjs) |

## 本地检查

使用 Node.js 22.13 或更新版本，在仓库根目录运行。下面的检查不需要钱包或网络连接。

```sh
node scripts/check-repository.mjs
node frontend/ver-003/tests/design-build.mjs --check
node frontend/ver-004/tests/design-build.mjs --check
node --test contracts/growth.test.mjs frontend/tests/*.test.mjs frontend/ver-002/tests/*.test.mjs frontend/ver-003/tests/*.test.mjs frontend/ver-004/tests/*.test.mjs
```

[前端预览](frontend/README.md) · [工具箱本地启动](tools/README.md) · [NFT 离线校验](nft/README.md) · [合约构建与测试](contracts/README.md)

`master` 维护当前开发内容，并按轮次保留合约和资产记录。线上发布由 [gh-pages](https://github.com/kKAqua/Blockshire/tree/gh-pages) 独立管理。查看[版本归档](docs/versions.md)和[命名与发布规范](CONTRIBUTING.md)。
