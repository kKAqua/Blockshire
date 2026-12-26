# Ver. 004 RC6 USDC 公开部署记录导入

**仅在本版部署完成后使用。** 在 `contracts/ver-004/` 执行，使用 `ver-004-rc6` 对应的编译产物、ABI 和公开清单。分别保留 RC1 至 RC5 的文件和进度供原版核验。新部署仅接受 Base Sepolia 的 Circle 测试 USDC，旧版双币进度请用原包恢复。先安装锁定依赖并完成当前版本的 `npm run build`。[部署页](https://kkaqua.github.io/Blockshire/ver-004/rc6/usdc-deploy/)完成 25 项核验后，分别保存以下文件。禁止重复部署已确认的合约。

- `manifest.json` 和 `abi.json` 保留原有 22 项基础清单和接口格式，供下方离线命令使用。
- `deployment.json` 在基础清单顶层增加 `extension` 和 `wishingPool`。前者包含扩展包摘要 `digest` 和 3 项操作的 `receipts`（批量模式下共用交易哈希），后者包含许愿池地址 `address` 和运行时代码摘要 `codeHash`。保存此完整记录和扩展 ABI，供跨设备恢复及复核。

完整记录和未完成的 `progress.json` 都用于[同页恢复](../ROUNDS.md#中断与验收)，请勿传给基础清单导入命令。若只完成前 22 项且未发出扩展交易，可用原基础清单继续。禁止导入钱包备份和带密钥的配置。

```sh
node --test scripts/import-deployment.test.mjs
node scripts/import-deployment.mjs ~/Downloads/manifest.json ~/Downloads/abi.json
```

[基础清单](../README.md#合约结构)含 32 个不同地址，包括现有 Wrapper 和 USDC。五类配方金库共用一个地址，其他三组别名分别对应创世配置、铸造条件和市场时钟。旧版清单保留 37 个不同地址。离线导入仍严格核对指定发布包的摘要，候选版测试摘要不可替代正式发布记录。

默认只读。工具会核对 Base Sepolia、1× 初始倍率、39 个接口名称对应的地址和代码摘要、22 项回执的顺序和批次、随机数预算、Genesis 配置及发布版构建与 ABI 摘要。可省略 ABI 文件，此时使用匹配发布摘要的本地编译结果。默认接受部署页的两套预设。使用工具箱定制配置时，两次导入命令都加上 `--plan /path/to/reviewed-genesis.json`，指定部署前独立确认的配置。

在线恢复进度时校验 `BalanceFactory.support()` 指向本轮 FarmSupport，并通过 `Homestead.farmRoster()` 读取农场管理合约，确认其代码、家园绑定和装配限制。

核对本轮家园 `balanceRules()` 对应的 FarmBalance 实例，及 `BalanceFactory.implementation()` 对应的固定实现。实例使用 ERC-1167 代理字节码，两处的运行时代码摘要应分别核对。家园关联、报价、授权和游戏状态均以本轮实例为准。

离线检查仅覆盖基础清单。发布前在部署页导入 `deployment.json`，复核原始交易、部署钱包、Genesis 地址及许愿池、服装、家具三处链上绑定。也可按[独立复核说明](../ROUNDS.md#可选的命令行独立复核)只读核验扩展合约。确认 FarmBalance 提供分阶段照料、自动喂食槽解锁及余粮查询接口，并核对 `feedStock` 的整栏余粮、版本和资格掩码，以及 `feederState` 的单只阶段、最近进食和下一餐三个返回值。无需重发交易。

```sh
node scripts/import-deployment.mjs --write ~/Downloads/manifest.json ~/Downloads/abi.json
node admin/build.mjs
```

只向仓库根目录下的 `deployments/84532/ver-004-rc6/` 新增两个公开文件，内容相同则跳过。目标目录已有不同记录或不完整文件时会停止。保留 `current.json` 及所有历史部署目录。管理台构建会将部署记录和 ABI 绑定到本地输出的 Ver. 004 客户端，仍需单独测试并发布。
