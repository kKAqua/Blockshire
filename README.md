# Blockshire

像素风全链农场养成游戏。  
A pixel-art, fully on-chain farming game.

[最新合约代码 · Contracts](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts/src) · [测试与复现 · Tests](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts) · [PR #1](https://github.com/kKAqua/Blockshire/pull/1)

## 游戏机制与经济设计白皮书 · White paper v0.8

[简体中文](docs/MECHANICS.zh-CN.md) · [English](docs/MECHANICS.en.md) · [新增机制](docs/MECHANICS.zh-CN.md#s44) · [New mechanics](docs/MECHANICS.en.md#s44)

## 项目概览 · Project overview

[简体中文](docs/PROJECT.zh-CN.md) · [English](docs/PROJECT.en.md)

## 合约开发与验证 · Local contracts and tests

[版本快照 · 0636d7d](https://github.com/kKAqua/Blockshire/tree/0636d7d686be8e77116a45841e4b8dec3ef11a8a/contracts) · [跨区成交复现](docs/MECHANICS.zh-CN.md#s47) · [Regional trade replay](docs/MECHANICS.en.md#s47)

[市场合约 · Marketplace](https://github.com/kKAqua/Blockshire/blob/contracts/genesis-local-v1/contracts/src/Marketplace.sol) · [部分成交账本](docs/MECHANICS.zh-CN.md#s46) · [Partial fills](docs/MECHANICS.en.md#s46)

本地 EVM 已验证准入、抽卡、装配、16 种作物、11 种动物、15 种怪物的投喂配方、宠物 NFT、两类回收和玩家市场。挂单资产留在卖家钱包中，成交时用 SEED 结算。已通过 72 项 Solidity 测试和 3 项 JavaScript 检查。测试使用模拟支付币、可控随机数和 2% 测试费率。客户端和公开测试网部署待完成。

Local EVM tests cover admission, draws, equipment, 16 crops, 11 ranch animals, 15 monster recipes, pet NFTs, both buybacks and player trades. Listed assets stay with sellers until SEED settlement. All 72 Solidity tests and three JavaScript checks passed with mock payments, controlled random values and a local 2% fee. Client integration and public deployment are pending.
