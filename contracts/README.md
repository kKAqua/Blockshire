# Blockshire contracts · 合约开发与测试

[简体中文](#cn) · [English](#en) · [游戏规则](../docs/MECHANICS.zh-CN.md) · [White paper](../docs/MECHANICS.en.md)

<a id="cn"></a>

## 本地复现

使用 Foundry 1.7.1、Solidity 0.8.30 和 npm。由仓库根目录执行下列命令。首次编译时 Forge 会获取指定版本的 solc。

```sh
node --test growth.test.mjs
cd contracts
npm ci --ignore-scripts
forge fmt --check
npm run build
npm test
npm run demo
```

演示只在链 ID 31337 的本地 EVM 执行。两个模拟钱包各自授权 1 个六位精度的 MockUSDT 或 MockUSDC，一次激活后按角色、房屋、农场顺序各抽一次。脚本校验两种金库余额、两个钱包的全部奖励及角色数量。最终合计 2 个席位、2 个角色、2,000 SEED（18 位精度）。两个钱包各花 5 SEED 买种。Aster 在平原种小麦，115 块成熟，3 份作物回收 6 SEED，余额 1,001。每次运行使用独立的临时状态。

## 开发顺序与验收

| 里程碑 | 工作内容 | 可复现的验收条件 |
| --- | --- | --- |
| M1 · 本地已实现 | 报价、激活、金库、SEED、抽卡和 NFT | 未付款不能抽卡。过期报价、少收和第 14 席全部回滚。乱序回调仍按请求顺序结算 13 个独立身份。钱包拒收后可重试原结果。 |
| M2 · 本地已实现 | 世代注册、装配与持有权 | 固定十三种族。跨代共用一个角色、一个房屋和一个农场槽。转出最后一份时处理活跃生产与权限失效。 |
| M3 · 七种作物本地已实现 | 背包、种子、气候、照料和采摘 | 合约从真实持有状态取得加成。无角色加成的平原小麦在浇水施肥后用 84 个区块成熟，只能采摘一次。 |
| M4 | 牧场、遭遇、宠物与回收 | 限时投喂、失败扣料、回调恢复、三槽预留和宠物转移前后分段结算。 |
| M5 · 已有作物商店及回收 | 市场和预算策略 | 双钱包完成部分成交、撤单和回收。预算不足或授权撤回时原子回滚。 |
| M6 | 随机数适配器、集成与 Base Sepolia | 验证超时恢复、权限与成本。公开地址、ABI、版本和交易哈希，用两个钱包脱离前端完成全流程。 |

## 接口与测试边界

- Genesis 部署 Treasury、Seed 和 Homestead。Homestead 创建角色、房产和道具合约。准入管理者控制价格，金库管理者控制提款。两个角色初始为同一地址，可分别两步交接。
- 调用 quotes(token) 后按最小单位授权 Genesis，再调用 activate(token, expectedPrice, expectedVersion)。每钱包一次。setPrice 的零价格关闭币种。仅配置已验证的支付资产。
- 通过 status(player, category) 读取资格。类别 0、1、2 分别是角色、房屋、农场。requestDraw 提交请求，外部适配器异步调用 fulfill。任何人可调用 settleCharacters，随后原钱包通过 claim 领取。角色编号 0 有效。
- Genesis 采用独立系列合约，属性编号 1000–1002、2000–2002。测试权重为房屋 70/25/5 和农场 34/33/33。新增世代由 Homestead 管理者指定独立发行合约与永久上限。已装配资产转出时执行持有检查。美术元数据和新世代销售流程待接入。
- MockSource 允许指定随机值，仅用于本地重放。顺序队列中前一个角色请求长期缺少回调会阻塞后续分配。上线前需验证真实随机数来源和同请求恢复机制，禁止选择性重抽。
- Growth 独立计算经过区块与最多三项宠物加成，使用万分位保留小数。调用方应先结算旧区间，再变更加成。当前 Homestead 读取链上区块、农场气候与角色效果。宠物持有与实际加成待接入。

## 合约调用顺序

1. 查询 Genesis.homestead()，使用该地址的 equip(kind, id) 分别装配角色、房屋、农场。角色 0 有效，使用 hasCharacter 判断占用。
2. 使用 SEED 授权 Homestead，调用 buy(3000, 1) 购买小麦种子。种子和作物分别从 3000、4000 开始，依次是小麦、胡萝卜、土豆、番茄、玉米、南瓜、草莓。7000 是测试肥料，单价暂设 1 SEED。
3. plant(0, 0) 播种，inspect(player, 0) 查看进度。water(0) 和 fertilize(0) 每轮各一次。成熟后 harvest(0)，redeem(0, 3) 回收。回收资金取自 Homestead 地址实际收到的 SEED。
4. 测试环境中可由金库管理者把商店归集的 SEED 转入 Homestead。审批对象、付款对象和资金池分别为 Homestead、Treasury 和 Homestead。

<a id="en"></a>

## Local workflow

Run the commands above from the repository root. The demo uses an ephemeral EVM on chain 31337. Two players activate with different six-decimal mock tokens. Each receives 1,000 SEED, a unique character, a house and a farm. Assertions check the treasury receipts and both inventories. No key or public RPC is needed.

| Stage | Scope and acceptance |
| --- | --- |
| M1 · local | Versioned payments, treasury, starter grant, three draws and NFT claims. Test 13 seats, stale quotes, short payments, out-of-order callbacks and receiver retries. |
| M2 · local | Register generations, enforce the thirteen races and check equipment across transfers. |
| M3 · local | Connect the tested growth math to inventory, climate, watering, fertilizer and single-use harvest. |
| M4 | Add livestock, timed encounters, taming, capacity reservations and pet transfers. |
| M5 · partial | Settle two-wallet trades, partial fills, cancellations and funded buybacks. |
| M6 | Integrate verifiable randomness and recovery. Publish Base Sepolia addresses, ABIs, versions and a client-independent replay. |

Genesis deploys its own treasury, SEED and two NFT collections. Pricing and treasury ownership can transfer separately. Read quotes, approve the exact amount and activate. Use requestDraw with category 0, 1 or 2 for a character, house or farm. After fulfillment, anyone can settle the character queue. The original player claims the fixed result. The local source accepts arbitrary test values. An unresolved earlier character request blocks later ones until fulfillment. A production provider and timeout recovery are pending. The growth library computes intervals in basis points. Homestead derives block height, climate and the four supported race effects from game state. Pet ownership and live pet boosts remain pending.


Call Genesis.homestead() to find the active module. Equip slots 0–2, approve SEED to Homestead and buy a seed. Seed IDs 3000–3006 correspond to wheat, carrot, potato, tomato, corn, pumpkin and strawberry. Harvest IDs 4000–4006 follow the same order. Test fertilizer 7000 costs 1 SEED. Use plant, inspect, water, fertilize, harvest and redeem. Shop proceeds go to Treasury. Only SEED held by Homestead funds crop redemption. The demo checks that Plains wheat with Aster matures after 115 blocks and that redeeming three units leaves Alice with 1,001 SEED.
