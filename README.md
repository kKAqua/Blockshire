# BlockShire · QA-002

[河畔集市 / River Market](web/market.html) · [家园](web/farm.html) · [创世抽卡](web/draw.html) · [新轮次合约](https://github.com/kKAqua/Blockshire/tree/qa-002/contracts/contracts) · [中文白皮书](https://github.com/kKAqua/Blockshire/blob/qa-002/river-market/docs/MECHANICS.zh-CN.md#river-market) · [White paper](https://github.com/kKAqua/Blockshire/blob/qa-002/river-market/docs/MECHANICS.en.md#river-market)

![河畔交易广场 / River Market](web/art/plaza/plaza.png)

## 本地试玩

在仓库根目录运行 `python3 -m http.server 8000 --directory web`，进入 [本地集市](http://localhost:8000/market.html)。无需钱包，物品、订单、余额与交付仅保存在当前标签页。浏览器使用本地模拟的 58 款已铸造物资和两秒一个区块的时钟。用帮助菜单切换中英文或推进一天。光照开关只改变画面。

点击人物、气泡或建筑即可自动走近，按 E 和附近的 NPC 对话。M 开地图，B 看背包，P 前往营地，F 回家园，G 从农场回到广场，H 隐藏界面。

| NPC | 地点 | 服务 |
| --- | --- | --- |
| Marina | 蓝灯酒馆 | 每日三项委托，普通畜产品买卖 |
| Fenrir | 果蔬摊 | 购买及回收作物，另售种子 |
| Void | 玩家市场 | 挂单、部分成交、撤单和模拟买家 |
| Flint | 加工铺 | 合成饲料和肥料，免费领用工具 |
| Aster | 商队营地 | 切换一只已装配的随行宠物 |
| Elowen | 北门 | 选择农场、房屋或牧场 |

## Integration and tests

Serve the `web` directory and open `market.html`. The scene is an offline prototype with no signer. Daily tasks mirror the new [Tavern contract](https://github.com/kKAqua/Blockshire/blob/qa-002/contracts/contracts/src/Tavern.sol). Only the new QA-002 contract branch contains that implementation. The contracts and deployments in this UI branch are historical.

- [requests.mjs](web/src/requests.mjs) derives the daily board from a simulated issuance history. Burned inventory stays in that history. Each completed delivery mints its stated reward. Ordinary sales spend the finite shop reserve instead.
- [goods.mjs](web/src/goods.mjs) tracks issuance, crafting, free claims and store balances. The first day includes one fertilizer delivery worth 16.15 SEED. The 25 SEED buffalo milk listing can satisfy a 32.22 SEED request once that day. Listed prices are examples.
- [orders.mjs](web/src/orders.mjs) simulates a noncustodial book and a separate buyer. Using the same goods outside an order invalidates its unfilled remainder.
- [settle.mjs](web/src/settle.mjs) accepts verified ethers v6 contracts at a specific block and constructs unsigned actions. The board reads the Seed contract. Switching a follower checks equipped slots and current pet ownership. The demo uses local state and does not submit these plans.
- Run `node --test tests/*.test.mjs` with Node 22 or later. Historical QA-001 wallet entry points are unchanged.

---

# BlockShire · QA-001

[进入游戏](https://kkaqua.github.io/Blockshire/) · [Base Sepolia 部署记录](deployments/84532/qa-001/README.md) · [GitHub Pages 发布记录](https://github.com/kKAqua/Blockshire/actions/runs/49590607453)

这是 QA-001 的版本存档。链 ID 为 84532。此分支不用于发布。

| 目录 | 内容 | 原始提交 |
| --- | --- | --- |
| [web](web/) | GitHub Pages 实际发布目录，含静态资源与前端配置 | [b2de20c](https://github.com/kKAqua/Blockshire/tree/b2de20cb36fbb67dba3382f33f4adf316ed01639) |
| [contracts](contracts/) | 部署版本对应的 Solidity 源码、构建配置和测试 | [3b43a64](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) |
| [deployments](deployments/84532/) | 合约地址、ABI、交易收据和验证记录 | [005013d](https://github.com/kKAqua/Blockshire/tree/005013db47c47f5e40a0dda9b8da984f9a203541/deployments/84532/qa-001) |

运行中的合约和玩家资产仍位于 Base Sepolia。测试网会继续出块。这里没有玩家钱包、私钥或浏览器本地存档。
