# PartyGame — 项目现状与下一步交接

更新日期：2026-10-30（America/New_York）。这份文档描述当前代码和接下来的工作。
长期设计见 `DESIGN.md`；`BRIEFING_FOR_CODEX.md`、`BRIEFING_HOTPOTATO_MAP.md` 是已执行的
历史任务说明，不要重做。

## 0. 最近的重大决定

- **胜负 / 排名 / 积分统一（2026-10-30）**：八款游戏共用 `public/scoring.js`。并列按所占名次积分取平均；四人先后淘汰两人、最后两人同时掉落为 4 / 6 / 9 / 9，两人同时淘汰各 7.5。并列名次为 1 / 1 / 3 / 4，不使用 ID、重试数或击杀数打破真实并列。
  SkyWalker 保存帧内失去支撑的时间；等待掉落动画结束也不会覆盖时间。相扑保存边缘宽限到期时间，闯关保存帧内过线时间；赛车 / 闯关保留原收尾时限。
  `place / tied / tieSize / roundPoints` 每局重置，累计 `score` 保留，结算只发一次；已淘汰或已结算后离开不能改写排名。总分相同并列冠军，领奖台等高、完整榜单显示相同名次。

- **PeekaBoo 取消**：躲猫猫的伪装 / 角色可见性 / 视线判定工作量太大，不进入首发阵容，
  `DESIGN.md` 已删除该设计，不要再实现。
- **全项目 3D 重写否决，赛车车模例外**：做过一次 Three.js 可行性原型，观感不达标且延迟明显，
  其他游戏继续保持 **2D 像素风**。用户 2026-10-24 最新明确要求赛车有真正的 3D 车模，
  现已用 `rallyKart.js` 的实心低多边形网格实现，沿用原赛车镜头 / Canvas 绘制，不引入 Three.js。
  **2026-10-28 新例外：Slime Scramble** 按用户明确要求改成背后第三人称，使用独立透视几何场景；
  平台 / 机关为立体网格；史莱姆根据用户后续要求恢复原版共享像素模型，以透视尺寸的 billboard 绘制。
  继续使用 Canvas 和现有 UI，无新运行库。其他游戏不受影响。
- 当前八款联机游戏为：**SkyWalker**、**Hot Potato**、**Color Rush**、**Coin Dash**、**Laser Hop**、**Slime Rally**、**Slime Sumo**、**Slime Scramble**。
- **Slime Scramble｜史莱姆闯关赛 正式联机 + SOLO**（2026-10-28）：第 08 格已可勾选加入房间，右下角 SOLO →
  `SLIME SCRAMBLE · DEMO`，独立地址 `/scramble`。玩家 + 1–7 个 AI（2–8 人可选），
  同一起点纵向排列；四关依次为跳台、摆锤栈桥、移动浮台 / 传送带 / 机关拳、旋转横杆 / 翻转跳台 / 最终摆锤。
  保留当前名字、颜色和帽子。镜头在脚后 6.8、离地 4.8 单位处平滑跟随，朝课程前方，不随跳跃上下晃动。
  **镜头 / 音效更新（2026-10-29）**：抬高跟随视点并下调地平线，增加平台顶面与前方落脚点的可见范围，同时保持角色在画面下方的大小。
  W / 上方向 / 摇杆上推向前，A/D 左右横移，S 后退；Space / JUMP 跳跃，R / RESPAWN 重试。
  **模型回退**：移除简化网格史莱姆，复用 `renderer.js` 的 `sprite()`，原版脸部、帽子、流动彩虹皮肤与跳跃 / 挤压姿态统一绘制。
  固定脚点、等比缩放，角色与配饰作为整体参与深度排序；遮挡自己的近处角色退出绘制，避免叠色 / 重影。
  本次重做：普通落脚点约 3×3，窄桥宽 1.7–2.2；三块移动浮台、四块连续翻转板；
  地板统一改为石质：灰色倒角石板、凹入拼缝、细小矿物颗粒和侧面错缝石砖；后续关卡仅用细微冷暖灰变化。
  移动浮台沿用石材，翻转板保留预警；传送带采用下述独立机械模型。
  **传送带重做（2026-10-29）**：金属机架、橡胶底层、循环履带片、两端滚轴 / 轴承、旋转轮辐与侧面电机。
  上层按实际 `beltX/beltY` 的速度前进，绕端部滚轴进入底部反向回转，箭头随履带移动；横向模型保持正确表面朝向。
  原第三关两条带的推力仍为侧向 +Y 2.0 / 逆向 -X 1.8；第一关无地刺的 `jump1` 新增顺向 +X 0.85，`jump3` 新增侧向 -Y 0.7。
  出生点和旗台不加带；平台大小、间距、地刺时序、基础速度和跳跃参数不变，仅落地时受传送带推力，跳起立即脱离。
  固定机架缓存、远景减少细节，深度方向切分宽滚轴 / 底座并先画橡胶底层，避免履带和角色被大面误遮挡；无需增加网络消息。
  17 组机关包括错相双摆锤、机关拳、横向整排升降尖刺、低旋转杆，以及替换重复位置的横推墙、滚筒、末段落槌。
  **机关模型打磨**：拳套分出指节、拇指、袖口与伸缩杆，左右装置用 180° 旋转保持表面朝外，拳心跟随引擎命中中心。
  摆锤补上吊杆 / 门架 / 包边；地刺使用开槽底座；推墙、滚筒、落槌与旋转杆补上支架、轴承、液压杆和状态灯。
  协助铃抬起滚筒 / 横杆时支柱一同伸长；传送带箭头沿实际推送方向循环移动，翻转板留铰链和下折板，移动浮台加金属角件。
  拳套等机关模型打磨只改绘制：17 组机关的位置、碰撞范围、预警时长、运动周期保持原值。静态支架及拳套局部模型缓存，运动时仅平移。
  本轮打磨不加密机关，不改平台大小、路线、速度和跳跃参数；地刺加长横排并给出更长预警 / 较短升起窗口。
  3 个中途旗台设协助铃：靠近后 F / HELP，使刚通过那关的出口机关安全 2.2s，帮助后方角色；
  全员共享该铃 10s 冷却，恢复前有 0.35s 安全预警。不要求组队开门，AI 也会通过相同输入偶尔敲铃。
  真实跳跃高度与落地检测，0.1s 边缘容错、0.12s 跳跃缓存，长按不连跳，短按输入排队避免漏键。
  玩家不互相阻挡；掉落 1s 后回到最近安全旗点，三段中途存档，短暂无敌离开安全岛即取消。
  移动浮台带动脚下角色；传送带仅影响落地角色；低横杆可跳，摆锤与拳套不能靠跳跃免伤。
  机关共享时间轴，翻转板 / 拳套 / 尖刺 / 推墙 / 落槌有灯光预警，撞击有击退、火花、抖屏与音效。
  `scrambleAudio.js` 使用同一机关状态生成就近的机械预警 / 摆锤风声 / 活塞 / 地刺 / 滚筒 / 落槌声；
  增加软落地、坠落、复活、存档与协助铃音色，按距离衰减并限制声部。暂停 / 静音 / 失焦 / 离开会停止当前及排队音符，恢复不补播旧声音。
  跳跃改为压缩 / 回弹 / 收尾的多层弹性音，命中叠加软体撞击和击飞滑音；存档改为独立上行确认旋律，与协助铃区分。
  跳跃 / 落地 / 命中 / 存档 / 复活使用更清晰的前景混音；触发时机关声降为最多 1 个并压低音量。
  SOLO 与联机共用相同音效；读事件计数并保留高水位，服务器确认 / 快照回放不重复播放；实际浏览器离线音频输出已检测。
  翻转板 5.4s 周期（3.5s 实体、0.7s 预警、1.2s 开放）；低横杆 / 尖刺可跳过，高摆锤 / 拳套无法免伤。
  最长 180s；首位冲线启动 20s 收尾（不超过总时限）；冲线后 Q/E / 左右按钮观赛。
  按完成用时排序，未完成者按旗点和当前进度排序。电脑 / 手机横屏界面沿用现有像素面板与字体。
  透视场景进行近远裁切、深度排序、可见范围剔除；脚下大面切成小格避免穿帮，身后角色淡出、已过的门架退隐避免挡住镜头。
  `scrambleCourse.js` 存路线与动态机关，`scramble.js` 为纯引擎，`scrambleRenderer.js` 管理跟随镜头 / 场景，
  `scrambleMechanisms.js` 集中绘制七类机关和传送带模型，读取共享机关状态和传送带速度；
  `scrambleApp.js` / `scramble.html` / `scramble.css` 保留独立练习；正式联机接入 `server.js` / `app.js` 注册表与公共房间流程。
  使用 `roundPrediction.js` 的即时预测 / ACK 回放 / 远端高度插值，复用引擎 120Hz 子步；机关命中、旗点、协助铃、复活和积分由服务器确认。
  `inputMode:'scramble'` 在短网络空隙中保留轴向移动，跳跃 / F / R 只消费一次，超时与失焦释放；不增加客户端行走速度。
  冲线后观赛、首位冲线后 20s 收尾、按名次加派对积分、READY / 下一轮与总榜都已接入；坠落仍为存档重试，不切观赛。
  离开房间的角色标记 `left` 并退出运动与观赛候选，未完赛者排序在仍连接者后；短断线重连保持原角色。
  石台缓存局部几何 / 法线 / 光照，移动浮台只平移缓存，远景省略矿物颗粒 / 倒角细节，雾色分桶缓存；保留石质外观。
  镜头与音效用稳定 `networkRoundKey`，防止每次网络视图新对象导致镜头反复重置 / 音效重播；复活不插值穿越地图。
  尚无专属背景音乐，仅合成音效。Scramble 共 57 项引擎 / 渲染 / 音频 / 预测 / 实际房间测试（2 项需 `DEMO_TEST_URL`）；
  机关模型 4 项覆盖左右拳套表面朝向、活塞连接、全机关相位 / 协助状态有效几何、动画缓存复用；
  传送带新增 4 项覆盖第一关推力 / 跳起脱离、回转环连续性 / 同速同向、30/60/120 FPS 联机预测一致和渲染 / 缓存边界。
  音效新增 2 项覆盖真实引擎跳跃 / 击飞 / 经过存档后的提示、快照去重与机关声避让；镜头断言覆盖抬高后角色比例和落脚点可见范围。
  8 个真实 WebSocket 客户端已完整跑完一局：7 人通关、3 处协助铃同步、20s 收尾、积分 / 重连 / READY / 旧输入隔离通过。
  困难路线 2/4/8 AI 都能正常冲线，AI 使用真实跳跃与机关碰撞，会失败并重试；并非保证全员完赛。
  旧版已实机完整通关，本版追加验证第三人称连续小平台、第一旗点、窄桥与存档复活，手机保持横屏操作。
- **Slime Sumo 联机与单人版**（2026-10-29）：第 07 格现已支持 2–8 人房间、派对积分、READY 和观赛；
  SOLO → `SLIME SUMO` 或 `/sumo` 保留机器人练习。服务器统一判定碰撞、掉落、KO 和胜负。
  持续蓄力输入经过 60 Hz 本地预测，短暂丢包保留按住状态；失焦 / 触控取消 / 真正断线会取消蓄力，避免误发射。
  镜头按网络回合标识保持平滑，不因新快照对象重置。
  本地八客户端完整对局、重连、计分与新回合通过；`test/sumo-network.test.js` 覆盖预测 / 抖动 / 取消。
  开局可选 2–8 个角色（玩家 + 1–7 个 AI），保留名字 / 颜色 / 帽子。独立页面沿用现有像素面板，
  手机横屏摇杆 + 长按蓄力按钮；WASD 移动并决定朝向，按住 Shift 减速至 38% 蓄力，
  松手按面朝方向弹射，最长蓄力 1.3s、速度 8.5→15、恢复 1.15s。
  撞空后打滑 0.65s；真实身体碰撞经过多轮求解，支持连锁撞击、击退 / 蓄力中断、KO 归属。
  浮空圆形棋盘擂台从 12s 起持续缩小，30s 起每 12s 有 2s 风向预警、4s 阵风。
  90s 上限、掉落淘汰、最后存活者胜；同一步双双掉落为平局，避免按玩家顺序发胜利。
  淘汰自动观赛，Q/E 或左右按钮切换；暂停 / 失焦 / 触摸取消会丢弃蓄力，避免误发射。
  镜头改为 1.6 倍近景，平滑跟随自己 / 当前观战角色，模型与配饰再放大 18%；
  仅调整 Sumo 视觉，碰撞半径不变。倒计时 / HUD 固定，缩圈不改变倍率，换局与屏幕变化重置取景。
  挤扁、弹射拖影、撞击火花 / 抖屏 / 怒气记号、掉落动画与蓄力 / 冲撞音效已接入。
  战斗 BGM 使用用户豆包分享的《弹弹擂台笑》（2026-10-27，64s AAC 原音轨，`sumo-bgm.m4a`），
  正式开局以 12% 音量循环播放，观战继续；暂停 / 失焦时暂停，恢复续播，重开归零、结算 / 退出停止。
  SFX 开关仍只控制蓄力 / 碰撞等音效，与背景音乐独立。
  AI 会侧身躲开蓄力轨迹，所有角色共享同一套速度 / 冲撞物理，没有作弊加成。
  逻辑在 `sumo.js`，视觉在 `sumoRenderer.js`，页面 / 输入在 `sumoApp.js` / `sumo.html` / `sumo.css`。
  `test/sumo.test.js` 覆盖出生、蓄力释放、碰撞链、帧率一致、缩圈风场、最终决斗及观赛，
  并验证电脑 / 手机近景、30/60/120 FPS 跟随、观战目标死亡回退与镜头重置。
  联机入口在 `public/party.html`，共八款游戏；其余游戏规则保持原样。
- **Slime Rally 联机与单人版**（2026-10-26）：游戏架第 06 格，2–8 人房间 / 派对队列 / READY / 领奖台；
  右下角 SOLO → `SLIME RALLY · DEMO` 继续打开独立 `/rally` 页面，玩家 + 3 个机器人。
  使用用户自己的 main 版本；Dean 临时服务器已停止，新猜谜游戏未合并。
  `rallyTrack.js` 为 Jelly Gardens 闭环赛道（长直道、连续发夹弯、S 弯、减速草肩及轮胎护栏），
  地图扩大到 4000 × 2900，赛道长约 13,685（比初版增加约 15%），普通路宽 300、起跑区宽 480。
  每排 4 车、横向间距 92；8 人位置为 4 × 2、排距 120，均在直道上。发车后 800 单位保持
  全宽，再用 1000 单位平滑收窄；`gridSlot` / `roadWidthAt` 统一出生位及绘制 / 草地 / 护栏宽度。
  AI 起步保持各自车道再逐渐并线；4 / 8 车整局、发车无碰撞及外侧车道检查已通过。
  `rally.js` 为固定小步物理 / AI / 碰撞 / 检查点 / 两圈排名，`rallyRenderer.js` 为缓存像素地图、
  低机位斜俯视追车镜头、小地图、赛车与原有史莱姆 / 帽子、轮胎印 / 火花 / 氮气尾焰 / 撞击反馈。
  镜头平滑跟车头角度，漂移时不跟横向滑动方向；近大远小，有天空和远处赛道。
  仍为 Canvas 2D / 原有平面物理：512 像素宽扫描线缓冲采样地面，树 / 路牌 / 护栏 / 赛车
  按相同透视位置、远近顺序绘制；前景树会淡出以免挡住自己的车。名字 / 驾驶员 / HUD
  保持正向，小地图固定方向并显示车头箭头。`perspectiveView` / `projectPoint` 共用地面与物体投影。
  **赛车模型**：`rallyKart.js` 定义倒角车壳、斜车头、座舱 / 后置引擎、双排气、升高尾翼和
  四个独立圆柱轮胎，共 7 个实心部件；车体按真正的三维顶点 / 面投影、明暗和遮挡绘制。
  轮胎按行驶距离滚动，前轮随转弯偏转，氮气为排气口的锥形火焰；史莱姆 / 帽子仍为独立像素角色。
  `/rally-kart` 是可拖动旋转 / 缩放、前 / 侧 / 后 / 顶视、8 色预览的车模页面。
  `Models/slime-rally-kart.glb` 为可编辑的约 93 KB 车模（7 个命名节点，4 个独立车轮，不含角色 / 火焰），
  运行 `node scripts/export-rally-kart.mjs` 可从同一网格重新导出。相关验证见 `test/rally-kart.test.js`。
  `rallyApp.js` / `rally.html` / `rally.css` 为独立 UI，沿用奶油金线紫边素材与字体。
  自动加速，A/D 或左右键转向；按住 Shift 漂移，释放后奖励短加速和氮气；Space 消耗
  35 氮气加速 1.15 秒（上限 100，初始 70）；S/↓ 刹车。
  普通转向角速度从 1.95 降为 1.35 rad/s（降低约 31%），漂移维持 2.35 rad/s，鼓励漂移过弯。
  `rallyTrack.START_FINISH` 共用于出生区棋盘线、地图和物理判定：按顺序过检查点后，
  必须正向穿过棋盘线的赛道范围才计圈 / 冲线，最终车位停在实际越线点。
  **漏计圈修复（2026-10-27 补强）**：弯道最近路段投影切换会让累计 `progress` 偏移。
  之前只修了终点线，普通检查点仍依赖累计估算，落后超过一个区间会漏登记并阻止计圈。
  现以顺序穿过实际检查点平面为准，每过一点都校准 `progress`，不再用估算距离决定是否过点。
  普通检查点覆盖路面和可行驶草肩；圈线保持原棋盘线 / 正向 / 路面范围要求。
  复位和大幅位置修正不当作开车过点，逆行和跳过前面检查点不会计入。
  回归包含普通点落后超过一个区间、虚高估算、实际输入完整两圈、原宽走线与最终 10 秒结算。
  该次复验：默认 316 项中 305 通过、11 项联机检查按配置跳过；另单独实跑 8 个 WebSocket
  客户端，全部完成 32 个检查点 / 两圈，64.765s 首位冲线、74.765s 结算，完整 10 秒不变。
  `rallyAudio.js` 为单人及联机共用的持续轮胎摩擦声 / 氮气喷射声，本地预测即时触发，
  松开、氮气结束、静音、暂停、离开和冲线都停止，不重叠堆积。
  战斗 BGM 已接入用户豆包分享的《彩园飞驰》（2026-10-27，90s AAC 原音轨，`rally-bgm.m4a`），
  联机与独立 `/rally` Demo 正式开局以 12% 音量循环播放，观赛继续，结算 / 离开停止；
  Demo 暂停 / 失焦时暂停音乐，恢复从原位置继续，重开从头播放。SFX 开关仍只控制驾驶等音效。
  R 复位到最近通过的检查点之前 55 单位处，消耗 15 氮气、2 秒 CD，不增加检查点。
  每圈必须依次经过 16 个检查点，
  逆行 / 横穿地图不能跳圈。每车两圈；无人冲线时 120 秒结束，有人冲线后固定完整 10 秒再结算
  （不因全员提前完成而提前结束，临近 120 秒冲线也保留完整窗口）。物理在截止时刻停止，
  已完成者按冲线时间、未完成者按当时赛程进度排名并发分，之后冻结名次。
  自己冲线后自动观赛：`rallySpectator.js` 选择仍在跑的对手，Q/E、A/D、左右键或手机
  PREV/NEXT 按钮切换。手动选择不随排名变化而跳走；被观赛者冲线后自动换人；全员冲线则
  仍可切换车辆等待结算。追车镜头、名次 / 圈数 / 小地图箭头一起跟随目标；底栏显示车手与速度，
  顶栏显示距结算的倒计时。观赛不控制对手，重开恢复自己的镜头与操作。
  手机横屏有转向 / 刹车 / 漂移 / 氮气按钮；P/Esc 暂停，失焦 / 切后台自动暂停。
  开局 START RACE → 三盏像素起跑灯 / 3、2、1、GO 面板，配 SPACE 氮气加速提示；
  GO 后提示移到上方，用过一次加速或起步 6 秒后收起；暂停隐藏、重开恢复，适配手机横屏。
  `test/rally.test.js` / `test/rally-spectator.test.js` 覆盖物理、整局 AI、完整 10 秒、压线超车、
  同一步内先冲线者、观赛循环 / 自动换人 / 重开，以及完成后禁止驾驶输入。
  **联机手感**：`rally.stepPlayer` 与真实驾驶共用物理，`RoundPrediction` 即时预测本车转向、
  漂移、氮气、复位和近处碰撞；服务器仍独占检查点 / 冲线 / 计分。按序确认与重放输入，
  小幅位置及车头校正以约 70ms 收敛；对手位置、车头和车轮进度用 70ms 插值。
  服务器在短暂缺帧时延续方向 / 刹车 / 漂移，350ms 失效或 release 即清除，不重复氮气 / 复位。
  30/60/120 FPS 均保留完整按住状态；镜头与轮胎印按 `networkRoundKey` 保留，避免每包重置。
  S / ↓ 才是刹车，R 或手机 RESET 复位；失焦 / 旋转清除按住按钮。氮气结束平滑减速。
  已退出玩家不再移动或碰撞；冲线后的观赛与按键切换接入联机，换局恢复本车镜头。
  名次积分加入现有派对总分，`roundPoints` 保存本局得分。`test/rally-network.test.js` 验证
  200ms RTT / 抖动 / 丢包 / 重放 / 插值 / 持续按键 / 积分；`test/rally-online.test.js` 实际
  使用 8 个 WebSocket 客户端完成比赛与重连。本次漏计圈修复复验加入变换走线的车手，
  所有客户端均收到第二圈更新、8 车均完成两圈并停在棋盘线：63.366s 首位冲线、73.366s 结算。
  另有 12 种不同走线均完成两圈；该次回归为 283 项通过、11 项联机检查按配置跳过。
  `test/rally-audio.test.js` 检查持续发声复用、漂移 / 氮气的区别及静音 / 暂停 / 结束停声。
- **Laser Hop 联机已完成**（2026-10-24）：游戏架第 05 格、2–8 人房间、随机派对队列、
  READY、积分累计、最终领奖台和同房重开全部接入；SOLO 保留。相同横坐标竖排出生，
  自由移动 / 跳跃，激光逐波加速、缩短发射间隔；胜负、碰撞、积分由服务器判定。
  战斗 BGM 已接入用户豆包分享的《跃动追光》（2026-10-27，85s AAC 原音轨，`laserhop-bgm.m4a`），
  单人 / 联机正式开局循环播放，音量 12%，结算 / 退出练习停止，与现有音效独立。
- **六款小游戏统一低延迟同步**：新增 `ws` 运行依赖，更新后先 `npm ci`。
  服务器固定 60 Hz 物理 / 30 Hz 快照；双向长连接传输入，各游戏共享 `stepPlayer` 做本地预测，
  按服务器确认序号校正并重放未确认操作。其他玩家使用约 40 ms 插值，不再叠加旧渲染平滑。
  大地图 / 未变化的地砖与金币段省略传输；重连和换局发送完整基线。保留 SSE / HTTP 降级。
  输入按固定帧限速、去重、限制积压，`roundId` 隔离上一局 / 大厅输入；失焦、旋转会及时释放操作。
  服务器依然独占拾取、交接炸弹、卡牌、淘汰和计分，客户端不会预测这些结果。
  详见 `DESIGN.md` §12、`realtimeSync.js`、`roundPrediction.js`、`realtime.js`。
- **派对 UI 已全流程统一**：采用用户认可的奶油 / 金线 / 紫边面板、绿色按钮和圆润字体，
  覆盖名字与装扮、建房 / 加入、8 格游戏架、游戏介绍选择、等待大厅、五款小游戏的单人 / 联机、
  观战、局间 READY 和领奖台。主菜单动画与原画保留，规则面板使用新样式。
  `partyUI.js` / `partyUI.css` 统一素材和伸缩边框；手机横屏保留独立摇杆 / 操作区，装扮与
  多人结算名单可在面板内滚动。名册头像会显示帽子和彩虹皮肤。素材与生成记录见 `public/ui/README.md`。
- **小游戏封面**（2026-10-24）：按用户要求改为直接绘制的简化马赛克像素图，四张均使用游戏里
  的史莱姆与场景配色。`public/gameCovers.js` 管理草地消失、炸弹追逐、颜色格、金币喷泉四种
  图标，按卡片尺寸完整缩放；手机上可玩游戏的一排比预留位置稍高。以后改封面请改这个模块，
  不要在 `app.js` 恢复旧的散落绘图或整张地图截图。


## 1. 当前实际状态

| 项 | 状态 |
|---|---|
| SkyWalker | 单机练习 + 建房联机，完整规则（§4） |
| Hot Potato | 单机练习 + 建房联机，完整规则（§5） |
| Color Rush | 单机练习 + 建房联机，已有引擎注册和游戏卡 |
| Coin Dash | 单机练习（玩家 + 3 bots）+ 2–8 人联机；游戏架第 04 格 / SOLO，5 分钟上限 / 先存满 100，外围空投卡牌 |
| Laser Hop | 单机练习 + 2–8 人联机，第 05 格；完整派对队列、READY、计分、重连 |
| Slime Rally | 第 06 格，2–8 人联机；本地驾驶预测、车头插值、观赛、十秒结算、派对累计积分；SOLO `/rally` 保留 |
| 派对流程 | 已完成：建房多选游戏、随机顺序、局间排行榜 + 全员 READY、最后一局直接结算、领奖台（前三名史莱姆 + 彩带）、结算后同房间重新选游戏 |
| 积分 | 名次积分表跨局累计；局间与领奖台都显示 |
| 等待大厅 | 建房 / 加入后进入 Party Terminal：排队栏杆、候场长椅、房间码、名单、联机移动跳跃、5 段跑酷；跌落重置，无淘汰 / 正式积分 |
| 房间码 | 6 位纯数字；同服务器实例内有效 |
| 装扮 | 12 顶帽子（含 NYU 帽 hat17，单独下调 4 单位，不做镜像）+ 8 种颜色 |
| 触屏 | 摇杆 / WASD 十字键二选一（装扮页选择，桌面不显示） |

## 2. 启动与验证

Node.js ≥22，无构建步骤；运行依赖为 `ws`，更新后需要安装。

```sh
cd PartyGame
npm ci
npm start
# http://localhost:4173/home  进入动画与主菜单
# http://localhost:4173/      名字/形象 → 建房或加入

npm test
# 当前基线：343 项，332 通过、11 项联机测试默认跳过

# 手机联机：用局域网地址启动
HOST=0.0.0.0 npm start

# 完整验证（服务须已启动，约 140 秒）：
DEMO_TEST_URL=http://localhost:4173 npm test
# 预期 343 项全部执行且通过
```

2026-10-26 完整网络验证：286 项全部执行且通过，覆盖六款游戏。Coin Dash 与 Slime Rally
均使用 8 个真实协议客户端；赛车覆盖整局 / 重连 / 冲线窗口 / 派对积分。
本机输入到另一端快照数据约 34–36 ms，快照约 30 次/秒；这不是跨公网延迟测量。
两浏览器已实测全部五款的移动 / 跳跃 / 冲刺，Laser Hop 手机横屏已验证，控制台无错误。
截图和验证摘要在 `artifacts/laser-hop-online-*.png`、`artifacts/online-*-verified.png`、
`artifacts/network-verification.md`。

房间、会话和分数只存在服务端内存中，重启服务会清空。**改过游戏引擎或 `server.js` 后必须
重启服务**（不会热更新），浏览器也要刷新。手机只做横屏，竖屏显示旋转提示。

### 等待大厅（2026-10-22）

`public/waitingRoom.js` 是独立候场模拟，`waitingRoomRenderer.js` / `waitingRoom.css` 是
浅奶油色 + 鼠尾草绿的像素候场车站。创建/加入后使用 `snapshot.lobby`，正式 `game` 仍为 null，
所以等待时允许朋友继续加入；所有人通过现有输入 / SSE 同步移动和跳跃。大厅没有比赛时限，
跑酷有 5 个按顺序的跳台，失败复位，圈数仅作热身提示，不改变正式积分。

房间码、已到场名单、游戏池、房主开始入口留在独立侧栏。满两人后房主可随时开始，
服务端清空候场输入并创建正式游戏；客户端恢复原游戏 HUD / 观战 / 触控操作。
大厅支持键盘、横屏摇杆和 WASD Pad，原有三款小游戏规则没有修改。

大厅自己的角色由 `waitingPrediction.js` 以固定 60Hz、共享 `stepPlayer` 立即预测，
服务器 `lobbySync.js` 按实际时间预算处理顺序输入帧并回传 `ackSeq`；客户端从已确认状态
重放未确认输入。HTTP 排队确认与模拟执行确认分开，重发不会重复移动/跳跃。别人继续插值，
自己不额外缓动。超时/断线队列和历史有上限；后台标签页的跳跃/掉落可收尾，开局清空候场队列。
`test/waiting-prediction.test.js` 覆盖模拟 200ms 往返 + 抖动、不同 FPS 等速、停步反向、
跳跃/碰撞/复位、重复包、速率限制和房间重置。每次新建房间仍先询问是否显示游戏介绍。

大厅跑酷现在有每房间唯一的彩虹身体皮肤奖励：服务器 `lobbySync.js` 在首次按顺序完成
01→05 时锁定 `rainbowWinner` / 名字并设置 `skin: 'rainbow'`。客户端预测不能授奖，
创建/加入/输入请求中的皮肤或圈数不能伪造资格。获奖者离开后也不重新发奖。
`server.js` 把获奖皮肤同步到房间玩家资料，三款小游戏、后续局次、头像和领奖台都保留它；
基本颜色和帽子不变。奖励只属于当前房间身份，不存为账号永久皮肤。
共享 `sprite()` 的可选 `skin, clock` 参数只替换果冻身体填色，流动彩虹不覆盖表情、
高光、轮廓、透明度或配饰。`test/rainbow-skin.test.js` 和真实联机跑酷测试覆盖唯一授奖、
重放、保留帽子/颜色、离房锁定及三款游戏传递。

`test/waiting-room.test.js` 覆盖出生、速度、栏杆碰撞、复位和每段真实跳跃；`server.test.js`
新增候场同步、加入不重置位置、输入过期停止、房主交接、开局权限和切换测试。

### SkyWalker 草地与消失效果（2026-10-22）

`public/renderer.js` 的 `drawTile()` 使用原创 16×16 像素草皮贴面，参考 Minecraft 草方块
顶面的深浅颗粒感；不再绘制草簇。固定格子种子选择贴面变体，小型画布缓存贴面，纹理随镜头
缩放、不随帧随机闪动。进入警告后立即移除草皮，黄色、橙色、红色及下坠中的格子均没有草。
底色仍连续从草绿变为金黄、橙红，警告格保持干净，无草皮或裂纹；
到期后沿用 0.45 秒的视觉下坠淡出。踩踏 1 秒失效、外围 3 秒预警和碰撞规则没有改动。
只影响 SkyWalker；`test/skywalker-tiles.test.js` 覆盖颜色连续性、无闪烁、纹理缩放、
透明度恢复和外围预警时长。镜头外的格子跳过绘制，减少草叶细节带来的绘制负担。

## 3. 下一步任务（按顺序）

### 已完成：Color Rush 开联机

1. `server.js`：把 `colorRush.js` 注册进 `ENGINES`，`getStatic` 白名单无需新增（已有路由）
2. `public/index.html`：host 游戏架第 3 格改成可选卡（`select-colorrush`），
   `game-cover` 里放一块 `colorrush-cover` 画布，画一张色块风格的封面
3. `public/app.js`：`updateLineup()` 的三处游戏列表扩成三个游戏；`enterRoom` 的 `games`
   数组加上 `colorrush`；`openHostChooser` 的预选列表同样扩展
4. 联机注意：Color Rush 有**整格占位碰撞**（见 §5 的 3.4），服务器权威模拟下已实现，
   联机时只需按现有 30Hz 快照 + 客户端插值即可
5. 验收：两人建房选 Color Rush → 开局 → 名次积分进排行榜 → 局间 READY → 下一局正常

### 已完成：Coin Dash 外围路线 / 空投卡牌版本（2026-10-23）

- 按用户最新六点要求替换初版：大地图、全图金币、中央喷泉撒币、真实障碍、唯一公共交币点、
  固定方向冲刺 1.5 秒 CD、撞击掉落 `ceil(携带数 / 2)`。
- 2–4 人 33×25；5–6 人 35×27；7–8 人 37×29。所有玩家从西南公共营地的相邻旗位出生。
  地图外圈改成不对称路线：GARDEN LOOP（三格宽花园绕行）、RUINS CUT（单格石墙窄道）、
  SOUTH ROAD（直达营地的南侧路）。路牌、路面色和真实树篱 / 石墙区分路线；营地仍是唯一公共存币点。
  中央高台有四个三格宽的台阶入口，场上有树篱、石墙、木箱和石柱，喷泉本体也阻挡移动。
- 预放 160 枚金币，优先中心区、其次中圈、外圈稀疏；初始格子唯一，中心占满后向其他空格分配。喷泉每 5 秒喷出 6 枚，营地 6.5 格内不生成金币，
  金币沿弧线飞至全图可走的位置，落地才可拾取。喷泉供币预算 320 枚；满载时循环刷新远离
  玩家三格以上的旧金币，不动新掉落的币或空中金币。每格最多一枚落地金币，空中金币不预占格子；
  落地时已有金币就消失。同一批到达按落地时间、ID 排序。`discardedCoins` 记录这些有意消失的币。
- 携带上限 20。0–10 枚速度为 `3.4 - 0.04 × carried`；超过 10 枚为
  `max(1.65, 2.3 - 0.065 × (carried - 10))`。空手 / 10 / 11 / 20 枚分别为 3.4 / 3.0 / 2.235 / 1.65，
  有明显重载分界；所有玩家相同，步行和冲刺都受影响。
  冲刺持续 0.28 秒、2.6 倍、CD 1.5 秒、接触范围 0.7 格。冲刺途中不转向，撞墙停止；
  一次冲刺对同一人只生效一次。单数向上取整；金币直接落在受击者周围 3×3 的可走空格，
  逻辑格位立即占用；渲染用 0.24 秒表现金币从身体爆出，0.25 秒后可重新拾取。最多九个格位，已有金币、墙和溢出的币都不会造成叠放，
  放不下的计入 `discardedCoins`；玩家仍扣除应掉数量（普通一半，清空卡为全部）。掉币无视喷泉数量预算。
- 所有人在出生点的同一个 SHARED DEPOT 交币（`x=4.5, y=rows-4.5`、半径 1.8 格，虚线圈标记）。
  需带币连续待满 1.5 秒，`bankProgress` 可见；离开 / 死亡 / 被冲刺撞击立即清零。
  被撞按普通 / 清空卡规则掉币，受击当帧不累计存币。每人独立读条，完成才一次性记入 banked。
  回合上限 300 秒，首次成功存到 100 提前结束，含双倍存币加成；携带币和派对名次积分不算。
  同一帧按实际读条完成时间处理，后完成的人不能抢走先到 100 的结果；完全同时完成按 banked 排名，
  同分共享较好名次。`endReason` 分 target / time；计分一次，READY 和派对队列沿用。
- `coinEvents.js`：每 30 秒一个外围空投（30…270 秒），降落 1.2 秒。排除整个西南出生象限和营地
  9 格内，确保可走可达；未开的箱子保留。每箱只有一张随机卡。靠近 1.15 格自动读条 3 秒，
  离开 / 换箱 / 被冲刺撞中（含空手）清零；竞争者仅最早完成者拿到，真正同时按 ID 稳定裁决。
  拿到即激活，无额外使用按钮：
  - DOUBLE BANK：下次成功存币 ×2；被打断保留；多拿仅刷新，不叠 ×4。
  - WIPE STRIKE：下三次成功命中让对方掉光携带币；空挥不耗，命中空手玩家也耗，
    一次冲刺撞两人耗两次；多拿刷新到 3 次，上限 3。仍只在 3×3 空格散币，溢出消失。
  - LEADER BIND：按 banked 榜束缚最高的其他存活玩家 5 秒；自己第一就选第二，
    同分按名册顺序且绝不选自己。仅禁移动 / 冲刺，可拾币、受击、在附近继续读条；旧冲刺立即停，
    按住的冲刺不会在解除时自动触发。多次效果刷新剩余时长，不叠加长于本次 5 秒。
  双倍额外收益计 `bonusTotal`，账目为 mintedTotal + bonusTotal = 场上 + 携带 + banked + discardedCoins。
  机器人会绕路争空投并等满读条；所有卡牌和控制状态换局归零，装扮 / 派对积分保留。
- `coinMap.js` 提供共用地图、碰撞、台阶高度、寻路和金币落点分区；机器人能绕过障碍运币。
  `coinRenderer.js` 有花园 / 高台层次、飞行金币、小地图、公共交币指示与存币反馈。
  金币换用用户原图 `coin-spin.png`，`coinSprite.js` 六帧循环旋转（10 fps、错开相位），运行时只去掉
  与外侧相连的白底，保留星星高光。所有帧高度和中心固定；爆币有落点阴影。
  场上金币放大 20%；携带者头顶改为用户金币正面图标 × 数量，金色边框，字更大。
  受击有金币弧线 / 冲击粒子和 1.1 秒的小生气表情；仅受击者镜头抖动 0.32 秒，HUD 不抖。
  `coinFeedback.js` 按服务器 `hitSerial` 去重音效：撞击低音 + 爆币叮当声，近处也能听到，自己受击更响，
  受 SFX 开关控制；新局或旧快照不补播。空手受击也有反馈。
  空投全图 WARNING 显示 4 秒，配闪烁小地图、屏外方位和警报音；`dropNotice` 独立保留，
  恰好同时开箱不会被卡牌通知覆盖。HUD / 角色展示开箱读条、双倍待存、清空次数和束缚倒计时。
  拾币音效使用用户提供视频的原声 `coin-pickup.wav`（0.652 秒 / 单声道 44.1 kHz PCM），
  仅去前后静音和极短边缘淡入淡出，不改变音高或速度。`coinAudio.js` 缓存解码，最多四声部重叠，
  SFX 静音 / 离开页面立即停止；不循环播放。按服务器 `pickupSerial` / `pickupAt` 识别自己的拾币，
  不根据 carried 增加猜测；同帧捡币 + 存币 / 终局也不漏播，重复快照 / 他人拾币 / 历史快照不补播。
  已验证 WAV 路由和双客户端真实拾币、存币、拾币序号一致。
  客户端与服务器保持同一规则，皮肤、帽子、原有派对流程均保留。
- Coin Dash 引擎 / 地图 / 渲染共 61 项单元测试；另有真实双客户端测试，覆盖绕路拾币、1.5 秒存币和受击打断、
  全员空投警报、3 秒开箱自动激活、先存到 100 结算、金币账目、积分回写和 READY 重置。
  本次网络优化后全项目 236 项（10 项联机默认跳过）；新规则 / 渲染 / 同帧警报用例通过，联机实跑亦通过。

### 任务 3（选做）：Push Party

小平台相扑推人，因碰撞手感 + 延迟最难调，排最后。

## 4. 文件地图

| 文件 | 职责 |
|---|---|
| `public/engine.js` | SkyWalker 引擎 + 共享 `COLORS` / `HATS` / `POINTS` / `awardPoints` |
| `public/potato.js`、`potatoRenderer.js` | Hot Potato 引擎与渲染（落日市集场景） |
| `public/colorRush.js`、`colorRushRenderer.js` | Color Rush 引擎与渲染（Solo 可用） |
| `public/coin.js`、`coinMap.js`、`coinRenderer.js`、`coinSprite.js`、`coinFeedback.js`、`coinEvents.js`、`coinAudio.js` | Coin Dash 规则、地图碰撞 / 寻路与花园高台渲染（Solo / 联机） |
| `public/scramble.js` / `scrambleCourse.js` / `scrambleMechanisms.js` / `scrambleRenderer.js` / `scrambleApp.js` | Slime Scramble 四段机关跑酷、机关模型、存档复活、正式房间联机、SOLO 及观赛 |
| `public/renderer.js` | 共用 `sprite()`、`hatImage()`、`cameraFor()`、`drawTile()`、`sky()`、`fallTrail()`；帽子微调用 `HAT_DY` 表 |
| `public/waitingRoom.js` / `waitingRoomRenderer.js` / `waitingRoom.css` | 创建房间后的独立联机候场大厅、跑酷、排队主题 UI |
| `public/waitingPrediction.js` / `lobbySync.js` | 大厅本地预测、顺序输入确认/重放、服务器时间预算（仅大厅） |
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
- 生存游戏统一用 `engine.js` 的 `awardPoints(g)`；Coin Dash 按存币排名使用同一份
  `POINTS`，并列共享名次，不能因全员 alive 而给所有人第一名积分。
- 提交前 `npm test` 必须全绿；改过服务器/引擎要重启服务再验证。
- 提交信息用英文一行说明，推到 `main` 前先 `git pull --rebase`。

## 2026-10-29 — Rules + actual gameplay introductions

- `public/gameIntro.js` / `gameIntro.css`: all eight games have concise rules and
  actual ~5s gameplay footage, left rules / right video on desktop and phone
  landscape. Videos are local silent H.264 MP4s plus WebP posters in `public/intro/`.
- Room integration uses authoritative `introduction.active`, `holdLeft` and
  `roundId`. YES requires five seconds of visible playback, then an explicit READY
  from every player before 3–2–1. NO skips both introduction and readiness gate.
- Selected clips preload in the waiting room. Videos loop until everyone is
  ready and pause on end/leave/background. Late/new clients must watch five local
  seconds; hidden or blocked playback does not count. Autoplay rejection offers
  a play button.
- `introMediaServer.js` exposes only the eight versioned MP4/poster pairs, with
  HEAD, byte-range and invalid-range handling; no recording endpoint is deployed.
- Sumo remains a solo demo, with the same rules/video on its ready screen. This
  change does not add Sumo networking or change game engines/rules.
- Local capture/preview tooling: `node scripts/intro-capture-server.mjs`; open
  localhost:4175 to regenerate, `/preview` for responsive cards, `?gallery` to
  inspect all clips. Keep capture foreground. Scripted scenes use real physics,
  pickups, hits and deposits; recording metadata checks successful core actions.
- Tests: eight real-engine scene tests; asset/controller/hold/range unit tests;
  opt-in live tests cover every room game's intro hold, skip, HEAD/206/416 and
  restricted media paths. See README's regeneration steps.

### Scramble standalone introduction follow-up

The `/scramble` solo ready screen now uses the shared rules/video component too,
matching its existing online introduction. Starting, pausing and results hide
and pause the preview; leaving disposes it. `solo-intro` supplies the responsive
ready-card styling shared with Sumo. Verified actual MP4 autoplay and stopping
on start in the browser; all 14 introduction tests pass.

### All-player introduction READY gate (2026-10-29)

- `introductionGate.js` owns the round-scoped wait and READY set. The simulation
  remains at countdown -3 even after the five-second minimum expires. Only all
  current participants' `/api/intro-ready` votes release it. Scoreboard READY NEXT
  remains separate. Rejects premature/stale votes and clears old inputs on release.
- Room snapshots expose `introduction: {active, watchLeft, ready}`. Reconnecting
  retains the server vote; leaving/session expiry removes that player and can
  release an otherwise-ready room. Every new mini-game starts a fresh vote set.
- The shared card shows player names, readiness count, a mandatory-watch state,
  then READY. After confirming, the player keeps watching the loop while waiting.
  Failures can be retried; in-flight/accepted votes cannot be double-submitted.
- Embedded solo practice and standalone Rally/Scramble/Sumo require the same five
  seconds and READY; bots are ready automatically. A new solo run resets the gate.
  Mobile ready cards use the full viewport so the button is never below the arena.
- Verified all seven online games, no-intro skip, eight-player reconnect/host
  transfer/leavers/next-round reset, HTTP/SSE compatibility and Laser multi-round
  scoring. Browser checks cover two real players, mandatory-watch/READY/wait/start,
  and the three standalone pages in phone landscape.
