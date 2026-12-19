# <img src="frontend/brand/BlockShire-sprout.svg" width="36" height="36" align="center" alt=""> BlockShire

像素风链上农场游戏。种植、经营、交易和资产归属由合约记录，前端负责展示与交互。

[进入游戏](https://kkaqua.github.io/Blockshire/) · [打开工具箱](https://kkaqua.github.io/Blockshire/toolbox/) · [中文白皮书](docs/MECHANICS.zh-CN.md) · [English white paper](docs/MECHANICS.en.md) · [版本归档](docs/versions.md) · [开发规范](CONTRIBUTING.md)

![Genesis 角色图鉴](nft/ver-002/characters/genesis/Genesis-Portraits.png)

## 版本与部署

| 版本 | 当前用途 | 入口 |
| --- | --- | --- |
| Ver. 001 | Base Sepolia 测试轮次，公开游戏仍使用这套合约 | [合约](contracts/ver-001/) · [部署记录](deployments/84532/qa-001/) · [ABI](deployments/84532/qa-001/abi.json) |
| Ver. 002 RC1 | Base Sepolia · 1× 已部署，21 笔交易已确认 | [部署记录](deployments/84532/qa-002/) · [合约](contracts/ver-002/) · [NPC、工具与委托](contracts/ver-002/RC1.zh-CN.md) · [配置](contracts/ver-002/config/) |

### Ver. 002 实测

[玩家入口](https://kkaqua.github.io/Blockshire/ver-002/player.html) · [运营后台](https://kkaqua.github.io/Blockshire/ver-002/) · [实测说明](docs/MECHANICS.zh-CN.md#rc1-playtest)

本轮一个游戏日约 30 分钟。使用普通测试账户，在玩家入口点击 **Join a round**，选择 **Use published round · Base Sepolia**，核对 [Genesis 地址](deployments/84532/qa-002/) 后连接钱包。也可导入[本轮清单](deployments/84532/qa-002/manifest.json)。原游戏入口和 Ver. 001 的部署记录保持不变。

## 从这里开始

| 想做什么 | 目录 | 常用入口 |
| --- | --- | --- |
| 修改规则或测试合约 | [contracts/](contracts/) | [版本对照](contracts/README.md) · [Ver. 002 测试](contracts/ver-002/test/) |
| 开发游戏 UI 和交互 | [frontend/](frontend/) | [交互源码](frontend/web/src/) · [游戏素材](frontend/web/art/) · [场景图鉴](frontend/ARTWORK.md) |
| 管理 NFT、组件和元数据 | [nft/](nft/) | [创世角色](nft/ver-002/characters/genesis/) · [组件](nft/components/) · [元数据](nft/ver-002/metadata/) |
| 维护工具箱 | [tools/](tools/) | [场景编辑器](tools/editor/) · [NFT Studio](tools/toolbox/studio/) · [运营后台](tools/toolbox/admin/) |
| 核对链上版本 | [deployments/](deployments/) | [Ver. 002 实测清单](deployments/84532/qa-002/manifest.json) · [Ver. 001 原游戏清单](deployments/84532/current.json) |
| 查阅游戏设计 | [docs/](docs/) | [项目概览](docs/PROJECT.zh-CN.md) · [Project overview](docs/PROJECT.en.md) |
| 检查目录与引用 | [scripts/](scripts/) | [仓库检查](scripts/check-repository.mjs) · [素材路径映射](scripts/asset-paths.mjs) |

## 本地检查

使用 Node.js 22.13 或更新版本，在仓库根目录运行。下面的检查不需要钱包或网络连接。

```sh
node scripts/check-repository.mjs
node --test contracts/growth.test.mjs frontend/tests/*.test.mjs
```

[前端预览](frontend/README.md) · [工具箱本地启动](tools/README.md) · [NFT 离线校验](nft/README.md) · [合约构建与测试](contracts/README.md)

`master` 维护当前开发内容，并按轮次保留合约和资产记录。线上发布由 [gh-pages](https://github.com/kKAqua/Blockshire/tree/gh-pages) 独立管理。查看[版本归档](docs/versions.md)和[命名与发布规范](CONTRIBUTING.md)。
