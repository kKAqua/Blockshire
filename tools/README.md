# BlockShire 工具箱

[打开在线工具箱](https://kkaqua.github.io/Blockshire/toolbox/) · [查看共享素材](https://kkaqua.github.io/Blockshire/toolbox/assets/) · [游戏入口](https://kkaqua.github.io/Blockshire/)

| 用途 | 本仓库位置 | 在线入口 |
| --- | --- | --- |
| 工具箱首页 | [toolbox/](toolbox/) | [Toolbox](https://kkaqua.github.io/Blockshire/toolbox/) |
| 场景、交互点和 NPC 编辑 | [editor/](editor/) | [Scene Editor](https://kkaqua.github.io/Blockshire/editor/) |
| 角色、房屋和宠物编辑 | [toolbox/studio/](toolbox/studio/) | [NFT Studio](https://kkaqua.github.io/Blockshire/toolbox/studio/) |
| Ver. 004 运营管理与配置 | [admin/](../contracts/ver-004/admin/) | [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/) |
| 查看工具间共享的素材 | [toolbox/assets/](toolbox/assets/) | [Assets](https://kkaqua.github.io/Blockshire/toolbox/assets/) |

## 三个工具如何协作

[Dashboard](https://kkaqua.github.io/Blockshire/ver-004/) 管理参数和天赋。进入「系统 → 部署草稿」保存并同步后，Studio 和 Editor 可读取配置。沙盒调整为临时试算，宠物试算可单独发送至 Editor。Studio 管理美术与展示属性，定稿后同步给其他工具。Editor 保存场景引用，总览按不同款式统计引用数，并列出配置保存后又更新过的定稿。

同步范围是同一浏览器中同一站点的页面。保存不会发布游戏或提交链上交易。[原管理入口](https://kkaqua.github.io/Blockshire/toolbox/admin/) 会保留查询参数并跳转到新管理台。[旧版资料](https://kkaqua.github.io/Blockshire/toolbox/admin/legacy.html) 仍可单独打开。

## 宠物动作和秘境预览

[Pet Studio](https://kkaqua.github.io/Blockshire/toolbox/studio/?asset=Wildlife%2F1%2F12) 提供全部 15 种宠物的正面、侧面和背面。Motion 并排播放 Idle 与 Walk。每个方向每组 8 帧，Idle 每帧 220 毫秒，Walk 每帧 110 毫秒。点击单格放大后可单独逐帧检查。每条动画可用 8 格横排的 PNG 或 WebP 替换。替换某个方向的静态图会清空该方向原有的两条动画。Composition 中修改卡面不会改动场景动作。

[Editor 遭遇预览](https://kkaqua.github.io/Blockshire/editor/?view=encounters&version=004&asset=Wildlife%2F1%2F12) 使用相同的试作图，保留原始 v1 图鉴。Studio 的 Save draft 只存草稿，Finalize 后同一浏览器的 Editor 使用新定稿。Scene layout 可按物种保存位置与尺寸。选择角色、场景和访客后点击怪物即可走近投喂。Preview result 默认演示驯服成功，可选择按概率模拟、投喂失败、超时或空场。此处不校验真实收获记录，不读写链上资产或正式试玩存档。

在仓库根目录使用 `node --test tools/toolbox/studio/pets.test.mjs` 检查帧边界、方向、动作和预览配方。

## Ver. 004 RC4 自动喂食与库存演练

[场景制作](https://kkaqua.github.io/Blockshire/editor/?version=004) → [Ver. 004 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review&version=004)。默认入口仍对应已部署的 Ver. 003，可在 Editor 顶部另开一个版本进行对照。两版读取同一份场景和 NFT 定稿，练习进度与链上交易相互独立。

在 **Play scene → Practice** 中选择 **Try automatic feeding**，给同栏三只鸡存入 6 餐，快进一小时查看扣粮。收齐鸡蛋后再存 6 餐，快进 24 小时可取回剩下的 3 餐。独立示例不会扣除链上余额。

[动物照料](../docs/ver-004/#care) · [官方商店规则](../docs/ver-004/#store) · [NFT 管理沙盒](https://kkaqua.github.io/Blockshire/ver-004/#nfts) · [部署准备](https://kkaqua.github.io/Blockshire/ver-004/usdc-deploy/) · [部署手册](../contracts/ver-004/ROUNDS.md)

## 农牧参数联调

在 [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/?asset=Farm%2F1%2F5000#nfts) 的 NFT 管理中调整农牧规则，选择「同步到工具箱」，核对差异后确认。此操作只写入当前浏览器的同源工作区。[NFT Studio 全部资产](https://kkaqua.github.io/Blockshire/toolbox/assets/?asset=Farm%2F1%2F5000) 只读显示 16 种种子与 11 种领养券的适用属性。[Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 的鸡和小麦演练随参数更新。库存、交易签名、游戏进度、部署草稿及每日用量保持独立。跨设备需单独迁移工作区。

## Ver. 003 设计与部署

[场景制作](https://kkaqua.github.io/Blockshire/editor/) → [Ver. 003 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review)。保存只影响本机项目。公开游戏使用最后一次定稿。详见[前端发布步骤](../frontend/ver-003/#editor)。

[RC5 部署记录](../deployments/84532/ver-003-rc5/) · [NFT 管理](https://kkaqua.github.io/Blockshire/ver-003/#nfts) · [公开游戏](https://kkaqua.github.io/Blockshire/ver-003/player.html)

## Ver. 002 链上实测

[部署测试轮次](https://kkaqua.github.io/Blockshire/ver-002/deploy/) · [运营后台](https://kkaqua.github.io/Blockshire/ver-002/) · [玩家入口](https://kkaqua.github.io/Blockshire/ver-002/play/)

[Ver. 002](../deployments/84532/qa-002/) 使用 1×。玩家连接钱包后自动加载。运营人员仍可在后台选择部署记录。旧版客户端和部署记录继续独立保留。

同一浏览器中，部署页可以载入 Dashboard 保存的 Genesis 草稿。核对配置摘要后才能用于新轮次。NFT Studio 定稿的角色图片可用于本地展示。场景调整仍由 Editor 保存。修改草稿不会更改既有合约的属性、元数据地址或公开游戏。

## 开发与发布

主干的工具、Ver. 004 前端、合约或 NFT 更新会触发[工具箱发布](../.github/workflows/toolbox.yml)。工作流构建独立的 `ver-004/ops/`，在同一浏览器中测试联动后，将三个工具合并到一次 Pages 提交。通过 [sync.json](https://kkaqua.github.io/Blockshire/toolbox/sync.json) 核对来源提交和目录摘要。工具发布保留历史轮次、签名部署包和主游戏入口。若已有绑定轮次则终止自动覆盖，另行审核版本迁移。

- [editor/](editor/) 与 [toolbox/](toolbox/) 采用[线上版本的目录结构](https://github.com/kKAqua/Blockshire/tree/07a6e5db7b3e41f73f6d43128561634ec27ac2b2)。编辑器包含打包后的 [app.html](editor/app.html)。两者在发布时保持同级，以保留工具跳转、素材路径和已有书签。
- [bridge.js](toolbox/bridge.js) 负责工具间的数据交换，[catalog.js](toolbox/catalog.js) 提供素材目录。联调时请使用同一浏览器、协议、主机和端口。浏览器里的工作区与 Git 提交分别保存。
- [character-studio/](character-studio/) 是带 SQLite 存储、导出和恢复功能的本地开发版。使用说明见[本地工作室](character-studio/README.md)。数据库和备份保留在本机。
- [Ver. 002 运营后台与游戏客户端](../contracts/ver-002/admin/) 跟随合约版本构建。按[后台说明](../contracts/ver-002/admin/README.md)构建并将产物放在站点根目录下的 `ver-002/`，与 `toolbox/` 同级。

## 本地联调

从仓库根目录运行以下命令，再打开[本地工具箱](http://127.0.0.1:8081/toolbox/)。

```sh
python3 -m http.server 8081 --bind 127.0.0.1 --directory tools
```

验证三个工具之间的跳转、带参数的场景链接、素材读取和保存后刷新。提交定稿时同步核对 [NFT 索引](../nft/ver-003/index.json) 和[游戏运行时素材](../frontend/web/art/)。

发布创作工具时仅选取 `editor/` 和 `toolbox/` 两个站点目录。保留 `gh-pages` 的根游戏、`.nojekyll`、原有资源和配置。本地工作室的服务端文件、工作区、数据库和备份不进入站点。
