# BlockShire · Ver. 003 RC5

RC5 已部署至 Base Sepolia（84532），初始 10×。[12 笔交易和 18 项操作](../../deployments/84532/ver-003-rc5/)已完成核验，可直接[连接钱包实测](https://kkaqua.github.io/Blockshire/ver-003/player.html)。Ver. 001、Ver. 002 继续使用原合约，旧资产、激活和抽取进度不自动迁入。发布源码或静态管理台都不会发起链上交易。

[合约索引与分组测试](src/README.md) · [部署与恢复](ROUNDS.md) · [公开部署记录导入](scripts/IMPORT.md) · [规则与开局](../../docs/ver-003/README.md) · [农牧经济表](../../docs/ver-003/ECONOMY.zh-CN.md) · [玩家前端](../../frontend/ver-003/) · [定稿素材](../../nft/ver-003/) · [管理台](admin/README.md)

首次构建请先阅读[构建与测试](#构建与测试)。完成 `npm run build` 后，用 `npm run check:contracts` 离线核验源码与编译产物、合约体积和部署接口。这个检查不会连接钱包或发送交易。

## 合约分工

| 功能 | 实现 | 关键约束 |
| --- | --- | --- |
| 创世与准入 | [Genesis](src/Genesis.sol)、[Admission](src/Admission.sol)、[AttributeRegistry](src/AttributeRegistry.sol) | 普通账户三类各限一次，当前合约所有者可重复真实抽取，不能超出库存。 |
| 时间和天气 | [RoundPolicy](src/RoundPolicy.sol)、[WorldClock](src/WorldClock.sol) | 倍率可调，保留已过游戏刻，游戏日和 UTC 日独立。 |
| 农作物 | [Homestead](src/Homestead.sol)、[GenesisPlan](src/GenesisPlan.sol) | 依据地区周期和逐日天气结算，播种时检查已开拓数量。收获和清理死株各扣 1 点镰刀耐久，清理死株无产出。 |
| 动物 | [Ranch](src/Ranch.sol)、[Wildlife](src/Wildlife.sol) | 保存入栏时的基础周期。喂食、收取和饥饿按位置独立记录。 |
| 开拓与道具 | [Workshop](src/Workshop.sol)、[GenesisAssets](src/GenesisAssets.sol) | 费用与扣耐久在同一交易里完成，越级、报价过期或支付失败全部回滚。 |
| 市场与任务 | [OfficialStore](src/OfficialStore.sol)、[Economy](src/Economy.sol)、[NpcBoard](src/NpcBoard.sol) | 绑定经济模块时开通默认报价，配置新世界时一次性拨付回购池。 |
| 部署 | [Launch](src/Launch.sol)、[执行脚本](scripts/deploy-core.mjs) | 两种测试币随工厂创建，市场同时创建时钟策略与任务板，部署者保留管理权。 |

镰刀使用 Items #7006，类别 15。每个已激活地址可免费领取一把，初始 100 点耐久，补购初价 20 SEED。收割和清理共用 harvest，官方备货不消耗工具。工具转移保留磨损，耐久归零销毁，收获失败整笔回滚。相关回归用例见 [Sickle.t.sol](test/workshop/Sickle.t.sol)。

[Ranch](src/Ranch.sol) 将死亡与释放槽位分开处理。客户端从 Wildlife.disposalFee 读取以最小单位计的价格，授权 Wildlife 对应数量的 SEED，再调用 clearDeadAnimalAt 并传入栏位、槽位和报价。合约验证死亡状态和金额，费用进入回购池后才能释放该位置。普通操作不会触发扣费。计费与失败回滚见 [Disposal.t.sol](test/ranch/Disposal.t.sol)，错峰死亡耗水见 [WaterAfterDeath.t.sol](test/ranch/WaterAfterDeath.t.sol)。

[创世抽取与后续世代](GENERATIONS.md) · [工具、生产与用水](INVENTORY.md) · [天赋配置与继承](TALENTS.md)

## 上线后调整 NFT 数值

[农牧参数](src/FarmBalance.sol)由 Homestead 创建。查 `balanceRules()` 获得地址。工具、消耗品和合成参数见 [ItemBalance](src/ItemBalance.sol)，入口位于 TalentLogic。宠物的来访与食谱由 [Habitat](src/Wildlife.sol) 管理。角色、房屋、农场与宠物天赋沿用 [TalentBook](src/TalentBook.sol)。[玩家规则及生效时间](../../docs/ver-003/README.md#balance)说明各入口和已有物品的处理。

回归用例覆盖 [作物](test/farming/FarmBalance.t.sol)、[牧场](test/ranch/RanchBalance.t.sol)、[工具与合成](test/workshop/ItemBalance.t.sol) 和 [宠物](test/wildlife/PetBalance.t.sol)。默认配置已验证水井收支，改变周期、饲料和收益等参数后需用对应数值重新测算。

## 构建与测试

在本目录使用 Node.js 22.13+、Foundry 与锁文件中的依赖。默认编译参数见 [foundry.toml](foundry.toml)。部署产物使用 Solidity 0.8.30、Cancun、via IR、优化 runs 1。改变编译参数后需要重测部署体积。

```sh
npm ci
npm run build
npm run check:contracts
npm test
node scripts/economy.mjs --check
node --test admin/*.test.mjs scripts/rounds.test.mjs scripts/public-kit.test.mjs scripts/import-deployment.test.mjs
node --test ../../frontend/ver-003/tests/*.test.mjs
node admin/build.mjs
node scripts/public-kit.mjs
```

集成测试需要 Anvil。部分单元测试使用旧参数构造极端场景。默认开局、定价和收益以 [部署配置](config/genesis.dashboard.json) 和 [可复算模型](scripts/economy.mjs) 为准。静态构建只发布 `deployments/admin/`，不上传本地钱包或私有配置。

## 部署与恢复

[部署、恢复和本地复测手册](ROUNDS.md)

1. 从部署者钱包进入 [Ver. 003 测试部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/)，确认网络、账户和配置摘要。只使用测试 ETH。不要向他人发送私钥、助记词或签名。
2. 检查随机数预算、费用上限和模拟结果。普通钱包执行 18 笔交易。支持并已启用原子批量调用的钱包可合并 4 组操作，完整部署提交 12 次请求。实际提示次数由钱包决定。
3. 每项操作均有验收记录。中断时保留进度文件，用原钱包核对成功收据与仍在处理的批次。未确认结果前不要重复拨款。
4. 完成后保存公开部署记录和 ABI。核对 37 个地址、部署代码、18 项操作、初始回购拨款和 10× 初始倍率。按[导入手册](scripts/IMPORT.md)先只读核对，通过后再写入仓库根目录下的 `deployments/84532/ver-003-rc5/`，重新构建。管理台构建脚本核对版本和 ABI，给玩家端写入部署记录与数据摘要。
5. 发布新目录并用新钱包实测。已发布版本的入口和凭据不改变。测试币不代表真实美元资产，测试网演练不等同于主网审计。

## 历史资料

[QA-002 草稿](QA-002.md) · [Ver. 002 机制草稿](MECHANICS.md) · [Ver. 002 RC1](RC1.zh-CN.md) · [Ver. 002 RC2 设计稿](RC2.zh-CN.md)

这些文件保留原路径供追溯。Ver. 003 的开局参数和操作步骤以本页链接的 RC5 文档为准。
