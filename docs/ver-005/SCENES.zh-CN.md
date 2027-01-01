# BlockShire Ver. 005 场景制作

## 从工具箱开始

005 练习包的工具箱提供三个入口。立体场景编辑器负责制作，场景试玩读取最近一次发布，005 练习联调允许场景打开游戏面板。三者在同一来源下运行。静态包保存在当前浏览器，私人云端工作区按用户保存，两边可以用工程 JSON 交换内容。

1. 打开「立体场景编辑器」，选择「溪谷集市」。选中酒馆，在属性中打开「模型拆解」，把显示高度调到 24 可以查看一楼。转动模型查看梁柱、楼梯和门洞。「应用剖面」会把这个高度保存在这一个实例上。
2. 从组件库拖到地图上，或选一个组件再点击地图连续放置。选中已有对象后可拖动、改坐标、配色或锁定。手机上用顶部的组件和属性按钮展开侧栏，双指缩放。长按空格拖动或选择手形工具平移。
3. 在「地形」里画路、铺地板或挖河。河流和深渊阻挡移动，木板可以铺桥。旋转长方形建筑会交换占地长宽。物件高度和剖面不会修改占地。拱门保留中间通道。
4. 新建一张地图，选择入口物件的目标场景。另设一个回程入口。每张图只有一名旅人，代表进入时的出生点。交互可以是原地对话或切换地图。单图校验不要求每张草稿图都能从首页到达，发布前请实际跑一遍往返路线。
5. 在「练习交互」里选择任务、背包等入口。写好独立试玩时的替代台词。例如集市村民在联调时打开任务，矿洞宝箱打开背包。面板消息无交易参数，不连接钱包。桌面用 WASD 移动，靠近按 E，或者直接点击地面、人物或建筑自动寻路。
6. 「保存」只提交一个版本。「保存并发布」完成检查后更新对应的试玩页。重新打开试玩页可核对。版本记录中的「恢复」先载入草稿，再次发布才替换试玩版本。正式站、合约和 NFT 库都不会变化。
7. 顶部更多菜单可导入或导出工程 JSON，导出全图 PNG 或独立试玩 HTML。HTML 包含当前通过校验的工程，可离线打开，无需游戏账户。跨设备协作建议使用 JSON，导入时请先备份当前工程。

静态版默认保存最近 20 条记录并额外保留最近发布版。容量受浏览器配额限制。云端显示最近 30 条。若其他窗口抢先保存，先导出本机工程再重新载入，避免覆盖别人的版本。清除站点数据会清除静态版本与未保存的本机草稿。

| 快捷键 | 操作 |
| --- | --- |
| V / H / B / E | 选择、平移、笔刷、擦除 |
| G / C | 网格、碰撞 |
| R / Q / F | 旋转物件、旋转视角、镜头回中 |
| Ctrl 或 Command + D / S | 复制、保存 |
| Ctrl 或 Command + Z / Shift + Z | 撤销、重做 |
| P / Esc | 切换试玩、退出当前操作 |

## 工程结构

- [地图模型](../../tools/ver-005/editor/world/world.mjs)定义地块、占地、出生点、寻路、示例与校验。[渲染器](../../tools/ver-005/editor/world/renderer.mjs)从长方体几何计算可见面和深度，缓存像素结果，再按位置合成并处理遮挡。
- [建筑](../../tools/ver-005/editor/world/models-buildings.mjs)、[道具与人物](../../tools/ver-005/editor/world/models-props.mjs)、[自然物](../../tools/ver-005/editor/world/models-nature.mjs)提供模型。增加组件时使用唯一键，声明名称、占地宽深和几何构造函数。1 格为 16 个体素。模型不接收账户、权限或链上写入函数。
- [练习入口](../../frontend/ver-005/game/practice-scene.mjs)仅允许当前同源练习窗口打开白名单面板。现有农场、牧场、室内、钱包交易流程保留。新地图不会替换已部署的链游世界或创建付费权限。
- [游戏会话接口](../../frontend/ver-005/game/game-sdk.mjs)管理读取、确认、恢复与关闭。[生产规则](../../frontend/ver-005/game/production-rules.mjs)供玩家端和三个工具复用。开发期引用统一来源，打包时复制到独立静态目录。
- [构建入口](../../scripts/ver-005/stage.mjs)读取版本目录，复用共享素材和工具文件，不在构建时改写玩法。合约与前端源码均已按本轮展开。正式部署仍需独立检查目标网络、清单和运行时代码。

## 本地构建与验证

从仓库根目录运行。完整打包需要 Node.js、npm、Foundry 与 Solidity 0.8.30。目标目录须为新目录。浏览器脚本使用 playwright-core 和 Chromium，非标准安装路径可通过 CHROMIUM_PATH 指定。

```sh
node scripts/check-repository.mjs
node --test tools/ver-005/editor/world/world.test.mjs
node scripts/ver-005/world-browser.mjs
node scripts/ver-005/status-browser.mjs
node scripts/ver-005/water-browser.mjs
node scripts/ver-005/check.mjs
node scripts/ver-005/package-tools.mjs /tmp/blockshire-005-site
python3 -m http.server 8090 --bind 127.0.0.1 --directory /tmp/blockshire-005-site
```

访问本机 8090 端口的 /toolbox/。制作页为 /editor/world/，只读页为 /ver-005/scenes/，联调入口为 /ver-005/play/editor.html?world=1。打包不包含正式部署清单。
