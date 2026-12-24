# <img src="BlockShire-sprout.svg" width="36" height="36" align="center" alt=""> BlockShire

绿色像素芽苗 V3 为定稿。保留 16 × 16 网格，左叶略低，泥土用深棕色勾边。用于网页、创世卡背与导航。农作物图标单独维护。

The V3 sprout uses a lower left leaf and a brown soil outline. Keep the 16 × 16 grid for all sizes.

| 文件 · File | 用途 · Use |
| --- | --- |
| [SVG](BlockShire-sprout.svg) | 网页与白皮书标题 · Web and white paper headings |
| [512 × 512 PNG](BlockShire-sprout-512.png) | 透明底，适合文档和展示 · Transparent PNG for documents and presentations |
| [16 × 16 PNG](BlockShire-sprout.png) | 原始像素图 · Original sprite |

[中文白皮书](../../docs/MECHANICS.zh-CN.md) · [English white paper](../../docs/MECHANICS.en.md)

### BlockShire Pixel

游戏使用五格高的大写字母、等宽数字、小写字母和常用标点。聊天和地址保留原大小写，中文及其他未覆盖字符使用设备字体。主菜单石刻字沿用相同网格。

运行 `python3 frontend/brand/build-pixel.py` 需要 fontTools。脚本验证字形与数字宽度，并导出 [游戏字体样式](../ver-004/game/pixel.css) 和 [工具箱字体](../../tools/toolbox/studio/blockshire-pixel.woff)。场景沙箱和外层菜单共用内嵌字体，无需向外部字体服务发请求。
