# Blockshire 游戏美术 · v1

[项目标志 · Logo](../../brand/) · [创世全身图](../../../nft/ver-001/characters/) · [玩家角色](characters/) · [怪物](monsters/) · [道具](items/) · [场景](scenes/) · [房屋](houses/) · [素材索引](manifest.json) · [离线试玩](preview/Blockshire-Dragons.html)

共 146 张游戏图片和 73 张独立资产图，另附[角色](preview/Genesis-Views.png)、[怪物](preview/Monster-Views.png)、[道具](preview/Item-Icons.png)、[农场](preview/Farm-Maps.webp)、[秘境](preview/Encounter-Maps.webp)、[场景对照](preview/Scene-Overview.webp)、[房屋外观](preview/House-Views.webp)、[室内地图](preview/House-Interiors.webp)、[房屋比例与 NFT 全貌](preview/House-Scale.webp)、[牧场与对应领地](preview/Ranch-Views.webp)十张总览图和离线试玩。下载试玩 HTML 后可直接在浏览器打开。素材已经嵌入，试玩使用本地模拟数据，宠物状态保存在浏览器中。

| 分类 | 图片数 | 说明 |
|---|---:|---|
| 创世角色 | 13 | 原图沿用 [qa-001 美术版本](https://github.com/kKAqua/Blockshire/tree/afe8bcc0dd1dd113ceb5818e37a9f5a444660c11/art/qa-001)，该版本同时保存 IPFS 元数据 |
| 人物 | 42 | 13 人各有 3 张 40×40 朝向图，另有 3 张试玩头像 |
| 怪物与宠物 | 45 | 15 种，每种三个朝向，24×24 |
| 道具 | 25 | 作物、工具、农产品与界面图标，16×16 |
| 场景 | 9 | 三张无房屋农场底图、三处牧场与三处侦查秘境 |
| 房屋 | 12 | 九张透明外观 PNG 与三张室内地图 |
| [资产图鉴](../../../nft/ver-001/) | 73 | 三张房屋全貌、55 张库存资产图和 15 张宠物物种图，农场与创世角色复用原图 |

## 创世角色朝向

![全部 13 人的正面、右侧与背面](preview/Genesis-Views.png)

[0 Aster](characters/aster/) · [1 Elowen](characters/elowen/) · [2 Kael](characters/kael/) · [3 Luna](characters/luna/) · [4 Orion](characters/orion/) · [5 Nyx](characters/nyx/) · [6 Flint](characters/flint/) · [7 Marina](characters/marina/) · [8 Fenrir](characters/fenrir/) · [9 Flora](characters/flora/) · [10 Zero](characters/zero/) · [11 Yuki](characters/yuki/) · [12 Void](characters/void/)

## 场景与角色

[农场地图与特产](preview/Farm-Maps.webp) · [秘境地图与怪物](preview/Encounter-Maps.webp) · [农场和秘境对照](preview/Scene-Overview.webp)

[牧场地图与接入说明](RANCHES.md) · [当前装配读取模块](equipped.mjs)

![三种装配结果对应的牧场、农场和秘境](preview/Ranch-Views.webp)

| 装配 ID | 农场 | 牧场 | 侦查秘境 | 角色 |
|---|---|---|---|---|
| 2000 | [翠绿平原](scenes/farms/green-plains.webp) | [风车牧场](scenes/ranches/green-plains.webp) | [萤火古林](scenes/encounters/firefly-forest.webp) | [aster](characters/aster/) |
| 2001 | [阳光海岸](scenes/farms/sunny-coast.webp) | [椰风牧场](scenes/ranches/sunny-coast.webp) | [落潮秘窟](scenes/encounters/tidal-cavern.webp) | [marina](characters/marina/) |
| 2002 | [霜雪高地](scenes/farms/frost-highlands.webp) | [雪松牧场](scenes/ranches/frost-highlands.webp) | [极光遗迹](scenes/encounters/aurora-ruins.webp) | [yuki](characters/yuki/) |

## NFT 图鉴

![上排固定人物和相机，下排展示同一房型的独立全貌图](preview/House-Scale.webp)

[可复现的 IPFS 导出方法](../../../nft/ver-001/README.md) · [房屋与农场](../../../nft/ver-001/metadata/GenesisProperties/) · [农场库存](../../../nft/ver-001/metadata/FarmItems/) · [角色](../../../nft/ver-001/metadata/GenesisCharacters/) · [宠物物种模板](../../../nft/ver-001/templates/Wildlife/)

清单的 `nft` 记录 Base Sepolia、qa-001 轮次、合约地址、图片键、元数据路径和离线生成的 CID。使用 `kind` 加编号查找，不要用试玩的 `i0` 或角色贴图序号猜 tokenId。图鉴只展示资产类型。正式钱包视图还要检查当前轮次的所有权和余额。现有合约未设置这套图片 URI，离线导出也不会上传或固定文件。

| 查询类别 | 类型 | 编号 |
|---|---|---|
| house / farm | GenesisProperties · ERC-1155 | 1000–1002 / 2000–2002 |
| item | FarmItems · ERC-1155 | 3000–3015、4000–4015、5000–5010、6000–6010、7000 |
| character | GenesisCharacters · ERC-721 | 创世角色 0–12 |
| pet | Wildlife · ERC-721 | 传入 `pets(tokenId).species` 的 1–15 查询模板，个体 ID 取自实际领取记录 |

## 房屋与农场分层

![三种房型在三种气候下的外观](preview/House-Views.webp)

| 房型 ID | 翠绿平原 2000 | 阳光海岸 2001 | 霜雪高地 2002 | 室内地图 |
|---|---|---|---|---|
| 小木屋 1000 | [house.1000.2000](houses/wooden-cottage/green-plains.png) | [house.1000.2001](houses/wooden-cottage/sunny-coast.png) | [house.1000.2002](houses/wooden-cottage/frost-highlands.png) | [interior.1000](houses/wooden-cottage/interior.webp) |
| 洋房 1001 | [house.1001.2000](houses/country-manor/green-plains.png) | [house.1001.2001](houses/country-manor/sunny-coast.png) | [house.1001.2002](houses/country-manor/frost-highlands.png) | [interior.1001](houses/country-manor/interior.webp) |
| 神秘树屋 1002 | [house.1002.2000](houses/mystic-treehouse/green-plains.png) | [house.1002.2001](houses/mystic-treehouse/sunny-coast.png) | [house.1002.2002](houses/mystic-treehouse/frost-highlands.png) | [interior.1002](houses/mystic-treehouse/interior.webp) |

[三种室内地图](preview/House-Interiors.webp) · [白皮书第 9 节](../../../docs/MECHANICS.zh-CN.md#s09)

`scene.green-plains`、`scene.sunny-coast`、`scene.frost-highlands` 沿用原路径，内容已改为空地。前端应先画底图，再按房屋 ID 和农场 ID 叠加透明外观。切换房型时，从底图重绘，再加载对应的碰撞范围。白皮书和 preview 目录中的合成图仅供展示。

清单的 `housing` 字段记录三个房型、三个农场和九种放置方式。坐标以 1600 × 900 的地图左上角为原点，`rect` 和 `collision` 均按 [x, y, 宽, 高] 排列。前者用于绘制，后者按人物或宠物脚底位置判断通行。`door` 是可互动的门口坐标 [x, y]。缩放时将图层和交互坐标一起转换。

### 场景数量和坐标

| 房型 | 建筑完整绘制尺寸 | 地面碰撞范围 | 规划场景数 | 已开放 | 样板地图尺寸 |
|---|---|---|---|---|---|
| 小木屋 | 292 × 274 | 188 × 66 | 1 | main | 640 × 640 |
| 洋房 | 526 × 520 | 455 × 121 | 至少 3 | main | 960 × 960 |
| 神秘树屋 | 600 × 1200 | 538 × 164 | 至少 5 | main | 1280 × 1280 |

尺寸以游戏世界像素计，每格 80 像素。人物贴图始终按 80 × 80 绘制。洋房和树屋的 `rect` 允许负的 y 坐标，直接按原尺寸绘制，画布在地图上沿自然裁切。点击判断可用 `visibleRect`，行走碰撞用 `collision`。不可把整栋建筑缩放进 `visibleRect`。图鉴直接使用独立的 `portrait`。三种房型的入口都对准农场坐标 [320, 280]。房屋记录中的 `plannedScenes` 只描述规划数量，界面按 `roomIds` 列出当前可用场景。`entryRoom` 指向默认房间 `main`，三个气候共用同一房型的室内地图。

室内的坐标原点是该房间左上角。`world` 是地图尺寸，`spawn` 是人物初始脚底坐标，`exit` 是交互出口。`bounds` 限定可行走区域，`obstacles` 为家具碰撞矩形，`threshold` 为门槛绘制区域。`lights` 记录光源位置、半径和颜色。

后续加房间时，在对应房型目录添加独立地图，向 `extras` 注册英文索引 `interior.<houseId>.<roomId>`，并在 `housing.houses[].rooms` 添加同名房间及其坐标数据。保留现有主房间的索引和路径，接好出入口后同步更新离线试玩。

## 怪物图鉴

按农场和物种分目录。front 为正面，side 为侧面，back 为背面。角色侧面向右，怪物侧面向左，反方向水平翻转。渲染时关闭图像平滑。

| 编号 | 英文名称 | 资源索引 | 中文显示名 | 正面 | 侧面 | 背面 |
|---|---|---|---|:---:|:---:|:---:|
| M001 | Sprout Slime | `monster.sprout-slime` | [萌芽史莱姆](monsters/green-plains/sprout-slime/) | ![f0](monsters/green-plains/sprout-slime/front.png) | ![m0](monsters/green-plains/sprout-slime/side.png) | ![r0](monsters/green-plains/sprout-slime/back.png) |
| M002 | Clover Bunny | `monster.clover-bunny` | [四叶兔](monsters/green-plains/clover-rabbit/) | ![f1](monsters/green-plains/clover-rabbit/front.png) | ![m1](monsters/green-plains/clover-rabbit/side.png) | ![r1](monsters/green-plains/clover-rabbit/back.png) |
| M003 | Honey Bear | `monster.honey-bear` | [蜜糖熊](monsters/green-plains/honey-bear/) | ![f2](monsters/green-plains/honey-bear/front.png) | ![m2](monsters/green-plains/honey-bear/side.png) | ![r2](monsters/green-plains/honey-bear/back.png) |
| M004 | Emerald Stag | `monster.emerald-stag` | [翡翠神鹿](monsters/green-plains/emerald-stag/) | ![f3](monsters/green-plains/emerald-stag/front.png) | ![m3](monsters/green-plains/emerald-stag/side.png) | ![r3](monsters/green-plains/emerald-stag/back.png) |
| M005 | Gaia Dragon | `monster.gaia-dragon` | [大地幼龙](monsters/green-plains/earth-dragon/) | ![f4](monsters/green-plains/earth-dragon/front.png) | ![m4](monsters/green-plains/earth-dragon/side.png) | ![r4](monsters/green-plains/earth-dragon/back.png) |
| M006 | Coconut Crab | `monster.coconut-crab` | [椰子蟹](monsters/sunny-coast/coconut-crab/) | ![f5](monsters/sunny-coast/coconut-crab/front.png) | ![m5](monsters/sunny-coast/coconut-crab/side.png) | ![r5](monsters/sunny-coast/coconut-crab/back.png) |
| M007 | Mango Parrot | `monster.mango-parrot` | [芒果鹦鹉](monsters/sunny-coast/mango-parrot/) | ![f6](monsters/sunny-coast/mango-parrot/front.png) | ![m6](monsters/sunny-coast/mango-parrot/side.png) | ![r6](monsters/sunny-coast/mango-parrot/back.png) |
| M008 | Bubble Turtle | `monster.bubble-turtle` | [泡泡龟](monsters/sunny-coast/bubble-turtle/) | ![f7](monsters/sunny-coast/bubble-turtle/front.png) | ![m7](monsters/sunny-coast/bubble-turtle/side.png) | ![r7](monsters/sunny-coast/bubble-turtle/back.png) |
| M009 | Coral Phoenix | `monster.coral-phoenix` | [珊瑚凤凰](monsters/sunny-coast/coral-phoenix/) | ![f8](monsters/sunny-coast/coral-phoenix/front.png) | ![m8](monsters/sunny-coast/coral-phoenix/side.png) | ![r8](monsters/sunny-coast/coral-phoenix/back.png) |
| M010 | Leviathan Cub | `monster.leviathan-cub` | [利维坦幼兽](monsters/sunny-coast/leviathan/) | ![f9](monsters/sunny-coast/leviathan/front.png) | ![m9](monsters/sunny-coast/leviathan/side.png) | ![r9](monsters/sunny-coast/leviathan/back.png) |
| M011 | Snow Puff | `monster.snow-puff` | [雪团子](monsters/frost-highlands/snow-puff/) | ![f10](monsters/frost-highlands/snow-puff/front.png) | ![m10](monsters/frost-highlands/snow-puff/side.png) | ![r10](monsters/frost-highlands/snow-puff/back.png) |
| M012 | Frost Fox | `monster.frost-fox` | [霜雪狐](monsters/frost-highlands/frost-fox/) | ![f11](monsters/frost-highlands/frost-fox/front.png) | ![m11](monsters/frost-highlands/frost-fox/side.png) | ![r11](monsters/frost-highlands/frost-fox/back.png) |
| M013 | Aurora Owl | `monster.aurora-owl` | [极光猫头鹰](monsters/frost-highlands/aurora-owl/) | ![f12](monsters/frost-highlands/aurora-owl/front.png) | ![m12](monsters/frost-highlands/aurora-owl/side.png) | ![r12](monsters/frost-highlands/aurora-owl/back.png) |
| M014 | Crystal Wolf | `monster.crystal-wolf` | [水晶狼](monsters/frost-highlands/crystal-wolf/) | ![f13](monsters/frost-highlands/crystal-wolf/front.png) | ![m13](monsters/frost-highlands/crystal-wolf/side.png) | ![r13](monsters/frost-highlands/crystal-wolf/back.png) |
| M015 | Glacial Dragon | `monster.glacial-dragon` | [极寒幼龙](monsters/frost-highlands/ice-dragon/) | ![f14](monsters/frost-highlands/ice-dragon/front.png) | ![m14](monsters/frost-highlands/ice-dragon/side.png) | ![r14](monsters/frost-highlands/ice-dragon/back.png) |

## 前端使用

将整个 `frontend/web/art/` 目录按原结构发布到静态站点或 CDN。通过 [assets.mjs](assets.mjs) 加载 [manifest.json](manifest.json)，默认相对于模块地址解析。支持传入完整清单 URL。跨域部署时需允许前端读取清单并提供正确的模块 MIME 类型。文件 URL 带哈希版本参数，先上传文件再更新清单。

```js
import {loadAssets} from './assets.mjs'
const art = await loadAssets()
art.url('character.kael.front')
art.url('character.2.genesis')
art.url('character.0.portrait')
art.get('monster.gaia-dragon.right') // url 和 flipX
art.url('item.wheat')
art.url('scene.sunny-coast')
art.url('scene.tidal-cavern')
art.url('preview.characters')
art.url('preview.monsters')
art.url('preview.items')
art.url('preview.farms')
art.url('preview.ranches')
art.region(2002n).ranch.url  // 雪松牧场
art.url('preview.encounters')
art.url('preview.scenes')
art.url('preview.houses')
art.url('preview.scale')
art.nft('item', 7000).metadataURL
art.nft('pet', 5).image.url // M005 物种样板
art.nft('house', 1001).metadataURI
art.url('preview.interiors')
art.url('preview.game')

// 洋房 × 阳光海岸
const home = art.house(1001, 2001)
home.portrait.url  // nft/houses/country-manor.png
home.base.url      // scenes/farms/sunny-coast.webp
home.exterior.url  // houses/country-manor/sunny-coast.png
home.interior.url  // houses/country-manor/interior.webp
home.roomIds       // ['main']
home.room.world    // [960, 960]
home.room.obstacles
art.house(1001, 2001, 'main') // 与省略第三个参数时相同
// 图片解码后使用 ctx.drawImage(baseImage, 0, 0, ...home.world)
// 再用 ctx.drawImage(houseImage, ...home.rect) 叠加房屋
```

怪物索引与[英文白皮书第 18 节](../../../docs/MECHANICS.en.md#s18)一致。建议使用英文短名和朝向，例如 `monster.gaia-dragon.front`。也支持 `monster.M005.front` 和 `monster.Gaia Dragon.front`。中文仅供显示，界面可读取 `art.get('monster.gaia-dragon.front').nameZh`。所有类别的查找键只使用 ASCII 字符。

旧英文短名 `clover-rabbit`、`earth-dragon`、`leviathan`、`ice-dragon` 仍可使用。原图片目录保持不变，请通过清单取图，避免用短名拼接文件路径。

内部编号从 0 开始，沿用原有 runtime 键，例如 m4 是 M005 的侧面。角色与怪物均可用 front、side、back、left、right，左右方向使用 get 方法返回的 flipX。人物的 genesis 取创世原图，portrait 仅供已有独立头像的 0、7、11 号使用。其他角色可用 front。可调用 art.keys() 枚举所有键，未知键会报错。

在仓库根目录执行 `node frontend/web/art/verify.mjs` 检查路径、Git 哈希、PNG 尺寸、方向和试玩内嵌资源。运行 `node --test frontend/web/art/equipped.test.mjs` 检查装配读取和事件处理。新增素材时同步更新清单与分类计数。离线试玩保留原有三位可操作人物。

manifest.json 中的 runtime 以试玩版资源键为索引，记录显示名称、相对路径、宽高和 Git blob SHA。genesis 按创世种族编号排列。更新独立图片后需同步重建离线 HTML 内嵌资源。

使用 WASD 或方向键移动，Shift 加速，E 互动，B 查看背包。点击宠物可以放养或召回。选择房型后，点击房屋或在门口按 E 进入样板场景。点击室内地板可绕过家具，走到下方出口按 E 或随时按 Esc 返回农场。洋房和树屋还可点击小地图移动。通过「模拟装配」切换农场，选择「未装配」时关闭三个场景入口。牧场中按 1、2、3 前往栏门，E 互动，B 查看库存。试玩中的切换不改变链上装配。
