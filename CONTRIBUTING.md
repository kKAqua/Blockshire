# BlockShire 仓库规范

## 分支与版本

| 分支 | 内容 | 更新方式 |
| --- | --- | --- |
| [master](https://github.com/kKAqua/Blockshire/tree/master) | 当前维护的前端与工具、按轮次保存的合约、NFT 和部署证据 | 经验证的变更合入主干 |
| [gh-pages](https://github.com/kKAqua/Blockshire/tree/gh-pages) | 在线游戏与工具箱的静态文件 | 独立发布，保留原有 URL |
| [archive/qa-001](https://github.com/kKAqua/Blockshire/tree/archive/qa-001) | QA-001 完整历史快照 | 保留以便复现 |
| [qa-002/rc1](https://github.com/kKAqua/Blockshire/tree/qa-002/rc1) | QA-002 原始候选提交 | 核验合约及对照测试 |

新功能可使用 `feat/<主题>`，修复使用 `fix/<主题>`。合约发布候选使用 `qa-003/rc1` 这样的命名，正式轮次另存部署清单。前端和工具的历史版本从 Git 提交或标签回溯，避免在主干维护多套拷贝。

## 目录与命名

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 普通目录、新增脚本与资源 | 小写英文，单词用连字符分隔 | `tools/character-studio/`、`scripts/asset-paths.mjs` |
| 合约与资产轮次 | 路径用小写和三位流水号，文档展示用大写 | `contracts/qa-002/`、QA-002 |
| Solidity 合约与测试 | 文件名与类型名一致，遵循 Foundry 测试后缀 | `NpcBoard.sol`、`Admin.t.sol` |
| NFT | 保留合集大小写、既有组件 ID 和代际编号 | `metadata/GenesisCharacters/0.json` |
| 部署记录 | 链 ID 与轮次分层，当前指针独立维护 | `deployments/84532/qa-001/` |
| 文档 | 模块入口使用 README，双语文档使用语言后缀 | `README.md`、`MECHANICS.zh-CN.md` |

ERC-1155 展示文件保留 64 位小写十六进制 ID。ERC-721 的文件遵循对应合集约定。已公开的文件名、钱包引用、固定提交、IPFS 路径、组件包内部路径和第三方许可证不做批量改名。

## 提交前检查

1. 确认本次修改属于[游戏](frontend/)、[工具箱](tools/)、[合约](contracts/)或 [NFT](nft/) 的哪个模块。修改共享素材时同时检查使用方。
2. 运行 `node scripts/check-repository.mjs`，核对部署清单、ABI、两轮素材清单、NFT 目录、后台索引、工具入口及 Markdown 本地路径。
3. 参照对应模块 README 运行测试。涉及合约的改动还需单独编译，执行 Solidity 测试与本地集成验证。
4. 仅提交可公开的源码、资源、配置样例、依赖锁和必要的可复现记录。不要提交私钥、助记词、环境变量文件、个人数据库、缓存或临时导出包。

## 发布与回溯

更新主干不会自动替换线上游戏。发布前核对目标链、轮次、合约地址、ABI 和资源路径。工具箱的三个入口需在同一来源验证，保留已有的查询参数。公开资产 URL 使用固定提交或内容地址。

| 整理前的位置 | 当前入口 |
| --- | --- |
| `art/game-v1/` | [游戏运行时](frontend/web/art/) · [QA-001 NFT](nft/qa-001/) · [共用图标](nft/shared/) |
| `art/qa-002/` | [NFT 素材与清单](nft/qa-002/) · [场景图鉴](frontend/ARTWORK.md) |
| `studio/character/` | [本地工作室](tools/character-studio/) · [组件注册表](nft/components/) |
| 根目录的生长计算原型 | [参考实现](contracts/growth.mjs) · [测试](contracts/growth.test.mjs) |

[整理前的主干](https://github.com/kKAqua/Blockshire/tree/ebc47d2ef55981fce8b240a695e76f46fa714ca9)保留[早期设计稿](https://github.com/kKAqua/Blockshire/blob/ebc47d2ef55981fce8b240a695e76f46fa714ca9/docs/GAME_DESIGN.md)与[旧版工作室安装包](https://github.com/kKAqua/Blockshire/blob/ebc47d2ef55981fce8b240a695e76f46fa714ca9/studio/BlockShire-Character-Studio-v29.zip)。早期场景图可在[前端历史提交](https://github.com/kKAqua/Blockshire/tree/1d13f04e5be303f1d6c0b5f115c51cda9067ce5c/web/art/estate)查阅。
