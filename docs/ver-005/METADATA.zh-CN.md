# Ver. 005 · NFT 元数据

本目录是开发版源码。部署时使用新轮次和新地址，Ver. 004 的存档及合约不变。

## 发布前核对

- 在仓库根目录运行 `node scripts/ver-005/check.mjs`。脚本在临时目录组装 005，合并 004 的共享源码及 005 的改动，运行 Foundry 测试并核对运行时与构造字节码。独立工作分支 `work/ver-005/metadata` 会触发同一组检查。测试不使用钱包，不向测试网提交交易。
- 创世图使用 Studio 定稿的 PNG。发布前检查 `https://kkaqua.github.io/Blockshire/ver-004/nft/images/` 下的合集目录与十进制设计编号。游戏内的季节、家具、服装、地块状态和钱包地址均不参与选择封面。后续世代须配置自己的素材，避免套用创世图。
- 核对实际发行记录中的每一件 NFT。直接读取 ERC-721 的 `tokenURI(id)` 或 ERC-1155 的 `uri(id)`，解码 JSON，检查名称、描述、属性、图片内容及链接。最后逐件确认 BaseScan 上的图片和属性。合约测试只能证明返回格式与事件，不能证明第三方完成了索引。

| 入口 | 定稿图目录 | 取图规则 |
| --- | --- | --- |
| 角色 | GenesisCharacters | 0–12 |
| 房屋、农场 | Houses、Farms | 0–2。不同序号共用款式图 |
| 宠物 | Wildlife | 品种设计 1–15，个体属性保留在链上 |
| 农牧物品 | Farm | 3000–3015、4000–4015、5000–5010、6000–6010、6100 |
| 工具、肥料与饲料 | Items | 7000–7006 |
| 独立动物 | Farm | 5000 加品种序号。每只动物的时间、照料和状态仍分别计算 |
| 服装、头饰 | Apparel | 1–11、101–105 |
| 家具 | Furniture | 1001–1064 已定稿。1065–1255 保留原有可发行范围和旧目录，定稿前不推断图片已可用 |

## 管理员操作

Genesis 所有者可以通过 `setImageURI(collection,id,uri)` 指定单件图片。空字符串恢复创世设计图。修改发生时由 NFT 合约发出 ERC-4906 的 `MetadataUpdate` 或 ERC-1155 的 `URI`。修改领养券图片也会通知关联动物集合。时间自然推进不会产生交易或事件，动态数值须以当前链上读取为准。

`setBaseURI` 继续接受以斜杠结尾的 HTTPS 或 IPFS 目录。005 将对应的静态文档链接放入 `external_url`，始终保留链上渲染的属性和默认图。更新目录时，四个经 Genesis 读取的 ERC-721 集合发出 `BatchMetadataUpdate`。ERC-1155 没有全系列批量 URI 事件，目录变更需重新读取各类型。服装和家具独立生成 JSON，使用各自的定稿目录。

[测试源码](../../contracts/ver-005/test/assets/StudioMetadata.t.sol) · [封面规则](../../contracts/ver-005/src/StudioArt.sol) · [事件与设置](../../contracts/ver-005/src/Metadata.sol)
