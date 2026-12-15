# Blockshire · Base Sepolia · qa-001

[中文白皮书](../../../docs/MECHANICS.zh-CN.md#s53) · [English white paper](../../../docs/MECHANICS.en.md#s53) · [Solidity @ 3b43a64](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [manifest.json](manifest.json) · [abi.json](abi.json) · [evidence.json](evidence.json)

**84532 · 2026-12-15 10:09:33 UTC · [72,037,525](https://sepolia.basescan.org/block/72037525)**

11 笔交易已成功。核对了 6 次直接部署的创建数据、5 次配置的事件与状态、12 个项目合约和外部 Wrapper 的运行时代码哈希与合约绑定。快照时 13 个创世席位均可用，激活、随机请求、挂单均为零。此轮只使用测试资产。链上回调、首次领取与真实玩家体验仍待验收。

All 11 receipts succeeded. Checks covered six creation payloads, five configuration events and their effects, contract links and runtime hashes for 12 project contracts plus the external wrapper. At the snapshot, all 13 seats were open, with zero activations, requests and orders. Live callback, claiming and player testing remain open. Test assets only.

## 合约与版本 · Contracts and version

| Contract | BaseScan | 用途 / Role |
|---|---|---|
| Wrapper | [`0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed`](https://sepolia.basescan.org/address/0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed) | 外部随机服务 / External VRF wrapper |
| RoundRandomness | [`0x80B06a5f4D24B223BeB69eBDa83A60aFfcd95F7E`](https://sepolia.basescan.org/address/0x80B06a5f4D24B223BeB69eBDa83A60aFfcd95F7E) | 随机数适配器 / VRF relay |
| MockUSDC | [`0xFa5b7C26F236F4a753718C31912875132D5c8864`](https://sepolia.basescan.org/address/0xFa5b7C26F236F4a753718C31912875132D5c8864) | 测试币 / Faucet |
| MockUSDT | [`0xe0b04Dbf7F9c3893C50d847347B108Fd6D53B583`](https://sepolia.basescan.org/address/0xe0b04Dbf7F9c3893C50d847347B108Fd6D53B583) | 测试币 / Faucet |
| Genesis | [`0x2108f436BA3f2862429fBFcE8C9239a9345c0fFE`](https://sepolia.basescan.org/address/0x2108f436BA3f2862429fBFcE8C9239a9345c0fFE) | 准入与抽卡 / Admission and draws |
| Homestead | [`0x927639ea3A8590084974ad80125A2c16333b2176`](https://sepolia.basescan.org/address/0x927639ea3A8590084974ad80125A2c16333b2176) | 装配、种植与回收 / Farming and crop buybacks |
| Seed | [`0x34db85Ec441B9486508318a354bA3Aa09d134437`](https://sepolia.basescan.org/address/0x34db85Ec441B9486508318a354bA3Aa09d134437) | 结算币 / SEED token |
| Treasury | [`0x1B0c2ffECEF551ae1FC86730DEFFF9abf0DCaC91`](https://sepolia.basescan.org/address/0x1B0c2ffECEF551ae1FC86730DEFFF9abf0DCaC91) | 金库 / Treasury |
| GenesisCharacters | [`0xf2be27d1C09dB979c2e3529B08408e9e06e4e900`](https://sepolia.basescan.org/address/0xf2be27d1C09dB979c2e3529B08408e9e06e4e900) | 角色 / Founders |
| GenesisProperties | [`0x54fD075ab4aB2d61944c63B076e3377ba4CC8f87`](https://sepolia.basescan.org/address/0x54fD075ab4aB2d61944c63B076e3377ba4CC8f87) | 房屋与农场 / Houses and farms |
| FarmItems | [`0x69Cb80cF2214E8B8433CF801E1bb3600c292D0E9`](https://sepolia.basescan.org/address/0x69Cb80cF2214E8B8433CF801E1bb3600c292D0E9) | 农场道具 / Items |
| Wildlife | [`0xD27f9FBA9f36338D9697974fCFAf1C4aAFdA1DC9`](https://sepolia.basescan.org/address/0xD27f9FBA9f36338D9697974fCFAf1C4aAFdA1DC9) | 牧场、宠物与回收 / Ranch and pets |
| Marketplace | [`0xB4eE6771DA82200cdEC7E9AAf35a7Cd71E6a642C`](https://sepolia.basescan.org/address/0xB4eE6771DA82200cdEC7E9AAf35a7Cd71E6a642C) | 玩家市场 / Player market |

- Round ID `0x8b792d1eb389bee06826c1c9e84a59ba9e20917ba2f955773d428fc0687c5b15`
- ABI SHA-256 `171973df2e5552afa6d79ad05b5b8289e740ec031232ba3cb94ea519709d4733`
- Build SHA-256 `8d5ff4100f585f71af77ebe54e8b6e8f1835511a9cfe180510de16544e9905df`

客户端先读取 [current.json](../current.json)，相对于链目录解析 `abiPath`。按链和 roundId 切换缓存。新部署另开目录，切勿混用不同轮次的资产、授权或请求号。公开清单省略钱包与中继发件人字段。区块浏览器仍展示公开交易信息。请在本地保留原始签名包记录。

Read [current.json](../current.json) and resolve `abiPath` from the chain directory. Key client state by chain and round ID. Use a fresh tag for each deployment. The public manifest omits wallet and relayer sender fields. Explorer transactions remain public. Keep the original wallet export locally.

## 部署交易 · Setup transactions

| # | Action | Block | Gas | BaseScan |
|---|---|---:|---:|---|
| 1 | RoundRandomness | 72,032,833 | 995,989 | [`0x59308595…26eb77`](https://sepolia.basescan.org/tx/0x59308595c820352cdbfba693f66e9932881d70771683d5ff0d150461f226eb77) |
| 2 | MockUSDC | 72,032,953 | 505,924 | [`0xa8fe1936…316ef5`](https://sepolia.basescan.org/tx/0xa8fe19369cacae615645ff4f365f36a9f4c32748cdab180c5524c7cb93316ef5) |
| 3 | MockUSDT | 72,032,998 | 505,924 | [`0x1ce51019…c285dd`](https://sepolia.basescan.org/tx/0x1ce510194f08fe1f5d38b5bfb7f176bcf096678fff07d914b98ee5560ec285dd) |
| 4 | Genesis | 72,033,037 | 9,129,728 | [`0x350b2259…6bf4f8`](https://sepolia.basescan.org/tx/0x350b22591d03d3fff94c58ef927c4c1f47cbec80c1ed79bac8c0bf25eb6bf4f8) |
| 5 | Wildlife | 72,033,079 | 4,299,560 | [`0x938d5c75…7da238`](https://sepolia.basescan.org/tx/0x938d5c75868659b1c04b0198c8a21758d060ff9b047ab28b748d339b147da238) |
| 6 | linkWildlife | 72,033,115 | 223,328 | [`0x5a3f9f66…9f01bb`](https://sepolia.basescan.org/tx/0x5a3f9f6667b48cb48074f58373300238084f634cab8eeed29538f876a99f01bb) |
| 7 | bind | 72,036,910 | 240,514 | [`0x9911bdd4…ff0c50`](https://sepolia.basescan.org/tx/0x9911bdd4cc4d9b7d0f1d54809b40275cf68261498594a90e437f83b8b0ff0c50) |
| 8 | Marketplace | 72,036,971 | 1,568,145 | [`0xc36fe638…fa2480`](https://sepolia.basescan.org/tx/0xc36fe638c0661dcad72312a373f224bab6a8802e1b1f7ae6d40999873dfa2480) |
| 9 | fund | 72,037,087 | 190,070 | [`0xf109e643…4e261a`](https://sepolia.basescan.org/tx/0xf109e643ba37dfbf4ed75343793462f9350990dd0b35f32889997169324e261a) |
| 10 | open MockUSDC | 72,037,140 | 235,152 | [`0x538ebb62…f9887c`](https://sepolia.basescan.org/tx/0x538ebb62114ee96fa31ea1eb35c64056d830a30dfa715c5e498041b72ef9887c) |
| 11 | open MockUSDT | 72,037,210 | 235,001 | [`0x4f7f4cc6…a09096`](https://sepolia.basescan.org/tx/0x4f7f4cc6991a5384bba7fe169c676db9536bb9881a975c8959b73e8fe8a09096) |

累计 18,129,335 Gas。按外层交易回执的 `gasUsed × effectiveGasPrice + l1Fee` 合计 0.000104090301999167 测试 ETH。部分操作由中继提交，此值不能代表部署钱包实际支出。另有 0.001 测试 ETH 存入随机合约，每次请求上限 0.0001。作物及宠物回收池均为 0 SEED，需要分别补充。

The 11 outer receipts sum to 18,129,335 gas and 0.000104090301999167 test ETH under the formula above. Some transactions were relayed, so wallet costs can differ. The separate relay balance was 0.001 test ETH with a 0.0001 cap per request. Both crop and pet buyback reserves held 0 SEED and need separate funding.

## 无签名复测 · Read-only replay

在此目录使用 Python 3 和 curl。节点需要支持历史状态和 `eth_simulateV1`。脚本验证 ABI、区块和 11 笔收据，并在同一历史状态上分别模拟两种测试币。模拟不会消耗席位或随机预算。

Run from this directory with Python 3 and curl. Optionally set `BASE_SEPOLIA_RPC_URL` to an HTTPS endpoint with historical state and `eth_simulateV1`. The script checks the ABI, block and receipts, then simulates each token independently. It uses no wallet or signing key.

```sh
python3 replay.py
```

两次模拟均收到 1,000 SEED，金库增加 1 枚对应测试币，三类抽卡分别生成请求，重复激活回滚。每次模拟的剩余席位从 13 降至 12。实际链上席位不变。模拟报价见 evidence.json，随机结果与 NFT 铸造仍需实测。

Each run yielded 1,000 SEED, one token in Treasury, three draw requests and a reverted second activation. Seats fell from 13 to 12 only in each simulation. See evidence.json for simulated quotes. These calls do not establish oracle delivery or NFT minting.

## 首次实玩 · First live test

以下操作需本人在测试钱包确认。先用一个专用测试钱包。激活会占用本轮一个有限席位，后续抽卡会花费共用的随机数预算。

Use one dedicated test wallet first. Confirm each write yourself. Activation consumes one seat in this round. Draws spend the shared VRF budget.

1. 只选一种测试币调用 `faucet()`。读取 `Genesis.seatsLeft()` 和 `Genesis.quotes(token)`。 Choose one mock token, claim from its faucet and read availability and the current quote.
2. 若报价仍为 `(1000000, 1)` 且有余位，在所选测试币调用 `approve(Genesis, 1000000)`，再调用 `Genesis.activate(token, 1000000, 1)`。 Only use these arguments if the price and version still match and a seat is open. Check `active(account)` and `Seed.balanceOf(account)`.
3. 先调用 `Genesis.requestDraw(0)`。用 `requestOf(account, 0)` 查本地编号，再查 `RoundRandomness.vrfId(Genesis, localId)` 与 `requests(key)`。 Start with the character only. Record both the local ID and the VRF key.
4. 处于 Pending 时等待，Ready 时可用 `deliver(key)` 重送原结果。Delivered 后调用 `Genesis.settleCharacters()`，确认 `status(account, 0)` 为 Fulfilled 后再 `claim(0)`。 Wait for Pending, deliver the cached word if Ready, settle characters in request order after delivery and claim only once Fulfilled.
5. 确认角色 NFT 归属后再测试房屋和农场。类别 1 和 2 各自请求，达到 Fulfilled 后领取，无需角色排队结算。 Verify ownership before trying the house (1) and farm (2). Each needs its own request and claim. Neither uses the character settlement queue.
