# BlockShire · Ver. 002 RC1 · Base Sepolia

[玩家入口](https://kkaqua.github.io/Blockshire/ver-002/player.html) · [运营后台](https://kkaqua.github.io/Blockshire/ver-002/) · [部署清单](manifest.json) · [ABI](abi.json) · [玩家实测步骤](../../../docs/MECHANICS.zh-CN.md#rc1-playtest)

2026 年 12 月 19 日，测试轮次 `qa-002` 完成部署。21 笔交易均已确认，部署页通过回执和合约状态复核。Ver. 001 的[记录](../qa-001/)和[游戏入口](https://kkaqua.github.io/Blockshire/)保持独立。

## 加入本轮

在钱包中选择 Base Sepolia（84532）。点击 **Join a round**，选择 **Use published round · Base Sepolia**，核对下表中的 Genesis 地址后连接普通玩家钱包。在运营后台选择「使用已发布轮次 · Base Sepolia」。也可手动导入本目录下的 `manifest.json`。加入本轮无需再次部署。

| 项目 | 链上记录 |
| --- | --- |
| 轮次 ID | `0x33bf1645d835ea9cd42d8c31dca401502db937d7edb069377f1fa2bf240f680b` |
| 区块范围 | 73,741,233 至 73,744,208 |
| 游戏时间 | 1×，一个游戏日约 30 分钟 |
| 初始配置 | [Dashboard 预设](../../../contracts/ver-002/config/genesis.dashboard.json) |
| Genesis 摘要 | `0x6bca40a778f2c1aa919fe3b96c5687767f368d7996895a1beaf194aa0b12534e` |
| 初始随机数预算 | 0.0039 测试 ETH，单次上限 0.0001 测试 ETH |
| 激活币种 | 本轮 MockUSDC 或 MockUSDT |
| 交易消耗 | 21 笔合计 88,089,884 Gas，实际费用以回执为准 |

## 主要合约

| 合约 | Base Sepolia 地址 |
| --- | --- |
| Genesis | [`0xa05355c671eE51169C57B69DD506fdd750e1109B`](https://sepolia.basescan.org/address/0xa05355c671eE51169C57B69DD506fdd750e1109B) |
| RoundPolicy | [`0x600f93Ba8bCA4D87D5a820b3F404f0cFC9BE314E`](https://sepolia.basescan.org/address/0x600f93Ba8bCA4D87D5a820b3F404f0cFC9BE314E) |
| Homestead | [`0xbeEaFB6F55A5d9c5C134CB970cF24d0999C96098`](https://sepolia.basescan.org/address/0xbeEaFB6F55A5d9c5C134CB970cF24d0999C96098) |
| Workshop | [`0x61163C013D47e7f51d61Ae54Af6dD7d3a98930f8`](https://sepolia.basescan.org/address/0x61163C013D47e7f51d61Ae54Af6dD7d3a98930f8) |
| NpcBoard | [`0xE31538dCE305D8767fcC9B7Db6f79C600862d9ec`](https://sepolia.basescan.org/address/0xE31538dCE305D8767fcC9B7Db6f79C600862d9ec) |
| Marketplace | [`0xE3a6e2d89112E1C548CF00D874169555E86c34a0`](https://sepolia.basescan.org/address/0xE3a6e2d89112E1C548CF00D874169555E86c34a0) |
| OfficialStore | [`0x3Cc346E3c696cffebd8E4B63DeC6816D7b5Eca9c`](https://sepolia.basescan.org/address/0x3Cc346E3c696cffebd8E4B63DeC6816D7b5Eca9c) |
| Seed | [`0xBbe9dbC33E220b31dfB9bbED69e116C815F52e54`](https://sepolia.basescan.org/address/0xBbe9dbC33E220b31dfB9bbED69e116C815F52e54) |
| RoundRandomness | [`0x0A8914B2C7e0f3da6c5417a7D8b3104819f51FF8`](https://sepolia.basescan.org/address/0x0A8914B2C7e0f3da6c5417a7D8b3104819f51FF8) |
| MockUSDC | [`0x5A1B5Fe8C541637F6249A894770adEff1fA58e1E`](https://sepolia.basescan.org/address/0x5A1B5Fe8C541637F6249A894770adEff1fA58e1E) |
| MockUSDT | [`0x590c93D8CB0b55133Ca795F1169540BEd9C1c77A`](https://sepolia.basescan.org/address/0x590c93D8CB0b55133Ca795F1169540BEd9C1c77A) |

清单包含 35 个地址和对应的运行时代码哈希，其中包括外部随机数服务 Wrapper。合约创建交易核对部署者和初始化数据。经转发的调用可显示其他交易发送方，部署页另核对合约事件、关联地址和所有者。实测玩家抽取和随机数回调需分别记录。

## 交易索引

| 序号 | 操作 | 区块 | 回执 |
| --- | --- | ---: | --- |
| 1 | `RoundFactory` | 73741233 | [0xa6b3cc2fab…86e51b](https://sepolia.basescan.org/tx/0xa6b3cc2fab66403b0cf0dc6dc0c6291e6deabec21883da1ce981c8e45186e51b) |
| 2 | `RoundRandomness` | 73741324 | [0x097d6e0aab…09d01c](https://sepolia.basescan.org/tx/0x097d6e0aab3aa48cf92240add2eac5a5016758bf34b86ee136acc4382809d01c) |
| 3 | `MockUSDC` | 73741389 | [0x44e4a62d09…7bffc5](https://sepolia.basescan.org/tx/0x44e4a62d091af1190ba62591ac4e6400862994bf0abc1db3ff969a60167bffc5) |
| 4 | `MockUSDT` | 73741726 | [0x8919ac8b83…0f0b62](https://sepolia.basescan.org/tx/0x8919ac8b834e978b914d2b6a8aad5a12f5517ad825fae65521199bbc9e0f0b62) |
| 5 | `Genesis` | 73741907 | [0x05f42331cb…aa7f54](https://sepolia.basescan.org/tx/0x05f42331cbd170e7e9b036e28213f419875ef454f1905e81cfc1508f08aa7f54) |
| 6 | `prepareGenesis` | 73742033 | [0xd20ffddefc…badda0](https://sepolia.basescan.org/tx/0xd20ffddefcc319a3bdd80d607184eb1b4345c163c258e45bb263e6f960badda0) |
| 7 | `finalizeGenesis` | 73742163 | [0x8c5f8c0972…bf0a76](https://sepolia.basescan.org/tx/0x8c5f8c097231028d338962b824a09049f848be9969b0cf326260f59d43bf0a76) |
| 8 | `Homestead` | 73742296 | [0x6fff09cb56…783a48](https://sepolia.basescan.org/tx/0x6fff09cb564c8ddaa37e80e73cfd375bd6754d67d26eefac006e79fc74783a48) |
| 9 | `linkHomestead` | 73742403 | [0xa9615676de…c3bbb5](https://sepolia.basescan.org/tx/0xa9615676de8f74db413aa7ea7b55e54cd7679e7089eb64c015d0c62d2cc3bbb5) |
| 10 | `Wildlife` | 73742491 | [0x211f02529c…18ea27](https://sepolia.basescan.org/tx/0x211f02529c4f68a2ebb86733f07bc1dd1235d6ee3f293bbcd7b2b3744618ea27) |
| 11 | `linkWildlife` | 73742726 | [0xd280ffed1d…c0c260](https://sepolia.basescan.org/tx/0xd280ffed1d5c33c1894959b468d55bf86920e71637f20780a9a0ae2e80c0c260) |
| 12 | `bind` | 73742838 | [0xce10f19c49…2c47ef](https://sepolia.basescan.org/tx/0xce10f19c49c95a8f40a4f6e62c974756d6294f5e2d071d092d63f0a6aa2c47ef) |
| 13 | `Marketplace` | 73743175 | [0x80464e6fa9…7b8be2](https://sepolia.basescan.org/tx/0x80464e6fa976ad04c866f6444843e37f2846b69fade34e4493f7b5ff117b8be2) |
| 14 | `MintController` | 73743250 | [0xb8de5d4deb…315a10](https://sepolia.basescan.org/tx/0xb8de5d4debc6ac9af2ac940e4d7b3b20d2f82fede9235ebc05038646ab315a10) |
| 15 | `bindEconomy` | 73743332 | [0xfbe42a3c95…e69e7f](https://sepolia.basescan.org/tx/0xfbe42a3c954501be2815b2ebd78798447019266c976fd638123103e9fee69e7f) |
| 16 | `RoundPolicy` | 73743421 | [0x6a896d995c…d36db2](https://sepolia.basescan.org/tx/0x6a896d995c7c9206e4127aaf1cfb3c6a9b3770404ec1231d98246abebad36db2) |
| 17 | `NpcBoard` | 73743468 | [0xc7b9bb564d…651744](https://sepolia.basescan.org/tx/0xc7b9bb564dc96d61ae2d7b783d0396920bdaf6b28afe3bdb22ebd755f7651744) |
| 18 | `configureRound` | 73743528 | [0xc1ca7bd458…4bad7c](https://sepolia.basescan.org/tx/0xc1ca7bd4589a5eb327b3a322cd58f95a2668394937bf925089141ef2d14bad7c) |
| 19 | `fund` | 73743895 | [0x0828af0d77…02a7c1](https://sepolia.basescan.org/tx/0x0828af0d7796c494a2da67ba08e2d033459da4e4be2ae2a55401f9a38702a7c1) |
| 20 | `open MockUSDC` | 73744126 | [0x4235d5d622…4a3cab](https://sepolia.basescan.org/tx/0x4235d5d622c8c4a4dd6a14573a247b13c2be37ef8d791fcb8d0b93c4d64a3cab) |
| 21 | `open MockUSDT` | 73744208 | [0xb568e5f76c…fb018a](https://sepolia.basescan.org/tx/0xb568e5f76ca581249bd8e6297b3898d5c1ffec770f79e681ab0bf82606fb018a) |

## 复核文件

原始清单和 ABI 由[部署页对应提交](https://github.com/kKAqua/Blockshire/tree/7d5759d47c9e7e0e7e39531cc24ab3b8bc6e2e94/ver-002/deploy)导出。[源码与构建脚本](https://github.com/kKAqua/Blockshire/tree/980e885b0458dd42c01dc7bd3a2ae2d256239c6e/contracts/ver-002)可用于复核。清单中的 `abiPath` 以网络目录 `deployments/84532/` 为基准。

| 内容 | SHA-256 |
| --- | --- |
| manifest.json | `e404401874950215378160a1a84f15f26d587bed4a773f57c8e74c39bb509d3b` |
| abi.json | `55515ad9cd5ab1df1266d7456d19278606ccecd4214e6896e3ff4ffaf731edb2` |
| 部署字节码集合 | `2d14b64120cb4d71fe093aebf0c0f9590e62e9afdd089b214686203097d5aac3` |
