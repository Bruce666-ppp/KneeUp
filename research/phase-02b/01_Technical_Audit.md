# 01　技术审查与研究校准

所有行号对应 v1-course-project（956c94c9d735b5d5fc6d4a1f8944032558346af0）。可用 `git show v1-course-project:js/ai/pose-engine.js` 等复查。结论限于提供的文件、公开网页、实际运行与公开部署元数据。没有检查实物。

## S0–S1　保护与版本识别

- 当前会话起始目录没有 Git。另有历史工作区，发现一份 80093f7 上的脏树，含 README、QR、素材等修改，未在其上操作。选用已有干净克隆 764a3cb7ef1229aa9ba3814944bf975411dcc98b，origin 为 https://github.com/Bruce666-ppp/KneeUp.git 。fetch 只更新远程跟踪引用，原本地 main 仍在 764a3cb，落后 1 个提交。此克隆历史较浅。
- 远程 HEAD/main、下载 ZIP 注释、[Pages 部署 8622425076](https://api.github.com/repos/Bruce666-ppp/KneeUp/deployments/8622425076) 的 ref main 与 SHA 对齐。ZIP 去掉顶层文件夹后与 Git 树的路径及 323 个 blob 全部匹配。公开首页与 index.html 按文本比较一致。创建前本地和远端均未发现同名标签或分支。
- 本地轻量标签固定上述 SHA，新 worktree 检出 research-v2。README.md:29–36 指向 main 根目录，存在 .nojekyll，树内无 .github/workflows 或 YAML。package.json:5–8 的 build 是地址同步，未运行。未发现研究分支自动发布路径。Pages 设置接口返回 404，无法排除仓库外的钩子。未推送、未部署、未合并。
- 审查范围覆盖静态入口、脚本、锁文件、固件、测试及资源清单。二进制文件做完整性比对，未逆向 WASM、逐帧鉴定视频或验证 CAD 尺寸。供应库按调用边界检查，未做供应链安全认证。

## S2　从输入追到界面

|证据路径和函数|实际数据流与边界|
|---|---|
|package.json:1–15，README.md:7–19，js/router.js:1–16|原生 ES 模块，六个 hash 路由。静态站本地提供 Three、Draco、Chart.js、MediaPipe 和模型。npm 开发依赖为字体、二维码、字形工具，运行 Lab 不需要安装。|
|js/ai/mp-loader.js:6–48 loadPoseLandmarker，js/demo-bind.js:35,135–151|本地 lite、VIDEO、单人，检测与跟踪 0.5，GPU 失败尝试 CPU，共享 6 秒预算。detectForVideo 后每侧髋膝踝 visibility 均 >0.5 才进入 5 帧上中位缓冲，否则清空。publish 输出二元可见性，不能还原每点置信度。原演示另有模拟和 BLE 路径。|
|js/ai/pose-engine.js:6–36 kneeAngle，41–62 median/symmetry|人物左右对应 23/25/27 和 24/26/28。膝到髋、踝两向量的二维点积除模长乘积，截断至 ±1 后 arccos 转度。伸直约 180°，下蹲角减小。零长返回 180，可能掩盖缺失。归一化 x/y 未作宽高比或透视校正，不能当作三维解剖屈曲角。对称度 S=clip(100−100×abs(L−R)/60,0,100)。|
|js/ai/pose-engine.js:73–86 qualityScore，94–115 OneEuro，125–151 RepCounter；js/game/game.js:106–121,299,317–360 processFrame|质量用 S、深度和节奏，权重 .45/.35/.20，缺项重新归一。深度越界距离除 1.5 倍目标宽度、时间误差除 0.8 倍目标时长，各从 1 扣减并限幅。游戏用动态区间和节奏，受等级影响，不能作独立真值。双侧取小角，单侧可用则取该侧。低于 100 进入 DOWN，高于 160 返回，间隔至少 400 ms 计次，非连续谷底停留。默认 valley>110 的浅蹲标志在此进入条件下难触发。OneEuro 内部导数供滤波，主链未输出双膝角速度。>185 的游戏红线也不可能由标准 acos 产生。|
|js/ai/sim-source.js:7–58 createSimSource，js/ai/assist-sim.js:16–66 createAssistSim|前者 90–170°、右侧加 3°、3 秒余弦和有状态种子噪声，重复调用同一 t 仍会推进噪声。后者独立生成活动、速度、SI、疲劳。速度字段在 js/views/assist.js:306 显示 km/h，不能当角速度。|
|js/views/assist.js:281–290,318–327，js/ai/assist-runtime.js:12–40，js/game/game.js:120–121,270|Assist 用模拟帧，BLE 可替换左角和双侧 SI。代码取 L 而非注释所写较小角。疲劳为模拟基线加游戏衰减量。快照约每 500 ms 更新，M5 变化时约每秒最多一行状态。详见 02。|
|js/ai/ble-source.js:7–47 parseBleLine，55–115 createBleSource|NUS 通知按换行解析 JSON，至少一侧角度，角限制 0–190，缺 ts 退到接收时间。pressure、pressureL、pressureR 各自可缺，裁至 0–1，无 kPa 或校准信息。只保留最新帧，接收超过 1500 ms 返回空，RX 可选。单值无法推成左右。Assist 未消费压力。无可核实联调或时钟校准记录。|
|js/views/screen.js:69–83 simTick，161–204 setMode/串口读循环|模拟肌电和膝角含 Math.random。串口 115200，识别 A0、A1。A0 超 1 时除 1023；A1 大于 150 被当 ADC，缺 A1 补正弦角。LIVE 字样不能保证两通道均实测。|
|firmware/m5_voice_bridge.ino:20–84 setup/readSerialLines/onStatusLine/flushClicks；js/views/assist.js:324–326,396–407；js/ai/voice-commands.js:18–34|唯一仓内 ino 是 M5 串口状态、按钮和指示灯桥。网页能写状态，按钮单击双击回 BTN:A/B。语音命令解析与气泵控制分离。Lab 不打开串口、不调用 BLE send。|
|js/views/patient.js:68–92，js/views/coach.js:1–22,42,113，js/data/repo.js:34–49,94–152，js/store.js:3 起|患者读本地 sessions/plan，教练名单与风险轨迹静态，滑块可写同浏览器 plan.v1。supportPct 显示值不能等同引擎输出。无跨端远程处方服务或临床同步证据。|
|js/body/bodymap.js:24,130–195，js/three/scene.js:147,248–265 updateHeat；meniscus/js/main.js:19–45,59–71,180|GLB/Draco 模型与交互实际存在，热图来自区域自报或示例。Meniscus 独立使用 mp-1014、图表、视频姿态与 textileSim，第二通道不能作为独立传感器验证。|
|js/data/export.js:5–33 buildExport/exportAll，js/game/game.js:270–286|原 JSON 含版本、来源注记、档案片段、会话摘要、身体区域。live 无法细分摄像头/BLE。没有配对的逐帧压力、角度和统一时钟，不能回推同步实验。|

## 课程材料与网站的差异

[官网](https://bruce666-ppp.github.io/KneeUp/) 对应 index.html:250–274,377,447–449,507–508，把产品流程、摄像头与模拟传感展示放在一起。README.md:21–25 和页脚均声明实时 Arduino 接入未完成。课程报告的测试与局限段描述 sEMG 触发双泵台架观察、10 Hz 模拟状态机以及 10–55% 设计范围。它们不能替代原始时序或代码中的 50 上限。未在 AssistEngine 找到同一套 SAFE/RISK/OVER 输出，不能据此给网页数据统一指定 10 Hz。附录 A 的 ZY_Knee_sketch222.ino 有 analogRead、Filter、阈值 75.0 和文本 Signal envelope 输出，与 A0/A1 协议不一致，仓内也没有这份独立固件。IDAT 7212 展示材料区分模拟与摄像头；項目二为 Meniscus Shield 设计图页，未用作测量证据。

Phase 01 的整合缺口不能推导首创性。按 Phase 02 的分层原则，现阶段只做软件响应和约束验证。取消真实压力同步假设，保留同源逐帧导入、离线设备行和独立虚拟反馈。无独立标签时不评价辅助准确率。
