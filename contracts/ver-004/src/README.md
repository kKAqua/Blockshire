# Ver. 004 合约索引

[2026-12-25 · 重构和兼容边界](../../../docs/ver-004/OPTIMIZATION.zh-CN.md) · [55 笔回放](../scripts/gas-play.mjs)

[ActionGuard](ActionGuard.sol) 使用 Cancun 瞬态锁。[FarmScope](FarmScope.sol) 独立管理同一交易内的农场选择。[InventoryLens](InventoryLens.sol) 由 VaultFactory 复用，按指定注册表只读解析库存。RoundFactory 负责将 [AnimalAppraisal](AnimalAppraisal.sol) 绑定至当前 Homestead。新增功能先检查运行时代码和包含构造参数的初始化代码余量。

[构建与测试](../README.md#构建与测试) · [部署与恢复](../ROUNDS.md) · [游戏规则](../../../docs/ver-004/README.md) · [农牧经济表](../../../docs/ver-004/ECONOMY.zh-CN.md)

[部署地址与接口对照](../README.md#合约结构) · [合并回归](../test/economy/Consolidation.t.sol)

按要修改的功能查找入口和对应测试。RC4 的编译元数据包含 Solidity 源文件路径。移动源码会改变部署字节码，需同步重建部署包并重新核验。测试按功能分目录，共用的测试合约保留在 [test 根目录](../test/)。

| 功能 | 源码入口与依赖 | 回归测试与关键约束 |
| --- | --- | --- |
| 农场装配和交易 | [FarmRoster](FarmRoster.sol) · [Cropland](Cropland.sol) · [FarmScope](FarmScope.sol) | [Estates](../test/farming/Estates.t.sol) 覆盖零号、休耕和分段成长 |
| 分批发行和信箱 | [PaidDraw](PaidDraw.sol) · [FarmSupport](FarmSupport.sol) | [PaidDraw](../test/genesis/PaidDraw.t.sol) 覆盖跨批、授权、余额、领取与信件 |
| 资产与金库工厂 | [EstateFactory](EstateFactory.sol) · [VaultFactory](VaultFactory.sol) | [TreasuryExits](../test/assets/TreasuryExits.t.sol) 检查提款边界 |
| 部署 | [Launch](Launch.sol) · [RoundFactory](RoundFactory.sol) · [测试币](testnet/TestDollar.sol) | [部署脚本](../scripts/deploy-core.mjs)与[演练手册](../ROUNDS.md)配合使用。切换环境前核对链、所有者及配置。 |
| 激活与创世抽取 | [Admission](Admission.sol) · [Genesis](Genesis.sol) · [DrawPool](DrawPool.sol) · [GenesisPlan](GenesisPlan.sol) · [测试网随机数](testnet/RoundRandomness.sol) | [genesis](../test/genesis/) · 普通账户每类限抽一次。当前所有者可重复抽取，待发放份额与官方库存均计入总量。 |
| 资产与天赋 | [AssetRegistry](AssetRegistry.sol) · [GenesisAssets](GenesisAssets.sol) · [Equipment](Equipment.sol) · [MintController](MintController.sol) · [TriggerRegistry](TriggerRegistry.sol) · [AttributeRegistry](AttributeRegistry.sol) · [Metadata](Metadata.sol) · [Traits](Traits.sol) · [TalentBook](TalentBook.sol) · [TalentLogic](TalentLogic.sol) | [assets](../test/assets/) · 不同系列中相同编号的 NFT 独立授权。更新展示信息与调整天赋分别验证。 |
| 时钟与天气 | [GameTime](GameTime.sol) · [WorldClock](WorldClock.sol) · [RoundPolicy](RoundPolicy.sol) · [WeatherRules](WeatherRules.sol) · [IRoundAccess](IRoundAccess.sol) | [world](../test/world/) · 倍率变更保留已过游戏时间，按真实区块计的铸造窗口独立计算。 |
| 农田与生长 | [Homestead](Homestead.sol) · [GameEngine](GameEngine.sol) · [FarmBalance](FarmBalance.sol) · [FarmRules](FarmRules.sol) · [Growth](Growth.sol) | [farming](../test/farming/) · 播种时记录生长参数。重复浇水可补水，首次生长奖励只结算一次。 |
| 工坊、扩建与收割 | [Workshop](Workshop.sol) · [ItemBalance](ItemBalance.sol) | [workshop](../test/workshop/) · 逐级解锁，支付与工具磨损同步结算。收获和清理死株均消耗镰刀耐久。 |
| 牧场与处置 | [Ranch](Ranch.sol) · [Wildlife](Wildlife.sol) · [农牧参数](FarmBalance.sol) | [ranch](../test/ranch/) · 分位置核对饥饿减产、停产、濒死、死亡及补救。死亡停止耗水，清理费与释放槽位同笔结算。 |
| 自动喂食槽 | [FeedReserve](FeedReserve.sol) · [FarmBalance](FarmBalance.sol) · [Workshop](Workshop.sol) · [Ranch](Ranch.sol) | [喂食槽测试](../test/ranch/Feeder.t.sol) · 费用进入回购池，按地址和已建牧栏解锁。同栏共用储粮，各位置独立计时。核对错峰供餐、同刻缺粮轮转、漏餐、整栏报价、销毁与空栏退粮。 |
| 宠物与来访 | [Bestiary](Bestiary.sol) · [Habitat](Wildlife.sol) | [wildlife](../test/wildlife/) · 来访时锁定食谱和概率。修改配置后核对已有来访及等待随机数的请求。 |
| 交易、回购与委托 | [许愿池与丢弃](WishingPool.sol) · [Marketplace](Marketplace.sol) · [OfficialStore](OfficialStore.sol) · [Economy](Economy.sol) · [Outflow](Outflow.sol) · [NpcBoard](NpcBoard.sol) · [Tavern](Tavern.sol) | [economy](../test/economy/) · [农畜产品库存](../test/assets/ProduceStock.t.sol) · 成交只上架本次回购的数量。付款失败时回滚资产转移、上架和额度扣减。所有者销毁时优先扣未上架库存。 |

## 按功能运行测试

在 `contracts/ver-004/` 完成 `npm ci` 和 `npm run build` 后，可按目录筛选。涉及多个模块时同时运行相关目录。比如改动降雨补水规则，应核对天气、作物、蓄水槽和动物耗水。

```sh
forge test --match-path 'test/world/*.t.sol'
forge test --match-path 'test/farming/*.t.sol'
forge test --match-path 'test/workshop/*.t.sol'
forge test --match-path 'test/ranch/*.t.sol'
```

提交前按[完整测试流程](../README.md#构建与测试)执行全量检查。修改经济参数时，另用 [economy.mjs](../scripts/economy.mjs) 复算默认配置。
