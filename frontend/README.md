# 游戏前端

当前开发版为 [Ver. 004 RC3](ver-004/)，沿用 Ver. 003 已定稿的美术资源。[场景制作](https://kkaqua.github.io/Blockshire/editor/?version=004) → [Ver. 004 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review&version=004)。部署前可在 **Play scene → Practice** 选择 **Try automatic feeding** 演练喂食，或点 **Try shop restocking** 演练交易。详见[发布说明](ver-004/#editor)。

已部署版本为 [Ver. 003](ver-003/)。[场景制作](https://kkaqua.github.io/Blockshire/editor/) → [Ver. 003 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play) → [定稿核对](https://kkaqua.github.io/Blockshire/editor/?view=review)。使用[发布说明](ver-003/#editor)核对本机草稿与公开版本，旧版客户端继续分目录维护。

[Ver. 002](https://kkaqua.github.io/Blockshire/ver-002/play/) 使用 [ver-002/game/](ver-002/game/) 的游戏界面。完整构建、测试与设计发布流程见 [Ver. 002 开发说明](ver-002/README.md)。

[Ver. 001 原入口](https://kkaqua.github.io/Blockshire/) 和 [web/](web/) 保留旧版连接配置及独立场景。下表仅介绍这些独立页面。

| 页面 | 文件 | 用途 |
| --- | --- | --- |
| 游戏入口 | [web/index.html](web/index.html) | 读取 [当前轮次](web/public/current.json) 与配套 ABI |
| 抽卡 | [web/draw.html](web/draw.html) | [三类卡包的交互说明](web/DRAW.md) |
| 农场 | [web/farm.html](web/farm.html) | 检查农场、房屋、室内和人物移动 |
| 市场 | [web/market.html](web/market.html) | 检查广场、商铺、NPC 和场景交互 |

## 本地预览

在仓库根目录启动只绑定本机的静态服务，按上表的文件名打开页面，例如 [农场](http://127.0.0.1:8080/farm.html)。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory frontend/web
```

## 维护位置

- [web/src/](web/src/) 包含游戏逻辑、界面样式、场景与钱包交互。[tests/](tests/) 保存前端回归测试。
- [web/art/](web/art/) 保存运行时图片和清单。[brand/](brand/) 存放品牌标识，[preview/](preview/) 存放文档与后台引用的展示图。场景总览见[家园图鉴](ARTWORK.md)。
- NFT 定稿从 [nft/](../nft/) 查找。游戏可单独托管，因而保留所需运行时资源。Ver. 001 的美术清单与历史导出关联，更新前请先核对版本。
- 较新的[场景编辑器版本](../tools/editor/)独立发布，包含[酒馆素材](../tools/editor/art/tavern/)、[创世角色动画](../tools/editor/art/qa-002/characters/)和 NPC 编辑。工具间的工作区同步说明见 [tools/](../tools/)。保存的编辑器草稿需单独导出和验证，才会进入游戏版本。

在仓库根目录执行回归检查。最后的牧场渲染测试需要额外安装 `@napi-rs/canvas`。

```sh
node --test frontend/tests/*.test.mjs frontend/web/art/equipped.test.mjs
node frontend/web/art/verify.mjs
node frontend/web/art/test-ranch.cjs
```
