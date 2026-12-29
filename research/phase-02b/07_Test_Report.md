# 07　开发验证记录

2026-12-29，Windows，Node.js 26.13.1，Chrome 无头模式。仅限开发冒烟。运行位置为 research-v2 根目录。

|执行|最终结果|覆盖范围|
|---|---|---|
|npm test|二维码地址通过，72 + 38 通过，0 失败|原有地址校验、assist-engine.test.mjs、pose-engine.test.mjs。Node 有 localStorage 实验警告。|
|node --test lab/test.mjs|25 通过，0 失败，0 跳过|800 次 V1 比较，统一扰动、输入验证、零值、时序、遮挡、几何、相位状态、模型响应、种子、11 种故障、无 EMG 跳过、三路约束、锁存、回放、BLE 原包。|
|node lab/browser.mjs|退出码 0|Chrome 390 和 1366 宽度无横向溢出，首屏 241 帧，越界停止，JSON/CSV/配置实际下载再导入、播放、未验证 NUS 文件拒绝、模拟视频加载 MediaPipe 和停止。首页、患者、教练、Assist、训练、3D 均有页面内容，无捕获到的脚本异常。|
|本机独立 HTTP 请求|三个 200|/lab/、/lab/ui.js、/js/ai/assist-engine.js。|
|基线检查|323/323|ZIP 路径及 Git blob 一致，线上首页文本一致。|

浏览器脚本需要 Chrome 与 Playwright，可通过环境变量 PLAYWRIGHT_MODULE 指向已安装的 playwright/index.mjs 的 file URL，或使用本地可解析的 playwright 包。本次使用运行环境附带的 Playwright。脚本使用浏览器模拟设备标志，摄像通道标签检查仅用于测试，不导出该模拟输入作为真实数据。旧页面只验证可进入，没有逐项操作全部功能。

## 可复核观察

默认 seed=7，241 帧，12 秒合成轨迹，4000–6000 ms 半开故障窗。逐项重新生成相同运动输入。下表的数字只检查软件分支和计时，单位为帧或 ms。

|场景|V2 ACCEPT|HOLD|ABSTAIN|STOP_SIMULATION|首次状态响应 ms|
|---|---:|---:|---:|---:|---:|
|正常|234|0|7|0|—|
|双压缺失|194|5|42|0|0|
|延迟|200|0|41|0|300|
|冻结|205|0|36|0|550|
|泄漏|198|5|38|0|200|
|压力越界|73|0|7|161|0|

正常轨迹 V1 原始 241 次输出，等级变化 0 次。V1 公共与 V2 均有 7 帧启动拒绝，前者有效相邻数值变化 0 次，后者 125 次。三路未记录约束违规。冻结响应以故障前最后一次变化起计，故比 600 ms 少一个脚本间隔。数字不证明实际检测灵敏度，V2 也未呈现更少等级变化。

```powershell
node --input-type=module -e "import {run,summary} from './lab/run.js';import {synthetic} from './lab/data.js';for(const fault of ['none','drop','delay','freeze','leak','pressure'])console.log(fault,JSON.stringify(summary(run(synthetic(),{fault}))))"
```

## 过程中发现并处理的问题

最初缺 jsqr，按原锁文件安装后通过。首次浏览器测试因 WASM 路径双斜杠返回 404，已在本地服务器归一化并重跑。冻结测试发现参考稳定时跟踪误差小会漏检，增加带噪虚拟双正值的重复检测。初始沙箱 7212 端口从外部访问超时，切换本机回环进程后以独立请求确认。未做实际摄像头、实体 BLE、Arduino、M5、气泵、人体、临床或公开数据性能测试。未验证 GitHub 私有设置或推送权限。
