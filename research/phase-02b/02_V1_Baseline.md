# 02　原始辅助引擎

固定源 js/ai/assist-engine.js:9–25 resolveBase、33–54 computeAssist、59–64 slewLimit、70–91 AssistEngine.update。lab/data.js 的 baseline 每次试验 new 原类，使用原 update，保留 base、raw、modifiers、capped、target、rateLimited、level、ts。

1. 活动 flat/standup/uphill/stairs/downhill 对应 10/25/35/30/20。有限 baseline 数优先，再查活动映射，限 0–50。原函数普通未知键回到 flat，Lab 入口只收五种代码。深蹲按游戏 standup。
2. SI 和 fatigue 各限 0–100，非有限按 0 计算，记录仍可为空。令 D(x,b,w)=max(0,floor((x−b)/w+1e−9))。raw=base+3D(SI,10,5)+2D(fatigue,60,10)。首次增量在 15、70，raw>50 才置 capped，目标=min(50,raw)。
3. 首帧直接取目标。之后 Δ=10×clip((t−t前)/1000,0,1)，输出限制到前值±Δ。原类非有限时刻走初始化，Lab 先拒绝非法或逆序时间。例 standup、SI=20、疲劳=70 得 33；若上帧 25 且只过 100 ms，则输出 26。
4. 原面板 BLE 用 100×abs(L−R)/max(1,(L+R)/2) 限 0–100，游戏用 100−累计平均 S，无双侧历史时回退模拟 SI（js/game/game.js:118–121）。Lab 优先输入 si，缺省采用同一变换的逐帧值 100−S，未重放游戏累计历史，双膝不足且无 si 时传空。膝角、speed 不直接修正等级。原函数不消费阶段、置信度、角速度、压力、肌电或测量年龄。
5. assist-sim.js:16–34 的起点与每秒增量依次为 22/.12、30/.25、42/.50、48/.80、38/.30，切场景继承，模拟项上限 95。游戏当前疲劳用 0.2×模拟项+衰减项+3×运行分钟，面板用模拟项+衰减项，各限 0–100。游戏结算按合格次数×1.5+红线次数×3+分钟×2 四舍五入累加，封顶 40，10 分钟线性归零。Lab 不读取用户本地历史，缺失疲劳不补测量值。

原始 V1 始终独立运行。v1_common 取原 target 经过与 V2 相同的有效性门、保持/拒绝/停止、上限及限速，用于区分外层约束效果。死区仅属于 V2 候选策略。两者都不代表原 UI 的全部时钟与模拟器。运行 `node --test lab/test.mjs`，首项在 800 次连续更新上逐对象比较原类和包装器。
