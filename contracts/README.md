# 合约与测试轮次

每个轮次都有独立的 Solidity 工程、依赖锁文件、脚本和测试。请从目标版本目录执行构建，避免混用 ABI 和产物。

| 轮次 | 代码来源 | 使用说明 |
| --- | --- | --- |
| [Ver. 004 RC3](ver-004/) | 基于 Ver. 003 RC5，待独立部署 | [库存规则](../docs/ver-004/#store) · [模块索引](ver-004/src/) · [部署与恢复](ver-004/ROUNDS.md) |
| [Ver. 001](ver-001/) | [归档提交](https://github.com/kKAqua/Blockshire/tree/1393cf7118c56e67e7e0308b25507a1829e415e0/contracts) | [部署记录](../deployments/84532/qa-001/) · [版本说明](ver-001/README.md) |
| [Ver. 003 RC5](ver-003/) | [Base Sepolia 已部署，初始 10×](../deployments/84532/ver-003-rc5/) | [部署与恢复](ver-003/ROUNDS.md) · [农牧测算](../docs/ver-003/ECONOMY.zh-CN.md) |
| [Ver. 002 RC1](ver-002/) | [候选提交](https://github.com/kKAqua/Blockshire/tree/3575a990c81aff5515cb71e4c9be62dfd9504ee7/contracts) | [部署记录](../deployments/84532/qa-002/) · [操作说明](ver-002/RC1.zh-CN.md) · [轮次管理](ver-002/ROUNDS.md) · [后台和玩家面板](ver-002/admin/) |

## Ver. 003 RC5

[模块索引](ver-003/src/)按业务关联源码和测试。进入 `contracts/ver-003/`，依次运行 `npm ci`、`npm run build`、`npm run check:contracts` 和 `npm test`。预检核对生产合约、嵌套工厂、构造参数和字节码大小。发布次序见[部署与恢复](ver-003/ROUNDS.md)和[部署记录导入](ver-003/scripts/IMPORT.md)。

## 历史工程

各版 Solidity 源码和测试分开保存。配套脚本与文档已按新目录调整。根目录的 [growth.mjs](growth.mjs) 是独立的生长计算参考实现，可通过 [growth.test.mjs](growth.test.mjs) 核对边界条件。

## Ver. 002 本地验证

先按[版本说明](ver-002/README.md)准备 Node.js 和 Foundry。在仓库根目录运行以下命令。

```sh
cd contracts/ver-002
npm ci --ignore-scripts
npm run build
npm test
npm run admin:test
BLOCKSHIRE_ART=repo npm run test:rounds
```

最后一项需要本地 Anvil。使用 `BLOCKSHIRE_ART=repo` 可直接读取本仓库的 [NFT 目录](../nft/) 和[游戏素材](../frontend/web/art/)。外部历史素材包仍可传入原有的 art 目录。

本地构建与公开发布分开进行。新轮次完成部署与核验后再更新 [deployments/](../deployments/) 和前端配置。
