> **Ver. 002 RC2 · 候选源码，未部署**　[作物照料与测试范围](RC2.zh-CN.md) · [RC1 源码](https://github.com/kKAqua/Blockshire/tree/9b3cbed2a5ae27576eb689862fb283529b928cc0/contracts/ver-002/)
>
> **Ver. 002 RC1** · [Base Sepolia · 1×](../../deployments/84532/qa-002/) · [部署前核对、NPC、委托、耐久与补购](RC1.zh-CN.md) · [Play BlockShire](https://kkaqua.github.io/Blockshire/ver-002/play/) · [Deployment](ROUNDS.md)

> Ver. 002: [World time and weather, crop timing, real-time care, shared production/weather and display-only NFT URI integration](MECHANICS.md). Ver. 001 addresses and ABI remain unchanged.

# Blockshire contracts · 合约开发与测试

[简体中文](#cn) · [English](#en) · [游戏规则](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#s15) · [White paper](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#s15)

[独立管理后台 · Admin console](admin/README.md) · [Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md) · [Genesis 生产、合成与水井 / Farm and Items](INVENTORY.md)

**[Ver. 002 · 牧场接口与验证 / Ranch integration](MECHANICS.md)** · 3 栏 × 3 个独立位置，每栏限一种动物。仅本地验证。 / Three pens with three independent positions each. One breed per pen. Local tests only.

<a id="cn"></a>

## 本地复现

[多轮部署、试玩与 UI 地址清单](ROUNDS.md#cn) · [Round deployment guide](ROUNDS.md#en)

使用 Foundry 1.7.1、Solidity 0.8.30 和 npm。由仓库根目录执行下列命令。首次编译时 Forge 会获取指定版本的 solc。

```sh
node --test contracts/growth.test.mjs
cd contracts/ver-002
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

旧演示使用隔离测试合约，保留手动领取和旧回收流程。新轮次以 [Ver. 002 发行与商城规则](GENERATIONS.md) 为准。演示只在链 ID 31337 的本地 EVM 执行。两个模拟钱包各自授权 1 个六位精度的 MockUSDT 或 MockUSDC，一次激活后按角色、房屋、农场顺序各抽一次。脚本校验两种金库余额、两个钱包的全部奖励及角色数量。最终合计 2 个席位、2 个角色、2,000 SEED（18 位精度）。两个钱包各花 5 SEED 买种。Aster 在平原种小麦，115 块成熟，3 份作物回收 6 SEED，余额 1,001。每次运行使用独立的临时状态。

[Chrome 钱包部署步骤](ROUNDS.md#chrome) · [Browser wallet](ROUNDS.md#chrome-en)

## 开发顺序与验收

| 里程碑 | 工作内容 | 可复现的验收条件 |
| --- | --- | --- |
| M1 · 本地已实现 | 准入、金库、SEED、自动铸造 | 激活无人数上限。创世三类各 13 份，钱包每类仅一次。角色按请求顺序分配，拒收后保留原结果。 |
| M2 · 本地已实现 | 世代注册、装配与持有权 | 固定十三种族。跨代共用一个角色、一个房屋和一个农场槽。转出最后一份时处理活跃生产与权限失效。 |
| M3 · 16 种作物本地已实现 | 背包、种子、气候、照料和采摘 | 合约从真实持有状态取得加成。无加成的平原小麦目标为 79,200 块，实际成熟时间受浇水和施肥影响。 |
| M4 · 本地已实现 | 牧场、遭遇、宠物与回收 | 限时投喂、失败扣料、回调恢复、三槽预留和宠物转移前后分段结算。 |
| M5 · 本地已实现 | 市场和预算策略 | 双钱包完成部分成交、撤单和回收。预算不足或授权撤回时原子回滚。 |
| M6 · 测试网已部署 | [qa-001 地址、ABI 与交易记录](../../deployments/84532/qa-001/README.md) · [多轮部署和 VRF 适配器](ROUNDS.md#cn) | 11 笔交易确认。只读模拟覆盖两种入场币和三类请求。真实回调、领取与回收仍待验收。 |

## 接口与测试边界

- Genesis 创建 Treasury，并通过本轮工厂创建 Seed，后者的 issuer 固定为 Genesis。单独部署 Homestead，再调用 Genesis.linkHomestead。Homestead 创建角色、房屋、农场和道具合约。准入管理者开关两种支付币，金库管理者控制提款。两个角色初始为同一地址，可分别两步交接。
- [NPC 委托](GENERATIONS.md#tavern)按游戏日刷新。接取时预留奖励，按要求交付物资或完成连续浇水后直接铸造 SEED。普通商店回购仍从回购池支付。
- 先部署并绑定 [Ver. 002 经济合约](MECHANICS.md#deployment-bootstrap)。通过 quotes(token) 读取报价，授权后激活。每个钱包仅一次，支付 1 USDC 或 1 USDT 获得 1,000 SEED。价格设为零关闭币种。
- 读取 status(player,category)。requestDraw 提交申请并预留名额，类别 0、1、2 分别是角色、房屋、农场。每类一次免费，无加抽。随机回调自动尝试铸造。原钱包 claim 或管理员 deliverReserved 可补发至原钱包。
- [独立编号](MECHANICS.md#collections)的房屋与农场分别限 8/4/1、5/4/4。满额款退出，剩余按原相对权重抽取。详见[世代、触发条件、配方和官方商城](GENERATIONS.md)。
- MockSource 允许指定随机值，仅用于本地重放。顺序队列中前一个角色请求长期缺少回调会阻塞后续分配。上线前需验证真实随机数来源和同请求恢复机制，禁止选择性重抽。
- [13 项原定天赋](TALENTS.md)已接入本地合约。通过 `Homestead.talentLogic()` 读取按品种区分的昼夜速度。新版后台与部署清单需配套使用。
- Growth 独立计算经过的游戏刻度与最多三项宠物加成，使用万分位保留小数。每块地沿用播种时的天赋版本。更换装备或转移宠物先按旧组合结算。当前 Homestead 读取链上游戏时钟、农场气候与角色效果。Wildlife 负责宠物持有、加成、转让、回收和驯服。

## 合约调用顺序

1. 查询 Genesis.homestead()，使用该地址的 equip(kind, id) 分别装配角色、房屋、农场。三个槽均可装配 #0，分别使用 hasCharacter、hasHouse、hasFarm 判断占用。
2. 使用 SEED 授权 Homestead，调用 buy(3000, 1) 购买小麦种子。种子和作物分别从 3000、4000 开始，依次是小麦、胡萝卜、土豆、番茄、玉米、南瓜、草莓。肥料 #7000 只可用 2 枚鸡蛋或 1 份牛奶合成。
3. 激活后在 Workshop 各领一次水壶和水桶，装配齐全后用 drawWater 取水。用 plant、inspect、water、fertilize 和 harvest 管理作物。已绑定轮次由 OfficialStore.sell 处理回购，默认关闭。旧版 redeem 和 recycle 仅用于隔离测试。
4. 测试环境中可由金库管理者把商店归集的 SEED 转入 Homestead。审批对象、付款对象和资金池分别为 Homestead、Treasury 和 Homestead。

## M4 牧场与驯服

- 使用仓库中的 via IR 编译配置。绑定 Homestead 后，从 Genesis.homestead() 取出农场地址。另部署 Wildlife(home, source)，由 Homestead 管理者核实两端地址后调用一次 linkWildlife。该地址永久绑定，能消耗指定范围的作物和动物，发放动物和产物，并参与转让校验。部署前需审查绑定合约。本轮交易见[部署记录](../../deployments/84532/qa-002/)。
- 新作物 7–15 依次为甘蔗、香蕉、菠萝、椰子、咖啡豆、蓝莓、蔓越莓、冰晶花、四叶草。种子及收获物分别为 3000 和 4000 加作物编号。不适宜播种的组合返回 WrongClimate。
- 向 Wildlife 授权购买动物所需的 SEED。通过 buyAnimal 购买。投喂前用装水的水桶为该栏 fillTrough。需要加速时用 feedAcceleratedAt 额外消耗一份 #7001。Ver. 002 用 animalAt 查询单只状态，按围栏和位置调用 stableAnimalAt、feedAnimalAt、collectAt、removeAnimalAt。动物 ID 为 5000 加品种编号，产物为 6000 加品种编号。每只动物单独计时，出栏前先领完该只的产物。九个动物槽和三个宠物槽独立。
- 用 conditions 读取资格。scout 发起一次判定，未命中也有冷却。通过 encounter、recipe、stats 查阅状态。命中后须在截止刻度前调用 feed，成功后由原钱包 claimPet。expire 可清理已到期且未在等待随机结果的遭遇。创世宠物允许管理员向官方库存铸造。分配 NPC 权限并上架后可按官方报价交易。
- 随机请求以调用合约和请求编号区分。测试模拟器可以指定结果。600 块后调用 retry 沿用原编号，RoundRandomness 不会重复购买随机数。结果已存储时可调用 deliver。随机源永久失联仍会占用槽位并锁定农场，真实随机源接入和恢复策略是公开测试前置工作。管理员可用 nextGeneration 递增后续遭遇的宠物世代，当前沿用同一图鉴。
- npm run demo:mythic 通过 Foundry 测试本地重放 2,000 次小麦采摘、跨气候材料转让、M005 驯服与转赠。循环运行在测试环境，无法作为一笔链上交易发送。Solidity 测试包含五项各 256 组输入的模糊测试。另有三项 JavaScript 生长检查和七项轮次、钱包与图鉴测试。

## M5 链上市场

部署 Genesis，提交并确认初始属性，再部署并绑定 Homestead，再部署 Wildlife，调用 Homestead.linkWildlife 后再部署 Marketplace(genesis)。市场从同一套合约读取 SEED、金库、角色、宠物、房屋、农场和道具地址。无管理员改价、提币或任意添加外部资产的入口。

1. 卖家和付款钱包须激活。ERC-721 可单独 approve，ERC-1155 使用 setApprovalForAll。卖家调用 list(asset, tokenId, quantity, unitPrice, expiry)。单价按 SEED 最小单位，1 SEED 等于 10^18。到达 expiry 区块后禁止成交。
2. 从 1 开始调用 page(firstId, limit) 查询连续订单及状态，每页最多 50 条，含历史订单。orderCount、order、status、latest 无需索引器。Open 表示订单可报价，最终交割还要通过余额、授权、农场锁、宠物槽及接收合约校验。
3. 买家读取 quote(id, units) 获取应付、手续费和卖家净额，再向市场授权 SEED，调用 buy(id, units, maxPayment, recipient)。买家和收货方可不同，均不可为卖家。订单、两笔 SEED 转账和资产交割同一笔交易结算，失败一起回滚。
4. 费率固定为本地测试值 200 bps。按一张订单累计成交额乘 2% 向下取整到最小单位，本次只收累计手续费的差额。费用进入 Treasury，官方商城销售款全额进入独立回购金库。
5. 每名卖家同一合约与编号最多一张有效单。撤销授权会暂停，重新授权可能恢复。要永久撤销请调用 cancel(id)。外部转出、消耗或销毁同编号的任意正数量会使余单失效，补货不会恢复。入账、自转和零数量转移不影响订单。已取消或过期订单保留未成交量用于查账。

通过 npm run demo:market 复现 100 份小麦挂单、40 份成交和撤销剩余 60 份。npm run demo:trade 复现购买 10 份冰晶花、驯服大地幼龙并卖给高地玩家。两笔模拟成交额共 680 SEED，手续费合计 13.6 SEED。使用本地模拟资产与指定随机数。

<a id="en"></a>

## Local workflow

Run the commands above from the repository root. The demo uses an ephemeral EVM on chain 31337. Two players activate with different six-decimal mock tokens. Each receives 1,000 SEED, a unique character, a house and a farm. Assertions check the treasury receipts and both inventories. No key or public RPC is needed.

| Stage | Scope and acceptance |
| --- | --- |
| M1 · local | One activation per wallet, uncapped admissions, 13 slots per Genesis category. One free draw each, automatic minting and retries of fixed outcomes. |
| M2 · local | Register generations, enforce the thirteen races and check equipment across transfers. |
| M3 · local | Connect the tested growth math to inventory, climate, watering, fertilizer and single-use harvest. |
| M4 · local | Eleven ranch animals, fifteen encounters, taming, three reserved slots, pet transfers and buybacks. |
| M5 · local | Settle two-wallet trades, partial fills, cancellations and funded buybacks. |
| M6 · testnet | All 11 transactions for [Base Sepolia qa-001](../../deployments/84532/qa-001/README.md) succeeded. Read-only simulations cover both tokens and all three draw requests. Live callbacks, claims and buybacks remain open. [Rounds](ROUNDS.md#en) |

Follow the [bootstrap](MECHANICS.md#deployment-bootstrap) before enabling admission. Request each of the three Genesis categories once. The callback attempts automatic delivery. A missing word can block later character requests. See [generations, triggers, recipes and the official store](GENERATIONS.md). The local demo scripts use isolated fixtures with manual claims and legacy redemption. The bound production path disables these redemption methods.


Read Genesis.homestead(), equip slots 0–2 and approve SEED before buying seeds. Claim the tools at Workshop and draw water before watering or filling a pen. Use plant, inspect, water, fertilize and harvest. Craft fertilizer from eggs or milk. Use OfficialStore.sell for enabled buybacks with available funding. For [NPC tasks](GENERATIONS.md#tavern) read NpcBoard.dailyTask and activeTasks. Accept and deliver using NPC ID and offer day.

## M4 ranch and taming

- Keep the via IR settings. After binding Homestead, read Genesis.homestead() and deploy Wildlife(home, source) separately. The Homestead owner verifies the addresses and calls linkWildlife once. This permanent module can consume specified crop and animal IDs, issue animals and products, and participate in ownership checks. Review it before linking. See the [Base Sepolia deployment record](../../deployments/84532/qa-002/).
- Crops 7–15 are sugarcane, banana, pineapple, coconut, coffee, blueberry, cranberry, frost flower and clover. Add 3000 for seeds and 4000 for harvested items. Excluded regions revert with WrongClimate.
- Approve Wildlife for the animal price in SEED. Buy via buyAnimal. In Ver. 002, read animalAt and use stableAnimalAt, feedAnimalAt, collectAt and removeAnimalAt with a pen and position. Animal and product IDs start at 5000 and 6000. Collect the selected animal’s output before removing it. Nine livestock positions are separate from the three pet slots.
- Read conditions and call scout. Even a miss incurs cooldown. Read encounter, recipe and stats. Feed before the deadline with feed, then claimPet on success. Anyone may call expire on a lapsed visit without a pending feed. Admins may mint pets to stock, assign NPC permissions and list official inventory.
- Requests are keyed by consumer and ID. Mock values are caller-controlled. After 600 game ticks retry reuses the same ID. RoundRandomness only emits a reminder. Use deliver for a cached result. An indefinite outage can keep a slot reserved and a farm locked. Resolve availability and recovery before public testing. The Homestead owner can advance the edition of future encounters via nextGeneration. The roster stays the same.
- npm run demo:mythic is a local Foundry replay of 2,000 wheat harvests, cross-region materials, M005 taming and transfer. It simulates many actions and cannot be sent as a single transaction. The Solidity suite includes five fuzz tests of 256 inputs each, plus three growth checks and seven round, wallet and catalog tests.

## M5 on-chain marketplace

Bind Genesis and Homestead, deploy Wildlife, call Homestead.linkWildlife and deploy Marketplace(genesis). The market reads SEED, the treasury and six collection addresses from this game. No administrator can change prices, withdraw funds or register other tokens.

1. Sellers and payers must be active. Approve a specific ERC-721 or use setApprovalForAll for ERC-1155. Call list(asset, tokenId, quantity, unitPrice, expiry). Price uses base units of SEED with 18 decimals. The expiry block is excluded.
2. Read page(firstId, limit) from ID 1, at most 50 consecutive orders including history. Read orderCount, order, status and latest without an indexer. Open indicates a quote is available. Settlement still checks balances, permissions, farm locks, pet capacity and receiver acceptance.
3. Read quote(id, units) for gross payment, fee and proceeds. Approve SEED to the market and call buy(id, units, maxPayment, recipient). Payer and recipient may differ. Neither may be the seller. Both payments, order changes and delivery revert together on failure.
4. The local fee is fixed at 200 bps. Floor the cumulative fee per order to the smallest SEED unit and collect only the increase. Treasury receives fees. Official store proceeds flow in full to the separate buyback treasury.
5. Each seller can have one active listing per collection and token ID. Revoking approval pauses trading. Approving again may resume it. Call cancel(id) to permanently withdraw a listing. Any positive external departure, consumption or burn of this ID invalidates the remainder permanently. Inbound transfers, self-transfers and zero amounts do not. Cancelled and expired records retain the unfilled quantity for reconciliation.

Run npm run demo:market for a 100-unit wheat order, 40-unit fill and cancellation of 60 units. Run npm run demo:trade for a purchase of ten frost flowers followed by taming and selling Gaia Dragon. The two simulated trades total 680 SEED with 13.6 SEED in fees. These tests use local assets and controlled randomness.
