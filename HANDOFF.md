# PartyGame — 今日改动总结 & PeekaBoo 开工交接

给下一位 contributor 的交接文档。先读这个，再读 `DESIGN.md`（设计总纲）和 `BRIEFING_FOR_CODEX.md`（文件地图）。

## 1. 怎么跑

```sh
cd "PartyGame"
npm start          # http://localhost:4173
npm test           # 22 个测试，全绿
```

零 npm 依赖、Node ≥22、无构建步骤。页面：
- `/home` — 进入页（视频循环 + 点击进入 + 背景音乐）→ 主菜单（START/RULES/QUIT）
- `/` — 游戏流程：欢迎页（取名字）→ 派对页（练习/建房）→ 选游戏页 → SkyWalker 竞技场

## 2. 今天完成的改动（2026-10-15/16）

### 主页与进入页（/home）
- AI 生成素材全部接入：背景图、PARTY GAME 标题、START/RULES/QUIT 按钮、CLICK 横幅（全部自动抠图成透明 WebP，存 `public/`）
- 进入页：即梦生成的视频（`public/enter-bg.mp4`，6 秒、CRF17 高质量编码、静音循环）+ "CLICK ANYWHERE TO ENTER" 横幅（周期性按压动画）
- 豆包生成的主页 BGM（`home-bgm.m4a`，40 秒循环），点击进入时开始播放（浏览器自动播放限制的解法）
- 进入页标题周围有像素星光粒子（`home.html` 内 `sparkles`）

### SkyWalker 玩法（engine.js）
- **单层地图 + 人数缩放**：≤3 人 17×13；4 人起每多一人加一圈（4→19×15 … 8→27×23），出生点公式化适配任意尺寸
- **坠落延迟死亡**：踩空后先坠 0.55 秒（期间存活、不可操作、变灰 + 拖尾粒子），坠完才判死（`fallTime` 在 RULES）
- **无跳跃冷却**：落地即可再跳；跳跃不加移速
- **宽容碰撞箱**：中心只探进洞里 ≤0.18 格时算"被相邻实体砖支撑"（悬边不掉）；斜向移动拆成 X/Y 两步判定防切角；走出地图边缘直接死
- **悬边踩踏**：悬边时承重的那块实体砖会被正常触发倒计时（`steppedTile()`）
- 45 秒外圈坍塌、120 秒硬停、最后存活获胜、同时坠落判平局——规则未变

### 渲染（renderer.js）
- 跟随相机：游玩时 2 倍放大 + 平滑跟随自己（`cameraFor`，边界留 64px 天空余量、云层 12% 视差）；大厅/预览保持全图视角
- 死亡后观战：◀ ▶ 按钮或 ←/→ 键循环切换存活玩家视角（`draw(..., followId)`）
- 方块生命周期：绿 → 黄（剩余 ≤3s）→ 红（剩余 ≤0.5s + 最后 0.32s 脉冲）→ 下坠淡出（0.45s）
- 史莱姆角色：Codex 已替换成像素史莱姆（待机/压扁/腾空三姿态、朝向、果冻高光）

### 音效（app.js，全部 WebAudio 合成，零文件）
- 默认开启（顶部 SFX 按钮可静音）；3-2-1 倒计时音、开局叮铃铃三连音、走路哒哒声（每 190ms）、跳跃上扬音、死亡"呜——"声

### UI 极简化
- 竞技场页只保留：游戏画面 + 左上角玩家列表浮层；规则卡/标题横幅/图例/页脚全删；开局后大厅面板自动隐藏（`body.in-round`）

## 3. 小游戏接入模式（PeekaBoo 照着做）

每个小游戏一个引擎模块，接口与 `public/engine.js` 完全同构：

```js
export const RULES = {...};                    // 冻结的规则常量
export function createPlayer(id,name,bot){...}
export function createGame(players){...}       // 返回游戏状态对象（会被整体 JSON 广播）
export function step(g,dt,inputs={}){...}      // 服务器权威模拟，纯函数式、可测试
```

- 服务器 `server.js` 房间只认 `createGame/step` 的通用接口；`snapshot()` 把 `r.game` 整体序列化，**新游戏字段自动同步，协议零改动**
- 渲染端一个 `Renderer` 类负责一个游戏；`app.js` 的 `frame()` 调 `renderer.draw(...)`
- 测试模式：`node --test`，参考 `test/engine.test.js`（纯引擎断言）和 `test/camera.test.js`（渲染纯函数断言）；`test/server.test.js` 是需要 `DEMO_TEST_URL` 的联机集成测试
- 静态资源白名单在 `server.js` 的 `assets` 表里，加新文件要登记 + 补 MIME

## 4. PeekaBoo 任务（下一个 demo）

规则见 `DESIGN.md` §5，要点：
- 4 人以下 1 抓捕者，6 人以上 2 抓捕者（见 DESIGN.md 的人数/时长表）；30 秒躲藏 + 限时抓捕，总时长 ≤3 分钟
- 核心机制：躲藏者伪装成地图物件；抓捕者有限能量"检查"动作；被抓后变幽灵观战（能看到一切、活人看不到幽灵）
- 建议实现顺序：先单机 demo（本地双人分屏或 AI 对手）→ 接入房间 → 打磨
- 约束：零依赖、英文 UI、不破坏 SkyWalker 和 /home、测试保持全绿

## 5. 红线

- 不改 SkyWalker 的 `engine.js` 玩法数值（除非一起讨论过）
- 不破坏 `/home` 进入页和主菜单
- 提交前 `npm test` 必须全绿（当前 22/22）
- 提交信息用英文、一行说明；推送到 origin/main 前先 `git pull --rebase`

## 6. 已知待办（可选）

- 手机端竖屏的相机校准（目前按桌面 16:9 校准）
- 进入页视频若发现右下角水印，需精确裁掉
- 公网部署 + Handshake 提交（截止 2026-10-31）
