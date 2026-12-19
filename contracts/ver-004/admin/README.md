# Ver. 004 RC1 · 管理台

[中文白皮书](../../../docs/ver-004/README.md#store) · [部署与恢复](../ROUNDS.md) · [公开记录导入](../scripts/IMPORT.md) · [English](#english)

[管理台](https://kkaqua.github.io/Blockshire/ver-004/#nfts)默认使用沙盒。**RC1 尚未部署，沙盒演练只修改本地数据。** [Genesis 预设](../config/genesis.dashboard.json)与[原始示例](../config/genesis.example.json)可用于核对初始配置。真实操作需先连接对应部署并核对网络、合约地址和权限。

## 库存管理

在「NFT 管理」选择农作物或畜产品，进入「发行与库存」下的「库存管理」。库存包含已上架与未上架的份额。默认由蔬菜摊老板负责农作物，酒馆侍女负责畜产品。回购成功后，商店自动追加本次成交量。手动铸入或直接转入的库存需单独上架。

| 目的 | 操作 | 效果 |
| --- | --- | --- |
| 调整出售数量 | 选择「调整上架量」，填写目标在售总量 | 设为 0 可保留库存并下架。下一笔回购仍会自动上架本次成交量 |
| 同时暂停回购和销售 | 先关掉该款回购，再核对库存并把在售总量设为 0 | 关闭回购不影响已上架的份额 |
| 永久销毁 | 由家园所有者选择「销毁库存」，核对编号、销毁数量和前后变化 | 先扣未上架份额，超出的部分同步从在售量中扣除。销毁不可撤销 |

**销毁范围。** [OfficialStore](../src/OfficialStore.sol) 只允许 `home.owner()` 销毁商店自己持有的 Farm ERC-1155 农作物和畜产品。Genesis 管理权与家园管理权可能分属不同账户。销毁不取走玩家资产，不消耗 SEED，也不恢复回购预算。

调用 `burnProduce(id, units, expectedHeld, expectedListed)` 时，后两个参数使用 `stock(address(home.farmGoods()), id)` 返回的库存和在售量。数量必须为正且不超过库存。两项预期值任一与当前状态不符时交易回滚，请刷新并重新核对。

例如，库存 7 份、在售 4 份时销毁 5 份，先扣 3 份未上架库存，再扣 2 份在售库存，最终库存和在售量都为 2。交易确认后检查 `ProduceBurned`，若在售量变化还会有 `Listed`。买卖成交检查 `Settled`。每次都重新读取库存和在售量。

## English

The [NFT dashboard](https://kkaqua.github.io/Blockshire/ver-004/#nfts) starts in a local sandbox. RC1 is pending deployment. With a verified deployment selected, open a crop or animal product and choose inventory management. A successful buyback adds exactly the purchased quantity to inventory and listings. Direct transfers and minted stock need separate listing.

Set the listed total to zero to take stock off sale. Disable buybacks first if new purchases should also stop. Only the Homestead owner can call `burnProduce` to permanently destroy produce held by the official store. Check both current quantities before signing. A change to either value invalidates the request. Unlisted units are consumed first. The new listing is capped at the remaining inventory. The burn leaves player balances and SEED untouched. Read stock again after confirmation.
