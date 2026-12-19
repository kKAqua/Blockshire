# BlockShire · Ver. 003 RC5 · Base Sepolia

[进入游戏 / Play](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [管理台](https://kkaqua.github.io/Blockshire/ver-003/) · [游戏规则](../../../docs/ver-003/) · [English](../../../docs/ver-003/MECHANICS.en.md) · [合约源码](../../../contracts/ver-003/)

链 ID `84532`，初始时钟 10×，约 3 分钟一个游戏日。部署页已核验 12 笔交易、18 项操作。玩家使用 **Connect Wallet** 进入，无需导入文件或重新部署。Ver. 002 使用[独立的合约和进度](../qa-002/)。

The player loads this deployment automatically. The table groups all 18 operations by their 12 transaction hashes. The registry includes the existing randomness wrapper.

## 公开记录 / Files

| 文件 | 在线副本 | SHA-256 |
| --- | --- | --- |
| [manifest.json](manifest.json) | [GitHub Pages](https://kkaqua.github.io/Blockshire/ver-003/manifest.json) | `8d682cb01bd7ece9f94dca636bf36cf38709c5c0d2d770d04b145f64a49f27a6` |
| [abi.json](abi.json) | [GitHub Pages](https://kkaqua.github.io/Blockshire/ver-003/ver-003-rc5/abi.json) | `c6aba5298ebbfb8609c66398a102745225fb406d3205fd11a7c38d93813dcbdc` |

部署清单记录初始配置。后续调参以链上读数为准。文件摘要按下载的原始字节计算，修改文件名不会影响校验。

## 交易 / Transactions

| 步骤 | 操作 | 区块 | BaseScan |
| --- | --- | --- | --- |
| 1 | `BalanceFactory` | 73,865,165 | [`0xde9c9ae4…3425d7e6`](https://sepolia.basescan.org/tx/0xde9c9ae4ae792f8b0e0d6dcf0bb28e62e7f35b94bafb55ee17ec8fa33425d7e6) |
| 2 | `RoundFactory` | 73,865,248 | [`0x68913e4e…53121052`](https://sepolia.basescan.org/tx/0x68913e4e68c7f37ddccc0572e680cd5599612a98f62318d41b90dd1c53121052) |
| 3 | `RoundRandomness` | 73,865,327 | [`0x92c96f91…8d7566ea`](https://sepolia.basescan.org/tx/0x92c96f9148394add29674d15c50688b73f619728b75c2de1baa586f18d7566ea) |
| 4 | `Genesis` | 73,865,428 | [`0x3eefe552…6d3c2f77`](https://sepolia.basescan.org/tx/0x3eefe55259f3b4030632bc7941e8fb9a1b72b3088202a1bc842464246d3c2f77) |
| 5–6 | `prepareGenesis` · `finalizeGenesis` | 73,865,584 | [`0x5aca0445…2a15daba`](https://sepolia.basescan.org/tx/0x5aca04459c77846f79b2336bacbaf7f5c9f818a7a5fd8d8c04a700402a15daba) |
| 7 | `Homestead` | 73,865,688 | [`0x384307f5…73205185`](https://sepolia.basescan.org/tx/0x384307f59dbb31b29199aeef72135927d4c04c384b261725f914d6b673205185) |
| 8 | `Wildlife` | 73,865,782 | [`0x8df21d26…b354a67e`](https://sepolia.basescan.org/tx/0x8df21d26fc7aea42b07d2f213135549e03b4e3beadf623faec86584cb354a67e) |
| 9–11 | `linkHomestead` · `linkWildlife` · `bind` | 73,865,936 | [`0x47804c8d…6d9f7512`](https://sepolia.basescan.org/tx/0x47804c8d9371710d19895d6c22fcdac8ec7a988d43022a2ef3e4a3d66d9f7512) |
| 12 | `Marketplace` | 73,866,022 | [`0x016297ee…1884e08a`](https://sepolia.basescan.org/tx/0x016297ee378d9af5bc0b64b7ec14495d3fd115c5e0e2583b1e6b066d1884e08a) |
| 13 | `MintController` | 73,866,094 | [`0xea7ec386…2cb880ab`](https://sepolia.basescan.org/tx/0xea7ec38690b4b09072a2425b0c6fda9229c86052adc8ae7bc4f4604d2cb880ab) |
| 14–15 | `bindEconomy` · `configureRound` | 73,866,189 | [`0x84759915…cc12df80`](https://sepolia.basescan.org/tx/0x847599151d930e1e2b27a8c5e4ae5e0ece39779043ab0a21bbd36942cc12df80) |
| 16–18 | `fund` · `open MockUSDC` · `open MockUSDT` | 73,870,138 | [`0xc8be0e81…16facd0a`](https://sepolia.basescan.org/tx/0xc8be0e811dfe4b7fd55d4d03db88a40a5653d6189abb7b159f66d07216facd0a) |

## 地址 / Addresses

| 模块 | BaseScan |
| --- | --- |
| Wrapper | [`0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed`](https://sepolia.basescan.org/address/0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed) |
| BalanceFactory | [`0x02Ed18C274EdCC33842Fa96168874827e7fa65e7`](https://sepolia.basescan.org/address/0x02Ed18C274EdCC33842Fa96168874827e7fa65e7) |
| RoundFactory | [`0xEf3C6342e53B7994597D8BC50A76EED24D8F0572`](https://sepolia.basescan.org/address/0xEf3C6342e53B7994597D8BC50A76EED24D8F0572) |
| WorkshopFactory | [`0x046D1AF50074519370622BCf64531Ab104E6113b`](https://sepolia.basescan.org/address/0x046D1AF50074519370622BCf64531Ab104E6113b) |
| MockUSDC | [`0x16bfe56fA4E9148Fa8014136530DAB9Ab8E4d87D`](https://sepolia.basescan.org/address/0x16bfe56fA4E9148Fa8014136530DAB9Ab8E4d87D) |
| MockUSDT | [`0x45F2d62652d5F8adA0F01D0Dd6C33067E84313d2`](https://sepolia.basescan.org/address/0x45F2d62652d5F8adA0F01D0Dd6C33067E84313d2) |
| RoundRandomness | [`0x49396D688432ecf0F16D944e0Ff8418220E6fB6D`](https://sepolia.basescan.org/address/0x49396D688432ecf0F16D944e0Ff8418220E6fB6D) |
| Genesis | [`0x4AFa1EE6aCF72d29ab1eDf1E954B8707873278D2`](https://sepolia.basescan.org/address/0x4AFa1EE6aCF72d29ab1eDf1E954B8707873278D2) |
| Seed | [`0xA5596bA2666d769cBbe73112758c300bb13DE8dc`](https://sepolia.basescan.org/address/0xA5596bA2666d769cBbe73112758c300bb13DE8dc) |
| Treasury | [`0xBeE5B30a23cB42032D7cA31148d6240DBf1Ed455`](https://sepolia.basescan.org/address/0xBeE5B30a23cB42032D7cA31148d6240DBf1Ed455) |
| AttributeRegistry | [`0x7E62EF2255fbAE5F15a1B5a068aB0cfFFa18a576`](https://sepolia.basescan.org/address/0x7E62EF2255fbAE5F15a1B5a068aB0cfFFa18a576) |
| GenesisPlan | [`0x1A30174c8D71F53d9B42e18567488001101669CA`](https://sepolia.basescan.org/address/0x1A30174c8D71F53d9B42e18567488001101669CA) |
| GameEngine | [`0x0EB86B1E5a1AD0eC22de4dc536032824d348A040`](https://sepolia.basescan.org/address/0x0EB86B1E5a1AD0eC22de4dc536032824d348A040) |
| Homestead | [`0x895bD3Ca638BeAcb62c6973Da5e980Ef104aF189`](https://sepolia.basescan.org/address/0x895bD3Ca638BeAcb62c6973Da5e980Ef104aF189) |
| FarmBalance | [`0xAe7d3A0654bB86E876ed226a72E79Af9551f2ea2`](https://sepolia.basescan.org/address/0xAe7d3A0654bB86E876ed226a72E79Af9551f2ea2) |
| TalentLogic | [`0xD0a63DA4479D8A3aEb56f92A12C4D9E81aB3608F`](https://sepolia.basescan.org/address/0xD0a63DA4479D8A3aEb56f92A12C4D9E81aB3608F) |
| Farm | [`0x0B54278d13b02a666aEF208626829368D0215558`](https://sepolia.basescan.org/address/0x0B54278d13b02a666aEF208626829368D0215558) |
| Items | [`0x858BA4c100F39f86df435161C2E52A210c789A09`](https://sepolia.basescan.org/address/0x858BA4c100F39f86df435161C2E52A210c789A09) |
| GenesisCharacters | [`0x77Bbc257FB26627Ca5E69Fcf28E700bD6fC39a34`](https://sepolia.basescan.org/address/0x77Bbc257FB26627Ca5E69Fcf28E700bD6fC39a34) |
| Houses | [`0x5BFbDccCA3E50712925f09C97f7CeC33ADD3Db1F`](https://sepolia.basescan.org/address/0x5BFbDccCA3E50712925f09C97f7CeC33ADD3Db1F) |
| Farms | [`0x6050516cEf5d887A8ffCbF5EEFD083a48b39b867`](https://sepolia.basescan.org/address/0x6050516cEf5d887A8ffCbF5EEFD083a48b39b867) |
| Wildlife | [`0x6E1A9372074B340A4CA786470922011dDDbE183A`](https://sepolia.basescan.org/address/0x6E1A9372074B340A4CA786470922011dDDbE183A) |
| Marketplace | [`0x470A008a1cFe433Dba068f92cb4782b6f969AAc9`](https://sepolia.basescan.org/address/0x470A008a1cFe433Dba068f92cb4782b6f969AAc9) |
| RoundPolicy | [`0x0098dC2556d971E996c6280a6b4E361838cbcF25`](https://sepolia.basescan.org/address/0x0098dC2556d971E996c6280a6b4E361838cbcF25) |
| NpcBoard | [`0xe95Da4011CF2EC41938D081A2279155fb906b08f`](https://sepolia.basescan.org/address/0xe95Da4011CF2EC41938D081A2279155fb906b08f) |
| MintController | [`0x090dBD5c40d3906F089d4b3502590C3c051E051D`](https://sepolia.basescan.org/address/0x090dBD5c40d3906F089d4b3502590C3c051E051D) |
| TalentBook | [`0xFF8e24E85D0075e01aFa05b6910Dfd3Bc3469b59`](https://sepolia.basescan.org/address/0xFF8e24E85D0075e01aFa05b6910Dfd3Bc3469b59) |
| OfficialStore | [`0x299DdAe1Fe4974e5b176fE4e83A2B1052bfb8dfb`](https://sepolia.basescan.org/address/0x299DdAe1Fe4974e5b176fE4e83A2B1052bfb8dfb) |
| ItemVault | [`0x722971D9d0f41dfe7096d52026B7C1a8111dC930`](https://sepolia.basescan.org/address/0x722971D9d0f41dfe7096d52026B7C1a8111dC930) |
| TriggerRegistry | [`0x02C8f1D9fe4398c767053741e60198f0e4ba9093`](https://sepolia.basescan.org/address/0x02C8f1D9fe4398c767053741e60198f0e4ba9093) |
| BuybackTreasury | [`0x76828AF389525B1765bDeA9f645bA6280092fad5`](https://sepolia.basescan.org/address/0x76828AF389525B1765bDeA9f645bA6280092fad5) |
| Habitat | [`0x72bA0f8342494f871fa65A6B577ca61A9D18f327`](https://sepolia.basescan.org/address/0x72bA0f8342494f871fa65A6B577ca61A9D18f327) |
| Workshop | [`0x0290Cd11Ea96845dBA55aCE1a66F24Ac3a1205eF`](https://sepolia.basescan.org/address/0x0290Cd11Ea96845dBA55aCE1a66F24Ac3a1205eF) |
| CharacterVault | [`0xD1EeE4548F4d00c0738d4Cb07B285d18C2afC5F8`](https://sepolia.basescan.org/address/0xD1EeE4548F4d00c0738d4Cb07B285d18C2afC5F8) |
| HouseVault | [`0x30e2E54C2bB391732A0744B40f496Bc7b34cb6cD`](https://sepolia.basescan.org/address/0x30e2E54C2bB391732A0744B40f496Bc7b34cb6cD) |
| FarmVault | [`0x560211DF69e99C82d4171bbcd20da31a3e0e21a1`](https://sepolia.basescan.org/address/0x560211DF69e99C82d4171bbcd20da31a3e0e21a1) |
| PetVault | [`0x307421028C883e63744B0443a626b5163F8A49d4`](https://sepolia.basescan.org/address/0x307421028C883e63744B0443a626b5163F8A49d4) |
