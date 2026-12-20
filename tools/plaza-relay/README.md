# Ver. 004 广场实时服务

[广场客户端](../../frontend/ver-004/game/plaza-network.mjs)与[实时服务](server.mjs)共用一套消息格式。GitHub Pages 托管静态页面。未绑定服务时，`local` 只连通同一浏览器、同源、同一存储分区内的标签页。绑定后，`online` 表示服务器已分配本次连接的编号。断线时清除旧人物并重连，不补发聊天。

## 公开练习

在练习版点击 **Join online** 并同意公开连接后，浏览器才会使用[公开练习房间](../../frontend/ver-004/game/plaza-public.mjs)。同一房间最多 24 人。第一个加入的浏览器负责转发练习角色、参观快照和聊天。房主离开时，其余浏览器重新选出房主并交换当前状态，期间可能短暂中断。

- 浏览器从本站载入 [PeerJS 1.5.5](../../frontend/ver-004/game/vendor/peerjs-1.5.5.min.js)，[许可与依赖](../../frontend/ver-004/game/vendor/peerjs-license.txt)随包提供。只为信令将 `wss://0.peerjs.com` 加入游戏入口的 `connect-src`，保留其他策略。
- PeerJS 提供连接信令和可能的 TURN 转发，Google STUN 用于网络地址发现。连接服务和对端可能获知 IP 等网络信息。所有参与者均可查看练习外观、农场快照和发言。请勿在聊天中发送隐私信息。客户端不申请麦克风、摄像头或钱包权限。
- 网络策略、信令服务可达性和房主网络均会影响连通性。公开练习不验证身份，强制排除钱包模式。下列自托管服务可用于项目独立运营的房间，无需 PeerJS。

## 运行

在仓库根目录使用 Node.js 22.13 或更高版本。保留客户端源码的相对路径。实时服务只需一个常驻进程，默认监听本机 8787 端口。请勿将服务端文件或依赖上传至静态站点。

```sh
cd tools/plaza-relay
npm ci
npm test
PLAZA_ORIGINS=https://kkaqua.github.io npm start
```

- 反向代理将 `/Blockshire/plaza/` 前缀原样转发到本机 8787，启用 HTTP/1.1、WebSocket Upgrade 和 TLS。用 `HOST` 和 `PORT` 覆盖监听地址。多个游戏页面来源可在 `PLAZA_ORIGINS` 里用逗号分隔，只写完整来源，不带路径。
- **自托管同源页面**会检查 `GET /Blockshire/plaza/health`。返回 `blockshire-plaza-004` 后连接同源实时服务。仅本机开发允许使用 `ws://localhost` 或 `ws://127.0.0.1`。
- **GitHub Pages** 需在发布构建前将客户端的 `PLAZA_RELAY` 改为项目控制的 `wss://实际域名/Blockshire/plaza`，并在[游戏入口](../../frontend/ver-004/game/index.html)的 `connect-src 'self'` 后追加这个特定 WSS 来源。按[构建流程](../../frontend/ver-004/README.md#editor)更新游戏与 Editor 试玩页。网址参数不能改写目标地址。
- 先用两个不同浏览器进入市场，确认双方均在线。移动、停步、交替发送中英文聊天，核对头像、装备及修桥状态。离开市场时角色应消失。短暂断网后核对重连是否只保留一个角色且历史发言没有重复出现。

## 房间与数据

- `/Blockshire/plaza/practice` 与 `/Blockshire/plaza/wallet` 相互独立。每个房间上限 64 个连接。单进程保存内存中的当前状态，多进程部署需先为同一房间固定唯一后端。不要在多个无共享状态的实例间轮询。
- 位置每秒最多更新 10 次，每 5 秒补发完整外观。服务端 20 秒未收到有效状态会关闭连接。聊天每秒可发一条，每条最多 120 个 Unicode 码点。服务端不保存历史聊天，加入时只接收当前人物快照。
- 仅同步位置、朝向、动作、昵称、装配外观和农场参观所需的有限字段。练习模式剔除钱包地址。钱包模式可传公开地址。所有字段均为客户端自行报告，不能据此证明资产归属或授权交易。正式钱包展示需从已核验的合约读取资产与修复记录。参观期间只使用只读场景。
- 运营方应在代理层限制新连接速率。服务端拒绝未列入名单的浏览器来源，限制消息体与发言频率。聊天渲染只使用纯文本。
