# Ver. 003 RC5 · 管理员配置与天赋 / Genesis and live talents

[管理台](admin/README.md) · [RC5 白皮书](../../docs/ver-003/README.md#balance) · [English](../../docs/ver-003/MECHANICS.en.md)

[建议预设](config/genesis.dashboard.json) · [原始示例](config/genesis.example.json) · [GenesisPlan](src/GenesisPlan.sol) · [TalentBook](src/TalentBook.sol) · [前端查询](scripts/talents.mjs) · [回归测试](test/assets/Talents.t.sol)

## 开放前

1. 从管理台核对 95 款创世资产。公开部署页支持两套内置预设和已保存的本机方案，载入后核对摘要。使用命令行或本地签名包时将 `BLOCKSHIRE_GENESIS` 指向经确认的 JSON。本地 Anvil 默认读取原始示例。以下步骤由部署器顺序执行，无需手动重复调用。
2. Genesis 所有者调用 `Seed.plan()` 找到本轮合约，调用 `GenesisPlan.prepare(p)` 整份提交。确认前可以重提。用 `read()` 回读，核验 `digest() == keccak256(abi.encode(p))`。不同 JSON 排版产生相同的 ABI 编码。
3. 同一管理角色调用 `Genesis.finalizeGenesis(digest)`。空草案、错误摘要和重复确认均回滚。确认一次性登记初始模板，之后才能创建 Homestead。部署脚本把配置和摘要写入清单，并核对两次事件和合约绑定。详见[部署顺序](ROUNDS.md)。
4. 完成 `bindEconomy` 后，Homestead 所有者可通过 `AttributeRegistry.talents()` 找到天赋合约。各代均可先调天赋再开放。后续款式按[世代接口](GENERATIONS.md)登记。天赋配置不改变创世抽取次数、总量、支付、驯服流程和物资来源。

| 初始字段 | 顺序与单位 |
|---|---|
| races / characters | 角色款式 0–12 对应的种族编号和六项基础加成。Human 为 0，种族名由 Homestead.raceName 读取 |
| houses / farms / climates | 两个系列各按款式 0–2。气候 1 平原、2 海岸、3 高地 |
| petGrowth | 第 0–14 项分别对应创世宠物款式 1–15，单位为基点 |
| crops | 种子及农作物按款式 0–15。生长所需游戏刻数、整枚 SEED 价格和回收价、基础产量、三个地区的十分位系数。浇水阈值由 FarmBalance 管理 |
| breeds / thirst | 动物及畜产品按款式 0–10。整枚 SEED、生产所需游戏刻数、基础食物编号偏移与数量、地区系数、每只每个游戏刻耗水量。饥饿和死亡阈值由 FarmBalance 管理 |
| fertilizerBps / feedBps / wateringBps | 施肥进度、饲料缩时、首次浇水进度。10,000 基点为 100% |
| special | 效果 9–15 的 7 列基点。行号依次为角色 0–12、房屋 13–15、农场 16–18、宠物 19–33。宠物款式编号从 1 起 |
| cropTags | 每种作物一个掩码。热带 1、花卉 2、寒带 4，可组合。与气候独立。管理员可在 FarmBalance 更新后续播种的标签 |
| can / bucket | 每次取水消耗整井容量的基点和可使用次数 |

世代、款式、种族和气候是身份信息。定稿后的 GenesisPlan 保留开局摘要。运营期可在[统一管理入口](admin/README.md#统一管理入口)分别调整生产、消耗和下表中的天赋，不改写初始摘要。库存配方、发行上限、铸造来源与资产所有权由各自的合约处理。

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
| 9 | tropicalGrowth | Kael · 热带作物生长 +15% |
| 10 | luckyHarvest | Luna · 5% 概率为一次有效收获增加 1 份 |
| 11 | encounter | Orion · 侦察遭遇率相对 +10% |
| 12 | nightGrowth | Nyx · 只在夜间增加 15% 生长速度 |
| 13 | flowerGrowth | Flora · 花卉生长 +20% |
| 14 | wearReduction | Zero · 工具损耗减少 20% |
| 15 | coldGrowth | Yuki · 寒带作物生长 +15% |

7、8 保留给肥料和饲料的基础效果。角色、房屋、农场的类别分别为 0、1、2，支持 13 项。宠物类别为 3，支持第 1 项及 9–15。值为 uint16 基点。每次编辑增加一个 revision，并记录 TalentChanged。合约可降低或取消已持有资产的加成，持有人应了解这项管理权限。全新结算条件需要相应的游戏逻辑。

以下是独立的管理调用示例。初始 Aqua 的生长加成为 500 基点。第二行仅对 Genesis #0 生效，基础施肥进度 20% 变为 26%，其他 Human 为 24%。这些示例没有写入初始配置。

```solidity
book.setRaceTalent(0, Traits.Effect.Fertilize, 2000);
book.setTalent(Traits.Category.Character, 1, 0, Traits.Effect.Fertilize, 3000);
book.clearTalent(Traits.Category.Character, 1, 0, Traits.Effect.Fertilize);
book.clearRaceTalent(0, Traits.Effect.Fertilize);
```

`AttributeRegistry.setBonuses` 只替换原有基础字段（宠物为生长，其他为 1–6），包括零。保留 9–15 的独立设置。单项增删优先使用上面的接口。要把加成从一种换到另一种，可以用整组替换一次提交，或分别停用原项、添加新项。供应冻结独立于天赋。铸造配方版本不锁定天赋版本。待交付抽取保留原结果，交付后使用当前天赋。

## 七项条件天赋

[结算合约](src/TalentLogic.sol)从实际装备与持有的宠物读取七项效果，不检查角色名称。后代在登记后、开放铸造前用天赋管理追加任意组合。以下示例假设已登记二代房屋 #100，给所有 Human 追加夜间生长 15%，再给该房型追加花卉生长 20%。

```solidity
book.editRaceChecked(0, Traits.Effect.NightGrowth, 1500, true, expected);
book.editDesignChecked(Traits.Category.House, 2, 100, Traits.Effect.FlowerGrowth, 2000, true, expected + 1);
```

- 热带默认 #7–11，花卉 #14，寒带 #12–14。冰晶花同时命中花卉与寒带。适宜气候和生长加成分别计算。
- 从 `WorldClock.epochBlock()` 起，每 900 个游戏刻的前 450 个为白天。读取 `Homestead.gameTick()` 获取本轮当前游戏时间，RC5 初始 10× 时每秒 5 刻，1 天约 3 分钟。计算左闭右开区间内的夜间刻数，以白天速度乘总刻数，再加夜间差额乘夜间刻数。跨越成熟时，按最早达到目标的游戏刻计算天气和缺水。无需玩家在日落时发交易。
- 幸运收获在播种时确定。按钱包的有效抽取序号从 0 累加，以出块随机值、农场合约地址、钱包和序号生成一次 QA 哈希，发出 HarvestRoll 事件。收获时仅为存活且有产量的地块追加 1 份。换装和延迟采收不会重抽。公开熵有可预测性，涉及高价值奖励前需切换为独立可验证随机源。
- 遭遇率为可调基础概率（默认 20%）× (1 + 相对增幅)，最高 100%，在 scout 时锁定。保持各可遇物种的相对权重与独立投喂判定。
- 水壶每浇一格、水桶每补一槽各计一次。取水不计，失败回滚。水壶和水桶默认各 100 点耐久，1 点等于 10,000 单位。Zero 默认每次消耗 8,000 单位，可用 125 次。该减损不适用于开荒、建栏和收割。幸运收获与减损单项及合计上限均为 10,000 基点。损耗随工具转移，转出清空蓄水。最后一次操作照常完成，耐久耗尽的工具自动销毁。更换工具可通过[工坊补购或二级市场](INVENTORY.md)。
- 用 [条件天赋测试](test/assets/ConditionalTalents.t.sol) 复核昼夜边界、首次成熟、装备、改版、侦察与工具损坏。

## 查询与结算

- 角色用 `designOf(tokenId)`，宠物用 `petDesignOf(tokenId)` 和 `pets(tokenId)`。房屋和农场用各自的 ERC-1155 ID。用 `traits(id).bonuses` 和 `traits(id).special` 读取完整生效向量。单一 Effect 只列第一项。
- 前端可调用 `talentProfile(contracts, 0, 1, 0, blockTag)` 一次返回 Aqua 的 13 项数值、来源和版本。该函数按同一区块查询，历史状态可读性取决于 RPC。链上 `profileAt(category,generation,id,revision)` 的版本 0 对应该款初值。版本读取用于回看天赋覆盖记录，不追溯资产所有权。
- `Homestead.activeEffects(player)` 给出基础效果。`Homestead.talentLogic()` 返回扩展合约地址。调用 `specialAt(category,generation,id,revision)` 查单款，`activeAt(player,revision)` 查合计，`ratesAt(player,crop,revision)` 查昼夜速度。最新版本可传 `type(uint64).max`。播种记录 `Bed.talentVersion`，该轮被动生长按这个版本结算。角色、房屋、宠物变更时仍先按旧装备结算。查看田块用 `inspect`。已有地块的生长速率用 `ratesForTags` 配合播种时锁定的标签与版本计算。浇水、施肥和驯服取操作当时的天赋。随机返回不重算已提交的投喂概率。
- 内置 URI 实时生成。外部 BaseURI 下的 JSON 是展示快照。可用 `withTalents(doc, {...traits.bonuses.toObject(), ...flatten(traits.special)}, isPet)` 生成更新稿，保留 Studio 卡面和动作。按系列发布后再切换 BaseURI。改 JSON 不改变游戏结算。

## English integration notes

The Genesis owner submits and confirms a complete plan before opening a round. Set `BLOCKSHIRE_GENESIS` to the reviewed file for the CLI or wallet kit. The example is the local fixture. Once bound, the Homestead owner can add, retune or disable bonuses for existing, future and transferred NFTs. Use the calls above. Design overrides take priority over race overrides, then the registered template supplies missing fields. Zero disables a field. Clearing it restores inheritance. The legacy replacement covers the six basic fields only. Edit IDs 9–15 individually. New settlement logic requires contract support.

Check the full bonuses vector and revision at a single block. Outstanding draws keep their identity and use live bonuses on delivery. Passive growth uses the version at planting. Equipment changes settle elapsed blocks first. Care and taming use the revision at action time. Read the plot for actual progress. External JSON must be republished separately. Ownership, mint routes, lifetime limits and frozen supply remain independent of edits.


Read `traits(id).special` alongside `bonuses`. IDs 9–15 are tropical growth, lucky harvest, encounter rate, night growth, flower growth, wear reduction and cold growth. The additional fields work across generations, including held pets. For an existing plot, pass its stored tag mask and planting revision to `TalentLogic.ratesForTags`. Use `Homestead.gameTick()` for elapsed time. Apply the night rate only to elapsed night ticks. A scout locks its relative encounter modifier when requested. Lucky harvest uses a public QA roll committed at sowing. It can be anticipated by block builders and needs a verifiable source before use for high-value rewards.

Each can or bucket carries its own wear across transfers. The current wear reduction applies to the next successful use. At the default settings, a can or bucket breaks after 100 uses, or 125 with a constant 20% reduction. The final action succeeds even when less than a full use remains. See [tool claims, purchases and transfers](INVENTORY.md).
