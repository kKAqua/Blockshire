# QA-002 创世卡包

基线为 `archive/qa-001` 的 `web/` 目录。用静态服务器打开 `web/draw.html` 即可试玩。此入口只读取同源静态文件，浏览器本地各取一张角色、小屋和农场，图鉴保存在本机。颜色表示分类。

## 游戏内接入

`index.html` 仍沿用 QA-001 的配置与合约校验。不要把它当成新轮次上线。切换轮次前还需核对 QA-002 的地址、ABI、轮次标识、合约代码、资源清单和抽取流程。

`src/main.mjs` 在已校验的抽取结果可领取时调用 `openPack({ids:[draw.id],onReveal,onExit})`。拆包只展示该次结果。未回调、等待结算或需要重送时，继续显示原操作。领取仍通过现有交易确认窗口。关闭、跳过、重播均不会重新随机、签名或领取。已转出记录保留历史展示。

`src/pack/catalog.mjs` 根据已归档的 NFT 目录整理。用仓库根目录下的 `node --test tests/draw-state.test.mjs tests/pack-catalog.test.mjs` 检查抽卡状态隔离和 19 张原图的 Git 文件哈希。
