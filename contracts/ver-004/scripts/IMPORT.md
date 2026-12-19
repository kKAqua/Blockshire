# Ver. 004 RC1 公开部署记录导入

**仅在本版部署完成后使用。** 在 `contracts/ver-004/` 执行。先安装锁定依赖并完成当前版本的 `npm run build`。部署页显示 18 项验收完成后，下载 `manifest.json` 和 `abi.json`。进度文件、钱包备份和带密钥的配置不能导入。

```sh
node --test scripts/import-deployment.test.mjs
node scripts/import-deployment.mjs ~/Downloads/manifest.json ~/Downloads/abi.json
```

默认只读。工具会核对 Base Sepolia、10× 初始倍率、37 个地址、18 项回执的顺序和批次、随机数预算、Genesis 配置及发布版构建与 ABI 摘要。可省略 ABI 文件，此时使用匹配发布摘要的本地编译结果。默认接受部署页的两套预设。使用工具箱定制配置时，两次导入命令都加上 `--plan /path/to/reviewed-genesis.json`，指定部署前独立确认的配置。

离线检查无法证明交易已上链。发布前用部署页的进度恢复功能核对原始交易和链上状态，确认部署钱包、Genesis 地址和本次实际部署一致。无需重发交易。

```sh
node scripts/import-deployment.mjs --write ~/Downloads/manifest.json ~/Downloads/abi.json
node admin/build.mjs
```

只向仓库根目录下的 `deployments/84532/ver-004-rc1/` 新增两个公开文件，内容相同则跳过。目标目录已有不同记录或不完整文件时会停止。保留 `current.json` 及所有历史部署目录。管理台构建会将部署记录和 ABI 绑定到本地输出的 Ver. 004 客户端，仍需单独测试并发布。
