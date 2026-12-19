# Blockshire · 测试轮次与试玩 / Test rounds and playable fixtures

[RC1 操作说明](RC1.zh-CN.md) · [独立管理后台 · Admin console](admin/README.md)

新轮次构建前设置 `BLOCKSHIRE_SPEED=1`、`10` 或 `100`，默认 1。倍率在部署时锁定。新签名包使用 21 笔交易，本地含模拟 Wrapper 共 22 笔。历史轮次请使用原版本签名包与 ABI。

[Genesis 预配置与动态天赋 · Genesis and live talents](TALENTS.md) · [世代与权益查询 / Generation and eligibility](GENERATIONS.md) · [客户端辅助函数 / Client helpers](scripts/generations.mjs)

[简体中文](#cn) · [English](#en) · [合约说明 / Contracts](README.md)

<a id="cn"></a>

## 什么时候需要重新部署

修改像素画面、交互、动画或多语言文案可以复用原轮次。换合约代码、验证全新玩家流程、重新分配 13 个创世席位时，使用新名称部署。每轮重新创建游戏、金库、市场、代币和随机数适配器。轮次与资产世代独立，测试轮次 B 的初代资产仍叫 Genesis。

同一链上各轮共享区块高度。跨轮切换仅改本地配置。旧合约继续运行，作物会成熟，订单和遭遇会过期。资产、授权、余额和挂单各自独立。切换无法撤销已发送交易，也不会迁移 NFT。重置 Anvil 会丢失未保存的链状态，清单无法恢复存档。

### 本地操作

需要 Node 22+、npm、Foundry 和 tar。进入 `contracts/ver-002/`，执行 `npm ci --ignore-scripts` 和 `npm run build`。构建脚本验证 Chainlink 2.0.0 源文件的 SHA-256。合约改动后重新构建。终端一运行 `npm run chain`，使用回环端口 8545，每 10 秒及正常退出时保存 `.anvil/state.json`。终端二执行以下命令。

```sh
npm run round -- check local
npm run round -- deploy local ui-001
npm run round -- prepare local ui-001
npm run round -- deploy local ui-002
npm run round -- list local
npm run round -- verify local ui-001
npm run round -- use local ui-001
```

| 命令 | 效果 |
| --- | --- |
| check / list | 检查节点或离线列出已记录的轮次。星号表示当前选择。 |
| deploy | 占用一个全新名称，广播交易，验证后切换。名称为 1–40 个小写字母、数字、下划线或短横线，开头为字母或数字。 |
| prepare | 仅限当前全新本地轮次。消耗两个测试席位，用第 2、3 个 Anvil 钱包创建农户与买家。整条本地链额外前进本轮平原小麦的成熟区块数。 |
| verify / use | 核验链 ID、轮次 ID、ABI 校验和、合约代码和依赖地址。use 校验后替换当前清单。均不签名。 |
| npm run test:rounds | 自动启动隔离的临时 Anvil，验证重复部署、旧请求、重置后地址复用、损坏清单和双钱包部分成交。退出时清理。 |

试玩农户装配角色 #0、小木屋 #0 和平原 #0。地块 0、4 已收割，1 待收割，2 已浇水施肥，3 刚播种。农户花 25 SEED 购买 5 份小麦种子、40 SEED 购买 2 只鸡，向第 0 栏补水，喂鸡收蛋并合成肥料。余额 935 SEED，挂出 3 份小麦，每份 3 SEED。买家持有 1,000 SEED。Anvil 默认按交易出块，后续测试可用 `cast rpc --rpc-url http://127.0.0.1:8545 anvil_mine 0x78` 手动推进。仅限本地，运营钱包可调用 Wrapper.answer(key,word) 传入指定随机值。测试钱包不可用于公链。

### UI 读取约定

以 `deployments/<chainId>/current.json` 为入口，相对其目录解析 `abiPath`。每轮保留 `<tag>/abi.json` 和 `<tag>/manifest.json`。清单包含合约地址、运行时代码哈希、构建指纹、费用参数和逐笔交易收据。界面读写前校验钱包链 ID、RoundRandomness.roundId() 和 ABI 哈希。用链 ID、轮次 ID、账户区分缓存。切换时清掉旧的授权提示、待签交易和事件订阅，重新读取报价与余额。以可信渠道分发清单，文件哈希只用于检查一致性。

如果部署中断，检查该目录的 `progress.json` 和链上收据。已确认的部署与划款仍有效。上一份当前清单不变，失败名称保留。确认未决交易、检查已开启的报价及剩余预算，再决定是否另起一轮。管理员可将单个币种的 setPrice 设为 0 关闭新准入，可用 refund 提走适配器未花费的测试 ETH。停止充值会影响新请求。两类回收池还需单独转入 SEED。

### Base Sepolia 首轮与后续部署

[qa-001](../../deployments/84532/qa-001/README.md) 已确认 11 笔交易。不要重新部署该轮。先在仓库根目录运行 `python3 deployments/84532/qa-001/replay.py`，无需钱包即可核对历史收据并模拟激活和抽卡请求。脚本不会收到真实回调。玩家首次实测步骤见 [白皮书第 56 节](../../docs/MECHANICS.zh-CN.md#s56)。

公开清单在仓库根目录的 [deployments/84532](../../deployments/84532)，本地签名包的记录在 contracts/ver-002/deployments。请保留原始导出。下面用 qa-002 举例，仅在启动新一轮时执行部署或生成新签名包。恢复中断时必须使用原轮次名和原始进度文件。

新部署前，先核对[配置模板](config/genesis.example.json)，将 `BLOCKSHIRE_GENESIS` 指向审核后的 JSON。命令行部署与制作浏览器包均需要此参数。第 6 笔提交初始属性，第 7 笔确认其摘要并创建游戏引擎和物资合集。恢复时核对原摘要。本地默认使用示例。

目标链 84532。`npm run round -- check sepolia` 只读检查链和 [Chainlink Wrapper](https://docs.chain.link/vrf/v2-5/supported-networks)。每个公开轮次使用独立的适配器与模拟币，复用同一官方 Wrapper。模拟币没有价值，每个钱包每币种每轮可调用一次 faucet() 领取 1 单位，入场仍限一次。未设置邀请名单，13 个名额可能被其他地址占用。

仅在自己的电脑上使用有测试 ETH 的独立加密钱包。未有钱包时可用 `cast wallet new "$HOME/.foundry/keystores" blockshire-test` 交互创建，路径应在仓库外。禁止在聊天、命令参数、清单和仓库中放入密钥或口令。下面的投入额与单次上限均需自行填写，单位为测试 ETH，部署 Gas 另计。只有最后一行广播部署。

```sh
npm run round -- check sepolia
export BLOCKSHIRE_GENESIS="./config/genesis.example.json"  # replace with the reviewed plan
export BLOCKSHIRE_KEYSTORE="$HOME/.foundry/keystores/blockshire-test"
export VRF_BUDGET_ETH='<round-budget>'
export VRF_MAX_FEE_ETH='<per-request-cap>'
npm run round -- deploy sepolia qa-002
```

使用原生币按次付费，单次请求 1 个随机数，3 次确认，角色、房屋或农场、宠物的回调上限分别为 2,250,000、700,000、350,000 Gas。以 `vrfId(consumer,localId)` 定位请求。Pending 表示尚未收到结果。Ready 表示已保存，可由任何人调用 `deliver(key)` 重新投递。Delivered 表示游戏已接收，角色按申请顺序结算。三类均先自动铸造，失败时按[原结果补领](GENERATIONS.md#draw-coverage)。Wildlife.retry 在 600 块后沿用原编号，无法让服务商重抽。若结果永远未抵达，角色队列、宠物槽或农场可能持续等待。真实回调、费用和中断恢复仍需公开网验收。

<a id="chrome"></a>

### 在 Chrome 钱包中签名

RC1 通过 EIP-6963 列出钱包，并兼容旧版注入方式。选择扩展后，「检查已有连接」只读取授权账户。尚未授权时点一次「连接钱包并检查」。若 25 秒后没有回应，检查钱包里是否有待处理请求，或在 Chrome 扩展详情中核对本地站点权限。网络预检另有 30 秒超时。连接和预检不会发起交易。

在 `contracts/ver-002` 目录运行 `npm ci --ignore-scripts` 与 `npm run build`，然后用 `npm run kit -- qa-002 0x…` 将最后一个参数替换为部署钱包完整公开地址。输出目录为 `deployments/browser/qa-002`。地址仅用于本地绑定，切勿在命令、页面或仓库里填私钥。

1. 在输出目录运行 `python3 serve.py`，或直接运行已生成包中的同名文件。只监听 127.0.0.1。macOS 会尝试使用 Google Chrome 打开 `http://127.0.0.1:18765/`。其他平台请在 Chrome 手动打开该地址。
2. 在钱包中选择 Base Sepolia（84532），核对完整公开地址。连接只触发只读检查。部署者初始持有游戏、金库、农场和随机数适配器的管理权限。该地址应由你控制。
3. 预算默认 0.0039 测试 ETH，单次 VRF 请求上限 0.0001。部署 Gas 另付。预检按当前 Gas 单价和 1 亿 Gas 粗估执行费用，未包含浮动的 L1 数据费。确认后钱包逐笔请求签名，合约创建和管理操作共 21 笔，只有第 19 笔向新建适配器拨款，最后两笔开放测试入场。
4. 完成后下载 `manifest.json` 和 `abi.json`，保存在 `deployments/84532/qa-002/`，使用 `npm run round -- verify sepolia qa-002` 独立核验。终端按 Ctrl+C 关闭服务。
5. 中断时下载 `progress.json`，并与钱包交易记录逐笔核对。当前浏览器保存已发出的交易记录，不支持自动续发。已广播交易可能延后确认。请勿同时开多个部署窗口，或在另一台设备上重复发送。每一轮使用全新的名称。

测试环境在独立 Anvil 节点模拟 84532，使用只读 Wrapper 替身验证部署流程。该替身不打入分发包，测试没有调用公链随机数服务。

#### 从第 10 笔及以后的交易记录继续

若页面在「已发出」后停止，先下载 `progress.json`。不要清空浏览器数据或重新部署。钱包可能使用其他地址代为提交调用。RC1 逐项检查目标合约的事件、绑定和报价。新建合约仍需由部署者直接创建，恢复时同时比对初始化代码、构造参数和收据。若发行方或合约地址不匹配，页面会停止。

在同一浏览器中，RC1 可读取本轮的本地记录。也可以在相同源码和编译参数下，用 `npm run kit -- qa-002 0x… /path/to/progress.json` 制作恢复包，替换轮次、公开地址和进度文件路径。运行输出目录 `deployments/browser/qa-002-resume` 中的 `python3 serve.py`。该包只能接续原轮次。

1. 连接原部署地址，选择 Base Sepolia。先核对交易，不会自动签名。未确认或失败的交易需先独立核对。
2. 页面显示下一笔动作后，核对交易记录与预算再点继续。已绑定的合约、已有余额的未拨款步骤或已开启的币种与记录不一致时会停止。多个窗口不可同时发送。同一钱包不要在其他设备并行操作。
3. 依次确认后续请求。第 19 笔为单独拨付的随机数预算。完成后保存 `manifest.json` 和 `abi.json`。缺失交易哈希的情况不能靠清单自动推断，先核实钱包历史。

<a id="en"></a>

## Reusing a round or starting fresh

Keep a round for art, animation, localization and interaction changes. Deploy a new tag after a contract change or for another set of 13 founder seats. Each round creates a separate treasury, game, market, relay and assets. A test round does not advance the Genesis generation.

Gameplay time is calculated from timestamps at the speed chosen for each round. Real block height still governs orders and mint gates. Switching changes a local file. Old crops keep growing and orders and visits can expire. Balances, allowances, inventory and listings stay with the original contracts. Switching does not reverse transactions. A manifest cannot restore lost Anvil state.

### Local replay

Use Node 22+, npm, Foundry and tar. In `contracts/ver-002/` run `npm ci --ignore-scripts` then `npm run build`. The build verifies SHA-256 pins for the Chainlink 2.0.0 sources. Rebuild after edits. Run `npm run chain` in one terminal to persist the loopback chain on port 8545 to `.anvil/state.json` every ten seconds and on graceful exit. Run the first command block above in another terminal.

- `check` checks the RPC. `list` reads local records, marking the active tag with an asterisk.
- `deploy` reserves a fresh tag, sends transactions and activates only after validation. Use 1–40 lowercase letters, digits, underscores or hyphens, starting with a letter or digit.
- `prepare` spends two seats in the active fresh local round. It uses Anvil accounts 1 and 2, counting from zero, and advances the whole chain by this round’s Plains wheat duration. The farmer equips founder #0, cottage #0 and Plains #0. Plots 0–3 show a harvested plot, ripe wheat, tended wheat and fresh planting. Plot 4 has also been harvested. The farmer bought five seeds and two chickens, filled pen 0, fed the chickens and crafted fertilizer from two eggs. The farmer has 935 SEED and lists three wheat at 3 SEED each. The buyer has 1,000 SEED. Anvil mines on demand. Advance with `cast rpc --rpc-url http://127.0.0.1:8545 anvil_mine 0x78`. The local operator supplies deterministic values via Wrapper.answer(key,word). Never use these accounts on public networks.
- `verify` checks chain, round ID, ABI checksum, bytecode hashes and contract wiring. `use` also replaces the current manifest. Both are read-only on-chain.
- `npm run test:rounds` starts and cleans up temporary Anvil instances. Tests cover isolation, pending requests, address reuse after reset, invalid manifests and a partial fill.

### UI and operations

Start at `deployments/<chainId>/current.json` and resolve `abiPath` relative to that directory. Each `<tag>/` keeps its own `abi.json` and `manifest.json` with addresses, code hashes, build fingerprint, fee settings and transaction receipts. Check the wallet chain, RoundRandomness.roundId() and ABI hash before use. Scope caches by chain, round ID and account. Drop stale subscriptions and unsigned transactions on switches. Re-read allowances, balances and quotes. Distribute trusted manifests. Checksums alone cannot authenticate a publisher.

After interruption inspect `progress.json` and receipts. Confirmed transactions persist, even if activation failed. The old pointer stays in place and the failed tag stays reserved. Check pending transactions, live prices and remaining funds before starting a fresh tag. The owner can disable a token with setPrice(token,0) and withdraw unused test ETH via refund. Depleting the relay can stop new requests. Fund crop and pet buybacks separately in SEED.

### Public testing on Base Sepolia

[qa-001](../../deployments/84532/qa-001/README.md) has 11 confirmed transactions. Do not redeploy this round. From the repository root run `python3 deployments/84532/qa-001/replay.py` to verify historical receipts and simulate activation and draw requests without signing. The simulation cannot test live delivery. See [the first player test](../../docs/MECHANICS.en.md#s56).

The public registry lives at [deployments/84532](../../deployments/84532) in the repository root. Local wallet exports stay in contracts/ver-002/deployments. Keep the originals. Use the example tag qa-002 only for a fresh deployment. When resuming, supply the original tag and progress file.

The deployment example above targets chain 84532. Only the deploy command sends transactions. The read-only check verifies the network and [wrapper](https://docs.chain.link/vrf/v2-5/supported-networks). Each round gets a new relay and mock tokens with the official wrapper shared across rounds. Each faucet gives one valueless token per address per round. Admission remains once per wallet. Other wallets can take the 13 open seats.

Keep a funded test-only encrypted keystore outside the repo. Create one locally if needed with `cast wallet new "$HOME/.foundry/keystores" blockshire-test`. Never put secrets in chat, command arguments or project files. Replace the two amount placeholders with a round budget and a per-request cap in test ETH. Allow separately for gas. Set `BASE_SEPOLIA_RPC_URL` to override the HTTPS endpoint.

One native-funded word per request, three confirmations and callback limits of 2,250,000 gas for founders, 700,000 for properties and 350,000 for pets. Look up `vrfId(consumer,localId)`. Pending awaits a result. In Ready, anyone can call `deliver(key)` to relay the cached word. Delivered means the consumer accepted it. Characters settle in request order. All three categories try automatic delivery. See [recovery](GENERATIONS.md#draw-coverage). Wildlife.retry after 600 blocks reuses the same ID without a fresh oracle request. A missing result can indefinitely block the character queue, farm or pet slot. Live fees, fulfillment and outage recovery still need public validation.


<a id="chrome-en"></a>

### Sign in Chrome

The RC1 page lists EIP-6963 providers and supports legacy injection. Pick the intended extension. The existing-connection check only reads authorized accounts. Request access once if needed. After 25 seconds without a response, check pending requests and the extension’s site access for this local origin. The network preflight has a separate 30-second timeout. Neither connection nor preflight requests transactions.

For a new public test round set `BLOCKSHIRE_GENESIS` to the reviewed JSON file before running the CLI or creating a wallet kit. Transactions 6 and 7 submit and confirm that plan. Recovery checks the same digest. Local deployments default to the example. After the build, run `npm run kit -- qa-002 0x…` in `contracts/ver-002` with the full deployer public address. Run `python3 serve.py` inside `deployments/browser/qa-002`. The read-only server binds to loopback. On macOS it tries to launch Chrome. Otherwise open `http://127.0.0.1:18765/` in Chrome. Do not put a secret in the command, webpage or repository.

1. Select Base Sepolia (84532) in your wallet. Check the complete address before connecting. This address initially controls the game, treasury, homestead and relay. Connection only performs read checks.
2. Review the defaults of 0.0039 test ETH for the pool and 0.0001 per VRF request. Gas is separate. The balance check uses 100 million gas at the current price and excludes variable L1 fees. Review each of 21 transactions. Only number nineteen sends test ETH to the new relay. The last two enable public mock-token admission.
3. Save `manifest.json` and `abi.json` under `deployments/84532/qa-002/` and run `npm run round -- verify sepolia qa-002`. Stop the server with Ctrl+C.
4. On interruption download `progress.json` and reconcile against the wallet before taking further action. Broadcast transactions may confirm later. Browser storage preserves the local record. There is no automatic resume. Avoid concurrent tabs and duplicate submissions on other devices. Use a fresh tag for a fresh round.

An isolated Anvil rehearsal uses chain ID 84532 and a read-only wrapper double. The double is excluded from the distributed kit. Live oracle delivery remains unverified.

#### Recovering a deployment with at least ten transaction hashes

Save `progress.json` before closing the page. Keep browser data. The wallet may submit an administrative call through a relayer. RC1 verifies events from the target contract, bindings and quotes. Contract creation still requires the original sender and matching initialization code, parameters, address and receipt.

Use the same browser profile with its local progress, or rebuild the original source and run `npm run kit -- qa-002 0x… /path/to/progress.json` with the tag, full public address and progress file. Run `python3 serve.py` in `deployments/browser/qa-002-resume`. The recovery kit cannot start a new deployment. Connect the original account on Base Sepolia, check the verified prefix and explicitly sign the remaining transactions. The relay funding is transaction nineteen. Download the completed manifest and ABI. Missing hashes, pending or failed receipts and state discrepancies require reconciliation before proceeding. Avoid parallel sessions across tabs or devices.
