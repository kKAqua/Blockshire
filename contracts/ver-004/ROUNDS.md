# Ver. 004 测试 USDC 轮次部署与恢复

[合约与构建](README.md) · [管理台](admin/) · [公开记录导入](scripts/IMPORT.md) · [English](#english)

**游戏尚未部署，回购池和许愿池均未创建。** 本轮使用[USDC 新轮次部署包](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)（`ver-004/usdc-deploy/`），无需先部署历史版本。Ver. 003 的钱包授权、资产、游戏进度和部署进度均留在原版。部署前可以进入 [Editor 练习](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)。

[历史部署包](https://kkaqua.github.io/Blockshire/ver-004/deploy/)（`ver-004/deploy/`）仅用于核对和恢复旧版进度。更早的构建按原版本恢复。

- [RC3 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc3/deploy/) · [RC3 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/contracts/ver-004/)
- [RC2 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc2/deploy/) · [RC2 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/)
- [RC1 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc1/deploy/) · [RC1 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/)

**全部 25 项在同一网页完成。** 请使用同一构建的部署计划、ABI 和进度文件。本版已完成的基础部署可在原页面接续第 23 项。不要导入历史版本进度或重复部署。

## 货币与商品池验收

新轮次先核对 SEED 为零，绑定 MonetaryPolicy 后调用一次初始化。核对 27 个商品池的实物库存和配对资金 73,000 SEED，加上公共预算 2,000、战略储备 1,500 和运营资金 500，初始供应应为 77,000 SEED。钱包激活和首次装配不发币。按人物核对首次装配和免费播种标记，转手不重发，仍可使用尚未消耗的首次命名权。用未装配人物的已激活钱包验证付费抽卡。离线导入只使用已发布的构建摘要。

## 家具、服装和许愿池核验

第 23 项创建 `Furniture(Houses, Genesis)`。第 24 项创建 `WishingPool(Genesis, Furniture)`，许愿池在同一笔交易中创建独立的 `Apparel`。默认等待创建交易最终确认。测试网可在第 24 项明确选择提前绑定，此时必须已达到 `safe`，仍可能发生链重组。页面核验构造参数、运行时代码及三处空绑定，用管理员地址只读模拟下一步。第 25 项由管理员确认一次 `Genesis.bindWishingPool(pool)`。交易最终确认后，页面复核 `Genesis.wishingPool()`、`GenesisCharacters.wardrobe()` 和 `Houses.furniture()` 分别指向本轮许愿池、服装和家具合约。

请在开放抽取前完成核验。绑定前已铸造或发往合约钱包的初始套装可由持有人另行领取一次。旧部署无法原地升级。

### 可选的命令行独立复核

网页自动完成上述核验。维护者如需独立复核，使用已审查的基础 `manifest.json` 及其 SHA-256、可信 Base Sepolia RPC 和第 23 项家具交易哈希 `FURNITURE_TX` 和第 24 项许愿池交易哈希 `CREATE_TX`。第一条命令仅适用于绑定前，第二条仅适用于绑定最终确认后。两条命令均只读，禁止为复核重新创建合约或再次绑定。

```sh
node scripts/verify-wishing-pool.mjs --before-bind --rpc "$BASE_SEPOLIA_RPC" --base-sha256 "$BASE_SHA256" --tx "$CREATE_TX" --furniture-tx "$FURNITURE_TX" "$MANIFEST"
# 管理员完成绑定并等待最终确认后执行
node scripts/verify-wishing-pool.mjs --rpc "$BASE_SEPOLIA_RPC" --base-sha256 "$BASE_SHA256" --tx "$CREATE_TX" --furniture-tx "$FURNITURE_TX" "$MANIFEST" > manifest-with-wish.json
```

绑定前的模拟结果仅供核对。绑定后生成的 `manifest-with-wish.json` 可与网页完整记录的 `wishingPool.address` 和 `wishingPool.codeHash` 交叉核对。未通过核验时禁用许愿及垃圾箱相关签名。

## 广场商店和室内布置验收

两店分别核验合约地址、余额、授权和销售计数。Apparel 包含衣物 1–11、头饰 101–105。Furniture 当前目录为 1001–1064，协议预留至 1255。

- 确认素材和目录后，由 Genesis 管理员调用 `configure(item, price, cap, active)`。每件定价为 1–240,000 的整数 SEED，累计销售上限为 1–4,294,967,295。合约初始没有开放任何款式。下架再上架保留已售计数，销售上限不能低于已售数。初始装备和管理员赠送单独统计，销售上限不代表 NFT 总供应上限。
- 已激活钱包对所购款式对应的已验证合约地址授权本次应付的 SEED 最小单位，调用 `buy(item, expectedPrice)` 买一件。检查 `Purchased` 和 `TransferSingle`、钱包实收与金库实收。费用全额转入 Genesis Treasury，沿用日结归集。暂停模块 4、价格不符、售罄或收件合约拒收时整笔购买回滚。单独签署的代币授权不会随失败的购买撤回。
- Furniture.layout(house) 返回全屋版本和摆件。版本 0 表示尚未领取，1 表示已发放初始套装，后续允许空数组。arrange(house, props, expectedRevision) 校验房主、版本、房间和数量。最多 64 件。每个 uint32 的 0–7 位是款号，8–17 位是 X，18–25 位是 Y，26 和 30 位组合表示四向，27–29 位是房间，31 位标记绑定。家具 ID 为款号加 1000。模块 X 存为 800 加格数，每格 4 像素，Y 每格 2 像素。
- 验收同款不同编号的房屋。worn(wallet,item) 跨房汇总占用。解除绑定后仍留在房内，收纳后才能单独转出。装修变更使旧挂单失效。绑定件随房原位交割，未绑定件留在卖方，拒收时整笔回滚。转回时不重复获赠。

## Base Sepolia 测试部署

目标网络为 **Base Sepolia（84532）**。本轮只启用 Circle 官方测试 USDC。清单角色统一为 `USDC`，用 `IERC20Metadata` 读取外部代币 `0x036CbD53842c5426634e7929541eC2318f3dCF7e`，确认精度为 6 位小数。默认激活价 1 USDC（1,000,000 个最小单位）。玩家从[Circle 测试币水龙头](https://faucet.circle.com/)领取。该网络不部署测试稳定币，不开放 USDT。

本地链（31337）演练另行独立创建一枚 `MockUSDC` 并使用同一 `USDC` 角色，不创建 `MockUSDT`。以下交易数只适用于 Base Sepolia。初始倍率为 1×，900 游戏刻约 30 分钟。区块确认、随机数回调和 UTC 日预算使用各自的真实时间。

1. 打开[部署页](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)，连接部署钱包。恢复已有进度时须使用原部署账户。页面会核验基础包与扩展包。维护者可按[构建步骤](README.md#构建与测试)生成本地管理台和部署包，核对[发布脚本](scripts/public-kit.mjs)导出的接口、字节码与发布摘要。新部署包发布到 `gh-pages` 的 `ver-004/usdc-deploy/`，保留历史目录。
2. 在部署页核对测试网络、部署账户、USDC 地址与精度、Genesis 配置和摘要。该账户取得初始管理权限。请在钱包内完成确认，网页无需私钥或助记词。
3. 预检随机数服务、账户余额和当前报价。计划预算为 0.0039 测试 ETH，单次上限为 0.0001 测试 ETH。按上限可覆盖 39 次请求。部署 Gas、L1 数据费和后续额外抽取需另计。L2 余额预检按剩余操作估算并加 15% 预留，预留不会增加实际转账或签名中的 Gas 上限。以本次预检和钱包显示为准。
4. 核对 25 项操作及金额。前 22 项含 11 次直接创建，基础清单含 [39 个接口名称、32 个不同地址](README.md#合约结构)，已计入现有 Wrapper 和 USDC。后 3 项含两次直接创建和一次绑定。仅第 21 项转入随机数预算。普通钱包提交 25 笔交易，启用全部原子批量可合并为 19 次请求。钱包提示次数可能不同。

| 验收项 | 内容 | 普通请求 | 合并后请求 |
| --- | --- | ---: | ---: |
| 1–6 | EstateFactory、FarmSupport、参数与部署工厂、随机数适配器及 Genesis | 6 | 6 |
| 7–8 | 提交并确认配置，创建引擎与库存 | 2 | 1 |
| 9–10 | 创建农场、牧场及其依赖 | 2 | 2 |
| 11–13 | 关联农场、牧场及随机数调用方 | 3 | 1 |
| 14–15 | 创建市场、时钟、委托板、铸造控制器和商店 | 2 | 2 |
| 16–17 | 绑定发行、报价、时钟、委托板 | 2 | 1 |
| 18 | 创建财政合约 | 1 | 1 |
| 19–20 | 绑定货币合约并初始化 27 个商品池 | 2 | 1 |
| 21–22 | 注入随机数预算，开放 Circle 测试 USDC 激活 | 2 | 1 |
| 23 | 创建并核验家具集合 | 1 | 1 |
| 24 | 创建许愿池和服装集合，核验并模拟绑定 | 1 | 1 |
| 25 | 绑定许愿池及两套集合，等待最终确认并复核 | 1 | 1 |
| 合计 | 25 项逐项验收 | 25 | 19 |

[BalanceFactory](src/FarmBalance.sol) 在创建 FarmBalance 时使用 OpenZeppelin 的 ERC-1167 最小代理。核验 `implementation()` 指向的固定逻辑、家园 `balanceRules()` 返回的实例地址，以及该实例 `home()` 指向的本轮家园。实例的独立状态在创建时完成初始化，逻辑不可升级。实例地址用于参数交易、解锁授权和存粮。创建过程已包含在上表。

**新增核验**　通过 `FarmSupport.estates()` 核对本轮工厂，`Homestead.farmRoster()` 和 `cropland()` 必须指回同一家园。读 `Genesis.paidDraw()` 核对游戏绑定、首发权重和批次编号。新世界初始没有已开放的付费批次。首发 39 次随机数的预算不涵盖后续付费批次，开放前还需核对随机数服务余量。不要复用旧版签名包或将旧版 1155 余额按新编号解释。

## 中断与验收

进度条按已提交的项数显示。交易打包成功后会单独显示回执区块，等待网络最终确认时无需再签。节点查询超时、限流和暂停不会触发重发。第 24 项可选在 `safe` 区块进行提前预演和绑定，签名前再次核对预演区块，完整清单始终在第 25 项 `finalized` 后生成。

中断时保留最新的 `progress.json`。同一浏览器可读取本机进度，跨设备请在同一部署页导入最新记录，连接原钱包并切回 Base Sepolia。已完成本版基础 22 项且尚未发送扩展交易的，可用原 `manifest.json` 核验后继续第 23 项。已有扩展交易时，请使用包含这些交易的进度或完整记录。断线、拒签或超时后，先查明待处理交易的结果。等待最终确认时切勿重复发送、重新部署或重复拨款。合并批次内各项共享一笔成功交易。若已提交的下一笔缺失，打开「继续本版部署」补录哈希。若钱包加速替换了未确认的交易，可填入新哈希，只读核对后再继续。失败交易必须匹配本步骤且达到最终确认，才能由操作者重新预检并决定是否重试。

恢复链接使用 `#resume=家具交易哈希,许愿池交易哈希`，仅接受两笔公开的交易哈希。必须有对应的基础进度，扩展交易与链上合约核验通过后才可继续第 25 项。不会从链接导入合约地址或交易参数。

25 项全部验收后下载完整记录 `deployment.json`、基础 `manifest.json`、`abi.json` 与扩展 ABI，按[导入手册](scripts/IMPORT.md)检查并归档。复核部署账户、地址、代码摘要、权限、配置、时间倍率、回购池与商店关系。核对激活报价仅开放目标 USDC，默认值为 1,000,000。再绑定 Ver. 004 玩家端，使用两个测试账户分别卖出和买入小麦、鸡蛋，核对在售量、库存、SEED 流向与每日已用额度。先在本地测试销毁的权限和数量边界。真实销毁需要管理员另行决定。

在牧场验收时，先从 FarmBalance 读取自动喂食槽报价、11 个品种的照料时限与餐数上限。默认每栏 80 SEED，同栏共用 48 餐。检查手动喂食仍能独立运行。用新建牧栏核对解锁费进入回购池，同栏三个位置共享解锁状态。按栏存粮，核对 `feedStock` 的余粮、版本、资格掩码，以及 `feederState` 的单只计时。测试同时到期且缺粮时的轮转、错峰供餐、漏餐不补、收取后节粮、单只移出留粮和最后清栏退粮。验证自动进食后手动生产仍需原料和水。时间边界和死亡清理优先在本地模拟，不改动公共时钟。

## English

The game has not been deployed on Base Sepolia (84532). The buyback treasury and Wishing Pool have not been created. Use the [USDC deployment kit](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/) for the new round. Keep the [previous kit](https://kkaqua.github.io/Blockshire/ver-004/deploy/) for historical recovery only. Keep RC1–RC3 and Ver. 003 progress separate.

The only activation currency on Base Sepolia is Circle test USDC at `0x036CbD53842c5426634e7929541eC2318f3dCF7e`. Verify the external `USDC` role using `IERC20Metadata` and check for six decimals. The default price is 1 USDC (1,000,000 base units). Players obtain it from the [Circle faucet](https://faucet.circle.com/). No stablecoin is deployed on Base Sepolia. USDT activation is disabled. Local rehearsals alone deploy a separate `MockUSDC` under the same role.

The deployment page covers all 25 operations. The first 22 include eleven direct creations and a base manifest with 39 interface names at 32 distinct addresses, including the existing Wrapper and USDC. Steps 23–25 create Furniture and WishingPool, which creates Apparel, then bind all three. The page verifies the deployments and simulates binding before requesting approval. It checks all three links after finality. Five optional atomic groups can reduce 25 transactions to 19 wallet requests. At 1×, one game day lasts 30 minutes. Confirm wallet capabilities and prices during preflight. The planned randomness budget is 0.0039 test ETH with a 0.0001 cap per request, plus gas, L1 data fees and any additional funding.

The factory uses OpenZeppelin ERC-1167 clones. Check that the home’s `balanceRules()` instance delegates to the fixed logic at `BalanceFactory.implementation()` and that the instance’s `home()` points back to this home. The clone has independent storage and is initialized once at creation. The implementation is fixed. This adds no wallet deployment step. Direct gameplay and admin actions to the instance.

If interrupted, check pending transactions with the original account and resume from the latest `progress.json`. Avoid duplicate transactions. A verified 22-step base manifest can resume at step 23 if no extension transactions have been sent. After all 25 checks pass, save `deployment.json` for cross-device verification, the original-format `manifest.json` and `abi.json` for offline import, and the extension ABI. Verify receipts and deployed state on chain, then import the base record, bind the client and test both sides of crop and animal product trades. Check irreversible burns locally first.
