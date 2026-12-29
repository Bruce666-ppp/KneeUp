# 10　变更范围

基线 v1-course-project → research-v2。仅新增以下文件。原课程站、依赖清单、锁文件、固件、部署和测试文件均未改动。

|路径|作用|
|---|---|
|lab/index.html|独立页面和操作入口|
|lab/lab.css|沿用 tokens 的响应式布局|
|lab/ui.js|本地摄像、曲线、导入导出和回放|
|lab/data.js|原引擎适配、运动和 BLE 输入、格式校验、CSV|
|lab/model.js|参数、相位、虚拟压力、扰动、反馈、策略|
|lab/run.js|统一逐帧接口、附加基线及统计|
|lab/serve.mjs|本地回环静态服务器|
|lab/test.mjs|Node 自动测试|
|lab/browser.mjs|Chrome 浏览器自动检查|

research/phase-02b/ 新增 00_READ_ME_FIRST.md、01_Technical_Audit.md、02_V1_Baseline.md、03_System_Architecture.md、04_Data_Schema.md、05_Algorithm_Design.md、06_Virtual_Brace_Model.md、07_Test_Report.md、08_Research_Limitations.md、09_Phase03_Roadmap.md、10_Change_Log.md、11_Executive_Summary_CN.md。

可执行 `git diff --name-status v1-course-project HEAD` 逐项核对。未纳入测试依赖目录、截图、私人附件或旧工作区修改。
