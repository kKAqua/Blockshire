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

演示只在链 ID 31337 的本地 EVM 执行。两个模拟钱包各自授权 1 个六位精度的 MockUSDT 或 MockUSDC，一次激活后按角色、房屋、农场顺序各抽一次。脚本校验两种金库余额、两个钱包的全部奖励及角色数量。最终合计 2 个席位、2 个角色、2,000 SEED（18 位精度）。每次运行使用独立的临时状态。

## 开发顺序与验收

| 里程碑 | 工作内容 | 可复现的验收条件 |
| --- | --- | --- |
| M1 · 本地已实现 | 报价、激活、金库、SEED、抽卡和 NFT | 未付款不能抽卡。过期报价、少收和第 14 席全部回滚。乱序回调仍按请求顺序结算 13 个独立身份。钱包拒收后可重试原结果。 |
| M2 · 下一步 | 世代注册、装配与持有权 | 固定十三种族。跨代共用一个角色、一个房屋和一个农场槽。转出最后一份时处理活跃生产与权限失效。 |
| M3 · 算法已实现，经营状态待接入 | 背包、种子、气候、照料和采摘 | 合约从真实持有状态取得加成。平原小麦在示例区块 1,076 成熟，只能采摘一次。 |
| M4 | 牧场、遭遇、宠物与回收 | 限时投喂、失败扣料、回调恢复、三槽预留和宠物转移前后分段结算。 |
| M5 | 商店、回收预算和市场 | 双钱包完成部分成交、撤单和回收。预算不足或授权撤回时原子回滚。 |
| M6 | 随机数适配器、集成与 Base Sepolia | 验证超时恢复、权限与成本。公开地址、ABI、版本和交易哈希，用两个钱包脱离前端完成全流程。 |

## 接口与测试边界

- Genesis 构造时部署 Treasury、Seed、GenesisCharacters 和 GenesisProperties。准入管理者控制价格，金库管理者控制提款。两个角色初始为同一地址，可分别两步交接。
- 调用 quotes(token) 后按最小单位授权 Genesis，再调用 activate(token, expectedPrice, expectedVersion)。每钱包一次。setPrice 的零价格关闭币种。仅配置已验证的支付资产。
- 通过 status(player, category) 读取资格。类别 0、1、2 分别是角色、房屋、农场。requestDraw 提交请求，外部适配器异步调用 fulfill。任何人可调用 settleCharacters，随后原钱包通过 claim 领取。角色编号 0 有效。
- Genesis 采用独立系列合约，属性编号 1000–1002、2000–2002。测试权重为房屋 70/25/5 和农场 34/33/33。后续系列的注册、通用 SEED 发行权限、NFT 美术元数据与装备校验待接入。
- MockSource 允许指定随机值，仅用于本地重放。顺序队列中前一个角色请求长期缺少回调会阻塞后续分配。上线前需验证真实随机数来源和同请求恢复机制，禁止选择性重抽。
- Growth 独立计算经过区块与最多三项宠物加成，使用万分位保留小数。调用方应先结算旧区间，再变更加成。生产接口应从链上读取区块与宠物数据。

<a id="en"></a>

## Local workflow

Run the commands above from the repository root. The demo uses an ephemeral EVM on chain 31337. Two players activate with different six-decimal mock tokens. Each receives 1,000 SEED, a unique character, a house and a farm. Assertions check the treasury receipts and both inventories. No key or public RPC is needed.

| Stage | Scope and acceptance |
| --- | --- |
| M1 · local | Versioned payments, treasury, starter grant, three draws and NFT claims. Test 13 seats, stale quotes, short payments, out-of-order callbacks and receiver retries. |
| M2 | Register generations, enforce the thirteen races and check equipment across transfers. |
| M3 | Connect the tested growth math to inventory, climate, watering, fertilizer and single-use harvest. |
| M4 | Add livestock, timed encounters, taming, capacity reservations and pet transfers. |
| M5 | Settle two-wallet trades, partial fills, cancellations and funded buybacks. |
| M6 | Integrate verifiable randomness and recovery. Publish Base Sepolia addresses, ABIs, versions and a client-independent replay. |

Genesis deploys its own treasury, SEED and two NFT collections. Pricing and treasury ownership can transfer separately. Read quotes, approve the exact amount and activate. Use requestDraw with category 0, 1 or 2 for a character, house or farm. After fulfillment, anyone can settle the character queue. The original player claims the fixed result. The local source accepts arbitrary test values. An unresolved earlier character request blocks later ones until fulfillment. A production provider and timeout recovery are pending. The growth library computes intervals in basis points. Its future caller must derive block heights and pet effects from game state.
