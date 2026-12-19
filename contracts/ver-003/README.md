# BlockShire · Ver. 003 RC3

本候选版用于 Base Sepolia（84532）新一轮独立实测。默认 10×。Ver. 001、Ver. 002 继续使用原合约，旧资产、激活和抽取进度不自动迁入。发布源码或静态管理台都不会发起链上交易。

[规则与开局](../../docs/ver-003/README.md) · [农牧经济表](../../docs/ver-003/ECONOMY.zh-CN.md) · [玩家前端](../../frontend/ver-003/) · [定稿素材](../../nft/ver-003/) · [管理台](admin/)

## 合约分工

| 功能 | 实现 | 关键约束 |
| --- | --- | --- |
| 创世与准入 | [Genesis](src/Genesis.sol)、[Admission](src/Admission.sol)、[AttributeRegistry](src/AttributeRegistry.sol) | 普通账户三类各限一次，当前合约所有者可重复真实抽取，不能超出库存。 |
| 时间和天气 | [RoundPolicy](src/RoundPolicy.sol)、[WorldClock](src/WorldClock.sol) | 上线时锁定倍率，游戏日和 UTC 日独立。 |
| 农作物 | [Homestead](src/Homestead.sol)、[GenesisPlan](src/GenesisPlan.sol) | 依据地区周期和逐日天气结算，播种时检查已开拓数量。收获和清理死株各扣 1 点镰刀耐久，清理死株无产出。 |
| 动物 | [Ranch](src/Ranch.sol)、[Wildlife](src/Wildlife.sol) | 保存入栏时的基础周期。喂食、收取和饥饿按位置独立记录。 |
| 开拓与道具 | [Workshop](src/Workshop.sol)、[GenesisAssets](src/GenesisAssets.sol) | 费用与扣耐久在同一交易里完成，越级、报价过期或支付失败全部回滚。 |
| 市场与任务 | [OfficialStore](src/OfficialStore.sol)、[Economy](src/Economy.sol)、[NpcBoard](src/NpcBoard.sol) | 绑定经济模块时开通默认报价，配置新世界时一次性拨付回购池。 |
| 部署 | [Launch](src/Launch.sol)、[执行脚本](scripts/deploy-core.mjs) | 两种测试币随工厂创建，市场同时创建时钟策略与任务板，部署者保留管理权。 |

镰刀使用 Items #7006，类别 15。每个已激活地址可免费领取一把，初始 100 点耐久，补购初价 20 SEED。收割和清理共用 harvest，官方备货不消耗工具。工具转移保留磨损，耐久归零销毁，收获失败整笔回滚。相关回归用例见 [Sickle.t.sol](test/Sickle.t.sol)。

[Ranch](src/Ranch.sol) 将死亡与释放槽位分开处理。客户端从 Wildlife.disposalFee 读取以最小单位计的价格，授权 Wildlife 对应数量的 SEED，再调用 clearDeadAnimalAt 并传入栏位、槽位和报价。合约验证死亡状态和金额，费用进入回购池后才能释放该位置。普通操作不会触发扣费。计费与失败回滚见 [Disposal.t.sol](test/Disposal.t.sol)，错峰死亡耗水见 [WaterAfterDeath.t.sol](test/WaterAfterDeath.t.sol)。

## 构建与测试

在本目录使用 Node.js 22.13+、Foundry 与锁文件中的依赖。默认编译参数见 [foundry.toml](foundry.toml)。部署产物使用 Solidity 0.8.30、Cancun、via IR、优化 runs 1。改变编译参数后需要重测部署体积。

```sh
npm ci
npm run build
npm test
node scripts/economy.mjs --check
node --test admin/*.test.mjs scripts/rounds.test.mjs scripts/public-kit.test.mjs
node --test ../../frontend/ver-003/tests/*.test.mjs
node admin/build.mjs
node scripts/public-kit.mjs
```

集成测试需要 Anvil。部分单元测试使用旧参数构造极端场景。默认开局、定价和收益以 [部署配置](config/genesis.dashboard.json) 和 [可复算模型](scripts/economy.mjs) 为准。静态构建只发布 `deployments/admin/`，不上传本地钱包或私有配置。

## 部署与恢复

[部署、恢复和本地复测手册](ROUNDS.md)

1. 从部署者钱包进入 [Ver. 003 测试部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/)，确认网络、账户和配置摘要。只使用测试 ETH。不要向他人发送私钥、助记词或签名。
2. 检查随机数预算、费用上限和模拟结果。普通钱包执行 17 笔交易。支持并已启用原子批量调用的钱包可合并 4 组操作，完整部署提交 11 次请求。实际提示次数由钱包决定。
3. 每项操作均有验收记录。中断时保留进度文件，用原钱包核对成功收据与仍在处理的批次。未确认结果前不要重复拨款。
4. 完成后保存公开部署记录和 ABI。核对 35 个地址、部署代码、17 项操作、初始回购拨款和 10× 时钟。将匹配文件放到仓库的 `deployments/84532/ver-003-rc3/`，重新构建。管理台构建脚本核对版本和 ABI，给玩家端写入部署记录与数据摘要。
5. 发布新目录并用新钱包实测。已发布版本的入口和凭据不改变。测试币不代表真实美元资产，测试网演练不等同于主网审计。
