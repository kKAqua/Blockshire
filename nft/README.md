# NFT 素材与元数据

按版本管理定稿，跨版本使用的图标集中存放。链上属性由对应轮次的合约决定。图片、动画和展示 JSON 用于渲染与索引。

| 目录 | 内容 |
| --- | --- |
| [ver-001/](ver-001/) | 早期角色、房屋、74 份元数据、15 份宠物物种模板及 CAR 导出器 |
| [ver-002/](ver-002/) | [92 条索引](ver-002/index.json)、[展示 JSON](ver-002/metadata/)、[卡面](ver-002/estate/)、[道具图标](ver-002/icons/) 与[后台预设](ver-002/presets/) |
| [ver-002/characters/](ver-002/characters/) | 13 位 Genesis 角色的四向图、动画图集、动作参数与[逐个下载](ver-002/characters/genesis/) |
| [components/](components/) | 本地工作室读取的组件注册表、固定种族与动画时序 |
| [shared/](shared/) | 共用的[物品图标](shared/items/)与[宠物图像](shared/pets/) |

## 创世角色组件

[组件目录](ver-002/characters/genesis/components.json)列出 82 个组件及其在 [v29 完整素材包](ver-002/characters/genesis/Genesis-Components-v29.zip)中的路径。编辑时请保留组件 ID、槽位、朝向和动作时序。组件注册表只包含工作室校验所需的字段。角色的导出与版本差异见[定稿记录](ver-002/characters/genesis/README.md)。

## 元数据约定

Ver. 002 创世目录包含 13 名角色、3 款房屋、3 款农场、54 种生产物资、4 种道具和 15 种野生动物。野生动物使用物种编号，具体宠物的 token ID 由链上铸造产生。合约版本、合集和编号共同标识资产。

索引中的 `path` 相对于 [ver-002/](ver-002/)。历史图片、图集和动作字段保留原始逻辑路径，使用 [assetPath](../scripts/asset-paths.mjs) 定位本仓库文件。迁移不改写已固定的提交地址、IPFS URI 或历史 CID。更新预设时按 [Ver. 002 元数据说明](ver-002/README.md) 另行生成发布副本。

## 离线核对

```sh
node scripts/check-repository.mjs
node nft/ver-002/characters/genesis/verify.mjs
```

如需复现 Ver. 001 的原始 CID，请按 [Ver. 001 导出说明](ver-001/README.md) 生成 CAR。导出过程不需要钱包。
