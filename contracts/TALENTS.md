# QA-002 · 管理员配置与天赋 / Genesis and live talents

[独立管理后台 · Admin console](admin/README.md)

[初始配置示例](config/genesis.example.json) · [GenesisPlan](src/GenesisPlan.sol) · [TalentBook](src/TalentBook.sol) · [前端查询](scripts/talents.mjs) · [回归测试](test/Talents.t.sol)

## 开放前

1. 复制示例并核对每款的数字。部署参数中的 `BLOCKSHIRE_GENESIS` 指向这份 JSON。公开测试轮的命令行和浏览器打包均要求指定文件。本地 Anvil 默认读取示例。示例保留原有 92 款数值，合约创建时草案为空。
2. Genesis 所有者调用 `Seed.plan()` 找到本轮合约，调用 `GenesisPlan.prepare(p)` 整份提交。确认前可以重提。用 `read()` 回读，核验 `digest() == keccak256(abi.encode(p))`。不同 JSON 排版产生相同的 ABI 编码。
3. 同一管理角色调用 `Genesis.finalizeGenesis(digest)`。空草案、错误摘要和重复确认均回滚。确认一次性登记初始模板，之后才能创建 Homestead。部署脚本把配置和摘要写入清单，并核对两次事件和合约绑定。详见[部署顺序](ROUNDS.md)。
4. 完成 `bindEconomy` 后，Homestead 所有者可通过 `AttributeRegistry.talents()` 找到天赋合约。各代均可先调天赋再开放。后续款式按[世代接口](GENERATIONS.md)登记。原来的创世抽取次数、总量、支付、驯服和物资来源保持有效。

| 初始字段 | 顺序与单位 |
|---|---|
| races / characters | 角色款式 0–12 对应的种族编号和六项加成。Human 为 0，种族名由 Homestead.raceName 读取 |
| houses / farms / climates | 两个系列各按款式 0–2。气候 1 平原、2 海岸、3 高地 |
| petGrowth | 第 0–14 项分别对应创世宠物款式 1–15，单位为基点 |
| crops | 种子及农作物按款式 0–15。区块、整枚 SEED 价格和回收价、基础产量、三个地区的十分位系数、现实补水天数 |
| breeds / thirst | 动物及畜产品按款式 0–10。整枚 SEED、区块、基础食物编号偏移与数量、地区系数、投喂间隔小时、每只每块耗水量 |
| fertilizerBps / feedBps / wateringBps | 施肥进度、饲料缩时、首次浇水进度。10,000 基点为 100% |
| can / bucket | 每次取水消耗整井容量的基点和可使用次数 |

世代、款式、种族和气候是身份信息。确认后的生产基础表保留为本轮规则。管理者后续可调整下表中的天赋。库存配方、发行上限、铸造来源与资产所有权由各自的合约处理。

## 已铸造的 NFT

各项独立读取，依次采用**指定款式的设置、角色种族的设置、登记初值**。只取第一个存在的值。零表示主动停用，清除设置会恢复继承。种族覆盖所有世代、当前和将来的同种族角色。款式按类别、世代、款式 ID 匹配，同款所有副本一起变化。转手后由新持有人享受。只改一项时保持其他天赋原样。

| 效果编号 | 字段 | 结算 |
|---|---|---|
| 1 | growth | 作物生长速度 |
| 2 | firstWater | 首次浇水进度的相对增幅 |
| 3 | fertilize | 施肥进度的相对增幅 |
| 4 | coastGrowth | 海岸作物生长速度 |
| 5 | taming | 投喂时驯服概率的相对增幅 |
| 6 | petAmplifier | 持有宠物合计生长加成的相对增幅 |

角色、房屋、农场的类别分别为 0、1、2，支持六项。宠物类别为 3，支持第 1 项。值为 uint16 基点。每次编辑增加一个 revision，并记录 TalentChanged。合约可降低或取消已持有资产的加成，持有人应了解这项管理权限。全新结算条件需要相应的游戏逻辑。

以下是独立的管理调用示例。初始 Aqua 的生长加成为 500 基点。第二行仅对 Genesis #0 生效，基础施肥进度 20% 变为 26%，其他 Human 为 24%。这些示例没有写入初始配置。

```solidity
book.setRaceTalent(0, Traits.Effect.Fertilize, 2000);
book.setTalent(Traits.Category.Character, 1, 0, Traits.Effect.Fertilize, 3000);
book.clearTalent(Traits.Category.Character, 1, 0, Traits.Effect.Fertilize);
book.clearRaceTalent(0, Traits.Effect.Fertilize);
```

`AttributeRegistry.setBonuses` 会整组替换并显式覆盖每一项，包括零。单项增删优先使用上面的接口。要把加成从一种换到另一种，可以用整组替换一次提交，或分别停用原项、添加新项。供应冻结独立于天赋。铸造配方版本不锁定天赋版本。待交付抽取保留原结果，交付后使用当前天赋。

## 查询与结算

- 角色用 `designOf(tokenId)`，宠物用 `petDesignOf(tokenId)` 和 `pets(tokenId)`。房屋和农场用各自的 ERC-1155 ID。用 `traits(id).bonuses` 读取完整生效向量。单一 Effect 只列第一项。
- 前端可调用 `talentProfile(contracts, 0, 1, 0, blockTag)` 一次返回 Aqua 的六项数值、来源和版本。该函数按同一区块查询，历史状态可读性取决于 RPC。链上 `profileAt(category,generation,id,revision)` 的版本 0 对应该款初值。版本读取用于回看天赋覆盖记录，不追溯资产所有权。
- `Homestead.activeEffects(player)` 反映当前装备。播种记录 `Bed.talentVersion`，该轮被动生长按这个版本结算。角色、房屋、宠物变更时仍先按旧装备结算。查看田块用 `inspect`。浇水、施肥和驯服取操作当时的天赋。随机返回不重算已提交的投喂概率。
- 内置 URI 实时生成。外部 BaseURI 下的 JSON 是展示快照。可用 `withTalents(doc, traits.bonuses, isPet)` 生成更新稿，保留 Studio 卡面和动作。按系列发布后再切换 BaseURI。改 JSON 不改变游戏结算。

## English integration notes

The Genesis owner submits and confirms a complete plan before opening a round. Set `BLOCKSHIRE_GENESIS` to the reviewed file for the CLI or wallet kit. The example is the local fixture. Once bound, the Homestead owner can add, retune or disable bonuses for existing, future and transferred NFTs. Use the calls above. Design overrides take priority over race overrides, then the registered template supplies missing fields. Zero disables a field. Clearing it restores inheritance. A full replacement also overrides every zero. New settlement logic requires contract support.

Check the full bonuses vector and revision at a single block. Outstanding draws keep their identity and use live bonuses on delivery. Passive growth uses the version at planting. Equipment changes settle elapsed blocks first. Care and taming use the revision at action time. Read the plot for actual progress. External JSON must be republished separately. Ownership, mint routes, lifetime limits and frozen supply remain independent of edits.
