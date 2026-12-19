# 游戏前端

这里维护 GitHub 上当前可独立构建的游戏前端。首次整理来自 [Ver. 002 前端提交](https://github.com/kKAqua/Blockshire/tree/1d13f04e5be303f1d6c0b5f115c51cda9067ce5c/web)。[线上游戏](https://kkaqua.github.io/Blockshire/) 和本地钱包入口仍使用 Ver. 001，预览页面没有连接 RC1 合约。

[Ver. 002 玩家入口](https://kkaqua.github.io/Blockshire/ver-002/player.html) 使用独立的[玩家客户端](../contracts/ver-002/admin/player.mjs)和[九格农田](../contracts/ver-002/admin/garden.mjs)，与本轮 ABI 一起构建。实测范围包括激活、抽取、装配、工具、种植与 NPC 委托。下表的场景预览可单独查看，未接入该轮的交易。详见[实测步骤](../docs/MECHANICS.zh-CN.md#rc1-playtest)。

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
