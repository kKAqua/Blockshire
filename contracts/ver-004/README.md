# BlockShire · Ver. 004 RC3 合约

[中文白皮书](../../docs/ver-004/) · [English](../../docs/ver-004/MECHANICS.en.md) · [模块索引](src/) · [管理台](admin/) · [部署与恢复](ROUNDS.md) · [玩家客户端](../../frontend/ver-004/)

**待部署候选版。** 本版沿用 [RC1](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/) 的商店规则、[RC2](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/) 的照料时限和既有 NFT 素材。喂食槽改为根据生产状态自动供餐，需要独立部署。旧版地址、库存、挂单、余额、授权和进度不迁移。

### 农牧参数实例

[BalanceFactory](src/FarmBalance.sol) 使用 OpenZeppelin 的 ERC-1167 最小代理为每个家园创建独立的 FarmBalance 实例。可通过 `BalanceFactory.implementation()` 查询固定的逻辑合约地址。每个实例在创建交易内完成初始化并锁定与家园的关联，配置、喂食槽解锁记录与储粮分开保存。逻辑合约不能升级。玩家和管理员应使用当前家园的 `balanceRules()` 地址操作。此结构无需额外的钱包部署步骤。

## 牧场照料与自动喂食槽

[动物照料规则](../../docs/ver-004/README.md#care)使用游戏刻计时。初始 10× 时，入栏或上次进食后 30 分钟饥饿，1 小时停产，24 小时濒死，72 小时饿死。生产仍按品种和地形计算。加速饲料只缩短当轮生产时间。

- [FarmBalance](src/FarmBalance.sol) 的 `animalCare` 提供品种设置，`penFeeding` 提供当前栏锁定的参数。空栏进第一只动物时确定照料规则，清空再入栏后更新。管理操作见[管理台](admin/)。
- 玩家按 `feederPrice()` 的整 SEED 报价确认解锁费，按对应的代币最小单位授权 FarmBalance，再调用 `unlockFeeder(slot, expectedPrice)`。初始 120 SEED 进入回购池。可用 `feederUnlocked(player, slot)` 查验。该权限跟随地址和栏号，覆盖三个位置。
- [FeedReserve](src/FeedReserve.sol) 是 FarmBalance 继承的抽象合约。`feederState(player, slot, position)` 返回 `(stage, lastFed, meals, nextMeal)`，分别是阶段、最近进食游戏刻、剩余餐数和下次自动进食游戏刻。用 `animalAt` 确认位置有动物并读取生产到期刻 `ready`。从 Workshop 的 `penRules` 读取当前栏食物类型及每餐份数。
- 玩家直接调用 Farm 的 `safeTransferFrom`，将农作物 NFT 单笔转入 FarmBalance，编号为 `4000 + food`，数量为餐数乘以每餐份数。附带数据使用 `abi.encode(uint8(slot), uint8(position), uint256(lastFed), uint8(portion), uint256(ready))`。最近进食时间或生产到期刻发生变化后，需重新读取状态并确认存粮。
- `ready != 0` 表示生产已启动且未收取，须在饥饿前存粮，达到饥饿门槛就吃一餐。`ready == 0` 表示空闲，须在濒死前存粮，达到濒死门槛才吃。收取先结算当前周期消耗的粮，再从最近进食时刻开始计算空闲间隔。存粮和收取均不重置进食时间。
- 查询按游戏刻推算已消耗的餐数，无需逐餐发交易。合约在本位置下次存粮、取粮、手动投喂、收取或退出时结算，销毁已消耗的农作物。`withdrawFeed(slot, position)` 只取回尚未消耗的粮食，退出时也会退回余粮。事件 `FeedStored`、`FeedConsumed` 和 `FeedReturned` 的数量单位均为农作物份数。结算前合约持仓可能包含已吃掉的粮。
- [Ranch](src/Ranch.sol) 与 [Workshop](src/Workshop.sol) 分别处理动物状态和生产资源。自动进食不会启动新一轮生产或代收产物。生产需要玩家手动投喂，检查水位并消耗本轮食物。天气死亡和饥饿死亡均须按位置付费清理。

## 官方商店

[OfficialStore](src/OfficialStore.sol) 持有 NFT，同一文件中的 BuybackTreasury 持有回购用的 SEED。农场合约发行的 ERC-1155 农作物和畜产品分别属于 `Crop` 与 `Product`。

- 玩家卖给官方时，商店收到原 NFT，按成交数量追加上架，回购池支付 SEED。任一步失败则整笔回滚。NPC 业务权限、报价版本、数量限制和每日 SEED 预算继续生效。
- 玩家向官方购买时，商店交付在售库存，付款进入回购池。当日已用额度保持不变。手动铸入或直接转入商店的货物仍需管理员单独上架。其他类别沿用旧规则。
- 家园所有者可通过 `burnProduce(id, units, expectedHeld, expectedListed)` 永久销毁商店持有的上述两类库存。合约先校验库存与在售量，然后优先扣除未上架份额。只想暂停销售时使用 `listChecked` 调整在售总量。详见[库存操作和事件](admin/)。

库存查询使用 `stock(address(home.farmGoods()), id)`。客户端应在成交或管理交易确认后重新读取库存、在售数量和报价。示例见[小麦回购与再销售](../../docs/ver-004/README.md#store)。

## 构建与测试

在本目录使用 Node.js 22.13+ 和 Foundry，集成测试需要 Anvil。[编译配置](foundry.toml)使用 Solidity 0.8.30、Cancun、via IR、优化次数 1。改变编译参数或合约代码后，重新检查字节码体积与发布摘要。

```sh
npm ci
npm run build
npm run check:contracts
npm test
node scripts/economy.mjs --check
node --test admin/*.test.mjs scripts/*.test.mjs
node --test ../../frontend/ver-004/tests/*.test.mjs
node admin/build.mjs
node scripts/public-kit.mjs
```

初始数值见[后台预设](config/genesis.dashboard.json)，默认经济模型见[农牧测算](../../docs/ver-004/ECONOMY.zh-CN.md)。构建管理台和部署页只生成本地静态文件。部署前可用 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 无钱包练习。

## 部署与恢复

按[部署手册](ROUNDS.md)独立核对 Base Sepolia 的 RC3 计划。部署完成并确认链上状态后，按[导入说明](scripts/IMPORT.md)保存本版公开清单与 ABI，重新构建并验收前端。Ver. 003 的清单和站点继续保留。
