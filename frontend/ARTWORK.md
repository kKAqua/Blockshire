# BlockShire · Ver. 002 家园素材库 · Homestead art

**2026-12-19** · [实景 / Exteriors](#exteriors) · [牧场 / Ranches](#ranches) · [室内 / Rooms](#rooms) · [卡面 / Portraits](#portraits) · [人物 / Characters](#characters) · [清单 / Manifest](../nft/ver-002/manifest.json)

[中文白皮书 §9](../docs/MECHANICS.zh-CN.md#s09) · [English white paper §9](../docs/MECHANICS.en.md#s09) · [家园初版源码 / Original homestead source](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web) · [v1 素材库 / Original art](web/art/README.md)

## NFT 元数据 · NFT metadata

[六个系列的 JSON 与 BaseURI 说明](../nft/ver-002/) · [Index](../nft/ver-002/index.json) · [生产物资 / Farm](../nft/ver-002/metadata/Farm/) · [道具 / Items](../nft/ver-002/metadata/Items/) · [Aqua](../nft/ver-002/metadata/GenesisCharacters/0.json) · [大地幼龙 / Gaia Dragon](../nft/ver-002/metadata/Wildlife/1/5.json)

下方的 1000–1002、2000–2002 是试玩素材键。新合约中，房屋和农场分别使用 #0–2。卡面图片沿用原路径。NFT 元数据和试玩布局清单分开维护，游戏按合约中的属性结算。

Preview art keys 1000–1002 and 2000–2002 map to #0–2 in Houses and Farms respectively. The 92 display files are separate from the preview layout manifest. On-chain traits determine gameplay.

<a id="exteriors"></a>

## 三座农场，九种外景 · Nine farm views

横向看同一栋房子在三地的变化，纵向比较同一地貌上的房型。画面均由试玩版渲染，人物为 Flora（9）。点击图片查看实景，点击下方原图查看美术底稿。

Read across to follow one home through the three regions, or down to compare buildings on the same farm. Each frame shows Flora (9) in the preview renderer. Select an image for the farm view or **Source** for the underlying scene.

| 2000 · 翠绿平原<br>Emerald Plains | 2001 · 阳光海岸<br>Sunshore Coast | 2002 · 霜雪高地<br>Frostpeak Highlands |
| --- | --- | --- |
| [![Wooden Cottage · Emerald Plains](preview/1000-2000.webp)](preview/1000-2000.webp)<br>**1000 小木屋** · [原图 / Source](web/art/estate/cabin-plains.webp) | [![Wooden Cottage · Sunshore Coast](preview/1000-2001.webp)](preview/1000-2001.webp)<br>**1000 小木屋** · [原图 / Source](web/art/estate/cabin-coast.webp) | [![Wooden Cottage · Frostpeak Highlands](preview/1000-2002.webp)](preview/1000-2002.webp)<br>**1000 小木屋** · [原图 / Source](web/art/estate/cabin-highlands.webp) |
| [![Country Manor · Emerald Plains](preview/1001-2000.webp)](preview/1001-2000.webp)<br>**1001 洋房** · [原图 / Source](web/art/estate/hall-plains.webp) | [![Country Manor · Sunshore Coast](preview/1001-2001.webp)](preview/1001-2001.webp)<br>**1001 洋房** · [原图 / Source](web/art/estate/hall-coast.webp) | [![Country Manor · Frostpeak Highlands](preview/1001-2002.webp)](preview/1001-2002.webp)<br>**1001 洋房** · [原图 / Source](web/art/estate/hall-highlands.webp) |
| [![Mystic Treehouse · Emerald Plains](preview/1002-2000.webp)](preview/1002-2000.webp)<br>**1002 神秘树屋** · [原图 / Source](web/art/estate/tree-plains.webp) | [![Mystic Treehouse · Sunshore Coast](preview/1002-2001.webp)](preview/1002-2001.webp)<br>**1002 神秘树屋** · [原图 / Source](web/art/estate/tree-coast.webp) | [![Mystic Treehouse · Frostpeak Highlands](preview/1002-2002.webp)](preview/1002-2002.webp)<br>**1002 神秘树屋** · [原图 / Source](web/art/estate/tree-highlands.webp) |

石板路属于地形。运行时，游戏根据地形底图校准房屋和入口，再绘制人物、田块与天气。  
The stone path belongs to the terrain. The game aligns each building and entrance with the ground, then draws the character, plots and weather.

[翠绿平原 / Plains](web/art/estate/plains.webp) · [阳光海岸 / Coast](web/art/estate/coast.webp) · [霜雪高地 / Highlands](web/art/estate/highlands.webp) · [场景定位 / Alignment](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/architecture.mjs)

<a id="ranches"></a>

## 河边小门与牧场 · Riverside gates and ranches

上排是从牧场返回时看到的农场入口，下排是穿过小门后抵达的牧场。点击图片查看大图。换房不改变入口，换农场才会改变目的地。

The top row shows each gate from the farm side on the return trip. Below it is the ranch reached through that gate. Select a view to enlarge it. The farm determines the destination for all three houses.

| 2000 · 翠绿平原<br>Emerald Plains | 2001 · 阳光海岸<br>Sunshore Coast | 2002 · 霜雪高地<br>Frostpeak Highlands |
|---|---|---|
| [![Emerald Plains riverside gate](preview/gate-2000.webp)](preview/gate-2000.webp)<br>[农场底图 / Farm background](web/art/estate/plains.webp) | [![Sunshore Coast riverside gate](preview/gate-2001.webp)](preview/gate-2001.webp)<br>[农场底图 / Farm background](web/art/estate/coast.webp) | [![Frostpeak Highlands riverside gate](preview/gate-2002.webp)](preview/gate-2002.webp)<br>[农场底图 / Farm background](web/art/estate/highlands.webp) |
| [![Windmill Ranch](preview/ranch-2000.webp)](preview/ranch-2000.webp)<br>**风车牧场 · Windmill Ranch**<br>[牧场底图 / Ranch background](web/art/estate/ranch-windmill.webp) | [![Palm Breeze Ranch](preview/ranch-2001.webp)](preview/ranch-2001.webp)<br>**椰风牧场 · Palm Breeze Ranch**<br>[牧场底图 / Ranch background](web/art/estate/ranch-palm.webp) | [![Snowpine Ranch](preview/ranch-2002.webp)](preview/ranch-2002.webp)<br>**雪松牧场 · Snowpine Ranch**<br>[牧场底图 / Ranch background](web/art/estate/ranch-snowpine.webp) |

小门和沿河小路画在农场底图里。水井由游戏绘制在房屋右侧，人物与动物也由游戏单独绘制。牧场底图可直接查看围栏、南侧出口与水岸的相对位置。

The farm background includes the open gate and the path into the woods. The game draws the well to the right of the house and adds the character and animals separately. The ranch backgrounds show how the pens, south exit and waterline fit together.

[往返路线](../docs/MECHANICS.zh-CN.md#ranch-gate) · [围栏规则](../docs/MECHANICS.zh-CN.md#s15) · [Route](../docs/MECHANICS.en.md#ranch-gate) · [Pen rules](../docs/MECHANICS.en.md#s15)

<a id="rooms"></a>

## 九个房间 · Nine interiors

**正门入口 · Front doors**

| 1000 · 小木屋 | 1001 · 洋房 | 1002 · 神秘树屋 |
| --- | --- | --- |
| [![Hearth Room](web/art/estate/hearth-room.webp)](web/art/estate/hearth-room.webp)<br>1000 · 1F · 壁炉起居室<br>**Hearth Room** | [![Grand Hall](web/art/estate/great-room.webp)](web/art/estate/great-room.webp)<br>1001 · 1F · 一楼大厅<br>**Grand Hall** | [![Root Hall](web/art/estate/root-hall.webp)](web/art/estate/root-hall.webp)<br>1002 · 1F · 树根大厅<br>**Root Hall** |

**其他房间 · Connecting rooms**

| 1001 · 洋房 | 1002 · 神秘树屋 | 1002 · 神秘树屋 |
| --- | --- | --- |
| [![Harvest Kitchen](web/art/estate/harvest-kitchen.webp)](web/art/estate/harvest-kitchen.webp)<br>1001 · 1F · 丰收厨房<br>**Harvest Kitchen** | [![Alchemy Study](web/art/estate/alchemy-study.webp)](web/art/estate/alchemy-study.webp)<br>1002 · 2F · 炼金书房<br>**Alchemy Study** | [![Garden Loft](web/art/estate/garden-loft.webp)](web/art/estate/garden-loft.webp)<br>1002 · 2F · 空中花园<br>**Garden Loft** |
| [![Canopy Suite](web/art/estate/canopy-suite.webp)](web/art/estate/canopy-suite.webp)<br>1001 · 2F · 树冠套房<br>**Canopy Suite** | [![Bough Bedroom](web/art/estate/bough-bedroom.webp)](web/art/estate/bough-bedroom.webp)<br>1002 · 3F · 树梢卧室<br>**Bough Bedroom** | [![Observatory](web/art/estate/observatory.webp)](web/art/estate/observatory.webp)<br>1002 · 3F · 观星室<br>**Observatory** |

| 房屋 · House | 路线 · Connections |
|---|---|
| 1000 · Wooden Cottage | Farm ↔ Hearth Room |
| 1001 · Country Manor | Harvest Kitchen ↔ Grand Hall ↔ Canopy Suite |
| 1002 · Mystic Treehouse | Root Hall ↔ Alchemy Study ↔ Garden Loft ↔ Bough Bedroom ↔ Observatory |

洋房从大厅上楼。树屋另有一条外部通道，从农场沿树根木阶直达二楼炼金书房。[查看各房间的门和楼梯](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/rooms.mjs)。  
The manor stairs start in the Grand Hall. The treehouse has a second entrance. Wooden steps along the root connect the farm directly to the Alchemy Study on 2F. [Doors and stairs](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/rooms.mjs).

<a id="portraits"></a>

## 房屋与农场卡面 · House and farm portraits

卡册和农场图鉴按 ID 共用下列六张展示图。房屋卡决定游戏中的建筑，农场卡决定地貌。图中示例不改变资产归属或 Ver. 001 的元数据。  
The album and farm gallery use these six portraits by ID. The house card selects the building and the farm card selects the terrain. The illustrations leave ownership and Ver. 001 metadata unchanged.

| 1000 · 小木屋<br>Wooden Cottage | 1001 · 洋房<br>Country Manor | 1002 · 神秘树屋<br>Mystic Treehouse |
| --- | --- | --- |
| [![Wooden Cottage](../nft/ver-002/estate/1000.webp)](../nft/ver-002/estate/1000.webp) | [![Country Manor](../nft/ver-002/estate/1001.webp)](../nft/ver-002/estate/1001.webp) | [![Mystic Treehouse](../nft/ver-002/estate/1002.webp)](../nft/ver-002/estate/1002.webp) |

| 2000 · 翠绿平原<br>Emerald Plains | 2001 · 阳光海岸<br>Sunshore Coast | 2002 · 霜雪高地<br>Frostpeak Highlands |
| --- | --- | --- |
| [![Emerald Plains](../nft/ver-002/estate/2000.webp)](../nft/ver-002/estate/2000.webp) | [![Sunshore Coast](../nft/ver-002/estate/2001.webp)](../nft/ver-002/estate/2001.webp) | [![Frostpeak Highlands](../nft/ver-002/estate/2002.webp)](../nft/ver-002/estate/2002.webp) |

<a id="characters"></a>

## 创世人物 · Genesis characters

[13 位角色定稿 · Genesis gallery](../nft/ver-002/characters/genesis/) · [四向对照 · Four directions](../nft/ver-002/characters/genesis/Genesis-Views.png) · [组件库 · Component library](../nft/ver-002/characters/genesis/Genesis-Components-v29.zip)

点击名字查看定稿卡面。每个方向使用该角色动作图中的第一帧待机图。  
Select a name for the portrait. Each direction shows its first idle frame.

| ID | 角色 · Character | 正面 · Front | 右侧 · Right | 背面 · Back | 左侧 · Left | 动作 · Motion |
|---|---|---|---|---|---|---|
| 0 | [Aqua](../nft/ver-002/characters/genesis/00-aqua.png) | [![Aqua front](../nft/ver-002/characters/aqua/front.png)](../nft/ver-002/characters/aqua/front.png) | [![Aqua side](../nft/ver-002/characters/aqua/side.png)](../nft/ver-002/characters/aqua/side.png) | [![Aqua back](../nft/ver-002/characters/aqua/back.png)](../nft/ver-002/characters/aqua/back.png) | [![Aqua left](../nft/ver-002/characters/aqua/left.png)](../nft/ver-002/characters/aqua/left.png) | [Sheet](../nft/ver-002/characters/aqua/0-sheet.png) · [JSON](../nft/ver-002/characters/aqua/0-motion.json) |
| 1 | [Elowen](../nft/ver-002/characters/genesis/01-elowen.png) | [![Elowen front](../nft/ver-002/characters/elowen/front.png)](../nft/ver-002/characters/elowen/front.png) | [![Elowen side](../nft/ver-002/characters/elowen/side.png)](../nft/ver-002/characters/elowen/side.png) | [![Elowen back](../nft/ver-002/characters/elowen/back.png)](../nft/ver-002/characters/elowen/back.png) | [![Elowen left](../nft/ver-002/characters/elowen/left.png)](../nft/ver-002/characters/elowen/left.png) | [Sheet](../nft/ver-002/characters/elowen/1-sheet.png) · [JSON](../nft/ver-002/characters/elowen/1-motion.json) |
| 2 | [Kael](../nft/ver-002/characters/genesis/02-kael.png) | [![Kael front](../nft/ver-002/characters/kael/front.png)](../nft/ver-002/characters/kael/front.png) | [![Kael side](../nft/ver-002/characters/kael/side.png)](../nft/ver-002/characters/kael/side.png) | [![Kael back](../nft/ver-002/characters/kael/back.png)](../nft/ver-002/characters/kael/back.png) | [![Kael left](../nft/ver-002/characters/kael/left.png)](../nft/ver-002/characters/kael/left.png) | [Sheet](../nft/ver-002/characters/kael/2-sheet.png) · [JSON](../nft/ver-002/characters/kael/2-motion.json) |
| 3 | [Luna](../nft/ver-002/characters/genesis/03-luna.png) | [![Luna front](../nft/ver-002/characters/luna/front.png)](../nft/ver-002/characters/luna/front.png) | [![Luna side](../nft/ver-002/characters/luna/side.png)](../nft/ver-002/characters/luna/side.png) | [![Luna back](../nft/ver-002/characters/luna/back.png)](../nft/ver-002/characters/luna/back.png) | [![Luna left](../nft/ver-002/characters/luna/left.png)](../nft/ver-002/characters/luna/left.png) | [Sheet](../nft/ver-002/characters/luna/3-sheet.png) · [JSON](../nft/ver-002/characters/luna/3-motion.json) |
| 4 | [Orion](../nft/ver-002/characters/genesis/04-orion.png) | [![Orion front](../nft/ver-002/characters/orion/front.png)](../nft/ver-002/characters/orion/front.png) | [![Orion side](../nft/ver-002/characters/orion/side.png)](../nft/ver-002/characters/orion/side.png) | [![Orion back](../nft/ver-002/characters/orion/back.png)](../nft/ver-002/characters/orion/back.png) | [![Orion left](../nft/ver-002/characters/orion/left.png)](../nft/ver-002/characters/orion/left.png) | [Sheet](../nft/ver-002/characters/orion/4-sheet.png) · [JSON](../nft/ver-002/characters/orion/4-motion.json) |
| 5 | [Nyx](../nft/ver-002/characters/genesis/05-nyx.png) | [![Nyx front](../nft/ver-002/characters/nyx/front.png)](../nft/ver-002/characters/nyx/front.png) | [![Nyx side](../nft/ver-002/characters/nyx/side.png)](../nft/ver-002/characters/nyx/side.png) | [![Nyx back](../nft/ver-002/characters/nyx/back.png)](../nft/ver-002/characters/nyx/back.png) | [![Nyx left](../nft/ver-002/characters/nyx/left.png)](../nft/ver-002/characters/nyx/left.png) | [Sheet](../nft/ver-002/characters/nyx/5-sheet.png) · [JSON](../nft/ver-002/characters/nyx/5-motion.json) |
| 6 | [Flint](../nft/ver-002/characters/genesis/06-flint.png) | [![Flint front](../nft/ver-002/characters/flint/front.png)](../nft/ver-002/characters/flint/front.png) | [![Flint side](../nft/ver-002/characters/flint/side.png)](../nft/ver-002/characters/flint/side.png) | [![Flint back](../nft/ver-002/characters/flint/back.png)](../nft/ver-002/characters/flint/back.png) | [![Flint left](../nft/ver-002/characters/flint/left.png)](../nft/ver-002/characters/flint/left.png) | [Sheet](../nft/ver-002/characters/flint/6-sheet.png) · [JSON](../nft/ver-002/characters/flint/6-motion.json) |
| 7 | [Marina](../nft/ver-002/characters/genesis/07-marina.png) | [![Marina front](../nft/ver-002/characters/marina/front.png)](../nft/ver-002/characters/marina/front.png) | [![Marina side](../nft/ver-002/characters/marina/side.png)](../nft/ver-002/characters/marina/side.png) | [![Marina back](../nft/ver-002/characters/marina/back.png)](../nft/ver-002/characters/marina/back.png) | [![Marina left](../nft/ver-002/characters/marina/left.png)](../nft/ver-002/characters/marina/left.png) | [Sheet](../nft/ver-002/characters/marina/7-sheet.png) · [JSON](../nft/ver-002/characters/marina/7-motion.json) |
| 8 | [Fenrir](../nft/ver-002/characters/genesis/08-fenrir.png) | [![Fenrir front](../nft/ver-002/characters/fenrir/front.png)](../nft/ver-002/characters/fenrir/front.png) | [![Fenrir side](../nft/ver-002/characters/fenrir/side.png)](../nft/ver-002/characters/fenrir/side.png) | [![Fenrir back](../nft/ver-002/characters/fenrir/back.png)](../nft/ver-002/characters/fenrir/back.png) | [![Fenrir left](../nft/ver-002/characters/fenrir/left.png)](../nft/ver-002/characters/fenrir/left.png) | [Sheet](../nft/ver-002/characters/fenrir/8-sheet.png) · [JSON](../nft/ver-002/characters/fenrir/8-motion.json) |
| 9 | [Flora](../nft/ver-002/characters/genesis/09-flora.png) | [![Flora front](../nft/ver-002/characters/flora/front.png)](../nft/ver-002/characters/flora/front.png) | [![Flora side](../nft/ver-002/characters/flora/side.png)](../nft/ver-002/characters/flora/side.png) | [![Flora back](../nft/ver-002/characters/flora/back.png)](../nft/ver-002/characters/flora/back.png) | [![Flora left](../nft/ver-002/characters/flora/left.png)](../nft/ver-002/characters/flora/left.png) | [Sheet](../nft/ver-002/characters/flora/9-sheet.png) · [JSON](../nft/ver-002/characters/flora/9-motion.json) |
| 10 | [Zero](../nft/ver-002/characters/genesis/10-zero.png) | [![Zero front](../nft/ver-002/characters/zero/front.png)](../nft/ver-002/characters/zero/front.png) | [![Zero side](../nft/ver-002/characters/zero/side.png)](../nft/ver-002/characters/zero/side.png) | [![Zero back](../nft/ver-002/characters/zero/back.png)](../nft/ver-002/characters/zero/back.png) | [![Zero left](../nft/ver-002/characters/zero/left.png)](../nft/ver-002/characters/zero/left.png) | [Sheet](../nft/ver-002/characters/zero/10-sheet.png) · [JSON](../nft/ver-002/characters/zero/10-motion.json) |
| 11 | [Yuki](../nft/ver-002/characters/genesis/11-yuki.png) | [![Yuki front](../nft/ver-002/characters/yuki/front.png)](../nft/ver-002/characters/yuki/front.png) | [![Yuki side](../nft/ver-002/characters/yuki/side.png)](../nft/ver-002/characters/yuki/side.png) | [![Yuki back](../nft/ver-002/characters/yuki/back.png)](../nft/ver-002/characters/yuki/back.png) | [![Yuki left](../nft/ver-002/characters/yuki/left.png)](../nft/ver-002/characters/yuki/left.png) | [Sheet](../nft/ver-002/characters/yuki/11-sheet.png) · [JSON](../nft/ver-002/characters/yuki/11-motion.json) |
| 12 | [Void](../nft/ver-002/characters/genesis/12-void.png) | [![Void front](../nft/ver-002/characters/void/front.png)](../nft/ver-002/characters/void/front.png) | [![Void side](../nft/ver-002/characters/void/side.png)](../nft/ver-002/characters/void/side.png) | [![Void back](../nft/ver-002/characters/void/back.png)](../nft/ver-002/characters/void/back.png) | [![Void left](../nft/ver-002/characters/void/left.png)](../nft/ver-002/characters/void/left.png) | [Sheet](../nft/ver-002/characters/void/12-sheet.png) · [JSON](../nft/ver-002/characters/void/12-motion.json) |

## 文件清单 · Files

| 内容 · Contents | 数量 · Count | 像素 · Pixels |
|---|---:|---|
| 角色原图 / Character portraits | 13 | 1024 × 1024 |
| 方向精灵 / Directional sprites | 52 | 32 × 42 · Zero 40 × 58 |
| 动作图 / Motion sheets | 14 | 320 × 294 · Zero 400 × 232 + 320 × 294 |
| 角色总览 / Character charts | 2 | 1800 × 772 · 1240 × 2846 |
| 房屋卡面 / House portraits | 3 | 768 × 768 |
| 农场卡面 / Farm portraits | 3 | 768 × 512 |
| 农场底图 / Farm backgrounds | 3 | 1536 × 1024 |
| 牧场底图 / Ranch backgrounds | 3 | 1536 × 1024 |
| 外景原图 / Exterior scenes | 9 | 1536 × 1024 |
| 室内原图 / Interiors | 9 | 1671–1672 × 941 |
| 农场实景 / Farm views | 9 | 1184 × 666 |
| 小门近景 / Gate views | 3 | 928 × 522 |
| 牧场实景 / Ranch views | 3 | 1464 × 824 |

[manifest.json](../nft/ver-002/manifest.json) 收录 角色定稿文件、组件包、场景素材和 15 张实景预览，列出相对路径、尺寸、文件大小、SHA-256 和 Git 对象编号。按农场 ID 可找到入口、对应牧场与返回位置。

The [manifest](../nft/ver-002/manifest.json) lists character files, the component archive, scene assets and 15 rendered views with paths, dimensions, byte counts, SHA-256 hashes and Git blob IDs. Look up a farm ID to find its gate, ranch and return point.
