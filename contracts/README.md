> QA-002: [World time and weather, crop timing, real-time care, shared production/weather and display-only NFT URI integration](QA-002.md). QA-001 addresses and ABI remain unchanged.

# Blockshire contracts · 合约开发与测试

[简体中文](#cn) · [English](#en) · [游戏规则](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#s15) · [White paper](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#s15)

**[QA-002 · 牧场接口与验证 / Ranch integration](QA-002.md)** · 3 栏 × 3 个独立位置，每栏限一种动物。仅本地验证。 / Three pens with three independent positions each. One breed per pen. Local tests only.

<a id="cn"></a>

## 本地复现

[多轮部署、试玩与 UI 地址清单](ROUNDS.md#cn) · [Round deployment guide](ROUNDS.md#en)

使用 Foundry 1.7.1、Solidity 0.8.30 和 npm。由仓库根目录执行下列命令。首次编译时 Forge 会获取指定版本的 solc。

```sh
node --test growth.test.mjs
cd contracts
npm ci --ignore-scripts
forge fmt --check
npm run build
npm test
npm run demo
npm run demo:mythic
npm run demo:market
npm run demo:trade
npm run test:rounds
```

演示只在链 ID 31337 的本地 EVM 执行。两个模拟钱包各自授权 1 个六位精度的 MockUSDT 或 MockUSDC，一次激活后按角色、房屋、农场顺序各抽一次。脚本校验两种金库余额、两个钱包的全部奖励及角色数量。最终合计 2 个席位、2 个角色、2,000 SEED（18 位精度）。两个钱包各花 5 SEED 买种。Aster 在平原种小麦，115 块成熟，3 份作物回收 6 SEED，余额 1,001。每次运行使用独立的临时状态。

[Chrome 钱包部署步骤](ROUNDS.md#chrome) · [Browser wallet](ROUNDS.md#chrome-en)

## 开发顺序与验收

| 里程碑 | 工作内容 | 可复现的验收条件 |
| --- | --- | --- |
| M1 · 本地已实现 | 报价、激活、金库、SEED、抽卡和 NFT | 未付款不能抽卡。过期报价、少收和第 14 席全部回滚。乱序回调仍按请求顺序结算 13 个独立身份。钱包拒收后可重试原结果。 |
| M2 · 本地已实现 | 世代注册、装配与持有权 | 固定十三种族。跨代共用一个角色、一个房屋和一个农场槽。转出最后一份时处理活跃生产与权限失效。 |
| M3 · 16 种作物本地已实现 | 背包、种子、气候、照料和采摘 | 合约从真实持有状态取得加成。无角色加成的平原小麦在浇水施肥后用 84 个区块成熟，只能采摘一次。 |
| M4 · 本地已实现 | 牧场、遭遇、宠物与回收 | 限时投喂、失败扣料、回调恢复、三槽预留和宠物转移前后分段结算。 |
| M5 · 本地已实现 | 市场和预算策略 | 双钱包完成部分成交、撤单和回收。预算不足或授权撤回时原子回滚。 |
| M6 · 测试网已部署 | [qa-001 地址、ABI 与交易记录](../deployments/84532/qa-001/README.md) · [多轮部署和 VRF 适配器](ROUNDS.md#cn) | 11 笔交易确认。只读模拟覆盖两种入场币和三类请求。真实回调、领取与回收仍待验收。 |

## 接口与测试边界

- Genesis 创建 Treasury 与 Seed。单独部署 Homestead，再调用 Genesis.linkHomestead。Homestead 创建角色、房屋、农场和道具合约。准入管理者控制价格，金库管理者控制提款。两个角色初始为同一地址，可分别两步交接。
- 调用 quotes(token) 后按最小单位授权 Genesis，再调用 activate(token, expectedPrice, expectedVersion)。每钱包一次。setPrice 的零价格关闭币种。仅配置已验证的支付资产。
- 通过 status(player, category) 读取资格。类别 0、1、2 分别是角色、房屋、农场。requestDraw 提交请求，外部适配器异步调用 fulfill。任何人可调用 settleCharacters，随后原钱包通过 claim 领取。角色编号 0 有效。
- [五个系列](QA-002.md#collections)独立管理。房屋与农场各自从 #0、#1、#2 起步。初始权重为房屋 70/25/5 和农场 34/33/33，剩余次数等于未出款数时只抽未出款。四类世代独立计数，详见[世代与属性](GENERATIONS.md)。已装配资产转出时执行持有检查。展示文件由 Genesis 按合约地址设置 BaseURI。新世代销售流程待接入。
- MockSource 允许指定随机值，仅用于本地重放。顺序队列中前一个角色请求长期缺少回调会阻塞后续分配。上线前需验证真实随机数来源和同请求恢复机制，禁止选择性重抽。
- Growth 独立计算经过区块与最多三项宠物加成，使用万分位保留小数。调用方应先结算旧区间，再变更加成。当前 Homestead 读取链上区块、农场气候与角色效果。Wildlife 负责宠物持有、加成、转让、回收和驯服。

## 合约调用顺序

1. 查询 Genesis.homestead()，使用该地址的 equip(kind, id) 分别装配角色、房屋、农场。三个槽均可装配 #0，分别使用 hasCharacter、hasHouse、hasFarm 判断占用。
2. 使用 SEED 授权 Homestead，调用 buy(3000, 1) 购买小麦种子。种子和作物分别从 3000、4000 开始，依次是小麦、胡萝卜、土豆、番茄、玉米、南瓜、草莓。7000 是测试肥料，单价暂设 1 SEED。
3. plant(0, 0) 播种，inspect(player, 0) 查看进度。water(0) 和 fertilize(0) 每轮各一次。成熟后 harvest(0)，redeem(0, 3) 回收。回收资金取自 Homestead 地址实际收到的 SEED。
4. 测试环境中可由金库管理者把商店归集的 SEED 转入 Homestead。审批对象、付款对象和资金池分别为 Homestead、Treasury 和 Homestead。

## M4 牧场与驯服

- 使用仓库中的 via IR 编译配置。绑定 Homestead 后，从 Genesis.homestead() 取出农场地址。另部署 Wildlife(home, source)，由 Homestead 管理者核实两端地址后调用一次 linkWildlife。该地址永久绑定，能消耗指定范围的作物和动物，发放动物和产物，并参与转让校验。部署前需审查绑定合约。部署命令未广播至公开网络。
- 新作物 7–15 依次为甘蔗、香蕉、菠萝、椰子、咖啡豆、蓝莓、蔓越莓、冰晶花、四叶草。种子及收获物分别为 3000 和 4000 加作物编号。不适宜播种的组合返回 WrongClimate。
- 向 Wildlife 授权购买动物所需的 SEED。通过 buyAnimal 购买。QA-002 用 animalAt 查询单只状态，按围栏和位置调用 stableAnimalAt、feedAnimalAt、collectAt、removeAnimalAt。动物 ID 为 5000 加品种编号，产物为 6000 加品种编号。每只动物单独计时，出栏前先领完该只的产物。九个动物槽和三个宠物槽独立。
- 用 conditions 读取资格。scout 发起一次判定，未命中也有冷却。通过 encounter、recipe、stats 查阅状态。命中后须在截止区块前调用 feed，成功后由原钱包 claimPet。expire 可清理已到期且未在等待随机结果的遭遇。recycle 只能从 Wildlife 已持有的 SEED 付款，余额不足则保留宠物。宠物无官方购买或直接铸造入口。
- 随机请求以调用合约和请求编号区分。测试模拟器可以指定结果。600 块后调用 retry 沿用原编号，RoundRandomness 不会重复购买随机数。结果已存储时可调用 deliver。随机源永久失联仍会占用槽位并锁定农场，真实随机源接入和恢复策略是公开测试前置工作。管理员可用 nextGeneration 递增后续遭遇的宠物世代，当前沿用同一图鉴。
- npm run demo:mythic 通过 Foundry 测试本地重放 2,000 次小麦采摘、跨气候材料转让、M005 驯服与转赠。循环运行在测试环境，无法作为一笔链上交易发送。Solidity 测试包含五项各 256 组输入的模糊测试。另有三项 JavaScript 生长检查和七项轮次、钱包与图鉴测试。

## M5 链上市场

先部署并绑定 Genesis 与 Homestead，再部署 Wildlife，调用 Homestead.linkWildlife 后再部署 Marketplace(genesis)。市场从同一套合约读取 SEED、金库、角色、宠物、房屋、农场和道具地址。无管理员改价、提币或任意添加外部资产的入口。

1. 卖家和付款钱包须激活。ERC-721 可单独 approve，ERC-1155 使用 setApprovalForAll。卖家调用 list(asset, tokenId, quantity, unitPrice, expiry)。单价按 SEED 最小单位，1 SEED 等于 10^18。到达 expiry 区块后禁止成交。
2. 从 1 开始调用 page(firstId, limit) 查询连续订单及状态，每页最多 50 条，含历史订单。orderCount、order、status、latest 无需索引器。Open 表示订单可报价，最终交割还要通过余额、授权、农场锁、宠物槽及接收合约校验。
3. 买家读取 quote(id, units) 获取应付、手续费和卖家净额，再向市场授权 SEED，调用 buy(id, units, maxPayment, recipient)。买家和收货方可不同，均不可为卖家。订单、两笔 SEED 转账和资产交割同一笔交易结算，失败一起回滚。
4. 费率固定为本地测试值 200 bps。按一张订单累计成交额乘 2% 向下取整到最小单位，本次只收累计手续费的差额。费用进入 Treasury，作物和宠物回收池仍须另行拨款。
5. 每名卖家同一合约与编号最多一张有效单。撤销授权会暂停，重新授权可能恢复。要永久撤销请调用 cancel(id)。外部转出、消耗或销毁同编号的任意正数量会使余单失效，补货不会恢复。入账、自转和零数量转移不影响订单。已取消或过期订单保留未成交量用于查账。

通过 npm run demo:market 复现 100 份小麦挂单、40 份成交和撤销剩余 60 份。npm run demo:trade 复现购买 10 份冰晶花、驯服大地幼龙并卖给高地玩家。两笔模拟成交额共 680 SEED，手续费合计 13.6 SEED。使用本地模拟资产与指定随机数。

<a id="en"></a>

## Local workflow

Run the commands above from the repository root. The demo uses an ephemeral EVM on chain 31337. Two players activate with different six-decimal mock tokens. Each receives 1,000 SEED, a unique character, a house and a farm. Assertions check the treasury receipts and both inventories. No key or public RPC is needed.

| Stage | Scope and acceptance |
| --- | --- |
| M1 · local | Versioned payments, treasury, starter grant, three draws and NFT claims. Test 13 seats, stale quotes, short payments, out-of-order callbacks and receiver retries. |
| M2 · local | Register generations, enforce the thirteen races and check equipment across transfers. |
| M3 · local | Connect the tested growth math to inventory, climate, watering, fertilizer and single-use harvest. |
| M4 · local | Eleven ranch animals, fifteen encounters, taming, three reserved slots, pet transfers and buybacks. |
| M5 · local | Settle two-wallet trades, partial fills, cancellations and funded buybacks. |
| M6 · testnet | All 11 transactions for [Base Sepolia qa-001](../deployments/84532/qa-001/README.md) succeeded. Read-only simulations cover both tokens and all three draw requests. Live callbacks, claims and buybacks remain open. [Rounds](ROUNDS.md#en) |

Genesis deploys its own treasury and SEED. Deploy Homestead separately and bind it through Genesis.linkHomestead. [Five collections](QA-002.md#collections) expose traits(id). Pricing and treasury ownership can transfer separately. Read quotes, approve the exact amount and activate. Use requestDraw with category 0, 1 or 2 for a character, house or farm. After fulfillment, anyone can settle the character queue. The original player claims the fixed result. The local source accepts arbitrary test values. An unresolved earlier character request blocks later ones until fulfillment. The testnet adapter stores a single result per request. Recovery from a missing oracle response is unresolved. The growth library computes intervals in basis points. Homestead reads real crop, climate and pet states. Six Genesis talents are active. Later designs can combine effects. See [Generations and attributes](GENERATIONS.md).


Call Genesis.homestead() to find the active module. Equip slots 0–2, approve SEED to Homestead and buy a seed. Seed IDs 3000–3006 correspond to wheat, carrot, potato, tomato, corn, pumpkin and strawberry. Harvest IDs 4000–4006 follow the same order. Test fertilizer 7000 costs 1 SEED. Use plant, inspect, water, fertilize, harvest and redeem. Shop proceeds go to Treasury. Only SEED held by Homestead funds crop redemption. The demo checks that Plains wheat with Aster matures after 115 blocks and that redeeming three units leaves Alice with 1,001 SEED.

## M4 ranch and taming

- Keep the via IR settings. After binding Homestead, read Genesis.homestead() and deploy Wildlife(home, source) separately. The Homestead owner verifies the addresses and calls linkWildlife once. This permanent module can consume specified crop and animal IDs, issue animals and products, and participate in ownership checks. Review it before linking. No public transactions were broadcast.
- Crops 7–15 are sugarcane, banana, pineapple, coconut, coffee, blueberry, cranberry, frost flower and clover. Add 3000 for seeds and 4000 for harvested items. Excluded regions revert with WrongClimate.
- Approve Wildlife for the animal price in SEED. Buy via buyAnimal. In QA-002, read animalAt and use stableAnimalAt, feedAnimalAt, collectAt and removeAnimalAt with a pen and position. Animal and product IDs start at 5000 and 6000. Collect the selected animal’s output before removing it. Nine livestock positions are separate from the three pet slots.
- Read conditions and call scout. Even a miss incurs cooldown. Read encounter, recipe and stats. Feed before the deadline with feed, then claimPet on success. Anyone may call expire on a lapsed visit without a pending feed. Only the owner can recycle a pet against the actual Wildlife reserve. There is no pet sale or direct mint function for the operator.
- Requests are keyed by consumer and ID. Mock values are caller-controlled. After 600 blocks retry reuses the same ID. RoundRandomness only emits a reminder. Use deliver for a cached result. An indefinite outage can keep a slot reserved and a farm locked. Resolve availability and recovery before public testing. The Homestead owner can advance the edition of future encounters via nextGeneration. The roster stays the same.
- npm run demo:mythic is a local Foundry replay of 2,000 wheat harvests, cross-region materials, M005 taming and transfer. It simulates many actions and cannot be sent as a single transaction. The Solidity suite includes five fuzz tests of 256 inputs each, plus three growth checks and seven round, wallet and catalog tests.

## M5 on-chain marketplace

Bind Genesis and Homestead, deploy Wildlife, call Homestead.linkWildlife and deploy Marketplace(genesis). The market reads SEED, the treasury and five collection addresses from this game. No administrator can change prices, withdraw funds or register other tokens.

1. Sellers and payers must be active. Approve a specific ERC-721 or use setApprovalForAll for ERC-1155. Call list(asset, tokenId, quantity, unitPrice, expiry). Price uses base units of SEED with 18 decimals. The expiry block is excluded.
2. Read page(firstId, limit) from ID 1, at most 50 consecutive orders including history. Read orderCount, order, status and latest without an indexer. Open indicates a quote is available. Settlement still checks balances, permissions, farm locks, pet capacity and receiver acceptance.
3. Read quote(id, units) for gross payment, fee and proceeds. Approve SEED to the market and call buy(id, units, maxPayment, recipient). Payer and recipient may differ. Neither may be the seller. Both payments, order changes and delivery revert together on failure.
4. The local fee is fixed at 200 bps. Floor the cumulative fee per order to the smallest SEED unit and collect only the increase. Treasury receives fees. Crop and pet reserves require separate funding.
5. Each seller can have one active listing per collection and token ID. Revoking approval pauses trading. Approving again may resume it. Call cancel(id) to permanently withdraw a listing. Any positive external departure, consumption or burn of this ID invalidates the remainder permanently. Inbound transfers, self-transfers and zero amounts do not. Cancelled and expired records retain the unfilled quantity for reconciliation.

Run npm run demo:market for a 100-unit wheat order, 40-unit fill and cancellation of 60 units. Run npm run demo:trade for a purchase of ten frost flowers followed by taming and selling Gaia Dragon. The two simulated trades total 680 SEED with 13.6 SEED in fees. These tests use local assets and controlled randomness.
