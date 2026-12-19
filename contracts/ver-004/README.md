# BlockShire · Ver. 004 RC1 合约

[中文白皮书](../../docs/ver-004/) · [English](../../docs/ver-004/MECHANICS.en.md) · [模块索引](src/) · [管理台](admin/) · [部署与恢复](ROUNDS.md) · [玩家客户端](../../frontend/ver-004/)

**待部署候选版。** 本版以 Ver. 003 RC5 为基础，沿用农牧参数与 NFT 素材。官方回购后的处理规则写在合约中，需要独立部署。旧版地址、库存、挂单、余额、授权和进度不迁移。

## 官方商店

[OfficialStore](src/OfficialStore.sol) 持有 NFT，同一文件中的 BuybackTreasury 持有回购用的 SEED。农场合约发行的 ERC-1155 农作物和畜产品分别属于 `Crop` 与 `Product`。

- 玩家卖给官方时，商店收到原 NFT，按成交数量追加上架，回购池支付 SEED。任一步失败则整笔回滚。NPC 业务权限、报价版本、数量限制和每日 SEED 预算继续生效。
- 玩家向官方购买时，商店交付在售库存，付款进入回购池。当日已用额度保持不变。手动铸入或直接转入商店的货物仍需管理员单独上架。其他类别沿用旧规则。
- 家园所有者可通过 `burnProduce(id, units, expectedHeld, expectedListed)` 永久销毁商店持有的上述两类库存。合约先校验库存与在售量，然后优先扣除未上架份额。只想暂停销售时使用 `listChecked` 调整在售总量。详见[库存操作和事件](admin/)。

库存查询使用 `stock(address(home.farmGoods()), id)`。客户端应在成交或管理交易确认后重新读取库存、在售数量和报价。示例见[小麦回购与再销售](../../docs/ver-004/README.md#store)。

## 构建与测试

在本目录使用 Node.js 22.13+ 和 Foundry，集成测试需要 Anvil。[编译配置](foundry.toml)使用 Solidity 0.8.30、Cancun、via IR、优化次数 1。改变编译参数或合约代码后，重新检查字节码体积与发布摘要。

```sh
npm ci
npm run build
npm run check:contracts
npm test
node scripts/economy.mjs --check
node --test admin/*.test.mjs scripts/*.test.mjs
node --test ../../frontend/ver-004/tests/*.test.mjs
node admin/build.mjs
node scripts/public-kit.mjs
```

初始数值见[后台预设](config/genesis.dashboard.json)，默认经济模型见[农牧测算](../../docs/ver-004/ECONOMY.zh-CN.md)。构建管理台和部署页只生成本地静态文件。部署前可用 [Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) 无钱包练习。

## 部署与恢复

按[部署手册](ROUNDS.md)独立核对 Base Sepolia 的 RC1 计划。部署完成并确认链上状态后，按[导入说明](scripts/IMPORT.md)保存本版公开清单与 ABI，重新构建并验收前端。Ver. 003 的清单和站点继续保留。
