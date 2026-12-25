# Ver. 004 RC4 · 管理台

[中文白皮书](../../../docs/ver-004/README.md#store) · [部署与恢复](../ROUNDS.md) · [公开记录导入](../scripts/IMPORT.md) · [English](#english)

[管理台](https://kkaqua.github.io/Blockshire/ver-004/)默认使用沙盒。**RC4 尚未部署，沙盒调整只影响预览。** [Genesis 预设](../config/genesis.dashboard.json)与[原始示例](../config/genesis.example.json)可用于核对初始配置。真实操作需先连接对应部署并核对网络、合约地址和权限。

总览统计工具箱使用情况和运营数据。按 `/` 搜索参数、资产编号或合约方法。「参数」将规则分为七组。「资产」提供单款编辑和批量对照。「系统」集中管理轮次、金库、操作记录和部署草稿。

「系统 → 资金金库」按实际托管地址展示配方款项。新轮次的角色、房屋、农场、宠物与道具五类配方共用一个金库，SEED 和 NFT 余额各计一次。原有独立金库的清单仍按类别列出。内部划转将 SEED 送入商店结算账户，将 NFT 送入官方库存。另有「提取资产」操作，可指定接收地址。合约共用地址时，操作记录按事件所属功能归类，权限仍按操作分别校验。

在「系统 → 部署草稿」中选择「保存并同步」，同一浏览器、同一站点下的 Studio 和 Editor 可读取新配置。若定稿有更新，总览会列出需要复核的款式。保存前请核对定稿属性和配置差异。换设备前请导出配置。

## Apparel 与 Furniture

[服饰和家具管理](https://kkaqua.github.io/Blockshire/ver-004/#wardrobe)关联两个独立的 ERC-1155 合约。可从款式卡片打开 NFT Studio 核对美术和编号，或从 Studio 直接进入对应上架表单。[Apparel](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1) 包含 11 款衣物与 5 款头饰。[Furniture](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1001) 首批提供 64 款，可逐件查看四个朝向。

- 新角色首次发放原配服饰并绑定。创世小木屋、洋房、树屋分别首次配发床 #1001、#1017、#1033，三种房屋都配发布帘衣柜 #1002。两件家具均为 NFT，初始摆放、绑定。转手不重复配发。
- 家具可在装修时逐件解绑和绑定。绑定家具随房交割，保留房间、位置和朝向。未绑定家具退回卖家。更改布局或绑定后，需重新挂牌房屋。
- 看板分别核对两个合约地址，统计各自的首次配发、管理员赠送和实际销售。累计付费销售额度只计购买。沙盒上架仅同步到同一浏览器的 Editor 和 Studio，正式配置须连接本轮已核验合约并由 Genesis 管理员签名。

## 农场装配与地图

在「参数 → 种植与灌溉 → 农场装配上限」管理每个钱包同时装配的总数和同款上限。默认分别为 3 和 1，可设 1–8，同款按款式 ID 区分且不得超过总数。每座农场单独绑定一栋房屋，多个角色不会叠加名额。下调只限制新增装配。创世代的平原、海岸、高地农场各限 13 枚。

角色提供管理权限，农场和房屋分别为独立 ERC-721。激活后可以先装配农场，再为农场装配一栋房屋。装配角色后才能经营该农场。房屋规格固定。移除角色或房屋时，农场保留装配，缺少管理资格或房屋的农场不可游玩。各地块只计算本农场有效的加成。

卸下农场会解除房屋、宠物与动物的关联。动物退回钱包、寿命继续计时，余粮返还。地块按基础速度生长，进度及永久解锁随农场 NFT 保留。出售资产时使用完整 Token ID，避免同一款式的不同资产混淆。房屋和农场的 Token ID 低 32 位是款式编号，高位是从 0 开始的序号。

在「地图配置」新增预览地标，输入名称并在地图空白处点选坐标。预览复用平原、海岸或高地的气候与场景。保存后同浏览器的 Editor 和 Studio 资产库可读取。试玩入口按模拟库存打开世界地图，不会向钱包写入资产。

正式新增款式时，先在「资产」开启后续世代并登记农场款式，再在该款的「地图名称」中输入最多 64 个 UTF-8 字节的名称。家园管理员通过 `Homestead.farmRoster()` 关联的合约执行 `setLimits` 和 `nameFarm`。签名前会复查当前值和目标合约。坐标属于工具箱预览，钱包端按登记 ID 安排默认位置。发行条件、定价及库存仍在该款的资产面板单独管理。

农牧参数、自动喂食槽状态及预存食物归属于本轮家园的 `balanceRules()` 实例。与 `BalanceFactory.implementation()` 核对实现后，使用实例地址读取规则、提交交易并检查事件。

## 货币发行与财政

新轮次初始供应 77,000 SEED，最高存量 240,000。27 个农畜商品池共持有 73,000，公共预算 2,000，战略储备 1,500，运营资金 500。「系统 → 资金金库」核对余额、任务预留和每期发行。首发日不增发，补池优先使用已分配的财政收入，剩余需求受近七日活跃农场数、日率和每日额度约束。商品池按实际库存和配对资金报价，交易按 0.01 SEED 结算。

- 激活和装配均不发放 SEED。每枚人物首次装配登记原钱包。首次合规免费播种锁定农场和本次额度，后续仅原钱包装配同一人物、在同一座配有房屋的农场使用。人物转售不会给买家新的播种资格。「参数 → 时间与激活 → 免费播种次数」按平原、海岸、高地分别设置 0–12 次，默认 6、4、3。已分配额度不追溯调整。首次播种后七天内整批失收可补种一次。人物首次装配和免费播种次数由事件分别统计。
- 装配中的 Unnamed 人物可由当前持有人免费命名一次。名称限 1 至 10 位英文字母或数字。官方默认名仅供展示，提交与默认名相同的名称也会消耗次数。命名后 Name Status 变为 Named，Renamed 为 Yes。未用的命名机会和已设置的名称随 NFT 转让，与免费播种资格分别记录。
- 已命名的人物可在广场公告牌付费改名。当前持有人需先装配该人物，选用和当前名称不同的合规新名称。每次改名默认 100 SEED，全部进入主金库。Genesis 管理员可在「参数 → 时间与激活」中调整为 1 至 10,000 整 SEED，设为 0 可关闭付费改名。
- 每个 UTC 日的委托默认预算为全服 65、每个钱包 36 SEED。任一预算设为 0 即停止接新单。已接受的委托继续预留。
- 玩家成交费率为 1 至 9,999 基点，默认 2%。每次成交按总价计算，向上取整。手续费和卖家净收入各不少于 1 SEED。默认费率下最低单价为 2 SEED，单价 51 SEED 的一件商品成交时扣 2 SEED，卖家收到 49 SEED。
- USDC 与 SEED 分账。主金库和商店结算账户内的 SEED 进入每日分配，不可直接提取。运营资金可单独提取，需填写用途。战略储备申请等待 72 小时，执行后只可补充市场，每次最多 20%，滚动七日累计最多 30%。
- 在「系统 → 资金金库」点击「提取资产」，核对来源、收款地址、编号及数量。USDC 最多六位小数，ERC-721 每个编号一次一枚。已承诺的任务预算、商品池本金、待结算许愿资金和奖品均不可提取。
- 转出后在「操作记录」核对 `Withdrawn` 或 `AssetWithdrawn`。沙盒余额为演示数据，旧轮次依照各自合约展示余额与额度。

### Genesis 13 的资金金库

以下操作沿用「系统 → 资金金库」。连接新轮次后，Dashboard 从本轮货币合约读取村庄合约地址，核对其反向绑定和代码。链上调整先预览，签名前再次检查设置、权限和目标，交易确认后读取事件与结果。

| 入口 | 管理与核对 |
| --- | --- |
| 公共预算 | 委托、活体回收、活动分别有 1,400、400、200 SEED 的开服余额及容量。已接委托从第一项预留。新增预算默认按 60%、30%、10% 补入，可改权重，总计 10,000 基点。活动拨款须填写收款地址、金额和公开用途，按笔确认。 |
| 物价观测 | 依赖七个品种连续七天的合格收盘样本。样本不足时隐藏指数和假设额度。观察值不自动改变发行。 |
| 付费菜单 | 五道餐点各有四种用量、四项效果、持续秒数和加价率。小麦面包、煎蛋、牛奶面包、莓果派和盛宴默认持续 1、2、6、3、3 小时，同一钱包一次只能生效一种。盛宴使用 3 小麦、1 鸡蛋、1 草莓，默认加价 10%，开池价 36.41 SEED。按买入曲线逐项计算原料成本，售后存量需至少保留开池的一半。营业毛利按实际收入减同期原料成本计算。 |
| 公共厨房、村庄和腐损 | 默认每日上限 3 餐，每餐 2 小麦、1 鸡蛋。牛奶设为 0 表示有余量时每餐最多加 1 份。日结先从超额库存取完整配方，再按本季倍率结算村庄日用，最后只对剩余超额实物计损。27 个商品逐项设置四季需求倍率及腐损率。在商品池详情改人均基础需求。 |
| 村庄委托与补池 | 库存缓冲与最低成交量均默认 100 基点，分别设为 0 可关闭相应门槛。原料库存达到开池量的 101% 时暂停该品种的新交货委托。普通交易买卖量合计达到开池量的 1%，且较少一侧严格超过总量的 30%，日结暂停补池，仍须人工复核。 |
| 生产资料库存 | 根据最近七天实际官方销量估算覆盖天数，开服不足七天的按已过天数向上取整。少于七天或售罄时提示。按十四天销量建议补足在售量，最多使用现有未上架库存。没有销量就不估量。逐项确认上架，已绑定许愿池时复核库存保护，不自动铸造。 |

沙盒「市场与财政试算」可以在同一浏览器保存公共预算权重、菜单和逐品种季节规则。Editor 读取试算，Studio 资产库显示商品用途和季节需求。试算不会修改 NFT 元数据、发放 SEED 或触发钱包交易。旧草稿缺少新字段时采用本版默认值。

### 付费菜单和营业明细

搜索「付费菜单」或菜名，进入[酒馆菜单](https://kkaqua.github.io/Blockshire/ver-004/?menu=1#treasury)。展开各道菜调整原料、效果、持续秒数和加价率。点击「调整即时恢复量」修改饱腹与体力。试算按当前假设库存比较五种料理、生食和自酿成本。保存后[Editor 选餐试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&menu=1)和[资产库](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F4000)能读取菜单。试玩价格随独立库存变化。原有试算继续保留，点击「载入五道菜默认值」恢复菜单和餐点即时恢复量，生食与啤酒的自定义值不变。

正式轮次由管理员调用 `setMeal` 逐道写入，恢复量由 `setVitalityRules` 统一写入。两者都有版本校验。已经生效的限时效果持续至原到期时间。分菜品售出份数、收入和成本来自本轮 `MealSold` 事件。只有三项汇总与同一区块链上总账一致时才显示明细。自酿啤酒、直接进食、玩家之间交易和公共厨房均不计入付费餐。

### 人物状态、睡眠与进食

在「系统 → 资金金库 → [人物状态](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1#treasury)」调整 42 项参数。资产列表中的人物「人物状态」与房屋「睡眠与恢复」也通向同一处。每个钱包共用一份状态，切换人物或农场不会重置。房型只影响睡眠速度。按默认值，从空体力睡到满体力，小木屋约需 100 分钟，洋房 80 分钟，树屋约 67 分钟。

在「体力与饱腹」内设置自然消耗速率和下限。首次劳动或进食后开始计时，在线、离线和睡眠都计入现实时间。默认每小时消耗 0.50 点，降至 20 点停止。从 100 点开始，无其他操作时，8 小时后剩 96 点，24 小时后剩 88 点，160 小时后剩 20 点。劳动可继续扣至 0，低于 20 点时不会自动补齐。睡眠恢复体力，不补饱腹。

速率可填每小时 0–100 点，最多两位小数。填 0 可关闭自然消耗。下限填 0 至饱腹上限之间的整数。即使在离线期间越过饥饿阈值，自然恢复也会分段按对应倍率结算。睡眠不受饥饿减速影响。表单内的 8 小时和 24 小时预览按新参数试算。

表单按点数、秒和百分比填写。例如浇水每格填 0.6 点，劳动饱腹消耗填 60%，对应合约原值 60 和 6,000。自然消耗填 0.50、下限填 20，对应第 41、42 项合约原值 50 和 20。直接进食四种食物和酒馆五道餐点的饱腹、体力恢复可分别调整。餐点的限时效果仍在付费菜单设置。

沙盒中「保存并同步整份试算」将整份经济草稿存入本机浏览器。Editor 读取试算，NFT Studio 和资产库展示关联效果，不会写入 NFT。旧草稿若没有 `BS.read('economy').vitality` 就采用默认值。旧版 40 项草稿保留已有配置，新增两项使用默认值。若原饱腹上限低于 20，则自然消耗下限采用该上限。读取时不写回草稿。

正式轮次由货币合约所有者调整。管理台核对 `MonetaryPolicy.village()` 的绑定，读取 `vitalityRules()`，预览修改后以 `setVitalityRules(uint32[42],uint64)` 提交整表和预期版本。版本过期请重新读取。确认后核对 `VitalityChanged` 事件和链上参数。本轮已开始的体力恢复和自然消耗按原速率结算到下次有效行动。修改某道餐点的即时恢复后，该餐点需重新报价。

「本轮累计」根据 `Activity` 和 `Rested` 统计劳动与入睡次数，按 `foodConsumed` 统计全体玩家直接食用的份数。酒馆原料与村庄日用另计。饱腹随时间下降不扣除背包食物，不计为食品销量或实际食用。

### 酒馆酿造与背包饮用

在「资金金库」打开[酒馆酿造](https://kkaqua.github.io/Blockshire/ver-004/?beer=1#treasury)，或搜索「小麦啤酒」。每杯默认消耗背包小麦 3 份，饮用可恢复 12 点饱腹和 12 点体力，同一钱包两次饮用间隔 1,800 秒。管理员可调整每杯用量（1–100 份）、两项恢复值（分别为 0–1,000，至少一项为正）和间隔（0–86,400 秒，填 0 可关闭冷却）。

保存试算后，[Editor 酿造试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&beer=1)和 [Studio 资产库](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F6100)读取同一组参数。啤酒是独立的 Farm ERC-1155 #6100，在玩家市场交易。它没有官方商品池，自酿不计入付费餐销量。酒馆酿造使用独立版本号，不改动人物的 42 项设置或付费菜单。

连接已部署的新版轮次后，管理台用 `beerRules()` 读取当前值，通过 `setBeerRules` 提交四项参数和预期版本，确认后核对事件与合约回读。既有饮用冷却不变。累计酿造和饮用杯数分开读取。小麦消耗按 `Brewed` 事件逐笔合计，避免配方调整后误算早期消耗。现存杯数和金库余额以 ERC-1155 的铸造、转账和销毁记录为准，玩家间转手不增加酿造量。

## Genesis 首抽与付费批次

从总览或房屋、农场款式页打开「抽卡发行」。13 位创世角色各对应一套首抽资格。房屋三款上限分别为 24、12、3，默认权重依次为 70、25、5。农场三款各限 13，默认权重依次为 34、33、33。首抽权重必须为正，款式售罄后从候选中移除。

分配完 13 位角色后，Genesis 所有者可从剩余供应开放一批房屋或农场。已受理的抽取和剩余首抽权益优先保留。填写本批权重、每抽价格、币种和总份数，权重为零的款式不参与本批。单价上限为 160,000 整 SEED 或 1,000 USDC，价格必须大于零。同一时间只开放一批。关闭批次后，已付款的请求仍会结算，全部开奖才能开启下一批。

开放时向已装配的房屋发出通知。所有已激活钱包均可前往广场许愿池参与付费抽卡，无需持有人物。普通许愿仍使用官方库存。沙盒保存到同浏览器的 Editor 与 Studio 仅供预览，不会增加链上供应。

## 广场许愿与官方投放

在[游戏参数](https://kkaqua.github.io/Blockshire/ver-004/#world)中搜索「许愿池每月限额」。个人默认 1 次，全服默认 13 件。全服填 0 表示仅限制个人次数和可用库存。三个档位共享上限，降低上限会保留已使用的次数，原有请求仍可完成。正式轮次由 Genesis 所有者调整。沙盒「同步到 Editor」只将两个数字保存在本机。重开同一浏览器下的[试玩许愿池](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1)读取，不会改动已部署参数。

在资产管理中核对[官方售价](../../../docs/ver-004/README.md#官方估值)和发行上限，再选择「库存」铸入对应款式。已有资产可直接安全转入本轮 OfficialStore。无需为许愿额外上架。若只剩高价 NFT，低额捐赠仍能抽走它。上线前请同时检查件数、估值、回购限额与余额。

## 秘境路线修复费

在「参数 → 宠物与秘境」或宠物的「关联规则」中查看修复费。平原与雪地各有一座石桥，海边有一艘小船。每座农场首次修复时付费，初始报价为 100 SEED。已修复的路线保留通行资格。每次侦察仍需满足遭遇条件并手动发起 Scout。

Homestead 管理员可将全服统一报价调整为 1 至 9,999 整 SEED。管理台读取同一区块的 `Habitat.repairPrice()` 和 `petRevision()`。执行 `setRepairPrice(price, expectedPetRevision)` 前核对差异，确认后检查 `RepairPriceChanged` 和新报价。宠物参数版本已变化时，刷新后再预览。

## 农牧参数同步

每座农场初始 1 块地。第 2 至 9 块默认费用依次为 250、500、1,200、1,800、2,500、3,400、4,500、6,000 SEED。沙盒「九地低价对照」另有一套低价参数，只用于对照。

在总览、资产、游戏参数或官方商城中，点击「同步到工具箱」可核对差异并发布本浏览器的农牧快照。Editor 和 Studio 读取最近一次确认的快照。管理台不会自动发布试算，也不会把接收到的快照写入合约。打开旧版工具箱时，原有部署草稿与独立试算继续可用。

- 快照包括改名费用、分地形免费播种次数、16 款种子的采收次数与再生周期、16 款种子和 11 款动物的极限寿命、动物照料时间、每栏储粮上限、喂食槽解锁价、牧场及商城领养券价格、四档活体收购比例、每日限量、品种日预算和共享分类预算。金额均为整 SEED。
- 「载入沙盒」会先展示差异，再按当前沙盒的生产周期和回购价校验。已连接钱包时，先断开连接再载入。库存、用量、回购开关和部署草稿保持原值。切换到其他页面更新快照后，先前的确认预览会失效。
- 「系统 → 部署草稿 → 保存并同步」仍只保存部署初始配置和素材引用。农牧快照使用独立的版本记录，不包含地址、余额或玩家数据。换用不同浏览器或域名时，本地快照不会随账号迁移。

## 活体动物收购

在官方商城选择品种的「活体收购」，或在资产中选择对应的领养券，进入「活体动物收购」。家园所有者可以分别调整 11 个品种。领养券的售价和回购开关独立管理。调整活体收购不会开启领养券回购。Tavern Maid 默认服务牧场动物与畜产品。

| 档位 | 健康 | 饥饿 | 停产 | 濒死 |
|---|---:|---:|---:|---:|
| 默认比例 | 50% | 35% | 20% | 5% |
| 表单输入（基点） | 5,000 | 3,500 | 2,000 | 500 |

- 四档比例须严格递减。健康档最高 10,000 基点，濒死档可降至 0。收购档位会保留照料不佳的记录。补喂后，每次在健康状态收取有产出的产品最多恢复一档。
- 基价取领养时牧场券价、当前牧场券价和官方商城券价中的最低值。基价乘以档位比例和剩余寿命占比，最后向下取整。结果不足 1 SEED 时不收购。
- 每个品种默认每日收购 1 只、预算 120 SEED。日限量最高 65,535 只，预算最高 4,294,967,295 整 SEED。任一设为 0 即暂停该品种的活体收购。货币合约另限每日 3 只及 120 SEED，分类预算默认每天 120 SEED，所有品种和未兑换领养券共用，额度按 UTC 零点重置。
- 调价保留当日用量。确认前核对品种、版本和共享额度。操作记录展示活体编号、品种、收购档位和实付金额。签名目标为本轮 OfficialStore，无须代币授权或转入 ETH。

## 极限寿命

在「参数」搜索「极限寿命」或 Maximum Lifespan，或在种子与领养券的「关联规则」中打开。Genesis 所有者可按品种分别调整 16 款种子（#3000–3015，默认 864,000 刻）和 11 款动物领养券（#5000–5010，默认 6,048,000 刻）。取值须为整数，严格长于该品种所有适生地区的基础生产周期，最多 31,536,000 刻。延长生产周期时也要满足此限制。

在种子或作物的「采收与再生」设置每次播种最多收获 1–8 次，后续周期为首茬的 50%–200%。草莓、蓝莓和蔓越莓默认收获两次，第二茬用时 125%。其他种子默认仅一茬。播种时消耗种子，地块锁定寿命和再生参数。再生沿用原始寿命。

领养券兑换为动物 ERC-721 时开始计时。死亡停止生产，可免费出栏后保留、转让或挂售，付费清理才会销毁个体。后续调参、浇水、喂食或转让都不重置已有计时。背包种子和未兑换的领养券不计时，已收获的作物不会枯萎。元数据的 `Maximum Lifespan (ticks)` 是当前品种的数值参数，实际个体以锁定值为准。旧轮次没有这项参数时，管理台隐藏对应入口。

## 动物照料与喂食槽报价

在「NFT 管理」选中动物或对应畜产品，进入「关联规则」查看[品种照料参数](../../../docs/ver-004/README.md#care)。家园所有者可以按品种调整四个时间点及每栏的共享储粮上限。也可在[参数](https://kkaqua.github.io/Blockshire/ver-004/#world)的「养殖与喂食 → 自动喂食槽解锁」调整所有牧栏共用的解锁报价。

| 参数 | RC4 初始值 | 修改后何时生效 |
| --- | --- | --- |
| 饥饿、停产、濒死、饿死 | 9,000、18,000、540,000、1,296,000 游戏刻 | 空栏首次入栏时锁定，原栏清空后才采用新值 |
| 储粮上限 | 每栏共 48 餐，可设 1–144 餐 | 与照料时限一起锁定，栏内最多 3 只动物共用同一个喂食槽 |
| 自动喂食槽价格 | 每栏 80 整 SEED，可设 1–65,535 | 未解锁的牧栏使用新报价。已解锁的牧栏无须补差价 |

四个时间点严格递增，首个必须晚于该品种所有可用地形的最长生产周期，最后一个最多 31,536,000 刻。改变生产周期或地形系数时一并检查饥饿时间。默认 1× 时每 2 秒 1 刻，每个游戏日 900 刻约 30 分钟。初始时限对应约 5 小时、10 小时、12 天 12 小时和 30 天。调速会改变实际等待时间。预览时确认单位、角色、地址和当前版本号。

**按栏存粮，逐只计时。** 每只动物从领养或最近一次进食起算。本轮产物收取前，到饥饿门槛吃一餐。空闲时，到濒死门槛才吃一餐。收取产物不会重置进食时间。48 餐可供 3 只同时进食 16 次。按初始设置，若 3 只同时开始生产且一直未收取，约 3 天 8 小时用完。一直空闲时每 12 天 12 小时吃一餐，存粮理论上可供 200 天。按默认 140 天极限寿命，同批入栏的 3 只动物若一直空闲，最多吃 11 轮、共 33 餐。实际耗粮随各自的进食时间和生产状态变化。

先到进食时间的动物先吃。同一刻余粮不足时，首次从位置 1 开始，跳过无需进食的位置。下次遇到同刻缺粮时，从上次最后吃到的下一位开始。补粮不追补漏餐。生产中的动物已饥饿，先收取产物。空闲的动物已濒死，需手动喂食。喂食槽不启动生产、不代收产物、不补水，天气风险仍在。

单只离栏后余粮仍留在栏内，清空整栏时自动退还。玩家也可主动取回整栏余粮。调用 `feedStock` 查看剩余餐数、版本和可自动进食的位置掩码，最低三位依次对应位置 1–3。`feederState` 显示单只动物的阶段、上次进食和下次进食时间。

`FarmBalance.setAnimalCare` 与 `setFeederPrice` 均校验 `balanceRevision`。交易确认后核对最新 `animalCare` 和 `feederPrice`。已入住牧栏请读 `penFeeding`，避免把新参数当成已有牧栏的期限。自动槽内的粮食由玩家单独管理，官方库存销毁操作不能动用这些食物。

## 库存管理

在「NFT 管理」选择农作物或畜产品，进入「发行与库存」下的「库存管理」。库存包含已上架与未上架的份额。默认由蔬菜摊老板负责农作物，酒馆侍女负责畜产品。回购成功后，商店自动追加本次成交量。手动铸入或直接转入的库存需单独上架。

| 目的 | 操作 | 效果 |
| --- | --- | --- |
| 调整出售数量 | 选择「调整上架量」，填写目标在售总量 | 设为 0 可保留库存并下架。下一笔回购仍会自动上架本次成交量 |
| 同时暂停回购和销售 | 先关掉该款回购，再核对库存并把在售总量设为 0 | 关闭回购不影响已上架的份额 |
| 永久销毁 | 由家园所有者选择「销毁库存」，核对编号、销毁数量和前后变化 | 先扣未上架份额，超出的部分同步从在售量中扣除。销毁不可撤销 |

**销毁范围。** [OfficialStore](../src/OfficialStore.sol) 只允许 `home.owner()` 销毁商店自己持有的 Farm ERC-1155 农作物和畜产品。Genesis 管理权与家园管理权可能分属不同账户。销毁不取走玩家资产，不消耗 SEED，也不恢复回购预算。

调用 `burnProduce(id, units, expectedHeld, expectedListed)` 时，后两个参数使用 `stock(address(home.farmGoods()), id)` 返回的库存和在售量。数量必须为正且不超过库存。两项预期值任一与当前状态不符时交易回滚，请刷新并重新核对。

例如，库存 7 份、在售 4 份时销毁 5 份，先扣 3 份未上架库存，再扣 2 份在售库存，最终库存和在售量都为 2。交易确认后检查 `ProduceBurned`，若在售量变化还会有 `Listed`。买卖成交检查 `Settled`。每次都重新读取库存和在售量。

## English

[Wheat Beer](https://kkaqua.github.io/Blockshire/ver-004/?beer=1#treasury) has a separate recipe version inside Treasury. The four defaults are 3 wheat per mug, 12 satiety, 12 stamina and a 1,800-second cooldown per wallet. Farm #6100 is a stackable ERC-1155 traded between players. Brewing consumes personal wheat. Brewed mugs, wheat consumed and drinks used are reported separately from paid meal sales. Sandbox changes sync to Editor and Studio on the same browser.

Open [Vitality](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1#treasury) under System → Treasury or follow the character and house shortcuts. All 42 rules share one form. Enter percentages and points directly. Watering costs 0.6 points per tile by default. Work reduces satiety by 60% of the base stamina cost. A wallet shares one state across characters and farms. Full sleep recovery takes approximately 100, 80 or 67 minutes by house type.

The first work or meal starts the real-time clock. By default, satiety falls by 0.50 points per hour, including sleep and offline time, down to 20. A full meter reaches 96 after 8 hours and 88 after 24. Work can still take it below 20. Sleeping restores stamina and never replenishes satiety. The rate accepts 0–100 points per hour to two decimals. Set it to 0 to disable passive loss. The floor accepts whole points up to the satiety cap. In-progress intervals use their previous rates until the next action. The clock does not consume inventory.

Saving the sandbox plan updates the local Editor simulation and Studio previews without changing metadata. For a verified round the monetary policy owner can submit a versioned update. The dashboard checks the Village binding and compares the confirmed event and values. A changed meal restoration invalidates prior quotes for that meal. The report separates direct food consumption from tavern ingredients and village demand.

The Homestead owner can change the one-time route repair price under Settings → Pets and encounters or linked pet rules. A farm retains its repair when transferred. The player pays once per farm for the Plains bridge, Snow bridge or Coast skiff. The shared price starts at 100 whole SEED and can range from 1 to 9,999. Existing repairs remain valid. A repair does not automatically start a Scout.

The [NFT dashboard](https://kkaqua.github.io/Blockshire/ver-004/#nfts) starts in a local sandbox. RC4 is pending deployment. With a verified deployment selected, open a crop or animal product and choose inventory management. A successful buyback adds exactly the purchased quantity to inventory and listings. Direct transfers and minted stock need separate listing.

The Homestead owner can tune hunger, production stop, critical health, starvation and reserve meals per breed. Use ascending game ticks, starting later than the longest enabled local production cycle. The initial values are 9,000, 18,000, 540,000 and 1,296,000 ticks with 48 shared meals per pen. Check the locked terms of each occupied pen via `penFeeding`. Up to three animals share a feeder. Each has a separate clock that starts on adoption or at its last meal. Feed is due at hunger during production and until collection, or at critical health when idle. At the default 1× speed the initial idle interval is 12 days and 12 hours. Collecting does not restart the clock.

Animals eat in order of their scheduled meal times. If meals are due together and there is too little food, priority starts at spot 1. At the next shortage with a tie, start after the last animal that ate. Restocking cannot make up missed meals. Collect a hungry animal’s pending produce first. Feed a critically hungry idle animal by hand. The remaining animals keep the shared stock when one leaves. A player can withdraw the remaining stock, and the contract automatically returns any leftovers when the pen is emptied.

The feeder cannot start production, collect produce or refill water. The global feeder price starts at 80 whole SEED per pen. A later quote applies only to future unlocks. A player's stored food is outside official stock.

Set the listed total to zero to take stock off sale. Disable buybacks first if new purchases should also stop. Only the Homestead owner can call `burnProduce` to permanently destroy produce held by the official store. Check both current quantities before signing. A change to either value invalidates the request. Unlisted units are consumed first. The new listing is capped at the remaining inventory. The burn leaves player balances and SEED untouched. Read stock again after confirmation.
