# 11 — Phase 03A 执行摘要（中文）

## 结论与准入判定
**本轮 Phase 03A 已完成，Phase 03B 判定为：CONDITIONAL GO（有条件通过）。**

KneeUp 在本地工作区（`D:\AI-Workspace\KneeUp-main`，无 `.git` 元数据的 ZIP 解压目录）完成了公开人体运动数据集核查、单试次真实运动数据按需提取、可复现 Python 转换流水线搭建、Research Lab 最小化集成与自动化测试验证。**未向 GitHub 推送、未部署、未修改 V1/V2 核心决策逻辑或阈值、未伪造任何缺失传感器数据。**

## 主要完成工作
1. **代码仓与基线盘点**：通读 `README.md`、`package.json`、`research/phase-02b/` 全部 12 份文档及 `lab/` 全部 9 个文件；记录了文档与代码的 6 处细微差异；记录了基线测试结果（`lab/test.mjs` 25/25、`assist-engine.test.mjs` 72/72、`pose-engine.test.mjs` 38/38；`sync-site-address.mjs --check` 因缺失 `node_modules/jsqr` 无法运行）。
2. **公开数据集核查（一手官方元数据）**：
   - **Scherpereel et al. (2023)**（`10.1038/s41597-023-02840-6` / `10.35090/gatech/70296`）：通过 CrossRef、SMARTech REST API 与 `CC-LICENSE` RDF 三重核实为 **CC BY 4.0**，允许派生处理与署名再分发。**已选为本轮试点数据集。**
   - **Baetens et al. (2026)**（`10.1038/s41597-026-08739-2` / NEMAR `10.82901/nemar.nm001306`）：论文 CrossRef 为 CC BY 4.0，NEMAR DataCite 为 CC0 1.0（存在镜像许可表述差异），文件未下载，暂缓。
   - **MyPredict (2023)**（`10.4121/20418720`）：DataCite 核实为 CC BY 4.0，但 4TU v2 文件列表接口超时，未下载文件，暂缓。
3. **真实试次按需提取与关键核查发现**：
   - 利用官方 SMARTech 服务器支持的 `HTTP 206` 字节范围请求，从 13.38 GB 的 `ProcessedData.zip` 中精准提取了 **`AB01/squats_1_0lbs`** 的 6 个原始 CSV（压缩总计约 4.97 MB），全部通过 ZIP64 CRC32 与 SHA-256 校验，只读保存在 `data/raw/scherpereel/AB01/squats_1_0lbs/`。
   - **关键发现 A（符号约定）**：实际 CSV 中 OpenSim 膝角为 **负值代表屈曲**（左 `-143.10° ~ -4.40°`，右 `-147.79° ~ -9.91°`），若盲信网文“正值=屈曲”将导致方向完全相反。已按 `kneeup_deg = 180 + opensim_deg` 精确转换。
   - **关键发现 B（速度文档差异）**：`readme.txt` 称 `_velocity.csv` 为一阶后向差分，但实测首行非零（`37.22 °/s`）且与原始后向差分最大差 `35.50 °/s`。流水线独立计算并单独标注 `derived_*_angular_velocity`。
   - **关键发现 C（测力台与护膝腔压严格区分）**：`grf.csv` 垂直合力均值 `774.8 N` 与 `AB01` 体重（`78.9 kg × 9.81 = 774.0 N`）吻合度达 0.1%，证实为地面反作用力，**未**映射到气动护膝腔压。
   - **关键发现 D（标签粒度）**：`activity_flag.csv` 仅为二值 `0/1` 动作掩码（覆盖 5 次深蹲），不是四分类动作阶段真值。
4. **可复现转换流水线**：新增纯 Python 3.12 标准库脚本 `scripts/convert_public_trial.py`，连续两次运行生成的 JSON 与 CSV 的 SHA-256 完全一致。
5. **Research Lab 最小化集成**：保留现有界面风格与 V1/V2 逻辑不变，仅新增 `Load Public Trial (CC BY 4.0)` 按钮、来源与模态状态栏 `#trial-meta`，以及派生角速度虚线回放（不干扰算法输入）。真实试次默认 `virtual: false` 回放时，V1 产生 609 次等级变化（受第 4–5 次真实左右不对称驱动，最大差 `25.62°`），而 **V1 Common 与 V2 均在 2501/2501 帧上诚实输出 `ABSTAIN`**（原因：`POSE_UNCERTAIN` 与 `PRESSURE_MISSING`），零约束违规。

## 核心局限与下一步
- 当前仅接入 1 名年轻健康成人单试次，不能推广至中老年或患病群体。
- 缺少 `pose_confidence`、真实气动护膝腔压、四分类动作阶段真值与最佳辅助等级真值。
- 缺少本地 `playwright` 与 `node_modules`，未能运行自动无头浏览器端到端脚本与二维码地址检查脚本。
- 进入 Phase 03B 正式算法对比前，需先完成多受试者/多动作扩展与受试者级留出划分、预注册缺失通道策略、分离纯运动回放与模拟压力故障基准、确认标签边界并冻结代码与配置哈希。
