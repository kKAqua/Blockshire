# Blockshire

像素风全链农场养成游戏。  
A pixel-art, fully on-chain farming game.

[最新合约代码 · Contracts](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts/src) · [测试与复现 · Tests](https://github.com/kKAqua/Blockshire/tree/contracts/genesis-local-v1/contracts) · [PR #1](https://github.com/kKAqua/Blockshire/pull/1)

## 游戏机制与经济设计白皮书 · White paper v0.7

[简体中文](docs/MECHANICS.zh-CN.md) · [English](docs/MECHANICS.en.md) · [新增机制](docs/MECHANICS.zh-CN.md#s38) · [New mechanics](docs/MECHANICS.en.md#s38)

## 项目概览 · Project overview

[简体中文](docs/PROJECT.zh-CN.md) · [English](docs/PROJECT.en.md)

## 合约开发与验证 · Local contracts and tests

[版本快照 · 6990f79](https://github.com/kKAqua/Blockshire/tree/6990f791863b26c1f26a17ad0beda658e6add3ac/contracts) · [神话驯服复现](docs/MECHANICS.zh-CN.md#s42) · [Mythic replay](docs/MECHANICS.en.md#s42)

本地 EVM 已验证准入、抽卡、装配、16 种作物、11 种牧场动物、15 种怪物的投喂配方、宠物 NFT 与两类回收。49 项 Solidity 测试、3 项 JavaScript 测试通过。测试使用模拟支付币和指定随机值。二级市场、客户端和公开测试网部署待完成。

Local EVM tests cover admission, draws, equipment, 16 crops, 11 ranch animals, 15 monster recipes, pet NFTs and both buybacks. All 49 Solidity and three JavaScript tests passed with mock payments and controlled randomness. Peer trading, the client and public testnet deployment are pending.
