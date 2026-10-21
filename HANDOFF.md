# PartyGame — 项目现状与下一步交接

更新日期：2026-10-21（America/New_York）。这份文档描述当前代码和接下来的工作。
长期设计见 `DESIGN.md`；`BRIEFING_FOR_CODEX.md`、`BRIEFING_HOTPOTATO_MAP.md` 是已执行的
历史任务说明，不要重做。

## 0. 最近的重大决定

- **PeekaBoo 取消**：躲猫猫的伪装 / 角色可见性 / 视线判定工作量太大，不进入首发阵容，
  `DESIGN.md` 已删除该设计，不要再实现。
- **3D 否决**：做过一次 Three.js 可行性原型（3D 地砖 + 像素史莱姆广告牌 + 像素化渲染），
  观感不达标且延迟明显，项目保持 **2D 像素风**，不引入 Three.js。
- 首发三款游戏定为：**SkyWalker**、**Hot Potato**、**Color Rush**（Color Rush 先补联机）。

## 1. 当前实际状态

| 项 | 状态 |
|---|---|
| SkyWalker | 单机练习 + 建房联机，完整规则（§4） |
| Hot Potato | 单机练习 + 建房联机，完整规则（§5） |
| Color Rush | **仅 Solo Demo**（SOLO 菜单可玩，2–8 人含机器人）；服务端未注册、建房页没有卡 |
| 派对流程 | 已完成：建房多选游戏、随机顺序、局间排行榜 + 全员 READY、最后一局直接结算、领奖台（前三名史莱姆 + 彩带）、结算后同房间重新选游戏 |
| 积分 | 名次积分表跨局累计；局间与领奖台都显示 |
| 房间码 | 6 位纯数字；同服务器实例内有效 |
| 装扮 | 12 顶帽子（含 NYU 帽 hat17，单独下调 4 单位，不做镜像）+ 8 种颜色 |
| 触屏 | 摇杆 / WASD 十字键二选一（装扮页选择，桌面不显示） |

## 2. 启动与验证

零 npm 依赖，Node.js ≥22，无构建步骤。

```sh
cd PartyGame
npm start
# http://localhost:4173/home  进入动画与主菜单
# http://localhost:4173/      名字/形象 → 建房或加入

npm test
# 当前基线：95 项，93 通过、2 项联机测试默认跳过

# 手机联机：用局域网地址启动
HOST=0.0.0.0 npm start

# 完整验证（服务须已启动，约 50 秒）：
DEMO_TEST_URL=http://localhost:4173 npm test
# 预期 95 项全部执行且通过
```

房间、会话和分数只存在服务端内存中，重启服务会清空。**改过游戏引擎或 `server.js` 后必须
重启服务**（不会热更新），浏览器也要刷新。手机只做横屏，竖屏显示旋转提示。

## 3. 下一步任务（按顺序）

### 任务 1：Color Rush 开联机（半天内）

1. `server.js`：把 `colorRush.js` 注册进 `ENGINES`，`getStatic` 白名单无需新增（已有路由）
2. `public/index.html`：host 游戏架第 3 格改成可选卡（`select-colorrush`），
   `game-cover` 里放一块 `colorrush-cover` 画布，画一张色块风格的封面
3. `public/app.js`：`updateLineup()` 的三处游戏列表扩成三个游戏；`enterRoom` 的 `games`
   数组加上 `colorrush`；`openHostChooser` 的预选列表同样扩展
4. 联机注意：Color Rush 有**整格占位碰撞**（见 §5 的 3.4），服务器权威模拟下已实现，
   联机时只需按现有 30Hz 快照 + 客户端插值即可
5. 验收：两人建房选 Color Rush → 开局 → 名次积分进排行榜 → 局间 READY → 下一局正常

### 任务 2：新小游戏 Coin Dash（规划见 `DESIGN.md` §10）

- 金币冲刺：中央喷泉出金币，捡起来送回自己颜色的角落存钱罐；**带币越多跑得越慢**；
  Shift 冲刺撞人可以撞掉别人最多 2 枚金币；90 秒，按存入数量排名进积分表。
- 新文件：`public/coin.js`（引擎，接口照抄 `potato.js`）+ `public/coinRenderer.js`
  （复用 `sprite/hatImage/cameraFor`）+ `test/coin.test.js`
- 接入同 Color Rush：引擎注册、host 卡、SOLO 入口、派对队列自动支持
- 先做单机 demo -> 再联机 -> 再调平衡

### 任务 3（选做）：Push Party

小平台相扑推人，因碰撞手感 + 延迟最难调，排最后。

## 4. 文件地图

| 文件 | 职责 |
|---|---|
| `public/engine.js` | SkyWalker 引擎 + 共享 `COLORS` / `HATS` / `POINTS` / `awardPoints` |
| `public/potato.js`、`potatoRenderer.js` | Hot Potato 引擎与渲染（落日市集场景） |
| `public/colorRush.js`、`colorRushRenderer.js` | Color Rush 引擎与渲染（Solo 可用） |
| `public/renderer.js` | 共用 `sprite()`、`hatImage()`、`cameraFor()`、`drawTile()`、`sky()`、`fallTrail()`；帽子微调用 `HAT_DY` 表 |
| `public/app.js` | 全部页面流转、输入、音效、派对状态、领奖台 + 彩带粒子 |
| `public/index.html` | 页面骨架、内联样式（装扮、十字键、局间排行榜、领奖台） |
| `server.js` | 房间/会话/SSE、引擎注册表 `ENGINES`、派对队列、READY、`/api/*`、静态白名单 |
| `test/*.test.js` | 引擎纯测试；`server.test.js` 是需 `DEMO_TEST_URL` 的联机集成测试 |

## 5. 交接约定

- 只改需要改的文件；不要重做已完成的画风、进入页、装扮、派对流程、领奖台。
- 新游戏必须实现同一引擎接口：`RULES`、`createPlayer(id,name,bot,color,hat)`、
  `createGame(players)`、`step(g,dt,inputs)`；渲染器实现
  `class Renderer { constructor(canvas); draw(g,me,clock,preview,online,followId) }`。
- 游戏状态必须可 JSON 序列化（服务器按快照广播），不要放函数、DOM、Image。
- 排名积分统一用 `engine.js` 导出的 `awardPoints(g)`，不要各游戏自定义分制。
- 提交前 `npm test` 必须全绿；改过服务器/引擎要重启服务再验证。
- 提交信息用英文一行说明，推到 `main` 前先 `git pull --rebase`。
