# Ver. 004 RC1 部署与恢复

[合约与构建](README.md) · [管理台](admin/) · [公开记录导入](scripts/IMPORT.md) · [English](#english)

**尚未部署。** 本次计划从新的 Ver. 004 RC1 合约开始，无需先部署历史版本。Ver. 003 的钱包授权、资产、游戏进度和部署进度均留在原版。部署前可以进入 [Editor 练习](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)。

## Base Sepolia 测试部署

[RC1 部署页](https://kkaqua.github.io/Blockshire/ver-004/deploy/)的目标链为 Base Sepolia（84532），发布标识为 `ver-004-rc1`。初始倍率为 10×，900 游戏刻约 3 分钟。区块确认、随机数回调和 UTC 日预算使用各自的真实时间。

1. 按[构建步骤](README.md#构建与测试)生成本地管理台和部署包。核对[发布脚本](scripts/public-kit.mjs)导出的接口、字节码与发布摘要。静态发布仅使用本版 `deployments/admin/` 下的公开文件，目标为 `gh-pages` 的 `ver-004/`。
2. 在部署页核对测试网络、部署账户、Genesis 配置和摘要。该账户取得初始管理权限。请在钱包内完成确认，网页无需私钥或助记词。
3. 预检随机数服务、账户余额和当前报价。计划预算为 0.0039 测试 ETH，单次上限为 0.0001 测试 ETH。按上限可覆盖 39 次请求。部署 Gas、L1 数据费和后续额外抽取需另计。以本次预检和钱包显示为准。
4. 逐项核对交易及金额。计划有 8 次直接创建，共 18 项操作，验收 37 个地址。普通钱包预计发起 18 笔交易。若网络与账户支持原子批量，启用合并后预计为 12 次请求。钱包的提示次数可能不同。只有第 16 项向随机数适配器转入测试 ETH 预算。

| 验收项 | 内容 | 普通请求 | 合并后请求 |
| --- | --- | ---: | ---: |
| 1–4 | 参数与部署工厂、两种测试币、随机数适配器、Genesis 和初始资产 | 4 | 4 |
| 5–6 | 提交并确认配置，创建引擎与库存 | 2 | 1 |
| 7–8 | 创建农场、牧场及其依赖 | 2 | 2 |
| 9–11 | 关联农场、牧场及随机数调用方 | 3 | 1 |
| 12–13 | 创建市场、时钟、委托板、铸造控制器和商店 | 2 | 2 |
| 14–15 | 绑定发行、报价、时钟、委托板，向回购池注入 160,000 SEED | 2 | 1 |
| 16–18 | 注入随机数预算，开放模拟 USDC 与 USDT 激活 | 3 | 1 |
| 合计 | 18 项效果逐项验收 | 18 | 12 |

## 中断与验收

保留进度文件。发生断线、拒签或超时后，先在钱包核对已经发出的交易。待处理交易应先查明结果，再用原账户、原网络和本版部署页核对进度。仅从已确认缺失的下一项继续。合并批次内各项共享一笔成功交易。未核实前不要重发或重复拨款。

全部验收后下载 `manifest.json` 与 `abi.json`，按[导入手册](scripts/IMPORT.md)检查并归档。复核部署账户、地址、代码摘要、权限、配置、时间倍率、回购池与商店关系。再绑定 Ver. 004 玩家端，使用两个测试账户分别卖出和买入小麦、鸡蛋，核对在售量、库存、SEED 流向与每日已用额度。先在本地测试销毁的权限和数量边界。真实销毁需要管理员另行决定。

## English

This is a fresh Base Sepolia deployment candidate, chain ID 84532, release `ver-004-rc1`. Keep Ver. 003 data and progress separate. The initial clock runs at 10×, about three minutes per game day. The plan covers 18 operations, 37 addresses and eight direct creations. Four optional atomic groups can reduce 18 wallet requests to 12. Confirm actual capabilities and prices during preflight. The planned randomness budget is 0.0039 test ETH with a 0.0001 cap per request, plus separate gas, L1 data fees and any additional funding.

If interrupted, check pending transactions with the original account before resuming. After all 18 checks pass, save the public manifest and ABI. Verify receipts and deployed state on chain, then import the record, bind the client and test both sides of crop and animal product trades. Check irreversible burns locally first.
