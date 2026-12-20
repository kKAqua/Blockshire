# BlockShire · Ver. 004 秘境路线候选版

[遭遇条件](../../docs/ver-004/BALANCE.zh-CN.md) · [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) · [独立练习](https://kkaqua.github.io/Blockshire/ver-004/play/)

## 广场许愿池候选合约

[WishingPool](src/WishingPool.sol) 使用本轮已有 NFT 和同一套随机数中继。钱包功能需要重新构建和部署本轮合约。旧 RC4 地址与签名包不支持许愿。

### 绑定和备货

1. 在新候选轮完成经济模块和时钟绑定后，以本轮 Genesis 地址为唯一构造参数部署 WishingPool。检查池的 `game()`、`home()`、`store()`、`seed()` 和对应的链上代码。Genesis 所有者调用一次 `bindWishingPool(pool)`，复核双向绑定。独立记录地址、交易、ABI 和代码摘要。新版客户端通过已核验的 `Genesis.wishingPool()` 自动发现合约，确认代码存在并核对池地址、Genesis、官方商店和 SEED 的绑定后开放钱包交互。原有 RC4 部署包不会完成这一步。
2. 家园管理员用 `OfficialStore.stock(asset,id)` 查库存和在售量，调用 `allocateWishes(asset,id,units)` 从未上架库存划拨。角色、宠物按 ERC-721 单件划拨，房屋、农场、农牧产品和道具按 ERC-1155 份数划拨。已上架的数量要先下架。每次同时最多 32 种“合约地址 + 代币编号”组合，空位可复用。管理员可用 `returnStock(index,asset,id,units)` 将未中奖的库存退回原商店。存在待开奖请求时禁止变更奖池。
3. 通过 `treasury()` 读取总 SEED、NFT 数量、按官方售价估值的 SEED 和剩余可许愿份数。SEED 与估值采用 18 位小数。NFT 按商店、许愿池和五个合成金库内的六个游戏合集逐件计数，扣除已经中奖但还未领取的份额。SEED 另含回购池和激活金库。对于较大合集，可在同一区块用 `reserveBalance()`、`available()` 和 `inventoryPage(cursor,limit)` 查询，游标从 0 开始，最后一页返回的 next 为 0。总库存包含在售及合成库存，实际可抽范围仅为已划拨的份额。
4. 新请求遵循 `RoundPolicy` 的官方商业开关 4。启用前检查中继的原生代币预付余额和单次费用上限。运营时需控制划拨量和回购预算，连续捐赠可耗尽可抽库存。关闭新交易不影响已付款的交付。

### 付款、开奖与补领

- `status(player)` 返回激活状态、激活后累计游戏刻、未结请求编号和可领取标记。以真实激活区块为起点，`RoundPolicy.wishTickAt` 按历史速率分段累计。游戏月为 30 × 900 刻，要求严格大于 27,000 刻。持续 10× 时最早可用区块为激活高度加 2,701。既有农牧时钟不变。
- 向本轮 WishingPool 精确授权 1、5 或 10 SEED，调用 `wish(uint8)` 时传整币数。付款进入官方回购池，锁定一份库存和本次售价，随机数提交失败整笔回滚。每个地址在上次交付前只能有一个在途请求。
- 单件权重为 `max(1, floor(10^36 / (官方售价最小单位 + (捐赠额 − 1) × 10^18)))`，同款总权重再乘剩余数量。高额捐赠缩小高低价单件间的概率差距。每次只发一件实际库存。
- 使用 `latest(player)`、`wishes(id)` 检查结果。状态 1 等待，2 可领取，3 已交付。中继请求键由 `vrfId(Genesis, 2^255 | id)` 查询。已缓存的随机数可在中继调用 `deliver(key)` 重送。回调按请求顺序结算，`settle()` 可推进已收到随机数的队列。接收失败时，`claim(id)` 只向原捐赠者交付原中奖物品。上述恢复路径均不重抽、不重复收费。
- [专项测试](test/economy/WishingPool.t.sol)可通过 `forge test --match-contract '^WishingPoolTest$' -vvv` 运行。上线前另在新轮次实测完整钱包授权、真实随机回调和故障恢复。

## 侦察与修复

[Habitat](src/Wildlife.sol) 的 `repaired(player, region)` 记录本轮每个玩家在各地形的通行状态。平原、海岸和雪地依次编号 1、2、3。读取 `repairPrice()` 后，以最小单位精确授权 Habitat，传入地形与整 SEED 报价调用 `repair(expectedRegion, expectedPrice)`。费用转入官方商店。报价、地形变化或已付费时回滚。管理员调用 `setRepairPrice(price, expectedPetRevision)`，可设为 1–9,999，默认 100。

`Wildlife.scout()` 在 Habitat 预留候选名单前验证已修复。该步骤独立于条件查询，付款不会自动发起侦察。见 [修复测试](test/wildlife/Repair.t.sol)。

本候选版合并了五宠、单次抽卡和共享喂食槽，尚未部署到测试网。已发布的旧钱包包和地址不能用于本构建。

## 继承的单次抽卡方案

本候选版基于 RC4。保留现有部署包和已经绑定的轮次。当前 [Editor 演练](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&draw=1) 不发送交易。钱包启用前必须用新的版本标识重新构建、部署、绑定并验收整套模块，不能将旧 RC4 的地址或签名包当作本候选版产物。

## 合约与验收

- 已激活账户调用 `Genesis.drawGenesisBundle(uint8 mask)`。角色、房屋和农场的位值分别为 1、2 和 4，完整组合为 7。仅允许 1–7。每个指定类别都必须仍可抽取。任一项不满足或预付随机请求失败时，整笔交易及其中所有预留回滚。激活和授权单独处理。
- 各池继续使用独立请求、供应上限和随机回调。按 `bundled(requestId)` 标记首次自动装配意愿。收到资产后核实所有权，保留已有装备及农场使用限制。自动装配失败不会撤销铸造。安全接收失败继续保留原结果供领取，禁止重抽。普通单抽、备货和管理员追加抽取不触发自动装配。
- 使用 [Foundry 用例](test/genesis/GenesisBundle.t.sol) 验证反序交付、零号资产、重复请求、缺货、非本人调用和等待期间收到的礼物。使用 [本地轮次测试](scripts/rounds.test.mjs) 对照普通单抽与一次提交三张，通过 Mock Wrapper 完成真实合约交互。新部署前需复核预付余额足以支持三次请求，完成真实钱包与随机回调演练。

### 构建隔离

单次抽卡分支的持续集成固定使用 Linux、Foundry v1.11.0 与 Solidity 0.8.30。测试链的 FarmBalance 运行码与同环境的 [RC4 源码](https://github.com/kKAqua/Blockshire/commit/f14509b44b7670836e865e1093652609872cf046) 重建结果一致。既有公开包与该环境重建的产物摘要不同，不能互换。测试只使用固定的候选构建摘要与临时目录。正式导入命令继续校验原发布包，拒绝候选版。此候选版不直接制作对外签名包。

## Ver. 004 RC4 基线说明

[中文白皮书](../../docs/ver-004/) · [English](../../docs/ver-004/MECHANICS.en.md) · [模块索引](src/) · [管理台](admin/) · [部署与恢复](ROUNDS.md) · [玩家客户端](../../frontend/ver-004/)

**待部署候选版。** 本版沿用 [RC1](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/) 的商店规则、[RC2](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/) 的照料时限和既有 NFT 素材。延续 [RC3](https://github.com/kKAqua/Blockshire/tree/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/contracts/ver-004/) 的进食时间，把储粮和结算改为同栏共享。需要独立部署。旧版地址、库存、挂单、余额、授权和进度不迁移。

### 农牧参数实例

[BalanceFactory](src/FarmBalance.sol) 使用 OpenZeppelin 的 ERC-1167 最小代理为每个家园创建独立的 FarmBalance 实例。可通过 `BalanceFactory.implementation()` 查询固定的逻辑合约地址。每个实例在创建交易内完成初始化并锁定与家园的关联，配置、喂食槽解锁记录与储粮分开保存。逻辑合约不能升级。玩家和管理员应使用当前家园的 `balanceRules()` 地址操作。此结构无需额外的钱包部署步骤。

## 牧场照料与自动喂食槽

[动物照料规则](../../docs/ver-004/README.md#care)使用游戏刻计时。初始 10× 时，入栏或上次进食后 30 分钟饥饿，1 小时停产，24 小时濒死，72 小时饿死。生产仍按品种和地形计算。加速饲料只缩短当轮生产时间。

- [FarmBalance](src/FarmBalance.sol) 的 `animalCare` 提供品种设置，`penFeeding` 提供当前栏锁定的参数。空栏进第一只动物时确定照料规则，清空再入栏后更新。管理操作见[管理台](admin/)。
- 玩家按 `feederPrice()` 的整 SEED 报价确认解锁费，按对应的代币最小单位授权 FarmBalance，再调用 `unlockFeeder(slot, expectedPrice)`。初始 120 SEED 进入回购池。可用 `feederUnlocked(player, slot)` 查验。该权限跟随地址和栏号，覆盖三个位置。
- [FeedReserve](src/FeedReserve.sol) 是 FarmBalance 继承的抽象合约。每栏最多 3 只同品种动物共用 48 餐。管理员可按品种设为 1–144 餐，首只入栏时锁定。BalanceFactory 提供只读的 `FeedPlanner` 计算逻辑，储粮、各只动物的进食时间和轮转位置保存在家园自己的 FarmBalance 实例中。
- `feedStock(address player, uint8 slot)` 返回 `(uint16 meals, uint256 revision, uint8 eligible)`。前两项为整栏剩余餐数与当前版本。最后一项是按位置编码的三位掩码，最低位对应第一个位置。例如 `5` 表示位置 1 和 3 可参与后续供餐。掩码为零时不能存粮。
- `feederState(address player, uint8 slot, uint8 position)` 返回 `(uint8 stage, uint256 lastFed, uint256 nextMeal)`，分别表示该位置的照料阶段、最近进食游戏刻和按当前储粮及全栏进度预计能分到的下一餐。即使本栏仍有余粮，也可能在该动物到点前用完，此时 `nextMeal` 为零。用 `animalAt` 确认有动物并读取 `ready`，用 Workshop 的 `penRules` 读取食物和每餐份数。
- 玩家直接调用 Farm 的 `safeTransferFrom`，将农作物 NFT 单笔转入 FarmBalance，编号为 `4000 + food`，数量为餐数乘以每餐份数。附带数据为 `abi.encode(uint8(slot), uint256(revision), uint16(expectedMeals), uint8(portion))`。`expectedMeals` 为转入前查询到的整栏余粮。版本、余粮或每餐份数变化时，重新读取并核对报价后再存粮。
- `ready != 0` 时生产已启动且未收取，在饥饿门槛吃一餐。`ready == 0` 时动物空闲，在濒死门槛才吃。各只从入栏或最近一餐独立计时，收取和存粮都不重置。漏餐不补。生产中已饿先结算，空闲已濒死需要手动喂食。
- 到期早的先吃。同刻缺粮时按位置循环分配，首次从位置 1 开始，跳过未到点或空缺的位置。下次同刻缺粮从上次最后分到一餐的位置之后开始。粮足时不改变轮转顺序。
- `withdrawFeed(uint8 slot)` 一次取回整栏余粮。移出或清理一只后若栏中仍有动物，余粮留在栏中。清空最后一个位置自动退粮并重置轮转，保留解锁权限。`FeedStored`、`FeedConsumed` 和 `FeedReturned` 事件按牧栏记录农作物份数。状态变更时结算已吃掉的粮，无需逐餐发交易。查询余粮使用 `feedStock`，因为合约余额可能包含已消耗但尚未销毁的粮。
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

按[部署手册](ROUNDS.md)独立核对 Base Sepolia 的 RC4 计划。部署完成并确认链上状态后，按[导入说明](scripts/IMPORT.md)保存本版公开清单与 ABI，重新构建并验收前端。Ver. 003 的清单和站点继续保留。
