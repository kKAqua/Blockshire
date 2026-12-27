# BlockShire · Ver. 004 广场候选版

[遭遇条件](../../docs/ver-004/BALANCE.zh-CN.md) · [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) · [独立练习](https://kkaqua.github.io/Blockshire/ver-004/play/)

## 换衣间

在[试玩](https://kkaqua.github.io/Blockshire/ver-004/play/?wardrobe=1)或 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&wardrobe=1) 可直接打开换衣间。从农场进入时，点右上角 Practice 或角色名，再选 Dressing Room。My NFTs 里可试穿并单独绑定服装和头饰，Appearance 用于调整发型与颜色。角色种族永久固定。离开试玩清空样品，钱包模式须读取已核验的链上余额。[装扮转移规则](../../docs/ver-004/README.md#wardrobe)

## 清晨与黄昏

[广场日出](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&lightTick=825) · [广场日落](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&lightTick=375) · [平原黄昏](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&trail=0&lightTick=375)

清晨 04:00–08:00，蓝紫色的夜光转成偏金的晨光。黄昏 16:00–20:00，夕阳从另一侧照进来，窗灯和许愿池渐亮。雨雪天的日光更柔和。广场、三种农场及其秘境入口、牧场、房间与酒馆使用同一时钟。参观期间沿用访客当前的游戏时间。

试玩每段持续约 30 秒。打开 **Time & rain**，选择 **Skip to dawn** 或 **Skip to dusk**，关闭面板继续。快进会一并推进作物生长、缺水和动物饥饿。上方链接仅为新练习指定起始刻度。钱包游戏按链上日历渲染。昼夜条件仍以 06:00 和 18:00 为界，照明变化不影响合约判定。

## 广场

[直接进入 Editor 广场](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1) · [玩家练习版](https://kkaqua.github.io/Blockshire/ver-004/play/?plaza=1) · [合约与结算](../../contracts/ver-004/README.md) · [多人连接](../../tools/plaza-relay/README.md)

- 农场下方的小路通向市场。广场背景扩展至 4040 × 2720，四面都有林地。镜头跟随角色身体中心。点击许愿池或中央芽苗雕塑打开 **Wishing Pool**。靠近水池也可按 **E**。
- **Statue** 可以切换雕塑或导入透明 PNG。选择保存在当前浏览器里。要更换全服默认雕塑，点 **Export selected statue**，复核后用导出的同名文件替换 [plaza-statue.json](game/plaza-statue.json) 并发布。该文件只含选中的设计。水池、碰撞范围、库存和概率都不变。
- 同一浏览器打开两个标签页可测试本地同屏。跨设备时，双方都要点 **Local** 旁的 **Join online** 并确认。测试网玩家与练习版玩家分房。测试网联机会公开钱包地址、角色、名字、位置和聊天，连接服务与对端可能看到 IP。点 **Leave online** 退出，无需签名。用输入框发送文字，或在场景按回车开始输入。气泡只显示在当前广场，离开后不保留。
- 点击自己或其他玩家，或在人数列表中选人。**Still / Idle / Walk** 和方向按钮切换人物展示。下方可查看已装备的房屋、农场与宠物。Editor 右上角 **Practice → Equip preview pets** 可演示宠物。
- 从其他玩家资料中的 **Visit farm** 参观，保留自己的角色，显示对方的农场、农牧状态、修复记录和房屋。可走进房屋或用顶部导航切换场景，点 **Back to plaza** 返回。参观载入只读快照，访客无法开启农务、交易和修理面板。农场内暂不转发广场聊天与位置。

### 酒馆酿造

[进入 Editor 试酿](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&beer=1) 会提供练习小麦和未满的体力、饱腹度。关掉练习后，样品随进度一起清空。正常游戏需要自备小麦。

- 在酒馆选择 **Wheat Beer** 的杯数，点 **Brew**。默认每杯消耗背包里的 3 份小麦，一次最多 100 杯。成品是可堆叠的 Farm #6100，酿造不花 SEED。
- 在背包或 **Character status** 点 **Drink 1**。默认每杯恢复 12 点体力和 12 点饱腹度，喝完会醒来，保留料理效果。按钱包冷却 30 分钟，练习快进无效。
- 在背包点 **Player market** 可以挂单。练习时邀请邻居即可模拟部分成交和买回。喝掉一杯会使自己这批挂单失效。啤酒只在玩家间交易，不进入官方收购池。

### 人物状态与离线时间

在 [Ver. 004 Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 点击时钟下方的双条，打开 **Character status**。展开 **Work and recovery** 可以预估不再劳动、进食时，8 小时、24 小时和 7 天后的饱腹度。首次成功劳动或进食前不启动计时。预估只读，打开面板不会改动状态。

- 默认每现实小时消耗 0.5 点饱腹度，自然下降到 20 点停止。劳动另扣饱腹度，可低于 20 点。低于 20 时，时间不会自动补回差额。体力仅在劳动时消耗，低于 30 点饱腹度后自然恢复减半，空腹时暂停自然恢复。
- 点击 **Go to bed**，再点床铺上的 **Zz** 和 **Sleep here**。空腹仍可睡眠，饱腹度照常按时间计算。睡眠自动在满体力时结束，也可提前点击 **Wake up**。链上规则按现实时间结算离线间隔。Editor 仅在本次试玩会话内保留进度，跳过游戏刻度不会加速这两个数值。
- [Dashboard 人物状态](https://kkaqua.github.io/Blockshire/ver-004/?vitality=1#treasury)可调整计时消耗与下限。速率为零时关闭自然消耗。旧的 40 项试算会保留原有设定并补齐两项默认值。当前恢复时段保留原有计时规则，下一次成功操作后使用新值。详见[白皮书](../../docs/ver-004/README.md#vitality)。

### 酒馆点餐与经济试玩

Genesis 13 仍是候选版，本次更新未部署新链上世界。[13 人经济复算](../../docs/ver-004/PILOT-BALANCE.zh-CN.md) · [货币制度](../../docs/ver-004/MONETARY.zh-CN.md) · [英文菜单与公式](../../docs/ver-004/MONETARY.en.md#meals)

[直达 Editor 菜单](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&menu=1) 从演练金库划出 100 SEED，提供背包食材和小麦，并按当前配方扣除小麦预酿一杯啤酒。初始饱腹与体力分别为上限的 22% 和 12%。样品仅用于当次演练，不发放到钱包。练习报价从开池库存起算，随练习交易变化。Dashboard 的单池价格假设只用于单池试算。默认开池时，能同时解除饥饿和疲劳且最便宜的是煎蛋。点餐后可展开下方的 **Compare food & beer**，点 **Food & rest**，喝一杯预酿啤酒。若想比较其他选项，可点按任意餐点，查看用料、加价、真实持续时间和当前可恢复的点数。展开 **Compare food & beer** 可查看四种生食与一杯啤酒的实际恢复量、持有量及现买食材的含税费用。默认每根胡萝卜恢复 6 点饱腹，可用来补小缺口。啤酒只按酿造用麦估价，转售由玩家自行定价。点击 **Refresh** 更新比较，点击 **Review** 只进入确认。

1. [打开 Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)。首次装配后从零 SEED 开始，用区域免费播种次数种植，收获后在广场卖出作物。海岸甘蔗开池 824 份，首笔卖 5 份税后得 24.59 SEED。草莓开池 300 份，两池共配对 7,420 SEED。
2. 到酒馆与店员交谈，在 **Tavern menu** 选择餐点并查看用料、效果、费用。面包减缓水壶与水桶磨损，煎蛋节省井水，牛奶面包提高首浇进度，莓果派提高驯服概率，盛宴包含四项效果。按以上顺序默认持续 1、2、6、3、3 个现实小时。盛宴默认使用 3 小麦、1 鸡蛋、1 草莓，开池估价 36.41 SEED，实际价格随商品池变动。同一钱包同时只生效一餐。试玩快进不会让餐效提前结束。
3. 餐费由各池未税买价和 10% 服务费组成，食材从市场扣除，每种至少保留开池库存的一半。每日公共厨房另按余粮出餐，随后扣除季节性村庄需求和剩余超额库存的损耗。试玩会显示已售餐数、餐费、食材成本和公共分账余额。
4. 可在 Dashboard 调整试玩配方与季节设置，在同一站点和浏览器回到 Editor 核对。公共预算期初的委托、活体回购和活动分账分别为 1,400、400、200 SEED，后续补充分配为 60% / 30% / 10%。公共厨房每餐默认消耗超额库存中的 2 小麦和 1 鸡蛋，牛奶有余时每餐最多用 1 份。普通交易日总量达到开池实物的 1%，且较少一方超过 30%，日结时暂停该池补充并等待人工复核。七品 CPI 只用于观察。自动补货、按 CPI 调节增发和新增房产抽卡均保持关闭。

### 广场垃圾箱

[前往广场](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1)。许愿池右侧，玩家市场的路灯边有一只带绿色盖子的木桶。点击 **Trash Bin** 或走近按 **E**。在左侧 **Backpack** 点选多件物品，右侧 **To discard** 可调整份数、移除或清空。点 **Review transfer** 复核清单，确认后才会转出。关闭面板会取消未确认的选择。

角色、房屋和农场整类受保护。背包内的种子、作物、未入栏动物、畜产品、道具和已卸下的宠物可丢弃。装备中的宠物需先在 Camp 卸下。转入金库后不可撤回，不发 SEED，不消耗许愿次数。物品可被其他玩家许愿抽走。转出会使关联挂单失效，工具保留磨损，水壶和水桶的存水清空。

试玩可先点 **Goals → Find workshop counter**，在室外条纹棚点击摊主，再选 **Claim all five tools**。打开垃圾箱，选锄头和锤子。取消复核时库存不变。两件都确认后，初始金库从 32 件、742 SEED 估值变成 34 件、942 SEED 估值，玩家和金库 SEED 余额均不变。练习版只处理当前模拟背包，预览宠物没有链上所有权。

### 集市与工坊

- [两岸全景](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=riverfront&lightTick=200&v=copse8)同时展示工坊、石拱桥和鱼铺。点地面或按方向键开始移动，镜头会回到人物身上。
- [鱼铺林径](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=woodpath&lightTick=200&v=copse8)从门阶前向东南延伸，走到林下可原路返回。尽头留作后续场景入口。
- [东侧河埠](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=east&lightTick=200&v=copse8)在工坊东南侧。从工坊台阶沿河向南走到[石拱桥](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=bridge&lightTick=200&v=copse8)，过桥可以走到[鱼铺门前](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=fishery&lightTick=200&v=copse8)。条纹棚下有浅木鱼箱，右侧石板路通往鱼形招牌下的门阶，入夜后阁楼圆窗和壁灯亮起，暂未开放室内与交易。回农场请走喷泉北面的小径。
- 从西桥头向南，沿河绕过玩家市场，可以去营地或从市场柜台前回到喷泉。点地、方向键和 **WASD** 都会沿桥面缓拱移动。两岸桥头等高，桥面中心比两端高 24 像素，前侧石栏会遮住靠近的脚部。
- [西侧林间路](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=west)从酒馆台阶向西延伸。可以走到树荫下，尚未开放下一场景。酒馆保留空桌，后坡蓝瓦已经补齐。
- [酒馆公告牌](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=news)可点击或靠近按 **E** 阅读。**Close** 或 **Esc** 返回广场。发版时将 [更新日志](../../CHANGELOG.md) 的玩家可见内容同步到 [英文公告](game/world/notice.js) 的 updates 列表，日期按新加坡时间填写。公告随游戏加载，离线可读。
- [南边的路](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=south)连接作物摊和[商队营地](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=camp)，不再有栅栏挡路。摊后为库房，篷车旁有两只驮兽。交易入口保持原样。
- [北侧长椅](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=benches)在同一排双横木栅栏前朝南。栅栏与工坊使用同一套木柱和横木。广场中央和原来两处座位前的路均可通行。
- [西南集市](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=stalls)只保留原来的红白农作物摊。[玩家市场](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=trade)在河西岸，垃圾箱仍在市场左侧的路灯旁。
- [东北工坊](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=forge&lightTick=200&v=copse8)的木台阶直通门前。台阶左侧的条纹棚提供工具领取、购买和加工。点棚台或摊主，或靠近柜台按 **E**。点木门、屋顶或台阶，或走到门前按 **E** 进入工坊。
- [工坊室内](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&workshop=1)保留工作台和炉火，无 NPC。点地、拖动摇杆、方向键和 **WASD** 均可移动。点击下方门槛、走到出口或按 **Esc** 回到台阶外。
- 广场服务人员取自项目提供的工坊图和视频。角色 NFT 只用于玩家与在线访客。渲染使用同目录下的 `smithy.webp`、`quarter.png` 和 `vendors.png`，更换装备不影响摊主。

### 金库与费用

金库余额、商品池本金和玩家余额分别记账。许愿池只抽取未承诺的国库库存。商品池的实物和 SEED 均不参与许愿。官方商品交易只将该笔税额记入国库，运营收入等待 UTC 日结分配。

玩家市场默认费率为 2%，在挂单时锁定。每笔成交从卖款中扣取一次手续费，向上取整至 0.01 SEED。普通玩家交易不会触发新增发行。

激活后累计游戏时间必须严格超过 30 个游戏日。许愿可选 **+1 / +5 / +10 SEED**，每次获得一件现有 NFT。价格越高，单件基础概率越低。加大捐赠会提高高价物品相对低价物品的权重。Editor 可点 **Simulate an account over 30 days old** 测试资格，不改变练习农场的时间。默认每钱包每游戏月 1 次，全服每月 13 件。三个档位共享额度。用完后点 **Simulate next month** 可以演练下月刷新，农作物和动物时间不变。切换账号年龄不会恢复额度。[Dashboard](https://kkaqua.github.io/Blockshire/ver-004/#world) 的许愿限额可单独同步到同浏览器的 Editor，重开许愿池后读取。演练账户、库存和概率仅用于当前练习，全服用量只模拟当前练习账户。合约版读取同一区块的持仓和报价，待部署并绑定后才可使用真实钱包。

## 秘境路线

[平原石桥](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=0) · [海边码头](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=1) · [雪地石桥](https://kkaqua.github.io/Blockshire/ver-004/play/?trail=2)

平原和雪地从农场向东，先修好石桥，再沿林间小路走到尽头。海边沿码头走到尽头，先修好小船。钓鱼台独立保留。点击右上角引导可自动走到下一处交互点。抵达后点击标记或按 **E**，修复和 **Scout** 分开确认。

同一轮次内，每座农场只需支付一次修复费，初始为 100 SEED。修复后可以反复使用该路线，侦察条件、空位、冷却和投喂要求仍按[宠物规则](../../docs/ver-004/BALANCE.zh-CN.md)执行。空场不需要再次修复。修复进度随农场转让，同地形的另一座农场独立记录。

公开练习固定使用发布素材、示例农场和模拟余额。刷新重置练习进度。Editor 的「秘境路线」单独保存各地形修复状态和试算价格，可逐项重置。两者均不操作钱包。钱包版只从 Habitat 读取修复记录和报价。场景引擎只提交交互意图，玩家确认后才发送交易。

本候选版合并了五宠、单次抽卡和共享喂食槽，尚未部署到测试网。已发布的旧钱包包和地址不能用于本构建。

## 继承的单次抽卡方案

[合约工程](../../contracts/ver-004/) · [部署与绑定](../../contracts/ver-004/admin/) · [发布核对](../../tools/toolbox/publish/)

Ver. 004 RC4 正在准备 Base Sepolia 测试，部署核验前仅开放本机练习。保留 [Ver. 003 游戏](https://kkaqua.github.io/Blockshire/ver-003/play/) 和 [Ver. 002 游戏](https://kkaqua.github.io/Blockshire/ver-002/play/)，各版钱包交易与进度分开记录。

## Genesis 一次确认抽卡 · 开发预览

[直接进入抽卡演练](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&draw=1)。Editor 使用当前设计选择模拟三件资产，不连接钱包。点击 **Draw Genesis**，依次选择任意卡池、旋转选包、拆包并翻卡。三张都翻开后点击 **Enter Game**。同一标签页刷新可恢复已翻开的卡片。退出、入场或改变资产选择后开始新一轮。浏览器禁止存储时只在当前页面保留进度。

- 实际交易从钱包激活后算起。新合约为每个可抽且尚未持有的类别保留一次免费抽取。一次钱包交易提交玩家看到的类别，库存变化时整笔回滚，随后重新核对，无自动重试。已有资产的类别要由玩家另行明确选择。
- 单笔交易会触发各自独立的随机请求。回调顺序不固定，结果按请求编号记录，铸造成功后只补空缺的装配位。不覆盖玩家在等待期间装上的其他资产。拆包和翻卡不会改变链上结果。
- 已签名后刷新页面，先等待原交易确认。未完成的随机回调、待领取结果和未装配资产在原卡池中处理。补发或补装可能需要单独确认。更换设备或清除缓存只会影响展示进度。
- 本候选版基于 RC4，保留旧接口及管理员重抽。旧部署仍使用原钱包流程。新的合约、客户端和 ABI 需一起构建并独立绑定。

## 自动喂食槽与离线照料

从 [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 进入 **The world → Play scene → Practice → Try automatic feeding**。这个独立示例不会唤起钱包或改变练习农场。

1. 例子从 80 SEED、12 份小麦和同栏 3 只刚开始生产的鸡开始。点 **Unlock feeder · 80 SEED**，再点 **Store 6 → + 10h**。
2. 三只鸡共用一槽粮，每只吃了两份小麦。分别点三次 **Collect egg**，三个位置就都空闲了。
3. 再存入 6 份小麦并推进 12 天 12 小时，三只鸡共吃掉三份小麦。点 **Withdraw 3** 取回整栏剩下的三份。**Reset example** 可以重试。

**每栏一次解锁，三个位置共用 48 餐。** 已建牧栏默认支付 80 SEED 解锁，换动物无需重买。各栏独立存取。鸡每餐 1 份小麦，奶牛每餐 2 份玉米。首次入栏时锁定该品种的规则，补位时沿用原值。

| 动物状态 | 自动进食时间 | 错过一餐时 |
| --- | --- | --- |
| 已启动生产，尚未收取 | 达到饥饿门槛，约每 5 小时 | 先收取或结算本轮 |
| 刚入栏或已收取，处于空闲 | 达到危急门槛，约每 300 小时 | 危急时要手动喂食，或把空闲活体收回背包 |

从领养或最近一餐起算。至少一只动物还没错过自己的进食时点，才可为本栏存粮。每只独立计时，先到点的先吃。若同时到点却只剩两餐，三只动物第一次由位置 1 和 2 吃。下一次同刻缺粮从位置 3 开始，跳过空位和未到点的位置。不会补发错过的餐。

收取时先结算已吃的粮，再从该动物最近一次进食起计算空闲间隔。重新手动喂食后恢复生产期间的间隔。收取和存粮都不会重置照料时间。三只鸡同时开始生产并一直不收蛋，满槽可供 80 小时。若一直空闲，三只动物默认寿命 140 天内共消耗 33 餐，余 15 餐。更多例子见[供餐和成本测算](../../docs/ver-004/ECONOMY.zh-CN.md#feeder)。

领养或最近一次进食后，默认 9,000 刻度（约 5 小时）开始饥饿减产，18,000 刻度（约 10 小时）停产、待收数量清零，540,000 刻度（约 300 小时）进入危急，1,296,000 刻度（约 720 小时）饿死。11 个品种的照料时限独立于气候、生产周期和加速效果。进食会重新计时。自动进食无需水，不会启动下一轮生产、收取产物或抵御天气灾害。手动喂食仍需背包食物和足量饮水，不消耗储粮，也无需额外支付 SEED。停产后先结清产量为零的旧周期，再手动喂食。长期不生产时可将活体放回背包，避免持续消耗。

钱包模式按链上报价购买，授权不足时仅向 `FarmBalance` 授权本次所需金额。存粮直接转入对应数量的作物，无需整套 NFT 授权。用 **Withdraw** 取回整栏余粮。动物离栏或清理死畜后若还有其他动物，余粮留在槽中。清空最后一个位置时自动退粮，轮转从位置 1 重新开始。管理员可调整价格、时限和容量。已入栏的动物沿用该栏锁定的照料参数，空栏后下次入栏使用最新值。

## 官方商品市场

农作物与畜产品共用一套[货币规则](../../docs/ver-004/MONETARY.zh-CN.md)。每种商品的库存和 SEED 储备独立。官方收购增加库存，卖出减少库存。税额按整笔成交计算，默认 1%。确认页展示税前额、税额、实收或实付、2% 滑点保护和两分钟有效期。价格影响超过 5% 时提示风险。买入须保留至少一份库存。动物本体仍按个体状况和独立委托预算结算。

## 练习农场

从 [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 进入。练习不请求钱包，刷新或退出后重置。角色首次装配和收获本身均不发放 SEED。

1. 角色不限世代。首次装配的钱包可在有房屋的农场使用起步播种。第一次符合条件的播种绑定角色、钱包、具体农场和作物。默认三选一，平原小麦 6 次、海岸甘蔗 4 次、高地土豆 3 次。切换角色或农场不会重置次数。转让不会把未用的次数送给买家，免费命名机会仍随角色走。
2. 在市场工坊条纹棚按钱包免费领取五种工具。选择开放地块免费播种，在井边取水后按时浇水，或切换雨天并快进到成熟。若起步作物全部失收，清理完最后一格且从未成功收获，可在首次播种起 7 个现实日内免费补种一次。
3. 用镰刀收获，在蔬菜摊出售，按实收金额增加余额。用销售收入继续播种、扩地或开栏。高地和海岸农场可在商店购买小麦喂鸡。鸡蛋在酒馆交易。
4. Dashboard 保存的运营参数和市场政策可同步到 Editor。已绑定的播种份额、已种作物和已有余额保持不变。跳过游戏时间不会提前结算真实 UTC 日。

## 主菜单

[玩家试玩](https://kkaqua.github.io/Blockshire/ver-004/play/)和 [Ver. 004 Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 共享[农场首屏](game/arrival.mjs)。主按钮旁的 **Collection** 可直接查看图鉴。**Seasons → Explore grove** 进入树景互动，**Back** 返回首屏。昼夜开关只影响首屏。

激活与抽卡使用半透明面板。首屏期间农场不接收操作，试玩计时从进入游戏开始。相同装配沿用已加载的场景、视角与人物出生点。换用其他装配时以实际角色、房屋和农场为准。Editor 的 **The world → Play scene** 可直接测试已保存场景。

鼠标或触屏直接选择。键盘用方向键切换，Home 和 End 跳到首尾，Enter 打开，Esc 关闭弹窗。游戏内可用方向键或 WASD 移动，E 互动，B 打开背包，T 查看委托。

## 连接与进度

在 [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)点 **Try activation**，可以查看激活报价和密封卡包，并通过 **Try Genesis Draw** 进入本机抽卡。公开试玩与 Editor 使用示例库存，钱包版从链上读取剩余数量。卡包不代表已抽到的资产。

已授权的钱包先读取当前账户。首次连接或权限已撤销时才请求授权。临时限流、超时或节点未同步到目标区块时，客户端只重试失败的读取，最多重试三次。授权、切换网络、签名和交易均不自动重发。

连接校验只使用玩家选择的钱包节点。[只读批量查询](game/rpc-aggregate.mjs)通过 `eth_call` 模拟[静态读取](tests/helpers/VerifyReads.sol)，不部署辅助合约。钱包不支持时，改用同一区块的逐项查询。两条路径均执行完整的地址、合约代码、配置和部署回执核验。


部署核验并绑定后，在 Ver. 004 玩家入口点击 **Connect Wallet**。已有完整装配的钱包直接回到家园。新玩家检查三池供应并激活，待角色、房屋及农场到账后开包、装配。缺少装备时，点抽卡界面左上角的 **BlockShire → Player market**。进入游戏后从 **Map → Player market** 交易。

| 模块 | 职责 |
| --- | --- |
| [game/session.mjs](game/session.mjs) | 固定网络、资源哈希和合约校验。连接后读取钱包资产与游戏状态 |
| [game/admission.mjs](game/admission.mjs) · [game/admission.css](game/admission.css) | Editor 和玩家端共用的激活与卡包展示 |
| [game/checkout.mjs](game/checkout.mjs) · [game/batch.mjs](game/batch.mjs) | 说明费用和授权，识别钱包批量能力，跟踪待确认请求 |
| [game/draw/](game/draw/) | 三类卡包、随机结果、补领和装备 |
| [game/album.mjs](game/album.mjs) | 图鉴和卡片详情，按当前钱包持有的款式点亮 |
| [game/atlas.mjs](game/atlas.mjs) | 依据已装配的农场和房屋绘制地图，点击地标或使用方向键导航 |
| [game/forecast.mjs](game/forecast.mjs) | 按农场和同一区块查询今天及未来六个游戏日的天气 |
| [game/world/](game/world/) · [共用场景引擎](../ver-002/engine/src/) | 隔离场景渲染器、角色动作、寻路、传送和交互 |
| [game/expansion.mjs](game/expansion.mjs) | 查询解锁顺序、SEED 报价和工具耐久，并在钱包确认前复核 |
| [game/feeding.mjs](game/feeding.mjs) | 自动喂食槽的报价、解锁、储粮、取回和进食状态 |
| [game/field.mjs](game/field.mjs) · [game/ranch.mjs](game/ranch.mjs) | 农田、水井、牧场和营地 |
| [game/errands.mjs](game/errands.mjs) · [game/market.mjs](game/market.mjs) | NPC、委托、工具、合成、官方商店与玩家挂单 |
| [game/design.mjs](game/design.mjs) · [game/design/](game/design/) | 定稿快照和 Editor 专用的本机设计读取 |

默认采用 1× 游戏时间，约 30 分钟为一天。时间、天气、材料、任务和经营结果读取自合约。随行宠物的展示选择和拆包动画记录保存在本机。场景只能发出受限交互事件，不能访问钱包或提供交易参数。

## 图鉴、预报和地图

- **Collection** 在主菜单和游戏底栏。默认显示 **Equipment** 装配主页，其后是原有六类图鉴，另列当前持有的后续世代角色。首屏在同步完成后直接读取当前钱包，点 **Select farm** 只切换已装配农场的预览，点 **Enter** 才进场。亮色表示当前持有，动物入栏后仍计入，死亡或转出且没有其他同款时重新置灰。装配交易确认后会回读状态。点击任意卡片查看彩色原图、Studio 外观和属性。未连接钱包时标明开服值，连接后根据当前钱包快照显示链上数值。按 Esc 返回装配主页或之前的分类。
- **Collection → Characters / Farms / Houses / Pets** 打开已持有卡片，选完整编号，再点 **Equip now**。换农场时明确选择旧农场和房屋。**Visit farm** 只前往已有农场。Editor 使用临时角色和房产，不计入收藏。
- **Genesis Draw → Album** 展示 19 款创世卡，三类卡包与 Editor 共用同一套美术设计。链上结果决定获得哪一款，选择卡包只控制揭晓动画。
- **左上角时钟 → Forecast** 或 **Guide → Weather forecast** 可查看当前农场的天气。点击预报日期查看农业影响。每天游戏时间 06:00 更新，个别读取失败时可重试。
- **[Map](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&map=1&v=atlas11)** 显示所在地。悬停或按方向键可查看地标和路线。每种地形各有一个农庄，点击已装配的农庄可选择 **Farm** 或 **Ranch**。未持有的农庄显示锁标，其他已持有的农庄从 **Collection → Farms** 或 **Wardrobe → Farms** 切换。Editor 以当前选中的地形模拟已装配农庄。广场工坊、作物摊、石桥和鱼铺可直接抵达，**Camp** 和 **Player market** 仍打开对应功能。

## 管理员抽取

RC7 通过 `scripts/toolbox-equipment.mjs` 将重抽和补领规则同步到独立的钱包入口。支持原子批处理时，三连抽只按角色、房屋、农场的顺序申请三次 `requestAdminDraw`。其他钱包逐项重抽。旧版 `requestAdminBundle` 的在途交付仍可能自动换装。

当前 Genesis 管理员激活并完成某类首次铸造后，可在右上角账户菜单选择 **Draw … again**。每次重抽都占用该类别的共享供应量。已抽完、暂停、待抽取或待领取时，界面会标明当前状态。待交付和待领取的结果可从 **Open Genesis packs** 恢复。重抽保留原装备，不会改变既有角色的播种或命名记录。

## 农场与牧场实测

左上角 **Day ticks** 从 0 走到 899，下一刻进入新的一天。开服时每 2 秒约 1 刻。调整倍率之后，前端按最新链上速度换算预计用时，已经经过的游戏刻不会重算。**Base #** 独立显示 Base Sepolia 区块高度。激活等待、抽卡冷却和挂单期限按合约规定的真实区块计算。

下列费用、周期、产量、耐久与加成为开服默认值。进入游戏后以链上实际配置和已开始生产时锁定的条件为准。

1. 进入市场 **Workshop**。每个钱包可免费领取水壶、水桶、锄头、锤子、镰刀各一件。领取后损坏或转出，可按最新报价补购或在玩家市场购买。领取、购买和使用均可能发生网络费。
2. 农田初始开放 1 块。点击带锁地块查看费用，依次开拓至 9 块。第 2 至 9 块依次消耗 250、500、1,200、1,800、2,500、3,400、4,500、6,000 SEED 和 5、10、15、20、25、30、40、55 点锄头耐久。每把锄头有 100 点耐久，按入包顺序扣除，可连续使用多把。
3. 播种后在农场 **Well** 给水壶打水，随后回到地块选择 **Water plot**。初始水壶可装 3 份，低、中、高需水作物每块分别消耗 1、2、3 份。水壶和水桶都有余水时也可以补充，按实际缺口折算井水。每次手动浇地计算一次耐久。首次人工浇水默认增加 10% 基础进度，之后浇水补充水分。施肥从 **Bag → Use fertilizer** 选择地块。生长条和倒计时使用[链上进度与昼夜倍率](game/growth.mjs)，能否收获以合约为准。
4. 照料周期以播种时锁定的气候调整后时长为准。干旱达到周期的 25% 提醒浇水，50% 使当茬期望产量下降 25%，75% 枯死。已发生的减产无法撤销。默认配置下平原小麦基础周期为 1,800 刻度，约 60 分钟，对应三个节点为 15、30、45 分钟。
5. 牧场初始没有开放栏位。依次解锁 3 个牧栏，每次消耗 1 点锤子耐久，默认一把锤子用一次即损坏。费用分别为 120、800、2,000 SEED。每栏可安置 3 只同品种动物。开拓进度随农场转让，换农场后各自保留原有进度。
6. 在牧栏界面购买动物后，先进入背包，再选择 **Move from bag** 入栏。干燥天气先用水桶到水井打水，再回牧场补槽。页面会显示每只动物每日耗水、普通与加速饲喂的最低水位。喂食时须为满栏 3 只动物预留一个生产周期的水，实际饮水按存活动物数量逐刻结算。动物饥饿和死亡按上文的独立照料时限计算。待收取的产物无法阻止饥饿。死亡动物停止生产，未挂单时可取回背包，也可选择出售或清理。选择带有费用的 **Clear spot** 后，核对品种、牧栏、槽位和处理费，确认付款后销毁该动物与对应领养券。费用按该品种当前官方购价的 5% 向下取整，最低 2 SEED、最高 10 SEED。余额不足时无法发起，活体操作不收处理费。牧场显示当前全部死亡槽位的处理费总额，每次只支付所选槽位的费用。建议起步时预留 55 SEED，后期预留 135 SEED 周转。9 个槽位全部死亡时，逐槽处理合计最多需 90 SEED。这项建议不会限制购买或入栏。
7. 普通降雨和雷雨全天自动浇地、保持水槽蓄满，期间不能额外手动浇水或补槽。自动照料不消耗工具，不占首次人工浇水的进度奖励。雨不会直接加速作物生长。普通雨天成熟的作物期望产量提高 20%。有进行中的浇水委托且地里有存活、未成熟的作物时，在 **Tasks** 选择 **Record rain**，一个游戏日只记入一项合格委托，不要求连续。记录仅需网络费。
8. 成熟后回到地块选择 **Harvest**。镰刀初始耐久为 100，每收获或清理一块地扣 1 点，与产量无关。剩余 1 点时会提前提示本次操作将损坏镰刀。无镰刀时不能收获或清理，请前往 **Workshop** 首次免费领取，或按当前报价补购（默认 20 SEED）。因干旱或天气死亡的作物需用 **Clear plot** 清理，消耗同等耐久且没有产物。

## 运营调参与已开始的生产

- [农牧和道具参数](game/balance.mjs)按同一区块读取。每次刷新先核对链上版本。合约发布后修改参数不需要更换游戏客户端。
- 种子、空栏的新入栏与图鉴使用最新参数。已播种地块使用播种时的周期、产量、用水量、干旱期限与作物标签。同栏后续加入的同种动物沿用首只入栏时的照料条件、饥饿期限与水槽容量，最后一只离开后重置。投喂来访宠物使用这次抵达时锁定的食材、时间窗口和基础概率。
- 角色、房屋、农场和宠物可在[图鉴](game/live-traits.mjs)查看当前天赋。常规器具耐久、水壶与水桶的容量和加水费用、首次手浇加成、饲料与肥料效果按当前配置读取。耐久上限降到累计磨损以下时仍可使用最后一点。容量下调前存入的余水可以继续使用。
- [预报](game/forecast.mjs)按日期查询实际的产量倍率和死亡概率。天气设置从下一游戏日开始执行。井水按上次取水时的速度恢复，下次取水后改用新速率。
- [开拓](game/expansion.mjs)在交易中同时核对所需 SEED 和工具耐久。[玩家市场](game/market.mjs)核对挂单手续费率并预估成交收入，已经挂出的订单沿用原费率。
- 领取 [NPC 委托](game/errands.mjs)时合约复核当天的任务、所需数量和奖励。默认每个 UTC 日全服上限 65 SEED，每钱包上限 36 SEED。原料现货达到开池数量的 101% 时暂停该品种的新委托。接单锁定报酬与交付要求。交货只核销接单后的新收获或新加工产量。浇水按不同游戏日累计，可间断，每现实 UTC 日每钱包限领一次浇水奖励。
- 加工铺根据链上材料成本列出配方。成本为零的原料不出现在可合成列表。买种、买动物和合成会分别锁定总价或原料数量，报价变化时该交易回滚。

## 钱包确认

游戏按账户与链检查 [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792) 原子批量能力。已支持时，按报价精确授权及激活可合成一组。激活默认支付 1 枚 Base Sepolia 测试 USDC。页面核对价格、版本与支付币种，激活和首次装配均不发放 SEED。新一轮 Draw Genesis 直接调用一次合约，不要求钱包支持批量交易。旧版抽取、手动装备、领取剩余免费工具、授权并开拓，以及购买并播种等操作各自成组。升级智能账户由玩家决定，钱包仍可要求额外确认。

动物处理费仅授权给 `Wildlife`，额度不足时只请求该次处理费的精确金额。钱包支持时可将授权与清理合并确认。未支持时按依赖顺序逐笔执行。中断后先查原钱包，客户端按余额、授权和链上状态跳过已完成步骤。拒签不会自动切换到逐笔发送。涉及整套 ERC-1155 资产的操作权限会在确认前说明，玩家可以从市场撤回授权。

## 本地检查和构建

从仓库根目录运行以下命令。基础测试只用 Node.js。合约构建依赖见[合约工程](../../contracts/ver-004/)。

```sh
node --test frontend/ver-004/tests/*.test.mjs contracts/ver-004/admin/garden.test.mjs
node frontend/ver-004/game/world/build.mjs
cd contracts/ver-004
npm ci
npm run build
node admin/build.mjs ../../dist/ver-004-rc4
```

[构建脚本](../../contracts/ver-004/admin/build.mjs)读取 `deployments/84532/ver-004-rc4/` 中的部署记录。未取得该版本的部署记录时，使用干净的输出目录，生成后台和练习客户端。练习版只校验资源摘要，绝不读取旧钱包进度。游戏模式由构建决定，网址参数和连接失败均不能改变模式。正式构建时校验新 ABI 并自动写入部署记录、客户端数据的 SHA-256。场景重建默认使用仓库内共用的 Editor 场景引擎源码。游戏依赖同站根目录的 `editor/art/`、`toolbox/studio/`、`art/` 和 `public/`。把构建结果叠加到保留这些资源的 Pages 站点中。保留根目录游戏、运营台和部署记录。独立渲染测试需要可解析的 `@napi-rs/canvas`，在仓库根目录运行 `node frontend/ver-004/game/world/test.mjs tools/editor/art`。

<a id="editor"></a>
## 从 Editor 到公开游戏

[场景制作](https://kkaqua.github.io/Blockshire/editor/) → [Ver. 004 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review)

1. 在场景制作中选择场景、角色和房屋，保存本机项目。保留的旧项目可从文件菜单打开副本。Ver. 004 复用 Ver. 003 的场景项目编号、审阅格式和 Studio 图标路径，仅共享美术素材及本机编辑草稿。
2. 用同站点、同一浏览器的试玩页检查画面、移动和交互。它共享当前游戏代码，读取本机保存的场景和 Studio 定稿，无需连接钱包。切换页签可保留编辑现场，离开试玩时暂停农牧计时。选择抽卡或入场场景并保存，点击 **Genesis Draw** 可按选定的角色、房屋与农场演练拆包和装备，不占用库存。场景内的快速预览用于美术检查。
3. 核对差异，确认已试玩后导出 `BlockShire-Ver003-Scenes.json`。导出前重读草稿。差异摘要用于检测版本错配，并不验证审阅者的身份。新增图片和 Studio 定稿另行交付，缺少配套素材时停止导入。先复核素材与目录，运行 `node frontend/ver-004/tests/design-build.mjs --studio` 同步已复核的 Studio 内容，再基于新快照核对场景。
4. 在仓库根目录应用定稿，检查场景、图层、链接和版本差异。脚本同时更新游戏快照、Editor 种子和版本文件。菜单、HUD、交互代码等改动同样先在 Editor 试玩验证，定稿后一起构建。

```sh
node frontend/ver-004/tests/design-build.mjs --patch BlockShire-Ver003-Scenes.json
node frontend/ver-004/tests/design-build.mjs --check
node --test frontend/ver-004/tests/*.test.mjs
```

5. 复查资源版本和桌面、手机布局，按上方步骤构建。将 `tools/editor/`、`tools/toolbox/` 和当前客户端分别同步到同一站点的 `editor/`、`toolbox/` 与 `ver-004/`。保留旧版目录。用干净浏览器和有本机草稿的浏览器复测公开游戏，两者应使用相同定稿。

公开练习和钱包入口使用构建时固定的发布快照。只有 `play/editor.html` 使用独立的本地练习会话。玩家访问参数不能打开草稿读取或改变链上地址。部署确认后按[公开记录导入说明](../../contracts/ver-004/scripts/IMPORT.md)校验和绑定。本机练习数据不随部署迁移。
