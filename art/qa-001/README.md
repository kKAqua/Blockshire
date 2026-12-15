# Blockshire · 十三位始祖

Base Sepolia / qa-001 / [角色合约](https://sepolia.basescan.org/address/0xf2be27d1C09dB979c2e3529B08408e9e06e4e900) · [中文设定](../../docs/MECHANICS.zh-CN.md#s08) · [部署记录](../../deployments/84532/qa-001/)

第二版保留 13 位始祖各自的发型、配饰和全身站姿，背景统一为深蓝灰色。

本目录提供原创的全身像素角色、展示元数据和前端取图代码。编号来自创世角色的种族顺序。图鉴展示所有设计，不代表代币已铸造。代币的所有权、世代、种族和天赋结算由合约决定。这里没有更改合约、部署地址或链上 `tokenURI()`，也不会让钱包或交易市场自动显示这些图片。

| #0 Aster | #1 Elowen | #2 Kael | #3 Luna | #4 Orion |
| :---: | :---: | :---: | :---: | :---: |
| ![Aster](assets/0.png) | ![Elowen](assets/1.png) | ![Kael](assets/2.png) | ![Luna](assets/3.png) | ![Orion](assets/4.png) |
| [人类](assets/0.json) | [森灵](assets/1.json) | [龙裔](assets/2.json) | [月兔](assets/3.json) | [星翼](assets/4.json) |

| #5 Nyx | #6 Flint | #7 Marina | #8 Fenrir | #9 Flora |
| :---: | :---: | :---: | :---: | :---: |
| ![Nyx](assets/5.png) | ![Flint](assets/6.png) | ![Marina](assets/7.png) | ![Fenrir](assets/8.png) | ![Flora](assets/9.png) |
| [夜魅](assets/5.json) | [岩灵](assets/6.json) | [海妖](assets/7.json) | [兽人](assets/8.json) | [花精](assets/9.json) |

| #10 Zero | #11 Yuki | #12 Void |
| :---: | :---: | :---: |
| ![Zero](assets/10.png) | ![Yuki](assets/11.png) | ![Void](assets/12.png) |
| [机巧](assets/10.json) | [雪灵](assets/11.json) | [虚空](assets/12.json) |

## 预览和验证

下载并解压代码，保持本目录结构，直接打开 `index.html` 即可离线看图。选中角色可下载 PNG 和 JSON。只有点击「通过 IPFS 核对图片」才会访问公网网关。网络错误、超时或图片校验失败时会使用本地副本。

在本目录中用 Node.js 18 或以上版本执行 `node verify.mjs`，核对图片尺寸、哈希、编号、种族和目录 CID。执行 `node verify.mjs --car` 可在同目录生成单根 CAR，已有同名文件时不会覆盖。

## IPFS 托管

目录 CID 为 `bafybeiaj2pfo3zmswyicmx7nxenzipcyonfr6d66vosogtabjo4fzfulp4`。这是内容的计算结果。发布以及网关能否取回需分别确认。

- 使用 Pinata 时，在 Public IPFS 上传整个 `assets` 文件夹，选择 CIDv1。只包含 13 个 PNG 和 13 个 JSON，排除隐藏文件。这里选择普通文件夹上传。核对返回的目录 CID，若不同先核查目录层级、文件和导入设置。
- 使用 Kubo 时，运行 `ipfs dag import blockshire-qa-001.car`，再用 `ipfs pin ls --type=recursive bafybeiaj2pfo3zmswyicmx7nxenzipcyonfr6d66vosogtabjo4fzfulp4` 核对。保持节点在线或使用持续托管服务。
- 目录内的路径为 `<tokenId>.png` 和 `<tokenId>.json`，编号不补零。JSON 中的 `image` 直接引用各自 PNG 的原始 CID。修改任意文件后，请重新生成相应的 CID 和清单。

## 接入游戏

先加载 `founders.js`。传入当前链和角色合约的真实值，调用 `identity(tokenId)` 后再展示玩家拥有的角色。示例使用 ethers v6，`characters` 为已连接的合约实例。

```js
const { chainId } = await provider.getNetwork()
const [generation, raceId] = await characters.identity(tokenId)
const portrait = await BlockshireGenesis.loadImage({
  chainId, contract: await characters.getAddress(), tokenId, generation, raceId,
  round: activeRound
}, { gateway: 'https://ipfs.io', localBase: '/art/qa-001/assets/' })
if (portrait) img.src = portrait.src
// 组件卸载或切换角色时，对已不用的 blob 地址执行 URL.revokeObjectURL。
```

如果链、地址、轮次、编号、世代或种族不匹配，将返回 `null`。这组图片只覆盖第 1 代的 0–12 号，例子中 `activeRound` 来自游戏选择的测试轮次。通过 `lookup()` 预览图鉴无需发起链上请求，不能据此判断 NFT 的铸造或持有状态。

[IPFS Kubo 文档](https://docs.ipfs.tech/reference/kubo/cli/#ipfs-dag-import) · [Pinata 文件上传](https://docs.pinata.cloud/files/uploading-files)
