# Blockshire 游戏美术 · v1

[创世全身图](characters/genesis/) · [玩家角色](characters/) · [怪物](monsters/) · [道具](items/) · [场景](scenes/) · [素材索引](manifest.json) · [离线试玩](preview/Blockshire-Dragons.html)

共 101 张图片。下载试玩 HTML 后可直接在浏览器打开。素材已经嵌入，试玩使用本地模拟数据，宠物状态保存在浏览器中。

| 分类 | 图片数 | 说明 |
|---|---:|---|
| 创世角色 | 13 | 原图沿用 [qa-001 美术版本](https://github.com/kKAqua/Blockshire/tree/afe8bcc0dd1dd113ceb5818e37a9f5a444660c11/art/qa-001)，该版本同时保存 IPFS 元数据 |
| 可操作角色 | 12 | Aster、Marina、Yuki 各有一张头像和三个方向的全身图 |
| 怪物与宠物 | 45 | 15 种，每种三个朝向，24×24 |
| 道具 | 25 | 作物、工具、农产品与界面图标，16×16 |
| 场景 | 6 | 三座农场与三处侦查秘境 |

## 场景与角色

| 农场 | 侦查秘境 | 角色 |
|---|---|---|
| [翠绿平原](scenes/farms/green-plains.webp) | [萤火古林](scenes/encounters/firefly-forest.webp) | [aster](characters/aster/) |
| [阳光海岸](scenes/farms/sunny-coast.webp) | [落潮秘窟](scenes/encounters/tidal-cavern.webp) | [marina](characters/marina/) |
| [霜雪高地](scenes/farms/frost-highlands.webp) | [极光遗迹](scenes/encounters/aurora-ruins.webp) | [yuki](characters/yuki/) |

## 怪物图鉴

按农场和物种分目录。front 为正面，side 为侧面，back 为背面。角色侧面向右，怪物侧面向左，反方向水平翻转。渲染时关闭图像平滑。

| 编号 | 名称 | 正面 | 侧面 | 背面 |
|---|---|:---:|:---:|:---:|
| M001 | [萌芽史莱姆](monsters/green-plains/sprout-slime/) | ![f0](monsters/green-plains/sprout-slime/front.png) | ![m0](monsters/green-plains/sprout-slime/side.png) | ![r0](monsters/green-plains/sprout-slime/back.png) |
| M002 | [四叶兔](monsters/green-plains/clover-rabbit/) | ![f1](monsters/green-plains/clover-rabbit/front.png) | ![m1](monsters/green-plains/clover-rabbit/side.png) | ![r1](monsters/green-plains/clover-rabbit/back.png) |
| M003 | [蜜糖熊](monsters/green-plains/honey-bear/) | ![f2](monsters/green-plains/honey-bear/front.png) | ![m2](monsters/green-plains/honey-bear/side.png) | ![r2](monsters/green-plains/honey-bear/back.png) |
| M004 | [翡翠神鹿](monsters/green-plains/emerald-stag/) | ![f3](monsters/green-plains/emerald-stag/front.png) | ![m3](monsters/green-plains/emerald-stag/side.png) | ![r3](monsters/green-plains/emerald-stag/back.png) |
| M005 | [大地幼龙](monsters/green-plains/earth-dragon/) | ![f4](monsters/green-plains/earth-dragon/front.png) | ![m4](monsters/green-plains/earth-dragon/side.png) | ![r4](monsters/green-plains/earth-dragon/back.png) |
| M006 | [椰子蟹](monsters/sunny-coast/coconut-crab/) | ![f5](monsters/sunny-coast/coconut-crab/front.png) | ![m5](monsters/sunny-coast/coconut-crab/side.png) | ![r5](monsters/sunny-coast/coconut-crab/back.png) |
| M007 | [芒果鹦鹉](monsters/sunny-coast/mango-parrot/) | ![f6](monsters/sunny-coast/mango-parrot/front.png) | ![m6](monsters/sunny-coast/mango-parrot/side.png) | ![r6](monsters/sunny-coast/mango-parrot/back.png) |
| M008 | [泡泡龟](monsters/sunny-coast/bubble-turtle/) | ![f7](monsters/sunny-coast/bubble-turtle/front.png) | ![m7](monsters/sunny-coast/bubble-turtle/side.png) | ![r7](monsters/sunny-coast/bubble-turtle/back.png) |
| M009 | [珊瑚凤凰](monsters/sunny-coast/coral-phoenix/) | ![f8](monsters/sunny-coast/coral-phoenix/front.png) | ![m8](monsters/sunny-coast/coral-phoenix/side.png) | ![r8](monsters/sunny-coast/coral-phoenix/back.png) |
| M010 | [利维坦幼兽](monsters/sunny-coast/leviathan/) | ![f9](monsters/sunny-coast/leviathan/front.png) | ![m9](monsters/sunny-coast/leviathan/side.png) | ![r9](monsters/sunny-coast/leviathan/back.png) |
| M011 | [雪团子](monsters/frost-highlands/snow-puff/) | ![f10](monsters/frost-highlands/snow-puff/front.png) | ![m10](monsters/frost-highlands/snow-puff/side.png) | ![r10](monsters/frost-highlands/snow-puff/back.png) |
| M012 | [霜雪狐](monsters/frost-highlands/frost-fox/) | ![f11](monsters/frost-highlands/frost-fox/front.png) | ![m11](monsters/frost-highlands/frost-fox/side.png) | ![r11](monsters/frost-highlands/frost-fox/back.png) |
| M013 | [极光猫头鹰](monsters/frost-highlands/aurora-owl/) | ![f12](monsters/frost-highlands/aurora-owl/front.png) | ![m12](monsters/frost-highlands/aurora-owl/side.png) | ![r12](monsters/frost-highlands/aurora-owl/back.png) |
| M014 | [水晶狼](monsters/frost-highlands/crystal-wolf/) | ![f13](monsters/frost-highlands/crystal-wolf/front.png) | ![m13](monsters/frost-highlands/crystal-wolf/side.png) | ![r13](monsters/frost-highlands/crystal-wolf/back.png) |
| M015 | [极寒幼龙](monsters/frost-highlands/ice-dragon/) | ![f14](monsters/frost-highlands/ice-dragon/front.png) | ![m14](monsters/frost-highlands/ice-dragon/side.png) | ![r14](monsters/frost-highlands/ice-dragon/back.png) |

## 前端使用

manifest.json 中的 runtime 以试玩版资源键为索引，记录中文或角色名称、相对路径、宽高和 Git blob SHA。genesis 按创世种族编号排列。更新独立图片后需同步重建离线 HTML 内嵌资源。

使用 WASD 或方向键移动，Shift 加速，E 互动，B 查看背包。点击宠物可以放养或召回。
