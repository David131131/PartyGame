# PartyGame — 部署指南

目标：拿到一个公网链接，朋友在任何网络下打开 `https://<域名>/home` 就能玩（房间里的人必须连**同一个**部署实例）。

零依赖、单进程、内存存房间：**只能跑 1 个实例**（不要开自动扩缩容，否则不同玩家会连到不同实例、房间码互不相通）。不需要数据库。

## 方式 A：Render（免费、最省事，推荐）

1. 注册 https://render.com （用 GitHub 登录）
2. 首页 **New → Blueprint**，选择仓库 `David131131/PartyGame`（仓库根目录已有 `render.yaml`，会读 `PartyGame/` 子目录）
3. 一键创建；首次构建约 1–2 分钟
4. 拿到 `https://partygame-xxxx.onrender.com`，发给朋友即可
   - 免费实例空闲会休眠：第一个打开的人要等 30–50 秒唤醒（页面转圈是正常的）

## 方式 B：Fly.io（有 CLI，性能更好）

```sh
cd "HandShake Project/PartyGame"
fly auth login
fly launch --now --name partygame-demo --region nrt   # 自动用 Dockerfile
fly status                                            # 拿 https://partygame-demo.fly.dev
```

房间数据在内存里，不要 `fly scale count 2`。

## 方式 C：Railway / Koyeb / Northflank

都是"连 GitHub 仓库 → 自动识别 Dockerfile → 部署"，配置与本仓库的 `Dockerfile` 兼容，无需改代码。

## 方式 D：Replit（已有 `replit.nix`）

1. https://replit.com/new 导入 GitHub 仓库
2. 运行命令填 `cd PartyGame && npm start`，端口 4173
3. 用 Replit 的 Webview 链接分享

## 部署前自检清单

- [ ] `npm test` 全绿（当前 95 项）
- [ ] 本地 `PORT=8080 npm start` 能起（服务器会读 `PORT` 环境变量）
- [ ] 部署后打开 `/home` 能正常进入，`/api/create` 能建房
- [ ] **实例数 = 1**（关键：房间在内存里）
- [ ] 用手机蜂窝网络（不连 WiFi）打开部署链接，能建房/进房

## 常见问题

| 现象 | 原因 / 处理 |
|---|---|
| 页面 502 / 一直转圈 | 免费实例休眠唤醒中，等 30–50 秒刷新 |
| 两人都建房却看不到对方 | 部署了多实例（多副本），缩回 1 实例 |
| 手机打开很卡 | 部署区域离得远；换离用户近的区域（fly: `--region hkg/nrt`） |
| 房间码失效 | 服务重启会清空内存房间，重新建房即可 |
