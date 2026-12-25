# Ver. 004 · Genesis 13 经济结算专项复核

2026-12-25　范围为候选合约、菜单和物资、库存与资金展示、发布校验及模拟模型。本次是开发侧代码复核与回归验证，未对任何已部署世界发起交易。发布结果和实际测试明细以[仓库工作流](https://github.com/kKAqua/Blockshire/actions/workflows/toolbox.yml)为准。

## 2026-12-25 · [合约重构与同场景回放](OPTIMIZATION.zh-CN.md)

下文旧构建的大小和摘要保留为历史记录。当前候选版使用独立部署、相同的经营参数和新的构建摘要，复核包含地块与栏位复用、订单费率、交易回调、跨日去重及历史价格。

## 2026-12-25 · [经营参数定稿](RELEASE-ECONOMY.zh-CN.md)

- **版本一致性**　对照初始参数、开地费用、厨房配方、盛宴报价、委托日限和库存缓冲，分别验证新世界默认值与已保存的自定义配置。发布包摘要为 `81857a312fdec93d31009ee07162070315bf924aab78efeee86f95f674a13801`。导入检查拒绝上一版构建，防止接口相同而默认值不一致。
- **合约体积**　MonetaryPolicy 运行时 24,405 字节，余 171 字节。含 64 字节构造参数的创建代码共 49,104 字节，余 48 字节。
- **经济边界**　按 13 个钱包分别复算全年开地和两周分段登录。委托、原料与付费加价分账。后期日均收成地块和池子资金的下降列入定稿记录。未启用的团餐、外观和节庆收入按零处理。
- **验证范围**　开发侧复核与测试，未经过第三方审计。发布不会向测试网或主网发送交易，也不会自动覆盖已有世界的参数。

## 历史对照 · 新委托与补池预警（定稿前）

[候选代码 29906bb](https://github.com/kKAqua/Blockshire/commit/29906bb28a90c9e69080e0a425c6823bc62ad4c0) · [合并后的发布检查](https://github.com/kKAqua/Blockshire/actions/runs/51678007300) · [模拟、假设与复算](VILLAGE-DEMAND.zh-CN.md) · [需求试算](https://kkaqua.github.io/Blockshire/ver-004/?economy=1&demand=1&v=141048a#treasury)

- **授权与历史状态**　覆盖非管理员、超范围、旧版本写入、关停过滤、阈值相等、接单后库存上涨、跨日先结算旧规则及复核暂停保留。新库存判断不改已接单金额。暂不自动解除暂停。
- **物资与资金**　核对单次交付、日限、原料去向、付费餐原料本金与加价、啤酒直食替代、跨日再生、玩家成交手续费、工具与肥料支出。模拟逐日对账。年度脚本没有重放真实挂牌、跨日锁款与 NPC 抽题。不能从试算推断上线缺资概率。
- **前端与工具箱**　检查同一区块的任务、报价和库存提示，过期草稿保护及旧合约兼容。在 360 和 1,152 像素宽度核对两种菜单试算和三工具同步。模拟输入的当期买卖量不跨工具持久化。
- **发布检查**　[首次工作流](https://github.com/kKAqua/Blockshire/actions/runs/51676595773)在经济校验时发现旧脚本还在搜索压缩前的数组。修正后按每行 32 位解码，逐项比对客户端配置。另在内存中单独改动每种商品的库存、单价和日耗，81 项偏差均按商品编号和字段被拒绝。
- **合约体积**　压缩初始参数表后，用临时 Anvil 部署逐项核对 27 个池及四季参数、42 项人物状态参数、菜单和余额。MonetaryPolicy 运行时 24,405 字节，余 171 字节。创建代码含 64 字节参数共 49,114 字节，余 **38 字节**。继续增加功能前应先拆分初始化逻辑。当前构建摘要为 `ae9df18177408872b074f6342223211a5cb9f9e0553c704d178ee86b233760ca`，旧字节码即使接口相同也不能按新包导入。
- **边界**　以上为开发侧复核。没有独立安全审计，没有向 Base Sepolia 或主网提交部署或调参交易。新增门槛默认关闭，试算配方、限额和价格均须明确选择。

## 本次复核 · 五道料理与随身补给

[本轮代码 ce965bf](https://github.com/kKAqua/Blockshire/commit/ce965bf72d510a7473ced40e86e96d35e4a9b823) · [发布检查](https://github.com/kKAqua/Blockshire/actions/runs/51662641410) · [Pages 发布记录](https://github.com/kKAqua/Blockshire/commit/a7945234044730f77814074ce27f48fcb1ea3ae7) · [白皮书](README.md#menu) · [Genesis 13 模型](PILOT-BALANCE.zh-CN.md)

[酒馆试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&menu=1&v=ce965bf) · [Dashboard 菜单](https://kkaqua.github.io/Blockshire/ver-004/?menu=1&v=ce965bf#treasury) · [Studio 小麦用途](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F4000&v=ce965bf)

### 测试和部署边界

本轮合约 504 项、玩家端 456 项、工具箱 13 项、管理端与脚本 204 项，合计 1,177 项通过，失败和跳过均为 0。另有浏览器联测、编译体积、部署包和线上版本校验。发布到 GitHub Pages 的是工具及演练场景，未在 Base Sepolia 上部署新世界。此处记录开发侧复核，未经外部独立审计。

| 关注点 | 核对方式 |
| --- | --- |
| 价格与实物 | [合约测试](../../contracts/ver-004/test/economy/MonetaryPolicy.t.sol)逐菜从双空开始，核对食材、价格、两项恢复、实物余额与账本。开池价为 4.42、11.04、45.63、16.56、68.81 SEED。超限、缺货或报价过期时整单撤回 |
| 参数生效 | 每道菜可独立设置 4 种用量、4 种效果、2 种恢复、时长与加价率。分别校验菜单与人物规则的版本。已有餐效按原值结束，到期前一秒拒绝新订单，到期时可再买 |
| 随身补给 | 调整过的餐点、生食、酿酒、饮用可在同一个钱包连续执行。测试纳入低于 30 体力后的额外消耗，验证喝酒不影响餐效，原料销毁、餐点成交、啤酒酿饮分开记账 |
| 三端同步 | [临时链部署](../../contracts/ver-004/scripts/rounds.test.mjs)逐项比对合约初值、玩家端、工具箱与测算脚本。浏览器把面包改为 2 份小麦、减损 12.5%、45 分钟、饱腹 32，调整库存后核对 Editor 与 Studio 的 9.71 SEED 试算价。另测酒馆中五道菜可见和酿造、背包、饮用冷却 |
| 统计与权限 | 按 MealSold 事件归集实际价格和食材成本。五菜数量、销售额、成本合计须与同区块计数器相符。历史数据不足时不显示虚构的分项。管理员可用原入口修改参数，已保存的草稿不会被新默认值覆盖 |
| 合约大小 | 含构造参数后 MonetaryPolicy 创建代码 48,984 字节，余 168 字节，运行时代码余 131 字节。RoundRandomness、Homestead 创建代码分别仅余 21、23 字节。继续加功能前须复查体积 |

### 成本和新手进度

[正式模型](../../contracts/ver-004/scripts/pilot-balance.mjs)的同策略前后对照共用 24 个初始种子。每个钱包每天的补给支出只算现金购餐、购买直接食用的原料和另购酿酒用麦。自产原料另有机会成本。这里没有给先买后喝的啤酒重复计价。第 90 日总餐费上升 411.8%，同期三项合计日支出由 15.46 增至 24.69 SEED。销量增加不能等同于盈利。

| 24 组主样本 | 旧菜单 | 本轮 |
| --- | ---: | ---: |
| 90 日人均每日餐费 | 3.26 | 16.67 |
| 人均每日生食采购 | 11.06 | 5.87 |
| 人均每日酿酒购麦 | 1.15 | 2.15 |
| 开出第二块地的中位日 | 12 | 15 |
| 首次开栏的中位日 | 15 | 18 |
| 首次通桥的中位日 | 17 | 19 |
| 第 30 日地块总数中位数 | 40 | 34 |
| 第 90 日地块总数中位数 | 83 | 82 |

三项支出分别以总额除以 24 × 13 × 90，总额先相加再四舍五入。解锁时间先取每条路径 13 个钱包的中位日，再取 24 条路径中第 12 小的值。第 90 日地块接近，前 30 日的现金压力仍应单独观察。保留免费睡眠和可选的随身食物，菜单提示只比较当前状态，不会自动扣款。

### 更换种子后会怎样

另取未参与调参的 24 个种子，逐组重跑 90 日。旧组合 26,234 份全为面包。新组合面包 26,914、煎蛋 13,772、牛奶面包 4,334、莓果派 1,922、盛宴 0。收工饥饿人日从 1,466 降到 910。第二块地的中位解锁日仍从第 12 天延至第 15 天。盛宴的实际用途来自单独的三场集中劳动测试。普通单场模拟不为宠物收益附加货币价值，也不计玩家间转售收入。

| 复核样本 | 面包占比 | 人均每日补给支出 | 收工饥饿人日 | 90 日地块中位数 |
| --- | ---: | ---: | ---: | ---: |
| 服务加价 5% | 58.1% | 24.33 | 947 | 83 |
| 服务加价 10% | 57.3% | 24.73 | 910 | 83 |
| 服务加价 20% | 52.8% | 25.57 | 958 | 82 |
| 保留 10% 但不酿酒 | 56.3% | 23.76 | 958 | 83 |

减半加价没有让第二块地提早解锁。提高加价会增加支出。因此维持 10%，保留三个独立公共预算与现有发行规则。普通组不代表高支出安全，正式模型的 360 日联合压力测试中，委托、退养和活动分别有 6、24、24 组至少一次受预算限制。应先观测真实到店频率、公共厨房剩余供给和首月开地速度，再决定是否需要调整公共预算。

复核时在 contracts/ver-004/scripts 运行下列 JavaScript，与主报告的 j = 0–23 分开。表中支出单位为 SEED。

```js
import { simulate, priorMenu } from './pilot-balance.mjs'
import { priorVitals } from './pilot-balance-vitals.mjs'
for (const options of [{plan:priorMenu,rules:priorVitals}, {margin:500}, {}, {margin:2000}, {beer:null}]) {
  const rows = Array.from({length:24}, (_,j) =>
    simulate({days:90, seed:2312+7919*(j+24), ...options}).last)
  const sum = k => rows.reduce((a,b) => a+b[k],0)
  const median = k => rows.map(r => r[k]).sort((a,b) => a-b)[11]
  console.log({
    dishes:rows[0].soldByDish.map((_,i) => rows.reduce((a,b) => a+b.soldByDish[i],0)),
    cost:(sum('paid')+sum('foodSpend')+sum('wheatSpend'))/(24*13*90),
    hungry:sum('hungry'), plots:median('plots'), land:median('land')
  })
}
```

## 历史复核 · 小麦啤酒和付费餐

[物品与流程](README.md#beer) · [原料、餐点和资金流向](MONETARY.zh-CN.md#brewing) · [Genesis 13 复算](PILOT-BALANCE.zh-CN.md) · [代码 fd82744](https://github.com/kKAqua/Blockshire/commit/fd82744d5ec1189ddbd2f50aef147f33428142fa) · [完整发布检查](https://github.com/kKAqua/Blockshire/actions/runs/51659402481)

[Editor 酒馆试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&beer=1&v=fd82744) · [Dashboard 参数](https://kkaqua.github.io/Blockshire/ver-004/?beer=1&v=fd82744#treasury) · [Studio 物品库](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F6100&v=fd82744) · [Pages 发布记录](https://github.com/kKAqua/Blockshire/commit/1fd09b40be36b64d708af6be38ef112c5fe154a2)

### 验证结果

合约 498 项、玩家端 453 项、工具箱 13 项、管理端与脚本 199 项，合计 1,163 项通过，失败与跳过均为零。浏览器另测 Dashboard 将用麦改为 4、饱腹改为 14，Studio 和 Editor 读取相同草稿。在 Editor 酿两杯，从背包喝一杯后余一杯，冷却中按钮不可用。演练数据随试玩结束重置。仅发布工具与演练站点，未在 Base Sepolia 部署新版、迁移存档或执行用户交易。此复核不替代独立审计。

| 核对点 | 结果 |
| --- | --- |
| 制作与库存 | [合约用例](../../contracts/ver-004/test/economy/MonetaryPolicy.t.sol)覆盖直接铸造被拒、原料不足、酒馆停业、余额及数量边界。酒馆先核销调用者背包中的 #4000 小麦，记录杯数，再由绑定的库存合约发放 #6100。失败整体回滚。无额外 SEED 授权、发行或商品池 |
| 饮用与交易 | 满状态无效饮用不扣杯数，未满足游玩条件不能饮用。睡眠中饮用会起床，六小时餐点效果原样保留。市场可部分成交，卖家饮用后原剩余挂单失效。买家与卖家独立冷却。酿造、饮用、付费餐分开统计 |
| 参数与签名 | 独立的 4 项参数包含每杯用麦量、两项恢复值与冷却秒数。权限、旧版本和边界均有回归用例。原有冷却在调整参数后不会提前结束。[玩家端用例](../../frontend/ver-004/tests/beer.test.mjs)核对报价与发送前校验 |
| 发布体积 | 更新编译产物和 FarmBalance 校验值并复核部署包。包含构造参数后，RoundRandomness 与 Homestead 的创建代码分别仅余 21 和 23 字节。MonetaryPolicy 运行时代码剩 131 字节，创建代码剩 223 字节。后续扩展需先核对体积 |

### 如何解读点餐和酿酒

原模型每天开工前以 25% 概率点餐，额外饥饿只触发原料补给。两组付费餐中位数同为 255，但 100 条路径中只有 6 条的成交量相同。新对照允许按有效恢复、机会成本和预算选择食物。13 人、24 组、90 天的合计付费餐从 23,735 增加到 26,274，加入自酿后为 26,266。整份测算含 1,457 条路径、271,530 个结算日，独立运行 `node scripts/pilot-balance.mjs --check` 核对报告。

另对[同一模型](../../contracts/ver-004/scripts/pilot-balance.mjs)做出行成本敏感性测试。保持默认自然消耗和啤酒规则，仅改变每次去酒馆的时间折价。用 `simulate({choice:true, days:90, seed:2312+7919*j, beer:[3,12,12,1800], tripCost})`，对 j 从 0 到 23 的结果求和。这里没有在游戏里加收路费。

| 每次到店的时间折价（SEED） | 付费餐 | 直接食用原料 | 饮用杯数 |
| ---: | ---: | ---: | ---: |
| 0 | 26,266 | 61,172 | 8,865 |
| 2 | 26,275 | 73,142 | 141 |
| 5 | 26,275 | 73,123 | 133 |
| 10 | 25,660 | 75,036 | 93 |
| 20 | 11,051 | 120,298 | 22 |

开池时用 3 份现购小麦酿一杯约需 12.16 SEED，使用自产小麦则放弃约 11.85 SEED 净卖价。面包当时只需 4.42 SEED。啤酒的用途在于提前备货、随身饮用、两餐间恢复和玩家交易。模拟按需单杯酿饮，每杯都计一次到店时间，未模拟顺路批量备货或玩家转售。到店无额外成本时，模型选中的付费餐全部为面包。模型只预估部分工具节省，不能充分反映玩家对其他增益的偏好。先观察各菜品实际销量、批量酿造规模和真实成交，再决定菜单调整。

## 历史复核 · 饱腹自然消耗

[人物状态规则](README.md#vitality) · [Genesis 13 同种子对照](PILOT-BALANCE.zh-CN.md) · [货币制度与预算](MONETARY.zh-CN.md)

默认每个现实小时消耗 0.50 点饱腹度，时间消耗到 20 点即停。首次成功劳动或进食前不启动计时。空腹时仍可在床上恢复体力，基础照料可继续。睡眠不会加快农牧时间，离线消耗不会自动买入食物或转出 SEED。

[候选代码 b08420b](https://github.com/kKAqua/Blockshire/commit/b08420be359249a9bea715555dff5e35d39af7a9) 的[完整发布检查](https://github.com/kKAqua/Blockshire/actions/runs/51563400537)共 1,142 项通过，失败和跳过均为 0。其中合约 493 项、玩家端 444 项、工具箱 13 项、管理端与脚本 192 项。三工具浏览器联测、字节码体积和部署包检查通过。独立运行 `node scripts/pilot-balance.mjs --check`，重算结果与报告一致。

[Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&trail=0&lightTick=200&v=b08420b) · [Dashboard 参数](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1&v=b08420b#treasury) · [线上版本](https://kkaqua.github.io/Blockshire/toolbox/sync.json?v=b08420be359249a9bea715555dff5e35d39af7a9) · [Pages 发布记录](https://github.com/kKAqua/Blockshire/commit/d74fddc95f8155df39beb5b48cdd8568f954155e)。本次只发布演练站点及工具，未在 Base Sepolia 部署新轮次或迁移旧资产。

### 核对结果

| 风险 | 检查 |
| --- | --- |
| 多次操作或多农场改变计时 | 一个钱包共享一份时钟。按整数秒计算，保留不足 0.01 点的余数。短间隔劳动、入睡及起床会结算过去的时间并保留有效余数。只读查询和失败交易不改变状态 |
| 低于自然下限时凭空补给 | 自然扣减取实际可扣量与时间消耗的较小值。饱腹已经低于下限时只保留原数值。劳动仍可降至零。达到下限不积累欠款 |
| 长离线导致错误恢复或过高结算成本 | 按饱腹、饥饿及空腹三段累计恢复，无逐秒循环。跨过阈值的一秒按秒初速率结算。睡眠使用单栋房屋速率，饱腹继续下降。覆盖自然下限为零、七日离线、两年离线和睡眠中资产转出 |
| 运营调参追溯改账 | 发布前检查 42 项参数、时钟初始状态和初始余额。旧间隔保留原速率、下限及恢复档位，下一次有效动作后采用新版本。拒绝过期版本、非管理员和越界值。旧 40 项试算保留原数值并补入新参数 |
| 模型与合约不一致 | [Solidity 用例](../../contracts/ver-004/test/economy/MonetaryPolicy.t.sol)、[玩家端用例](../../frontend/ver-004/tests/vitality.test.mjs)、[模型用例](../../contracts/ver-004/scripts/pilot-balance.test.mjs)分别验证阈值、分段恢复与数值上限。管理台演练改为每小时 1.25 点、下限 15 点后，核对链上回读 |
| 发布与授权 | [部署核对](../../contracts/ver-004/scripts/deploy-core.mjs)读取相同区块的时钟、余额和规则。更新离线导入器的创建代码摘要，保留发行校验及钱包回执复查。MonetaryPolicy 含构造参数的创建代码 48,320 字节，剩余 832 字节，运行时剩余 121 字节。Homestead 创建代码仍仅余 23 字节 |

另做两组独立对照，使用临时测试环境，未合入自动测试总数。

- 按 5 档速率、5 档下限、每组 512 步，核对[客户端](../../frontend/ver-004/game/vitality.mjs)与[模拟器](../../contracts/ver-004/scripts/pilot-balance-vitals.mjs)共 12,800 步的体力、饱腹度及各自余数，逐步一致。
- 在隔离的 Anvil 环境部署本次编译的 VillageEconomy，周边装配、库存和资金接口用测试替身。使用 6 组“每小时消耗点数／自然下限”组合，各执行 160 步。组合为 0.50／20、0／0、1.37／0、100／0、0.33／30、100／100。共 743 次劳动、79 次直接进食、31 次酒馆用餐、70 次入睡、37 次主动起床，包含七日间隔。每步三方余额相同，合约与客户端的睡眠状态、回满时刻、房屋、规则版本、速率和下限也一致。物资与付款由完整集成测试另行覆盖。

### 平衡与上线边界

复算覆盖 1,265 条路径、254,250 个 UTC 结算日。100 组对照中，第 90 日累计直接食用量中位数由 3,518 变为 4,530，付费餐中位数仍为 255，地块由 81 变为 79。点餐意愿为模拟假设。食物消耗增加，无法由此推断酒馆收入必然增加。

第 90 日仍无合格的基准 CPI 样本。高负荷委托在 90 日、360 日两组中分别有 1/24、3/16 条路径出现缺资。维持 13 人规模，保留人工复核，继续关闭付费扩容、自动补货及 CPI 自动干预。观察第 30、60、90 日开工饥饿率、游戏初期扩地、食材周转和预算。上轮宠物库存铸造的一次回退仍无确定原因，继续跟踪。公开资金上线前仍需独立审计及新轮次演练。

## 历史复核 · c5b9496 人物状态与 Genesis 13

本轮在同一套 SEED 账本中接入[体力、饱腹、睡眠和食物](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/docs/ver-004/README.md#vitality)。规则和风险复核涵盖合约、管理台、练习模式、钱包客户端及经济模拟。公开练习不产生链上资产。旧轮次继续按各自已部署的代码执行。

### 验证结果

[候选合约和客户端 c5b9496](https://github.com/kKAqua/Blockshire/commit/c5b9496de35187a6e8142e61d4adab8b33d28644) 的[完整发布记录](https://github.com/kKAqua/Blockshire/actions/runs/51547832951)共 1,126 项通过，失败和跳过均为 0。合约 488 项、玩家端 437 项、工具箱 13 项、管理端与脚本 188 项。另通过字节码体积检查、三工具联测、部署包校验、经济参数复算、仓库检查和线上共享文件比对。

[Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&trail=0&lightTick=200&v=c5b9496) 与 [Dashboard 参数](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1&v=c5b9496#treasury) 使用同一[线上练习版本](https://kkaqua.github.io/Blockshire/toolbox/sync.json?v=c5b9496de35187a6e8142e61d4adab8b33d28644)。[Pages 发布记录](https://github.com/kKAqua/Blockshire/actions/runs/51548704364)对应练习站点。未在 Base Sepolia 发送部署或迁移交易。

### 逐项检查

| 检查对象 | 结果与范围 |
| --- | --- |
| 归属与权限 | [状态合约](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/src/Vitality.sol)以钱包为单位记账。播种只能由本轮农地模块记账，其他劳动由本轮工坊记账。仅农场装配模块可代为中断睡眠，只有经济合约的所有者可改规则 |
| 资产转移与离线恢复 | [装配与转出](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/src/FarmRoster.sol)按旧速率结清已睡时间。覆盖编号 0 小屋、换房、角色卸下、转出、提前醒来、回满和两年离线。睡眠与自然回复不叠加。作物和动物时间独立继续 |
| 食物与资金 | [结算](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/src/MonetaryPolicy.sol)从调用者本人扣除实物。背包进食不授权整个背包。检查缺货、越权、过量、失效报价和整笔回滚。酒馆恢复和增益在同一交易内完成，失败不保留恢复。进食计数单列，和营业额及池库存分开 |
| 生存与开拓 | [合约用例](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/test/economy/MonetaryPolicy.t.sol)覆盖劳动舍入、低体力开拓失败不扣费、饱腹为零仍可睡眠，以及参数变动不追溯重算休息。精疲力尽时保留基础照料 |
| 参数一致性 | 40 项数值按版本整体更新。修改餐点恢复量会使对应旧报价失效。管理员演练覆盖写入、拒绝旧版本和非管理员拒绝。[工具联测](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/scripts/toolbox-smoke.mjs)覆盖越界输入、共享保存、编排食物和房型预览 |
| 账本与模拟 | [模型测试](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/scripts/pilot-balance.test.mjs)及完整复算核对 27 池、个人背包和资金、公共预算、流通与总供应。脚本 `--check` 重跑与[报告](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/docs/ver-004/PILOT-BALANCE.zh-CN.md)一致 |

另在隔离的 Anvil 世界对照了 512 次操作。用默认参数、起始种子 2312 和整数秒时间步依次执行 435 次劳动、18 次背包进食、8 次酒馆进食、33 次睡眠、18 次主动起床，共 47,923 秒。每一步比较 Solidity、[练习端](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/frontend/ver-004/game/vitality.mjs)和[模拟器](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/scripts/pilot-balance-vitals.mjs)的体力与饱腹度，结果一致。练习端另与合约对照睡眠状态、预计回满时刻、房屋编号与规则版本。这项独立对照使用临时的配备和库存替身，只检查状态运算。真实库存、付款、装配和权限由集成测试覆盖。

### 用另一组种子复核饱腹消耗

在主报告的 1,217 条路径之外，固定 32 个新种子，每个种子复算四档倍率，共 128 条路径。每条仍含 13 个钱包、360 个现实日。调用 [simulate](https://github.com/kKAqua/Blockshire/blob/c5b9496de35187a6e8142e61d4adab8b33d28644/contracts/ver-004/scripts/pilot-balance.mjs)，设置 `days = 360`、`seed = 26002413 + 3571 × j`，j 从 0 到 31。仅把 `vitalsDefaults[21]` 替换为对应基点值。每列取从小到大排列后的第 16 个观测，与主报告的分位数算法一致。

| 饱腹消耗 | 第 90 日累计生食采购费（SEED） | 第 360 日累计精疲力尽钱包日 | 第 360 日总地块 | 第 360 日七品参考值 |
| --- | ---: | ---: | ---: | ---: |
| 50% | 9,739.65 | 120 | 113 | 49.22 |
| 60% | 12,457.08 | 154 | 112 | 50.42 |
| 75% | 15,388.67 | 216 | 111 | 51.60 |
| 90% | 17,508.17 | 262 | 111 | 49.86 |

同种子逐一比较 60% 与 75%，60% 组在 30/32 条路径的精疲力尽日数更少，32/32 条路径的 360 日累计生食采购费更低。第 360 日的七品参考值仅在 12/32 条路径更高。选 60% 是为了保留食物需求，同时减少开拓受限的时间。以单项物价最高为目标会对种子选择过于敏感。这里的精疲力尽只阻止开地和开栏，买卖与日常照料仍可进行。

### 发布检查与剩余风险

- [首次发布检查](https://github.com/kKAqua/Blockshire/actions/runs/51547112730)在发布前拦截了旧的 FarmBalance 实现、部署包和 ABI 校验值。比对新旧 FarmBalance 去除编译器元数据后的执行字节，内容相同。更新三项校验值，保留完整哈希、部署来源、版本与钱包回执检查。
- 本轮按 solc 0.8.30、Cancun、via IR、优化次数 1 编译。Homestead 含构造参数的创建代码为 49,129 字节，余量仅 23 字节。LaunchFactory、MonetaryPolicy 的运行时代码分别余 119 和 121 字节。后续改动需复查实际构建体积、创建成本及发布包。
- 一次隔离环境测试中，宠物库存铸造 mintStock(3,1,5) 返回失败回执。相同用例随后两次完整运行均通过，未复现，原因未确认。未放宽回执检查。部署演练时仍应核对宠物铸造估算与实际用量。
- 第 90 日 100 条基准路径均没有完整的七日 CPI 样本。到第 360 日，高负荷组有 6/16 条路径发生过委托经费不足。七品参考值仅用于观察价格压力。维持 13 个角色试运行，暂缓付费扩容、自动补货和 CPI 自动干预。三场高负荷单独核算，不计入 13 钱包的主账本。
- 模型以每天四小时经营、70% 主动休息意愿和 25% 点餐意愿为假设。未把玩家间交易、驯服、链上费用和多角色共用钱包当作已观测数据。应按第 30、60、90 个现实日复核实际点单、食材销售、公共预算拒付和精疲力尽频率。涉及真实资产的部署仍需独立审计和新轮次演练。

## 上一轮经济结算复核记录

以下为 dc99f10 的历史记录。涉及点单、缺货、需求和模拟器默认值的数据以当时的版本为准。

### 发布验证

[候选代码 dc99f10](https://github.com/kKAqua/Blockshire/commit/dc99f106da271e23a060349e550bcf2850047b46) 的[完整测试记录](https://github.com/kKAqua/Blockshire/actions/runs/51446760386)共 1,099 项通过，失败和跳过均为 0。分项为合约 482 项、玩家端 426 项、工具箱 13 项、管理端和脚本 178 项。另通过合约体积检查、三工具浏览器联测、库内数据检查和线上共享脚本比对。独立运行复算脚本的 `--check` 后，结果与已提交报告一致。

[Pages 发布](https://github.com/kKAqua/Blockshire/actions/runs/51447553454)仅更新演练及工具页面。[版本标记](https://kkaqua.github.io/Blockshire/toolbox/sync.json?v=dc99f106da271e23a060349e550bcf2850047b46)中的 `practice` 表示练习模式。管理端连接已部署旧轮次时，旧合约仍按原有规则执行。

### 资金、库存和权限

| 复核点 | 判定依据 | 验证入口 |
| --- | --- | --- |
| 账本与库存 | 每池实物余额须覆盖池记录。无外部捐赠时，27 池资金加市场、公共、战略、运营和待分配余额应等于结算地址余额。额外转入按日结确认，未发行额度不得计入现金 | [生产发行合约测试](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/test/economy/MonetaryPolicy.t.sol) |
| 隔离支出 | 公共总账等于三个子账户之和。活体与活动不可占用委托，即使委托剩余额度充裕。已预留任务必须由委托子账户覆盖 | [任务资金](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/test/economy/QuestFunding.t.sol)和[预算实现](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/src/VillageEconomy.sol) |
| 点餐 | 先核对角色、农场、小屋、NPC、配方版本、期限和最高付款。逐池验证实际成本，先前购买未失效时拒绝新单。缺料、付款失败、取整或权限错误导致整笔交易回滚 | [结算实现](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/src/MonetaryPolicy.sol)和[客户端测试](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/frontend/ver-004/tests/tavern.test.mjs) |
| 作用域 | 生效时长使用时间戳。仅在取水、使用水壶或水桶、手动首浇和驯服时读效果，不把临时效果累积到每块地的历史成长加成 | [引擎](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/src/GameEngine.sol)和[工坊](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/src/Workshop.sol) |
| 物资只扣一次 | 玩家点单成交即销毁。日结按实物剩余量依次处理公共厨房、村庄需求、损耗。分项事件与余额核对，缺日不补扣 | [经营模拟](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/scripts/pilot-balance.mjs)和[模型断言](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/scripts/pilot-balance.test.mjs) |
| 物价隔离 | 观察窗口缺样时返回无有效指数。实际发行只使用供给空间、活跃率、日限和真实补池缺口。对比额度只读 | [计算库](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/src/economy/NextEconomy.sol) |
| 发布绑定 | 核验 SEED、结算地址、子合约创建来源和反向绑定，按同一区块核对公共预算、委托预留及余额。子合约不持有代币授权 | [部署校验](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/scripts/deploy-core.mjs)和[管理端集成测试](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/admin/session.test.mjs) |

### 复核中修正的问题

- 旧有活体估价读取公共总余额。已改为按实际活体预算和当日剩余金额、头数给出可用额，成交时独立复查。
- 商品服务的合约转发限结算地址。玩家端的只读服务预检改为直接查询 NPC 服务表，正式成交仍走结算合约。
- 厨房日耗会替代一部分村庄日耗。报表分别累计，模拟逐品核验开池、交易、玩家用餐、公共用餐、村庄和腐损之和。
- 修改配方、季节需求或财政权重时先处理已到期窗口。管理端写入前复核版本。已售效果独立快照。前端仅授权报价金额，玩家可在钱包中撤销未用授权。
- 管理端已取得交易哈希后，如暂时无法查到回执，在 120 秒内继续查询同一哈希，超时提示核对，不自动重发。开服对账分别检查委托 1,400、活体 400、活动 200 SEED，并核对三者总和。

### 默认值的交叉复算

在[主报告](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/docs/ver-004/PILOT-BALANCE.zh-CN.md)以外，用同一模拟器对照两项调整。每组采用相同的 100 个种子，每条路径为 13 位角色经营 90 个现实日。三组都启用新菜单、季节需求和余量损耗，首行仅复原旧库存和旧补充分配。订单数为各组总和，七品参考值取第 90 日的中位数，基期为 100。

| 草莓 / 甘蔗开池件数 | 委托 / 活体 / 活动补充占比 | 点单意愿 | 成交 | 缺货拒单 | 七品参考值 |
| --- | --- | ---: | ---: | ---: | ---: |
| 220 / 1,000 | 70% / 20% / 10% | 29,126 | 24,306 | 1,493 | 63.98 |
| 220 / 1,000 | 60% / 30% / 10% | 29,128 | 24,285 | 1,510 | 63.74 |
| 300 / 824 | 60% / 30% / 10% | 29,127 | 25,045 | 720 | 62.53 |

库存调整把 80 份草莓所需的 880 SEED 从甘蔗池等额调来。对照首行，缺货拒单减少 51.8%，但海岸连续第 13 笔甘蔗实收从 21.91 降到 21.37。点单还受心理预算和周转金限制。供餐改善不能推断整体物价回升，七品参考值也不能替代通过完整性检查的 CPI。

用[模拟器](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/contracts/ver-004/scripts/pilot-balance.mjs)的 `simulate` 函数复算，种子取 `2312 + 7919 × j`，j 从 0 到 99。第一组传入 `berry: -80, publicWeights: [70,20,10]`，第二组只传入 `berry: -80`，第三组沿用默认值。分别汇总 `last.attempts`、`last.orders`、`last.short`，将 `last.ref` 升序排列后取第 50 个值。

### 仍需跟踪

1. [模型结果](https://github.com/kKAqua/Blockshire/blob/dc99f106da271e23a060349e550bcf2850047b46/docs/ver-004/PILOT-BALANCE.zh-CN.md)显示长期卖压和公共支出缺口。第 30、60、90 日统计实际供求、库存不足拒单、各账户拒付、已承诺额度、暂停原因和有效观测天数。不要把点餐意愿、充分照料或极端满负荷当作实际参与率。
2. 每日结算依赖交易调用。无人调用时无法保证恰在 UTC 零点执行。出现异常的池需人工检查后再恢复补入。管理员活动付款需人工核对用途、收款人和重复支付。
3. 物价观察不参与自动增发。没有无限补货、商品池本金提款或依据观测自动扩容的权限。旧轮次不自动迁移。公开资金上线前仍需独立审计及新轮次实测。
