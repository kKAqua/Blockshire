# BlockShire · Genesis

[中文白皮书 §8](../../../../docs/MECHANICS.zh-CN.md#s08) · [English white paper §8](../../../../docs/MECHANICS.en.md#s08) · [NFT metadata](../../nft/metadata/GenesisCharacters/) · [Manifest](../../manifest.json)

![The 13 finalized Genesis portraits and their individual background colors](Genesis-Portraits.png)

## 角色定稿 · Character designs

点击名字打开 1024 × 1024 卡面。每个 ZIP 含卡面、透明动作图、逐帧动画参数和角色配方。版本号仅表示该角色在 Studio 的定稿次数。NFT 链接包含游戏加成，配方中的组件编号用于组装外观。

Select a name for its full portrait. Each ZIP contains the portrait, transparent sprite sheet, motion data and Studio recipe. The revision identifies a saved design within that token. The NFT JSON also includes gameplay effects.

| ID | 角色 · Character | 种族 · Race | Revision | 动作 · Motion | 文件 · Files |
|---|---|---|---:|---|---|
| 0 | [Aqua](00-aqua.png) | Human | 2 | [PNG](../aqua/0-sheet.png) · [JSON](../aqua/0-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/0.json) · [ZIP](00-aqua.zip) |
| 1 | [Elowen](01-elowen.png) | Elf | 1 | [PNG](../elowen/1-sheet.png) · [JSON](../elowen/1-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/1.json) · [ZIP](01-elowen.zip) |
| 2 | [Kael](02-kael.png) | Drakari | 1 | [PNG](../kael/2-sheet.png) · [JSON](../kael/2-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/2.json) · [ZIP](02-kael.zip) |
| 3 | [Luna](03-luna.png) | Lunari | 2 | [PNG](../luna/3-sheet.png) · [JSON](../luna/3-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/3.json) · [ZIP](03-luna.zip) |
| 4 | [Orion](04-orion.png) | Flugel | 2 | [PNG](../orion/4-sheet.png) · [JSON](../orion/4-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/4.json) · [ZIP](04-orion.zip) |
| 5 | [Nyx](05-nyx.png) | Vampire | 2 | [PNG](../nyx/5-sheet.png) · [JSON](../nyx/5-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/5.json) · [ZIP](05-nyx.zip) |
| 6 | [Flint](06-flint.png) | Dwarf | 1 | [PNG](../flint/6-sheet.png) · [JSON](../flint/6-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/6.json) · [ZIP](06-flint.zip) |
| 7 | [Marina](07-marina.png) | Maridian | 5 | [PNG](../marina/7-sheet.png) · [JSON](../marina/7-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/7.json) · [ZIP](07-marina.zip) |
| 8 | [Fenrir](08-fenrir.png) | Wildkin | 2 | [PNG](../fenrir/8-sheet.png) · [JSON](../fenrir/8-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/8.json) · [ZIP](08-fenrir.zip) |
| 9 | [Flora](09-flora.png) | Floralis | 1 | [PNG](../flora/9-sheet.png) · [JSON](../flora/9-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/9.json) · [ZIP](09-flora.zip) |
| 10 | [Zero](10-zero.png) | Automata | 2 | [PNG](../zero/10-sheet.png) · [JSON](../zero/10-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/10.json) · [ZIP](10-zero.zip) |
| 11 | [Yuki](11-yuki.png) | Nivara | 1 | [PNG](../yuki/11-sheet.png) · [JSON](../yuki/11-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/11.json) · [ZIP](11-yuki.zip) |
| 12 | [Void](12-void.png) | Aetherborn | 2 | [PNG](../void/12-sheet.png) · [JSON](../void/12-motion.json) | [NFT](../../nft/metadata/GenesisCharacters/12.json) · [ZIP](12-void.zip) |

## 方向与动作 · Directions and motion

[四向对照图 · Direction chart](Genesis-Views.png) · [分方向 PNG · Individual sprites](../../README.md#characters)

用每张图的 `cell` 和 `anchor` 对齐脚底。前四行依次为正面、左侧、背面、右侧，每行有两帧待机和八帧行走。常规图的后三行供正面和左右侧的长待机使用。按动作 JSON 中的帧序和时间播放。

Use each layout's cell and foot anchor. Rows 1–4 face front, left, back and right. The first two columns are idle frames and the remaining eight form a walk cycle. The standard grid adds three extended idle strips. Use the motion JSON for playback.

| 版本 · Version | Cell | Anchor | Sheet |
|---|---|---|---|
| #0–9, #11–12 | 32 × 42 | 16, 40 | 320 × 294 |
| #10 Zero · 定稿 / Saved design | 40 × 58 | 20, 57 | 400 × 232 |
| #10 Zero · [统一规格 / Studio v29](../zero/v29/10-sheet.png) · [Motion](../zero/v29/10-motion.json) | 32 × 42 | 16, 40 | 320 × 294 |

## 组件 · Components

[下载组件包 · Component library](Genesis-Components-v29.zip) · [按编号查找 · Component IDs](components.json)

组件包保留 81 个可组合组件和一个固定的 Automata 种族，按类别和编号分目录。每个角色的配方位于 `selections/<id>.json`。服饰和头饰可以卸下。自定义发色以配方中的 `hex` 为准。Zero 仅含种族组件。

The archive groups the 81 modular components and fixed Automata by category and number. Read `catalog.json` for layer order and variant sheets, `Race/fixed.json` for Zero and `selections/` for the 13 final selections. Use each custom dye's hex value. Only outfits and headwear can be removed.

## 来源与校验 · Verification

13 份配方均对应 Studio 最新定稿。#7、#8、#9、#11 的 ZIP 与 Studio 记录的 SHA-256 一致。其余九份按定稿时的组件和渲染版本重建，源码与当时的部署包复现结果一致，ZIP 校验值与存档记录不同。清单分别记录 Studio 原始校验值和本次发布文件的校验值。

All 13 recipes follow the saved Studio selections. ZIP hashes for #7, #8, #9 and #11 match the Studio records. The other nine bundles were reconstructed using the original renderer versions. The source and deployed builds reproduced the same files, but their ZIP digests differ from the stored hashes. The manifest records both digests.

Run `node art/qa-002/characters/genesis/verify.mjs` from the repository root to check the assets, metadata and white papers. This release does not change on-chain ownership, bonuses or BaseURIs.
