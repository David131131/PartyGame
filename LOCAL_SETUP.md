# PartyGame — 本地部署说明（给 AI 助手执行）

这份文件可以直接交给任何 AI 编码助手（Codex / Claude / Gemini 等），让它在这台电脑上把游戏跑起来。请按顺序执行并用「验收清单」逐条验证。

## 任务目标

在本机运行 PartyGame 服务器，浏览器打开后能玩 SkyWalker；同一 Wi-Fi 的其他设备能通过局域网 IP 访问。**只有运行服务器的这台电脑需要 Node.js，普通玩家只需要浏览器。**

## 第 1 步：确认 / 安装 Node.js（版本 ≥ 22）

先检查：

```powershell
node -v
```

- 已安装且 ≥ v22 → 跳到第 2 步
- 未安装 → 二选一：
  - **Windows**：PowerShell 执行 `winget install OpenJS.NodeJS.LTS`（或到 https://nodejs.org 下载 LTS 安装包，一路下一步）
  - **macOS**：`brew install node`（无 brew 则到 https://nodejs.org 下载 pkg 安装）

装完**重新打开终端**，再 `node -v` 确认输出 v22.x 或更高。

## 第 2 步：获取项目代码（二选一）

**方案 A：git 克隆**（仓库是私有的，需仓库主人先在 GitHub 把本机账号加为 collaborator）

```powershell
git clone https://github.com/David131131/PartyGame.git
cd PartyGame
```

**方案 B：直接拿到压缩包**——把 `PartyGame` 文件夹解压到本地，终端进入该文件夹。

> 建议解压到**无中文、无空格**的路径（例如 `C:\dev\PartyGame`），避免 Windows 上一些工具出奇怪问题。

## 第 3 步：启动服务器

```powershell
cd PartyGame
npm start
```

看到 `PartyGame ready: http://localhost:4173` 即成功。**不要关闭这个终端窗口**（关掉 = 服务器停止）。

## 第 4 步：让同一 Wi-Fi 的其他设备也能访问（可选）

1. PowerShell 里先设置环境变量再启动：

```powershell
$env:HOST="0.0.0.0"
npm start
```

2. 查本机局域网 IP：
   - Windows：`ipconfig`，找「无线局域网适配器 WLAN」里的 IPv4 地址（如 `192.168.1.23`）
   - macOS：`ipconfig getifaddr en0`
3. Windows 防火墙第一次会弹窗询问，**勾选"专用网络"并允许** Node.js 通过
4. 其他设备（手机/电脑，同一 Wi-Fi）浏览器打开 `http://192.168.1.23:4173`

## 验收清单（逐条确认）

- [ ] `node -v` 输出 ≥ v22
- [ ] `npm start` 无报错，输出 `PartyGame ready`
- [ ] 本机浏览器打开 `http://localhost:4173` 能看到游戏欢迎页（输入名字 → 进入派对页）
- [ ] 点 `Try solo practice` 能进入 SkyWalker，方向键能移动史莱姆
- [ ] 在项目目录跑 `npm test`：22 个测试，21 通过、1 个跳过（跳过的是联机集成测试，正常）
- [ ] （若做了第 4 步）手机或另一台电脑用局域网 IP 能打开同一页面；两台设备创建/加入同一个房间码能一起玩

## 常见问题

| 现象 | 处理 |
|---|---|
| `EADDRINUSE`（端口被占用） | 换端口启动：`$env:PORT="4180"; npm start`，访问 `localhost:4180` |
| Windows 防火墙拦截 | 控制面板 → Windows Defender 防火墙 → 允许应用通过防火墙 → 允许 Node.js（专用网络） |
| 朋友连不上局域网 IP | 确认在同一 Wi-Fi、`HOST=0.0.0.0` 已设置、防火墙已放行、IP 没变 |
| 手机能打开电脑不能 | 检查浏览器控制台报错，大概率是缓存：Ctrl+Shift+R 强刷 |
| 关终端后朋友掉线 | 正常——服务器进程必须一直运行。需要长期在线请部署到 Replit/Render 等公网平台 |

## 重要概念（转告玩家）

- **房间码只在同一个服务器实例内有效**：想一起玩的所有人必须连接同一个地址（同一台机器启动的服务器）
- 异地（不同 Wi-Fi）想一起玩：部署公网，或用 Tailscale 组虚拟局域网
