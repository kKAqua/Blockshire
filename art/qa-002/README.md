# BlockShire · QA-002 家园素材库 · Homestead art

**2026-12-16** · [实景 / Exteriors](#exteriors) · [室内 / Rooms](#rooms) · [卡面 / Portraits](#portraits) · [人物 / Characters](#characters) · [清单 / Manifest](manifest.json)

[中文白皮书 §9](../../docs/MECHANICS.zh-CN.md#s09) · [English white paper §9](../../docs/MECHANICS.en.md#s09) · [试玩源码 / Preview source](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web) · [v1 素材库 / Original art](../game-v1/README.md)

<a id="exteriors"></a>

## 三座农场，九种外景 · Nine farm views

横向看同一栋房子在三地的变化，纵向比较同一地貌上的房型。画面均由试玩版渲染，人物为 Flora（9）。点击图片查看实景，点击下方原图查看美术底稿。

Read across to follow one home through the three regions, or down to compare buildings on the same farm. Each frame shows Flora (9) in the preview renderer. Select an image for the farm view or **Source** for the underlying scene.

| 2000 · 翠绿平原<br>Emerald Plains | 2001 · 阳光海岸<br>Sunshore Coast | 2002 · 霜雪高地<br>Frostpeak Highlands |
| --- | --- | --- |
| [![Wooden Cottage · Emerald Plains](preview/1000-2000.webp)](preview/1000-2000.webp)<br>**1000 小木屋** · [原图 / Source](estate/cabin-plains.webp) | [![Wooden Cottage · Sunshore Coast](preview/1000-2001.webp)](preview/1000-2001.webp)<br>**1000 小木屋** · [原图 / Source](estate/cabin-coast.webp) | [![Wooden Cottage · Frostpeak Highlands](preview/1000-2002.webp)](preview/1000-2002.webp)<br>**1000 小木屋** · [原图 / Source](estate/cabin-highlands.webp) |
| [![Country Manor · Emerald Plains](preview/1001-2000.webp)](preview/1001-2000.webp)<br>**1001 洋房** · [原图 / Source](estate/hall-plains.webp) | [![Country Manor · Sunshore Coast](preview/1001-2001.webp)](preview/1001-2001.webp)<br>**1001 洋房** · [原图 / Source](estate/hall-coast.webp) | [![Country Manor · Frostpeak Highlands](preview/1001-2002.webp)](preview/1001-2002.webp)<br>**1001 洋房** · [原图 / Source](estate/hall-highlands.webp) |
| [![Mystic Treehouse · Emerald Plains](preview/1002-2000.webp)](preview/1002-2000.webp)<br>**1002 神秘树屋** · [原图 / Source](estate/tree-plains.webp) | [![Mystic Treehouse · Sunshore Coast](preview/1002-2001.webp)](preview/1002-2001.webp)<br>**1002 神秘树屋** · [原图 / Source](estate/tree-coast.webp) | [![Mystic Treehouse · Frostpeak Highlands](preview/1002-2002.webp)](preview/1002-2002.webp)<br>**1002 神秘树屋** · [原图 / Source](estate/tree-highlands.webp) |

石板路属于地形。运行时，游戏根据地形底图校准房屋和入口，再绘制人物、田块与天气。  
The stone path belongs to the terrain. The game aligns each building and entrance with the ground, then draws the character, plots and weather.

[翠绿平原 / Plains](estate/plains.webp) · [阳光海岸 / Coast](estate/coast.webp) · [霜雪高地 / Highlands](estate/highlands.webp) · [场景定位 / Alignment](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/architecture.mjs)

<a id="rooms"></a>

## 九个房间 · Nine interiors

**正门入口 · Front doors**

| 1000 · 小木屋 | 1001 · 洋房 | 1002 · 神秘树屋 |
| --- | --- | --- |
| [![Hearth Room](estate/hearth-room.webp)](estate/hearth-room.webp)<br>1000 · 1F · 壁炉起居室<br>**Hearth Room** | [![Grand Hall](estate/great-room.webp)](estate/great-room.webp)<br>1001 · 1F · 一楼大厅<br>**Grand Hall** | [![Root Hall](estate/root-hall.webp)](estate/root-hall.webp)<br>1002 · 1F · 树根大厅<br>**Root Hall** |

**其他房间 · Connecting rooms**

| 1001 · 洋房 | 1002 · 神秘树屋 | 1002 · 神秘树屋 |
| --- | --- | --- |
| [![Harvest Kitchen](estate/harvest-kitchen.webp)](estate/harvest-kitchen.webp)<br>1001 · 1F · 丰收厨房<br>**Harvest Kitchen** | [![Alchemy Study](estate/alchemy-study.webp)](estate/alchemy-study.webp)<br>1002 · 2F · 炼金书房<br>**Alchemy Study** | [![Garden Loft](estate/garden-loft.webp)](estate/garden-loft.webp)<br>1002 · 2F · 空中花园<br>**Garden Loft** |
| [![Canopy Suite](estate/canopy-suite.webp)](estate/canopy-suite.webp)<br>1001 · 2F · 树冠套房<br>**Canopy Suite** | [![Bough Bedroom](estate/bough-bedroom.webp)](estate/bough-bedroom.webp)<br>1002 · 3F · 树梢卧室<br>**Bough Bedroom** | [![Observatory](estate/observatory.webp)](estate/observatory.webp)<br>1002 · 3F · 观星室<br>**Observatory** |

| 房屋 · House | 路线 · Connections |
|---|---|
| 1000 · Wooden Cottage | Farm ↔ Hearth Room |
| 1001 · Country Manor | Harvest Kitchen ↔ Grand Hall ↔ Canopy Suite |
| 1002 · Mystic Treehouse | Root Hall ↔ Alchemy Study ↔ Garden Loft ↔ Bough Bedroom ↔ Observatory |

洋房从大厅上楼。树屋另有一条外部通道，从农场沿树根木阶直达二楼炼金书房。[查看各房间的门和楼梯](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/rooms.mjs)。  
The manor stairs start in the Grand Hall. The treehouse has a second entrance. Wooden steps along the root connect the farm directly to the Alchemy Study on 2F. [Doors and stairs](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/src/estate/rooms.mjs).

<a id="portraits"></a>

## 房屋与农场卡面 · House and farm portraits

卡册和农场图鉴按 ID 共用下列六张展示图。房屋卡决定游戏中的建筑，农场卡决定地貌。图中示例不改变资产归属或 QA-001 的元数据。  
The album and farm gallery use these six portraits by ID. The house card selects the building and the farm card selects the terrain. The illustrations leave ownership and QA-001 metadata unchanged.

| 1000 · 小木屋<br>Wooden Cottage | 1001 · 洋房<br>Country Manor | 1002 · 神秘树屋<br>Mystic Treehouse |
| --- | --- | --- |
| [![Wooden Cottage](estate/1000.webp)](estate/1000.webp) | [![Country Manor](estate/1001.webp)](estate/1001.webp) | [![Mystic Treehouse](estate/1002.webp)](estate/1002.webp) |

| 2000 · 翠绿平原<br>Emerald Plains | 2001 · 阳光海岸<br>Sunshore Coast | 2002 · 霜雪高地<br>Frostpeak Highlands |
| --- | --- | --- |
| [![Emerald Plains](estate/2000.webp)](estate/2000.webp) | [![Sunshore Coast](estate/2001.webp)](estate/2001.webp) | [![Frostpeak Highlands](estate/2002.webp)](estate/2002.webp) |

<a id="characters"></a>

## 创世人物 · Genesis characters

点击名字查看原始卡面。游戏用同一张侧面图表现左右朝向。  
Select a name for the original portrait. The game mirrors the side sprite to face left or right.

| ID | 角色 · Character | 正面 · Front | 侧面 · Side | 背面 · Back |
| --- | --- | --- | --- | --- |
| 0 | [Aster](characters/genesis/00-aster.png) | [![Aster front](characters/aster/front.png)](characters/aster/front.png) | [![Aster side](characters/aster/side.png)](characters/aster/side.png) | [![Aster back](characters/aster/back.png)](characters/aster/back.png) |
| 1 | [Elowen](characters/genesis/01-elowen.png) | [![Elowen front](characters/elowen/front.png)](characters/elowen/front.png) | [![Elowen side](characters/elowen/side.png)](characters/elowen/side.png) | [![Elowen back](characters/elowen/back.png)](characters/elowen/back.png) |
| 2 | [Kael](characters/genesis/02-kael.png) | [![Kael front](characters/kael/front.png)](characters/kael/front.png) | [![Kael side](characters/kael/side.png)](characters/kael/side.png) | [![Kael back](characters/kael/back.png)](characters/kael/back.png) |
| 3 | [Luna](characters/genesis/03-luna.png) | [![Luna front](characters/luna/front.png)](characters/luna/front.png) | [![Luna side](characters/luna/side.png)](characters/luna/side.png) | [![Luna back](characters/luna/back.png)](characters/luna/back.png) |
| 4 | [Orion](characters/genesis/04-orion.png) | [![Orion front](characters/orion/front.png)](characters/orion/front.png) | [![Orion side](characters/orion/side.png)](characters/orion/side.png) | [![Orion back](characters/orion/back.png)](characters/orion/back.png) |
| 5 | [Nyx](characters/genesis/05-nyx.png) | [![Nyx front](characters/nyx/front.png)](characters/nyx/front.png) | [![Nyx side](characters/nyx/side.png)](characters/nyx/side.png) | [![Nyx back](characters/nyx/back.png)](characters/nyx/back.png) |
| 6 | [Flint](characters/genesis/06-flint.png) | [![Flint front](characters/flint/front.png)](characters/flint/front.png) | [![Flint side](characters/flint/side.png)](characters/flint/side.png) | [![Flint back](characters/flint/back.png)](characters/flint/back.png) |
| 7 | [Marina](characters/genesis/07-marina.png) | [![Marina front](characters/marina/front.png)](characters/marina/front.png) | [![Marina side](characters/marina/side.png)](characters/marina/side.png) | [![Marina back](characters/marina/back.png)](characters/marina/back.png) |
| 8 | [Fenrir](characters/genesis/08-fenrir.png) | [![Fenrir front](characters/fenrir/front.png)](characters/fenrir/front.png) | [![Fenrir side](characters/fenrir/side.png)](characters/fenrir/side.png) | [![Fenrir back](characters/fenrir/back.png)](characters/fenrir/back.png) |
| 9 | [Flora](characters/genesis/09-flora.png) | [![Flora front](characters/flora/front.png)](characters/flora/front.png) | [![Flora side](characters/flora/side.png)](characters/flora/side.png) | [![Flora back](characters/flora/back.png)](characters/flora/back.png) |
| 10 | [Zero](characters/genesis/10-zero.png) | [![Zero front](characters/zero/front.png)](characters/zero/front.png) | [![Zero side](characters/zero/side.png)](characters/zero/side.png) | [![Zero back](characters/zero/back.png)](characters/zero/back.png) |
| 11 | [Yuki](characters/genesis/11-yuki.png) | [![Yuki front](characters/yuki/front.png)](characters/yuki/front.png) | [![Yuki side](characters/yuki/side.png)](characters/yuki/side.png) | [![Yuki back](characters/yuki/back.png)](characters/yuki/back.png) |
| 12 | [Void](characters/genesis/12-void.png) | [![Void front](characters/void/front.png)](characters/void/front.png) | [![Void side](characters/void/side.png)](characters/void/side.png) | [![Void back](characters/void/back.png)](characters/void/back.png) |

## 文件清单 · Files

| 内容 · Contents | 数量 · Count | 像素 · Pixels |
|---|---:|---|
| 角色原图 / Character portraits | 13 | 320 × 320 |
| 方向精灵 / Directional sprites | 39 | 40 × 40 |
| 房屋卡面 / House portraits | 3 | 768 × 768 |
| 农场卡面 / Farm portraits | 3 | 768 × 512 |
| 地形底图 / Terrain | 3 | 1536 × 1024 |
| 外景原图 / Exterior scenes | 9 | 1536 × 1024 |
| 室内原图 / Interiors | 9 | 1671–1672 × 941 |
| 实景预览 / Rendered views | 9 | 1184 × 666 |

[manifest.json](manifest.json) 记录 79 份游戏素材与 9 张实景预览的相对路径、尺寸和 SHA-256 校验值。游戏素材沿用[定稿版本](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/art)的文件名和目录结构。`preview/` 仅用于对照。  
The manifest records relative paths, dimensions and SHA-256 hashes for 79 game assets and nine rendered views. Game files retain their [source paths](https://github.com/kKAqua/Blockshire/tree/377ffb95ca517207eb0c05437b78f8ccbda0f1cb/web/art). The `preview/` directory holds documentation images only.
