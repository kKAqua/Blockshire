# Ver. 004 · 小屋布置、服装店与家具店

**本轮为候选版本，尚未部署新合约。** 公开试玩使用样品，不连接钱包。正式轮次的 80 款商品初始全部下架。下文是建议价，实际售价和剩余铸造量以各款链上挂牌为准。

[小木屋](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=0-0) · [别墅主卧](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=1-2) · [树屋卧室](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-3) · [服装店](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=tailor) · [家具店](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&plaza=1&spot=furnisher)

每栋创世住宅首次配发两件真实 Furniture NFT，小木屋、洋房、树屋分别获赠 #1001、#1017、#1033 的床，另配 C 款布帘衣柜 #1002。初始在卧室摆好并绑定。睡眠要求该房卧室有床，移走最后一张床会唤醒角色。衣柜收纳后需重新摆出方可换装。

## 为什么建议这样定价

[Genesis 13 的新手规则](README.md#grant)规定，激活和首次装配后余额为 0 SEED。按开池库存、晴天、及时照料和 1% 交易税估算，卖出首茬小麦、甘蔗或土豆分别到手 15.80、24.59 或 34.43 SEED。市场与产量都会变化。

| 类别 | 建议单价（SEED） | 对玩家的意义 |
| --- | ---: | --- |
| 小摆件、低价家具 | 4–12 | 20 款在 12 以内，按平原首茬示例可以选一件 |
| 基础家具 | 16–36 | 一张边几、一支蜡烛和一摞书合计 24，可分次买齐 |
| 大件或主题家具 | 48–120 | 增购一个布帘衣柜需 72，四柱帐床 120，都是可选外观 |
| 头饰 | 12、24、48 | 低价款和精致款分开，买一件即可改变角色外观 |
| 衣物 | 36、72、144 | 三档整套造型。最贵的一件也低于第二块田的开垦费 |

**把经营资金和装饰预算分开。** 新手可先留 55 SEED 买水壶、镰刀和高地土豆种子。准备开第二块田时，预留开垦费 250 后合计需留 305，另核对锄头耐久。余额为 320 时，再买一顶 12 SEED 的花冠仍有 308。若直接买 144 SEED 的长袍，余额只有 176，开田需要延后。

[委托预算](README.md)按现实 UTC 日限额结算，默认单钱包最多 36、全服合计最多 65 SEED。未到期订单会占用预算。即使 13 位创世玩家平摊全部额度，平均也只有 5 SEED。36 只能作价格参照，不能据此推算保底日收入或购齐天数。酒馆盛宴开池价约 36.41，开第一个牧栏再领养一只鸡共需 165。两家新店的消费不提供属性或产出加成，不改变这些支出。

## 九间室内的原图盘点

点击房间名进入 Editor。每行同时链接保留的原图和清空后的底图。表中最后一列是可用来重组相似场景的**家具款号**，对应的 ERC-1155 编号为款号加 1000。同款家具可搭配不同房型。表中列出可替代的款式，部分小物合绘或暂缺，不代表原画中的每一个物件都已单独发行。

| 房屋、楼层与房间 | 从原画移出的家具与装饰 | 可用款号 |
| --- | --- | --- |
| 小木屋 1F · [起居室](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=0-0) Hearth Room · [原图](../../tools/editor/art/estate/hearth-room.webp) / [空房](../../frontend/ver-004/game/interiors/hearth-room.webp) | 红帘床、床头箱、靴、毛线篮、工作台、桶、两张地毯、茶桌与凳、料理台、水槽、铁炉、绿植、彩旗、时钟和画。柴堆与零散工具没有独立款。 | 1–16、30、31、49、54、56、59、62 |
| 别墅 1F · [大厅](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=1-0) Grand Hall · [原图](../../tools/editor/art/estate/great-room.webp) / [空房](../../frontend/ver-004/game/interiors/great-room.webp) | 座椅、琴、茶几、脚凳、餐桌与椅凳、地毯、书柜、桶花、三角旗、挂旗和钟。壁炉工具没有独立款。 | 8、11、20–26、28–30、32、49、53、60、62 |
| 别墅 1F · [厨房](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=1-1) Harvest Kitchen · [原图](../../tools/editor/art/estate/harvest-kitchen.webp) / [空房](../../frontend/ver-004/game/interiors/harvest-kitchen.webp) | 水槽、橱柜、铁炉、面包炉、操作台、餐桌椅、壁钟、香草、地毯、篮子与桶。烟筒、锅罐和麻袋等小件归入组合造型或暂缺。 | 5、6、10–12、15、23、24、26、30、39、50、51、59 |
| 别墅 2F · [主卧](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=1-2) Canopy Suite · [原图](../../tools/editor/art/estate/canopy-suite.webp) / [空房](../../frontend/ver-004/game/interiors/canopy-suite.webp) | 四柱帐床、双门柜、书架、床尾箱、床头柜、储物柜、书桌凳、双人茶座、地毯、挂旗、壁钟和鲜花。原窗帘没有独立款。 | 2、3、8、9、17–22、25、27、29、30、32、46、50、53、56 |
| 树屋 1F · [树根厅](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-0) Root Hall · [原图](../../tools/editor/art/estate/root-hall.webp) / [空房](../../frontend/ver-004/game/interiors/root-hall.webp) | 鞋凳、琴、书架、窗边长椅、茶桌凳、地毯、桶、箱和苹果篮。鞋凳可用长凳替代。 | 8、9、11、20、26–28、34、41、43、44、53、59 |
| 树屋 2F · [炼金室](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-1) Alchemy Study · [原图](../../tools/editor/art/estate/alchemy-study.webp) / [空房](../../frontend/ver-004/game/interiors/alchemy-study.webp) | 蒸馏台、药柜、香草架、书架、写字桌凳、桶、箱、绿植、药瓶和地毯。部分药瓶合在药箱或药柜里。 | 9、11、15、16、19、20、27、35、36、43、47、52、56、58 |
| 树屋 2F · [花房](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-2) Garden Loft · [原图](../../tools/editor/art/estate/garden-loft.webp) / [空房](../../frontend/ver-004/game/interiors/garden-loft.webp) | 吊篮、独立盆栽、园艺台、花架、育苗盘、浇水壶和八边形地毯。部分园艺工具随工作台绘制，地毯用苔藓圆毯替代。 | 16、32、40、41、45、46、51、52、55、63、64 |
| 树屋 3F · [卧室](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-3) Bough Bedroom · [原图](../../tools/editor/art/estate/bough-bedroom.webp) / [空房](../../frontend/ver-004/game/interiors/bough-bedroom.webp) | 木床、床头柜、阅读椅、脚凳、星仪桌、书柜、茶桌凳、斗柜、地毯、挂旗、挂画、花、木箱和毛线篮。 | 2、3、8、9、13、20–22、27、29、31、33、38、43、46、48、50、57 |
| 树屋 3F · [观星室](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004&interior=2-4) Observatory · [原图](../../tools/editor/art/estate/observatory.webp) / [空房](../../frontend/ver-004/game/interiors/observatory.webp) | 望远镜、行星仪、星球仪、星图桌凳、书架、月相串饰、星旗、卷轴、水晶和星座毯。两种仪器可用同一款浑天仪，卷轴未单列。 | 9、20、29、37、38、42、48、56–58、61 |

## 在 NFT Studio 检查家具

在 [Shop Studio → Furniture](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1001) 按名称或 ERC-1155 编号（1001–1064）查找款式。四张缩略图对应 0°、90°、180° 和 270°。点击缩略图放大，点击大图或按 R 顺转 90°。点击名称两侧的按钮或按键盘左右方向键，可以保持当前角度逐款比较。

复制当前网址可以分享具体的款号和角度，例如 [#1002 的 180° 视图](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1002&turn=2)。**Export sprite** 只导出当前角度的透明 PNG。浏览和导出不修改室内布局、库存或挂牌。

## 布置操作

在房间点 **Decorate**，镜头用半秒从人物拉远，家具册从左侧滑进来。直接在当前房间布置，原有角色、灯火和纯黑背景都保留。可以按分类、关键词或商品编号查找，卡片标出占地和可用数量。窄窗口使用左侧双列家具册。可用宽度不足 520 像素时，家具册从左侧滑入屏幕下半部，留出完整的房间宽度。开启系统减弱动态效果时，镜头直接切换。

- 点一件家具，在房内移动鼠标预览，点击落位。也可从家具册拖入。触屏先点卡片再点位置。青绿色表示可以尝试落位，红色和文字提示说明限制。落位时检查通往各入口的路线。
- 点已摆放的物品，拖动更改位置，按 **Rotate** 或 R 转动 90°。每件有四个方向，地毯在地面平面内旋转。非对称家具转向后重新计算占地，墙饰沿后墙吸附。小摆件可以放在空桌面或搁板上，移动或旋转桌子时会一起移动。
- **Store** 收纳，**Undo** 撤销，**Redo** 重做，**Grid** 开关格线。**Clear room** 只清当前房间。卧室的 **Restore basics** 恢复一床一柜。点 **Save & exit** 保存，点 **Cancel** 放弃本次修改，没有改动时点 **Done**。镜头回到原人物视角。试玩布局仅对本次会话有效，钱包模式需要确认交易。
- 链上布局依旧使用每件 32 位的记录。原始列 0–767 继续按旧位置和方向读取，800–991 表示新网格位置，行的高位与原朝向位合并表示四向。合约校验归属、占用量和编码，画面内的通道、遮挡和支撑由客户端处理。新格式须配套新版合约。

### 家具制作与校验

[模型定义与渲染脚本](../../scripts/furniture/)将一格定义为 16 × 16 个模型单位。地面的两条正轴分别向右下和左下投影，每格沿轴移动 16 像素、下降 8 像素。物件在自身坐标内旋转，四个方向共用同一套底座和高度。正面图和其余三个方向的裁切区域均保留底部锚点。

安装 sharp 后，从仓库根目录运行 `node scripts/furniture/bake.mjs 1 17 33` 可在系统临时目录的 bs-vox 下查看三款床的四向图。去掉编号即可重新生成全部图集。提交前运行 `node --test frontend/ver-004/tests/modular-rooms.test.mjs frontend/ver-004/tests/live-room.test.mjs` 校验投影、家具落点、桌面摆件与镜头。

## 玩家如何布置与转移

- 房屋、家具和角色分别记录。房间读取完整房屋 NFT 编号，包含款式与序号。同一钱包里的两栋同款小屋各有自己的布局。访客可以查看，只有房屋持有人能保存。
- [房间底图和通道](../../frontend/ver-004/game/room-plans.mjs)保留承重梁、地板、门窗、柱子、楼梯、楼梯跑毯和固定光源。小木屋与别墅大厅保留石砌壁炉，树屋保留树干、枝叶和夜光蘑菇，花房保留边缘花圃，观星室保留星空弧窗。
- [家具图层](../../frontend/ver-004/game/furniture.mjs)独立记录房间、位置和朝向。场景按 768 × 512 坐标定位，摆件以底边中心对齐。地毯、挂件和小摆件不阻挡通行。立式家具按底座占地和纵深排序。玩家移动衣柜后，换装入口跟随柜体。
- 初始家具和商店家具规则相同。可保存空房，恢复基础布局仅使用可用库存。布置时选中一件家具，选择 Bind 或 Unbind。Save layout 一次保存全屋，若版本变化则重新读取。
- 所有摆放件均占用一份余额，同款可分别绑定。解除绑定后仍可使用，收纳后才可单独转出。装修或绑定变化使旧挂单失效。交易前可预览交割后的布局。绑定件按房间、位置和朝向随房交割，未绑定件留在卖方并释放占用。
- [服饰绑定](README.md#wardrobe)独立于房屋。角色转移时，随角色绑定的衣物、头饰一起转移，未绑定的留在原钱包。发型、发色和瞳色沿用原有可编辑属性，种族特征保持锁定。

## 管理员上架与玩家铸造

1. 在 [NFT Studio](https://kkaqua.github.io/Blockshire/toolbox/studio/?studio=shops&item=1002) 核对定稿外观、编号与建议价。新款先加入已发布目录和素材包，再按编号上架。复用已发行编号会影响原持有人的展示。
2. 在 [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?goods=1002#wardrobe) 设置单价、累计可售件数和是否上架。Editor 可使用同浏览器保存的预览设置，无预览设置时显示样品。预览不产生链上订单或余额。
3. 在已验证的新轮次，由 Genesis 管理员提交上架交易。下架再上架沿用已售数量，额度不能低于已售数。销售上限只统计付费铸造，角色初始装备和管理员另行赠送不占用此额度。
4. 已激活的玩家点击广场南侧的店铺，确认款式和单价。授权不足时先授权本次金额，再购买一件。成交时全额 SEED 进入游戏金库并铸造一件 ERC-1155。价格变化、售罄、下架或收件失败都会使购买回滚。此前单独确认的代币授权仍可能保留。
5. 两店分别使用 [Apparel](../../contracts/ver-004/src/Apparel.sol) 和 [Furniture](../../contracts/ver-004/src/Furniture.sol) 的专属发行入口，不消耗官方物资库存或许愿奖品。购买时不另收商品池交易税或玩家市场手续费。货款进入[常规日结](README.md#vault)，按既有规则回流。家具与服饰未加入许愿抽取或官方回购。

## 服装店逐款建议价

[定价表来源](../../frontend/ver-004/game/boutique-catalog.mjs) · [角色像素组件](../../tools/toolbox/studio/wardrobe-catalog.mjs)

| ERC-1155 编号 | 分类 | 名称 | Studio 名称 | SEED |
| ---: | --- | --- | --- | ---: |
| 1 | 衣物 | 女仆裙 | Maid Dress | 36 |
| 2 | 衣物 | 背带裤 | Overalls | 36 |
| 3 | 衣物 | 农夫装 | Farmer | 36 |
| 4 | 衣物 | 精灵裙 | Fairy Dress | 72 |
| 5 | 衣物 | 华贵长袍 | Grand Robe | 144 |
| 6 | 衣物 | 龙鳞甲 | Dragonscale Armor | 144 |
| 7 | 衣物 | 月光丝衣 | Moon Silk | 144 |
| 8 | 衣物 | 高领斗篷 | High Collar Cloak | 72 |
| 9 | 衣物 | 贝壳泳装 | Shell Bikini | 72 |
| 10 | 衣物 | 绿叶裙 | Leaf Dress | 72 |
| 11 | 衣物 | 雪地长袍 | Snow Robe | 72 |
| 101 | 头饰 | 金蛋壳 | Golden Eggshell | 24 |
| 102 | 头饰 | 雪花 | Snowflake | 12 |
| 103 | 头饰 | 新月 | Crescent | 24 |
| 104 | 头饰 | 光环 | Halo | 48 |
| 105 | 头饰 | 花冠 | Flower Crown | 12 |

## 家具店逐款建议价

点击名称可查看独立透明素材。四组按设计来源归类，摆放时不限定房型。款号 63 的浇水壶是摆件，不能给作物浇水。款号 2 的付费版用于增加可独立持有的衣柜，基础衣柜仍然免费。

### 小木屋与日用家具

| 款号 | ERC-1155 编号 | 名称与素材 | Studio 名称 | 类型 | SEED |
| ---: | ---: | --- | --- | --- | ---: |
| 1 | 1001 | [炉边木床](../../frontend/ver-004/game/furniture-items/1001.png) | Hearth bed | 床 | 96 |
| 2 | 1002 | [布帘衣柜（C 款）](../../frontend/ver-004/game/furniture-items/1002.png) | Curtain wardrobe | 衣柜 | 72 |
| 3 | 1003 | [烛光床头柜](../../frontend/ver-004/game/furniture-items/1003.png) | Candle nightstand | 落地 | 24 |
| 4 | 1004 | [芽苗圆毯](../../frontend/ver-004/game/furniture-items/1004.png) | Sprout medallion | 地毯 | 36 |
| 5 | 1005 | [丰收水槽](../../frontend/ver-004/game/furniture-items/1005.png) | Harvest sink | 落地 | 72 |
| 6 | 1006 | [煮茶铁炉](../../frontend/ver-004/game/furniture-items/1006.png) | Kettle stove | 落地 | 48 |
| 7 | 1007 | [木匠工作台](../../frontend/ver-004/game/furniture-items/1007.png) | Joiner’s bench | 落地 | 60 |
| 8 | 1008 | [茶桌](../../frontend/ver-004/game/furniture-items/1008.png) | Tea table | 落地 | 36 |
| 9 | 1009 | [橡木矮凳](../../frontend/ver-004/game/furniture-items/1009.png) | Oak stool | 落地 | 12 |
| 10 | 1010 | [绯红地毯](../../frontend/ver-004/game/furniture-items/1010.png) | Crimson rug | 地毯 | 24 |
| 11 | 1011 | [橡木桶](../../frontend/ver-004/game/furniture-items/1011.png) | Oak barrel | 落地 | 12 |
| 12 | 1012 | [胡萝卜篮](../../frontend/ver-004/game/furniture-items/1012.png) | Carrot basket | 落地 | 8 |
| 13 | 1013 | [毛线篮](../../frontend/ver-004/game/furniture-items/1013.png) | Knitting basket | 落地 | 8 |
| 14 | 1014 | [短靴](../../frontend/ver-004/game/furniture-items/1014.png) | Market boots | 落地 | 4 |
| 15 | 1015 | [晾晒香草](../../frontend/ver-004/game/furniture-items/1015.png) | Drying herbs | 挂件 | 16 |
| 16 | 1016 | [琴叶榕](../../frontend/ver-004/game/furniture-items/1016.png) | Fiddle leaf | 落地 | 12 |

### 别墅与餐厅家具

| 款号 | ERC-1155 编号 | 名称与素材 | Studio 名称 | 类型 | SEED |
| ---: | ---: | --- | --- | --- | ---: |
| 17 | 1017 | [四柱帐床](../../frontend/ver-004/game/furniture-items/1017.png) | Royal canopy | 床 | 120 |
| 18 | 1018 | [金芽双门柜](../../frontend/ver-004/game/furniture-items/1018.png) | Golden bud wardrobe | 衣柜 | 96 |
| 19 | 1019 | [写字桌](../../frontend/ver-004/game/furniture-items/1019.png) | Writing desk | 落地 | 60 |
| 20 | 1020 | [常春藤书架](../../frontend/ver-004/game/furniture-items/1020.png) | Ivy bookcase | 落地 | 60 |
| 21 | 1021 | [玫瑰扶手椅](../../frontend/ver-004/game/furniture-items/1021.png) | Rose armchair | 落地 | 36 |
| 22 | 1022 | [丝绒脚凳](../../frontend/ver-004/game/furniture-items/1022.png) | Velvet footstool | 落地 | 12 |
| 23 | 1023 | [餐椅](../../frontend/ver-004/game/furniture-items/1023.png) | Dining chair | 落地 | 16 |
| 24 | 1024 | [餐桌](../../frontend/ver-004/game/furniture-items/1024.png) | Dining table | 落地 | 48 |
| 25 | 1025 | [翡翠地毯](../../frontend/ver-004/game/furniture-items/1025.png) | Emerald carpet | 地毯 | 48 |
| 26 | 1026 | [长餐凳](../../frontend/ver-004/game/furniture-items/1026.png) | Dining bench | 落地 | 20 |
| 27 | 1027 | [黄铜包边箱](../../frontend/ver-004/game/furniture-items/1027.png) | Brassbound chest | 落地 | 24 |
| 28 | 1028 | [鲁特琴](../../frontend/ver-004/game/furniture-items/1028.png) | Lute | 落地 | 24 |
| 29 | 1029 | [家徽挂旗](../../frontend/ver-004/game/furniture-items/1029.png) | House standard | 挂件 | 16 |
| 30 | 1030 | [摆钟](../../frontend/ver-004/game/furniture-items/1030.png) | Pendulum clock | 挂件 | 24 |
| 31 | 1031 | [山谷挂画](../../frontend/ver-004/game/furniture-items/1031.png) | Valley painting | 挂件 | 12 |
| 32 | 1032 | [绣球花箱](../../frontend/ver-004/game/furniture-items/1032.png) | Hydrangea box | 落地 | 16 |

### 树屋与主题家具

| 款号 | ERC-1155 编号 | 名称与素材 | Studio 名称 | 类型 | SEED |
| ---: | ---: | --- | --- | --- | ---: |
| 33 | 1033 | [森林木床](../../frontend/ver-004/game/furniture-items/1033.png) | Forest bed | 床 | 96 |
| 34 | 1034 | [窗边长椅](../../frontend/ver-004/game/furniture-items/1034.png) | Window seat | 落地 | 36 |
| 35 | 1035 | [炼金工作台](../../frontend/ver-004/game/furniture-items/1035.png) | Alchemist’s bench | 落地 | 96 |
| 36 | 1036 | [草药柜](../../frontend/ver-004/game/furniture-items/1036.png) | Apothecary | 落地 | 60 |
| 37 | 1037 | [黄铜望远镜](../../frontend/ver-004/game/furniture-items/1037.png) | Brass telescope | 落地 | 72 |
| 38 | 1038 | [星图桌](../../frontend/ver-004/game/furniture-items/1038.png) | Stargazer’s desk | 落地 | 96 |
| 39 | 1039 | [面包炉](../../frontend/ver-004/game/furniture-items/1039.png) | Bread oven | 落地 | 72 |
| 40 | 1040 | [园艺工作台](../../frontend/ver-004/game/furniture-items/1040.png) | Potting bench | 落地 | 48 |
| 41 | 1041 | [苔藓圆毯](../../frontend/ver-004/game/furniture-items/1041.png) | Moss circle | 地毯 | 36 |
| 42 | 1042 | [星座地毯](../../frontend/ver-004/game/furniture-items/1042.png) | Constellation rug | 地毯 | 60 |
| 43 | 1043 | [紫色长毯](../../frontend/ver-004/game/furniture-items/1043.png) | Violet runner | 地毯 | 24 |
| 44 | 1044 | [琥珀壁灯](../../frontend/ver-004/game/furniture-items/1044.png) | Amber lantern | 挂件 | 16 |
| 45 | 1045 | [垂吊花篮](../../frontend/ver-004/game/furniture-items/1045.png) | Hanging blooms | 挂件 | 12 |
| 46 | 1046 | [薰衣草花瓶](../../frontend/ver-004/game/furniture-items/1046.png) | Lavender vase | 落地 | 12 |
| 47 | 1047 | [药水箱](../../frontend/ver-004/game/furniture-items/1047.png) | Potion crate | 落地 | 24 |
| 48 | 1048 | [星空柜](../../frontend/ver-004/game/furniture-items/1048.png) | Sky cabinet | 落地 | 72 |

### 桌柜、壁饰与小摆件

| 款号 | ERC-1155 编号 | 名称与素材 | Studio 名称 | 类型 | SEED |
| ---: | ---: | --- | --- | --- | ---: |
| 49 | 1049 | [边几](../../frontend/ver-004/game/furniture-items/1049.png) | End table | 可放摆件 | 12 |
| 50 | 1050 | [矮边柜](../../frontend/ver-004/game/furniture-items/1050.png) | Low sideboard | 可放摆件 | 24 |
| 51 | 1051 | [橡木长桌](../../frontend/ver-004/game/furniture-items/1051.png) | Oak worktable | 可放摆件 | 36 |
| 52 | 1052 | [墙面搁板](../../frontend/ver-004/game/furniture-items/1052.png) | Wall shelf | 墙面搁板 | 12 |
| 53 | 1053 | [瓷器茶具](../../frontend/ver-004/game/furniture-items/1053.png) | Porcelain set | 小摆件 | 12 |
| 54 | 1054 | [蜡烛](../../frontend/ver-004/game/furniture-items/1054.png) | Candle | 小摆件 | 4 |
| 55 | 1055 | [草甸花壶](../../frontend/ver-004/game/furniture-items/1055.png) | Meadow jug | 小摆件 | 12 |
| 56 | 1056 | [一摞书](../../frontend/ver-004/game/furniture-items/1056.png) | Stack of books | 小摆件 | 8 |
| 57 | 1057 | [浑天仪](../../frontend/ver-004/game/furniture-items/1057.png) | Armillary sphere | 小摆件 | 24 |
| 58 | 1058 | [紫水晶](../../frontend/ver-004/game/furniture-items/1058.png) | Amethyst | 小摆件 | 16 |
| 59 | 1059 | [果篮](../../frontend/ver-004/game/furniture-items/1059.png) | Orchard basket | 小摆件 | 8 |
| 60 | 1060 | [枝形烛台](../../frontend/ver-004/game/furniture-items/1060.png) | Candelabrum | 小摆件 | 16 |
| 61 | 1061 | [月相串饰](../../frontend/ver-004/game/furniture-items/1061.png) | Moon garland | 挂件 | 16 |
| 62 | 1062 | [节庆彩旗](../../frontend/ver-004/game/furniture-items/1062.png) | Festival flags | 挂件 | 8 |
| 63 | 1063 | [浇水壶摆件](../../frontend/ver-004/game/furniture-items/1063.png) | Watering can | 小摆件 | 8 |
| 64 | 1064 | [幼苗盆栽](../../frontend/ver-004/game/furniture-items/1064.png) | Seedling | 小摆件 | 4 |

## 发布前核对

- [房间通道测试](../../frontend/ver-004/tests/room-plans.test.mjs)检查九间空房的出生点、门槛与楼梯落点是否可达。
- [商店客户端测试](../../frontend/ver-004/tests/boutiques.test.mjs)检查两处店面、钱包授权、报价变动、预览库存和布置参数。
- [合约测试](../../contracts/ver-004/test/economy/Decor.t.sol)覆盖权限、收款、售罄、接收失败回滚、三种卧室、64 件上限、跨房占用和转让后的释放。
- [新轮次验收](../../contracts/ver-004/ROUNDS.md)核对角色合集、许愿池、装扮合约和运行代码。已部署的旧版合约不会因更新网页而新增功能。
