# BlockShire · Ver. 003 RC5 部署与复核

[合约说明](README.md) · [公开部署记录导入](scripts/IMPORT.md) · [后台配置](config/genesis.dashboard.json) · [部署执行器](scripts/deploy-core.mjs) · [English](#english)

**当前 RC5 已部署并绑定玩家端。** [查看交易与合约地址](../../deployments/84532/ver-003-rc5/)或[进入游戏](https://kkaqua.github.io/Blockshire/ver-003/player.html)。测试本轮无需再次部署。以下步骤供独立部署或核对历史进度使用。

**旧记录请在对应版本继续核对**。已有 `ver-003-rc4` 进度请打开 [RC4 续部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc4/deploy/)，已有 `ver-003-rc3` 进度请打开 [RC3 续部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc3/deploy/)，已有 `ver-003-rc2` 进度请打开 [RC2 续部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc2/deploy/)，已有 `ver-003-rc1` 进度请打开 [RC1 续部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc1/deploy/)。使用原账户和原始记录，勿在 RC5 重发交易。

[RC5 部署页](https://kkaqua.github.io/Blockshire/ver-003/deploy/)会重新创建合约、代币、市场和随机数适配器。Ver. 002、RC1、RC2、RC3 和 RC4 的资产、授权、进度与挂单留在旧合约中。保留旧清单与 ABI，切换前端不会停止旧合约运行。

## Base Sepolia 测试部署

公开部署包固定使用链 ID `84532`、版本标识 `ver-003-rc5` 和 10× 初始倍率。游戏日由 900 个游戏刻度组成，每天约 180 秒。区块确认、随机数回调和按 UTC 计算的日预算沿用真实时间。游戏刻度与链上区块高度分开显示。

公开页面从后台 data.json 读取 37 份接口与两套配置。钱包直接创建的 8 份合约分别使用带源码路径、源码摘要、编译器信息和创建字节码的 JSON 文件。其余模块仅使用接口。部署页会在连接钱包前校验各文件与整套构建的摘要。公开目录不包含个人部署记录或签名，构建与验收见 [发布脚本](scripts/public-kit.mjs) 和 [一致性测试](scripts/public-kit.test.mjs)。

1. 使用能直接创建合约的测试账户，核对地址、网络、配置摘要和费用。该账户拥有初始管理权限。页面只连接钱包。请勿将助记词、私钥或加密钱包文件交给网页。
2. 浏览器预检检查随机数服务、账户余额和报价。默认测试预算为 0.0039 测试 ETH，单次请求上限为 0.0001。按上限可覆盖 39 次创世请求。宠物等额外请求需另留预算。部署 Gas、L1 数据费另计。
3. 普通钱包从头部署共 18 笔。若当前账户在该网络已支持原子批量，勾选合并选项后，可将四组操作合并，整套流程为 12 次请求。工具不会要求升级账户。钱包实际弹窗次数由扩展决定。
4. 核对每次请求的收款方、金额与操作列表。只有第 16 项 `fund` 转出随机数预算。合并提交时，它与第 17、18 项同属最后一组。创建前按本次初始化代码和构造参数估算 Gas，预检和请求均采用 16,777,216 的上限。预检失败时停止并核对，不能用离线估算替代。
5. 完成后保存 `manifest.json` 和 `abi.json`，按[公开部署记录导入手册](scripts/IMPORT.md)离线核对。同一来源下的运营后台会尝试读取已完成的公开记录。对外启用新版本前先核对地址、代码哈希、时间倍率、运营权限、市场与玩家流程。

| 验收项 | 内容 | 普通请求 | 原子请求 |
| --- | --- | ---: | ---: |
| 1–4 | 参数工厂、部署工厂、两种测试币、随机数适配器、Genesis 及初始资产合约 | 4 | 4 |
| 5–6 | 提交完整配置并按摘要确认，创建引擎与库存 | 2 | 1 |
| 7–8 | 创建农场、牧场与各自的 NFT 和依赖 | 2 | 2 |
| 9–11 | 关联农场、牧场与随机数调用方 | 3 | 1 |
| 12–13 | 创建市场、时钟、NPC 委托板、铸造控制器和商城 | 2 | 2 |
| 14–15 | 绑定发行规则、设置价格、绑定时钟与委托板、向回购池注入 160,000 SEED | 2 | 1 |
| 16–18 | 仅向随机数适配器拨款，开放两种模拟币激活 | 3 | 1 |
| 合计 | 37 个验收地址，18 条效果记录 | 18 | 12 |

[Launch.sol](src/Launch.sol) 将两种模拟币并入工厂创建，将时钟和委托板并入市场创建。八笔创建均由部署账户直接发出。四组原子调用要求每组只有一个成功的交易哈希。每个效果分别验证对应事件和链上状态，同组仅首条记录计入实际 Gas。

### 在第 15 项后恢复

旧版部署页向 MetaMask 请求最后一组时，纯转账的空数据可能触发 `Invalid params`。修复版对该笔拨款只传收款地址与金额，保留两笔激活的调用数据。合约构建摘要、预算和本机进度键均保持不变。

先保存进度并核对钱包历史。若仍有待处理交易，等待结果。使用原浏览器、部署账户和 Base Sepolia 打开最新部署页，点击「检查已有连接」。只有回查通过且进度仍为 15/18 时，才从第 16 项继续。保留合并通常剩一次请求。若钱包仍拒绝该组合，重新核对后取消勾选「合并关联操作和激活设置」，分别确认第 16–18 项。进度为空、已有拨款或校验报错时停止并核对原始记录。

## 地块和牧场清理

先部署 BalanceFactory，创建 Homestead 时通过这个工厂创建独立的 FarmBalance。为满足创建代码上限，RC5 比 RC4 多一笔创建交易。验收时检查双向关联、初始配置摘要和各模块的操作接口。管理员后续提交的[参数交易](../../docs/ver-003/README.md#balance)不会重写创世摘要。

RC5 的创世目录共 95 款。加工铺提供水壶、水桶、锄头、锤子及镰刀，五种工具每个账户各可免费领取一次。镰刀是道具 NFT `7006`，类别 `15`。一把新镰刀有 100 点耐久。每块地收获或清理默认消耗 1 点。死亡作物同样需要镰刀，清理后只释放地块，不产出农产品。转移镰刀后不会重置免费领取资格。加工铺补购起价 20 SEED，以交易前的链上报价为准。

动物死亡后仍占栏位。普通移除、收取和喂食均不可用。默认清理费用按品种基础购价的 5% 向下取整至整枚 SEED，最低 2、最高 10 SEED。每次只处理指定栏内的一个槽位。

1. 根据槽位中的品种调用 `Wildlife.disposalFee(animal)` 获取费用，返回值以 SEED 最小单位计。
2. 检查并按需授权 SEED 给该版本的 `Wildlife` 地址。玩家应核对费用后再确认清理。
3. 调用 `Wildlife.clearDeadAnimalAt(slot, position, expectedFee)`。栏位和槽位均从 0 开始，`expectedFee` 原样传入报价。成功后复核余额和槽位，报价有变化时重新读取并确认。

## 恢复中断的部署

保留浏览器记录和下载的 `progress.json`，使用同一网络、同一账户、同一编译产物和原配置。仅打开一个部署窗口。

- 从第一条交易哈希开始即可导入核验。合约地址从链上重建。验证创建交易的初始化代码、构造参数、收据、事件及已完成的关联。
- 已发出的批次先按钱包批次 ID 查询。遇到未知状态、部分成功或收据不符时停止。只有确认未提交或整组回退后，才能通过新一轮核对继续。不会自动补发。
- 步骤与链上余额、绑定或价格不一致时，先核对钱包和浏览器保存的最新记录。缺失哈希不能靠文件名推断。勿用空白进度重开。
- 对已完成的 18 项可重新核对并下载清单。普通交易中断在一组中途时，恢复后只逐项提交该组剩余操作。

## 本地搭建与复测

在 `contracts/ver-003/` 使用 Node.js 22.13+、npm、Foundry、tar 和 Python 3。首次构建需要下载并验证依赖。第一个终端启动本地 Anvil。

```sh
npm ci --ignore-scripts
npm run build
npm run check:contracts
npm run chain
```

第二个终端执行以下命令。清单按网络和标签保存在合约包的 `deployments/<chainId>/<tag>/`。名称只能使用小写字母、数字、连字符和下划线，首字符必须为字母或数字。仅新标签可部署。

```sh
npm run round -- check local
npm run round -- deploy local ver-003-rc5
npm run round -- prepare local ver-003-rc5
npm run round -- verify local ver-003-rc5
npm run round -- list local
npm run round -- use local ver-003-rc5
npm run test:rounds
```

本地模拟 Wrapper 多一次创建，合计 19 笔。`prepare` 仅适用于全新的本地环境，使用第二和第三个模拟钱包作农户与买家。默认农户在加工铺领齐五种工具，再开拓第二块地，种植四份小麦种子，建设首栏，购入一只鸡并完成两次生产。最终保留一块待收割地、一块已浇水施肥的地和三份在售小麦，每份挂价 6 SEED。镰刀剩余 98 点耐久，农户剩余 35 SEED，买家持有 1,000 SEED。该脚本推进整条本地链的时间。

`verify` 只读复核。`use` 在复核后更新 `current.json`。重新部署前，确认测试目标是否真的需要新合约。重置 Anvil 丢失的链状态不能仅凭清单恢复。

## 按指定地址制作本地签名包

使用已审核配置和部署账户的公开地址替换环境变量。完整私钥和助记词不得写入命令、代码或部署包。

```sh
export BLOCKSHIRE_SPEED=10
export BLOCKSHIRE_GENESIS=./config/genesis.dashboard.json
npm run round -- check sepolia
npm run kit -- ver-003-rc5 "$DEPLOYER_ADDRESS"
cd deployments/browser/ver-003-rc5
python3 serve.py
```

访问 [本地签名页](http://127.0.0.1:18765/)。恢复时在合约包根目录用 `npm run kit -- ver-003-rc5 "$DEPLOYER_ADDRESS" /path/to/progress.json`，进入生成的 `ver-003-rc5-resume` 目录启动服务。恢复包只允许继续原部署。

通过命令行签名时，需在独立终端设置仓库之外的 `BLOCKSHIRE_KEYSTORE` 加密测试钱包路径、`BLOCKSHIRE_GENESIS`、`VRF_BUDGET_ETH` 和 `VRF_MAX_FEE_ETH`，再运行 `npm run round -- deploy sepolia ver-003-rc5`。命令行直接广播交易。浏览器已经部署或正在恢复时不要同时执行此命令。命令行部署后可运行 `npm run round -- verify sepolia ver-003-rc5`，它读取合约包目录内的 `deployments/84532/ver-003-rc5/`。浏览器部署请在原页面复核链上记录，再按[导入手册](scripts/IMPORT.md)写入仓库根目录的公开记录。两个目录互相独立。

## English

[Ver. 003 RC5](https://kkaqua.github.io/Blockshire/ver-003/deploy/) uses an independent Base Sepolia deployment. Return to the [RC4 recovery page](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc4/deploy/), [RC3 recovery page](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc3/deploy/), [RC2 recovery page](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc2/deploy/) or [RC1 recovery page](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc1/deploy/) for earlier progress. Never resend an older transaction using RC5.

In RC5 both harvesting and clearing dead crops cost one durability point per plot on the Sickle (item 7006, 100 points when new). Each account may claim the sickle free once. The initial replacement price is 20 SEED. Preserve the earlier manifest and ABI. Existing NFTs, balances, orders and allowances stay with the previous deployment. The public kit starts the clock at 10×, or roughly three minutes per game day.

Dead animals remain in place until explicitly cleared. Read the fee from `Wildlife.disposalFee`, approve SEED to Wildlife if needed and pass the exact quote to `clearDeadAnimalAt`. The default fee is 5% of the base breed price, rounded down to whole SEED and clamped to 2–10 SEED.

The same deployment executor supports ordinary wallets and accounts with atomic calls already enabled on chain 84532. Eight creations remain direct transactions from the initial administrator. Two constructor bundles replace four independent creations. The remaining ten calls run individually or in four complete atomic groups, giving 18 or 12 requests. The manifest records each of the 18 verified effects and all 37 addresses. Wallet confirmation screens and actual costs vary.

Confirm the account, budget, initial configuration and code fingerprints before starting. Save the manifest and ABI after verification. If interrupted, retain the original progress file and wallet. Recovery verifies each receipt from the first hash, replays the expected creation parameters, checks events and reads the resulting bindings. Pending wallet batches are queried by ID before proceeding. Never start a new deployment to repair an unknown or incomplete transaction.

Run the local commands above for an isolated fixture. The local wrapper adds one creation. The optional fixture advances the shared local clock, uses two plots and one pen, feeds one chicken for two cycles, and lists three wheat at 6 SEED each. The simulated randomness service cannot verify a live Chainlink callback.
