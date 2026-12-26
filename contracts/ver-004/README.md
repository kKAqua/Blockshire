# BlockShire · Ver. 004 创世 13 人经济候选版

[Ver. 004 · 合约重构、Gas 实测与安全复核](../../docs/ver-004/OPTIMIZATION.zh-CN.md)　沿用 Genesis 13 定稿规则和参数。存储布局已变更，适用于独立部署的新世界。

[经济制度](../../docs/ver-004/MONETARY.zh-CN.md) · [规则计算库](src/economy/NextEconomy.sol) · [专项测试](test/economy/NextEconomy.t.sol)

本目录是新轮次源码。经济规则通过 [MonetaryPolicy](src/MonetaryPolicy.sol) 接入实际交易、财政和结算。历史部署保留原合约与原账本，以下规则只适用于启用了新策略的轮次。

[酒馆活体收购](../../docs/ver-004/LIVESTOCK.zh-CN.md#tavern) · [遭遇条件](../../docs/ver-004/BALANCE.zh-CN.md) · [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) · [独立练习](https://kkaqua.github.io/Blockshire/ver-004/play/)

## 多农场与分批发行

[白皮书](../../docs/ver-004/) · [农场装配](src/FarmRoster.sol) · [作物账本](src/Cropland.sol) · [分批抽取](src/PaidDraw.sol)

每个钱包用一个角色管理最多三个同时装配的农场，默认同款一座。可拥有更多。房屋固定规格，每个可玩的农场独占一套。角色、农场和房屋分别持有，卸下角色或房屋保留农场。更换前按旧组合结算，卸下农场后地里继续自然生长，动物自动出栏。已开土地、牧栏、喂食槽、通路和在田作物随农场编号转移。角色、房屋、动物、宠物和余粮各归原主。

创世人物共 13 位。房屋三款上限 24 / 12 / 3，农场三款各 13。首发后可从剩余额度开启付费批次，同一时间最多一批。管理员指定合集、款式权重、币种、单价和数量。已装配房屋按批次收到通知，玩家在广场许愿池进入抽卡页。付费抽卡不消耗许愿次数，款项直接进主金库。任何提款都应核对合约角色、币种精度、实际可用量和接收地址。

核对待售农场时，以同一区块的所有者、资产编号和挂单版本为准。查当前农场或闲置农场可直接调用 `Cropland.inspectToken(key, plot)`。如卖家已装配多座农场而当前选中了另一座，用只读 `eth_call`，将 `from` 设为卖家地址，通过 `FarmRoster.preview(key, cropland, data)` 读取 `Cropland.inspect(seller, plot)`。此查询无需签名、不会切换卖家的操作对象。成交前重新核对，成熟、缺水和寿命仍按游戏时间推进。

## SEED 的发行、回流和销毁

新轮次创建 SEED 时供应量为零。管理员在 `configureRound` 后部署 `MonetaryPolicy(seed, officialStore)`，调用 `Seed.bindMonetary(policy)` 和 `MonetaryPolicy.initialize()`，核对资金、实物储备和 NPC 模板后再开放激活。初始化只执行一次，默认存量上限 **240,000 SEED**，开服发行 **77,000 SEED**。

| 初始用途 | SEED | 核对方法 |
| --- | ---: | --- |
| 16 种作物、11 种畜产品的独立商品池 | 73,000 | 逐个核对 `pools(id)` 及策略地址的 ERC-1155 库存，合计 7,096 份 |
| 公共支出 | 2,000 | `npc()` 包含已接受任务的预留款，查询 `reservedRewards()` 单列 |
| 战略储备 | 1,500 | `strategy()`，调度须经 72 小时公示 |
| 运营 | 500 | `ops()`，按用途调用 `withdrawOperations(to, amountWei, purpose)` |

策略账本以 0.01 SEED 为单位，钱包转账、成交报价和提款金额使用 18 位小数。尚未发行的 163,000 SEED 没有对应余额。市场本金、已承诺奖励和许愿托管款不能作为运营款提走。每日结算按交易税与已到账收入分账，默认商品池、公共支出、战略储备、运营和销毁依次为 75%、10%、5%、5%、5%。公共与战略储备达到目标后，新分配超额回流商品池。

最近 7 个已结束的 UTC 日中，每座发生过有效收获或畜产的农场每天只计一次。活跃度取日均有效农场数除以 13，最大为 1。每日新增额度取 1,000、剩余发行空间、剩余空间 × 0.75% × 活跃度三者中的最小值，向下取整。每 6 小时按合格缺口先用回流资金、再按已开放额度补池。错过的日期不补发。收获与加工只记录实物和任务进度，个人没有额外挖矿奖励。

**Base Sepolia 新轮次尚未部署，回购池和许愿池均未创建。** 使用[USDC 新轮次部署包](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)（`ver-004/usdc-deploy/`）核对计划。[历史部署包](https://kkaqua.github.io/Blockshire/ver-004/deploy/)（`ver-004/deploy/`）仅用于核对和恢复旧版进度。

## 测试 USDC 激活

- Base Sepolia（84532）只接受 Circle 官方测试 USDC，地址为 `0x036CbD53842c5426634e7929541eC2318f3dCF7e`。部署清单统一使用 `USDC` 角色，通过 `IERC20Metadata` 读取外部代币，核对 6 位小数。该网络不部署测试稳定币，不开放 USDT。
- 按 [Admission](src/Admission.sol) 查询最新激活价和版本，默认 1 测试 USDC，向 Genesis 精确授权后调用 `activate(token, expectedPrice, expectedVersion)`。激活款进入主金库，单独记账。
- 激活和角色首装均支付 **0 SEED**。新合约不再锁定现金报价，也没有现金补领或欠款。所有已激活钱包均可在许愿池参加付费抽卡，包括没有角色的钱包。
- 仅本地链（31337）额外独立部署一枚 `MockUSDC`，清单仍使用 `USDC` 角色，不部署 `MockUSDT`。

### 角色绑定的起步播种

1. 任意世代角色首次装配时，`PaidDraw.everEquipped(tokenId)` 变为真并记录首装钱包。没有农场时不会丢失资格。
2. 首装钱包装配该角色、农场及其房屋后，按常规 `Homestead.plant(plot, crop)` 播种。首次成功播下当地入门作物时，锁定完整农场编号和当时的配给次数，同时扣减第一次。默认平原小麦 6 次、海岸甘蔗 4 次、高地土豆 3 次。管理员可用 `FarmBalance.setStarterCounts(plains, coast, highlands, expectedRevision)` 逐地形设置 0–12，0 表示暂停新分配。调整不追溯已绑定的次数。
3. 同钱包、同角色、同一农场和指定作物优先用起步次数。其他种植按原规则消耗背包种子。起步次数不能出售、交委托、投入许愿池或随转售转给买家。角色转手、重新装配和切换农场均不刷新次数。水壶、水桶、锄头、锤子和镰刀共用工坊每钱包各一次的免费领取记录。
4. 自首次成功绑定起 7 个现实日内，若所有起步播种已结算、全部失收且无成功收获，可在原农场免费补种同作物一次。加速只改变游戏刻。界面从 `starterPlanting(id)` 和 `starterRecovery(id)` 读取绑定关系、余额、待结算株数、成功收获记录和补种期限。见 [角色权益与补种测试](test/genesis/CharacterRights.t.sol)。

### 角色名称与首次装配

每个角色的 `Ever Equipped` 记录是否曾经装配。创世角色的官方名字是默认展示名，所有新角色的 `Name Status` 均为 `Unnamed`，`Renamed` 为 `No`，`Renames Remaining` 记录剩余免费次数，初始为 1。只有当前持有人装配了该角色且状态仍为 `Unnamed`，才可调用 `PaidDraw.renameCharacter(id, name)`。每个名字限 1–10 位 ASCII 字母和数字。未用的权利随角色转让。

成功命名后状态变为 `Named`、`Renamed` 为 `Yes`，剩余免费次数为 0。即使输入与官方展示名相同，也按一次命名记录。再次转让、卸下或更换角色均不重置名称和起步播种记录。首次装配和命名都会使此前挂单失效。

广场公告牌的 **Rename** 按钮提供独立的付费通道。当前持有人装配 `Named` 角色后调用 `PaidDraw.paidRename(id, name, expectedFee)`，新名称须与原名不同。付款直接进入 Treasury，保留 `Named` 和已使用的免费权益。默认每次 100 SEED。管理员调用 `setRenameFee` 按 18 位精度传入整枚 SEED，最高 10,000，设为 0 即暂停。价格不符或付款失败不会更名。

## 合约结构

在同一[部署页](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)完成 Base Sepolia 全部 **25 项操作**。前 22 项建立基础轮次，后 3 项部署家具、许愿池和服装，完成绑定及核验。普通钱包逐笔提交 25 笔交易，支持并启用全部原子批量时可合并为 19 次请求。

基础清单含 **39 个接口名称、32 个不同地址**，包括已存在的随机数 Wrapper 和 USDC。基础阶段有 11 次直接创建，部分由工厂创建的辅助合约未单列。完整记录 `deployment.json` 另含扩展模块的交易和核验信息。

| 功能 | 实际承载合约 | 保留的入口与边界 |
| --- | --- | --- |
| 创世配置与货币 | [Seed](src/GenesisAssets.sol) | `Seed.plan()` 指回自身。Genesis 所有者准备配置，由 Genesis 一次定稿。持币和转账不授予编辑权限。 |
| 商品池与财政 | [MonetaryPolicy](src/MonetaryPolicy.sol) | 统一管理 27 个商品池、收入分配、发行、销毁和预算。管理员只能支取可用运营余额。 |
| 铸造条件与发行 | [MintController](src/MintController.sol) | `triggers()` 指回自身。配方、条件和额度在同次配置中变更。各款式按原来的编号、世代、合集分别计数。 |
| 玩家市场与时钟 | [LaunchMarket](src/Launch.sol) | `launchPolicy()` 指回自身。手续费、时钟、许愿限额与极限寿命保留独立版本号。继承的 [AnimalLife](src/AnimalLife.sol) 管理领养券托管、单只动物和交易。NPC 任务板单独持有任务结算权限。 |
| 五类配方收入 | [RecipeVault](src/MintController.sol) | `vault(0/1/2/3/9)` 返回同一金库。保留内部划拨。管理员可提取未锁定的资产。其余类别返回零地址。 |

索引器用实际地址读取余额、字节码与日志，每个地址只读取一次。事件再按所属接口归类。多个名称共用地址时，各名称仍须通过绑定和代码摘要核对。新部署必须使用同一构建生成的 ABI、字节码和清单。旧轮次保留原地址和签名包，不迁移资产。

原六个 NFT 合集保留各自地址。新增的单只动物 ERC-721 由 RoundPolicy 构造时单独创建，不占基础清单中的名称。读取 `RoundPolicy.animalNFT()`，核对创建地址、代码及 `AnimalNFT.policy()` 回指本轮策略。激活金库、回购池、官方商店、配方金库及许愿池的提款和结算权限各自独立。合约体积检查覆盖应用合约、工厂及编码后的构造参数。参见[模块索引](src/)、[部署与恢复](ROUNDS.md)和[合并回归测试](test/economy/Consolidation.t.sol)。

## 广场许愿池候选合约

[WishingPool](src/WishingPool.sol) 使用本轮已有 NFT 和同一套随机数中继。[部署页第 23–25 项](ROUNDS.md#base-sepolia-测试部署)依次创建和绑定扩展合约，已完成的步骤请勿重复执行。

### 许愿库存统计与抽取

此处的统计范围不含货币策略持有的 27 种商品池库存及其资金。商店估值只用于展示许愿库存，实际交易须另取商品池报价。

1. 部署页依次创建 `Furniture(Houses, Genesis)`、`WishingPool(Genesis, Furniture)`。许愿池在构造时创建独立的 `Apparel`。页面核验创建交易、代码、池的 `game()`、`home()`、`store()`、`seed()` 及集合关联并模拟绑定。Genesis 所有者确认一次 `bindWishingPool(pool)`，待交易最终确认后由页面核对三处绑定。客户端通过 `Genesis.wishingPool()` 发现并核验许愿池。
2. `treasury()` 依次返回 SEED 余额、NFT 总件数、按当前官方售价计算的 NFT 总价值和剩余可抽件数。SEED 和总价值均采用 18 位小数。统计覆盖官方商店、许愿池、共享配方金库、激活金库和回购池五个地址。部署许愿池时会校验五类配方是否指向同一金库。角色、房屋、农场、宠物、农牧物品和道具六个合集全部参加。ERC-721 按实际持有的编号计件，ERC-1155 按持有份数计件。总价值为各份数量乘以 `OfficialStore.quote(...).sale` 后求和。未使用的 Farm 领养券可计入库存，策略托管的券及独立 AnimalNFT 不计入件数、价值或抽取。
3. 在售、未上架、合成收到和直接转入的游戏 NFT 全部自动参与抽取，同一件资产在金库间移动不改变总数。可抽数等于总件数扣除 `reserved()` 所列的待开奖和待交付份数，最低为零。拒收后等待补领的 NFT 仍在金库中，实际交付时从总数和估值中扣除。大型库存可在同一区块分别查询 `reserveBalance()`、`reserved()` 和 `inventoryPage(cursor,limit)`，从游标 0 起累计每页数量和估值，直到返回的 next 为 0。
4. 新请求遵循官方商业开关 4。启用前检查中继的原生代币预付余额、单次费用上限和库存价值。商店在售资产也可能被抽走，连续低额捐赠可能耗尽高价库存。关闭新交易不影响已付款的结算和领取。

### 广场垃圾箱

已激活玩家调用已绑定的 `WishingPool.discard((address,uint256,uint256)[])`。先核对 `DISCARD_VERSION() == 1`、Genesis 绑定、目标 OfficialStore 和官方商业开关 4。每行包含合约地址、实际 token ID 和数量。合并同类同编号物品，先按地址数值、再按编号升序排列。Farm 与 Items 需要给该池 ERC-1155 操作授权，Wildlife 可逐只授权。若分开确认，已完成的授权在取消转出后仍可能有效。

仅从调用者转往固定 OfficialStore，ERC-721 每行限一只未装备宠物。未使用的 Farm 领养券可按份丢弃。编号动物、角色、房屋、农场、空批次、零数量和重复编号均会被拒绝。任一转账失败，整笔丢弃回滚。成功时每行发出一次 `Discarded`。入库时不上架，不消耗回购预算，不支付 SEED，不触发许愿，后续库存扫描可计入抽取。参见 [Discard.t.sol](test/economy/Discard.t.sol)。

### 许愿额度与备货

- `quota(player)` 返回从 0 起算的月份、距离下月的游戏刻数、该钱包已用和上限、全服已用和上限。使用 `wishTickAt(block.number) - wishTickAt(home.epochBlock())` 按每 27,000 刻分月。个人激活年龄另行检查。三档共享计数，请求提交时预占，成功交付或等待补领均保留用量。
- Genesis 所有者调用 `RoundPolicy.setWishLimits(playerLimit,globalLimit,wishRevision)` 调整，默认值为 1、13。个人上限至少为 1，全服设 0 取消额外的件数限制。修改保留当月用量和在途请求。退款或取消只释放 `requestMonth(id)` 对应月份的用量。
- 可将本轮现有 NFT 安全转入 OfficialStore。家园所有者也可调用 `MintController.mintStock(category,generation,design)` 在发行额度内备货。官方铸造与同款正常发行共享已有上限。上架仅决定商店能否出售。许愿没有铸造权限。先核对[官方报价与预算](../../docs/ver-004/README.md#官方估值)，再备货。

### 付款、开奖、补领与退款

- `status(player)` 返回激活状态、累计游戏刻、未结请求编号和可领取标记。`RoundPolicy.wishTickAt` 从真实激活区块按历史速率分段累计。严格超过 30 × 900 刻后解锁，持续 10× 时最早在激活高度加 2,701 个区块后许愿。
- 向池子精确授权 1、5 或 10 SEED，`wish(uint8)` 传整币数。库存快照完整且可抽时才扣款，收款和请求随机数在同一笔交易内完成。捐赠暂存于池内，开奖后转入回购池。每个地址同时只能有一个未交付请求。当前候选轮的初始 80 个编号可一次扫描。每笔最多检查 128 个编号或记录 56 种有余额的资产，超过时任何人都可调用 `settle()` 继续。仅在整份快照完成后提交随机数请求。
- 扫描时暂缓商店出库。快照完成后保护承诺的库存，同款新入库的额外份数仍可售卖或销毁。每份按快照中的官方售价计权，权重为 `max(1, floor(10^36 / (售价最小单位 + (捐赠额 − 1) × 10^18)))`。同款权重再乘以扣除先前中奖后的剩余数量。高额捐赠缩小高低价物品间的单件概率差距，每笔只能获得一件。
- `latest(player)` 和 `wishes(id)` 记录状态。1 为等待，2 为可领取，3 为已交付，4 为请求已关闭（金额为 0 表示未扣款取消，非零为已退款）。回调先保存原始随机数，再尝试自动结算。按请求顺序开奖，大库存分步完成权重求和与选取。中奖资产先转入池内保管，商店上架量超过余额时自动下调。接收失败可用 `claim(id)` 向原捐赠者补发原物，无需再次支付 SEED。
- 如 `needsSnapshot(requested())` 为真，调用 `settle()` 完成余下快照。接着检查队首 `resolved()+1`，如 `received(id)` 或 `expired(id)` 为真，继续调用 `settle()`。若随机数停留在中继，可用 `vrfId(Genesis, 2^255 | id)` 取得键，再调用中继的 `deliver(key)`。以上恢复操作均为公开调用。
- 快照阶段与随机数阶段分别有 1,800 个真实区块的处理期限。单页空库直接回滚。跨页快照逾期、扫描后无库存、付款时余额或授权不足，均不扣款并按队列关闭请求。付款后截止区块仍未收到随机数时，按队列原额退还 SEED。以中继首次写入的 `receivedBlock(key)` 为准。在截止区块或之前已经到达中继的结果必须按原结果结算，延迟转交无法改为退款。逾期才到达的结果永久失效。
- [专项测试](test/economy/WishingPool.t.sol)可通过 `forge test --match-contract '^WishingPoolTest$' -vvv` 运行。上线前另在新轮次实测钱包授权、真实随机数回调和故障恢复。

## 侦察与修复

[Habitat](src/Wildlife.sol) 的 `repaired(player, region)` 记录本轮每个玩家在各地形的通行状态。平原、海岸和雪地依次编号 1、2、3。读取 `repairPrice()` 后，以最小单位精确授权 Habitat，传入地形与整 SEED 报价调用 `repair(expectedRegion, expectedPrice)`。费用转入回购池。报价、地形变化或已付费时回滚。管理员调用 `setRepairPrice(price, expectedPetRevision)`，可设为 1–9,999，默认 100。

`Wildlife.scout()` 在 Habitat 预留候选名单前验证已修复。该步骤独立于条件查询，付款不会自动发起侦察。见 [修复测试](test/wildlife/Repair.t.sol)。

本候选版合并了五宠、单次抽卡和共享喂食槽，尚未部署到测试网。已发布的旧钱包包和地址不能用于本构建。

## 继承的单次抽卡方案

本轮继承 RC4 的单次抽卡方案。[Editor 演练](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&draw=1) 不发送交易。钱包功能启用前，需使用本轮的构建、部署清单与 ABI 完成绑定和验收。

## 合约与验收

- 已激活账户调用 `Genesis.drawGenesisBundle(uint8 mask)`。角色、房屋和农场的位值分别为 1、2 和 4，完整组合为 7。仅允许 1–7。每个指定类别都必须仍可抽取。任一项不满足或预付随机请求失败时，整笔交易及其中所有预留回滚。激活和授权单独处理。
- 各池继续使用独立请求、供应上限和随机回调。按 `bundled(requestId)` 标记首次自动装配意愿。收到资产后核实所有权，保留已有装备及农场使用限制。自动装配失败不会撤销铸造。安全接收失败继续保留原结果供领取，禁止重抽。普通单抽、备货和管理员追加抽取不触发自动装配。
- 使用 [Foundry 用例](test/genesis/GenesisBundle.t.sol) 验证反序交付、零号资产、重复请求、缺货、非本人调用和等待期间收到的礼物。使用 [本地轮次测试](scripts/rounds.test.mjs) 对照普通单抽与一次提交三张，通过 Mock Wrapper 完成真实合约交互。新部署前需复核预付余额足以支持三次请求，完成真实钱包与随机回调演练。

### 构建隔离

单次抽卡分支的持续集成固定使用 Linux、Foundry v1.11.0 与 Solidity 0.8.30。历史 [RC4 源码](https://github.com/kKAqua/Blockshire/commit/f14509b44b7670836e865e1093652609872cf046)及其构建摘要仅供对照。新轮次按本次发布的摘要核验部署包、ABI 和清单。测试使用临时目录，演练摘要不能替代正式发布摘要。

## Ver. 004 RC4 基线说明

[中文白皮书](../../docs/ver-004/) · [English](../../docs/ver-004/MECHANICS.en.md) · [模块索引](src/) · [管理台](admin/) · [部署与恢复](ROUNDS.md) · [玩家客户端](../../frontend/ver-004/)

**待部署候选版。** 本版沿用 [RC1](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/) 的商店规则、[RC2](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/) 的照料时限和既有 NFT 素材。延续 [RC3](https://github.com/kKAqua/Blockshire/tree/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/contracts/ver-004/) 的进食时间，把储粮和结算改为同栏共享。需要独立部署。旧版地址、库存、挂单、余额、授权和进度不迁移。

### 农牧参数实例

[BalanceFactory](src/FarmBalance.sol) 使用 OpenZeppelin 的 ERC-1167 最小代理为每个家园创建独立的 FarmBalance 实例。可通过 `BalanceFactory.implementation()` 查询固定的逻辑合约地址。每个实例在创建交易内完成初始化并锁定与家园的关联，配置、喂食槽解锁记录与储粮分开保存。逻辑合约不能升级。玩家和管理员应使用当前家园的 `balanceRules()` 地址操作。此结构无需额外的钱包部署步骤。

## 农牧极限寿命

[极限寿命](../../docs/ver-004/LIFESPAN.zh-CN.md)以 `gameTick()` 计时。`Genesis.maxLifespan(tokenId)` 读取当前品种期限。Genesis 所有者向 RoundPolicy 提交 `setMaxLifespan(tokenId, ticks, expected)`，`expected` 取 `lifespanRevision()`。新设置须严格长于该品种各适生区中最长的基础周期，最多 31,536,000 刻。改值不影响已锁定的截止刻。

- Farm #3000–3015 种子在播种时锁定期限，默认 864,000 刻，恒定 1× 下为 20 个现实日。读取 `Homestead.cropExpiresAt(player, plot)` 获取截止刻，空地为 0。到期时即使成熟也归零，按枯株清理，默认消耗 1 点镰刀耐久。
- Farm #5000–5010 领养券在兑换前无计时。领养时锁定寿命，默认 6,048,000 刻，恒定 1× 下为 140 个现实日。达到截止刻优先判定死亡，喂食不能续命，未收取产物归零。

## 领养与单只动物交易

[动物交易规则](../../docs/ver-004/LIVESTOCK.zh-CN.md)由本轮策略的 [AnimalLife](src/AnimalLife.sol) 和独立的 AnimalNFT 共同执行。酒馆收购另走本轮官方商店。所有编号都要连同本轮合集地址使用。

1. 玩家在牧场选择已解锁的同品种空位或空栏，无需经过 Camp。持有人直接调用 Farm 的 `safeTransferFrom(player, policy, tokenId, 1, data)`，接收方取 `Genesis.policy()`，附带 `abi.encode(uint8(slot), uint8(position), uint32(life))`。`life` 为当前品种期限。兑换无需批量授权，原券托管，给玩家铸造 1 只 ERC-721。若位置、期限或接收校验失败，整笔回滚。
2. `serialAt(player, slot, position)` 查询栏位编号。`animalView(id)` 返回持有人、品种、栏位、位置、出生刻、最近进食刻、截止刻、阶段、生产完成刻和订单版本。先检查持有人非零。`slot == 3` 表示背包，`stage == 4` 表示死亡。`withdrawAnimal(id)` 允许未挂单的个体从其所属农场出栏，结清已完成产物，放弃未完成进度。`restable(id, slot, position)` 将背包活体放回牧场。两者都保留编号、出生、进食和截止刻。背包中无法喂食、补水或生产，饥饿与寿命继续计时。
3. 在栏与背包均可 `listAnimal(id, price, expiry, expectedFeeBps)`，`expiry` 使用区块高度。可在生产时挂单并继续照料，交付时结算已完成产物并中止未完成生产。有效挂单锁定出入栏、转送与自行清理，可调用 `cancelAnimal(id)` 撤单。
4. 成交前重读 `animalSale(id)` 和 `animalView(id)`，调用 `buyAnimal(id, nonce, expectedStage, maxTotal, minTicksLeft)`。活体状态不能比确认值更差，剩余自然寿命须达最低刻数，交付后同一编号进入买方背包。费用按挂单锁定的费率从标价扣除，默认 2%，向上取整至 0.01 SEED。购买死畜须明确确认阶段 4，只按挂单价结算，死亡状态与编号保留，成交不会自动销毁。未挂单的死畜也可由持有人调用 `disposeAnimal(id, expectedFee)` 自行清理。清理销毁动物与一份对应托管券。

## 牧场照料与自动喂食槽

[动物照料规则](../../docs/ver-004/README.md#care)使用游戏刻计时。初始 1× 时，领养或上次进食后 5 小时饥饿，10 小时停产，12.5 天濒死，30 天饿死。生产仍按品种和地形计算。加速饲料只缩短当轮生产时间。

- [FarmBalance](src/FarmBalance.sol) 的 `animalCare` 提供品种设置，`penFeeding` 提供当前栏锁定的参数。空栏进第一只动物时确定照料规则，清空再入栏后更新。管理操作见[管理台](admin/)。
- 玩家按 `feederPrice()` 的整 SEED 报价确认解锁费，按对应的代币最小单位授权 FarmBalance，再调用 `unlockFeeder(slot, expectedPrice)`。初始 80 SEED 进入待结算收入。可用 `feederUnlocked(player, slot)` 查验。该权限跟随农场编号和栏号，覆盖三个位置。
- [FeedReserve](src/FeedReserve.sol) 是 FarmBalance 继承的抽象合约。每栏最多 3 只同品种动物共用 48 餐。管理员可按品种设为 1–144 餐，首只入栏时锁定。BalanceFactory 提供只读的 `FeedPlanner` 计算逻辑，储粮、各只动物的进食时间和轮转位置保存在家园自己的 FarmBalance 实例中。
- `feedStock(address player, uint8 slot)` 返回 `(uint16 meals, uint256 revision, uint8 eligible)`。前两项为整栏剩余餐数与当前版本。最后一项是按位置编码的三位掩码，最低位对应第一个位置。例如 `5` 表示位置 1 和 3 可参与后续供餐。掩码为零时不能存粮。
- `feederState(address player, uint8 slot, uint8 position)` 返回 `(uint8 stage, uint256 lastFed, uint256 nextMeal)`，分别表示该位置的照料阶段、最近进食游戏刻和按当前储粮及全栏进度预计能分到的下一餐。即使本栏仍有余粮，也可能在该动物到点前用完，此时 `nextMeal` 为零。用 `animalAt` 确认有动物并读取 `ready`，用 Workshop 的 `penRules` 读取食物和每餐份数。
- 玩家直接调用 Farm 的 `safeTransferFrom`，将农作物 NFT 单笔转入 FarmBalance，编号为 `4000 + food`，数量为餐数乘以每餐份数。附带数据为 `abi.encode(uint8(slot), uint256(revision), uint16(expectedMeals), uint8(portion))`。`expectedMeals` 为转入前查询到的整栏余粮。版本、余粮或每餐份数变化时，重新读取并核对报价后再存粮。
- `ready != 0` 时生产已启动且未收取，在饥饿门槛吃一餐。`ready == 0` 时动物空闲，在濒死门槛才吃。各只从领养或最近一餐独立计时，收取和存粮都不重置。漏餐不补。生产中已饿先结算，空闲已濒死需要手动喂食。初始 10× 下，空闲每 30 小时一轮。48 餐供 1 / 2 / 3 只理论上可吃 48 / 24 / 16 轮，即 60 / 30 / 20 天。同批新领养且一直空闲的动物在 14 天内最多吃 11 轮。
- 到期早的先吃。同刻缺粮时按位置循环分配，首次从位置 1 开始，跳过未到点或空缺的位置。下次同刻缺粮从上次最后分到一餐的位置之后开始。粮足时不改变轮转顺序。
- `withdrawFeed(uint8 slot)` 一次取回整栏余粮。移出或清理一只后若栏中仍有动物，余粮留在栏中。清空最后一个位置自动退粮并重置轮转，保留解锁权限。`FeedStored`、`FeedConsumed` 和 `FeedReturned` 事件按牧栏记录农作物份数。状态变更时结算已吃掉的粮，无需逐餐发交易。查询余粮使用 `feedStock`，因为合约余额可能包含已消耗但尚未销毁的粮。
- [Ranch](src/Ranch.sol) 与 [Workshop](src/Workshop.sol) 分别处理动物状态和生产资源。自动进食不会启动新一轮生产或代收产物。生产需要玩家手动投喂，检查水位并消耗本轮食物。因天气、饥饿或寿命到期死亡的动物均按编号付费清理。

## 酒馆侍女收购活体

Ver. 004 候选源码尚未部署。[酒馆收购](../../docs/ver-004/LIVESTOCK.zh-CN.md#tavern)由玩家在 Tavern Maid 界面调用 `OfficialStore.sellAnimalAt` 结算，分类为 `Traits.Category.Livestock`（6）。玩家按编号出售自己在栏或背包内的一只空闲活体。有效挂单、生产中、待收、死亡以及未兑换的券都不能成交。签名前重读规则版本和实时报价，检查最低收款。此入口无需额外资产授权，无玩家市场手续费或死畜清理费。

- **估价**　基准价取领养时的牧场券价、当前牧场售券价和当前商店同品种券标价的最小值。用整 SEED 基准价乘档位基点和剩余游戏刻，再除以 10,000 与锁定总寿命刻数的乘积。最后向下取整一次，低于 1 SEED 不收。例如三价均为 165、健康且余寿 80% 时，结算 66 SEED。
- **恢复**　按实际状态和恢复记录中较差一档定价。默认健康、饥饿、停产、濒死各为 5,000、3,500、2,000、500 基点。补喂、转移和重新入栏不恢复档位。健康收取且产量大于零时，一轮最多恢复一档。准时自动进食可阻止进入下一档，空闲第 30 小时供餐仍保留此前的停产档。
- **额度**　货币策略按 UTC 日限制全服活体收购合计 3 只、120 SEED，且不能占用任务预留款。还须满足商店分类、各品种和剩余公共预算限制。Dashboard 可按品种设置严格递减的四档比例、数量和金额，另设分类日预算。品种或分类预算为 0 时暂停相应收购。
- **结算**　从策略中可用于活体收购的预算支付。成交时销毁编号动物和一份托管券，在栏卖出结清照料，最后一只离栏退回余粮。商店库存、上架量和许愿奖池不增加。版本失效、金额低于最低收款、资金或额度不足时整笔回滚。

## 官方交易与玩家市场

- 16 类作物和 11 类畜产品走 `MonetaryPolicy.quote(id, buy, units)` 和 `trade(id, buy, units, limitWei, deadline)`。设池中商品为 X、资金为 Y、成交数量为 q。玩家买入税前支付 Yq/(X−q)，玩家卖出税前获得 Yq/(X+q)。买入向上、卖出向下取整到分，再按单向 1% 计一次税。没有固定价格上下限。买入需保留池内库存，低于最低实收、高于最高付款或超过时限均拒绝。
- 玩家市场按实际成交总额向卖家收取一次手续费，默认 2%，向上取整至 0.01 SEED。直接转账、装配、种植和收获不收费。
- [OfficialStore](src/OfficialStore.sol) 继续管理工具、其他商店商品、库存及许愿估值。启用货币策略后，原作物和畜产品定价入口不能绕过商品池直接成交。商店 `burnProduce` 只处理其自身持有的实物。商品核销和货币销毁分别记账。

## NPC 委托

[NpcBoard](src/NpcBoard.sol) 在策略初始化时载入创世模板，默认全服每 UTC 日 65 SEED、每钱包 36 SEED。同时持有不超过 5 张，每张 7 个游戏日到期。报价为零的物品模板暂停接单。接单锁定数量、单价计算后的整单报酬和资金，对已接委托调整预算或模板不会改价。

- 物品订单只核销接单后新收获、收取或加工的数量。成交还需持有可交付实物。购买现货不能增加生产计数，同一份产量不能用于多个订单。客户端对 `activeTasks(player)` 的 `progress` 与当前持有量取较小值。
- 浇水默认需要 3 个不同游戏日，允许间隔，每个游戏日每钱包最多累计一次。一次记录只推进一张订单。浇水奖励每 UTC 日每钱包最多领取一次。
- [委托资金测试](test/economy/QuestFunding.t.sol) 使用生产版 SEED 和货币策略，覆盖旧库存、重复核销、加工、浇水和锁价。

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

[本地演示](scripts/prepare.mjs) 仅供独立 Anvil 环境使用。演示先断言两个钱包首装后余额为零，再从该演练轮次的运营预算分别转出 400 和 100 SEED。为快速展示第二块地和首栏，演示临时降价后恢复原设置。正式轮次不会自动执行这些操作。

[历史场景夹具](test/Fixtures.sol) 使用独立测试合约提供旧版测试余额，专门复核旧商店、装备和市场行为。其 160,000 枚模拟资金不可当作新轮次发行证明。生产版开服资金与报价须按 [货币策略](src/MonetaryPolicy.sol) 的实际初始化记录核对。

初始数值见[后台预设](config/genesis.dashboard.json)，默认经济模型见[农牧测算](../../docs/ver-004/ECONOMY.zh-CN.md)。构建管理台和部署页只生成本地静态文件。部署前可用 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 无钱包练习。

## 部署与恢复

按[部署手册](ROUNDS.md)独立核对 Base Sepolia 的 USDC 新轮次计划。部署完成并确认链上状态后，按[导入说明](scripts/IMPORT.md)保存本版公开清单与 ABI，重新构建并验收前端。Ver. 003 的清单和站点继续保留。
