# BlockShire Admin · Ver. 002 独立管理后台

[中文白皮书](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#admin-dashboard) · [English guide](#english) · [轮次与签名包](../ROUNDS.md) · [动态天赋](../TALENTS.md) · [世代与商城](../GENERATIONS.md)

后台是独立静态站点。打开页面默认进入沙盒，使用 92 款 Genesis 配置和演示余额。刷新页面会清空本地更改。已部署游戏继续直接运行在链上，关闭后台不会中断游戏。

## Base Sepolia 实测

[部署页](https://kkaqua.github.io/Blockshire/ver-002/deploy/) · [实测后台](https://kkaqua.github.io/Blockshire/ver-002/) · [玩家入口](https://kkaqua.github.io/Blockshire/ver-002/player.html) · [创作工具箱](https://kkaqua.github.io/Blockshire/toolbox/)

**加入现有轮次。** 选择「使用已发布轮次 · Base Sepolia」或 **Use published round · Base Sepolia**，核对[本轮地址](../../../deployments/84532/qa-002/)后再连接钱包。使用现有轮次时无需执行以下部署步骤。

### 部署新轮次

1. 在钱包中选择 Base Sepolia（84532）与独立的测试部署账户。该账户将是初始管理员。公开部署页锁定 1×，一个游戏日约 30 分钟。预设采用后台建议配置，可手动选择原始方案或载入同浏览器下的 Genesis 草稿。核对配置、摘要与预算。
2. 选择“连接钱包并预检”。初始随机数预算为 0.0039 测试 ETH，单次上限为 0.0001，Gas 和数据费另计。预检价格可能随区块变化。逐笔检查并确认 21 笔交易。第 19 笔注资，最后两笔开放模拟币激活。
3. 在签名过程中保留当前页和原账户。中断时保存进度并核对待处理交易。已有 10 至 21 笔确认记录可由页面重新核验后继续。若仅确认前 1 至 9 笔，请先逐笔核对回执和地址，避免重复创建。完成后保存 `manifest.json` 和 ABI。只将校验完成的轮次用于实测。
4. 换用有测试 ETH 的普通玩家账户，按[玩家步骤](../../../docs/MECHANICS.zh-CN.md#rc1-playtest)操作。轮次保存在当前浏览器，可手动选择或导入清单。其他设备可选择已发布轮次，未发布的轮次需导入可信清单。浏览器草稿和定稿图片只影响本地预览。

### 构建公开测试入口

从合约目录运行，需安装 Foundry 和 Node.js。

```sh
cd contracts/ver-002
npm ci --ignore-scripts
npm run admin:build
node scripts/public-kit.mjs deployments/admin/deploy
```

将 `deployments/admin/` 内的静态文件发布到 `gh-pages` 的 `ver-002/`。构建脚本检查 Solidity 源码摘要、编译参数与合约体积。部署页在浏览器内核对部署包和 Genesis 配置，再由扩展钱包逐笔签名。不要发布本地工作区或钱包资料。

## Genesis 机制预设

打开「机制预设」即可查看六个系列的 92 款 NFT。默认先展示肥料、饲料、水壶和水桶的效果、获取方式和使用限制。「建议值」页列出3 款房屋和 3 款农场。卡片上的进度示例按单件计算。实际装配时同类加成先相加，再作用于基础值。

- [后台建议配置](../config/genesis.dashboard.json)是沙盒和部署草稿的默认值。13 位角色均使用原定天赋，另给房屋和农场提供六项建议值。
- [原始示例](../config/genesis.example.json)将房屋和农场的天赋留空，13 位角色和作物标签与建议版一致，供原测试、素材快照和本地命令行默认配置使用。可在「Genesis 配置」切换预设并试用。
- 「导出建议配置」下载完整预设。「Genesis 配置 → 导出配置」保存当前部署草稿。天赋管理里的单项操作仅修改当前沙盒或选定轮次，不覆盖部署草稿。
- 将 BLOCKSHIRE_GENESIS 指向 config/genesis.dashboard.json 即可把整套建议值用于新轮次。已部署的轮次始终使用各自链上的配置。公开铸造、商城报价、回购开关、发行额度和合法来源没有因加载预设而改变。

「Genesis 配置」中可为 34 款角色、房屋、农场和宠物编辑条件天赋，在种子页选择作物标签。后代先登记款式，在「天赋管理」增删单项，再开放铸造。支持已发行资产、跨代种族继承与单款覆盖。使用本版本的部署清单及 ABI，旧草稿需补齐 special 和 cropTags。参见[效果 ID、时点与限制](../TALENTS.md)。

| 资产 | 默认加成 |
|---|---|
| Kael | 热带作物生长 +15% |
| Luna | 5% 概率为有效收获增加一份 |
| Orion | 遭遇概率相对 +10%，20% 提高到 22% |
| Nyx | 夜间作物生长 +15% |
| Flora | 花卉生长 +20% |
| Zero | 工具损耗 −20% |
| Yuki | 寒带作物生长 +15% |
| 小木屋、洋房、神秘树屋 | 依次为首次浇水效果 +5%、施肥效果 +5%、宠物加成放大 5% |
| 翠绿平原、阳光海岸、霜雪高地 | 依次为施肥效果 +5%、海岸作物生长 +2%、驯服概率相对 +5% |

## 本地启动

在本分支的 `contracts/ver-002` 目录运行。需要 Node 22 或更新版本、npm、Foundry、tar 和 Python 3。

```sh
npm ci --ignore-scripts
npm run admin:build
npm run admin:serve
```

访问 [本地后台](http://127.0.0.1:18766/)。构建只写入 `deployments/admin`，不含钱包、部署清单或签名。部署静态站点时只发布这个子目录。不要公开整个 deployments 目录。

默认按 [固定素材版本](https://github.com/kKAqua/Blockshire/tree/10c7be47a11dcaf853370f17e585a2aa2db29e86/art) 加载缺失的图片和 JSON。本地构建默认按 [路径映射](../../../scripts/asset-paths.mjs) 从当前仓库加载素材。可设置 `BLOCKSHIRE_ART` 指定其他素材根目录。内置素材清单见 [catalog.json](catalog.json)。

## 从草稿到开放

1. 在「Genesis 配置」调整角色、房屋、农场、宠物、作物、动物和工具。天赋用基点表示，100 基点为 1%。导入时校验字段、定长数组、整数范围、生产周期和水量。沙盒试用会重置模拟记录。
2. 导出 genesis.json，并记录页面上的配置摘要。它等于 Solidity 的 `keccak256(abi.encode(plan))`。用 [部署流程](../ROUNDS.md#chrome) 创建独立新轮次，制作签名包前把环境变量 `BLOCKSHIRE_GENESIS` 设为此文件路径。部署钱包在第 5 笔提交、第 6 笔确认初值。定稿后，后台只能复制配置用于下一轮。
3. 本地联调可先启动 `npm run chain`。在另一终端使用 `BLOCKSHIRE_GENESIS=/path/to/genesis.json npm run round -- deploy local admin-001`，并选用该轮的 `deployments/31337/admin-001/manifest.json`。每轮使用新名称。
4. 用支持 EIP-6963 或注入钱包的浏览器打开后台，选择「连接钱包」。从独立可信的部署记录核对链、轮次、合约地址与摘要。导入完成部署的 manifest.json。进度文件、旧版 Ver. 002 和 Ver. 001 不兼容。仅支持 Anvil 31337 和 Base Sepolia 84532。
5. 查看区块号和权限。链上模式按区块读取状态，从创建收据开始索引本轮事件，长历史需要支持历史状态及日志查询的 RPC。按「刷新」重新同步。若换账户、切链或断开钱包，页面退出链上模式。

## 玩家任务板

构建后从后台打开「玩家任务板」或直接访问同目录的 `player.html`。默认只展示示例。连接钱包并导入已核验的 RC1 轮次清单，即可领取或补购水壶和水桶，查看 NPC 今日委托，接取并交付任务。玩家无需管理员权限。参见 [RC1 操作说明](../RC1.zh-CN.md)。

## 运营操作

| 入口 | 操作 | 权限及约束 |
|---|---|---|
| NPC 与任务 | 新增、编辑、停业、移除 NPC，分配业务，设置及查询委托奖励预算 | Homestead 所有者。接单预留的奖励到期释放，删除 NPC 或降低预算不影响已经接取的有效委托 |
| 轮次控制 | 核对时钟与随机数余额，独立暂停或恢复六项业务 | Genesis 所有者。倍率部署后不可更改 |
| 运营总览 | 核对激活钱包、SEED、六个系列、累计发行、存量和 Genesis 抽取进度 | 存量扣除销毁。已占用的在途名额不能重复发放 |
| NFT 管理 | 选择角色、房屋、农场、宠物或自定义道具，推进世代，设置款式容量，再登记款式 | Homestead 所有者。新代容量初始为 0。推进后原代停止登记新款，原有公开配方仍可用 |
| 配置铸造 | 配置累计上限、单钱包上限、公开开关、触发条件及单份配方 | 同组多选取其一，不同组同时满足。空配方免费，累计上限 0 表示不限，冻结总量不可撤销 |
| 天赋管理 | 按种族或指定世代的款式设置一项，查看受影响款式和现有份数 | 款式覆盖优先于种族，再取登记初值。显式 0 与清除设置的意义不同。宠物可选基础生长和七项条件天赋 |
| 官方商城 | 按款设置售价、回购价、每日数量与金额，按类别设日预算，按实际 Token ID 上下架 | 回购初始关闭，预算按 UTC 日计算。铸入库存仍占用上限。所有已登记 NFT 均可按有效供应上限铸入官方库存 |
| 资金金库 | 启停两种测试币的激活入口，查看流水，提取主金库余额，划转配方资产 | Genesis 所有者管理激活，Treasury 所有者提款，Homestead 所有者划转配方金库。SEED 仅流向回购池，NFT 仅流向官方库存 |
| 元数据 | 核对素材快照或本地 JSON，导出单份或按路径组织的 JSON 文件包，设置各系列 BaseURI | Genesis 所有者设置目录。新款需补齐美术资料。导出不会自动上传。先发布并核对目录，再更改链上 URI |
| 操作记录 | 展开配置、天赋和资金事件，按交易哈希核对收据 | 只记录选定轮次的链上事件。沙盒记录仅保留在页面内 |

**例子**　给 Human 添加 1,200 基点的施肥效果，会保留 Aqua 原有 500 基点生长加成。某款已经覆盖施肥效果时，它仍沿用该款的设置。恢复继承后才跟随种族值。被动生长按播种版本计算，主动操作读取执行时的有效值。

## 交易与复核

后台只调用 [限定的管理方法](chain.mjs)。每笔交易先检查账户和目标权限，执行静态模拟与 Gas 估算。提交前重做预检，核对链、账户、目标和编码数据。钱包确认后等待一份成功收据，再重新读取。出现等待超时应先核对交易哈希。

| 接口 | 复核内容 |
|---|---|
| MintController.issuance / configureChecked | 后代款式的版本、累计铸造、限制、触发器和材料。旧配置版本会回退 |
| TalentBook.editRaceChecked / editDesignChecked | 修改单项前核对天赋版本。present 为 false 时恢复继承 |
| OfficialStore.pricing / setPriceChecked | 报价、版本、分类预算与当日用量。旧报价版本不能写入 |
| OfficialStore.stock / listChecked | 实际库存、在售数量与款式键。上架时核对在售数量和价格版本 |
| OfficialStore.setBudgetChecked | 修改分类预算前核对原预算 |

上述 Checked 入口在交易执行时复核。既有接口仍可由授权钱包直接调用。世代、容量、激活报价、目录等旧接口由页面在发起签名前复查，等待打包期间仍可能发生变化。导入清单的哈希和地址校验不能自行证明清单来源。请保留独立的部署记录。

部署时 MintController 通过 Habitat 创建 TalentBook，以分开合约创建字节码。TalentBook 的 controller 指向发起创建的 MintController。注册表只接受绑定控制器返回的实例，独立创建的实例没有管理权限。

## 验证

```sh
npm run admin:test
forge test
forge build --sizes
```

[后台测试](session.test.mjs) 使用临时 Anvil 和 EIP-1193 请求适配器。覆盖授权、地址与配置不符、切换账户、签名前数据变化、天赋、上架、预算、激活入口和自定义道具。[合约测试](../test/Admin.t.sol) 单独覆盖并发更新、限额与继承。真实钱包弹窗和公开链交易仍需在新测试轮验证。

## English

The separate console starts in a disposable sandbox. The default [dashboard plan](../config/genesis.dashboard.json) shares all 13 original character talents and crop tags with the [base plan](../config/genesis.example.json). The six additional presets affect houses and farms. Configure conditional effects for later designs after registration and before opening public minting. From `contracts/ver-002` run the three installation and serving commands above. Only publish the generated deployments/admin directory. By default, the build resolves assets from the current repository. Set `BLOCKSHIRE_ART` to use an alternate checkout.

Review the Genesis draft, export genesis.json and pass it to the existing deployment kit through BLOCKSHIRE_GENESIS. Use the completed manifest from a trusted new Ver. 002 round. The console checks chain ID, deployed code hashes, contract links and the finalized Genesis digest before indexing events. It supports local Anvil and Base Sepolia. No private key is needed.

The Homestead owner manages issuance, talents, stock, recipe vaults and prices. The Genesis owner manages activation and display directories. The Treasury owner controls withdrawals from the main vault. Every write is simulated, reviewed and signed individually. Checked methods enforce the supplied version or prior value on chain. Earlier setters can still change between preflight and inclusion. JSON exports are display snapshots and require separate publication. Existing deployments keep their original interfaces.
