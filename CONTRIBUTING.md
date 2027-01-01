# BlockShire 仓库规范

## 视觉设计

开始任何 UI、NFT、场景、角色、特效或动画设计前，先检索 [Pixel Barista 资源目录](https://github.com/cayden970207/pixel-barista)，查看相关分项是否适用。优先保留已定稿的像素轮廓、色阶与方向，按项目需要选用参考。NFT 在 Studio 试作，场景与交互在 Editor 验证，可调参数由 Dashboard 统一管理。

每次新增场景元素时，沿用周围素材的像素比例、透视、光向与配色。检查物件和地面的接缝，按所在位置衔接草沿、石块或铺路纹理，补足接触阴影。分别在清晨、白天、黄昏和夜晚核对明暗，并实走前后遮挡、通行和点击区域，避免挡住原有入口。

## 分支与版本

| 分支 | 内容 | 更新方式 |
| --- | --- | --- |
| [master](https://github.com/kKAqua/Blockshire/tree/master) | 当前维护的前端与工具、按合集管理的 NFT、按轮次保存的合约与部署证据 | 经验证的变更合入主干 |
| [gh-pages](https://github.com/kKAqua/Blockshire/tree/gh-pages) | 在线游戏与工具箱的静态文件 | 独立发布，保留原有 URL |

仓库长期只保留这两个分支。版本按 `Ver. 001`、`Ver. 002 RC1` 展示，历史源码和素材以固定提交收录在[版本归档](docs/versions.md)。已部署轮次的原始标识（如 `qa-001`）和素材清单中的逻辑路径保持不变。每个轮次的部署清单单独保存在 [deployments/](deployments/)。

临时工作分支统一使用 `work/<轮次>/<主题>`，例如 `work/ver-002/market`。主题使用小写英文，单词之间用连字符。工作完成后核对提交已保留、文档不再引用临时分支，再删除分支。发布前按下文检查游戏与工具箱。

## 跨版本更新流程

1. 先核对目标版本、部署记录、当前基线和已有同版本分支。复用同一功能的工作分支。并行开发时固定依赖的提交，分别保留每个分支的进度。
2. 依据本次请求和已有授权继续工作。同一范围内已确认的仓库、分支和测试无需重复询问。遇到权限限制时先完成其他可做的工作，说明具体被拦的动作和影响。
3. 先写能复现问题的用例。链上玩法同步检查合约、玩家端、Editor、Dashboard 和 Studio 涉及的配置，核对单位、默认值和边界。跨功能的操作覆盖成功、失败和批量回滚。
4. 候选版本使用独立目录和版本标识。复用上一版源码时在临时目录构建，保留已发布页面、合约、存档和部署清单。检查新旧接口和草稿隔离。
5. 每次更新都须同步修改[中文白皮书](docs/MECHANICS.zh-CN.md)、[英文白皮书](docs/MECHANICS.en.md)和[更新日志](CHANGELOG.md)。按项目流程运行自动化，在同一提交核对结果并报告测试范围。分别说明源码提交、页面发布、测试网部署及现有玩家是否生效。

[Ver. 005 耐力联调](docs/ver-005/STAMINA.zh-CN.md)提供了跨合约、玩家端和管理台的检查示例。

## Ver. 005 起的收费玩法

新增一次性权限优先使用 [UnlockCatalog](contracts/ver-005/src/UnlockCatalog.sol) 和 [Dashboard 解锁管理](docs/MECHANICS.zh-CN.md#v005-unlock-catalog)。前端场景用固定入口标识与 `ctx.enterRegion` 接入。在授予链上奖励或产出前，由对应模块对真实操作人与资产验证 `requireAccess`。禁止从地图数据读取交易目标或任意调用，禁止用本地存档替代链上权限。

新收费玩法须支持管理员免费授予。农田、牧栏、喂食槽等需要修改具体设施状态的项目沿用专用合约和 `Homestead.grantUnlock`，统一纳入解锁管理，保留前置、容量与暂停检查。测试付费、零价、定向授予、过期报价、越权、转手与重复解锁。同步 Dashboard、玩家端、工具箱预览和两种语言的说明。

## 白皮书与日志同步

- 在同一次更新中维护三份文档。两种语言在相同的版本章节下使用一致的锚点，核对玩法、权限、参数、费用、隐私及生效条件。修复、展示、素材、工具或部署变化也要说明实际影响。保留历史版本的原有记录。
- 日志写明日期、版本、具体变化和当前状态，并链接两个语言版本的对应章节。模块说明和测试记录作为补充。禁止只改日期或留占位文字。
- [GitHub 检查](.github/workflows/documentation-sync.yml)对推送到 `master`、`ver-*` 的更新及目标为这些分支的拉取请求，核对三份文件有变更且非空、双语版本章节锚点一致且唯一。提交前仍需逐项核对正文和实际实现。

## 目录与命名

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 普通目录、新增脚本与资源 | 小写英文，单词用连字符分隔 | `tools/character-studio/`、`scripts/asset-paths.mjs` |
| 合约与部署轮次 | 目录使用 ver- 加三位流水号，展示名称使用 Ver. 加空格和三位流水号 | `contracts/ver-002/`、Ver. 002 |
| Solidity 合约与测试 | 文件名与类型名一致，遵循 Foundry 测试后缀 | `NpcBoard.sol`、`Admin.t.sol` |
| NFT | 按合集和十进制编号管理静态图及模板，保留组件 ID 和代际编号 | `nft/GenesisCharacters/metadata/0.json` |
| 部署记录 | 链 ID 与轮次分层，当前指针独立维护 | `deployments/84532/qa-001/` |
| 文档 | 模块入口使用 README，双语文档使用语言后缀 | `README.md`、`MECHANICS.zh-CN.md` |

[统一设计库](nft/README.md)不按游戏版本分目录。用 `node --test scripts/nft-library.test.mjs` 验证图片与模板。已部署的 ERC-1155 外部展示文件保留 64 位小写十六进制 ID。ERC-721 的文件遵循对应合集约定。已公开的文件名、钱包引用、固定提交、IPFS 路径、组件包内部路径和第三方许可证不做批量改名。

## 提交前检查

1. 确认本次修改属于[游戏](frontend/)、[工具箱](tools/)、[合约](contracts/)或 [NFT](nft/) 的哪个模块。修改共享素材时同时检查使用方。
2. 运行 `node scripts/check-repository.mjs`，核对部署清单、ABI、两轮素材清单、NFT 目录、后台索引、工具入口及 Markdown 本地路径。
3. 参照对应模块 README 运行测试。涉及合约的改动还需单独编译，执行 Solidity 测试与本地集成验证。
4. 仅提交可公开的源码、资源、配置样例、依赖锁和必要的可复现记录。不要提交私钥、助记词、环境变量文件、个人数据库、缓存或临时导出包。

## 游戏前端定稿

Ver. 004 为当前开发版，沿用 Ver. 003 定稿素材。使用[新版试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)与[新版核对](https://kkaqua.github.io/Blockshire/editor/?view=review&version=004)。默认试玩入口仍对应已部署的 Ver. 003。先在 Editor 制作或联调，保存后在同版试玩中检查，完成定稿核对再发布。所有界面、场景、素材和交互更新遵循同一顺序。提交中保留相关测试，按[前端发布步骤](frontend/ver-004/#editor)验证工具与游戏。禁止把本机草稿、测试钱包或模拟部署记录绑定到公开客户端。

## 发布与回溯

每次更新工具、Ver. 004 农牧规则或 NFT 素材时，检查 [工具箱联动发布](.github/workflows/toolbox.yml)。以线上 `toolbox/sync.json` 的来源提交、三个页面联调和工作流成功为验收条件。失败时保留最新的 Pages 分支，修复后从最新主干重跑，禁止强推。修改 NFT 素材时同步更新工具的目录和引用，确保 Editor 与 Studio 能读取相同资源。

更新主干不会自动替换线上游戏。发布前核对目标链、轮次、合约地址、ABI 和资源路径。工具箱的三个入口需在同一来源验证，保留已有的查询参数。公开资产 URL 使用固定提交或内容地址。

| 整理前的位置 | 当前入口 |
| --- | --- |
| `art/game-v1/` | [游戏运行时](frontend/web/art/) · [Ver. 001 NFT](nft/ver-001/) · [共用图标](nft/shared/) |
| `art/qa-002/` | [NFT 素材与清单](nft/ver-002/) · [场景图鉴](frontend/ARTWORK.md) |
| `studio/character/` | [本地工作室](tools/character-studio/) · [组件注册表](nft/components/) |
| 根目录的生长计算原型 | [参考实现](contracts/growth.mjs) · [测试](contracts/growth.test.mjs) |

[整理前的主干](https://github.com/kKAqua/Blockshire/tree/ebc47d2ef55981fce8b240a695e76f46fa714ca9)保留[早期设计稿](https://github.com/kKAqua/Blockshire/blob/ebc47d2ef55981fce8b240a695e76f46fa714ca9/docs/GAME_DESIGN.md)与[旧版工作室安装包](https://github.com/kKAqua/Blockshire/blob/ebc47d2ef55981fce8b240a695e76f46fa714ca9/studio/BlockShire-Character-Studio-v29.zip)。早期场景图可在[前端历史提交](https://github.com/kKAqua/Blockshire/tree/1d13f04e5be303f1d6c0b5f115c51cda9067ce5c/web/art/estate)查阅。
