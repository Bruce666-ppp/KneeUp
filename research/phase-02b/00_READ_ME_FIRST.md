# KneeUp Research Lab · Phase 02B

**可进入 03A 公开数据审计。** 当前仅限离线开发和故障冒烟测试。所有辅助等级均为软件值。没有患者、临床、硬件安全或算法优越性结论。

## 本地运行

在 research-v2 工作树根目录（含 apps.html 和 lab）打开 PowerShell。建议用本次测试的 Node.js 26。

```powershell
node lab/serve.mjs
```

浏览器访问 [本地 Lab](http://127.0.0.1:7212/lab/)，保持终端运行，Ctrl+C 结束。若端口已占用，先检查是否已有 Lab。不要双击 HTML。原页面仍在 /、/apps.html#/patient、/apps.html#/coach、/3d.html 和 /demo.html#demo。无需构建或密钥。

1. 首屏为 12 秒合成深蹲和独立虚拟压力。拖动时间条查看单帧，点击从头回放。页面不自动请求设备权限。
2. 选“双压缺失”并重算，在 4.00 秒查看 HOLD，4.25 秒查看 ABSTAIN。换“压力越界”会锁定停止，重新选择正常并重算可重置。统计始终对应全程。
3. 可导入本工具导出的 CSV/JSON 或 04 中的格式。单独导入配置 JSON 会对当前原输入重算。调整随机种子后点生成样例才会重新生成动作；重算保留原始运动帧。原设备日志使用 .jsonl。
4. 如有合规授权，可手动启用摄像头。允许本地视频权限后用停止按钮释放。每次切换输入前先下载，页面无持久化。相机不会自动连接硬件。默认配置的 standup 只是测试活动代码。
5. 运行 `node --test lab/test.mjs` 验证新增功能。原项目 `npm ci --ignore-scripts` 后运行 `npm test`。浏览器脚本环境见 07。

## 文档导航

- [01 技术审查](01_Technical_Audit.md) · [02 V1 基线](02_V1_Baseline.md)
- [03 架构](03_System_Architecture.md) · [04 数据结构](04_Data_Schema.md)
- [05 算法](05_Algorithm_Design.md) · [06 虚拟护膝](06_Virtual_Brace_Model.md)
- [07 测试](07_Test_Report.md) · [08 限制](08_Research_Limitations.md)
- [09 研究路线](09_Phase03_Roadmap.md) · [10 变更](10_Change_Log.md) · [11 中文摘要](11_Executive_Summary_CN.md)

本地分支 research-v2，标签 v1-course-project。此目录是已有克隆的关联工作树，须保留原克隆的 Git 元数据。用 `git rev-parse HEAD` 查看当前版本。未发布研究分支；如以后决定公开，先核实 Pages 与仓库写权限，确认研究内容可发布后才执行 `git push origin refs/heads/research-v2 refs/tags/v1-course-project`。不要强推或推送 main。
