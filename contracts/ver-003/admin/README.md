# BlockShire Admin · Ver. 003 RC5 独立管理后台

[中文白皮书](../../../docs/ver-003/README.md#balance) · [English guide](#english) · [部署与恢复](../ROUNDS.md) · [导入公开记录](../scripts/IMPORT.md) · [动态天赋](../TALENTS.md) · [世代与商城](../GENERATIONS.md)

后台是独立静态站点。打开页面默认进入沙盒，使用 95 款 Genesis 配置和演示余额。刷新后未保存的修改会丢失。选择「Genesis 配置 → 保存到部署页」可单独保存本机的 Ver. 003 RC5 方案，在部署页载入后需再次核对摘要。已部署游戏继续直接运行在链上，关闭后台不会中断游戏。

## Base Sepolia 部署与核验

Ver. 003 使用独立的合约地址、部署记录和站点目录。Ver. 002 的资产和进度保留在原合约中。[RC5 部署记录和 ABI](../../../deployments/84532/ver-003-rc5/)已经发布。当前测试直接使用[玩家入口](https://kkaqua.github.io/Blockshire/ver-003/player.html)。

以下流程用于独立部署。

1. 在测试钱包中选择 Base Sepolia（84532）与测试部署账户。该账户将是初始管理员。核对 Genesis 配置、摘要、测试 ETH 预算和单次上限。公开测试部署使用 10×，900 游戏刻约 3 分钟，UTC 预算与实际区块等待不加速。
2. 预检后共执行 18 个操作。支持原子批量的钱包可将 4 组合并为 4 次请求，完整部署从 18 次降至 12 次请求。钱包实际提示次数由客户端决定。每个操作都要核验结果。
3. 中断后导入进度，由同一账户核对已完成步骤和链上回执。待确认的请求请先查结果，避免重复提交。完成后保存部署清单与 ABI。后台只接受标签为 `ver-003-rc5` 的完整部署，逐笔核对部署步骤，批次内只允许整组共用同一笔交易和区块。
4. 用「连接钱包」导入完成的部署清单。核验代码、合约关系和配置摘要后，再绑定玩家客户端并发布至独立目录。已发布站点可用「使用已发布轮次」加载站点的公开清单。普通玩家只需在游戏中连接钱包。

### 构建公开测试入口

从仓库根目录运行，需安装 Foundry 和 Node.js 22.13+。

```sh
cd contracts/ver-003
npm ci --ignore-scripts
npm run admin:build
npm run check:contracts
node scripts/public-kit.mjs deployments/admin/deploy
```

将 `deployments/admin/` 内的静态文件发布到 `gh-pages` 的 `ver-003/`。没有正式部署清单时只生成管理台与部署入口。不要发布本地工作区或钱包资料。

## Genesis 机制预设

打开「机制预设」即可查看六个系列的 95 款 NFT。默认先展示肥料、饲料、水壶、水桶、锄头、锤子和镰刀的效果、获取方式和使用限制。「建议值」页列出3 款房屋和 3 款农场。卡片上的进度示例按单件计算。实际装配时同类加成先相加，再作用于基础值。

- [后台建议配置](../config/genesis.dashboard.json)是沙盒和部署草稿的默认值。13 位角色均使用原定天赋，另给房屋和农场提供六项建议值。
- [原始示例](../config/genesis.example.json)将房屋和农场的天赋留空，13 位角色和作物标签与建议版一致，供原测试、素材快照和本地命令行默认配置使用。可在「Genesis 配置」切换预设并试用。
- 工具箱的定稿图片可复用。Ver. 003 RC5 的本地草稿和完成部署记录分别保存于 `blockshire:ver-003-rc5:draft:v1` 和 `blockshire:ver-003-rc5:completed:v1`。载入草稿优先读取本地摘要，缺失时仅检查工具箱的 `admin:ver-003-rc5`。RC1、RC2、RC3 和 RC4 数据独立保留。尚未保存对应草稿时可用 JSON 导入。「导出建议配置」下载完整预设。「Genesis 配置 → 导出配置」保存当前部署草稿。天赋管理里的单项操作仅修改当前沙盒或选定轮次，不覆盖部署草稿。
- 将 BLOCKSHIRE_GENESIS 指向 config/genesis.dashboard.json 即可把整套建议值用于新轮次。已部署的轮次始终使用各自链上的配置。公开铸造、商城报价、回购开关、发行额度和合法来源没有因加载预设而改变。

「Genesis 配置」中可为 34 款角色、房屋、农场和宠物编辑条件天赋，在种子页选择作物标签。后代先登记款式，在「天赋管理」增删单项，再开放铸造。支持已发行资产、跨代种族继承与单款覆盖。使用本版本的部署清单及 ABI，旧草稿需补齐 special 和 cropTags。参见[效果 ID、时点与限制](../TALENTS.md)。

| 资产 | 默认加成 |
|---|---|
| Kael | 热带作物生长 +15% |
| Luna | 5% 概率为有效收获增加一份 |
| Orion | 遭遇概率相对 +10%，20% 提高到 22% |
| Nyx | 夜间作物生长 +15% |
| Flora | 花卉生长 +20% |
| Zero | 水壶与水桶损耗 −20%，开拓工具不受影响 |
| Yuki | 寒带作物生长 +15% |
| 小木屋、洋房、神秘树屋 | 依次为首次浇水效果 +5%、施肥效果 +5%、宠物加成放大 5% |
| 翠绿平原、阳光海岸、霜雪高地 | 依次为施肥效果 +5%、海岸作物生长 +2%、驯服概率相对 +5% |

## 本地启动

在本分支的 `contracts/ver-003` 目录运行。需要 Node.js 22.13+、npm、Foundry、tar 和 Python 3。

```sh
npm ci --ignore-scripts
npm run admin:build
npm run admin:serve
```

访问 [本地后台](http://127.0.0.1:18766/)。构建只写入 `deployments/admin`，部署完成后包含核验过的公开清单和 ABI，不含钱包密钥或签名。部署静态站点时只发布这个子目录。不要公开整个 deployments 目录。

构建按[路径映射](../../../scripts/asset-paths-v3.mjs)引用[95 款素材目录](catalog.json)。复用定稿的角色、动图和场景，单独加载 Ver. 003 的 [NFT 元数据](../../../nft/ver-003/index.json)与三张工具图标。每个激活钱包可在加工铺免费领取水壶、水桶、锄头、锤子、镰刀各一件。官方补购初始价分别为 20、20、120、80、20 SEED。镰刀有 100 点耐久，收获或清理一格均扣 1 点。死亡作物没有产出。

起始农田 1 格，开拓第 2 至第 9 格依次消耗 550、900、1,400、2,100、3,000、4,200、5,600、7,500 SEED 与 5、10、15、20、25、30、40、55 点锄头耐久。每把锄头 100 点，可跨把扣减。牧场起始 0 栏，依次消耗 350、1,200、3,200 SEED 和各一把锤子，每栏开放 3 个槽位。雨天及雷雨天自动浇水、补满蓄水槽，仍需按当地基础周期喂食。

动物死亡后占用槽位。管理台在「机制预设」显示每种动物的清理费，在「Genesis 配置 → 牧场动物」随购价修改同步计算。默认费用按该品种基础购价的 5% 向下取整，最低 2 SEED，最高 10 SEED。例如鸡的初始购价为 45 SEED，清理费为 2 SEED。玩家从 `Wildlife.disposalFee(animal)` 读取费用，授权不足时只向 Wildlife 授权这笔 SEED，再单独确认 `clearDeadAnimalAt(slot, position, expectedFee)`。清理成功后槽位恢复可用。

## 从草稿到开放

1. 在「Genesis 配置」调整角色、房屋、农场、宠物、作物、动物和工具。天赋用基点表示，100 基点为 1%。导入时校验字段、定长数组、整数范围、生产周期和水量。沙盒试用会重置模拟记录。
2. 导出 genesis.json，并记录页面上的配置摘要。它等于 Solidity 的 `keccak256(abi.encode(plan))`。使用 [RC5 部署页](../ROUNDS.md#base-sepolia-测试部署)时，先保存到部署页，在部署页载入后复核摘要。若要[制作本地签名包](../ROUNDS.md#按指定地址制作本地签名包)，再把环境变量 `BLOCKSHIRE_GENESIS` 设为此文件路径。部署钱包在准备和确认两个步骤锁定初值。初始摘要在定稿后锁定。运营期请到「游戏参数」调整，不会改写部署记录或本机草稿。
3. 本地联调可先启动 `npm run chain`。在另一终端使用 `BLOCKSHIRE_GENESIS=/path/to/genesis.json npm run round -- deploy local ver-003-rc5`，并选用该轮的 `deployments/31337/ver-003-rc5/manifest.json`。本地测试请使用独立输出目录。
4. 用支持 EIP-6963 或注入钱包的浏览器打开后台，选择「连接钱包」。从独立可信的部署记录核对链、轮次、合约地址与摘要。导入完成部署的 manifest.json。仅接受 RC5 的完整部署清单。RC1、RC2、RC3 和 RC4 的进度、部署和本地草稿均单独保留，不自动载入。仅支持 Anvil 31337 和 Base Sepolia 84532。
5. 查看区块号和权限。链上模式按区块读取状态，从创建收据开始索引本轮事件，长历史需要支持历史状态及日志查询的 RPC。按「刷新」重新同步。若换账户、切链或断开钱包，页面退出链上模式。

## 统一管理入口

在 [NFT 管理](https://kkaqua.github.io/Blockshire/ver-003/#nfts) 选择系列、搜索名称或编号，再从当前资产进入天赋、生产、消耗、市场、发行、元数据和记录。不同资产只展示适用操作。种子与收获物共用生产规则，动物与畜产品共用生产规则。旧链接仍可直接使用。

[全局参数](https://kkaqua.github.io/Blockshire/ver-003/#world) 集中管理天气、时间、水源、开拓、消费和奖励。参阅[生效范围](../../../docs/ver-003/README.md#balance)。Genesis 所有者可以调整时钟和模拟币激活报价，其余运营参数由 Homestead 所有者调整。沙盒中的预览不产生交易。

## 游戏参数

从[运营后台的游戏参数页](https://kkaqua.github.io/Blockshire/ver-003/#nfts)检查当前值。入口按加载模式区分本地沙盒与链上数据。要修改已部署的游戏，先连接 Homestead 所有者钱包，再载入 RC5 的完整部署清单。其他钱包可查看参数。

| 选项卡 | 可修改的属性 | 生效范围 |
|---|---|---|
| 作物 | 16 种种子的价格、基础周期、产量、地区系数与每次手浇的 1–3 份水 | 购价即时生效。播种时锁定本茬的生长与用水规则 |
| 动物 | 11 种动物的购价、基础周期、地区系数、饲料作物与份数、产量和每刻耗水 | 购价与关联清理费即时生效。空栏首次入栏时锁定规则，补入同栏的动物沿用，清空后重新读取 |
| 道具 | 肥料效果、饲料加速、首次浇水加成、水壶和水桶的容量及取水比例、五种工具的耐久 | 从后续操作开始使用新参数。已装水量保留，低于新上限时可补足。已有磨损超过新上限的工具保留最后 1 点 |
| 合成配方 | 16 种作物换饲料、11 种畜产品换肥料的各项原料数量 | 设为 0 关闭对应配方。已合成的道具不受影响 |
| 宠物 | 15 个物种的驯服材料、数量、来访期限、基础驯服率和旧版回收价 | 来访时锁定食材、期限和基础概率。当前服的实际回购仍在官方商城管理 |

1. 选择品种与参数。农牧页面会列出现实时间下的周期、建议浇水间隔或普通喂食所需最低水位。每 900 游戏刻为游戏日，10× 时长约 3 分钟。地区系数 10 表示原时长，0 表示该品种不适用，至少保留一个适用地区，地区开关按新品种使用时点生效。
2. 点击「预览更改」，复核当前值、新值、作用范围、版本与目标合约。后台读取同一区块的参数，提交前核对权限和版本，再执行交易模拟及费用估算。确认一次只更新一个品种或一项道具规则。
3. 若另一管理员操作先确认，旧参数版本写入会失败。重新刷新后再编辑。成功后可在「操作记录 → 游戏参数」核对交易哈希和事件详情。

作物与动物共用 FarmBalance 的版本。道具和配方共用 TalentLogic 的版本。宠物来访参数单独由 Habitat 管理。已发行角色、房屋、农场和宠物的属性加成在「天赋管理」调整，正式回购价和限额在「官方商城」调整。导出元数据只生成当前快照，修改链上参数不会自动替换已经发布的静态 JSON。

## 玩家客户端

玩家统一使用 [游戏入口](https://kkaqua.github.io/Blockshire/ver-003/player.html)。未绑定时构建不连接钱包的练习模式。完成绑定后重新构建并发布整个玩家目录和部署记录，入口会先核对同源记录，再进入钱包模式。[Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play)始终使用本机练习数据，不会切换到已绑定的钱包模式。已绑定的游戏入口校验失败时会停止加载。发布时同步修改工具箱的状态说明。客户端源代码和测试位于 [frontend/ver-003/](../../../frontend/ver-003/)。

## 运营操作

| 入口 | 操作 | 权限及约束 |
|---|---|---|
| NPC 与任务 | 新增、编辑、停业、移除 NPC，分配业务，设置及查询委托奖励预算 | Homestead 所有者。接单预留的奖励到期释放，删除 NPC 或降低预算不影响已经接取的有效委托 |
| 轮次控制 | 核对时钟与随机数余额，独立暂停或恢复六项业务 | Genesis 所有者。倍率由全局参数调整 |
| 运营总览 | 核对激活钱包、SEED、六个系列、累计发行、存量和 Genesis 抽取进度 | 存量扣除销毁。已占用的在途名额不能重复发放 |
| NFT 管理 | 选择角色、房屋、农场、宠物或自定义道具，推进世代，设置款式容量，再登记款式 | Homestead 所有者。新代容量初始为 0。推进后原代停止登记新款，原有公开配方仍可用 |
| 配置铸造 | 配置累计上限、单钱包上限、公开开关、触发条件及单份配方 | 创世普通玩家每类一次，管理员可重复抽取，均受供应量上限约束。后代同组多选取其一，不同组同时满足。空配方免费，累计上限 0 表示不限，冻结总量不可撤销 |
| 天赋管理 | 按种族或指定世代的款式设置一项，查看受影响款式和现有份数 | 款式覆盖优先于种族，再取登记初值。显式 0 与清除设置的意义不同。宠物可选基础生长和七项条件天赋 |
| 官方商城 | 按款设置售价、回购价、每日数量与金额，按类别设日预算，按实际 Token ID 上下架 | 作物和畜产品默认开启回购，按 UTC 日计。品类每日上限分别为 50,000 和 30,000 SEED。铸入库存仍占用上限。所有已登记 NFT 均可按有效供应上限铸入官方库存 |
| 资金金库 | 启停两种测试币的激活入口，查看流水，提取主金库余额，划转配方资产 | Genesis 所有者管理激活，Treasury 所有者提款，Homestead 所有者划转配方金库。SEED 仅流向回购池，NFT 仅流向官方库存 |
| 元数据 | 核对素材快照或本地 JSON，导出单份或按路径组织的 JSON 文件包，设置各系列 BaseURI | Genesis 所有者设置目录。新款需补齐美术资料。导出不会自动上传。先发布并核对目录，再更改链上 URI |
| 操作记录 | 展开配置、天赋和资金事件，按交易哈希核对收据 | 只记录选定轮次的链上事件。沙盒记录仅保留在页面内 |

**例子**　给 Human 添加 1,200 基点的施肥效果，会保留 Aqua 原有 500 基点生长加成。某款已经覆盖施肥效果时，它仍沿用该款的设置。恢复继承后才跟随种族值。被动生长按播种版本计算，主动操作读取执行时的有效值。

## 交易与复核

后台只调用 [限定的管理方法](chain.mjs)。每笔交易先检查账户和目标权限，执行静态模拟与 Gas 估算。提交前重做预检，核对链、账户、目标和编码数据。钱包确认后等待一份成功收据，再重新读取。出现等待超时应先核对交易哈希。

| 接口 | 复核内容 |
|---|---|
| FarmBalance.setCropRule / setBreedRule | 逐品种提交当前农牧版本。运营期调整后适用地区最短周期为 900 刻，满栏单轮需水不超过水槽容量的 80% |
| TalentLogic.setEffectBps / setFill / setDurability / setMaterialCost | 提交当前道具版本。满装取水量必须能整除容量，水壶可设 3–30 份，水桶可设 1–10 次 |
| Habitat.setPetRule | 修改单个物种前核对宠物版本，额外食材非零时须与主食材不同 |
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
npm run check:contracts
forge test
```

[后台测试](session.test.mjs) 使用临时 Anvil 和 EIP-1193 请求适配器。覆盖授权、地址与配置不符、切换账户、签名前数据变化、天赋、上架、预算、激活入口和自定义道具。[合约测试](../test/assets/Admin.t.sol) 单独覆盖并发更新、限额与继承。真实钱包弹窗和公开链交易仍需在新测试轮验证。

## English

The separate console starts in a disposable sandbox. The default [dashboard plan](../config/genesis.dashboard.json) shares all 13 original character talents and crop tags with the [base plan](../config/genesis.example.json). The six additional presets affect houses and farms. Configure conditional effects for later designs after registration and before opening public minting. From `contracts/ver-003` run the three installation and serving commands above. Only publish the generated deployments/admin directory. By default, the build resolves assets from the current repository. Set `BLOCKSHIRE_ART` to use an alternate checkout.

Review the Genesis draft, export genesis.json and pass it to the existing deployment kit through BLOCKSHIRE_GENESIS. Use the completed manifest from a trusted new Ver. 003 RC5 round. The console checks chain ID, deployed code hashes, contract links and the finalized Genesis digest before indexing events. It supports local Anvil and Base Sepolia. No private key is needed.

The Homestead owner manages issuance, talents, stock, recipe vaults, prices and production settings. Start with [NFT management](https://kkaqua.github.io/Blockshire/ver-003/#nfts) for individual assets and [world settings](https://kkaqua.github.io/Blockshire/ver-003/#world) for shared rules. Changes use separate farm, item and pet revisions. Genesis remains the signed launch record. The Genesis owner manages activation prices, clock speed and display directories. The Treasury owner controls withdrawals from the main vault. Every write is simulated, reviewed and signed individually. Checked methods enforce the supplied version or prior value on chain. Earlier setters can still change between preflight and inclusion. JSON exports are display snapshots and require separate publication. Existing deployments keep their original interfaces.
