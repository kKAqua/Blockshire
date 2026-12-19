# BlockShire · Character Studio

[下载独立版 · Portable ZIP](https://github.com/kKAqua/Blockshire/blob/ebc47d2ef55981fce8b240a695e76f46fa714ca9/studio/BlockShire-Character-Studio-v29.zip) · [角色定稿与动作](../../nft/ver-002/characters/genesis/README.md) · [组件索引](../../nft/ver-002/characters/genesis/components.json) · [English setup](#local-setup)

![BlockShire Genesis characters](../../nft/ver-002/characters/genesis/Genesis-Portraits.png)

## 打开与编辑

请检出完整仓库，保留 `nft/components/` 和 `nft/ver-002/characters/genesis/`。使用 Node.js 22.13 或更高版本。无需安装 npm 依赖，运行时可断网。在仓库根目录执行以下命令。

```sh
node tools/character-studio/server.mjs --open
```

默认地址为 [127.0.0.1:4177](http://127.0.0.1:4177/)。在终端按 Ctrl+C 可停止服务。上方的 v29 独立压缩包保留旧目录结构。使用该包时，请按包内 `START-HERE.txt` 启动，或用 macOS 的 `Start.command`、Windows 的 `Start.cmd`。

1. 在 Generation、Token ID 选择 Genesis #0–12。Library 可查看已保存的版本。点击 Load in Studio 可继续调整。
2. 修改姓名、背景及人物组件。用四个朝向、Idle、Walk 和 Compare 检查装配。只有服饰和头饰可以卸下，Zero 仅允许调整姓名和背景。
3. 点击 Finalize，核对预览后确认。新版本会追加到本地素材库，原版仍可追溯。浏览器中的草稿可优先显示，重新载入已存版本可覆盖当前草稿。
4. 在 Library 下载 Full ZIP，内含角色配方、头像、透明动作图和动画参数。Export 用于导出当前预览。

本地版预载 GitHub 中的 13 份 Genesis 定稿，保留各自的修订号。Reference 使用已发布的 Genesis 头像和四向图。原版 Zero 的存档为 40 × 58，编辑器按 v29 的 32 × 42 规格预览新版本。历史压缩包的重建情况见[校验说明](../../nft/ver-002/characters/genesis/README.md)。账号、线上历史修订、浏览器草稿和密钥不随便携版分发。线上 Studio、本地数据库、GitHub 和链上数据分别保存，任何一处的编辑均不会自动发布到其他位置。

## 备份与恢复

从旧版迁移时，先关闭旧服务并备份 `studio/character/data/studio.sqlite`，再将备份复制到新位置。目标位置如有现存数据，请先单独备份。

正式保存的本地版本位于 `tools/character-studio/data/studio.sqlite`，数据库同时保存配方和 ZIP 文件。以下命令在 `tools/character-studio/backup/` 下生成带时间的 SQLite 副本。请把需要保留的副本存到仓库之外。

```sh
node tools/character-studio/server.mjs --backup
```

恢复时先停止服务，另存当前数据库，再把备份复制为 `tools/character-studio/data/studio.sqlite` 后重启。旧版本的角色可从 Library 重新装入。草稿只在原浏览器中保存，切换设备前应先定稿或导出。

## 维护与扩展

| 任务 | 入口 | 要点 |
|---|---|---|
| 新角色与世代 | [generations.mjs](public/generations.mjs) | 为新世代分配独立的正整数 ID，向其 tokens 添加角色。保留 Genesis 的 13 个编号。 |
| 新组件 | [model.mjs](public/model.mjs)、[catalog.json](../../nft/components/catalog.json) | 保留既有 code 与索引。按类别追加编号和名称，补齐调色板、校验信息、素材包与预览选择器。 |
| 像素与遮挡 | [human.mjs](public/human.mjs)、[fixed-races.mjs](public/fixed-races.mjs) | 正侧背共用落脚点，左侧镜像，避免遮挡五官或越界。Automata 走固定种族逻辑。 |
| 界面与导出 | [index.html](public/index.html)、[review.mjs](public/review.mjs)、[export.mjs](public/export.mjs) | 保持英文操作界面，检查各方向的静止和动作帧。 |
| 定稿与属性 | [traits.mjs](public/traits.mjs)、[archive.mjs](lib/archive.mjs)、[storage.mjs](lib/storage.mjs) | 以世代、角色 ID、修订号定位，保留旧版导出，防止并发覆盖。 |

组件的完整目录和绘制素材收录于 [Genesis-Components-v29.zip](../../nft/ver-002/characters/genesis/Genesis-Components-v29.zip)。本地源码中的 catalog 只保留编辑器校验所需的字段。新增素材后同步维护完整组件包与本地目录。新增世代可编辑空槽位，首次定稿从修订 1 开始。Genesis 的导入清单 [genesis.json](genesis.json) 仅用于首次载入，更新时不会替换已经保存的角色。

## Local setup

Clone the complete repository, including `nft/components/` and `nft/ver-002/characters/genesis/`. From the repository root, run `node tools/character-studio/server.mjs --open` with Node.js 22.13 or newer. No npm install or network access is needed. The editor listens only on the loopback interface. Set `STUDIO_PORT` to choose another port. The archived v29 ZIP has its own layout. Follow `START-HERE.txt` inside the extracted archive.

The local library imports the 13 published designs once. Finalize appends a revision. Use Library to retrieve an earlier version or download a bundle. The local library is separate from the hosted editor. To transfer all local revisions, run `node tools/character-studio/server.mjs --backup` and copy the resulting snapshot to the destination's `tools/character-studio/data/studio.sqlite` while the server is stopped. Preserve the previous database first.

## Tests

```sh
node tools/character-studio/tests/restore.mjs
node --test "tools/character-studio/tests/*.mjs"
```

The restore test runs in a temporary directory. It checks the 13 selections, 65 downloads, revision conflicts, restart and SQLite restoration. The remaining tests cover the modular and fixed character renderers. Pixelify Sans is bundled with its [OFL license](public/OFL.txt).
