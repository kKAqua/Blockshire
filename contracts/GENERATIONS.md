# QA-002 · 世代与属性 / Generations and attributes

[白皮书](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#generation) · [English white paper](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#generation) · [前端读取 / Client helpers](scripts/generations.mjs) · [部署 / Deployment](QA-002.md#deployment-bootstrap)

## 身份与权益 / Identity and eligibility

在已经核验的链和部署轮次中，用系列合约地址和 Token ID 定位资产。链上的 `uint32 generation` 是永久身份字段。0 无效。标签只有一个例外，1 显示为 `Genesis`，其余显示无前导零的十进制字符串。转让、装配、改图、修改 BaseURI 和开放下一代都不改变已有资产的世代。

| Numeric ID | Label | JSON |
|---|---|---|
| 1 | Genesis | `"Generation ID": 1` and `"Generation": "Genesis"` |
| 2 | 2 | `"Generation ID": 2` and `"Generation": "2"` |
| 3 | 3 | `"Generation ID": 3` and `"Generation": "3"` |
| 4 | 4 | `"Generation ID": 4` and `"Generation": "4"` |

The JSON column abbreviates two entries in the attributes array. Always verify chain, round and collection against the trusted deployment manifest. Use the numeric ID for eligibility. The display label is a pure function of that ID.

```js
const [generation, label] = await genesis.generationOf(collection, tokenId)
const traits = await nft.traits(tokenId)
const isFounder = await genesis.holdsGeneration(player, collection, tokenId, 1)
```

`holdsGeneration` checks a specific token at the time of the call. ERC-721 requires the current owner, ERC-1155 a positive balance. Unknown collections, unregistered IDs and unminted or burned ERC-721s revert. A registered ERC-1155 type can have readable traits at zero supply. Scope every benefit to its intended collections. Inventory also has a Genesis label. Any future one-time claim needs separate eligibility and replay tracking. These reads create no rewards or historical snapshots.

## 首铸计数 / First-mint accounting

| Key | Category | Genesis quantity | What advances completed |
|---|---:|---:|---|
| GenesisCharacters | 0 | 13 | Every new individual, including two using the same design |
| Houses | 1 | 3 | First successful mint of each house type |
| Farms | 2 | 3 | First successful mint of each farm type |
| Wildlife | 3 | 15 | First successful claim of each pet design |
| FarmItems | — | — | 55 fixed inventory recipes, outside the rollover system |

四个系列从 Genesis 起独立管理。分代额度、激活席位和实际发行份数分别统计。注册占用设计位置，只有成功铸造推进完成进度。同款重复发放房屋、农场和宠物会增加总铸造数，世代进度保持不变。角色按每个新个体计数。同款转让、回收与交易不会重置计数。接收方拒收会回滚整笔交易。

Read `AttributeRegistry.latest(category)` and `edition(category,generation)` at the same block. The edition records distributor, closure, immutable quantity, registered designs, completed quota and lifetime totalMints. Use `minted(category,generation,typeId)` for a specific design. Index `EditionOpened`, `Registered`, `Counted`, `EditionCompleted` and token transfer events. Treat registration, first mint and later copies as separate actions.

1. 若 `completed < quantity`，继续本代。若已登记全部款式，只能继续完成铸造，无权提前关闭、跳代或扩容。
2. 若 `completed == quantity`，下一次新增必须输入新的正整数数量。后端或前端调用 [issuanceState](scripts/generations.mjs)，用 `needsQuantity` 显示数量输入框。调用 `planNextSeries` 生成操作参数。合约自行将代号加一，不能直接指定新代号或沿用默认数量。
3. 角色和直接发行的房屋、农场使用 `Homestead.openSeries(kind,distributor,quantity)`。宠物使用 `AttributeRegistry.openPetSeries(quantity)`。输入范围为 1 至 2⁶⁴−1。各函数均由本轮 Homestead 的所有者控制。发行方须为合约。限量抽取的房屋和农场另走下方的抽取接口。旧款房屋、农场仍由原发行合约按原世代的规则发放。第二代起，达标且已领完限量份额的系列可以永久关闭。
4. 发行前复核类别、发行方和数量。不能修改已经确认的数量。若发行合约失效、玩家一直未领取或特定宠物始终没有成功驯服，该系列会停在本代。无管理员强制跳过入口。

The contract assigns exactly the next number when a positive quantity is submitted after completion. The last mint remains in its original generation. No transaction runs automatically between mints. The helper prepares arguments only. It never sends transactions. Old property copies continue to use the original generation and distributor until closure.

<a id="draw-coverage"></a>

## 各代限量抽取 / Finite draws across generations

Genesis 的房屋和农场各有 3 款、13 份，初始权重分别为 70/25/5 和 34/33/33。后续各代可配置不同的款式数、份数和权重。房屋与农场均使用 [DrawPool](src/DrawPool.sol)，按系列和世代分别保存进度。

1. 开代时由 Homestead 所有者调用 `AttributeRegistry.openDrawSeries(category,distributor,quantity,drawLimit)`。类别 1 为房屋，2 为农场。款式数 N 和总抽数 M 均为正整数，M ≥ N。每代只确认一次。客户端使用 `planNextSeries(state,N,distributor,M)` 构建参数。省略 M 则为直接发行。
2. 用下方接口逐款登记，再用 `addDrawWeight(category,generation,typeId,weight)` 为每款写入一次正整数权重。权重为相对值，合计无需等于 100。全 N 款均有权重后才能开抽。
3. 指定发行合约用已验证的随机数调用 `reserveDraw(category,generation,word)`。当 **剩余抽数 = 从未抽到的款式数**，只在未出款中按原相对权重抽取。其他时候全池可重复。5 款共 8 抽，即使前 4 抽全是同款，最后 4 抽也各出一款。M = N 时从第一抽起就不重复。
4. 抽中后预留一份，领取时用 `issueProperty` 消耗对应的预留。合约拒绝超抽、挪用其他款式的份额和无预留铸造。仅成功铸造推进世代。全部款式完成首铸即可开启下一代，未领的重复份额保留原代。已完成全部抽取仍可能有人未领，缺少首铸时仍不能换代。
5. 通过 `drawState` 查询总抽数、已设权重数、已抽数和已出款数。通过 `drawPrize` 查询某款的权重、抽中数与成功领取数。`issuanceState` 的 `draws` 字段给出当前代的剩余抽数、未出款数和是否触发保底。直接发行不设抽数上限，宠物驯服也没有最后一抽。

For each finite house or farm edition, lock the number of designs N and total allocations M ≥ N. Repeats are possible until the remaining draws equal the number of unseen designs. Then sample only unseen designs, preserving their relative weights. Two cumulative weight trees keep each selection logarithmic in N. Full allocation covers every design. Only first successful mints unlock the next generation. The original distributor may finish old copies up to M even after a new generation starts.

Genesis uses 13 seats and one draw per wallet per category. The later distributor is a **trusted contract**. It must authenticate the random source, prevent replay, bind each result to the original recipient and handle callbacks and claims. The registry tracks allocations by design, not recipient. Later sales, random-source integration and payment rules are separate from this common mechanism. Unlimited direct issuance and pet taming have no final draw.

## 属性登记与结算 / Attribute registration and settlement

[AttributeRegistry](src/AttributeRegistry.sol) stores one immutable profile per category, generation and design. [GameEngine](src/GameEngine.sol) reads the actual loadout and held pet bonus. Genesis deploys both contracts and Homestead uses those same addresses. No external JSON is consulted. No upgrade or profile replacement path is provided.

| Collection | Registration | Binding |
|---|---|---|
| Characters | `registerCharacter(generation,typeId,race,bonuses)` | The authorized distributor calls `Homestead.issueCharacter(player,generation,typeId)`. The final argument identifies the design. Read `designOf(tokenId)` for the binding. |
| Houses / Farms | `Homestead.registerPropertyWithBonuses(kind,generation,climate,bonuses)` or `registerProperty` for zero bonuses | The contract allocates the type ID and binds climate and profile atomically. The distributor calls `issueProperty(player,kind,id)`. |
| Pets | `registerPet(generation,species,growth)` on the registry | The registry assigns design IDs from 1 within the generation. Read `petDesignOf(tokenId)` and `Wildlife.pets(tokenId)`. |

`bonuses` contains six unsigned 16-bit basis-point fields in order. A hypothetical human with 8% growth and 15% stronger fertilizer uses `[800,0,1500,0,0,0]`. This example is a test case, not a scheduled release.

| Field | Rule |
|---|---|
| growth | Add to crop growth while equipped |
| firstWater | Relative increase to the initial watering credit |
| fertilize | Relative increase to fertilizer progress |
| coastGrowth | Add to growth only on the Coast |
| taming | Relative increase applied at feeding, final chance capped at 100% |
| petAmplifier | Relative increase to the sum of held pet growth bonuses |

装备槽之间同类加成先相加，再对相应基数应用一次。水肥进度最多为目标的 100%，实际抵扣受剩余进度限制。角色、房屋和宠物变化时按旧速率结算此前区块。农场在生产期间仍受切换限制。界面读取 `traits(id).bonuses` 展示完整加成列表，兼容字段 `effect` 和 `bonusBps` 仅概括首个非零效果。库存肥料单独使用基础进度字段。

Pet designs reuse one of 15 encounter species, each retaining its habitat, tier, recipe and recycle rules. A new roster activates only after all designs have been registered. Existing scouts use the roster captured when they started. A species with no new design continues to use its previous designs and generations. Multiple designs for a species share its encounter probability. The original 15 designs have IDs matching their species. Later files use `<generation>/<designId>.json`. Read `petBonus(generation,typeId)` for the registered growth bonus. The original tier table describes the Genesis defaults.

`registerModule(key,implementation)` permanently records a unique key and code hash for an optional read-only extension. `moduleValue` calls that module explicitly. Core settlement never invokes it. A new mechanic that changes existing settlement requires an explicit implementation and review. External module state or proxy behavior can change independently of the code hash.

## 验证 / Verification

[Edition tests](test/Editions.t.sol) · [Weighted draws, 200 designs and randomized checks](test/EditionDraws.t.sol) · [Traits and identity](test/Generations.t.sol) · [200 designs](test/Collections.t.sol) · [Pet claims and transfers](test/Wildlife.t.sol) · [Catalog and browser integration](scripts/rounds.test.mjs)

The pet rollover tests simulate prior species notifications from the authorized test contract, then exercise real local scouting, feeding and claims. The Genesis JSON exporter handles the initial catalog only. New releases need artwork and display files for their registered designs. No public network transaction is part of these tests.
