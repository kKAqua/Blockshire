# Ver. 004 测试 USDC 轮次部署与恢复

[合约与构建](README.md) · [管理台](admin/) · [公开记录导入](scripts/IMPORT.md) · [English](#english)

**游戏尚未部署，回购池和许愿池均未创建。** 本轮使用[USDC 新轮次部署包](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/)（`ver-004/usdc-deploy/`），无需先部署历史版本。Ver. 003 的钱包授权、资产、游戏进度和部署进度均留在原版。部署前可以进入 [Editor 练习](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)。

[历史部署包](https://kkaqua.github.io/Blockshire/ver-004/deploy/)（`ver-004/deploy/`）仅用于核对和恢复旧版进度。更早的构建按原版本恢复。

- [RC3 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc3/deploy/) · [RC3 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/contracts/ver-004/)
- [RC2 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc2/deploy/) · [RC2 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/)
- [RC1 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc1/deploy/) · [RC1 合约和部署说明](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/)

新轮次的部署计划、ABI 和进度文件必须来自同一构建。根据构建摘要区分历史版本。不要导入旧版进度或重新发送已确认的交易。

## 货币与商品池验收

新轮次先核对 SEED 为零，绑定 MonetaryPolicy 后调用一次初始化。核对 27 个商品池的实物库存和配对资金 73,000 SEED，加上公共预算 2,000、战略储备 1,500 和运营资金 500，初始供应应为 77,000 SEED。钱包激活和首次装配不发币。按人物核对首次装配和免费播种标记，转手不重发，仍可使用尚未消耗的首次命名权。用未装配人物的已激活钱包验证付费抽卡。离线导入只使用已发布的构建摘要。

分别部署家具集合与许愿池后，在管理员执行一次性绑定前先运行第一条命令。它在同一已最终确认的区块核对两笔创建交易、构造参数、运行时代码和三处空绑定，并从当前管理员地址只读模拟绑定。核对返回的四个地址。第一条命令的输出仅供复核，不能导入客户端。绑定交易最终确认后，再运行第二条命令检查三处实际关联并生成扩展清单。两条命令均不签名，不覆盖基础清单。

```sh
node scripts/verify-wishing-pool.mjs --before-bind --rpc "$BASE_SEPOLIA_RPC" --base-sha256 "$BASE_SHA256" --tx "$CREATE_TX" --furniture-tx "$FURNITURE_TX" "$MANIFEST"
# 管理员完成绑定并等待最终确认后执行
node scripts/verify-wishing-pool.mjs --rpc "$BASE_SEPOLIA_RPC" --base-sha256 "$BASE_SHA256" --tx "$CREATE_TX" --furniture-tx "$FURNITURE_TX" "$MANIFEST" > manifest-with-wish.json
```

先用本轮 Houses 和 Genesis 地址依次作为构造参数部署 Furniture，再用 Genesis 和 Furniture 地址部署 WishingPool，后者创建独立的 Apparel。核验创建交易、运行码与本轮地址后，用 Genesis.bindWishingPool 一次绑定。检查 GenesisCharacters.wardrobe() 对应 WishingPool.wardrobe()，Houses.furniture() 对应 WishingPool.furniture()。在开放抽取前完成。本轮绑定前已铸造或发往合约钱包的初始套装可由持有人另行领取一次。旧部署无法原地升级。

复核 `wishingPool.address` 和 `wishingPool.codeHash` 后，再用扩展清单固定玩家端摘要。未通过核验时禁用许愿及垃圾箱相关签名。

## 广场商店和室内布置验收

两店分别核验合约地址、余额、授权和销售计数。Apparel 包含衣物 1–11、头饰 101–105。Furniture 当前目录为 1001–1064，协议预留至 1255。

- 确认素材和目录后，由 Genesis 管理员调用 `configure(item, price, cap, active)`。每件定价为 1–240,000 的整数 SEED，累计销售上限为 1–4,294,967,295。合约初始没有开放任何款式。下架再上架保留已售计数，销售上限不能低于已售数。初始装备和管理员赠送单独统计，销售上限不代表 NFT 总供应上限。
- 已激活钱包对所购款式对应的已验证合约地址授权本次应付的 SEED 最小单位，调用 `buy(item, expectedPrice)` 买一件。检查 `Purchased` 和 `TransferSingle`、钱包实收与金库实收。费用全额转入 Genesis Treasury，沿用日结归集。暂停模块 4、价格不符、售罄或收件合约拒收时整笔购买回滚。单独签署的代币授权不会随失败的购买撤回。
- Furniture.layout(house) 返回全屋版本和摆件。版本 0 表示尚未领取，1 表示已发放初始套装，后续允许空数组。arrange(house, props, expectedRevision) 校验房主、版本、房间和数量。最多 64 件。每个 uint32 的 0–7 位是款号，8–17 位是 X，18–25 位是 Y，26 和 30 位组合表示四向，27–29 位是房间，31 位标记绑定。家具 ID 为款号加 1000。模块 X 存为 800 加格数，每格 4 像素，Y 每格 2 像素。
- 验收同款不同编号的房屋。worn(wallet,item) 跨房汇总占用。解除绑定后仍留在房内，收纳后才能单独转出。装修变更使旧挂单失效。绑定件随房原位交割，未绑定件留在卖方，拒收时整笔回滚。转回时不重复获赠。

## Base Sepolia 测试部署

目标网络为 **Base Sepolia（84532）**。本轮只启用 Circle 官方测试 USDC。清单角色统一为 `USDC`，用 `IERC20Metadata` 读取外部代币 `0x036CbD53842c5426634e7929541eC2318f3dCF7e`，确认精度为 6 位小数。默认激活价 1 USDC（1,000,000 个最小单位）。玩家从[Circle 测试币水龙头](https://faucet.circle.com/)领取。该网络不部署测试稳定币，不开放 USDT。

本地链（31337）演练另行独立创建一枚 `MockUSDC` 并使用同一 `USDC` 角色，不创建 `MockUSDT`。以下交易数只适用于 Base Sepolia。初始倍率为 1×，900 游戏刻约 30 分钟。区块确认、随机数回调和 UTC 日预算使用各自的真实时间。

1. 按[构建步骤](README.md#构建与测试)生成本地管理台和部署包。核对[发布脚本](scripts/public-kit.mjs)导出的接口、字节码与发布摘要。静态发布仅使用本版 `deployments/admin/` 下的公开文件，新部署包的目标路径为 `gh-pages` 的 `ver-004/usdc-deploy/`。保留历史目录。
2. 在部署页核对测试网络、部署账户、USDC 地址与精度、Genesis 配置和摘要。该账户取得初始管理权限。请在钱包内完成确认，网页无需私钥或助记词。
3. 预检随机数服务、账户余额和当前报价。计划预算为 0.0039 测试 ETH，单次上限为 0.0001 测试 ETH。按上限可覆盖 39 次请求。部署 Gas、L1 数据费和后续额外抽取需另计。L2 余额预检按剩余操作估算并加 15% 预留，预留不会增加实际转账或签名中的 Gas 上限。以本次预检和钱包显示为准。
4. 核对 22 项操作及金额，包括 11 次直接创建。基础清单含 [39 个接口名称、32 个不同地址](README.md#合约结构)，已计入现有 Wrapper 和 USDC。普通钱包提交 22 笔交易，支持原子批量时可合并为 16 批。钱包提示次数可能不同。只有第 21 项向随机数适配器转入测试 ETH 预算。许愿池另行部署和绑定。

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
| 合计 | 22 项效果逐项验收 | 22 | 16 |

[BalanceFactory](src/FarmBalance.sol) 在创建 FarmBalance 时使用 OpenZeppelin 的 ERC-1167 最小代理。核验 `implementation()` 指向的固定逻辑、家园 `balanceRules()` 返回的实例地址，以及该实例 `home()` 指向的本轮家园。实例的独立状态在创建时完成初始化，逻辑不可升级。实例地址用于参数交易、解锁授权和存粮。创建过程已包含在上表。

**新增核验**　通过 `FarmSupport.estates()` 核对本轮工厂，`Homestead.farmRoster()` 和 `cropland()` 必须指回同一家园。读 `Genesis.paidDraw()` 核对游戏绑定、首发权重和批次编号。新世界初始没有已开放的付费批次。首发 39 次随机数的预算不涵盖后续付费批次，开放前还需核对随机数服务余量。不要复用旧版签名包或将旧版 1155 余额按新编号解释。

## 中断与验收

保留进度文件。发生断线、拒签或超时后，先在钱包核对已经发出的交易。待处理交易应先查明结果，再用原账户、原网络和本版部署页核对进度。仅从已确认缺失的下一项继续。合并批次内各项共享一笔成功交易。未核实前不要重发或重复拨款。

全部验收后下载 `manifest.json` 与 `abi.json`，按[导入手册](scripts/IMPORT.md)检查并归档。复核部署账户、地址、代码摘要、权限、配置、时间倍率、回购池与商店关系。核对激活报价仅开放目标 USDC，默认值为 1,000,000。再绑定 Ver. 004 玩家端，使用两个测试账户分别卖出和买入小麦、鸡蛋，核对在售量、库存、SEED 流向与每日已用额度。先在本地测试销毁的权限和数量边界。真实销毁需要管理员另行决定。

在牧场验收时，先从 FarmBalance 读取自动喂食槽报价、11 个品种的照料时限与餐数上限。默认每栏 80 SEED，同栏共用 48 餐。检查手动喂食仍能独立运行。用新建牧栏核对解锁费进入回购池，同栏三个位置共享解锁状态。按栏存粮，核对 `feedStock` 的余粮、版本、资格掩码，以及 `feederState` 的单只计时。测试同时到期且缺粮时的轮转、错峰供餐、漏餐不补、收取后节粮、单只移出留粮和最后清栏退粮。验证自动进食后手动生产仍需原料和水。时间边界和死亡清理优先在本地模拟，不改动公共时钟。

## English

The game has not been deployed on Base Sepolia (84532). The buyback treasury and Wishing Pool have not been created. Use the [USDC deployment kit](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/) for the new round. Keep the [previous kit](https://kkaqua.github.io/Blockshire/ver-004/deploy/) for historical recovery only. Keep RC1–RC3 and Ver. 003 progress separate.

The only activation currency on Base Sepolia is Circle test USDC at `0x036CbD53842c5426634e7929541eC2318f3dCF7e`. Verify the external `USDC` role using `IERC20Metadata` and check for six decimals. The default price is 1 USDC (1,000,000 base units). Players obtain it from the [Circle faucet](https://faucet.circle.com/). No stablecoin is deployed on Base Sepolia. USDT activation is disabled. Local rehearsals alone deploy a separate `MockUSDC` under the same role.

The Base Sepolia plan covers 22 operations, 39 interface names at 32 distinct addresses including the existing Wrapper and USDC, and eleven direct creations. Five optional atomic groups can reduce 22 wallet transactions to 16 batches. Deploy and bind the Wishing Pool separately. At 1×, one game day lasts 30 minutes. Confirm wallet capabilities and prices during preflight. The planned randomness budget is 0.0039 test ETH with a 0.0001 cap per request, plus gas, L1 data fees and any additional funding.

The factory uses OpenZeppelin ERC-1167 clones. Check that the home’s `balanceRules()` instance delegates to the fixed logic at `BalanceFactory.implementation()` and that the instance’s `home()` points back to this home. The clone has independent storage and is initialized once at creation. The implementation is fixed. This adds no wallet deployment step. Direct gameplay and admin actions to the instance.

If interrupted, check pending transactions with the original account before resuming. After all 22 checks pass, save the public manifest and ABI. Verify receipts and deployed state on chain, then import the record, bind the client and test both sides of crop and animal product trades. Check irreversible burns locally first.
