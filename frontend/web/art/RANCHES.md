# 农场装配与牧场

[三地牧场总览](preview/Ranch-Views.webp) · [离线试玩](preview/Blockshire-Dragons.html) · [白皮书第 9 节](../../../docs/MECHANICS.zh-CN.md#s09) · [White paper §15](../../../docs/MECHANICS.en.md#s15)

## 一次显示一组场景

场景选择只读 `Homestead.equipped(player).farm`。未装配时返回 0，关闭三个入口并提示装配。未知 ID、网络不匹配或读取失败时也关闭入口，提示核对网络、更新资源表或重试。当前版本对应 [Base Sepolia Ver. 001](../../../deployments/84532/current.json)。

| 农场槽 | 农场 | 牧场 | 侦察秘境 |
|---|---|---|---|
| 2000 | [翠绿平原](scenes/farms/green-plains.webp) | [风车牧场](scenes/ranches/green-plains.webp) | [萤火古林](scenes/encounters/firefly-forest.webp) |
| 2001 | [阳光海岸](scenes/farms/sunny-coast.webp) | [椰风牧场](scenes/ranches/sunny-coast.webp) | [落潮秘窟](scenes/encounters/tidal-cavern.webp) |
| 2002 | [霜雪高地](scenes/farms/frost-highlands.webp) | [雪松牧场](scenes/ranches/frost-highlands.webp) | [极光遗迹](scenes/encounters/aurora-ruins.webp) |

[装配合约](https://github.com/kKAqua/Blockshire/blob/3b43a649923b267494284aa636d60abc937f8cb2/contracts/src/Equipment.sol#L30-L47)中 `Kind.Farm` 为 2。用户确认装配时调用 `equip(2, farmId)`，卸下调用 `unequip(2)`。合约验证玩家资格、类型、目标资产余额以及原农场是否占用。装配交易确认后再读取当前槽位。拒签或交易回滚时，保留原装配结果。进入同一农场的牧场无需重新装配。正式侦察、入栏、投喂、收取等动作各自受业务合约约束。

所有农场共用钱包的三个栏位。田里有作物、栏内有动物或奇遇进行中时，不能更换、卸下或转出最后一份当前农场。闲置农场最后一份转出后，合约清空对应槽位。奇遇已获胜且宠物待领取时，领取资格仍按原钱包查询，独立于农场场景。未装配也应保留该钱包的领取入口。

## 只读接入

[读取模块](equipped.mjs)仅订阅钱包和农场槽变化，不请求连接或签名。下面以 ethers v6 和已授权的钱包为例。实际应用使用[完整 ABI](../../../deployments/84532/qa-001/abi.json)或以下只读子集。切换版本时同步校验部署、资产映射和网络。

```js
import {BrowserProvider, Contract} from 'ethers'
import {loadAssets} from './assets.mjs'
import {HOMESTEAD, watchEquippedRegion} from './equipped.mjs'

const art = await loadAssets()
const provider = window.ethereum
const home = new Contract(HOMESTEAD, [
  'function equipped(address) view returns (bool hasCharacter, uint256 character, uint256 house, uint256 farm)',
  'event SlotChanged(address indexed player, uint8 indexed kind, bool occupied, uint256 id)'
], new BrowserProvider(provider, 'any'))

const watcher = watchEquippedRegion({
  provider, home,
  onChange({status, region, error}) {
    // 用当前结果替换旧画面。加载、断开、出错或未装配时，scenes 为 null。
    const scenes = status === 'ready' && region ? art.region(region.id) : null
    console.log(status, scenes?.farm.url, scenes?.ranch.url, scenes?.encounter.url, error)
  }
})
await watcher.ready
// 交易确认后及页面回到前台时调用 await watcher.refresh()
// 组件卸载时调用 await watcher.dispose()
```

`art.region(farmId)` 只解析路径，实际传入的 ID 来自已确认的农场槽位。农场底图和房屋用 `art.house(houseId, farmId)` 分层。牧场采用 1280 × 720 逻辑坐标，`pens`、`land` 为 [左, 上, 右, 下]，`gates` 为 [x, y]。地图、动物和角色分别绘制。清单 `regions.breeds` 依 [Ranch.sol](https://github.com/kKAqua/Blockshire/blob/3b43a649923b267494284aa636d60abc937f8cb2/contracts/src/Ranch.sol) 的 0–10 号品种排列，`rates` 顺序为平原、海岸、高地，0 表示禁止入栏。

## 离线试玩与校验

下载 HTML 后用浏览器打开。上方「模拟装配」切换已确认的装配结果，初始示例为 2002。选择「未装配」后，场景关闭。点击「领地」可看当前三个场景。NFT 图鉴展示公共素材目录，不代表持仓。为便于试玩，各气候分别预置一组动物，允许直接切换样例，离线切换不会提交交易。生产以每秒 60 个区块加速演示。

点击围栏或按 1、2、3 走到栏门。E 互动，B 查看库存，Esc 返回。WASD 或方向键移动，Shift 加速。

在仓库根目录运行以下命令。第三项需要本地安装 `@napi-rs/canvas`。

```sh
node frontend/web/art/verify.mjs
node --test frontend/web/art/equipped.test.mjs
node frontend/web/art/test-ranch.cjs
```

离线版为减小体积，仅打包试玩和图鉴使用的图片，建筑在画面外的部分省略，独立源文件和 NFT 全貌图保持完整。校验脚本同时检查文件路径、原图哈希、试玩内嵌版本、场景关联和图鉴 CID。
