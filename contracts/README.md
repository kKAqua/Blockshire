# 合约与测试轮次

每个轮次都有独立的 Solidity 工程、依赖锁文件、脚本和测试。请从目标版本目录执行构建，避免混用 ABI 和产物。

| 轮次 | 代码来源 | 使用说明 |
| --- | --- | --- |
| [Ver. 001](ver-001/) | [归档提交](https://github.com/kKAqua/Blockshire/tree/1393cf7118c56e67e7e0308b25507a1829e415e0/contracts) | [部署记录](../deployments/84532/qa-001/) · [版本说明](ver-001/README.md) |
| [Ver. 002 RC1](https://github.com/kKAqua/Blockshire/tree/9b3cbed2a5ae27576eb689862fb283529b928cc0/contracts/ver-002/) | [候选提交](https://github.com/kKAqua/Blockshire/tree/3575a990c81aff5515cb71e4c9be62dfd9504ee7/contracts) | [部署记录](../deployments/84532/qa-002/) · [操作说明](ver-002/RC1.zh-CN.md) · [轮次管理](ver-002/ROUNDS.md) · [后台和玩家面板](ver-002/admin/) |
| [Ver. 002 RC2](ver-002/) | 当前候选源码，尚未部署 | [作物照料、实测与版本隔离](ver-002/RC2.zh-CN.md) |

迁移保留了两版 Solidity 源码和测试。配套脚本与文档已按新目录调整。根目录的 [growth.mjs](growth.mjs) 是独立的生长计算参考实现，可通过 [growth.test.mjs](growth.test.mjs) 核对边界条件。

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
