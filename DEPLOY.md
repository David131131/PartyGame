# PartyGame — Sites 入口与独立联机后端

玩家打开 Sites：
https://partygame-slime-arcade.amplepika131.chatgpt.site

入口顺序：`/` 与 `/home` 显示开场动画和主菜单，START 前往 `/party` 设置史莱姆。
`public/index.html` 保持与 `public/home.html` 同步，以保证静态托管根网址也显示主菜单；玩家设置页在 `public/party.html`。

Sites 托管界面、素材和单人 Demo，通过同源网关把 `/api/*`、`/realtime` 和
`/events` 转发至 Render Node.js 服务。八款游戏使用服务器判定、
60 Hz 模拟、30 Hz 状态同步与客户端预测。Slime Sumo 已加入房间联机，独立 `/sumo` 保留单人练习。

## Render 配置

2026-10-29 已部署并通过公网验证：

- 后端：`https://partygame-m0zi.onrender.com`
- Service：`srv-dbhtrifb9u1s73avvb00`
- 后端源码：`787b21b626ebb55be6b65cd817121567d4d02c00`
- Sites 环境 revision 1 已设置 `GAME_SERVER_ORIGIN`，部署 `appgdep_6ae3e2407e408191918e73bcc2a848c0` 成功。

仓库：`David131131/PartyGame`（Private）。
部署分支：`codex/partygame-sites-backend`，使用当前作者版本的完整代码。

| 设置 | 值 |
| --- | --- |
| 类型 / Language | Web Service / Node |
| Root Directory | 留空，仓库根目录就是 server.js 所在目录 |
| Branch | codex/partygame-sites-backend |
| Instance | Free，仅 1 个实例 |
| Region | Virginia（US East） |
| Build Command | npm ci --omit=dev |
| Start Command | npm start |
| Health Check | /healthz |
| HOST | 0.0.0.0 |
| NODE_VERSION | 24 |

`render.yaml` 已声明这些配置。登录 Render 后，可从 New → Blueprint 连接此
私有仓库及上述分支。只授予 PartyGame 仓库的访问权限即可。也可创建 Web
Service 并按表填写。明确选择 Node；本次部署不使用旧 Dockerfile。

免费实例空闲 15 分钟后会休眠，下次请求会唤醒，官方说明唤醒约需一分钟。
不要添加付费服务或付款方式来完成这个初次测试部署。
房间保存在进程内存中；重启、休眠、重新部署后原房间会失效，需要重新建房。
多个实例会使不同玩家连接到不同房间状态，因此必须保留单实例。

## 接通 Sites

取得实际部署成功的 `https://...onrender.com` 地址后：

1. 直接请求 Render `/healthz`，应返回 HTTP 200 与 `{ "ok": true }`。
2. 在 Sites 的运行环境中设置 `GAME_SERVER_ORIGIN` 为该 HTTPS origin，不带
   路径、查询参数或登录信息。不要写进浏览器代码或公开配置文件。
3. 重新部署已保存的 Sites 版本，使新环境配置生效。保留现有 Sites project_id
   与 public 访问范围。Sites 源码位于 `../sites/partygame`。
4. 网关仅转发游戏协议，移除 Sites cookie、ChatGPT 身份头和 Authorization，
   并保留 WebSocket 与 SSE 流。玩家只需要同一个 Sites 链接。

## 验证与 Handshake

- `npm test`：397 项，381 通过，16 项需要实时服务器的测试默认跳过。
- 通过 Sites 网关测试：七款游戏的介绍就绪、八人重连、房主转移与新一轮重置。
- 验证 Laser Hop 的结算、READY、旧回合拒绝与积分；验证 Scramble HTTP/SSE。
- 公网的 4 组实时测试全部通过，日志：`artifacts/sites-public-live-tests.log`。
- 两个真实浏览器客户端完成建房、进房、循环介绍视频、全部 READY 与同步结算。
- Sites URL 已填入 Handshake 表单，标题、介绍和封面已就绪。最后 Publish
  由用户手动点击，尚未最终提交。详情见 HANDSHAKE_SUBMISSION.md。

官方资料：
- https://render.com/docs/websocket
- https://render.com/docs/free
- https://render.com/docs/blueprint-spec
