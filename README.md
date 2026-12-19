# Blockshire

## QA-002 · RC1 合约候选版

[操作说明](contracts/RC1.zh-CN.md) · [NPC 合约](contracts/src/NpcBoard.sol) · [管理后台和玩家任务板](contracts/admin/README.md) · [部署与恢复](contracts/ROUNDS.md)

本分支用于 QA-002 新轮次的验证，尚未在 Base Sepolia 部署。合约支持全部 NFT 类别的官方库存铸造、基础工具耐久与补购、NPC 业务分配、每日委托、按模块暂停和固定测试倍率。[原游戏链接](https://kkaqua.github.io/Blockshire/)继续使用原版本。

像素风全链农场养成游戏。  
A pixel-art, fully on-chain farming game.

[独立管理后台 · Admin console](contracts/admin/README.md) · [Genesis 预配置与动态天赋 · Genesis and live talents](contracts/TALENTS.md) · [Genesis 限量与自动铸造 · Automatic minting](contracts/GENERATIONS.md#draw-coverage) · [世代与商城 · Generations and store](contracts/GENERATIONS.md) · [水井、合成与铸造来源 · Inventory](contracts/INVENTORY.md) · [六个系列与链上加成 · Collections](contracts/QA-002.md#collections) · [NFT 素材库 · Metadata](https://github.com/kKAqua/Blockshire/tree/master/art/qa-002/nft) · [中文白皮书](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md#onchain-traits) · [English](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md#onchain-traits)

[QA-002 牧场合约 · Ranch](contracts/src/Ranch.sol) · [接口与验证 · Integration](contracts/QA-002.md) · [QA-002 测试 · Tests](contracts/test/Ranch.t.sol)

[QA-001 合约基线 · Baseline](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts/src) · [QA-001 测试 · Tests](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts) · [PR #1](https://github.com/kKAqua/Blockshire/pull/1)

## QA-002 · 酒馆与广场 / River Market

[委托规则与调用](contracts/GENERATIONS.md#tavern) · [Tavern.sol](contracts/src/Tavern.sol) · [Seed](contracts/src/GenesisAssets.sol) · [合约测试](contracts/test/Tavern.t.sol) · [前端](https://github.com/kKAqua/Blockshire/blob/qa-002/draw-ui/web/market.html) · [中文白皮书](https://github.com/kKAqua/Blockshire/blob/qa-002/river-market/docs/MECHANICS.zh-CN.md#tavern-requests) · [English](https://github.com/kKAqua/Blockshire/blob/qa-002/river-market/docs/MECHANICS.en.md#tavern-requests)

仅供新轮次。每 900 块从 Farm 与 Items 的首铸记录抽取三种物品。成功交付销毁物品并直接铸造 SEED。普通官方回购仍使用回购金库。新版已通过本地测试，未改动旧部署。

For fresh QA-002 rounds only. Every 900 blocks the board draws up to three distinct designs from Farm and Items issuance history. Delivery burns the goods and mints SEED directly to the player. Ordinary buybacks still spend reserves. The new contracts have been tested locally and are not deployed on a public network.

## Base Sepolia · qa-001

[合约地址和 11 笔交易 · Deployment registry](deployments/84532/qa-001/README.md) · [当前轮次 · Current round](deployments/84532/current.json) · [ABI](deployments/84532/qa-001/abi.json) · [只读复测 · Read-only replay](deployments/84532/qa-001/replay.py)

2026-12-15 已完成部署。在区块 72,037,525 核对了 13 处运行时代码及合约绑定。剩余 13 个席位。仅限本轮 MockUSDC 或 MockUSDT。激活、1,000 SEED 奖励和三次抽卡请求已分别模拟。真实回调与领取待验收，两个回收池余额均为零。

Deployed on 15 December 2026. At block 72,037,525, runtime hashes and links matched across 13 addresses. All 13 seats remained open. Only the two mock tokens are accepted. Activation, the 1,000 SEED grant and three requests passed in simulation. Live callbacks and claims are pending. Both buyback reserves were empty.

## 游戏机制与经济设计白皮书 · White paper v0.10

[简体中文](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.zh-CN.md) · [English](https://github.com/kKAqua/Blockshire/blob/master/docs/MECHANICS.en.md) · [首轮部署与验收](docs/MECHANICS.zh-CN.md#s53) · [Deployment and checks](docs/MECHANICS.en.md#s53)

## 项目概览 · Project overview

[简体中文](docs/PROJECT.zh-CN.md) · [English](docs/PROJECT.en.md)

## 合约开发与验证 · Contracts and tests

[版本快照 · 3b43a64](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [跨区成交复现](docs/MECHANICS.zh-CN.md#s47) · [Regional trade replay](docs/MECHANICS.en.md#s47)

[多轮部署与试玩 · Deployment guide](https://github.com/kKAqua/Blockshire/blob/3b43a649923b267494284aa636d60abc937f8cb2/contracts/ROUNDS.md) · [轮次实测](docs/MECHANICS.zh-CN.md#s52) · [Round replay](docs/MECHANICS.en.md#s52)

[市场合约 · Marketplace](https://github.com/kKAqua/Blockshire/blob/contracts/genesis-local-v1/contracts/src/Marketplace.sol) · [部分成交账本](docs/MECHANICS.zh-CN.md#s46) · [Partial fills](docs/MECHANICS.en.md#s46)

本地 EVM 已验证准入、抽卡、装配、16 种作物、11 种动物、15 种怪物的投喂配方、宠物 NFT、两类回收和玩家市场。挂单资产留在卖家钱包中，成交时用 SEED 结算。已通过 80 项 Solidity 测试、3 项生长计算检查和 6 项部署与钱包测试。测试使用模拟支付币、可控随机数和 2% 测试费率。客户端尚待开发。

Local EVM tests cover admission, draws, equipment, 16 crops, 11 ranch animals, 15 monster recipes, pet NFTs, both buybacks and player trades. Listed assets stay with sellers until SEED settlement. All 80 Solidity tests, three growth checks and six deployment and wallet tests passed with mock payments, controlled random values and a local 2% fee. Client integration is pending.

同一钱包可参加多轮本地测试。每轮独立记录合约地址和 ABI，切换时校验链、轮次和合约绑定。使用 `npm run test:rounds` 复现。测试轮次与资产世代相互独立。

One wallet can join multiple local rounds. Each deployment exports addresses and ABIs. Switching verifies the chain, round ID and contract links. Run `npm run test:rounds` to replay. Test rounds are independent of asset generations.
