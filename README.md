# <img src="art/brand/BlockShire-sprout.svg" width="32" height="32" align="center" alt=""> Blockshire

像素风全链农场养成游戏。  
A pixel-art, fully on-chain farming game.

[最新合约代码 · Contracts](https://github.com/kKAqua/Blockshire/tree/qa-002/contracts/contracts/src) · [测试与复现 · Tests](https://github.com/kKAqua/Blockshire/tree/qa-002/contracts/contracts) · [QA-001 · PR #1](https://github.com/kKAqua/Blockshire/pull/1)

## Base Sepolia · qa-001

[合约地址和 11 笔交易 · Deployment registry](deployments/84532/qa-001/README.md) · [当前轮次 · Current round](deployments/84532/current.json) · [ABI](deployments/84532/qa-001/abi.json) · [只读复测 · Read-only replay](deployments/84532/qa-001/replay.py)

2026-12-15 已完成部署。在区块 72,037,525 核对了 13 处运行时代码及合约绑定。剩余 13 个席位。仅限本轮 MockUSDC 或 MockUSDT。激活、1,000 SEED 奖励和三次抽卡请求已分别模拟。真实回调与领取待验收，两个回收池余额均为零。

Deployed on 15 December 2026. At block 72,037,525, runtime hashes and links matched across 13 addresses. All 13 seats remained open. Only the two mock tokens are accepted. Activation, the 1,000 SEED grant and three requests passed in simulation. Live callbacks and claims are pending. Both buyback reserves were empty.

## 游戏机制与经济设计白皮书 · White paper v0.10

[简体中文](docs/MECHANICS.zh-CN.md) · [English](docs/MECHANICS.en.md) · [首轮部署与验收](docs/MECHANICS.zh-CN.md#s53) · [Deployment and checks](docs/MECHANICS.en.md#s53)

## QA-002 · NFT 属性与素材 · Traits and metadata

[生产物资与道具](docs/MECHANICS.zh-CN.md#genesis-inventory) · [水井与工具](docs/MECHANICS.zh-CN.md#well) · [牧场水槽](docs/MECHANICS.zh-CN.md#troughs) · [Farm and Items](docs/MECHANICS.en.md#genesis-inventory) · [Workshop API](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/INVENTORY.md)

[世代与发行](docs/MECHANICS.zh-CN.md#generation) · [Genesis 限量与自动铸造](docs/MECHANICS.zh-CN.md#draw-coverage) · [Genesis caps and delivery](docs/MECHANICS.en.md#draw-coverage) · [发行与身份接口 / Issuance and eligibility](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/GENERATIONS.md)

[六个系列与世代标签](docs/MECHANICS.zh-CN.md#collections) · [On-chain traits](docs/MECHANICS.en.md#onchain-traits) · [92 份展示文件 · Metadata](art/qa-002/nft/) · [索引 · Index](art/qa-002/nft/index.json) · [合约接口 · ABI guide](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/QA-002.md#collections)

每个激活钱包可免费抽取人物、房屋和农场各一次，不可加抽。按类各限 13 份，回调自动尝试铸造。[激活](docs/MECHANICS.zh-CN.md#s04) · [官方商城与回购](docs/MECHANICS.zh-CN.md#s21)

Each activated wallet gets one free request per category, without repeats. Each of the three categories has 13 copies and attempts automatic minting. [Activation](docs/MECHANICS.en.md#s04) · [Official store and buybacks](docs/MECHANICS.en.md#s21)

房屋与农场分别从 #0 编号，角色与宠物采用 ERC-721。每个系列独立设置展示目录。查询固有属性用 `traits(id)`，查询玩家当前生效值用 `Homestead.activeEffects(player)`。本轮仅在本地验证，Base Sepolia 仍运行 QA-001。

Houses and Farms have independent IDs starting at #0. Characters and pets use ERC-721. Each collection has its own display directory. Gameplay reads on-chain records. QA-002 runs locally. Base Sepolia remains on QA-001.

## QA-002 · 家园、牧场与卡面 · Homes, ranches and cards

[素材库 · Art library](art/qa-002/README.md) · [九种外景 · Exteriors](art/qa-002/README.md#exteriors) · [河边入口与牧场 · Gates and ranches](art/qa-002/README.md#ranches) · [九个房间 · Rooms](art/qa-002/README.md#rooms) · [NFT 卡面 · Portraits](art/qa-002/README.md#portraits) · [素材清单 · Manifest](art/qa-002/manifest.json)

[![翠绿平原的洋房 · Country Manor on Emerald Plains](art/qa-002/preview/1001-2000.webp)](art/qa-002/README.md#exteriors)

2026-12-16 · [白皮书第 9 节](docs/MECHANICS.zh-CN.md#s09)展示三种房型与三座农场的搭配，以及各房间的通行路线。穿过[河边小门](docs/MECHANICS.zh-CN.md#ranch-gate)可进入[对应的牧场](docs/MECHANICS.zh-CN.md#s15)。浏览器试玩使用本地数据，QA-001 的部署和资产记录保持不变。

16 December 2026 · [White paper §9](docs/MECHANICS.en.md#s09) covers the three homes, the three farms and the routes through each house. Follow the [riverside path](docs/MECHANICS.en.md#ranch-gate) to [each farm’s ranch](docs/MECHANICS.en.md#s15). The browser preview uses local data. The QA-001 deployment and asset records remain unchanged.

## v1 · 原版素材与离线试玩 · Original art and offline demo

[项目标志 · Logo](art/brand/) · [素材库 · Asset library](art/game-v1/) · [牧场总览 · Ranch overview](art/game-v1/preview/Ranch-Views.webp) · [装配与场景 · Equipped farm](art/game-v1/RANCHES.md) · [离线试玩 · Offline demo](art/game-v1/preview/Blockshire-Dragons.html)

下载 HTML 后用浏览器打开。通过「模拟装配」选择农场，牧场与秘境随当前装配切换。试玩不连接钱包。

Download the HTML and open it in a browser. The simulated farm slot selects one farm, ranch and scouting area. No wallet is required.

## 项目概览 · Project overview

[简体中文](docs/PROJECT.zh-CN.md) · [English](docs/PROJECT.en.md)

## 合约开发与验证 · Contracts and tests

[QA-002 · 892f1ac](https://github.com/kKAqua/Blockshire/tree/892f1ac7e79130c99daefadf0319ec6887c38571/contracts) · [跨区成交复现](docs/MECHANICS.zh-CN.md#s47) · [Regional trade replay](docs/MECHANICS.en.md#s47)

[多轮部署与试玩 · Deployment guide](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/ROUNDS.md) · [轮次实测](docs/MECHANICS.zh-CN.md#s52) · [Round replay](docs/MECHANICS.en.md#s52)

[市场合约 · Marketplace](https://github.com/kKAqua/Blockshire/blob/qa-002/contracts/contracts/src/Marketplace.sol) · [部分成交账本](docs/MECHANICS.zh-CN.md#s46) · [Partial fills](docs/MECHANICS.en.md#s46)

本地 EVM 已验证准入、抽卡、装配、16 种作物、11 种动物、15 种怪物的投喂配方、宠物 NFT、官方商城、回购和玩家市场。挂单资产留在卖家钱包中，成交时用 SEED 结算。QA-002 已通过 134 项 Solidity 测试、3 项生长计算检查和 7 项部署、钱包与图鉴测试。测试使用模拟支付币、可控随机数和 2% 测试费率。离线试玩已开放，完整客户端仍待接入。

Local EVM tests cover admission, draws, equipment, 16 crops, 11 ranch animals, 15 monster recipes, pet NFTs, the official store, buybacks and player trades. Listed assets stay with sellers until SEED settlement. All 134 QA-002 Solidity tests, three growth checks and seven deployment, wallet and catalog tests passed with mock payments, controlled random values and a local 2% fee. Client integration is pending.

同一钱包可参加多轮本地测试。每轮独立记录合约地址和 ABI，切换时校验链、轮次和合约绑定。使用 `npm run test:rounds` 复现。测试轮次与资产世代相互独立。

One wallet can join multiple local rounds. Each deployment exports addresses and ABIs. Switching verifies the chain, round ID and contract links. Run `npm run test:rounds` to replay. Test rounds are independent of asset generations.
