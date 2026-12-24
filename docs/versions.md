# BlockShire 版本归档

[返回仓库首页](../README.md) · [更新日志](../CHANGELOG.md) · [Ver. 002 实测清单](../deployments/84532/qa-002/manifest.json) · [Ver. 001 原游戏清单](../deployments/84532/current.json) · [分支规范](../CONTRIBUTING.md)

归档链接固定到具体提交。点击版本可以查看当时的完整目录，点击资料可以直接进入对应模块。合约是否已部署，请核对目标链的部署记录。

版本名称使用 `Ver.`（Version）和三位编号。RC（Release Candidate）表示发布候选版，RC1 是首个候选。QA（Quality Assurance）是早期测试轮次使用的缩写。部署记录与工具中的 `qa-001`、`qa-002` 分别对应 Ver. 001、Ver. 002，保留原标识以便核对历史数据。

## Ver. 004

**2026-12-24 · 人物状态、饱腹自然消耗与睡眠**　[人物规则与恢复表](ver-004/README.md#vitality) · [English](ver-004/MECHANICS.en.md#vitality) · [同种子经济复算](ver-004/PILOT-BALANCE.zh-CN.md) · [复核记录](ver-004/REVIEW.zh-CN.md)。适用于新轮次候选，未更换旧轮次合约。

**2026-12-24 · Genesis 13 经济候选**　[经济白皮书](ver-004/MONETARY.zh-CN.md) · [English](ver-004/MONETARY.en.md)。结算合约与工具已同步，待独立部署。见[13 人复算](ver-004/PILOT-BALANCE.zh-CN.md)和[本轮复核](ver-004/REVIEW.zh-CN.md)。

**Ver. 004 RC4** 为待部署候选版。目标为 Base Sepolia、默认 1×。动物从入栏或上次进食起分阶段进入饥饿、停产、濒死和死亡。自动喂食槽按已建牧栏一次性付费解锁，初始每栏 80 SEED，整栏共享 48 餐。按每只动物的进食时间分配，同时到期又缺粮时轮流优先。生产开始后按饥饿间隔补喂，收取后自动改为按濒死间隔补喂。详见[动物照料](ver-004/README.md#care)和[开局预算](ver-004/ECONOMY.zh-CN.md)。

[Ver. 004 RC3 源码](https://github.com/kKAqua/Blockshire/tree/859b1efa92ca452b1e8f96e47a1ab0c2504100fa/contracts/ver-004/)取消喂食模式选择，仍按单只存粮。仅已有 RC3 部署进度的账户使用 [RC3 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc3/deploy/)。

[Ver. 004 RC2 源码](https://github.com/kKAqua/Blockshire/tree/ba151f6366aeee53e2bc4e6cd9329819fc225aa2/contracts/ver-004/)引入按栏解锁和分阶段照料。仅已有 RC2 部署记录的账户使用 [RC2 恢复页](https://kkaqua.github.io/Blockshire/ver-004/rc2/deploy/)。新测试直接从 RC4 开始。

[Ver. 004 RC1 源码](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/contracts/ver-004/)与[当时的游戏规则](https://github.com/kKAqua/Blockshire/tree/4d011712505e7917ef575433e889fe96c44230bb/docs/ver-004/)保留在原提交。该版本引入农作物和畜产品回购后自动入库上架、管理员销毁官方库存的规则。后续候选版沿用这些交易规则，部署进度、地址和授权均独立。

[中文白皮书](ver-004/) · [English](ver-004/MECHANICS.en.md) · [合约与测试](../contracts/ver-004/) · [部署与恢复](../contracts/ver-004/ROUNDS.md) · [管理台](../contracts/ver-004/admin/) · [Editor 试玩](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)

## Ver. 003

[定稿与发布](../frontend/ver-003/#editor) · [合约模块](../contracts/ver-003/src/) · [部署记录校验](../contracts/ver-003/scripts/IMPORT.md)

[连接钱包进入游戏](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [Editor 本机练习](https://kkaqua.github.io/Blockshire/editor/?view=play) · [测试与发布](ver-003/README.md#release) · [进入 Ver. 002 链上游戏](https://kkaqua.github.io/Blockshire/ver-002/player.html)

**Ver. 003 RC5** 已部署至 Base Sepolia，初始倍率 10×。12 笔交易完成 18 项部署操作，[公开记录](../deployments/84532/ver-003-rc5/manifest.json)列出 37 个地址。[合约 ABI](../deployments/84532/ver-003-rc5/abi.json) 与部署记录配套。Ver. 003 和 Ver. 002 分别保存资产与进度，Editor 练习退出后清空。

[Ver. 003 规则](ver-003/) · [农牧测算](ver-003/ECONOMY.zh-CN.md) · [合约与复测](../contracts/ver-003/) · [前端](../frontend/ver-003/) · [素材](../nft/ver-003/)。RC5 统一 NFT 管理，开放链上经济、生产、照料和天气设置。

[RC4 源码](https://github.com/kKAqua/Blockshire/tree/f20d0fedbcb89d315fb186c36ca423aee5ba4550) 增加分档用水和农牧配置快照。已开始的旧部署可在 [RC4 恢复页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc4/deploy/) 继续。

[RC3 源码](https://github.com/kKAqua/Blockshire/tree/f9077ebc873a7d1e0e041ea80aeff5927a07b252) 加入死亡清理规则。使用 [RC3 恢复页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc3/deploy/) 核对旧记录。

[RC2 源码](https://github.com/kKAqua/Blockshire/tree/47eaaf0946f1ea22eac02019ad20324ddefd2479) 加入收获工具镰刀，使用 [RC2 恢复页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc2/deploy/) 核对旧记录。已用 [RC1 源码](https://github.com/kKAqua/Blockshire/tree/18cf50e99ed258a348f4f03e28533f235527458b) 开始部署的记录只能在 [RC1 恢复页](https://kkaqua.github.io/Blockshire/ver-003/deploy/rc1/deploy/) 继续。

## Ver. 002

| 版本 | 内容 | 资料 |
| --- | --- | --- |
| [Ver. 002 RC1](https://github.com/kKAqua/Blockshire/tree/3575a990c81aff5515cb71e4c9be62dfd9504ee7) | 2026-12-19 · Base Sepolia 已部署，1× | [部署记录](../deployments/84532/qa-002/) · [合约与测试](https://github.com/kKAqua/Blockshire/tree/3575a990c81aff5515cb71e4c9be62dfd9504ee7/contracts) · [操作说明](../contracts/ver-002/RC1.zh-CN.md) |

## Ver. 001

| 版本 | 内容 | 资料 |
| --- | --- | --- |
| [Ver. 001](https://github.com/kKAqua/Blockshire/tree/1393cf7118c56e67e7e0308b25507a1829e415e0) | 第一轮游戏、合约与 Base Sepolia 部署记录 | [游戏](https://github.com/kKAqua/Blockshire/tree/1393cf7118c56e67e7e0308b25507a1829e415e0/web) · [合约](https://github.com/kKAqua/Blockshire/tree/1393cf7118c56e67e7e0308b25507a1829e415e0/contracts) · [部署记录](../deployments/84532/qa-001/) |
| [Ver. 001 Genesis](https://github.com/kKAqua/Blockshire/tree/afe8bcc0dd1dd113ceb5818e37a9f5a444660c11) | 13 位创世角色的独立 IPFS 包 | [原图与元数据](https://github.com/kKAqua/Blockshire/tree/afe8bcc0dd1dd113ceb5818e37a9f5a444660c11/art/qa-001/assets) · [图鉴与校验](https://github.com/kKAqua/Blockshire/tree/afe8bcc0dd1dd113ceb5818e37a9f5a444660c11/art/qa-001) · [导出说明](../nft/ver-001/README.md) |
| [Ver. 001 Contracts](https://github.com/kKAqua/Blockshire/tree/34d98968a48afbda4f661ad393686b032f6fd4ea) | 早期合约开发记录，含独立的测试与轮次说明 | [工程](https://github.com/kKAqua/Blockshire/tree/34d98968a48afbda4f661ad393686b032f6fd4ea/contracts) · [轮次说明](https://github.com/kKAqua/Blockshire/blob/34d98968a48afbda4f661ad393686b032f6fd4ea/contracts/ROUNDS.md) · [PR #1](https://github.com/kKAqua/Blockshire/pull/1) |

## 如何复现

用表内链接查看对应提交，也可在完整克隆中执行下列命令，将某个版本检出到独立目录。示例使用 Ver. 002 RC1，保留当前工作目录的内容。

```sh
git fetch origin master
git worktree add --detach ../blockshire-ver-002-rc1 3575a990c81aff5515cb71e4c9be62dfd9504ee7
```
