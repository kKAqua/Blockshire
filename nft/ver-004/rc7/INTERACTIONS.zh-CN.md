# BlockShire NFT 元数据交互验收表

核对范围为 Base Sepolia 的 Ver. 004 RC7 合约及 Ver. 005 开发版。004 栏描述合约内置 JSON，005 栏是验收标准，不能据此认定已部署或测试通过。005 通过 `scripts/ver-005/stage.mjs` 复用 004 的共享源码并覆盖同名文件。

## 如何判断同步成功

在变更前和交易成功的区块分别读取 NFT 合约的 `tokenURI(id)` 或 `uri(id)`，解码 JSON 并与同一块的游戏合约状态逐字段比对。区块内存在多笔相同资产交易时，区块读取反映该块最终状态。交易失败应保持原状态，不产生已确认的更新事件。所有交互保留 Studio 定稿的默认封面，除非管理员主动修订封面。

同一款房屋、农场或宠物可以有多个实际 Token ID。检验用实际编号，封面用世代和设计编号。多农场操作必须以此次操作的完整农场编号读取，不能只取低 32 位或切回当前场。先验同款另一枚未受影响，再验同一笔操作关联的其他 NFT。

特别检查多农场读取。004 的 `Cropland.inspectToken` 在读取已装配但未选中的农场时会抛出 `NoFarm`。005 需要确保该农场的标准元数据仍可读取，避免因一块田的状态不可用导致整枚 NFT 无法展示。

## 逐项核对

| 集合与操作 | 004 已能读到的内容 | 005 应验收的变更和边界 | 主要源码入口 |
| --- | --- | --- | --- |
| 角色 · 抽取、首次装备、改名 | 种族、天赋、曾装备、名字、命名状态。首次装备与改名未发标准更新事件 | 首装标志只改变一次。免费命名、付费改名均变更名字，免费命名次数归零。转手后保留历史，换下再装不会重置 | `Equipment._character`、`PaidDraw.recordEquip/_rename`、`GenesisCharacters.invalidateListing/invalidateNameListing` |
| 角色 · 领取原装、换装、绑定、交易 | 衣服、头饰、绑定、发型、发色、眼睛颜色来自当前装扮。保存时角色发出事件 | 保存即改变相应属性，试穿无变化。转手只带走绑定件，未绑定槽清空。同步核对穿戴双方的余额与占用 | `Apparel.claim/save/transition/extraTraits`、`GenesisCharacters.appearanceChanged` |
| 房屋 · 初始家具、移动、旋转、增删、绑定、转手 | 房屋有序号和天赋。家具布局改变会发事件，但 JSON 未显示布局 | 比较室内版本、家具数和绑定数。仅移动或旋转也要更新版本。交易后只保留绑定家具，移除床时核对睡眠中断 | `Furniture.layout/arrange/transition`、`PropertyCollection.interiorChanged`、`FarmRoster.bedRemoved` |
| 农场 · 开地、扩栏、解锁喂食槽、修桥或船 | 已显示解锁地块、畜栏、自动喂食槽数量和路线状态。缺少覆盖这些操作的标准通知 | 各字段与目标场一致。重复修复或支付失败不改动。转手后保留永久升级 | `Workshop._unlock/expansionOf`、`FeedReserve.unlockFeeder`、`Habitat.repair`、`EstateFactory.extraAttributes` |
| 农场 · 播种、浇水、批量浇水、施肥、收获、清理 | 只显示占用地块数。浇水、施肥和再生收获都可能不改变占用数 | 读取农场修订号、成功收获数和占用数。逐地块核对作物种类、浇水、施肥、成熟、缺水、死亡及再生状态。修订号只能表明发生变更，无法单独说明是哪块地浇过水。重复浇水被拒绝时整批回滚 | `Homestead.plant/waterPlots/_tend/harvest`、`Cropland.sow/tend/reap/inspectToken` |
| 农场 · 切换、分配房屋、跨场操作、出售 | 房屋分配、宠物与活体驻留分开记账，不属于永久升级 | 换场后核对原场、新场及相关房屋、宠物、动物。若展示驻留信息应标为当前分配，不能写成随农场出售的资产。原场作物仍按自身时间结算 | `FarmRoster.changeHouse/_drop/reconcile`、`Equipment.applyFarm`、`Habitat.releasePets`、`AnimalLife.releaseFarmAnimals` |
| 宠物 · 驯服、管理员发行、装卸、转手、回收 | 个体性别、颜色、变异、潜能、天赋值、出生及序号，另有物种和规则。未显示当前装配 | 驯服成功并铸造后逐枚比对。若显示装配或所在场，核实有效队列与实际场号，编号 0 也是有效农场。出售或卸下清除分配，销毁后查询应失败。侦察或投喂未捕获对象不会产生 NFT | `Wildlife.claimPet/_deliver/_update`、`Habitat.birth/_change/activeCount`、`PetMetadata.tokenAttributes` |
| 活体动物 · 兑券、入栏、出栏、喂食、饮水、加速、收产 | 独立编号、品种、寿命、最近进食、照料阶段、周期与阈值。未显示位置、下次产出和饮水情况 | 领养券减少并生成独立动物。比较在栏位置、最近进食、照料阶段和下次产出。补水、存粮影响同栏多只动物时按实际影响核对。收产还要核对畜产品余额 | `AnimalLife.animalView/animalFarm`、`Ranch._feedAnimal/_collect`、`Workshop.fillTrough`、`FeedReserve.livestockState/feedStock`、`AnimalRenderer.animalURI` |
| 活体动物 · 挂单、成交、死亡、处理 | 生命周期独立计时，死亡阶段为 4。死后处理或回收可销毁 NFT | 挂单本身不重置饥饿与寿命。成交核对新持有人和所在位置。死亡但未处理仍能读取，销毁后 `tokenURI` 应回退。券和动物共用品种图，不能共用个体属性 | `AnimalLife.listAnimal/buyAnimal/_leave/_retire`、`AnimalNFT.tokenURI` |
| 农牧物品 · 买种、播种、收获、制作、酿造、喂食、领取或消耗券 | ERC-1155 类型属性，部分种子有收获次数、再生周期、寿命和水分参数 | 针对同款核对各钱包净数量与转账、铸造和销毁记录。种下去的作物归具体农场和地块。酿造还需覆盖小麦啤酒 6100 | `Inventory.issue/issueBeer/consume`、`InventoryLens.inventoryTraits`、`FarmRoster.regrowth` |
| 工具 · 打水、使用、磨损、破损、转移 | ERC-1155 返回标准耐久、每次补水容量和水井消耗比例。实际磨损与水量另存 | 用两个钱包各持多件同款，逐件比较磨损队列。转出按顺序带走磨损，原钱包装水状态失效。最终破损须扣余额。若外部钱包必须逐件显示剩余耐久，需给每件工具独立 ID | `Inventory.toolWear/wearTool/_moveTools`、`Workshop.drawWater/usesLeft/_spend` |
| 服装与家具 · 购买、放置、解除占用、转手 | 两个 ERC-1155 合约独立生成类型 JSON。持有人可用量和占用不在其中 | 共用款式图不变，检查余额与 `worn`。穿戴和布置对应的角色或房屋 JSON 必须改变，不能把个人状态写到全服共用的款式 | `Apparel.uri`、`Furniture.uri`、`ShopCollection` |
| 管理员 · 图片、目录、天赋、耐久、种植与宠物规则 | 004 非角色集合配置外部目录会绕过内置动态 JSON。改图仅由 Genesis 发自定义事件 | 目录只作补充链接。核实标准接口仍返回实时属性。改券图联动该品种活体动物。改类型规则时核对全部受影响设计，已锁定的作物及动物继续使用原有快照 | `Metadata.setImageURI/setBaseURI`、`TalentBook`、`FarmBalance`、`Habitat.setPetRule/setSpawnRule` |

## 刷新与数据边界

- 优先核查农场浇水和施肥、房屋布置、动物照料、首次装备与改名。仅发事件而返回值不变，或返回值变化而标准通知缺失，应分别标记。
- ERC-721 属性实际变更后，核对 NFT 合约地址发出的 `MetadataUpdate` 或适用范围的 `BatchMetadataUpdate`。ERC-1155 类型 URI 变更时核对 `URI` 与当前返回值。余额、转让、销毁分别核对 `Transfer`、`TransferSingle`、`TransferBatch`。
- 每个 ERC-1155 编号只有一份标准元数据，同款的两件物品无法在 `uri(id)` 里分别显示两种耐久。水井、饱食、体力、休息及订单属于账户或交易记录，另查 `Workshop.wellLevel`、`Vitality.vitals`、`Marketplace.status`。禁止用调用者地址决定公共 JSON。
- 时间推移、下雨和自然死亡不会自动产生交易。跨越关键时间点重复读链，确认实时计算正常。BaseScan 另记核验时间、图片及属性是否已更新。尚未索引、显示占位图、属性过期与未铸造应分开记录。
