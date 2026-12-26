# Ver. 004 RC7 USDC 公开部署记录导入

**仅在本版部署完成后使用。** 在 `contracts/ver-004/` 执行，使用 `ver-004-rc7` 对应的编译产物、ABI 和公开清单。保留以前各版的文件和进度供原版核验。新部署仅接受 Base Sepolia 的 Circle 测试 USDC。先安装锁定依赖并完成当前版本的 `npm run build`。[部署页](https://kkaqua.github.io/Blockshire/ver-004/rc7/usdc-deploy/)完成 25 项核验后，保存完整记录。下方文件名仅为示例，请使用实际下载的文件路径。

- 一次签名部署的完整记录包含 22 项基础回执及 `extension` 和 `wishingPool`。导入时校验全部 25 项操作，发布目录仍只写入基础清单和 ABI。请另行保留完整记录。
- 保留原有 `manifest.json` 基础清单格式兼容性。直接部署的轮次请传入基础清单，可另附 `abi.json`。

未完成的进度记录、钱包备份和带密钥的配置不可传给导入命令。不要重发已确认的交易。

```sh
node --test scripts/import-deployment.test.mjs
node scripts/import-deployment.mjs ~/Downloads/deployment.json
```

[基础清单](../README.md#合约结构)含 32 个不同地址，包括现有 Wrapper 和 USDC。五类配方金库共用一个地址，其他三组别名分别对应创世配置、铸造条件和市场时钟。旧版清单保留 37 个不同地址。离线导入仍严格核对指定发布包的摘要，候选版测试摘要不可替代正式发布记录。

默认只读。工具会核对 Base Sepolia、1× 初始倍率、39 个接口名称对应的地址和代码摘要、22 项回执的顺序和批次、随机数预算、Genesis 配置及发布版构建与 ABI 摘要。可省略 ABI 文件，此时使用匹配发布摘要的本地编译结果。默认接受部署页的两套预设。使用工具箱定制配置时，两次导入命令都加上 `--plan /path/to/reviewed-genesis.json`，指定部署前独立确认的配置。

在线恢复进度时校验 `BalanceFactory.support()` 指向本轮 FarmSupport，并通过 `Homestead.farmRoster()` 读取农场管理合约，确认其代码、家园绑定和装配限制。

核对本轮家园 `balanceRules()` 对应的 FarmBalance 实例，及 `BalanceFactory.implementation()` 对应的固定实现。实例使用 ERC-1167 代理字节码，两处的运行时代码摘要应分别核对。家园关联、报价、授权和游戏状态均以本轮实例为准。

一次签名部署时，`deployer` 是管理员，回执中的 `sender` 是支付执行费用的地址。`roundId` 保存左侧补零的部署合约地址。离线导入会推导确定性地址，核对付款人、回执顺序、扩展包摘要和三个扩展合约的代码摘要。离线检查无法证明交易已上链。发布前请通过部署页复核原始交易、管理员权限、Genesis 地址及许愿池、服装、家具三处链上绑定。

直接部署的轮次也可按[独立复核说明](../ROUNDS.md#可选的命令行独立复核)只读核验扩展合约。确认 FarmBalance 提供分阶段照料、自动喂食槽解锁及余粮查询接口，并核对 `feedStock` 的整栏余粮、版本和资格掩码，以及 `feederState` 的单只阶段、最近进食和下一餐三个返回值。

```sh
node scripts/import-deployment.mjs --write ~/Downloads/deployment.json
node admin/build.mjs
```

只向仓库根目录下的 `deployments/84532/ver-004-rc7/` 新增两个公开文件，内容相同则跳过。目标目录已有不同记录或不完整文件时会停止。保留 `current.json` 及所有历史部署目录。管理台构建会将部署记录和 ABI 绑定到本地输出的 Ver. 004 客户端，仍需单独测试并发布。

## RC7 链上归档

同目录的 `deployment.json` 是使用 Base Sepolia 公开交易和日志重建的完整记录，包含 22 项基础和 3 项扩展回执。创建时间使用部署会话首次上链时间。启动交易为 [0x2b12…09b1](https://sepolia.basescan.org/tx/0x2b12e7c4887a06eea027cc66418a64603038cf8afdaca0c9ffd185e9c53309b1)，最后的绑定和权限交接在 [区块 76943026](https://sepolia.basescan.org/tx/0xfe40ca6580a8cfd407ba6cbe7ff368084e18d332ad34fa7f948e6028224a21ac) 完成。离线导入命令会检查已有归档和基础清单的一致性。合约当前状态仍须在线核对。

## 一次签名网页的构建与回归测试

依赖 Forge、Anvil、Node.js、Python Playwright 和 Chromium。先在本目录执行 `npm ci` 与 `npm run build`，再执行以下命令。浏览器测试只使用本机 Anvil，并拦截所有网页请求。第二次故意丢弃钱包已发送交易的响应，两次都在自动执行中刷新页面。

```sh
export RC7_STAGE="$(mktemp -d)"
node scripts/standalone-rc7.mjs "$RC7_STAGE"
python3 scripts/test/rc7browser.py
RC7_LOST_RESPONSE=1 python3 scripts/test/rc7browser.py
```

发布整个 `RC7_STAGE` 目录至 `ver-004/rc7/`，网页入口为 `usdc-deploy/`。临时账户只应收取本轮测试 Gas 预算。页面通过 IndexedDB 保存恢复材料，浏览器同源脚本有权使用它。关闭页面会暂停发送，清除数据会失去临时账户。启动后七天内应完成随机数拨款。如果到期仍未拨款，管理员可调用部署合约的 `refundUnusedFunding()` 取回未拨付的随机数预算。该异常回收操作需要管理员另发交易，无法收回临时账户中的 Gas 余额。
